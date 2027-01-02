import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Crosshair, FileText, Gamepad2, Map as MapIcon, Maximize2, Minimize2, Monitor, SlidersHorizontal, Smartphone, Swords, Skull, Volume2 } from 'lucide-react';
import { AudioEditor } from './components/AudioEditor';
import { BaseHubModal } from './components/BaseHubModal';
import { EnemyEditor } from './components/EnemyEditor';
import { HandoffPromptPanel } from './components/HandoffPromptPanel';
import { MapEditor } from './components/MapEditor';
import { MenuModal, MenuTab } from './components/MenuModal';
import { PixelPortrait } from './components/PixelPortrait';
import { detectDevicePlatform, shouldShowTouchControls, TouchControls } from './components/TouchControls';
import { WeaponEditor } from './components/WeaponEditor';
import { WeaponIconSvg } from './components/WeaponIconSvg';
import { BODY_CLASS_BASE, canClassEquipWeapon, getWeaponById } from './game/catalog';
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
import { bgmFX } from './game/bgm';
import { GameEngine } from './game/engine';
import { inferOperatorMood } from './game/pixelSprites';
import { isStageUnlocked } from './game/mapGen';
import {
  createDefaultProfile,
  grantEquipmentToProfile,
  normalizeProfile,
  recordStageScore,
} from './game/profile';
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
  TouchMode,
} from './game/types';

