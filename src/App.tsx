import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Crosshair, FileText, Gamepad2, Map as MapIcon, SlidersHorizontal, Swords, Skull } from 'lucide-react';
import { BaseHubModal } from './components/BaseHubModal';
import { EnemyEditor } from './components/EnemyEditor';
import { HandoffPromptPanel } from './components/HandoffPromptPanel';
import { MapEditor } from './components/MapEditor';
import { MenuModal, MenuTab } from './components/MenuModal';
import { shouldShowTouchControls, TouchControls } from './components/TouchControls';
import { WeaponEditor } from './components/WeaponEditor';
import { WeaponIconSvg } from './components/WeaponIconSvg';
import { BODY_CLASS_BASE, getWeaponById } from './game/catalog';
import {
  appendAuditLog,
  clearEncryptedSave,
  encodeEnvelopeToSaveText,
  exportEncryptedSaveText,
  getRawEnvelope,
  importAndVerifySaveText,
  injectTamperByte,
  loadAndVerifyEncryptedState,
  loadAuditLogs,
} from './game/cryptoSave';
import { GameEngine } from './game/engine';
import { isStageUnlocked } from './game/mapGen';
import { createDefaultProfile, grantEquipmentToProfile, normalizeProfile } from './game/profile';
import {
  AmmoElement,
  CreatorWorkspaceTab,
  DEFAULT_TOUCH_CONFIG,
  EncryptedEnvelope,
  GameConfig,
  HudSnapshot,
  MissionLootEntry,
  MissionResult,
  PlayerProfile,
  SaveAuditLog,
  SavePayload,
} from './game/types';

const SHARED_PLAYER_URL =
  'https://ais-pre-3y5jceroz74mmlf7jtm5vz-920743828856.asia-northeast1.run.app';

function detectIsCreatorHost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host.startsWith('ais-dev-') || host === 'localhost' || host === '127.0.0.1';
}

function hasPlayModeQuery(): boolean {
  if (typeof window === 'undefined') return true;
  return new URLSearchParams(window.location.search).get('mode') === 'play';
}

const DEFAULT_CONFIG: GameConfig = {
  difficultyKey: 'VeryEasy',
  shuraMultiplier: 64,
  soundEnabled: true,
  bgmVolume: 0.35,
  bgmMuted: false,
  zoom: 1.0,
  allWeaponsUnlocked: false,
  showGridHeaders: true,
  showAirLayer: true,
  showGroundLayer: true,
  showUndergroundLayer: true,
  debugRevealStealth: false,
  previewOperators: false,
  previewAllStages: false,
  touchControls: { ...DEFAULT_TOUCH_CONFIG },
};

const INITIAL_HUD: HudSnapshot = {
  phase: 'TITLE',
  stageId: 1,
  hp: 100,
  maxHp: 100,
  mp: 0,
  maxMp: 0,
  stamina: 0,
  maxStamina: 0,
  isFlying: false,
  isDashing: false,
  bodyClass: 'knight',
  totalWeight: 3,
  weightLimit: 20,
  overweightRatio: 0,
  playerX: 6.5,
  playerY: 6.5,
  cellLabel: 'G7',
  playerLayer: 'ground',
  ammoElement: 'blue',
  activeWeaponId: 'handgun',
  activeWeaponName: 'ハンドガン',
  weaponSlots: [],
  specialName: '応急キット',
  specialUsesLeft: 3,
  specialMaxUses: 3,
  specialCooldownLeft: 0,
  unlockedWeaponIds: ['handgun'],
  canToggleHole: false,
  onTunnelCell: false,
  difficultyKey: 'VeryEasy',
  effectiveMultiplier: 1,
  aliveEnemies: 0,
  totalEnemies: 0,
  wallRemaining: 0,
  tunnelCells: 0,
  holeCells: 0,
  midBossAlive: true,
  bossAlive: true,
  bossHp: 900,
  bossMaxHp: 900,
  bossDistance: 150,
  activeAmbushCount: 0,
  missionLoot: [],
  ammoPicker: null,
  statusNote: '',
  verification: {
    totalSpawnedEnemies: 0,
    aliveEnemies: 0,
    wallCount: 0,
    renderedEnemiesLastFrame: 0,
    fps: 60,
    spatialHashChecks: 0,
    tunnelCellCount: 0,
    holeCount: 0,
    ambushWarningsTriggered: 0,
    blindSpotTurnsTriggered: 0,
    hitsBlueOnAir: 0,
    hitsBlueOnGround: 0,
    hitsBlackOnGround: 0,
    blockedBlackOnAir: 0,
    hitsYellowOnUnderground: 0,
    blockedYellowOnGround: 0,
    playerEnteredUndergroundCount: 0,
    groundEnemyEnteredUndergroundCount: 0,
    airEnemyBlockedUndergroundCount: 0,
    bossDefeated: false,
    maxHpPickups: 0,
    healPickups: 0,
  },
};