const SHARED_PLAYER_URL = 'https://tanshin-yusha.vercel.app';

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
  bgmVolume: 0.7,
  bgmMuted: false,
  zoom: 1.0,
  allWeaponsUnlocked: false,
  showGridHeaders: false,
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
  const testRangeReturnTabRef = useRef<'creator_weapons' | 'player_hub'>('player_hub');
  const [minimapMode, setMinimapMode] = useState<'solid' | 'translucent' | 'hidden'>(() => {
    try {
      const saved = window.localStorage.getItem('sheetant_minimap_mode');
      if (saved === 'solid' || saved === 'translucent' || saved === 'hidden') return saved;
    } catch {
      // ignore storage errors
    }
    return 'solid';
  });

  const handleSetMinimapMode = useCallback((mode: 'solid' | 'translucent' | 'hidden') => {
    setMinimapMode(mode);
    try {
      window.localStorage.setItem('sheetant_minimap_mode', mode);
    } catch {
      // ignore storage errors
    }
  }, []);

  const [menuOpen, setMenuOpen] = useState(false);
  const [menuTab, setMenuTab] = useState<MenuTab>('params');
  const menuOpenRef = useRef(false);
  const justExitedFsAtRef = useRef(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fsNote, setFsNote] = useState('');
  const [detectedPlatform] = useState<'pc' | 'touch'>(() => detectDevicePlatform());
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

  // Same-device browser auto-save (localStorage — larger limit than cookies, instant resume on same device)
  const [autoSaveEnabled, setAutoSaveEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('sheetant_auto_save_enabled_v1');
      if (saved === '0') return false;
      if (saved === '1') return true;
    } catch {
      // ignore storage errors
    }
    return true;
  });
  const [autoSaveStatus, setAutoSaveStatus] = useState('');
  const [titleResumeBusy, setTitleResumeBusy] = useState(false);
  const autoSaveEnabledRef = useRef(autoSaveEnabled);
  const skipNextHubAutoSaveRef = useRef(true);
  const hubAutoSaveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    autoSaveEnabledRef.current = autoSaveEnabled;
  }, [autoSaveEnabled]);

  useEffect(() => {
    menuOpenRef.current = menuOpen;
  }, [menuOpen]);

  useEffect(() => {
    const onFsChange = () => {
      const nowFs = Boolean(document.fullscreenElement);
      setIsFullscreen((prevFs) => {
        if (
          prevFs &&
          !nowFs &&
          engineRef.current?.getPhase() === 'PLAYING' &&
          !menuOpenRef.current
        ) {
          justExitedFsAtRef.current = Date.now();
          setMenuTab('params');
          setMenuOpen(true);
          engineRef.current.setPhase('PAUSED');
        }
        return nowFs;
      });
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Ensure Web Audio BGM context unlocks reliably on first interaction (Chrome/iframe policy)
  useEffect(() => {
    const unlockAudio = () => {
      bgmFX.unlock();
    };
    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    setFsNote('');
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        const target = document.documentElement;
        if (!target.requestFullscreen) {
          setFsNote('この環境ではフルスクリーン非対応です。ウェブアプリURLから開いてください。');
          return;
        }
        await target.requestFullscreen();
      }
    } catch {
      setFsNote('埋め込み画面の制限で切り替えできませんでした。ウェブアプリURLから開くと全画面表示できます。');
    }
  }, []);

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

  const triggerLocalAutoSave = useCallback(
    async (profileOverride?: PlayerProfile, reason = '自動セーブ') => {
      if (!autoSaveEnabledRef.current || !engineRef.current) return;
      if (engineRef.current.isTestRangeActive()) return;
      try {
        const enriched: SavePayload = {
          ...engineRef.current.getSavePayload(),
          profile: profileOverride || profileRef.current,
        };
        const exported = await exportEncryptedSaveText(enriched);
        setEnvelope(exported.envelope);
        setSaveText(exported.saveText);
        setAutoSaveStatus(`${reason}しました`);
      } catch {
        setAutoSaveStatus('自動セーブに失敗しました');
      }
    },
    []
  );

  const handleUpdateProfile = useCallback(
    (next: PlayerProfile) => {
      const normalized = normalizeProfile(next);
      profileRef.current = normalized;
      setProfile(normalized);
      engineRef.current?.setProfile(normalized);
      if (
        autoSaveEnabledRef.current &&
        !skipNextHubAutoSaveRef.current &&
        engineRef.current?.getPhase() === 'HUB' &&
        !engineRef.current.isTestRangeActive()
      ) {
        if (hubAutoSaveTimerRef.current !== null) {
          window.clearTimeout(hubAutoSaveTimerRef.current);
        }
        hubAutoSaveTimerRef.current = window.setTimeout(() => {
          hubAutoSaveTimerRef.current = null;
          void triggerLocalAutoSave(profileRef.current, '自動セーブ');
        }, 700);
      }
      skipNextHubAutoSaveRef.current = false;
    },
    [triggerLocalAutoSave]
  );

  useEffect(() => {
    return () => {
      if (hubAutoSaveTimerRef.current !== null) {
        window.clearTimeout(hubAutoSaveTimerRef.current);
      }
    };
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

      let isNewBest = false;
      if (result.outcome === 'VICTORY') {
        if ((result.maxHpBonusEarned || 0) > 0) {
          updatedProfile = {
            ...updatedProfile,
            permanentMaxHpBonus:
              (updatedProfile.permanentMaxHpBonus || 0) + (result.maxHpBonusEarned || 0),
          };
        }
        if (!updatedProfile.clearedStageIds.includes(result.stageId)) {
          updatedProfile = {
            ...updatedProfile,
            clearedStageIds: [...updatedProfile.clearedStageIds, result.stageId],
          };
        }
        if (result.score) {
          const scored = recordStageScore(updatedProfile, result.score);
          updatedProfile = scored.profile;
          isNewBest = scored.isNewBest;
        }
      }

      skipNextHubAutoSaveRef.current = true;
      handleUpdateProfile(updatedProfile);
      setMissionResult({ ...result, entries: resolvedEntries, isNewBest });

      // Same-device browser auto-save right after mission completion
      if (autoSaveEnabledRef.current && engineRef.current) {
        void triggerLocalAutoSave(updatedProfile, 'クリア後に自動セーブ');
      }
    },
    [handleUpdateProfile, triggerLocalAutoSave]
  );

  const performEncryptedSave = useCallback(
    async (payload: SavePayload, reason: string): Promise<string | null> => {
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
        return res.saveText;
      } catch (err) {
        setSaveFeedback('セーブテキストの作成に失敗しました。');
        pushLog(
          'VERIFY_FAIL',
          '暗号化セーブ作成に失敗しました',
          err instanceof Error ? err.message : String(err)
        );
        return null;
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

  const handleToggleAutoSave = useCallback((next: boolean) => {
    setAutoSaveEnabled(next);
    autoSaveEnabledRef.current = next;
    try {
      window.localStorage.setItem('sheetant_auto_save_enabled_v1', next ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    setAutoSaveStatus(next ? '自動セーブを有効にしました' : '自動セーブをオフにしました');
  }, []);

  const handleQuickLoadLocal = useCallback(async (): Promise<boolean> => {
    const res = await loadAndVerifyEncryptedState();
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
      setMenuOpen(false);
      setSaveFeedback('自動セーブから復元しました（拠点画面へ移動しました）');
      setAutoSaveStatus('復元しました');
      pushLog(
        'DECRYPT_OK',
        'この端末の自動セーブから復元完了',
        `クラス=${restoredProfile.bodyClass} · 難易度=${res.payload.difficultyKey}`
      );
      return true;
    }
    setSaveFeedback(res.reason);
    setAutoSaveStatus(res.reason);
    return false;
  }, [pushLog]);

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
    engine.setOnEnemyDefeated((key) => {
      const cur = profileRef.current;
      const existing = cur.defeatedEnemyKeys || [];
      if (existing.includes(key)) return;
      const next: PlayerProfile = {
        ...cur,
        defeatedEnemyKeys: [...existing, key],
      };
      profileRef.current = next;
      setProfile(next);
    });
    engine.setMinimapCanvas(minimapCanvasRef.current);
    engineRef.current = engine;
    engine.startLoop();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && Date.now() - justExitedFsAtRef.current < 200) {
        e.preventDefault();
        return;
      }
      if (e.code === 'KeyM' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
          const curPhase = engine.getPhase();
          if (curPhase === 'PLAYING' || curPhase === 'PAUSED') {
            e.preventDefault();
            setMinimapMode((prev) => {
              const next: 'solid' | 'translucent' | 'hidden' =
                prev === 'solid' ? 'translucent' : prev === 'translucent' ? 'hidden' : 'solid';
              try {
                window.localStorage.setItem('sheetant_minimap_mode', next);
              } catch {
                // ignore storage errors
              }
              return next;
            });
            return;
          }
        }
      }
      const menuCode = profileRef.current.keyBindings.menu;
      if (e.code === menuCode || e.code === 'Escape') {
        const curPhase = engine.getPhase();
        if (curPhase === 'TITLE' || curPhase === 'HUB') {
          if (menuOpenRef.current) {
            e.preventDefault();
            setMenuOpen(false);
          }
          return;
        }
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

    const onWindowMouseUp = (e: MouseEvent) => {
      engine.handleMouseUp(e);
    };
    const onWindowBlur = () => {
      engine.clearPointerState();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', engine.handleKeyUp);
    window.addEventListener('mouseup', onWindowMouseUp);
    window.addEventListener('blur', onWindowBlur);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', engine.handleKeyUp);
      window.removeEventListener('mouseup', onWindowMouseUp);
      window.removeEventListener('blur', onWindowBlur);
      engine.stopLoop();
      engineRef.current = null;
    };
  }, [performEncryptedSave, handleMissionEnd]);

  useEffect(() => {
    if (minimapMode !== 'hidden') {
      engineRef.current?.setMinimapCanvas(minimapCanvasRef.current);
    } else {
      engineRef.current?.setMinimapCanvas(null);
    }
  }, [minimapMode, hud.phase]);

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
  const handleTouchSetAmmo = useCallback((el: AmmoElement) => {
    engineRef.current?.setAmmoElement(el);
  }, []);

  const handleSetDeviceMode = useCallback(
    (enabled: TouchMode) => {
      const nextTouch = {
        ...DEFAULT_TOUCH_CONFIG,
        ...(config.touchControls || {}),
        enabled,
      };
      handleUpdateConfig({ touchControls: nextTouch });
    },
    [config.touchControls]
  );

  const touchActive = shouldShowTouchControls(config.touchControls);

  useEffect(() => {
    engineRef.current?.setTouchMode(touchActive);
  }, [touchActive]);

  const handleNewGame = () => {
    const fresh = createDefaultProfile();
    skipNextHubAutoSaveRef.current = true;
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
    const nextClass = canClassEquipWeapon(def, cur.bodyClass)
      ? cur.bodyClass
      : def.mpCost > 0
      ? 'witch'
      : def.allowedClasses[0];
    const nextOwned = { ...cur.ownedWeapons, [weaponId]: Math.max(1, cur.ownedWeapons[weaponId] || 0) };
    const rest = cur.equippedWeaponIds.filter(
      (id) => id !== weaponId && canClassEquipWeapon(getWeaponById(id), nextClass)
    );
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

  const handleLaunchTestRange = (cfg: import('./game/types').TestRangeConfig) => {
    testRangeReturnTabRef.current = cfg.sourceTab || 'player_hub';
    setMissionResult(null);
    setWorkspaceTab('game');
    engineRef.current?.startTestRange(cfg);
  };

  const handleExitTestRange = () => {
    engineRef.current?.exitTestRange();
    if (testRangeReturnTabRef.current === 'creator_weapons' && isCreatorMode) {
      setWorkspaceTab('weapons');
    }
  };

  return (
    <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-slate-50 text-slate-900">
      {/* Creator Mode 6-Screen Workspace Switcher (hidden on shared player URL!) */}
      {isCreatorMode && (
        <div className="flex h-9 shrink-0 items-center justify-between gap-2 overflow-x-auto border-b border-slate-300 bg-slate-900 px-3 text-xs text-slate-200">
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'game', label: 'ゲーム画面', icon: Gamepad2 },
                { id: 'weapons', label: '武器・体設定', icon: Swords },
                { id: 'enemies', label: '敵設定', icon: Skull },
                { id: 'map', label: 'マップ作成', icon: MapIcon },
                { id: 'audio', label: '音源', icon: Volume2 },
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
            <WeaponEditor
              onEquipAndTest={handleEquipAndTestWeapon}
              onLaunchTestRange={handleLaunchTestRange}
            />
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
        {isCreatorMode && workspaceTab === 'audio' && (
          <div className="absolute inset-0 z-40">
            <AudioEditor config={config} onUpdateConfig={handleUpdateConfig} />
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
        {/* Top Bar (hidden during active missions to maximize the play viewport) */}
        {!inMission && (
          <header className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-slate-300 bg-white px-4">
            <div className="flex items-center gap-3 min-w-0 overflow-hidden">
              <span className="whitespace-nowrap shrink-0 text-sm font-semibold tracking-tight text-slate-900">
                単身勇者（仮）
              </span>
              {config.showGridHeaders && (
                <>
                  <span className="h-4 w-px bg-slate-200 shrink-0" aria-hidden="true" />
                  <span className="whitespace-nowrap shrink-0 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs font-medium text-slate-700 tabular-nums">
                    {hud.cellLabel}
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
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
        )}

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

          {/* Touch-only floating menu button during missions (PC uses Esc) */}
          {inMission && touchActive && (
            <button
              type="button"
              onClick={() => handleOpenMenu('params')}
              className="absolute top-3 left-3 z-20 inline-flex items-center gap-1 rounded-md border border-slate-300/90 bg-white/90 px-2.5 py-1.5 text-xs font-semibold text-slate-800 shadow-sm hover:bg-white"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              メニュー
            </button>
          )}

          {/* Sniper Scope Active Badge (non-blocking indicator while holding attack) */}
          {hud.phase === 'PLAYING' && hud.snipeMode && (
            <div className="pointer-events-none absolute top-3 right-3 z-20 inline-flex items-center gap-1.5 rounded-md border border-red-400 bg-red-950/90 px-3 py-1.5 text-xs font-bold text-red-100 shadow-md">
              <Crosshair className="h-3.5 w-3.5 text-red-300" />
              スナイプ中 · 溜め {Math.round((hud.chargeRatio || 0) * 100)}%（離して発射）
            </div>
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
              onSetAmmoElement={handleTouchSetAmmo}
            />
          )}

          {/* Live Test Range Control Bar (non-destructive multi-weapon sandbox) */}
          {hud.phase === 'PLAYING' && hud.isTestRange && (
            <div className="absolute top-2 left-1/2 z-20 -translate-x-1/2 flex flex-wrap items-center justify-center gap-2 rounded-lg border-2 border-blue-500 bg-white/95 px-3.5 py-1.5 shadow-md text-[11px]">
              <span className="rounded bg-blue-600 px-2 py-0.5 font-bold text-white">
                実戦テスト
              </span>
              <span className="font-semibold text-slate-800">
                {hud.testRangeTargetLabel || 'サンドバッグ'}
                {hud.testRangeTargetMove ? '（AI稼働）' : '（不動）'}
              </span>
              <span className="h-3.5 w-px bg-slate-300" aria-hidden="true" />
              <span className="font-mono text-slate-800">
                累計 <strong>{hud.testRangeTotalDmg ?? 0}</strong> dmg ·{' '}
                <strong>{(hud.testRangeElapsedSec ?? 0).toFixed(1)}s</strong> ·{' '}
                DPS <strong className="text-blue-700">{(hud.testRangeDps ?? 0).toFixed(1)}</strong>
                {(hud.testRangeKills ?? 0) > 0 && ` · 撃破 ${hud.testRangeKills}`}
              </span>
              <button
                type="button"
                onClick={() => engineRef.current?.resetTestRangeStats()}
                className="rounded border border-slate-300 bg-slate-50 px-2.5 py-0.5 font-semibold text-slate-800 hover:bg-slate-100"
              >
                計測リセット
              </button>
              <button
                type="button"
                onClick={handleExitTestRange}
                className="rounded bg-slate-900 px-2.5 py-0.5 font-semibold text-white hover:bg-slate-700"
              >
                テスト終了
              </button>
            </div>
          )}

          {/* Mission Objective & Wave Bar (Ep 1-2 Intel / Ep 3 Defense / Ep 6-9 Assault) */}
          {hud.phase === 'PLAYING' && !hud.isTestRange && (hud.objectiveLabel || hud.waveLabel) && (
            <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 rounded-lg border border-slate-300 bg-white/95 px-4 py-1.5 shadow-sm min-w-[210px]">
              <div className="flex w-full items-center justify-between gap-3 text-[11px] font-bold text-slate-900">
                <span>{hud.objectiveLabel || hud.stagePhaseLabel}</span>
                {hud.waveLabel && (
                  <span className="font-mono text-[10px] text-orange-700">{hud.waveLabel}</span>
                )}
              </div>
              {typeof hud.objectiveProgress === 'number' && (
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={`h-full transition-[width] duration-150 ${
                      hud.phaseKind === 'intel'
                        ? 'bg-cyan-500'
                        : hud.phaseKind === 'defense'
                        ? 'bg-amber-500'
                        : 'bg-orange-600'
                    }`}
                    style={{ width: `${Math.round(hud.objectiveProgress * 100)}%` }}
                  />
                </div>
              )}
              {hud.phaseKind === 'defense' && typeof hud.defenseLockPercent === 'number' && (
                <div className="w-full space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
                    <span className={hud.defenseLockPercent >= 70 || hud.defensePlayerTooFar || (hud.defenseTouchingCount || 0) > 0 ? 'text-red-700' : 'text-slate-700'}>
                      サーバーロック {hud.defenseLockPercent}%
                    </span>
                    <span className="font-mono text-red-700">
                      {hud.defensePlayerTooFar ? '範囲外(+10%/s) ' : ''}
                      {(hud.defenseTouchingCount || 0) > 0 ? `接触${hud.defenseTouchingCount}体` : ''}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full transition-[width] duration-100 ${
                        hud.defenseLockPercent >= 70 ? 'bg-red-600' : 'bg-rose-500'
                      }`}
                      style={{ width: `${Math.min(100, Math.max(0, hud.defenseLockPercent))}%` }}
                    />
                  </div>
                </div>
              )}
              {hud.phaseKind === 'intel' && (
                <div className="font-mono text-[10px] text-cyan-800">
                  撃破 {hud.kills || 0}体 · 発見 {hud.alertsTriggered || 0}回
                  {(hud.dialogueTotal || 0) > 0 && (
                    <span className="ml-2 text-amber-800">
                      · 会話 {hud.dialoguesCollected || 0}/{hud.dialogueTotal}(任意)
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Quiet transient event toast */}
          {hud.phase === 'PLAYING' && hud.statusNote && (
            <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 rounded-md border border-slate-300/80 bg-white/88 px-3 py-1 text-[11px] font-medium text-slate-700 shadow-sm">
              {hud.statusNote}
            </div>
          )}

          {/* Subtle non-blocking Operator Callout strip with Famicom-style pixel portrait */}
          {hud.phase === 'PLAYING' && hud.operatorCallout && (
            <div
              className={`pointer-events-none absolute top-14 left-3 max-w-[300px] rounded border px-2 py-1.5 transition-opacity duration-300 ${
                hud.operatorCallout.speaker === 'human'
                  ? 'border-amber-300/70 bg-amber-50/88 text-slate-800'
                  : 'border-slate-400/50 bg-slate-900/80 text-slate-100'
              }`}
              style={{
                opacity: Math.min(0.95, Math.max(0, hud.operatorCallout.life / 0.8)),
              }}
            >
              <div className="flex items-start gap-2">
                <PixelPortrait
                  speaker={hud.operatorCallout.speaker === 'human' ? 'human' : 'os_ai'}
                  mood={inferOperatorMood(hud.operatorCallout.tag)}
                  size={34}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 text-[9px] font-semibold tracking-wide opacity-80">
                    <span className="truncate">{hud.operatorCallout.speakerLabel}</span>
                    <span className="font-mono shrink-0">
                      {hud.operatorCallout.tag === 'warn'
                        ? 'WARN'
                        : hud.operatorCallout.tag === 'boss_taunt' || hud.operatorCallout.tag === 'boss_equip_react'
                        ? 'BOSS'
                        : hud.operatorCallout.tag === 'layer'
                        ? 'LAYER'
                        : 'COMM'}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] leading-snug">{hud.operatorCallout.text}</div>
                </div>
              </div>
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

              {/* Unified Bottom-Left Player Status Panel (HP / MP / ST / Class / Active Weapon) */}
              <div className="w-80 rounded-md border border-slate-300 bg-white/95 px-2.5 py-2 shadow-sm backdrop-blur-[1px]">
                <div className="flex items-center justify-between gap-2 text-[11px] leading-tight">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-bold text-slate-900 shrink-0">
                      {BODY_CLASS_BASE[hud.bodyClass].label}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className={`font-semibold shrink-0 ${hud.isFlying ? 'text-blue-700' : 'text-slate-600'}`}>
                      {hud.playerLayer === 'ground'
                        ? hud.onLowWallPerch
                          ? '飛翔(壁上)'
                          : hud.flightPhase === 'takeoff'
                          ? '離陸'
                          : hud.flightPhase === 'landing'
                          ? '着地'
                          : hud.isFlying
                          ? '飛翔'
                          : '地上'
                        : '地中'}
                    </span>
                    {hud.overweightRatio > 0 && (
                      <span className="rounded bg-red-100 px-1 py-0.5 font-mono text-[10px] font-bold text-red-700 shrink-0">
                        重量超過!
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-[9px] text-slate-500 shrink-0">
                    右:切替/長押リロード · Esc:メニュー
                  </span>
                </div>

                {/* HP Bar */}
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="w-6 font-mono text-[10px] font-bold text-slate-700">HP</span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-sm bg-slate-200">
                    <div
                      className={`h-full transition-[width] duration-150 ${
                        hpPct > 50 ? 'bg-emerald-600' : hpPct > 25 ? 'bg-amber-500' : 'bg-red-600'
                      }`}
                      style={{ width: `${hpPct}%` }}
                    />
                  </div>
                  <span className="w-16 text-right font-mono text-[11px] font-semibold text-slate-900 tabular-nums">
                    {hud.hp}/{hud.maxHp}
                  </span>
                </div>

                {/* MP Bar (Witch) */}
                {hud.maxMp > 0 && (() => {
                  const mpWarnRed = Boolean(hud.mpExhausted) || mpPct < 20;
                  const mpWarnYellow = !mpWarnRed && mpPct < 50;
                  return (
                    <div className="mt-1 flex items-center gap-2">
                      <span className={`w-6 font-mono text-[10px] font-bold ${mpWarnRed ? 'text-red-700' : mpWarnYellow ? 'text-amber-600' : 'text-blue-700'}`}>MP</span>
                      <div className="h-2 flex-1 overflow-hidden rounded-sm bg-slate-200">
                        <div
                          className={`h-full transition-[width] duration-75 ${mpWarnRed ? 'bg-red-600' : mpWarnYellow ? 'bg-yellow-500' : 'bg-blue-600'}`}
                          style={{ width: `${mpPct}%` }}
                        />
                      </div>
                      <span className={`w-16 text-right font-mono text-[10px] font-semibold tabular-nums ${mpWarnRed ? 'text-red-700' : mpWarnYellow ? 'text-amber-700' : 'text-blue-800'}`}>
                        {hud.mpExhausted ? '全快待ち' : `${hud.mp}/${hud.maxMp}`}
                      </span>
                    </div>
                  );
                })()}

                {/* ST Bar (Thief / Stamina classes) */}
                {hud.maxStamina > 0 && (
                  <div className="mt-1 flex items-center gap-2">
                    <span className={`w-6 font-mono text-[10px] font-bold ${hud.staminaExhausted ? 'text-red-700' : 'text-amber-800'}`}>ST</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-sm bg-slate-200">
                      <div
                        className={`h-full transition-[width] duration-75 ${hud.staminaExhausted ? 'bg-red-600' : 'bg-amber-500'}`}
                        style={{ width: `${stPct}%` }}
                      />
                    </div>
                    <span className={`w-16 text-right font-mono text-[10px] font-semibold tabular-nums ${hud.staminaExhausted ? 'text-red-700' : 'text-amber-900'}`}>
                      {hud.staminaExhausted ? '全快待ち' : `${hud.stamina}/${hud.maxStamina}`}
                    </span>
                  </div>
                )}

                {/* Active Weapon Readout */}
                {(() => {
                  const witchWarnColor =
                    hud.bodyClass === 'witch' && hud.maxMp > 0
                      ? hud.mpExhausted || mpPct < 20
                        ? '#dc2626'
                        : mpPct < 50
                        ? '#eab308'
                        : undefined
                      : undefined;
                  return (
                <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-slate-200/80 pt-1 text-[11px]">
                  <span
                    className="inline-flex min-w-0 items-center gap-1 font-semibold text-slate-900"
                    style={witchWarnColor ? { color: witchWarnColor } : undefined}
                  >
                    {hud.activeWeaponIcon && (
                      <WeaponIconSvg iconType={hud.activeWeaponIcon} size={14} accent={witchWarnColor} />
                    )}
                    <span className="truncate">{hud.activeWeaponName}</span>
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] text-slate-700 tabular-nums">
                    {hud.isCharging && (
                      <span className="rounded bg-fuchsia-100 px-1 font-bold text-fuchsia-800">
                        溜め {Math.round((hud.chargeRatio || 0) * 100)}%
                      </span>
                    )}
                    {activeSlot && activeSlot.reloadLeft > 0 ? (() => {
                      const total = Math.max(activeSlot.reloadTime || 0, activeSlot.reloadLeft, 0.1);
                      const pct = Math.max(0, Math.min(100, (1 - activeSlot.reloadLeft / total) * 100));
                      return (
                        <span className="relative overflow-hidden rounded border border-amber-500 bg-amber-50 px-1.5 py-0.5 font-bold text-amber-950">
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-0 left-0 bg-amber-400/55 transition-[width] duration-75"
                            style={{ width: `${pct}%` }}
                          />
                          <span className="relative z-10">リロード {activeSlot.reloadLeft}s</span>
                        </span>
                      );
                    })() : activeSlot && activeSlot.magSize > 0 ? (
                      <span className="font-semibold">
                        [{activeSlot.magLeft}/{activeSlot.magSize}]
                      </span>
                    ) : null}
                    <span>
                      {activeSlot && activeSlot.usesLeft !== null ? `残${activeSlot.usesLeft}` : '∞'}
                    </span>
                  </span>
                </div>
                  );
                })()}
              </div>

              {hud.weaponSlots.length > 0 && (
                <div className="pointer-events-auto flex flex-wrap items-center gap-1 max-w-xl">
                  {hud.weaponSlots.map((slot, idx) => {
                    const isReloading = slot.reloadLeft > 0;
                    const reloadTotal = Math.max(slot.reloadTime || 0, slot.reloadLeft, 0.1);
                    const reloadPct = isReloading
                      ? Math.max(0, Math.min(100, (1 - slot.reloadLeft / reloadTotal) * 100))
                      : 0;
                    return (
                      <button
                        key={`${slot.weaponId}-${idx}`}
                        type="button"
                        onClick={() => engineRef.current?.selectWeaponSlot(idx)}
                        className={`relative overflow-hidden inline-flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-mono shadow-sm transition-colors ${
                          isReloading
                            ? slot.active
                              ? 'border-2 border-amber-500 bg-amber-50/95 text-amber-950 ring-1 ring-blue-500/70'
                              : 'border-2 border-amber-500 bg-amber-50/95 text-amber-950 hover:bg-amber-100/90'
                            : slot.active
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-300 bg-white/95 text-slate-800 hover:bg-slate-100'
                        }`}
                      >
                        {isReloading && (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-0 left-0 bg-amber-400/55 transition-[width] duration-75"
                            style={{ width: `${reloadPct}%` }}
                          />
                        )}
                        <span className="relative z-10 inline-flex items-center gap-1">
                          <WeaponIconSvg
                            iconType={slot.iconType || 'handgun'}
                            size={12}
                            accent={isReloading ? '#d97706' : slot.active ? '#ffffff' : '#2563eb'}
                          />
                          <span>#{idx + 1}</span>
                          {isReloading ? (
                            <span className="font-bold">{slot.reloadLeft}s</span>
                          ) : slot.magSize > 0 ? (
                            <span>{slot.magLeft}/{slot.magSize}</span>
                          ) : null}
                          {slot.usesLeft !== null && slot.usesLeft < 9000 && (
                            <span className="opacity-80">残{slot.usesLeft}</span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

            </div>
          )}

          {/* Bottom-right live minimap with click or M key toggle (表示 / 半透明 / 隠す) */}
          {minimapMode === 'hidden' ? (
            <button
              type="button"
              onClick={() => handleSetMinimapMode('solid')}
              className="absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-md border border-slate-300/90 bg-white/85 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 shadow-sm hover:bg-white"
              title="Mキーでも切替できます"
            >
              <MapIcon className="h-3.5 w-3.5" />
              ミニマップ (M)
            </button>
          ) : (
            <div
              className={`absolute right-3 bottom-3 flex flex-col gap-1 rounded-md border border-slate-300 bg-white/95 p-1.5 shadow-sm transition-opacity ${
                minimapMode === 'translucent' ? 'opacity-45 hover:opacity-90' : 'opacity-100'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[10px]">
                <span className="font-semibold text-slate-600">マップ (M)</span>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => handleSetMinimapMode('solid')}
                    className={`rounded px-1.5 py-0.5 font-medium ${
                      minimapMode === 'solid'
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    表示
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetMinimapMode('translucent')}
                    className={`rounded px-1.5 py-0.5 font-medium ${
                      minimapMode === 'translucent'
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    半透明
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetMinimapMode('hidden')}
                    className="rounded px-1.5 py-0.5 font-medium text-slate-600 hover:bg-slate-200"
                  >
                    隠す
                  </button>
                </div>
              </div>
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
          )}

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

                {envelope && (
                  <button
                    type="button"
                    disabled={titleResumeBusy}
                    onClick={() => {
                      setTitleResumeBusy(true);
                      void handleQuickLoadLocal().finally(() => setTitleResumeBusy(false));
                    }}
                    className="w-full rounded-md bg-blue-600 px-5 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 transition-colors"
                  >
                    <div>{titleResumeBusy ? '読み込み中...' : '続きから再開（この端末の自動セーブ）'}</div>
                    <div className="mt-0.5 font-mono text-[10px] font-normal text-blue-100">
                      最終保存: {new Date(envelope.savedAt).toLocaleString('ja-JP')}
                    </div>
                  </button>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={handleNewGame}
                    className="rounded-md bg-slate-900 px-5 py-3 text-sm font-bold text-white hover:bg-slate-800 transition-colors"
                  >
                    NEW GAME
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenMenu('crypto')}
                    className="rounded-md border-2 border-blue-600 bg-blue-50 px-5 py-3 text-sm font-bold text-blue-900 hover:bg-blue-100 transition-colors"
                  >
                    テキストで読込
                  </button>
                </div>

                <label className="inline-flex items-center justify-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoSaveEnabled}
                    onChange={(e) => handleToggleAutoSave(e.target.checked)}
                    className="h-3.5 w-3.5 accent-blue-600"
                  />
                  この端末のブラウザに自動セーブする
                </label>

                {/* Device Mode Selector (PC vs Smartphone/Tablet) */}
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-left space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-slate-700">操作デバイス</span>
                    <span className="font-mono text-[10px] text-slate-500">
                      自動判定: {detectedPlatform === 'touch' ? 'スマホ・タブレット' : 'パソコン'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'auto', label: '自動', icon: null },
                        { id: 'off', label: 'パソコン', icon: Monitor },
                        { id: 'on', label: 'スマホ等', icon: Smartphone },
                      ] as const
                    ).map((opt) => {
                      const Icon = opt.icon;
                      const active = (config.touchControls?.enabled ?? 'auto') === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleSetDeviceMode(opt.id)}
                          className={`inline-flex items-center justify-center gap-1 rounded border px-2 py-1.5 text-xs font-semibold transition-colors ${
                            active
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {Icon && <Icon className="h-3.5 w-3.5" />}
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[10px] text-slate-500">
                    ※Chromebook等はキーボード・トラックパッドがあれば「パソコン」として判定します。
                  </p>
                </div>

                {/* Fullscreen toggle directly on Title screen */}
                <div className="flex flex-col items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleToggleFullscreen()}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors"
                  >
                    {isFullscreen ? (
                      <>
                        <Minimize2 className="h-3.5 w-3.5" />
                        フルスクリーン解除
                      </>
                    ) : (
                      <>
                        <Maximize2 className="h-3.5 w-3.5" />
                        フルスクリーン表示
                      </>
                    )}
                  </button>
                  {fsNote && <p className="text-[11px] text-amber-800">{fsNote}</p>}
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

                {/* Clear Score Breakdown */}
                {hud.phase === 'VICTORY' && missionResult?.score && (
                  <div className="rounded-lg border border-indigo-200 bg-indigo-50/60 p-3.5 space-y-2 text-xs">
                    <div className="flex items-center justify-between border-b border-indigo-200 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-indigo-700 font-mono text-base font-black text-white">
                          {missionResult.score.rank}
                        </span>
                        <div>
                          <div className="font-mono text-base font-extrabold text-slate-900 tabular-nums">
                            {missionResult.score.totalScore.toLocaleString()} pt
                          </div>
                          <div className="text-[10px] text-slate-600">
                            クリア時間 {missionResult.score.clearTimeSec.toFixed(1)} 秒
                          </div>
                        </div>
                      </div>
                      {missionResult.isNewBest && (
                        <span className="rounded bg-amber-400 px-2 py-0.5 text-[10px] font-black text-slate-900">
                          NEW BEST
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-[11px] tabular-nums text-slate-700">
                      <div className="flex justify-between">
                        <span>クリア基本点</span>
                        <span className="text-slate-800">+{missionResult.score.baseScore ?? 1000}</span>
                      </div>
                      {missionResult.score.phaseKind !== 'defense' && (
                        <div className="flex justify-between">
                          <span>クリア時間報酬</span>
                          <span className="text-emerald-700">+{missionResult.score.timeBonus}</span>
                        </div>
                      )}
                      {(missionResult.score.dialogueTotal || 0) > 0 && (
                        <div className="flex justify-between">
                          <span>情報NPC ({missionResult.score.dialoguesCollected || 0}/{missionResult.score.dialogueTotal})</span>
                          <span className="text-amber-700 font-bold">+{missionResult.score.dialogueBonus || 0}</span>
                        </div>
                      )}
                      {missionResult.score.phaseKind === 'intel' && (missionResult.score.residentsTotal || 0) > 0 && (
                        <div className="flex justify-between">
                          <span>住民会話</span>
                          <span className="text-slate-700">
                            {missionResult.score.residentsSpoken || 0}/{missionResult.score.residentsTotal}人
                          </span>
                        </div>
                      )}
                      {missionResult.score.missionBonuses && missionResult.score.missionBonuses.length > 0 && (
                        <div className="col-span-2 mt-1 space-y-1 border-t border-slate-200 pt-1">
                          <div className="text-[10px] font-bold text-slate-500">ミッションボーナス</div>
                          {missionResult.score.missionBonuses.map((b, idx) => (
                            <div
                              key={`${b.label}-${idx}`}
                              className={`flex justify-between rounded px-2 py-0.5 ${
                                b.highlight
                                  ? 'border border-amber-400 bg-amber-100 text-amber-950 font-black'
                                  : 'bg-emerald-50 text-emerald-900 font-semibold'
                              }`}
                            >
                              <span>{b.label}</span>
                              <span>+{b.points.toLocaleString()}</span>
                            </div>
                          ))}
                        </div>
                      )}
                      <div className="flex justify-between mt-1">
                        <span>攻撃回数 ({missionResult.score.shotsFired}回)</span>
                        <span className="text-rose-700">-{missionResult.score.ammoPenalty}</span>
                      </div>
                      <div className="flex justify-between mt-1">
                        <span>
                          被ダメージ ({missionResult.score.damageTaken}
                          {missionResult.score.hitCount !== undefined ? ` / ${missionResult.score.hitCount}回` : ''})
                        </span>
                        <span className="text-rose-700">-{missionResult.score.damagePenalty}</span>
                      </div>
                      {missionResult.score.mpUsed > 0 && (
                        <div className="flex justify-between">
                          <span>消費MP ({missionResult.score.mpUsed})</span>
                          <span className="text-rose-700">-{missionResult.score.mpPenalty}</span>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span>発見回数 ({missionResult.score.alertsTriggered}回)</span>
                        <span className="text-rose-700">-{missionResult.score.alertPenalty}</span>
                      </div>
                      {(missionResult.score.npcKills || 0) > 0 && (
                        <div className="flex justify-between col-span-2 rounded bg-red-50 px-2 py-0.5 border border-red-200">
                          <span className="font-semibold text-red-900">
                            住民殺害 ({missionResult.score.npcKills}人)
                          </span>
                          <span className="text-red-700 font-bold">
                            -{missionResult.score.npcKillPenalty || 0}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {missionResult && (missionResult.maxHpBonusEarned || 0) > 0 && (
                  <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-900 flex items-center justify-between gap-2">
                    <span>
                      恒久 最大HP獲得（全職共通・タンクは×2）
                      <span className="ml-1.5 font-normal text-[10px] text-rose-700">
                        ドロップ+{missionResult.maxHpBonusFromDrop || 0} / スコア+{missionResult.maxHpBonusFromScore || 0}
                      </span>
                    </span>
                    <span className="font-mono text-rose-700 shrink-0">+{missionResult.maxHpBonusEarned}</span>
                  </div>
                )}
                {missionResult &&
                  missionResult.outcome !== 'VICTORY' &&
                  (missionResult.maxHpBonusDiscarded || 0) > 0 && (
                    <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-600 flex items-center justify-between">
                      <span>未クリアのため今回取得の最大HPドロップを破棄</span>
                      <span className="font-mono line-through">+{missionResult.maxHpBonusDiscarded}個</span>
                    </div>
                  )}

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
            onOpenMenu={() => handleOpenMenu('params')}
            onReturnToTitle={handleReturnToTitle}
            isFullscreen={isFullscreen}
            fsNote={fsNote}
            onToggleFullscreen={() => void handleToggleFullscreen()}
            menuOpen={menuOpen}
            onLaunchTestRange={handleLaunchTestRange}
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
          if (inMission || !engineRef.current) return Promise.resolve(null);
          return performEncryptedSave(engineRef.current.getSavePayload(), '手動セーブ');
        }}
        onImportSaveText={handleImportSaveText}
        onVerifyNow={() => {
          void handleVerifySave();
        }}
        onInjectTamper={() => {
          void handleInjectTamper();
        }}
        onClearSave={handleClearSave}
        isFullscreen={isFullscreen}
        fsNote={fsNote}
        onToggleFullscreen={() => void handleToggleFullscreen()}
        autoSaveEnabled={autoSaveEnabled}
        autoSaveStatus={autoSaveStatus}
        onToggleAutoSave={handleToggleAutoSave}
        onQuickLoadLocal={handleQuickLoadLocal}
      />
      </div>
    </div>
  );
}