export default function App() {
  const mainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const logsRef = useRef<SaveAuditLog[]>([]);
  const profileRef = useRef<PlayerProfile>(createDefaultProfile());

  const [config, setConfig] = useState<GameConfig>(DEFAULT_CONFIG);
  const [profile, setProfile] = useState<PlayerProfile>(() => createDefaultProfile());
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [missionResult, setMissionResult] = useState<MissionResult | null>(null);
  const [isCreatorHost] = useState<boolean>(() => detectIsCreatorHost());
  const [forcePlayQuery] = useState<boolean>(() => hasPlayModeQuery());
  const [previewPlayerMode, setPreviewPlayerMode] = useState(false);
  const isCreatorMode = isCreatorHost && !forcePlayQuery && !previewPlayerMode;
  const [workspaceTab, setWorkspaceTab] = useState<CreatorWorkspaceTab>('game');

  const [menuOpen, setMenuOpen] = useState(false);
  const [menuTab, setMenuTab] = useState<MenuTab>('params');
  const [envelope, setEnvelope] = useState<EncryptedEnvelope | null>(() => getRawEnvelope());
  const [saveText, setSaveText] = useState<string>(() => {
    const raw = getRawEnvelope();
    return raw ? encodeEnvelopeToSaveText(raw) : '';
  });
  const [saveFeedback, setSaveFeedback] = useState<string>('');
  const [auditLogs, setAuditLogs] = useState<SaveAuditLog[]>(() => {
    const loaded = loadAuditLogs();
    logsRef.current = loaded;
    return loaded;
  });

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  const inMission = hud.phase === 'PLAYING' || hud.phase === 'PAUSED';

  const pushLog = useCallback(
    (action: SaveAuditLog['action'], message: string, detail?: string) => {
      const next = appendAuditLog(logsRef.current, action, message, detail);
      logsRef.current = next;
      setAuditLogs(next);
    },
    []
  );

  const handleUpdateProfile = useCallback((next: PlayerProfile) => {
    const normalized = normalizeProfile(next);
    profileRef.current = normalized;
    setProfile(normalized);
    engineRef.current?.setProfile(normalized);
  }, []);

  const handleMissionEnd = useCallback(
    (result: MissionResult) => {
      let updatedProfile = profileRef.current;
      const resolvedEntries: MissionLootEntry[] = result.entries.map((entry) => {
        if (!entry.recovered) return entry;
        const granted = grantEquipmentToProfile(updatedProfile, entry.item);
        updatedProfile = granted.profile;
        return {
          ...entry,
          isNew: granted.isNew,
          newCount: granted.newCount,
        };
      });

      if (result.outcome === 'VICTORY') {
        if (!updatedProfile.clearedStageIds.includes(result.stageId)) {
          updatedProfile = {
            ...updatedProfile,
            clearedStageIds: [...updatedProfile.clearedStageIds, result.stageId],
          };
        }
      }

      handleUpdateProfile(updatedProfile);
      setMissionResult({ ...result, entries: resolvedEntries });
    },
    [handleUpdateProfile]
  );

  const performEncryptedSave = useCallback(
    async (payload: SavePayload, reason: string) => {
      try {
        const enriched: SavePayload = { ...payload, profile: profileRef.current };
        const res = await exportEncryptedSaveText(enriched);
        setEnvelope(res.envelope);
        setSaveText(res.saveText);
        setSaveFeedback(`セーブテキストを発行しました（${res.saveText.length}文字）`);
        pushLog(
          'SAVE',
          `${reason}: 暗号化セーブテキスト発行完了`,
          `SHA-256=${res.envelope.sha256.slice(0, 16)}… · クラス=${profileRef.current.bodyClass} · ${payload.difficultyKey}`
        );
      } catch (err) {
        setSaveFeedback('セーブテキストの作成に失敗しました。');
        pushLog(
          'VERIFY_FAIL',
          '暗号化セーブ作成に失敗しました',
          err instanceof Error ? err.message : String(err)
        );
      }
    },
    [pushLog]
  );

  const handleImportSaveText = useCallback(
    async (text: string): Promise<boolean> => {
      const res = await importAndVerifySaveText(text);
      if (res.ok && res.payload && res.envelope) {
        setEnvelope(res.envelope);
        setSaveText(encodeEnvelopeToSaveText(res.envelope));
        const restoredProfile = normalizeProfile(res.payload.profile);
        profileRef.current = restoredProfile;
        setProfile(restoredProfile);
        setConfig((prev) => ({
          ...prev,
          difficultyKey: res.payload!.difficultyKey,
          shuraMultiplier: Math.max(32, res.payload!.shuraMultiplier || 64),
          allWeaponsUnlocked: Boolean(res.payload!.allWeaponsUnlocked),
          touchControls: restoredProfile.touchControls
            ? { ...DEFAULT_TOUCH_CONFIG, ...restoredProfile.touchControls }
            : prev.touchControls,
        }));
        engineRef.current?.setProfile(restoredProfile);
        engineRef.current?.applySavePayload({ ...res.payload, profile: restoredProfile });
        setMissionResult(null);
        setSaveFeedback(`復元成功（拠点画面へ移動しました）`);
        pushLog(
          'DECRYPT_OK',
          'セーブテキスト検証・復元完了',
          `クラス=${restoredProfile.bodyClass} · 難易度=${res.payload.difficultyKey}`
        );
        return true;
      }
      setSaveFeedback(res.reason);
      pushLog(
        'VERIFY_FAIL',
        res.reason,
        res.computedCipherHash && res.expectedCipherHash
          ? `計算=${res.computedCipherHash.slice(0, 16)}… / 期待=${res.expectedCipherHash.slice(0, 16)}…`
          : undefined
      );
      return false;
    },
    [pushLog]
  );

  const handleVerifySave = useCallback(async () => {
    const res = await loadAndVerifyEncryptedState();
    setEnvelope(getRawEnvelope());
    if (res.ok && res.payload) {
      setSaveFeedback('検証OK: 改ざんなし');
      pushLog(
        'DECRYPT_OK',
        res.reason,
        `HP=${res.payload.hp}/${res.payload.maxHp} · 難易度=${res.payload.difficultyKey}`
      );
    } else {
      setSaveFeedback(res.reason);
      pushLog(
        'VERIFY_FAIL',
        res.reason,
        res.computedCipherHash && res.expectedCipherHash
          ? `計算=${res.computedCipherHash.slice(0, 16)}… / 期待=${res.expectedCipherHash.slice(0, 16)}…`
          : undefined
      );
    }
  }, [pushLog]);

  const handleInjectTamper = useCallback(async () => {
    const res = injectTamperByte();
    if (!res.ok) {
      setSaveFeedback(res.detail);
      pushLog('INFO', res.detail);
      return;
    }
    const tamperedEnv = getRawEnvelope();
    setEnvelope(tamperedEnv);
    if (tamperedEnv) {
      setSaveText(encodeEnvelopeToSaveText(tamperedEnv));
    }
    pushLog('TAMPER_INJECT', '暗号文へ1バイト改ざんを注入', res.detail);
    await handleVerifySave();
  }, [pushLog, handleVerifySave]);

  const handleClearSave = useCallback(() => {
    clearEncryptedSave();
    setEnvelope(null);
    setSaveText('');
    setSaveFeedback('セーブテキストを消去しました');
    pushLog('CLEAR', '保存済み暗号化テキストを消去しました');
  }, [pushLog]);

  // Mount game engine once
  useEffect(() => {
    const canvas = mainCanvasRef.current;
    if (!canvas) return;

    const engine = new GameEngine(
      canvas,
      DEFAULT_CONFIG,
      (snap) => setHud(snap),
      (payload, reason) => {
        void performEncryptedSave(payload, reason);
      },
      (result) => {
        handleMissionEnd(result);
      }
    );
    engine.setProfile(profileRef.current);
    engine.setMinimapCanvas(minimapCanvasRef.current);
    engineRef.current = engine;
    engine.startLoop();

    const onKeyDown = (e: KeyboardEvent) => {
      const menuCode = profileRef.current.keyBindings.menu;
      if (e.code === menuCode || e.code === 'Escape') {
        const curPhase = engine.getPhase();
        if (curPhase === 'TITLE' || curPhase === 'HUB') return;
        e.preventDefault();
        setMenuOpen((prev) => {
          const next = !prev;
          if (next) {
            if (engine.getPhase() === 'PLAYING') engine.setPhase('PAUSED');
          } else {
            if (engine.getPhase() === 'PAUSED') engine.setPhase('PLAYING');
          }
          return next;
        });
        return;
      }
      engine.handleKeyDown(e);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', engine.handleKeyUp);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', engine.handleKeyUp);
      engine.stopLoop();
      engineRef.current = null;
    };
  }, [performEncryptedSave, handleMissionEnd]);

  useEffect(() => {
    engineRef.current?.setMinimapCanvas(minimapCanvasRef.current);
  }, []);

  const handleOpenMenu = (tab: MenuTab = 'params') => {
    setMenuTab(tab);
    setMenuOpen(true);
    if (engineRef.current?.getPhase() === 'PLAYING') {
      engineRef.current.setPhase('PAUSED');
    }
  };

  const handleCloseMenu = () => {
    setMenuOpen(false);
    if (engineRef.current?.getPhase() === 'PAUSED') {
      engineRef.current.setPhase('PLAYING');
    }
  };

  const handleUpdateConfig = (partial: Partial<GameConfig>) => {
    const safePartial = isCreatorMode
      ? partial
      : { ...partial, debugRevealStealth: false, previewOperators: false, previewAllStages: false };
    setConfig((prev) => {
      const next = { ...prev, ...safePartial };
      engineRef.current?.updateConfig(safePartial);
      return next;
    });
    if (safePartial.touchControls) {
      const mergedTouch = { ...DEFAULT_TOUCH_CONFIG, ...safePartial.touchControls };
      const updatedProfile: PlayerProfile = {
        ...profileRef.current,
        touchControls: mergedTouch,
      };
      profileRef.current = updatedProfile;
      setProfile(updatedProfile);
    }
  };

  const handleTouchMove = useCallback((dx: number, dy: number) => {
    engineRef.current?.setVirtualMove(dx, dy);
  }, []);
  const handleTouchAim = useCallback((active: boolean, dx: number, dy: number) => {
    engineRef.current?.setVirtualAim(active, dx, dy);
  }, []);
  const handleTouchAttack = useCallback((held: boolean) => {
    engineRef.current?.setVirtualAttack(held);
  }, []);
  const handleTouchAction = useCallback((held: boolean) => {
    engineRef.current?.setVirtualAction(held);
  }, []);
  const handleTouchSwitchWeapon = useCallback(() => {
    engineRef.current?.cycleWeapon();
  }, []);
  const handleTouchReload = useCallback(() => {
    engineRef.current?.triggerManualReload();
  }, []);
  const handleTouchSpecial = useCallback(() => {
    engineRef.current?.activateSpecialGear();
  }, []);
  const handleTouchToggleLayer = useCallback(() => {
    engineRef.current?.tryToggleLayer();
  }, []);
  const handleTouchToggleSnipe = useCallback(() => {
    engineRef.current?.toggleSnipeMode();
  }, []);
  const handleTouchSetAmmo = useCallback((el: AmmoElement) => {
    engineRef.current?.setAmmoElement(el);
  }, []);

  const touchActive = shouldShowTouchControls(config.touchControls);

  useEffect(() => {
    engineRef.current?.setTouchMode(touchActive);
  }, [touchActive]);

  const handleNewGame = () => {
    const fresh = createDefaultProfile();
    handleUpdateProfile(fresh);
    setMissionResult(null);
    engineRef.current?.returnToHub();
  };

  const handleStartMission = (stageId: number) => {
    const bypassLocks = isCreatorMode && Boolean(config.previewAllStages);
    if (!isStageUnlocked(stageId, profileRef.current.clearedStageIds, bypassLocks)) {
      return;
    }
    setMissionResult(null);
    engineRef.current?.startMission(stageId);
  };

  const handleReturnToHub = () => {
    setMissionResult(null);
    engineRef.current?.returnToHub();
  };

  const handleReturnToTitle = () => {
    setMissionResult(null);
    engineRef.current?.setPhase('TITLE');
  };

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const mpPct = hud.maxMp > 0 ? Math.max(0, Math.min(100, (hud.mp / hud.maxMp) * 100)) : 0;
  const stPct = hud.maxStamina > 0 ? Math.max(0, Math.min(100, (hud.stamina / hud.maxStamina) * 100)) : 0;
  const activeSlot = hud.weaponSlots.find((s) => s.active);

  const handleEquipAndTestWeapon = (weaponId: string) => {
    const def = getWeaponById(weaponId);
    const cur = profileRef.current;
    const nextClass = def.allowedClasses.includes(cur.bodyClass)
      ? cur.bodyClass
      : def.allowedClasses[0];
    const nextOwned = { ...cur.ownedWeapons, [weaponId]: Math.max(1, cur.ownedWeapons[weaponId] || 0) };
    const rest = cur.equippedWeaponIds.filter((id) => id !== weaponId && getWeaponById(id).allowedClasses.includes(nextClass));
    const nextEquipped = [weaponId, ...rest].slice(0, 3);
    const updated: PlayerProfile = {
      ...cur,
      bodyClass: nextClass,
      ownedWeapons: nextOwned,
      equippedWeaponIds: nextEquipped,
    };
    handleUpdateProfile(updated);
    setWorkspaceTab('game');
    engineRef.current?.selectWeapon(weaponId);
    if (engineRef.current?.getPhase() === 'TITLE' || engineRef.current?.getPhase() === 'HUB') {
      engineRef.current?.startMission(cur.selectedStageId || 1);
    }
  };

  return (
    <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-slate-50 text-slate-900">
      {/* Creator Mode 5-Screen Workspace Switcher (hidden on shared player URL!) */}
      {isCreatorMode && (
        <div className="flex h-9 shrink-0 items-center justify-between gap-2 overflow-x-auto border-b border-slate-300 bg-slate-900 px-3 text-xs text-slate-200">
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'game', label: 'ゲーム画面', icon: Gamepad2 },
                { id: 'weapons', label: '武器・体設定', icon: Swords },
                { id: 'enemies', label: '敵設定', icon: Skull },
                { id: 'map', label: 'マップ作成', icon: MapIcon },
                { id: 'handoff', label: '引き継ぎプロンプト', icon: FileText },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = workspaceTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setWorkspaceTab(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                    active ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>
          <span className="hidden lg:inline font-mono text-[10px] text-slate-400 whitespace-nowrap">
            制作者ワークスペース（共有リンク側には非表示）
          </span>
        </div>
      )}

      {/* Workspace Body */}
      <div className="relative flex-1 min-h-0 overflow-hidden">
        {isCreatorMode && workspaceTab === 'weapons' && (
          <div className="absolute inset-0 z-40">
            <WeaponEditor onEquipAndTest={handleEquipAndTestWeapon} />
          </div>
        )}
        {isCreatorMode && workspaceTab === 'enemies' && (
          <div className="absolute inset-0 z-40">
            <EnemyEditor
              onApplyAndPlay={() => {
                setWorkspaceTab('game');
                engineRef.current?.startMission(hud.stageId || 1);
              }}
            />
          </div>
        )}
        {isCreatorMode && workspaceTab === 'map' && (
          <div className="absolute inset-0 z-40">
            <MapEditor
              onTestPlayStage={(sid) => {
                setWorkspaceTab('game');
                engineRef.current?.startCustomMapPreview(sid);
              }}
            />
          </div>
        )}
        {isCreatorMode && workspaceTab === 'handoff' && (
          <div className="absolute inset-0 z-40">
            <HandoffPromptPanel
              profile={profile}
              config={config}
              sharedPlayerUrl={SHARED_PLAYER_URL}
              onOpenCodeGs={() => handleOpenMenu('gas')}
            />
          </div>
        )}

      {/* Persistent Canvas Shell (always mounted for engine) */}
      <div className={`flex h-full w-full flex-col ${hud.phase === 'HUB' ? 'invisible pointer-events-none' : ''}`}>
        {/* Compact Top Bar */}
        <header className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-slate-300 bg-white px-4">
          <div className="flex items-center gap-3 min-w-0 overflow-hidden">
            <span className="whitespace-nowrap shrink-0 text-sm font-semibold tracking-tight text-slate-900">
              単身勇者（仮）
            </span>
            <span className="h-4 w-px bg-slate-200 shrink-0" aria-hidden="true" />
            <span className="whitespace-nowrap shrink-0 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs font-medium text-slate-700 tabular-nums">
              {hud.cellLabel}
            </span>
            {hud.phase === 'PLAYING' && hud.stagePhaseLabel && (
              <span className="hidden xl:inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                <span>#{hud.stageId} {hud.stagePhaseLabel}</span>
                {hud.bgmTrackLabel && (
                  <span className="font-mono text-[10px] text-slate-500">· {hud.bgmTrackLabel}</span>
                )}
              </span>
            )}

            {/* HP */}
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="font-mono text-xs font-semibold text-slate-800 tabular-nums whitespace-nowrap">
                HP {hud.hp}/{hud.maxHp}
              </span>
              <div className="h-2 w-20 overflow-hidden rounded-sm bg-slate-200">
                <div
                  className={`h-full transition-[width] duration-150 ${
                    hpPct > 50 ? 'bg-emerald-600' : hpPct > 25 ? 'bg-amber-500' : 'bg-red-600'
                  }`}
                  style={{ width: `${hpPct}%` }}
                />
              </div>
            </div>

            {/* Witch MP or Thief Stamina */}
            {hud.maxMp > 0 && (
              <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums whitespace-nowrap">
                  MP {hud.mp}
                </span>
                <div className="h-2 w-16 overflow-hidden rounded-sm bg-slate-200">
                  <div className="h-full bg-blue-600 transition-[width] duration-75" style={{ width: `${mpPct}%` }} />
                </div>
              </div>
            )}
            {hud.maxStamina > 0 && (
              <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                <span className="font-mono text-xs font-semibold text-amber-800 tabular-nums whitespace-nowrap">
                  ST {hud.stamina}
                </span>
                <div className="h-2 w-16 overflow-hidden rounded-sm bg-slate-200">
                  <div className="h-full bg-amber-500 transition-[width] duration-75" style={{ width: `${stPct}%` }} />
                </div>
              </div>
            )}

            <span className="hidden lg:inline h-4 w-px bg-slate-200 shrink-0" aria-hidden="true" />
            <div className="hidden lg:flex items-center gap-2 text-xs text-slate-600 whitespace-nowrap shrink-0">
              <span className="font-semibold text-slate-900">{BODY_CLASS_BASE[hud.bodyClass].label}</span>
              <span aria-hidden="true">·</span>
              <span>{hud.playerLayer === 'ground' ? (hud.isFlying ? '飛翔' : '地上') : '地中'}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                {hud.activeWeaponIcon && (
                  <WeaponIconSvg iconType={hud.activeWeaponIcon} size={16} />
                )}
                {hud.activeWeaponName}
                {hud.isCharging && (
                  <span className="rounded bg-fuchsia-100 px-1 text-[10px] font-bold text-fuchsia-800">
                    溜め {Math.round((hud.chargeRatio || 0) * 100)}%
                  </span>
                )}
                {activeSlot && activeSlot.reloadLeft > 0 ? ` (リロード${activeSlot.reloadLeft}s)` : ''}
                {activeSlot && activeSlot.magSize > 0 && activeSlot.reloadLeft === 0 ? ` [${activeSlot.magLeft}/${activeSlot.magSize}]` : ''}
                {activeSlot && activeSlot.usesLeft !== null ? ` 残${activeSlot.usesLeft}` : ' ∞'}
              </span>
              {hud.overweightRatio > 0 && (
                <span className="font-mono font-semibold text-red-700">
                  重量超過!
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Ammo element selector */}
            <div className="flex items-center gap-0.5 rounded-md border border-slate-200 bg-slate-100 p-0.5">
              {(
                [
                  { el: 'blue', key: '1', label: '青', activeClass: 'bg-blue-600 text-white' },
                  { el: 'black', key: '2', label: '黒', activeClass: 'bg-slate-900 text-white' },
                  { el: 'yellow', key: '3', label: '黄', activeClass: 'bg-amber-500 text-slate-950' },
                ] as Array<{ el: AmmoElement; key: string; label: string; activeClass: string }>
              ).map((item) => (
                <button
                  key={item.el}
                  type="button"
                  onClick={() => engineRef.current?.setAmmoElement(item.el)}
                  className={`whitespace-nowrap shrink-0 rounded px-2 py-1 font-mono text-xs font-medium transition-colors ${
                    hud.ammoElement === item.el ? item.activeClass : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  {item.key}:{item.label}
                </button>
              ))}
            </div>

            {/* Strictly disabled grey Save indicator during missions */}
            <button
              type="button"
              disabled={inMission}
              onClick={() => handleOpenMenu('crypto')}
              className={`hidden sm:inline-flex whitespace-nowrap shrink-0 rounded-md px-2.5 py-1.5 text-xs font-medium ${
                inMission
                  ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                  : 'border border-blue-600 bg-blue-50 text-blue-800 hover:bg-blue-100'
              }`}
              title={inMission ? 'ミッション中はセーブできません' : 'セーブ画面を開く'}
            >
              {inMission ? 'セーブ不可' : 'セーブ'}
            </button>

            <button
              type="button"
              onClick={() => handleOpenMenu('params')}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              メニュー
            </button>
          </div>
        </header>

        {/* Main Canvas Viewport */}
        <main className="relative flex-1 min-h-0 overflow-hidden bg-white">
          <canvas
            ref={mainCanvasRef}
            onMouseMove={(e) => engineRef.current?.handleMouseMove(e.nativeEvent)}
            onMouseDown={(e) => engineRef.current?.handleMouseDown(e.nativeEvent)}
            onMouseUp={(e) => engineRef.current?.handleMouseUp(e.nativeEvent)}
            onContextMenu={(e) => engineRef.current?.handleContextMenu(e.nativeEvent)}
            className="block h-full w-full cursor-crosshair touch-none"
          />

          {/* Sniper Scope Active Badge */}
          {hud.phase === 'PLAYING' && hud.snipeMode && (
            <button
              type="button"
              onClick={() => engineRef.current?.toggleSnipeMode()}
              className="absolute top-3 right-3 z-20 inline-flex items-center gap-1.5 rounded-md border border-red-400 bg-red-950/90 px-3 py-1.5 text-xs font-bold text-red-100 shadow-md hover:bg-red-900"
            >
              <Crosshair className="h-3.5 w-3.5 text-red-300" />
              スナイプ中 (V解除)
            </button>
          )}

          {/* Virtual Touch Controls (Smartphone / Tablet) */}
          {hud.phase === 'PLAYING' && touchActive && (
            <TouchControls
              config={{ ...DEFAULT_TOUCH_CONFIG, ...(config.touchControls || {}) }}
              bodyClass={hud.bodyClass}
              ammoElement={hud.ammoElement}
              isSniperEquipped={Boolean(hud.isSniperEquipped)}
              snipeMode={Boolean(hud.snipeMode)}
              canToggleHole={hud.canToggleHole}
              playerLayer={hud.playerLayer}
              specialName={hud.specialName}
              specialUsesLeft={hud.specialUsesLeft}
              specialCooldownLeft={hud.specialCooldownLeft}
              isCharging={Boolean(hud.isCharging)}
              chargeRatio={hud.chargeRatio || 0}
              onMove={handleTouchMove}
              onAim={handleTouchAim}
              onAttack={handleTouchAttack}
              onAction={handleTouchAction}
              onSwitchWeapon={handleTouchSwitchWeapon}
              onReload={handleTouchReload}
              onSpecial={handleTouchSpecial}
              onToggleLayer={handleTouchToggleLayer}
              onToggleSnipe={handleTouchToggleSnipe}
              onSetAmmoElement={handleTouchSetAmmo}
            />
          )}

          {/* Quiet transient event toast */}
          {hud.phase === 'PLAYING' && hud.statusNote && (
            <div className="pointer-events-none absolute top-8 left-1/2 -translate-x-1/2 rounded-md border border-slate-300 bg-white/95 px-3.5 py-1.5 text-xs font-medium text-slate-800 shadow-sm">
              {hud.statusNote}
            </div>
          )}

          {/* Non-blocking auto-fade Operator Callout Toast (Human + Okinawa AI, Stage 11+ or creator preview) */}
          {hud.phase === 'PLAYING' && hud.operatorCallout && (
            <div
              className={`pointer-events-none absolute top-16 left-12 max-w-sm rounded-lg border px-3.5 py-2.5 shadow-md transition-opacity duration-300 ${
                hud.operatorCallout.speaker === 'human'
                  ? 'border-emerald-300 bg-white/95 text-slate-900'
                  : 'border-cyan-300 bg-slate-900/92 text-slate-50'
              }`}
              style={{
                opacity: Math.min(1, Math.max(0, hud.operatorCallout.life / 0.8)),
              }}
            >
              <div className="flex items-center justify-between gap-3 text-[10px] font-bold tracking-wide">
                <span
                  className={
                    hud.operatorCallout.speaker === 'human' ? 'text-emerald-700' : 'text-cyan-300'
                  }
                >
                  {hud.operatorCallout.speakerLabel}
                </span>
                <span className="font-mono opacity-60">
                  {hud.operatorCallout.tag === 'warn'
                    ? 'WARN'
                    : hud.operatorCallout.tag === 'boss_taunt' || hud.operatorCallout.tag === 'boss_equip_react'
                    ? 'BOSS'
                    : hud.operatorCallout.tag === 'layer'
                    ? 'LAYER'
                    : 'COMM'}
                </span>
              </div>
              <div className="mt-1 text-xs leading-snug">{hud.operatorCallout.text}</div>
            </div>
          )}

          {/* Bottom-left: Mission loot readout + Special gear + Contextual F burrow + controls */}
          {hud.phase === 'PLAYING' && (
            <div className="pointer-events-none absolute bottom-3 left-12 flex flex-col items-start gap-1.5 max-w-md">
              {hud.missionLoot.length > 0 && (
                <div className="rounded-md border border-purple-200 bg-white/95 px-2.5 py-1.5 text-[11px] text-slate-800 shadow-sm">
                  <div className="font-semibold text-purple-900">
                    ドロップ獲得候補 ({hud.missionLoot.length}件 · 撤退回収率20%)
                  </div>
                  <div className="mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5 font-mono text-[10px] text-slate-600">
                    {hud.missionLoot.slice(-5).map((m) => (
                      <span key={m.uid}>{m.item.name}(★{m.item.rarity})</span>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-1.5">
                {hud.canToggleHole && (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.tryToggleLayer()}
                    className="pointer-events-auto inline-flex items-center gap-1.5 rounded-md border border-amber-600 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-950 shadow-sm hover:bg-amber-100"
                  >
                    {hud.playerLayer === 'ground' ? (
                      <>
                        <ArrowDownToLine className="h-3.5 w-3.5" />
                        F: 地中へ入る
                      </>
                    ) : (
                      <>
                        <ArrowUpFromLine className="h-3.5 w-3.5" />
                        F: 地上へ出る
                      </>
                    )}
                  </button>
                )}

                {hud.isSniperEquipped && (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.toggleSnipeMode()}
                    className={`pointer-events-auto inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-mono text-[11px] font-semibold shadow-sm ${
                      hud.snipeMode
                        ? 'border-red-500 bg-red-600 text-white'
                        : 'border-slate-300 bg-white/95 text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <Crosshair className="h-3 w-3" />
                    V: {hud.snipeMode ? 'スナイプ解除' : 'スナイプモード'}
                  </button>
                )}

                {hud.specialName && (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.activateSpecialGear()}
                    className="pointer-events-auto rounded-md border border-slate-300 bg-white/95 px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-800 shadow-sm hover:bg-slate-50"
                  >
                    E:{hud.specialName} ({hud.specialUsesLeft}/{hud.specialMaxUses}
                    {hud.specialCooldownLeft > 0 ? ` · ${hud.specialCooldownLeft}s` : ''})
                  </button>
                )}
              </div>

              {hud.weaponSlots.length > 0 && (
                <div className="pointer-events-auto flex flex-wrap items-center gap-1 max-w-xl">
                  {hud.weaponSlots.map((slot, idx) => (
                    <button
                      key={`${slot.weaponId}-${idx}`}
                      type="button"
                      onClick={() => engineRef.current?.selectWeaponSlot(idx)}
                      className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-mono shadow-sm transition-colors ${
                        slot.active
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : slot.reloadLeft > 0
                          ? 'border-amber-400 bg-amber-50/95 text-amber-900'
                          : 'border-slate-300 bg-white/95 text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      <WeaponIconSvg iconType={slot.iconType || 'handgun'} size={12} accent={slot.active ? '#ffffff' : '#2563eb'} />
                      <span>#{idx + 1}</span>
                      {slot.reloadLeft > 0 ? (
                        <span className="font-bold">{slot.reloadLeft}s</span>
                      ) : slot.magSize > 0 ? (
                        <span>{slot.magLeft}/{slot.magSize}</span>
                      ) : null}
                      {slot.usesLeft !== null && slot.usesLeft < 9000 && (
                        <span className="opacity-80">残{slot.usesLeft}</span>
                      )}
                    </button>
                  ))}
                </div>
              )}

              <div className="hidden sm:block rounded bg-white/90 px-2.5 py-1 text-[11px] text-slate-600 border border-slate-200/80">
                WASD移動/十字キーorマウス向き/攻撃/Q切替/V狙撃/Rリロード/E特殊/Shift{hud.bodyClass === 'witch' ? '飛翔' : hud.bodyClass === 'thief' ? 'ダッシュ' : '移動'}/F地中/Escメニュー
              </div>
            </div>
          )}

          {/* Bottom-right live minimap */}
          <div className="absolute right-3 bottom-3 flex flex-col gap-1 rounded-md border border-slate-300 bg-white/95 p-2 shadow-sm">
            <canvas
              ref={minimapCanvasRef}
              width={136}
              height={136}
              className="block rounded-sm border border-slate-200"
            />
            <div className="flex items-center justify-between text-[10px] font-mono text-slate-600 tabular-nums">
              <span>敵 {hud.aliveEnemies}</span>
              <span>通路 {hud.tunnelCells}</span>
            </div>
            <div className="flex items-center justify-between gap-1 text-[10px] text-slate-500">
              <span className="inline-flex items-center gap-1"><span className="inline-block h-2 w-2 bg-slate-900" />地</span>
              <span className="inline-flex items-center gap-1"><span className="inline-block h-2 w-2 bg-blue-600" />空</span>
              <span className="inline-flex items-center gap-1"><span className="inline-block h-2 w-2 bg-amber-400 border border-amber-700" />現</span>
              <span className="inline-flex items-center gap-1"><span className="inline-block h-2 w-2 bg-amber-900" />潜</span>
              <span className="inline-flex items-center gap-1"><span className="inline-block h-2 w-2 bg-red-600" />Boss</span>
            </div>
          </div>

          {/* Ammo Drop Weapon Picker Overlay (only shown when 2+ equipped limited-use weapons need refill!) */}
          {hud.ammoPicker && (
            <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4">
              <div className="w-full max-w-sm rounded-lg border border-slate-300 bg-white p-5 shadow-xl space-y-3">
                <h2 className="text-base font-bold text-slate-900">
                  「弾」ドロップ — 補給する武器を選択
                </h2>
                <p className="text-xs text-slate-600">
                  使用回数を全回復する武器を選んでください（特殊兵装は回復対象外です）。
                </p>
                <div className="space-y-2">
                  {hud.ammoPicker.candidates.map((c) => (
                    <button
                      key={c.slotIndex}
                      type="button"
                      onClick={() => engineRef.current?.resolveAmmoPicker(c.slotIndex)}
                      className="flex w-full items-center justify-between rounded-md border border-blue-300 bg-blue-50 px-3.5 py-2.5 text-left text-xs font-semibold text-blue-950 hover:bg-blue-100"
                    >
                      <span>{c.name}</span>
                      <span className="font-mono tabular-nums">
                        残 {c.usesLeft} / {c.maxUses} → 全回復
                      </span>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => engineRef.current?.resolveAmmoPicker(null)}
                  className="w-full rounded-md border border-slate-300 bg-white py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  使わずにマップに残す
                </button>
              </div>
            </div>
          )}

          {/* TITLE SCREEN — Always lands here first with NEW GAME & LOAD GAME */}
          {hud.phase === 'TITLE' && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-900/35 p-4">
              <div className="w-full max-w-md rounded-lg border border-slate-300 bg-white p-7 shadow-xl text-center space-y-5">
                <div className="space-y-1.5">
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                    単身勇者（仮）
                  </h1>
                  <p className="text-xs text-slate-500">
                    120×120 3レイヤー（地上・空・地中）トップダウンアクション
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={handleNewGame}
                    className="rounded-md bg-slate-900 px-5 py-3.5 text-sm font-bold text-white hover:bg-slate-800 transition-colors"
                  >
                    NEW GAME
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenMenu('crypto')}
                    className="rounded-md border-2 border-blue-600 bg-blue-50 px-5 py-3.5 text-sm font-bold text-blue-900 hover:bg-blue-100 transition-colors"
                  >
                    LOAD GAME
                  </button>
                </div>

                {isCreatorMode && (
                  <div className="pt-2 border-t border-slate-200 flex items-center justify-center gap-4 text-xs">
                    <button
                      type="button"
                      onClick={() => handleOpenMenu('checks')}
                      className="text-slate-600 hover:text-slate-900 underline underline-offset-2"
                    >
                      検証チェック
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenMenu('gas')}
                      className="text-slate-600 hover:text-slate-900 underline underline-offset-2"
                    >
                      制作者用 Code.gs
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenMenu('share')}
                      className="text-slate-600 hover:text-slate-900 underline underline-offset-2"
                    >
                      共有リンク
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Mission Result Overlay (VICTORY / RETREAT / GAME_OVER) */}
          {(hud.phase === 'VICTORY' || hud.phase === 'RETREAT' || hud.phase === 'GAME_OVER') && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-900/45 p-4">
              <div className="w-full max-w-md rounded-lg border border-slate-300 bg-white p-6 shadow-xl space-y-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {hud.phase === 'VICTORY'
                      ? 'ミッションクリア！'
                      : hud.phase === 'RETREAT'
                      ? '撤退しました（回収率20%抽選）'
                      : 'HP 0 — 作戦失敗'}
                  </h2>
                  <p className="mt-1 font-mono text-xs text-slate-600 tabular-nums">
                    ステージ{hud.stageId} · 難易度 {hud.difficultyKey} ({hud.effectiveMultiplier}×)
                  </p>
                </div>

                {missionResult && missionResult.entries.length > 0 && (
                  <div className="max-h-48 overflow-y-auto rounded-md border border-slate-200 divide-y divide-slate-100 sheet-scroll">
                    {missionResult.entries.map((entry) => (
                      <div key={entry.uid} className="flex items-center justify-between px-3 py-2 text-xs">
                        <span className={entry.recovered ? 'font-semibold text-slate-900' : 'text-slate-400 line-through'}>
                          {entry.item.name} (★{entry.item.rarity})
                        </span>
                        <span className={`font-mono text-[11px] font-semibold ${entry.recovered ? 'text-emerald-700' : 'text-red-600'}`}>
                          {entry.recovered
                            ? entry.isNew
                              ? '回収 (NEW!)'
                              : `回収 (研究 ${entry.newCount}/100)`
                            : 'ロスト'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleReturnToHub}
                    className="flex-1 rounded-md bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
                  >
                    拠点へ戻る
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (engineRef.current) {
                        void performEncryptedSave(engineRef.current.getSavePayload(), 'リザルト時セーブ');
                      }
                      handleOpenMenu('crypto');
                    }}
                    className="rounded-md border border-blue-600 bg-blue-50 px-3.5 py-2.5 text-xs font-semibold text-blue-800 hover:bg-blue-100 whitespace-nowrap"
                  >
                    セーブ書き出し
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* BASE HUB (shown after NEW GAME / LOAD GAME / returning from mission) */}
      {hud.phase === 'HUB' && (
        <div className="absolute inset-0 z-20">
          <BaseHubModal
            profile={profile}
            config={config}
            effectiveMultiplier={hud.effectiveMultiplier}
            isCreatorMode={isCreatorMode}
            onUpdateProfile={handleUpdateProfile}
            onUpdateConfig={handleUpdateConfig}
            onStartMission={handleStartMission}
            onOpenSaveExport={() => {
              if (engineRef.current) {
                void performEncryptedSave(engineRef.current.getSavePayload(), '拠点セーブ');
              }
              handleOpenMenu('crypto');
            }}
            onOpenSaveImport={() => handleOpenMenu('crypto')}
            onOpenCreatorMenu={() => handleOpenMenu('checks')}
            onReturnToTitle={handleReturnToTitle}
          />
        </div>
      )}

      {/* Menu Modal (Save strictly disabled during missions; Creator tabs gated to dev host) */}
      <MenuModal
        open={menuOpen}
        initialTab={menuTab}
        inMission={inMission}
        isCreatorMode={isCreatorMode}
        sharedPlayerUrl={SHARED_PLAYER_URL}
        isPreviewingPlayerMode={isCreatorHost && !forcePlayQuery && previewPlayerMode}
        onPreviewPlayerMode={() => {
          setPreviewPlayerMode(true);
          handleUpdateConfig({ debugRevealStealth: false, allWeaponsUnlocked: false });
        }}
        onExitPreviewPlayerMode={() => setPreviewPlayerMode(false)}
        config={config}
        hud={hud}
        envelope={envelope}
        saveText={saveText}
        saveFeedback={saveFeedback}
        auditLogs={auditLogs}
        onClose={handleCloseMenu}
        onRetreatMission={() => engineRef.current?.retreatMission()}
        onReturnToHub={handleReturnToHub}
        onUpdateConfig={handleUpdateConfig}
        onResetWorld={() => engineRef.current?.startMission(hud.stageId)}
        onSelectWeapon={(id) => engineRef.current?.selectWeapon(id)}
        onSpawnAmbush={() => engineRef.current?.spawnTestAmbushNearPlayer()}
        onSpawnTunnelDemo={() => engineRef.current?.spawnBurrowedTunnelDemo()}
        onSpawnDrops={() => engineRef.current?.spawnTestDropsNearPlayer()}
        onSpawnEquipAndAmmo={() => engineRef.current?.spawnTestEquipmentAndAmmoDrops()}
        onDamageTest={() => engineRef.current?.damagePlayerForTest(25)}
        onTeleportMidBoss={() => engineRef.current?.teleportNearMidBoss()}
        onTeleportBoss={() => engineRef.current?.teleportNearBoss()}
        onSaveNow={() => {
          if (inMission) return;
          if (engineRef.current) {
            void performEncryptedSave(engineRef.current.getSavePayload(), '手動セーブ');
          }
        }}
        onImportSaveText={handleImportSaveText}
        onVerifyNow={() => {
          void handleVerifySave();
        }}
        onInjectTamper={() => {
          void handleInjectTamper();
        }}
        onClearSave={handleClearSave}
      />
      </div>
    </div>
  );
}
