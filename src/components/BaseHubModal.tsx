import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Lock,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Square,
  Swords,
  Volume2,
  X,
} from 'lucide-react';
import {
  ARMOR_CATALOG,
  BODY_CLASS_BASE,
  canClassEquipWeapon,
  getAllEffectiveArmors,
  getAllEffectiveWeapons,
  getArmorById,
  getResearchBonusPct,
  getSpecialById,
  getWeaponById,
  SPECIAL_CATALOG,
  STAGE_CATALOG,
  TIER_DEFS,
  WEAPON_ARCHETYPE_LIST,
  WEAPON_CATALOG,
} from '../game/catalog';
import { BGM_TRACK_LIST, bgmFX } from '../game/bgm';
import { getCustomMap } from '../game/editorStore';
import { buildStagePreviewData, isStageUnlocked } from '../game/mapGen';
import {
  areOperatorsUnlocked,
  getStageIntel,
  REGION_DEFS,
} from '../game/regions';
import { computeWeapon30sDps } from '../game/weaponStats';
import { DpsTestLab } from './DpsTestLab';
import { GuideKnowledgePanel } from './GuideKnowledgeModal';
import { HubRankingPanel } from './hub/HubRankingPanel';
import { getAudioBudgetStats } from '../game/audioPack';
import { getPixelSpriteBudgetStats } from '../game/pixelSprites';
import { detectDevicePlatform, TOUCH_PRESET_VALUES } from './TouchControls';
import { WeaponIconSvg } from './WeaponIconSvg';
import {
  computeMaxHpFromProfile,
  computeWeightStats,
  getEffectivePermanentHpBonus,
  switchProfileBodyClass,
} from '../game/profile';
import { THIEF_DASH_CONFIG, WITCH_FLIGHT_CONFIG } from '../game/classRules';
import {
  BodyClass,
  ChargeEffectType,
  DEFAULT_KEY_BINDINGS,
  DEFAULT_TOUCH_CONFIG,
  DIFFICULTY_PRESETS,
  DifficultyKey,
  GameConfig,
  KeyBindings,
  PlayerProfile,
  TouchControlConfig,
  TouchLayoutPreset,
  TouchMode,
} from '../game/types';

type HubTab = 'home' | 'missions' | 'briefing' | 'difficulty' | 'equipment' | 'ranking' | 'guide' | 'config';
type EquipSubTab = 'weapon' | 'armor' | 'special' | 'test';
type EquipStep = 'class' | 'category' | 'weapon_type' | 'list' | 'detail';

const CHARGE_EFFECT_LABELS: Record<ChargeEffectType, string> = {
  none: 'なし（即射）',
  throw_distance: '投擲距離延長',
  magic_power_area: '魔法威力＆効果範囲',
  power_range: '威力＆射程増幅',
  slam_blast: '衝撃波＆吹飛し強化',
  beam_power: 'ビーム威力＆幅増幅',
};

const ReadOnlyStat: React.FC<{ label: string; value: string; accent?: string }> = ({
  label,
  value,
  accent,
}) => (
  <div className="rounded border border-slate-200 bg-white px-2.5 py-1.5">
    <div className="text-[10px] font-medium text-slate-500">{label}</div>
    <div className={`font-mono text-xs font-semibold tabular-nums ${accent || 'text-slate-900'}`}>
      {value}
    </div>
  </div>
);

const StagePreviewCanvas: React.FC<{
  stageId: number;
  floorColor: string;
  accentColor: string;
}> = ({ stageId, floorColor, accentColor }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const data = buildStagePreviewData(stageId);
    const w = canvas.width;
    const h = canvas.height;
    const cellW = w / data.size;
    const cellH = h / data.size;

    ctx.fillStyle = floorColor;
    ctx.fillRect(0, 0, w, h);

    for (let y = 0; y < data.size; y++) {
      for (let x = 0; x < data.size; x++) {
        const v = data.cells[y * data.size + x];
        if (v === 1) {
          ctx.fillStyle = '#334155';
          ctx.fillRect(x * cellW, y * cellH, Math.ceil(cellW), Math.ceil(cellH));
        } else if (v === 2) {
          ctx.fillStyle = '#1d4ed8';
          ctx.fillRect(x * cellW, y * cellH, Math.ceil(cellW), Math.ceil(cellH));
        }
      }
    }

    // Start marker (green)
    ctx.fillStyle = '#059669';
    ctx.beginPath();
    ctx.arc(data.startPos.x * w, data.startPos.y * h, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Mid-boss marker (amber)
    if (data.midBossPos) {
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.arc(data.midBossPos.x * w, data.midBossPos.y * h, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Boss marker (red)
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(data.bossPos.x * w, data.bossPos.y * h, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, w - 2, h - 2);
  }, [stageId, floorColor, accentColor]);

  return (
    <canvas
      ref={ref}
      width={260}
      height={260}
      className="h-52 w-52 sm:h-60 sm:w-60 rounded-lg bg-slate-100 shadow-inner shrink-0"
    />
  );
};

const KEY_LABELS: Array<{ key: keyof KeyBindings; label: string }> = [
  { key: 'moveUp', label: '移動（上）' },
  { key: 'moveDown', label: '移動（下）' },
  { key: 'moveLeft', label: '移動（左）' },
  { key: 'moveRight', label: '移動（右）' },
  { key: 'attack', label: '攻撃 / スナイプ溜め（左クリック併用）' },
  { key: 'switchWeapon', label: '武器切替（右クリック併用）' },
  { key: 'special', label: '特殊兵装' },
  { key: 'reload', label: 'リロード' },
  { key: 'ammoBlue', label: '弾属性: 青（空+地上）' },
  { key: 'ammoBlack', label: '弾属性: 黒（地上）' },
  { key: 'ammoYellow', label: '弾属性: 黄（地中）' },
  { key: 'toggleLayer', label: '地中出入口' },
  { key: 'menu', label: 'メニュー' },
];

function formatKeyCode(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'Space') return 'Space';
  if (code === 'ShiftLeft') return 'Shift (左)';
  if (code === 'ShiftRight') return 'Shift (右)';
  if (code === 'Escape') return 'Esc';
  return code;
}

interface BaseHubModalProps {
  profile: PlayerProfile;
  config: GameConfig;
  effectiveMultiplier: number;
  isCreatorMode: boolean;
  onUpdateProfile: (next: PlayerProfile) => void;
  onUpdateConfig: (partial: Partial<GameConfig>) => void;
  onStartMission: (stageId: number) => void;
  onOpenCreatorMenu: () => void;
  onOpenMenu: () => void;
  onReturnToTitle: () => void;
  isFullscreen: boolean;
  fsNote: string;
  onToggleFullscreen: () => void;
  menuOpen?: boolean;
  onLaunchTestRange?: (cfg: import('../game/types').TestRangeConfig) => void;
}

export const BaseHubModal: React.FC<BaseHubModalProps> = ({
  profile,
  config,
  effectiveMultiplier,
  isCreatorMode,
  onUpdateProfile,
  onUpdateConfig,
  onStartMission,
  onOpenCreatorMenu,
  onOpenMenu,
  onReturnToTitle,
  isFullscreen,
  fsNote,
  onToggleFullscreen,
  menuOpen = false,
  onLaunchTestRange,
}) => {
  const [hubTab, setHubTab] = useState<HubTab>('home');
  const detectedPlatform = detectDevicePlatform();
  const [equipTab, setEquipTab] = useState<EquipSubTab>('weapon');
  const [equipStep, setEquipStep] = useState<EquipStep>('class');
  const [regionIndex, setRegionIndex] = useState(0); // 0..9 (10 regions x 10 stages)
  const [selectedStageId, setSelectedStageId] = useState<number>(profile.selectedStageId || 1);
  const [returnToBriefing, setReturnToBriefing] = useState(false);
  const [lockedNotice, setLockedNotice] = useState('');
  const [confirmSortieOpen, setConfirmSortieOpen] = useState(false);
  const [rebindingKey, setRebindingKey] = useState<keyof KeyBindings | null>(null);
  const [wArchFilter, setWArchFilter] = useState('all');
  const [wTierFilter, setWTierFilter] = useState('all');
  const [detailWeaponId, setDetailWeaponId] = useState<string>(
    profile.equippedWeaponIds[0] || 'handgun'
  );
  const [detailArmorId, setDetailArmorId] = useState<string>(profile.equippedArmorId);
  const [previewTrackIdx, setPreviewTrackIdx] = useState<number>(0);
  const [previewPlaying, setPreviewPlaying] = useState<boolean>(false);
  const [previewUnderground, setPreviewUnderground] = useState<boolean>(false);
  const previewPlayingRef = useRef<boolean>(false);

  const bypassStageLocks = isCreatorMode && Boolean(config.previewAllStages);
  const maxUnlockedStageId = bypassStageLocks
    ? 100
    : Math.min(100, Math.max(0, ...(profile.clearedStageIds || [])) + 1);

  useEffect(() => {
    previewPlayingRef.current = previewPlaying;
  }, [previewPlaying]);

  useEffect(() => {
    if (hubTab !== 'config' && previewPlaying) {
      bgmFX.stop();
      setPreviewPlaying(false);
    }
  }, [hubTab, previewPlaying]);

  useEffect(() => {
    return () => {
      if (previewPlayingRef.current) {
        bgmFX.stop();
      }
    };
  }, []);

  useEffect(() => {
    bgmFX.setSettings(true, config.bgmVolume ?? 0.35, Boolean(config.bgmMuted));
    if (config.bgmMuted && previewPlaying) {
      setPreviewPlaying(false);
    }
  }, [config.bgmVolume, config.bgmMuted, previewPlaying]);

  const handleBackNav = () => {
    if (confirmSortieOpen) {
      setConfirmSortieOpen(false);
      return;
    }
    if (hubTab === 'difficulty') {
      setHubTab('briefing');
      return;
    }
    if (hubTab === 'briefing') {
      setHubTab('missions');
      return;
    }
    if (hubTab === 'equipment') {
      if (equipStep === 'detail') {
        setEquipStep('list');
        return;
      }
      if (equipStep === 'list') {
        setEquipStep(equipTab === 'weapon' ? 'weapon_type' : 'category');
        return;
      }
      if (equipStep === 'weapon_type') {
        setEquipStep('category');
        return;
      }
      if (equipStep === 'category') {
        setEquipStep('class');
        return;
      }
      if (returnToBriefing) {
        setReturnToBriefing(false);
        setHubTab('briefing');
        return;
      }
    }
    setHubTab('home');
  };

  // Escape / Backspace steps back cleanly (yields to MenuModal when open)
  useEffect(() => {
    if (rebindingKey || hubTab === 'home' || menuOpen) return;
    const onNavKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape' || e.key === 'Backspace') {
        e.preventDefault();
        handleBackNav();
      }
    };
    window.addEventListener('keydown', onNavKey);
    return () => window.removeEventListener('keydown', onNavKey);
  }, [hubTab, equipStep, equipTab, rebindingKey, confirmSortieOpen, returnToBriefing, menuOpen]);

  useEffect(() => {
    if (!rebindingKey) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape' && rebindingKey !== 'menu') {
        setRebindingKey(null);
        return;
      }
      onUpdateProfile({
        ...profile,
        keyBindings: {
          ...profile.keyBindings,
          [rebindingKey]: e.code,
        },
      });
      setRebindingKey(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [rebindingKey, profile, onUpdateProfile]);

  const classMeta = BODY_CLASS_BASE[profile.bodyClass];
  const armor = getArmorById(profile.equippedArmorId);
  const weightStats = computeWeightStats(profile);
  const maxHp = computeMaxHpFromProfile(profile);
  const effectivePermHp = getEffectivePermanentHpBonus(
    profile.bodyClass,
    profile.permanentMaxHpBonus
  );
  const special = profile.equippedSpecialId ? getSpecialById(profile.equippedSpecialId) : null;

  // Only show weapon archetypes allowed by the currently selected body class (MP weapons are Witch-only)
  const effectiveWeapons = getAllEffectiveWeapons();
  const allowedArchetypes = WEAPON_ARCHETYPE_LIST.filter((a) =>
    effectiveWeapons.some((w) => w.archetype === a.id && canClassEquipWeapon(w, profile.bodyClass))
  );

  // Reset archetype filter if class change made it invalid
  useEffect(() => {
    if (wArchFilter !== 'all' && !allowedArchetypes.some((a) => a.id === wArchFilter)) {
      setWArchFilter('all');
    }
  }, [profile.bodyClass, wArchFilter, allowedArchetypes]);

  // Append weapon (duplicates allowed, NO slot cap — stack up to weight limit!)
  const addWeaponEquip = (weaponId: string) => {
    const def = getWeaponById(weaponId);
    if (!canClassEquipWeapon(def, profile.bodyClass)) return;
    if (!profile.ownedWeapons[weaponId]) return;
    onUpdateProfile({
      ...profile,
      equippedWeaponIds: [...profile.equippedWeaponIds, weaponId],
    });
  };

  // Remove specific slot index from equipped loadout (keep at least 1)
  const removeWeaponSlot = (slotIdx: number) => {
    if (profile.equippedWeaponIds.length <= 1) return;
    onUpdateProfile({
      ...profile,
      equippedWeaponIds: profile.equippedWeaponIds.filter((_, idx) => idx !== slotIdx),
    });
  };

  // Remove last equipped occurrence of a weapon ID from table row
  const removeOneWeaponById = (weaponId: string) => {
    if (profile.equippedWeaponIds.length <= 1) return;
    const idx = profile.equippedWeaponIds.lastIndexOf(weaponId);
    if (idx < 0) return;
    removeWeaponSlot(idx);
  };

  const classWeaponCount = effectiveWeapons.filter((w) =>
    canClassEquipWeapon(w, profile.bodyClass)
  ).length;
  const classArmorCount = getAllEffectiveArmors().filter(
    (a) => a.bodyClass === profile.bodyClass
  ).length;
  const classSpecialCount = SPECIAL_CATALOG.filter((s) =>
    s.allowedClasses.includes(profile.bodyClass)
  ).length;

  const touchCfg: TouchControlConfig = {
    ...DEFAULT_TOUCH_CONFIG,
    ...(config.touchControls || profile.touchControls || {}),
  };

  const updateTouchCfg = (partial: Partial<TouchControlConfig>) => {
    const next: TouchControlConfig = {
      ...touchCfg,
      ...partial,
    };
    onUpdateConfig({ touchControls: next });
    onUpdateProfile({ ...profile, touchControls: next });
  };

  const handleUnlockAllForTest = () => {
    const ownedWeapons: Record<string, number> = { ...profile.ownedWeapons };
    const ownedArmors: Record<string, number> = { ...profile.ownedArmors };
    const ownedSpecials: Record<string, number> = { ...profile.ownedSpecials };
    for (const w of WEAPON_CATALOG) ownedWeapons[w.id] = Math.max(1, ownedWeapons[w.id] || 0);
    for (const a of ARMOR_CATALOG) ownedArmors[a.id] = Math.max(1, ownedArmors[a.id] || 0);
    for (const s of SPECIAL_CATALOG) ownedSpecials[s.id] = Math.max(1, ownedSpecials[s.id] || 0);
    onUpdateProfile({ ...profile, ownedWeapons, ownedArmors, ownedSpecials });
  };

  const handleAddResearchForTest = () => {
    const ownedWeapons = { ...profile.ownedWeapons };
    for (const wid of profile.equippedWeaponIds) {
      ownedWeapons[wid] = (ownedWeapons[wid] || 1) + 50;
    }
    const ownedArmors = {
      ...profile.ownedArmors,
      [profile.equippedArmorId]: (profile.ownedArmors[profile.equippedArmorId] || 1) + 50,
    };
    const ownedSpecials = { ...profile.ownedSpecials };
    if (profile.equippedSpecialId) {
      ownedSpecials[profile.equippedSpecialId] = (ownedSpecials[profile.equippedSpecialId] || 1) + 50;
    }
    onUpdateProfile({ ...profile, ownedWeapons, ownedArmors, ownedSpecials });
  };

  const activeRegion = REGION_DEFS[regionIndex] || REGION_DEFS[0];
  const stageSlice = STAGE_CATALOG.slice(activeRegion.startStage - 1, activeRegion.endStage);
  const selectedIntel = getStageIntel(selectedStageId);
  const operatorsUnlocked = areOperatorsUnlocked(profile.clearedStageIds, config.previewOperators);
  const weightPct = Math.min(100, Math.round((weightStats.totalWeight / Math.max(1, weightStats.weightLimit)) * 100));

  const visibleWeapons = effectiveWeapons
    .filter((w) => {
      if (!canClassEquipWeapon(w, profile.bodyClass)) return false;
      if (!(profile.ownedWeapons[w.id] > 0)) return false;
      if (wArchFilter !== 'all' && w.archetype !== wArchFilter) return false;
      if (wTierFilter !== 'all' && String(w.tierIndex) !== wTierFilter) return false;
      return true;
    })
    .slice(0, 180);

  const visibleArmors = getAllEffectiveArmors().filter((a) => {
    if (a.bodyClass !== profile.bodyClass) return false;
    if (!(profile.ownedArmors[a.id] > 0)) return false;
    if (wTierFilter !== 'all' && String(a.tierIndex) !== wTierFilter) return false;
    return true;
  });

  const ownedArchetypes = allowedArchetypes.filter((a) =>
    effectiveWeapons.some(
      (w) =>
        canClassEquipWeapon(w, profile.bodyClass) &&
        w.archetype === a.id &&
        (profile.ownedWeapons[w.id] || 0) > 0
    )
  );

  const selectedArchLabel =
    wArchFilter === 'all'
      ? 'すべて'
      : allowedArchetypes.find((a) => a.id === wArchFilter)?.label || '武器';

  const equippedWeaponsStrip = (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-slate-800">
          装備中の武器 ({profile.equippedWeaponIds.length}本)
        </span>
        <span
          className={`font-mono font-semibold tabular-nums ${
            weightStats.overweightRatio > 0 ? 'text-red-700' : 'text-slate-800'
          }`}
        >
          重量 {weightStats.totalWeight} / {weightStats.weightLimit}
          {weightStats.overweightRatio > 0 &&
            ` (超過 速度-${Math.round((1 - weightStats.speedMultiplierFromWeight) * 100)}%)`}
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {profile.equippedWeaponIds.map((wid, idx) => {
          const w = getWeaponById(wid);
          const canRemove = profile.equippedWeaponIds.length > 1;
          return (
            <button
              key={`${wid}-${idx}`}
              type="button"
              disabled={!canRemove}
              onClick={() => removeWeaponSlot(idx)}
              title={canRemove ? 'クリックでこの武器を外す' : '最低1本は必要です'}
              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                canRemove
                  ? 'border-blue-300 bg-blue-50/50 text-slate-900 hover:border-red-400 hover:bg-red-50'
                  : 'border-slate-300 bg-slate-100 text-slate-700 cursor-default'
              }`}
            >
              <WeaponIconSvg iconType={w.iconType} size={13} accent={w.elementless ? '#c026d3' : '#2563eb'} />
              <span>{w.name}</span>
              <span className="font-mono text-[10px] text-slate-500">({w.weight})</span>
              {canRemove && <X className="h-3 w-3 text-red-600" />}
            </button>
          );
        })}
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-sm bg-slate-200">
        <div
          className={`h-full transition-all ${
            weightStats.overweightRatio > 0 ? 'bg-red-600' : 'bg-slate-900'
          }`}
          style={{ width: `${weightPct}%` }}
        />
      </div>
    </div>
  );

  const equipTabLabel =
    equipTab === 'weapon'
      ? '武器'
      : equipTab === 'armor'
      ? '体装備'
      : equipTab === 'special'
      ? '特殊兵装'
      : '試し撃ち';

  const hubSectionTitle =
    hubTab === 'home'
      ? 'ホーム'
      : hubTab === 'missions'
      ? 'ミッション'
      : hubTab === 'briefing'
      ? `ブリーフィング (#${selectedStageId})`
      : hubTab === 'difficulty'
      ? `作戦危険度 (#${selectedStageId})`
      : hubTab === 'equipment'
      ? equipStep === 'class'
        ? '装備（職業選択）'
        : equipStep === 'category'
        ? `装備 · ${classMeta.label}`
        : equipStep === 'weapon_type'
        ? `装備 · ${classMeta.label} · 武器種選択`
        : equipStep === 'list'
        ? equipTab === 'weapon'
          ? `装備 · ${classMeta.label} · ${selectedArchLabel}`
          : `装備 · ${classMeta.label} · ${equipTabLabel}`
        : `装備詳細 · ${equipTabLabel}`
      : hubTab === 'ranking'
      ? '成績・記録'
      : hubTab === 'guide'
      ? '攻略知識'
      : 'コンフィグ';

  const backButtonSubLabel =
    hubTab === 'difficulty'
      ? 'ブリーフィング'
      : hubTab === 'briefing'
      ? 'ステージ選択'
      : hubTab === 'equipment'
      ? equipStep === 'detail'
        ? '一覧'
        : equipStep === 'list'
        ? equipTab === 'weapon'
          ? '武器種選択'
          : '部位選択'
        : equipStep === 'weapon_type'
        ? '部位選択'
        : equipStep === 'category'
        ? '職業選択'
        : returnToBriefing
        ? 'マップ説明'
        : 'Esc'
      : 'Esc';

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-slate-50 text-slate-900 overflow-hidden">
      {/* Hub Header */}
      <header className="flex items-stretch gap-2.5 sm:gap-3 border-b border-slate-300 bg-white px-2.5 sm:px-4 py-2 shrink-0">
        {hubTab !== 'home' && (
          <button
            type="button"
            onClick={handleBackNav}
            className="flex flex-col items-center justify-center gap-0.5 rounded-lg border border-slate-300 bg-slate-50 px-3 sm:px-4 text-slate-800 transition-colors hover:border-slate-400 hover:bg-slate-100 active:bg-slate-200 shrink-0 min-w-[68px] sm:min-w-[84px]"
            title="一つ前の画面に戻る (Esc / Backspace)"
          >
            <span className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold whitespace-nowrap">
              <ArrowLeft className="h-4 w-4 shrink-0" />
              戻る
            </span>
            <span className="text-[10px] font-medium text-slate-500 whitespace-nowrap leading-tight">
              {backButtonSubLabel}
            </span>
          </button>
        )}

        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 py-0.5">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
              {hubSectionTitle}
            </h1>
            <span className="font-mono text-xs text-slate-600 tabular-nums">
              {classMeta.label} · HP {maxHp}
              {profile.permanentMaxHpBonus > 0 && (
                <span className="ml-1 font-semibold text-rose-700">
                  {profile.bodyClass === 'witch'
                    ? `(永続+${effectivePermHp}/${profile.permanentMaxHpBonus}個)`
                    : `(永続+${effectivePermHp}個)`}
                </span>
              )}
              {profile.bodyClass === 'witch' ? ` · MP ${WITCH_FLIGHT_CONFIG.maxMp}` : ''}
              {profile.bodyClass === 'thief' ? ` · ST ${THIEF_DASH_CONFIG.maxStamina}` : ''}
              {' · '}
              重量 {weightStats.totalWeight}/{weightStats.weightLimit}
              {weightStats.overweightRatio > 0 && (
                <span className="ml-1.5 font-semibold text-red-700">
                  (超過 速度-{Math.round((1 - weightStats.speedMultiplierFromWeight) * 100)}%)
                </span>
              )}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenMenu}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              メニュー
            </button>
            {isCreatorMode && (
              <button
                type="button"
                onClick={onOpenCreatorMenu}
                className="rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 whitespace-nowrap"
              >
                制作者 / Code.gs
              </button>
            )}
            <button
              type="button"
              disabled={hubTab === 'home'}
              onClick={() => {
                setConfirmSortieOpen(false);
                setReturnToBriefing(false);
                setEquipStep('class');
                setHubTab('home');
              }}
              className={`rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                hubTab === 'home'
                  ? 'border-slate-200 bg-slate-50 text-slate-400 cursor-default'
                  : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
              }`}
            >
              ホームへ
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleFullscreen}
          className="flex flex-col items-center justify-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-3 sm:px-4 text-slate-800 transition-colors hover:border-slate-400 hover:bg-slate-100 active:bg-slate-200 shrink-0 min-w-[68px] sm:min-w-[80px]"
          title={isFullscreen ? 'フルスクリーンを解除' : 'フルスクリーン表示'}
        >
          {isFullscreen ? (
            <>
              <Minimize2 className="h-4 w-4 shrink-0" />
              <span className="text-[11px] font-bold whitespace-nowrap leading-tight">解除</span>
            </>
          ) : (
            <>
              <Maximize2 className="h-4 w-4 shrink-0" />
              <span className="text-[11px] font-bold whitespace-nowrap leading-tight">全画面</span>
            </>
          )}
        </button>
      </header>
      {fsNote && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-xs text-amber-900 shrink-0">
          {fsNote}
        </div>
      )}

      {/* Content */}
      <main className="sheet-scroll min-h-0 flex-1 overflow-y-auto px-3 sm:px-5 py-4 sm:py-5 pb-20 sm:pb-12">
        {hubTab === 'home' ? (
          <div className="mx-auto flex min-h-full max-w-4xl flex-col justify-start sm:justify-center gap-5 py-4 sm:py-6">
            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              <button
                type="button"
                onClick={() => setHubTab('missions')}
                className="group flex min-h-[220px] flex-col items-center justify-center gap-4 rounded-xl border-2 border-slate-300 bg-white p-6 text-center shadow-sm transition-all hover:border-blue-600 hover:bg-blue-50/40 hover:shadow-md"
              >
                <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-slate-900 text-white transition-transform group-hover:scale-105">
                  <Swords className="h-8 w-8" />
                </div>
                <div>
                  <div className="text-xl font-bold text-slate-900">ミッション</div>
                  <div className="mt-1 text-xs text-slate-500">
                    全100ステージ · 難易度 {config.difficultyKey} ({effectiveMultiplier}×)
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setReturnToBriefing(false);
                  setEquipStep('class');
                  setHubTab('equipment');
                }}
                className="group flex min-h-[220px] flex-col items-center justify-center gap-4 rounded-xl border-2 border-slate-300 bg-white p-6 text-center shadow-sm transition-all hover:border-blue-600 hover:bg-blue-50/40 hover:shadow-md"
              >
                <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-blue-600 text-white transition-transform group-hover:scale-105">
                  <Shield className="h-8 w-8" />
                </div>
                <div>
                  <div className="text-xl font-bold text-slate-900">装備</div>
                  <div className="mt-1 text-xs text-slate-500">
                    {classMeta.label} · 武器 {profile.equippedWeaponIds.length}本 · 重量 {weightStats.totalWeight}/{weightStats.weightLimit}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setHubTab('config')}
                className="group flex min-h-[220px] flex-col items-center justify-center gap-4 rounded-xl border-2 border-slate-300 bg-white p-6 text-center shadow-sm transition-all hover:border-blue-600 hover:bg-blue-50/40 hover:shadow-md"
              >
                <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-slate-700 text-white transition-transform group-hover:scale-105">
                  <SlidersHorizontal className="h-8 w-8" />
                </div>
                <div>
                  <div className="text-xl font-bold text-slate-900">コンフィグ</div>
                  <div className="mt-1 text-xs text-slate-500">
                    操作キー割り当て・BGM・環境設定
                  </div>
                </div>
              </button>
            </div>
            <div className="flex flex-col items-center gap-2.5">
              <button
                type="button"
                onClick={() => setHubTab('ranking')}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-slate-800 shadow-sm hover:border-blue-500 hover:bg-blue-50/50"
              >
                <span>成績・ステージランキングを見る</span>
                <span className="font-mono text-slate-500">
                  （記録 {Object.keys(profile.stageScores || {}).length}ステージ）
                </span>
              </button>
              <button
                type="button"
                onClick={() => setHubTab('guide')}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-slate-800 shadow-sm hover:border-blue-500 hover:bg-blue-50/50"
              >
                <BookOpen className="h-3.5 w-3.5 text-blue-600" />
                <span>攻略知識</span>
                <span className="font-mono text-slate-500">
                  （ステージ攻略 #{maxUnlockedStageId}まで・説明書）
                </span>
              </button>
            </div>
          </div>
        ) : (
        <div className="mx-auto max-w-6xl space-y-5">
          {hubTab === 'missions' && (
            <div className="space-y-5">
              {/* Stage List (10 Regions x 10 Stages) — Difficulty moved to its own step after selection */}
              <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">
                      作戦地区選択
                    </h2>
                    <p className="text-xs text-slate-500">
                      向かう地区と任務を選んでください。
                    </p>
                  </div>
                  <div className="text-xs font-medium text-slate-700">
                    達成:{' '}
                    <span className="font-mono font-bold text-slate-900">
                      {profile.clearedStageIds.length}/100
                    </span>
                    {operatorsUnlocked && (
                      <>
                        <span className="mx-2 text-slate-300">|</span>
                        通信:{' '}
                        <span className="font-bold text-emerald-700">2名体制</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Unlocked Region Tabs Only (hide locked districts completely) */}
                <div className="flex flex-wrap gap-1.5">
                  {REGION_DEFS.map((reg, idx) => ({ reg, idx }))
                    .filter(({ reg }) =>
                      isStageUnlocked(reg.startStage, profile.clearedStageIds, bypassStageLocks)
                    )
                    .map(({ reg, idx }) => {
                      const active = regionIndex === idx;
                      const regCleared = profile.clearedStageIds.filter(
                        (id) => id >= reg.startStage && id <= reg.endStage
                      ).length;
                      return (
                        <button
                          key={reg.id}
                          type="button"
                          onClick={() => {
                            setRegionIndex(idx);
                            setLockedNotice('');
                          }}
                          className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-left text-[11px] transition-colors ${
                            active
                              ? 'border-slate-900 bg-slate-900 text-white font-semibold'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <span className="font-mono opacity-75">D{reg.id}</span>
                          <span>{reg.themeLabel}</span>
                          <span className="font-mono text-[10px] opacity-75">({regCleared}/10)</span>
                        </button>
                      );
                    })}
                </div>

                {/* Region Theme Banner */}
                <div
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-xs"
                  style={{
                    backgroundColor: activeRegion.palette.floor,
                    borderColor: activeRegion.palette.accent,
                  }}
                >
                  <div className="font-semibold text-slate-900">
                    {activeRegion.name}
                    <span className="ml-2 font-mono text-[11px] font-normal text-slate-600">
                      (#{activeRegion.startStage}〜#{activeRegion.endStage})
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-700">{activeRegion.terrainNote}</div>
                </div>

                {lockedNotice && (
                  <div className="flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                    <Lock className="h-3.5 w-3.5 shrink-0" />
                    {lockedNotice}
                  </div>
                )}

                {/* Unlocked Stage Selection Grid Only (hide locked stages completely) */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                  {stageSlice
                    .filter((st) =>
                      isStageUnlocked(st.id, profile.clearedStageIds, bypassStageLocks)
                    )
                    .map((st) => {
                      const custom = getCustomMap(st.id);
                      const cleared = profile.clearedStageIds.includes(st.id);
                      const rec = profile.stageScores?.[st.id];
                      const ep = ((st.id - 1) % 10) + 1;
                      const phaseBadge =
                        ep <= 2
                          ? '情報'
                          : ep === 3
                          ? '防衛'
                          : ep <= 5
                          ? '突入'
                          : ep <= 7
                          ? '強襲撃'
                          : ep <= 9
                          ? '強襲時'
                          : 'BOSS';
                      const badgeCls =
                        ep <= 2
                          ? 'bg-cyan-100 text-cyan-800'
                          : ep === 3
                          ? 'bg-amber-100 text-amber-800'
                          : ep <= 5
                          ? 'bg-emerald-100 text-emerald-800'
                          : ep <= 7
                          ? 'bg-orange-100 text-orange-800'
                          : ep <= 9
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-red-100 text-red-800';
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => {
                            setLockedNotice('');
                            setSelectedStageId(st.id);
                            onUpdateProfile({ ...profile, selectedStageId: st.id });
                            setHubTab('briefing');
                          }}
                          className="flex min-h-[86px] flex-col justify-between rounded-lg border border-slate-300 bg-white p-3 text-left transition-all hover:border-blue-600 hover:bg-blue-50/50 hover:shadow-sm"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="inline-flex items-center gap-1 font-mono text-xs font-bold tabular-nums text-slate-900">
                              #{st.id}
                            </span>
                            <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${badgeCls}`}>
                              {phaseBadge}
                            </span>
                          </div>
                          <div className="mt-1.5 text-xs font-semibold leading-tight text-slate-800">
                            {custom ? custom.name : st.subtitle}
                          </div>
                          <div className="mt-1.5 flex items-center justify-between text-[10px]">
                            {custom ? (
                              <span className="font-semibold text-blue-700">カスタム</span>
                            ) : (
                              <span className="text-slate-500">{`第${ep}話`}</span>
                            )}
                            {rec ? (
                              <span className="inline-flex items-center gap-1 font-mono font-bold text-indigo-700">
                                <span>{rec.bestRank}</span>
                                <span>{rec.bestScore}</span>
                              </span>
                            ) : cleared ? (
                              <span className="inline-flex items-center gap-0.5 font-semibold text-emerald-700">
                                <Check className="h-3 w-3" />
                                済
                              </span>
                            ) : null}
                          </div>
                        </button>
                      );
                    })}
                </div>
              </section>
            </div>
          )}

          {hubTab === 'ranking' && <HubRankingPanel profile={profile} />}

          {hubTab === 'briefing' && (
            <div className="space-y-4">
              <section className="rounded-xl border border-slate-300 bg-white p-4 sm:p-6 shadow-sm space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-white">
                        #{selectedIntel.stageId}
                      </span>
                      <span className="rounded border border-slate-300 bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-800">
                        {selectedIntel.phaseLabel}
                      </span>
                      <span className="text-xs font-medium text-slate-600">
                        {selectedIntel.region.name}
                      </span>
                    </div>
                    <h2 className="text-lg font-bold text-slate-900">
                      {getCustomMap(selectedIntel.stageId)?.name ||
                        STAGE_CATALOG.find((s) => s.id === selectedIntel.stageId)?.subtitle ||
                        `作戦ステージ ${selectedIntel.stageId}`}
                    </h2>
                  </div>
                  <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700">
                    現在設定: {config.difficultyKey} ({effectiveMultiplier}×)
                  </div>
                </div>

                <div className="flex flex-col gap-5 md:flex-row md:items-start">
                  {/* Live Map Blueprint Preview */}
                  <div className="flex flex-col items-center gap-2 shrink-0">
                    <StagePreviewCanvas
                      stageId={selectedIntel.stageId}
                      floorColor={selectedIntel.region.palette.floor}
                      accentColor={selectedIntel.region.palette.accent}
                    />
                    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] text-slate-600">
                      <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />開始</span>
                      <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-orange-600" />中ボス</span>
                      <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-red-600" />ボス</span>
                      <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 bg-slate-700" />低壁</span>
                      <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 bg-blue-700" />高壁</span>
                    </div>
                  </div>

                  {/* Map Explanation & Intel */}
                  <div className="flex-1 space-y-3 text-xs">
                    <p className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5 text-slate-700 leading-relaxed">
                      {selectedIntel.region.terrainNote}
                    </p>
                    <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div className="rounded-md border border-slate-200 px-3 py-2">
                        <dt className="text-[11px] font-semibold text-slate-500">層構造</dt>
                        <dd className="mt-0.5 font-medium text-slate-900">{selectedIntel.layerSummary}</dd>
                      </div>
                      <div className="rounded-md border border-slate-200 px-3 py-2">
                        <dt className="text-[11px] font-semibold text-slate-500">戦域環境</dt>
                        <dd className="mt-0.5 font-medium text-slate-900">
                          {selectedIntel.region.isClosedSpace ? '閉所あり' : '開けた戦域'} /{' '}
                          {selectedIntel.region.hasAirThreat ? '航空戦力あり' : '航空戦力なし'}
                        </dd>
                      </div>
                      <div className="rounded-md border border-slate-200 px-3 py-2">
                        <dt className="text-[11px] font-semibold text-slate-500">現在の出撃装備</dt>
                        <dd className="mt-0.5 font-medium text-slate-900">
                          {classMeta.label} · 武器 {profile.equippedWeaponIds.length}本 · 重量 {weightStats.totalWeight}/{weightStats.weightLimit}
                          {weightStats.overweightRatio > 0 && (
                            <span className="ml-1 font-bold text-red-700">(超過)</span>
                          )}
                        </dd>
                      </div>
                    </dl>
                    <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-amber-950">
                      <span className="font-bold">警告: </span>
                      {selectedIntel.warning}
                    </div>
                    <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-blue-950">
                      <span className="font-bold">推奨装備: </span>
                      {selectedIntel.recommended}
                    </div>
                  </div>
                </div>

                {/* Primary Actions: Change Equipment / Back / Sortie */}
                <div className="grid grid-cols-1 gap-3 border-t border-slate-200 pt-4 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => setHubTab('missions')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    ステージ選択へ戻る
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReturnToBriefing(true);
                      setEquipStep('class');
                      setHubTab('equipment');
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border-2 border-blue-600 bg-blue-50 px-4 py-3 text-xs font-bold text-blue-900 hover:bg-blue-100"
                  >
                    <Shield className="h-4 w-4" />
                    装備を変更する
                  </button>
                  <button
                    type="button"
                    onClick={() => setHubTab('difficulty')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-3 text-sm font-bold text-white hover:bg-slate-800 shadow-sm"
                  >
                    <Play className="h-4 w-4" />
                    難易度を選んで進む
                  </button>
                </div>
              </section>
            </div>
          )}

          {hubTab === 'difficulty' && (
            <div className="mx-auto max-w-3xl space-y-4 py-4">
              <section className="rounded-xl border border-slate-300 bg-white p-5 sm:p-8 shadow-sm space-y-6">
                <div className="border-b border-slate-200 pb-4 text-center space-y-1">
                  <div className="text-xs font-medium text-slate-500">
                    #{selectedIntel.stageId} {selectedIntel.region.name} · {selectedIntel.phaseLabel}
                  </div>
                  <h2 className="text-xl font-bold text-slate-900">
                    作戦危険度を選択してください
                  </h2>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {DIFFICULTY_PRESETS.map((preset) => {
                    const active = config.difficultyKey === preset.key;
                    return (
                      <button
                        key={preset.key}
                        type="button"
                        onClick={() =>
                          onUpdateConfig({ difficultyKey: preset.key as DifficultyKey })
                        }
                        className={`rounded-lg border-2 px-3 py-4 text-center transition-all ${
                          active
                            ? 'border-blue-600 bg-blue-50 text-blue-950 shadow-sm'
                            : 'border-slate-200 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-50'
                        }`}
                      >
                        <div className="text-sm font-bold whitespace-nowrap">{preset.label}</div>
                        <div className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
                          {preset.key === 'Shura'
                            ? `${Math.max(32, config.shuraMultiplier)}×+`
                            : `${preset.multiplier}×`}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {config.difficultyKey === 'Shura' && (
                  <div className="flex items-center justify-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                    <span className="text-xs font-semibold text-slate-700 whitespace-nowrap">
                      危険度倍率（32倍以上）:
                    </span>
                    <input
                      type="number"
                      min={32}
                      max={10000}
                      value={Math.max(32, config.shuraMultiplier)}
                      onChange={(e) =>
                        onUpdateConfig({
                          shuraMultiplier: Math.max(32, Number(e.target.value) || 32),
                        })
                      }
                      className="w-28 rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-sm text-right tabular-nums"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 border-t border-slate-200 pt-5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setHubTab('briefing')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    ブリーフィングへ戻る
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmSortieOpen(true)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-3 text-sm font-bold text-white hover:bg-slate-800 shadow-sm"
                  >
                    <Play className="h-4 w-4" />
                    出撃する
                  </button>
                </div>
              </section>
            </div>
          )}

          {hubTab === 'equipment' && equipStep === 'class' && (
            <div className="mx-auto max-w-4xl space-y-4 py-1 sm:py-3">
              <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-slate-900">
                      職業を選んでください
                    </h2>
                    <p className="text-xs text-slate-500">
                      選んだ職業に合わせて装備できる武器・体装備・特殊兵装が切り替わります。
                    </p>
                  </div>
                  {isCreatorMode && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleUnlockAllForTest}
                        className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        全装備解放(検証)
                      </button>
                      <button
                        type="button"
                        onClick={handleAddResearchForTest}
                        className="rounded border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100"
                      >
                        研究+50(検証)
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {(['knight', 'witch', 'tank', 'thief'] as BodyClass[]).map((cls) => {
                    const m = BODY_CLASS_BASE[cls];
                    const active = profile.bodyClass === cls;
                    const baseHp = m.baseMaxHp * m.hpMult;
                    return (
                      <button
                        key={cls}
                        type="button"
                        onClick={() => {
                          if (profile.bodyClass !== cls) {
                            onUpdateProfile(switchProfileBodyClass(profile, cls));
                          }
                          setEquipStep('category');
                        }}
                        className={`flex flex-col gap-2 rounded-xl border-2 p-4 sm:p-5 text-left transition-all hover:shadow-md ${
                          active
                            ? 'border-blue-600 bg-blue-50/70'
                            : 'border-slate-200 bg-white hover:border-blue-400 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-base sm:text-lg font-bold text-slate-900">
                              {m.label}
                            </span>
                            {active && (
                              <span className="rounded bg-blue-600 px-2 py-0.5 text-[10px] font-bold text-white">
                                選択中
                              </span>
                            )}
                          </div>
                          <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
                            HP {baseHp} · 重量 {m.weightLimit}
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed text-slate-600">{m.summary}</p>
                        <div className="mt-auto pt-1 text-right text-[11px] font-semibold text-blue-700">
                          この職業で部位選択へ →
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {hubTab === 'equipment' && equipStep === 'category' && (
            <div className="mx-auto max-w-4xl space-y-4 py-1 sm:py-3">
              {/* Compact Current Loadout Summary */}
              <section className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="font-bold text-slate-900">{classMeta.label} の現在の装備</span>
                    <span>
                      <strong>体:</strong> {armor.name}
                    </span>
                    <span>
                      <strong>特殊:</strong> {special ? special.name : 'なし'}
                    </span>
                  </div>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      weightStats.overweightRatio > 0 ? 'text-red-700' : 'text-slate-800'
                    }`}
                  >
                    重量 {weightStats.totalWeight} / {weightStats.weightLimit}
                    {weightStats.overweightRatio > 0 &&
                      ` (超過 速度-${Math.round((1 - weightStats.speedMultiplierFromWeight) * 100)}%)`}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {profile.equippedWeaponIds.map((wid, idx) => {
                    const w = getWeaponById(wid);
                    const canRemove = profile.equippedWeaponIds.length > 1;
                    return (
                      <button
                        key={`${wid}-${idx}`}
                        type="button"
                        disabled={!canRemove}
                        onClick={() => removeWeaponSlot(idx)}
                        title={canRemove ? 'クリックでこの武器を外す' : '最低1本は必要です'}
                        className={`inline-flex items-center gap-1.5 rounded border px-2 py-1 text-[11px] font-medium transition-colors ${
                          canRemove
                            ? 'border-blue-300 bg-slate-50 text-slate-900 hover:border-red-400 hover:bg-red-50'
                            : 'border-slate-300 bg-slate-100 text-slate-700 cursor-default'
                        }`}
                      >
                        <WeaponIconSvg
                          iconType={w.iconType}
                          size={14}
                          accent={w.elementless ? '#c026d3' : '#2563eb'}
                        />
                        <span className="font-mono text-[10px] text-slate-500">#{idx + 1}</span>
                        <span>{w.name}</span>
                        <span className="font-mono text-[10px] text-slate-500">({w.weight})</span>
                        {canRemove && (
                          <span className="ml-0.5 inline-flex items-center rounded bg-red-100 p-0.5 text-red-700">
                            <X className="h-2.5 w-2.5" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-sm bg-slate-200">
                  <div
                    className={`h-full transition-all ${
                      weightStats.overweightRatio > 0 ? 'bg-red-600' : 'bg-slate-900'
                    }`}
                    style={{ width: `${weightPct}%` }}
                  />
                </div>
              </section>

              {/* 4 Category / Test Cards */}
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {(
                  [
                    {
                      id: 'weapon',
                      label: '武器',
                      sub: `所持 ${classWeaponCount}種 · 装備中 ${profile.equippedWeaponIds.length}本`,
                      icon: Swords,
                      iconBg: 'bg-slate-900 text-white',
                    },
                    {
                      id: 'armor',
                      label: '体装備',
                      sub: `所持 ${classArmorCount}種 · 現在 ${armor.name}`,
                      icon: Shield,
                      iconBg: 'bg-blue-600 text-white',
                    },
                    {
                      id: 'special',
                      label: '特殊兵装',
                      sub: `所持 ${classSpecialCount}種 · 現在 ${special ? special.name : 'なし'}`,
                      icon: Sparkles,
                      iconBg: 'bg-fuchsia-700 text-white',
                    },
                    {
                      id: 'test',
                      label: '試し撃ち',
                      sub: 'DPS確認・射撃場テスト',
                      icon: Play,
                      iconBg: 'bg-emerald-700 text-white',
                    },
                  ] as const
                ).map((cat) => {
                  const Icon = cat.icon;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setWTierFilter('all');
                        setEquipTab(cat.id);
                        setEquipStep(cat.id === 'weapon' ? 'weapon_type' : 'list');
                      }}
                      className="group flex items-center gap-4 rounded-xl border-2 border-slate-200 bg-white p-5 text-left shadow-sm transition-all hover:border-blue-600 hover:bg-blue-50/40 hover:shadow-md"
                    >
                      <div
                        className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105 ${cat.iconBg}`}
                      >
                        <Icon className="h-7 w-7" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-lg font-bold text-slate-900">{cat.label}</div>
                        <div className="mt-0.5 text-xs text-slate-600 truncate">{cat.sub}</div>
                      </div>
                      <span className="text-sm font-bold text-slate-400 group-hover:text-blue-600 shrink-0">
                        →
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {hubTab === 'equipment' && equipStep === 'weapon_type' && (
            <div className="mx-auto max-w-5xl space-y-3.5 py-1 sm:py-2">
              {equippedWeaponsStrip}

              <section className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900">武器種を選んでください</h2>
                  <span className="text-xs text-slate-500">
                    所持武器種 {ownedArchetypes.length}種
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
                  <button
                    type="button"
                    onClick={() => {
                      setWArchFilter('all');
                      setWTierFilter('all');
                      setEquipTab('weapon');
                      setEquipStep('list');
                    }}
                    className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 p-3 text-center transition-all hover:border-blue-600 hover:bg-blue-50/40 ${
                      wArchFilter === 'all'
                        ? 'border-blue-500 bg-blue-50/50'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-white">
                      <Swords className="h-5 w-5" />
                    </div>
                    <div className="text-xs font-bold text-slate-900">すべて</div>
                    <div className="font-mono text-[10px] text-slate-500">
                      {classWeaponCount}種所持
                    </div>
                  </button>

                  {ownedArchetypes.map((a) => {
                    const ownedCount = effectiveWeapons.filter(
                      (w) =>
                        canClassEquipWeapon(w, profile.bodyClass) &&
                        w.archetype === a.id &&
                        (profile.ownedWeapons[w.id] || 0) > 0
                    ).length;
                    const eqCount = profile.equippedWeaponIds.filter(
                      (id) => getWeaponById(id).archetype === a.id
                    ).length;
                    const active = wArchFilter === a.id;
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => {
                          setWArchFilter(a.id);
                          setWTierFilter('all');
                          setEquipTab('weapon');
                          setEquipStep('list');
                        }}
                        className={`relative flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 p-3 text-center transition-all hover:border-blue-600 hover:bg-blue-50/40 ${
                          active
                            ? 'border-blue-500 bg-blue-50/50'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        {eqCount > 0 && (
                          <span className="absolute right-1.5 top-1.5 rounded bg-blue-600 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                            装備{eqCount}
                          </span>
                        )}
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50">
                          <WeaponIconSvg
                            iconType={a.id}
                            size={24}
                            accent={a.id === 'laser' || a.id === 'magic_wings' ? '#c026d3' : '#2563eb'}
                          />
                        </div>
                        <div className="text-xs font-bold text-slate-900 leading-tight">{a.label}</div>
                        <div className="font-mono text-[10px] text-slate-500">
                          {ownedCount}種所持
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {hubTab === 'equipment' && equipStep === 'list' && (
            <div className="space-y-3">
              {/* Compact Equipped Strip for Weapon / Armor / Special */}
              {equipTab === 'weapon' && equippedWeaponsStrip}

              {equipTab === 'armor' && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs">
                  <div>
                    <span className="font-semibold text-slate-700">装備中: </span>
                    <span className="font-bold text-slate-900">{armor.name}</span>
                    <span className="ml-2 font-mono text-[11px] text-slate-600">
                      (HP+{armor.hpBonus} / 火力+{armor.damageBonusPct}% / 遠耐性+{armor.rangedResistPct}% / 正面+{armor.frontResistPct}% / 回避+{armor.evasionPct}%)
                    </span>
                  </div>
                  <span className="font-mono font-semibold text-slate-700 tabular-nums">
                    重量上限 {weightStats.weightLimit}
                  </span>
                </div>
              )}

              {equipTab === 'special' && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs">
                  <div>
                    <span className="font-semibold text-slate-700">装備中: </span>
                    <span className="font-bold text-slate-900">{special ? special.name : 'なし'}</span>
                  </div>
                  <span className="font-mono text-slate-600 tabular-nums">
                    重量 {weightStats.totalWeight} / {weightStats.weightLimit}
                  </span>
                </div>
              )}

              {/* Specific Selection Panel */}
              <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
                {equipTab === 'test' && (
                  <div className="bg-slate-50">
                    <DpsTestLab
                      mode="player"
                      profile={profile}
                      initialWeaponId={detailWeaponId}
                      initialArmorId={detailArmorId}
                      onLaunchTestRange={onLaunchTestRange}
                    />
                  </div>
                )}

                {equipTab !== 'special' && equipTab !== 'test' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 sm:px-4 py-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      {equipTab === 'weapon' && (
                        <span className="rounded bg-slate-100 px-2 py-1 text-[11px] font-bold text-slate-800">
                          {selectedArchLabel} ({visibleWeapons.length}件)
                        </span>
                      )}
                      {equipTab === 'armor' && (
                        <span className="rounded bg-slate-100 px-2 py-1 text-[11px] font-bold text-slate-800">
                          体装備 ({visibleArmors.length}件)
                        </span>
                      )}
                      <select
                        value={wTierFilter}
                        onChange={(e) => setWTierFilter(e.target.value)}
                        className="rounded border border-slate-300 bg-white px-2 py-1"
                      >
                        <option value="all">難易度帯: すべて</option>
                        {TIER_DEFS.map((t, i) => ({ t, i }))
                          .filter(({ i }) =>
                            equipTab === 'weapon'
                              ? effectiveWeapons.some(
                                  (w) =>
                                    canClassEquipWeapon(w, profile.bodyClass) &&
                                    (wArchFilter === 'all' || w.archetype === wArchFilter) &&
                                    w.tierIndex === i &&
                                    (profile.ownedWeapons[w.id] || 0) > 0
                                )
                              : getAllEffectiveArmors().some(
                                  (a) =>
                                    a.bodyClass === profile.bodyClass &&
                                    a.tierIndex === i &&
                                    (profile.ownedArmors[a.id] || 0) > 0
                                )
                          )
                          .map(({ t, i }) => (
                            <option key={t.key} value={String(i)}>
                              {t.label} ({t.suffix})
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>
                )}

                <div className="sheet-scroll min-w-0 max-h-[60vh] overflow-auto">
                  {equipTab === 'weapon' && (
                    <table className="w-full text-left text-xs">
                      <thead className="sticky top-0 z-10 bg-slate-50 text-slate-600 border-b border-slate-200">
                        <tr>
                          <th className="px-2 py-2 font-medium whitespace-nowrap">装備</th>
                          <th className="px-2 py-2 w-9 text-center">絵</th>
                          <th className="px-2.5 py-2 font-medium whitespace-nowrap">武器名</th>
                          <th className="px-2 py-2 font-medium text-right whitespace-nowrap">威力</th>
                          <th className="px-2 py-2 font-medium text-right whitespace-nowrap text-blue-700">DPS(30s)</th>
                          <th className="px-2 py-2 font-medium text-right whitespace-nowrap">射程</th>
                          <th className="px-2 py-2 font-medium text-right whitespace-nowrap">連射</th>
                          <th className="px-2 py-2 font-medium text-right whitespace-nowrap">爆風</th>
                          <th className="px-2 py-2 font-medium text-right whitespace-nowrap">弾/リロード/総弾</th>
                          <th className="px-2 py-2 font-medium text-center whitespace-nowrap">詳細</th>
                          <th className="px-2 py-2 font-medium text-right whitespace-nowrap">重量</th>
                          {profile.bodyClass === 'witch' && (
                            <th className="px-2 py-2 font-medium text-right whitespace-nowrap">MP</th>
                          )}
                          <th className="px-2 py-2 font-medium text-right whitespace-nowrap">研究</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {visibleWeapons.map((w) => {
                          const count = profile.ownedWeapons[w.id] || 0;
                          const owned = count > 0;
                          const equippedCount = profile.equippedWeaponIds.filter((id) => id === w.id).length;
                          const bonusPct = getResearchBonusPct(count);
                          return (
                            <tr
                              key={w.id}
                              onClick={() => {
                                setDetailWeaponId(w.id);
                                setEquipStep('detail');
                              }}
                              className={`cursor-pointer transition-colors hover:bg-blue-50/60 ${
                                equippedCount > 0 ? 'bg-blue-50/40' : 'bg-white'
                              }`}
                            >
                              <td
                                className="px-2 py-1.5 whitespace-nowrap"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={!owned}
                                    onClick={() => {
                                      setDetailWeaponId(w.id);
                                      addWeaponEquip(w.id);
                                    }}
                                    className={`rounded px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
                                      owned
                                        ? equippedCount > 0
                                          ? 'bg-blue-600 text-white hover:bg-blue-700'
                                          : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
                                        : 'text-slate-400 cursor-not-allowed'
                                    }`}
                                  >
                                    {equippedCount > 0 ? `+装備(${equippedCount})` : '+装備'}
                                  </button>
                                  {equippedCount > 0 && profile.equippedWeaponIds.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => removeOneWeaponById(w.id)}
                                      className="rounded border border-red-300 bg-red-50 px-2 py-1 text-[11px] font-bold text-red-700 hover:bg-red-100 whitespace-nowrap"
                                      title="この武器を1本外す"
                                    >
                                      -外す
                                    </button>
                                  )}
                                </div>
                              </td>
                              <td className="px-2 py-1.5 text-center">
                                <div className="inline-flex h-6 w-6 items-center justify-center rounded border border-slate-200 bg-white">
                                  <WeaponIconSvg
                                    iconType={w.iconType}
                                    size={17}
                                    accent={w.elementless ? '#c026d3' : '#2563eb'}
                                  />
                                </div>
                              </td>
                              <td className="px-2.5 py-1.5 whitespace-nowrap">
                                <span className="font-semibold text-slate-900">{w.name}</span>
                                {w.elementless && (
                                  <span className="ml-1 rounded bg-fuchsia-100 px-1 py-0.5 text-[10px] font-medium text-fuchsia-800">
                                    無属性
                                  </span>
                                )}
                              </td>
                              <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap font-semibold">
                                {w.damage}
                              </td>
                              <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap font-semibold text-blue-700">
                                {computeWeapon30sDps(w).dps}
                              </td>
                              <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                                {w.range.toFixed(1)}m
                              </td>
                              <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                                {w.fireCooldown.toFixed(2)}s
                              </td>
                              <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                                {w.aoeRadius > 0 ? `${w.aoeRadius.toFixed(1)}m` : '—'}
                              </td>
                              <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                                {w.magSize > 0 ? `${w.magSize}発` : '—'} /{' '}
                                {w.reloadTime > 0 ? `${w.reloadTime}s` : '—'} /{' '}
                                {w.maxUses !== null ? `${w.maxUses}` : '∞'}
                              </td>
                              <td
                                className="px-2 py-1.5 text-center whitespace-nowrap"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDetailWeaponId(w.id);
                                    setEquipStep('detail');
                                  }}
                                  className="rounded border border-blue-300 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-800 hover:bg-blue-100 whitespace-nowrap"
                                >
                                  詳細
                                </button>
                              </td>
                              <td className="px-2 py-1.5 text-right font-mono tabular-nums">{w.weight}</td>
                              {profile.bodyClass === 'witch' && (
                                <td className="px-2 py-1.5 text-right font-mono tabular-nums text-fuchsia-700">
                                  {w.mpCost > 0 ? w.mpCost : '—'}
                                </td>
                              )}
                              <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                                {`${count}(+${bonusPct}%)`}
                              </td>
                            </tr>
                          );
                        })}
                        {visibleWeapons.length === 0 && (
                          <tr>
                            <td
                              colSpan={profile.bodyClass === 'witch' ? 13 : 12}
                              className="px-4 py-8 text-center text-xs text-slate-500"
                            >
                              該当する所持武器がありません。
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  )}

                  {equipTab === 'armor' && (
                    <table className="w-full text-left text-xs">
                      <thead className="sticky top-0 z-10 bg-slate-50 text-slate-600 border-b border-slate-200">
                        <tr>
                          <th className="px-2.5 py-2 font-medium whitespace-nowrap">操作</th>
                          <th className="px-2.5 py-2 font-medium whitespace-nowrap">体装備名</th>
                          <th className="px-2 py-2 font-medium text-center whitespace-nowrap">詳細</th>
                          <th className="px-2 py-2 font-medium whitespace-nowrap">特徴</th>
                          <th className="px-2 py-2 font-medium text-right whitespace-nowrap">重量上限</th>
                          <th className="px-2 py-2 font-medium text-right whitespace-nowrap">HP補正</th>
                          <th className="px-2 py-2 font-medium text-right whitespace-nowrap">火力%</th>
                          <th className="px-2 py-2 font-medium text-right whitespace-nowrap">飛翔%</th>
                          <th className="px-2 py-2 font-medium text-right whitespace-nowrap">遠耐性%</th>
                          <th className="px-2 py-2 font-medium text-right whitespace-nowrap">正面%</th>
                          <th className="px-2 py-2 font-medium text-right whitespace-nowrap">回避%</th>
                          <th className="px-2 py-2 font-medium text-right whitespace-nowrap">研究</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                        {visibleArmors.map((a) => {
                          const count = profile.ownedArmors[a.id] || 0;
                          const equipped = profile.equippedArmorId === a.id;
                          const bonusPct = getResearchBonusPct(count);
                          return (
                            <tr
                              key={a.id}
                              onClick={() => {
                                setDetailArmorId(a.id);
                                setEquipStep('detail');
                              }}
                              className={`cursor-pointer transition-colors hover:bg-blue-50/60 ${
                                equipped ? 'bg-blue-50/40' : 'bg-white'
                              }`}
                            >
                              <td
                                className="px-2.5 py-1.5 font-sans whitespace-nowrap"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  disabled={equipped}
                                  onClick={() => {
                                    setDetailArmorId(a.id);
                                    onUpdateProfile({ ...profile, equippedArmorId: a.id });
                                  }}
                                  className={`rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                                    equipped
                                      ? 'bg-blue-600 text-white'
                                      : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                                  }`}
                                >
                                  {equipped ? '装備中' : '装備'}
                                </button>
                              </td>
                              <td className="px-2.5 py-1.5 font-sans whitespace-nowrap">
                                <div className="font-semibold text-slate-900">{a.name}</div>
                                <div className="text-[10px] text-slate-500">
                                  ★{a.rarity} · {a.tierLabel} · 最低倍率 {a.dropMinMultiplier}×
                                </div>
                              </td>
                              <td
                                className="px-2 py-1.5 text-center font-sans whitespace-nowrap"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDetailArmorId(a.id);
                                    setEquipStep('detail');
                                  }}
                                  className="rounded border border-blue-300 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-800 hover:bg-blue-100 whitespace-nowrap"
                                >
                                  詳細
                                </button>
                              </td>
                              <td className="px-2 py-1.5 font-sans text-[11px] text-slate-600 whitespace-nowrap">
                                {a.variantLabel}
                              </td>
                              <td className="px-2 py-1.5 text-right">{a.weightLimit}</td>
                              <td className="px-2 py-1.5 text-right">+{a.hpBonus}</td>
                              <td className="px-2 py-1.5 text-right">{a.damageBonusPct}%</td>
                              <td className="px-2 py-1.5 text-right">{a.flightDurationPct}%</td>
                              <td className="px-2 py-1.5 text-right">{a.rangedResistPct}%</td>
                              <td className="px-2 py-1.5 text-right">{a.frontResistPct}%</td>
                              <td className="px-2 py-1.5 text-right">{a.evasionPct}%</td>
                              <td className="px-2 py-1.5 text-right whitespace-nowrap">
                                {`${count}(-${bonusPct}%)`}
                              </td>
                            </tr>
                          );
                        })}
                        {visibleArmors.length === 0 && (
                          <tr>
                            <td colSpan={12} className="px-4 py-8 text-center font-sans text-xs text-slate-500">
                              該当する所持体装備がありません。
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  )}

                  {equipTab === 'special' && (
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-2 font-medium">特殊兵装名</th>
                          <th className="px-3 py-2 font-medium">対象</th>
                          <th className="px-3 py-2 font-medium">効果</th>
                          <th className="px-3 py-2 font-medium text-right">回数 / CD / 重量</th>
                          <th className="px-3 py-2 font-medium text-right">研究 (HP+1%/100)</th>
                          <th className="px-3 py-2 font-medium text-right">操作</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {SPECIAL_CATALOG.filter((s) => {
                          if (!s.allowedClasses.includes(profile.bodyClass)) return false;
                          if (!(profile.ownedSpecials[s.id] > 0)) return false;
                          return true;
                        }).map((s) => {
                          const count = profile.ownedSpecials[s.id] || 0;
                          const owned = count > 0;
                          const equipped = profile.equippedSpecialId === s.id;
                          const bonusPct = getResearchBonusPct(count);
                          return (
                            <tr
                              key={s.id}
                              className={equipped ? 'bg-blue-50/70' : !owned ? 'bg-slate-50/50 text-slate-400' : 'bg-white'}
                            >
                              <td className="px-3 py-2">
                                <div className={`font-semibold ${owned ? 'text-slate-900' : 'text-slate-400'}`}>{s.name}</div>
                                <div className="text-[11px] text-slate-500">★{s.rarity}</div>
                              </td>
                              <td className="px-3 py-2 whitespace-nowrap text-[11px]">
                                {s.allowedClasses.map((c) => BODY_CLASS_BASE[c].label).join('/')}
                              </td>
                              <td className="px-3 py-2 text-[11px] text-slate-600">{s.description}</td>
                              <td className="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                                {s.maxUses}回 / {s.cooldown}s / {s.weight}
                              </td>
                              <td className="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                                {owned ? `${count}個 (+${bonusPct}%)` : '未所持'}
                              </td>
                              <td className="px-3 py-2 text-right">
                                <button
                                  type="button"
                                  disabled={!owned}
                                  onClick={() =>
                                    onUpdateProfile({
                                      ...profile,
                                      equippedSpecialId: equipped ? null : s.id,
                                    })
                                  }
                                  className={`rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                                    equipped
                                      ? 'bg-blue-600 text-white hover:bg-blue-700'
                                      : owned
                                      ? 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                                      : 'text-slate-400 cursor-not-allowed'
                                  }`}
                                >
                                  {equipped ? '解除' : !owned ? '未所持' : '装備'}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </section>
            </div>
          )}

          {hubTab === 'equipment' && equipStep === 'detail' && equipTab === 'weapon' && (() => {
            const idx = visibleWeapons.findIndex((item) => item.id === detailWeaponId);
            const activeIdx = idx >= 0 ? idx : 0;
            const w = visibleWeapons[activeIdx];
            if (!w) {
              return (
                <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
                  表示できる武器がありません。
                </div>
              );
            }
            const prevW = activeIdx > 0 ? visibleWeapons[activeIdx - 1] : null;
            const nextW = activeIdx < visibleWeapons.length - 1 ? visibleWeapons[activeIdx + 1] : null;
            const count = profile.ownedWeapons[w.id] || 0;
            const bonusPct = getResearchBonusPct(count);
            const equippedCount = profile.equippedWeaponIds.filter((id) => id === w.id).length;
            const elemLabel = w.elementless
              ? '無属性（魔法・全層命中）'
              : w.defaultElement === 'blue'
              ? '青属性（空＋地上）'
              : w.defaultElement === 'yellow'
              ? '黄属性（地中潜伏）'
              : '黒属性（地上）';
            const dpsInfo = computeWeapon30sDps(w);
            const effDpsInfo = computeWeapon30sDps(w, {
              damageMultiplier: (1 + armor.damageBonusPct / 100) * (1 + bonusPct / 100),
            });
            return (
              <div className="mx-auto max-w-3xl space-y-3">
                {equippedWeaponsStrip}

                <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3.5 text-xs">
                  {/* Filtered Prev / Next Navigation Bar */}
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
                    <button
                      type="button"
                      disabled={!prevW}
                      onClick={() => prevW && setDetailWeaponId(prevW.id)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-bold whitespace-nowrap transition-colors ${
                        prevW
                          ? 'border-slate-300 bg-slate-50 text-slate-900 hover:bg-slate-100'
                          : 'border-slate-200 bg-slate-50 text-slate-300 cursor-not-allowed'
                      }`}
                    >
                      ← 前
                    </button>
                    <div className="min-w-0 text-center">
                      <div className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                        {activeIdx + 1} / {visibleWeapons.length}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">
                        {selectedArchLabel}
                        {wTierFilter !== 'all' ? ` · ${TIER_DEFS[Number(wTierFilter)]?.label || ''}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!nextW}
                      onClick={() => nextW && setDetailWeaponId(nextW.id)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-bold whitespace-nowrap transition-colors ${
                        nextW
                          ? 'border-slate-300 bg-slate-50 text-slate-900 hover:bg-slate-100'
                          : 'border-slate-200 bg-slate-50 text-slate-300 cursor-not-allowed'
                      }`}
                    >
                      後 →
                    </button>
                  </div>

                  {/* Weapon Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-slate-50">
                        <WeaponIconSvg
                          iconType={w.iconType}
                          size={30}
                          accent={w.elementless ? '#c026d3' : '#2563eb'}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 text-base leading-snug break-words">
                          {w.name}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {w.archetypeLabel} · {w.variantLabel} · {w.tierLabel} · ★{w.rarity}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                    <span
                      className={`rounded px-2 py-0.5 ${
                        w.elementless
                          ? 'bg-fuchsia-100 text-fuchsia-800'
                          : w.defaultElement === 'blue'
                          ? 'bg-blue-100 text-blue-800'
                          : w.defaultElement === 'yellow'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-200 text-slate-800'
                      }`}
                    >
                      {elemLabel}
                    </span>
                    <span className="rounded bg-emerald-100 px-2 py-0.5 text-emerald-800 font-mono">
                      所持 {count}個 / 研究火力 +{bonusPct}%
                    </span>
                    <span className="rounded bg-slate-200 px-2 py-0.5 text-slate-700 font-mono">
                      ドロップ最低倍率 {w.dropMinMultiplier}×
                    </span>
                  </div>

                  <div className="rounded-lg border border-blue-200 bg-blue-50/80 p-3 font-mono text-[11px] space-y-1">
                    <div className="flex items-baseline justify-between">
                      <span className="font-sans font-bold text-blue-900">
                        30秒継続火力 (DPS・非チャージ)
                      </span>
                      <span className="text-sm font-bold text-blue-950">
                        {dpsInfo.dps} / 秒
                      </span>
                    </div>
                    <div className="flex flex-wrap justify-between gap-x-2 text-[10px] text-blue-800">
                      <span>30s計: {dpsInfo.totalDamage} dmg ({dpsInfo.shotsFired}発 / リロ{dpsInfo.reloadCount})</span>
                      <span>実効(防具/研究込): {effDpsInfo.dps}/秒</span>
                    </div>
                    {w.mpCost > 0 && (
                      <div className="text-[10px] font-semibold text-fuchsia-800">
                        消費MP効率: {dpsInfo.damagePerMp} dmg/MP（{WITCH_FLIGHT_CONFIG.maxMp}MP最大 {dpsInfo.maxMpPoolDamage} dmg）
                      </div>
                    )}
                    <div className="text-[10px] text-slate-600">
                      制限要因: {dpsInfo.limitedBy === 'ammo' ? '総弾数切れ' : dpsInfo.limitedBy === 'mp' ? 'MP不足' : '30秒時間枠'}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <ReadOnlyStat label="攻撃力 (基本威力)" value={`${w.damage}`} accent="text-slate-900" />
                    <ReadOnlyStat label="射程 / 攻撃範囲" value={`${w.range.toFixed(1)} m`} />
                    <ReadOnlyStat label="連射間隔" value={`${w.fireCooldown.toFixed(2)} 秒`} />
                    <ReadOnlyStat label="リロード時間" value={w.reloadTime > 0 ? `${w.reloadTime.toFixed(1)} 秒` : 'なし'} />
                    <ReadOnlyStat label="マガジン弾数" value={w.magSize > 0 ? `${w.magSize} 発` : '不要'} />
                    <ReadOnlyStat label="総弾数" value={w.maxUses !== null ? `${w.maxUses}` : '∞'} />
                    <ReadOnlyStat label="ノックバック (爆風)" value={`${w.knockback}`} />
                    <ReadOnlyStat label="効果範囲 AoE" value={w.aoeRadius > 0 ? `${w.aoeRadius.toFixed(1)} m` : 'なし'} />
                    <ReadOnlyStat label="弾速" value={w.bulletSpeed > 0 ? `${w.bulletSpeed.toFixed(1)} マス/秒` : '近接/即時'} />
                    <ReadOnlyStat label="重量" value={`${w.weight}`} />
                    <ReadOnlyStat
                      label="消費MP"
                      value={w.mpCost > 0 ? `${w.mpCost} (ウィッチ専用)` : '0'}
                      accent={w.mpCost > 0 ? 'text-fuchsia-700' : 'text-slate-900'}
                    />
                    <ReadOnlyStat label="同時発射数" value={`${w.spreadCount}`} />
                  </div>

                  <div className="rounded-lg border border-fuchsia-200 bg-fuchsia-50/70 p-3 space-y-1">
                    <div className="text-[11px] font-bold text-fuchsia-900">溜め（チャージ）性能</div>
                    <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px] text-fuchsia-950">
                      <div>時間: {w.chargeTime > 0 ? `${w.chargeTime.toFixed(2)} 秒` : 'なし'}</div>
                      <div>効果: {CHARGE_EFFECT_LABELS[w.chargeEffect]}</div>
                    </div>
                    {w.chargeDescription && (
                      <p className="text-[11px] leading-relaxed text-fuchsia-900/90">
                        {w.chargeDescription}
                      </p>
                    )}
                  </div>

                  <div>
                    <div className="mb-1 text-[10px] font-semibold text-slate-600">装備可能クラス</div>
                    <div className="flex flex-wrap gap-1">
                      {w.allowedClasses.map((cls) => (
                        <span
                          key={cls}
                          className="rounded border border-slate-300 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-700"
                        >
                          {BODY_CLASS_BASE[cls].label}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-[11px] leading-relaxed text-slate-700">
                    {w.description}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => addWeaponEquip(w.id)}
                      className="flex-1 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
                    >
                      {equippedCount > 0 ? `+装備を追加 (${equippedCount}本装備中)` : '+この武器を装備'}
                    </button>
                    {equippedCount > 0 && profile.equippedWeaponIds.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeOneWeaponById(w.id)}
                        className="rounded-lg border border-red-300 bg-red-50 px-4 py-2.5 text-xs font-bold text-red-700 hover:bg-red-100"
                      >
                        -1本外す
                      </button>
                    )}
                  </div>
                </section>
              </div>
            );
          })()}

          {hubTab === 'equipment' && equipStep === 'detail' && equipTab === 'armor' && (() => {
            const idx = visibleArmors.findIndex((item) => item.id === detailArmorId);
            const activeIdx = idx >= 0 ? idx : 0;
            const a = visibleArmors[activeIdx];
            if (!a) {
              return (
                <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
                  表示できる体装備がありません。
                </div>
              );
            }
            const prevA = activeIdx > 0 ? visibleArmors[activeIdx - 1] : null;
            const nextA = activeIdx < visibleArmors.length - 1 ? visibleArmors[activeIdx + 1] : null;
            const count = profile.ownedArmors[a.id] || 0;
            const bonusPct = getResearchBonusPct(count);
            const equipped = profile.equippedArmorId === a.id;
            return (
              <div className="mx-auto max-w-3xl space-y-3">
                <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3.5 text-xs">
                  {/* Filtered Prev / Next Navigation Bar */}
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
                    <button
                      type="button"
                      disabled={!prevA}
                      onClick={() => prevA && setDetailArmorId(prevA.id)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-bold whitespace-nowrap transition-colors ${
                        prevA
                          ? 'border-slate-300 bg-slate-50 text-slate-900 hover:bg-slate-100'
                          : 'border-slate-200 bg-slate-50 text-slate-300 cursor-not-allowed'
                      }`}
                    >
                      ← 前
                    </button>
                    <div className="min-w-0 text-center">
                      <div className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                        {activeIdx + 1} / {visibleArmors.length}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">
                        体装備
                        {wTierFilter !== 'all' ? ` · ${TIER_DEFS[Number(wTierFilter)]?.label || ''}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!nextA}
                      onClick={() => nextA && setDetailArmorId(nextA.id)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-bold whitespace-nowrap transition-colors ${
                        nextA
                          ? 'border-slate-300 bg-slate-50 text-slate-900 hover:bg-slate-100'
                          : 'border-slate-200 bg-slate-50 text-slate-300 cursor-not-allowed'
                      }`}
                    >
                      後 →
                    </button>
                  </div>

                  <div>
                    <div className="font-bold text-slate-900 text-base leading-snug">{a.name}</div>
                    <div className="font-mono text-[11px] text-slate-500">
                      {BODY_CLASS_BASE[a.bodyClass].label} · {a.variantLabel} · {a.tierLabel} · ★{a.rarity}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                    <span className="rounded bg-emerald-100 px-2 py-0.5 text-emerald-800 font-mono">
                      所持 {count}個 / 被ダメ -{bonusPct}%
                    </span>
                    <span className="rounded bg-slate-200 px-2 py-0.5 text-slate-700 font-mono">
                      ドロップ最低倍率 {a.dropMinMultiplier}×
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <ReadOnlyStat label="装備可能重量" value={`${a.weightLimit}`} />
                    <ReadOnlyStat label="HPボーナス" value={`+${a.hpBonus}`} />
                    <ReadOnlyStat label="移動速度倍率" value={`${a.speedMult.toFixed(2)}×`} />
                    <ReadOnlyStat label="火力補正" value={`+${a.damageBonusPct}%`} />
                    <ReadOnlyStat label="飛翔効率" value={`+${a.flightDurationPct}%`} />
                    <ReadOnlyStat label="遠距離耐性" value={`+${a.rangedResistPct}%`} />
                    <ReadOnlyStat label="正面軽減" value={`+${a.frontResistPct}%`} />
                    <ReadOnlyStat label="ダッシュ補正" value={`+${a.dashBonusPct}%`} />
                    <ReadOnlyStat label="回避率" value={`+${a.evasionPct}%`} />
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-[11px] leading-relaxed text-slate-700">
                    {a.description}
                  </div>

                  <button
                    type="button"
                    disabled={equipped}
                    onClick={() => onUpdateProfile({ ...profile, equippedArmorId: a.id })}
                    className={`w-full rounded-lg px-4 py-2.5 text-xs font-bold ${
                      equipped
                        ? 'bg-slate-200 text-slate-600 cursor-default'
                        : 'bg-blue-600 text-white hover:bg-blue-700'
                    }`}
                  >
                    {equipped ? '現在装備中' : 'この体装備を装備'}
                  </button>
                </section>
              </div>
            );
          })()}

          {hubTab === 'config' && (
            <div className="space-y-5">
              {/* Visual Style (Shape vs Famicom Pixel Overlay) + Lightweight Asset Summary */}
              {(() => {
                const audioStats = getAudioBudgetStats();
                const spriteStats = getPixelSpriteBudgetStats();
                const totalKb = (
                  (audioStats.estimatedRecipeBytes + spriteStats.estimatedBytes) /
                  1024
                ).toFixed(1);
                return (
                  <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-sm font-semibold text-slate-900">
                          表示スタイル・軽量アセット確認
                        </h2>
                        <p className="text-xs text-slate-500">
                          当たり判定（三角・赤ドット）は共通のまま、ファミコン風ドット絵の重ね描きを切替できます。
                        </p>
                      </div>
                      <span className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] text-slate-700">
                        音源{audioStats.bgmTrackCount}曲＋ドット絵{spriteStats.playerSprites + spriteStats.enemySprites + spriteStats.operatorPortraits}種 ≈ {totalKb} KB
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => onUpdateConfig({ visualStyle: 'shape' })}
                        className={`rounded-md border px-3 py-1.5 font-semibold transition-colors ${
                          (config.visualStyle || 'shape') === 'shape'
                            ? 'border-blue-600 bg-blue-50 text-blue-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        シンプル図形（三角・判定優先）
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateConfig({ visualStyle: 'pixel' })}
                        className={`rounded-md border px-3 py-1.5 font-semibold transition-colors ${
                          config.visualStyle === 'pixel'
                            ? 'border-blue-600 bg-blue-50 text-blue-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        ドット絵（ファミコン風オーバーレイ）
                      </button>
                    </div>
                  </section>
                );
              })()}

              {/* Sound & BGM Settings + Live Preview (moved to top for easy discovery) */}
              <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                      <Volume2 className="h-4 w-4 text-blue-600" />
                      サウンド・BGM設定（試聴あり）
                    </h2>
                    <p className="text-xs text-slate-500">
                      全10自治区×各5曲（計50曲・独立作曲）のBGMを音量調整・試聴できます。
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-700">
                  <label className="flex cursor-pointer items-center gap-2 font-medium">
                    <input
                      type="checkbox"
                      checked={config.soundEnabled}
                      onChange={(e) => onUpdateConfig({ soundEnabled: e.target.checked })}
                      className="accent-blue-600"
                    />
                    効果音（SE）
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 font-medium">
                    <input
                      type="checkbox"
                      checked={Boolean(config.bgmMuted)}
                      onChange={(e) => onUpdateConfig({ bgmMuted: e.target.checked })}
                      className="accent-blue-600"
                    />
                    BGMミュート
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-600 whitespace-nowrap">BGM音量:</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round((config.bgmVolume ?? 0.35) * 100)}
                      onChange={(e) => onUpdateConfig({ bgmVolume: Number(e.target.value) / 100 })}
                      className="w-40 sm:w-52 accent-blue-600"
                    />
                    <span className="w-10 font-mono tabular-nums text-slate-900 font-semibold">
                      {Math.round((config.bgmVolume ?? 0.35) * 100)}%
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 rounded-md border border-slate-200 bg-slate-50/80 p-2.5 text-xs">
                  <select
                    value={previewTrackIdx}
                    onChange={(e) => {
                      const idx = Number(e.target.value);
                      setPreviewTrackIdx(idx);
                      if (previewPlaying) {
                        bgmFX.previewTrack(idx, previewUnderground);
                      }
                    }}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                  >
                    {BGM_TRACK_LIST.map((t) => (
                      <option key={t.id} value={t.index}>
                        {t.id} — {t.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      if (previewPlaying) {
                        bgmFX.stop();
                        setPreviewPlaying(false);
                      } else {
                        if (config.bgmMuted) {
                          onUpdateConfig({ bgmMuted: false });
                        }
                        bgmFX.setSettings(true, config.bgmVolume ?? 0.35, false);
                        bgmFX.previewTrack(previewTrackIdx, previewUnderground);
                        setPreviewPlaying(true);
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                      previewPlaying
                        ? 'bg-red-600 text-white hover:bg-red-700'
                        : 'bg-blue-600 text-white hover:bg-blue-700'
                    }`}
                  >
                    {previewPlaying ? (
                      <>
                        <Square className="h-3 w-3 fill-current" />
                        停止
                      </>
                    ) : (
                      <>
                        <Play className="h-3 w-3 fill-current" />
                        試聴
                      </>
                    )}
                  </button>
                  <label className="flex cursor-pointer items-center gap-1.5 pl-1 text-slate-700">
                    <input
                      type="checkbox"
                      checked={previewUnderground}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setPreviewUnderground(checked);
                        bgmFX.setUnderground(checked);
                      }}
                      className="accent-amber-600"
                    />
                    地下こもり音テスト (LPF 750Hz)
                  </label>
                </div>
              </section>

              <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">キー配置設定</h2>
                    <p className="text-xs text-slate-500">
                      各ボタンをクリックして、割り当てたいキーを押してください（セーブテキストにも保存されます）。
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateProfile({
                        ...profile,
                        keyBindings: { ...DEFAULT_KEY_BINDINGS },
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    初期設定に戻す
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {KEY_LABELS.map((item) => {
                    const active = rebindingKey === item.key;
                    return (
                      <div
                        key={item.key}
                        className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50/70 px-3 py-2"
                      >
                        <span className="text-xs font-medium text-slate-700">{item.label}</span>
                        <button
                          type="button"
                          onClick={() => setRebindingKey(active ? null : item.key)}
                          className={`min-w-24 rounded border px-2.5 py-1 font-mono text-xs font-semibold tabular-nums transition-colors ${
                            active
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : 'border-slate-300 bg-white text-slate-900 hover:bg-slate-100'
                          }`}
                        >
                          {active ? 'キー入力待ち...' : formatKeyCode(profile.keyBindings[item.key] || DEFAULT_KEY_BINDINGS[item.key] || '')}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Smartphone / Tablet Touch Control Settings + Live Preview */}
              <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                      <Smartphone className="h-4 w-4 text-blue-600" />
                      スマホ・タブレット（タッチ操作）設定
                    </h2>
                    <p className="text-xs text-slate-500">
                      左右の操作範囲幅・ボタンの大きさ・透明度・配置位置をプレビューを見ながら調整できます（セーブにも保存されます）。
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateTouchCfg({ ...DEFAULT_TOUCH_CONFIG })}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    タッチ設定を初期化
                  </button>
                </div>

                {/* Mode & Presets */}
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-700">操作デバイス / タッチ操作表示</span>
                      <span className="font-mono text-[10px] text-slate-500">
                        自動判定結果: {detectedPlatform === 'touch' ? 'スマホ・タブレット' : 'パソコン'}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'auto', label: '自動判定' },
                          { id: 'on', label: 'スマホ・タブレット' },
                          { id: 'off', label: 'パソコン (OFF)' },
                        ] as Array<{ id: TouchMode; label: string }>
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => updateTouchCfg({ enabled: m.id })}
                          className={`rounded-md border px-2 py-2 text-xs font-semibold transition-colors ${
                            touchCfg.enabled === m.id
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-slate-700">レイアウトプリセット</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'standard', label: '標準' },
                          { id: 'compact', label: 'コンパクト' },
                          { id: 'left_handed', label: '左利き' },
                        ] as Array<{ id: TouchLayoutPreset; label: string }>
                      ).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => updateTouchCfg(TOUCH_PRESET_VALUES[p.id])}
                          className={`rounded-md border px-2 py-2 text-xs font-semibold transition-colors ${
                            touchCfg.preset === p.id
                              ? 'border-slate-900 bg-slate-900 text-white'
                              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Sliders + Live Preview */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                  <div className="lg:col-span-7 grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                    <label className="space-y-1">
                      <div className="flex justify-between">
                        <span className="font-medium text-slate-700">左操作範囲の幅</span>
                        <span className="font-mono tabular-nums text-slate-900">{touchCfg.leftZoneWidthPct}%</span>
                      </div>
                      <input
                        type="range"
                        min={25}
                        max={60}
                        value={touchCfg.leftZoneWidthPct}
                        onChange={(e) => updateTouchCfg({ leftZoneWidthPct: Number(e.target.value) })}
                        className="w-full accent-blue-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <div className="flex justify-between">
                        <span className="font-medium text-slate-700">右操作範囲の幅</span>
                        <span className="font-mono tabular-nums text-slate-900">{touchCfg.rightZoneWidthPct}%</span>
                      </div>
                      <input
                        type="range"
                        min={25}
                        max={60}
                        value={touchCfg.rightZoneWidthPct}
                        onChange={(e) => updateTouchCfg({ rightZoneWidthPct: Number(e.target.value) })}
                        className="w-full accent-blue-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <div className="flex justify-between">
                        <span className="font-medium text-slate-700">ボタンの大きさ</span>
                        <span className="font-mono tabular-nums text-slate-900">{touchCfg.buttonScale.toFixed(2)}×</span>
                      </div>
                      <input
                        type="range"
                        min={70}
                        max={160}
                        step={5}
                        value={Math.round(touchCfg.buttonScale * 100)}
                        onChange={(e) => updateTouchCfg({ buttonScale: Number(e.target.value) / 100 })}
                        className="w-full accent-blue-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <div className="flex justify-between">
                        <span className="font-medium text-slate-700">ボタン透明度</span>
                        <span className="font-mono tabular-nums text-slate-900">{Math.round(touchCfg.opacity * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={30}
                        max={100}
                        step={2}
                        value={Math.round(touchCfg.opacity * 100)}
                        onChange={(e) => updateTouchCfg({ opacity: Number(e.target.value) / 100 })}
                        className="w-full accent-blue-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <div className="flex justify-between">
                        <span className="font-medium text-slate-700">移動スティック 横位置</span>
                        <span className="font-mono tabular-nums text-slate-900">{touchCfg.joystickOffsetX}px</span>
                      </div>
                      <input
                        type="range"
                        min={-80}
                        max={120}
                        value={touchCfg.joystickOffsetX}
                        onChange={(e) => updateTouchCfg({ joystickOffsetX: Number(e.target.value) })}
                        className="w-full accent-blue-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <div className="flex justify-between">
                        <span className="font-medium text-slate-700">移動スティック 縦位置</span>
                        <span className="font-mono tabular-nums text-slate-900">{touchCfg.joystickOffsetY}px</span>
                      </div>
                      <input
                        type="range"
                        min={-80}
                        max={80}
                        value={touchCfg.joystickOffsetY}
                        onChange={(e) => updateTouchCfg({ joystickOffsetY: Number(e.target.value) })}
                        className="w-full accent-blue-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <div className="flex justify-between">
                        <span className="font-medium text-slate-700">攻撃ボタン 横位置</span>
                        <span className="font-mono tabular-nums text-slate-900">{touchCfg.attackOffsetX}px</span>
                      </div>
                      <input
                        type="range"
                        min={-120}
                        max={120}
                        value={touchCfg.attackOffsetX}
                        onChange={(e) => updateTouchCfg({ attackOffsetX: Number(e.target.value) })}
                        className="w-full accent-blue-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <div className="flex justify-between">
                        <span className="font-medium text-slate-700">攻撃ボタン 縦位置</span>
                        <span className="font-mono tabular-nums text-slate-900">{touchCfg.attackOffsetY}px</span>
                      </div>
                      <input
                        type="range"
                        min={-100}
                        max={60}
                        value={touchCfg.attackOffsetY}
                        onChange={(e) => updateTouchCfg({ attackOffsetY: Number(e.target.value) })}
                        className="w-full accent-blue-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <div className="flex justify-between">
                        <span className="font-medium text-slate-700">サブボタン群 横位置</span>
                        <span className="font-mono tabular-nums text-slate-900">{touchCfg.subBtnOffsetX}px</span>
                      </div>
                      <input
                        type="range"
                        min={-120}
                        max={120}
                        value={touchCfg.subBtnOffsetX}
                        onChange={(e) => updateTouchCfg({ subBtnOffsetX: Number(e.target.value) })}
                        className="w-full accent-blue-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <div className="flex justify-between">
                        <span className="font-medium text-slate-700">サブボタン群 縦位置</span>
                        <span className="font-mono tabular-nums text-slate-900">{touchCfg.subBtnOffsetY}px</span>
                      </div>
                      <input
                        type="range"
                        min={-100}
                        max={100}
                        value={touchCfg.subBtnOffsetY}
                        onChange={(e) => updateTouchCfg({ subBtnOffsetY: Number(e.target.value) })}
                        className="w-full accent-blue-600"
                      />
                    </label>
                  </div>

                  {/* Live Layout Preview */}
                  <div className="lg:col-span-5 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700">配置プレビュー</span>
                      <span className="font-mono text-[10px] text-slate-500">
                        {touchCfg.preset === 'left_handed' ? '左利き配置' : '右利き配置'}
                      </span>
                    </div>
                    <div className="relative h-44 w-full overflow-hidden rounded-lg border-2 border-slate-300 bg-slate-800">
                      {/* Left zone highlight */}
                      <div
                        className="absolute top-0 bottom-0 left-0 border-r border-dashed border-blue-400/70 bg-blue-500/15"
                        style={{ width: `${touchCfg.leftZoneWidthPct}%` }}
                      >
                        <span className="absolute top-1.5 left-1.5 font-mono text-[9px] text-blue-200">
                          左 {touchCfg.leftZoneWidthPct}%
                        </span>
                      </div>
                      {/* Right zone highlight */}
                      <div
                        className="absolute top-0 bottom-0 right-0 border-l border-dashed border-amber-400/70 bg-amber-500/15"
                        style={{ width: `${touchCfg.rightZoneWidthPct}%` }}
                      >
                        <span className="absolute top-1.5 right-1.5 font-mono text-[9px] text-amber-200">
                          右 {touchCfg.rightZoneWidthPct}%
                        </span>
                      </div>

                      {/* Preview Joystick */}
                      <div
                        className="absolute flex items-center justify-center rounded-full border border-white/80 bg-blue-500/50 text-[8px] font-bold text-white"
                        style={{
                          width: Math.round(34 * touchCfg.buttonScale),
                          height: Math.round(34 * touchCfg.buttonScale),
                          opacity: touchCfg.opacity,
                          bottom: Math.round(20 - touchCfg.joystickOffsetY * 0.28),
                          ...(touchCfg.preset === 'left_handed'
                            ? { right: Math.round(14 - touchCfg.joystickOffsetX * 0.28) }
                            : { left: Math.round(14 + touchCfg.joystickOffsetX * 0.28) }),
                        }}
                      >
                        移動
                      </div>

                      {/* Preview Sub Buttons */}
                      <div
                        className="absolute flex gap-1"
                        style={{
                          opacity: touchCfg.opacity,
                          bottom: Math.round(58 - touchCfg.subBtnOffsetY * 0.28),
                          ...(touchCfg.preset === 'left_handed'
                            ? { left: Math.round(10 + touchCfg.subBtnOffsetX * 0.28) }
                            : { right: Math.round(10 - touchCfg.subBtnOffsetX * 0.28) }),
                        }}
                      >
                        {['切', 'R', '特'].map((lbl) => (
                          <div
                            key={lbl}
                            className="flex items-center justify-center rounded-full border border-white/70 bg-slate-600/90 text-[8px] font-bold text-white"
                            style={{
                              width: Math.round(17 * touchCfg.buttonScale),
                              height: Math.round(17 * touchCfg.buttonScale),
                            }}
                          >
                            {lbl}
                          </div>
                        ))}
                      </div>

                      {/* Preview Attack Button */}
                      <div
                        className="absolute flex items-center justify-center rounded-full border-2 border-white bg-blue-600/90 text-[8px] font-bold text-white"
                        style={{
                          width: Math.round(28 * touchCfg.buttonScale),
                          height: Math.round(28 * touchCfg.buttonScale),
                          opacity: touchCfg.opacity,
                          bottom: Math.round(18 - touchCfg.attackOffsetY * 0.28),
                          ...(touchCfg.preset === 'left_handed'
                            ? { left: Math.round(14 + touchCfg.attackOffsetX * 0.28) }
                            : { right: Math.round(48 - touchCfg.attackOffsetX * 0.28) }),
                        }}
                      >
                        攻
                      </div>

                      {/* Preview Minimap placeholder */}
                      <div className="absolute right-2 bottom-2 flex h-9 w-9 items-center justify-center rounded border border-slate-400/70 bg-white/80 font-mono text-[7px] text-slate-700">
                        MAP
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
                <h2 className="text-sm font-semibold text-slate-900">その他の表示・動作設定</h2>
                <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-700">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={config.showGridHeaders}
                      onChange={(e) => onUpdateConfig({ showGridHeaders: e.target.checked })}
                      className="accent-blue-600"
                    />
                    行列ヘッダ表示 (A-DP / 1-120)
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={config.showAirLayer}
                      onChange={(e) => onUpdateConfig({ showAirLayer: e.target.checked })}
                      className="accent-blue-600"
                    />
                    空レイヤー (青)
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={config.showUndergroundLayer}
                      onChange={(e) => onUpdateConfig({ showUndergroundLayer: e.target.checked })}
                      className="accent-blue-600"
                    />
                    地中レイヤー (黄/茶)
                  </label>
                  {isCreatorMode && (
                    <>
                      <label className="flex cursor-pointer items-center gap-2 text-amber-800 font-medium">
                        <input
                          type="checkbox"
                          checked={Boolean(config.previewOperators)}
                          onChange={(e) => onUpdateConfig({ previewOperators: e.target.checked })}
                          className="accent-amber-600"
                        />
                        オペレーター先行テスト(制作者)
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 text-amber-800 font-medium">
                        <input
                          type="checkbox"
                          checked={Boolean(config.previewAllStages)}
                          onChange={(e) => onUpdateConfig({ previewAllStages: e.target.checked })}
                          className="accent-amber-600"
                        />
                        全ステージ解放テスト(制作者)
                      </label>
                    </>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-xs text-slate-600">拡大率:</span>
                  {[0.75, 1.0, 1.25].map((z) => (
                    <button
                      key={z}
                      type="button"
                      onClick={() => onUpdateConfig({ zoom: z })}
                      className={`rounded border px-3 py-1 font-mono text-xs tabular-nums ${
                        config.zoom === z
                          ? 'border-blue-600 bg-blue-50 text-blue-800 font-semibold'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {Math.round(z * 100)}%
                    </button>
                  ))}
                  <span className="mx-1 h-4 w-px bg-slate-200" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={onToggleFullscreen}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
                  >
                    {isFullscreen ? (
                      <>
                        <Minimize2 className="h-3.5 w-3.5" />
                        フルスクリーン解除
                      </>
                    ) : (
                      <>
                        <Maximize2 className="h-3.5 w-3.5" />
                        フルスクリーン切替
                      </>
                    )}
                  </button>
                </div>
                {fsNote && <p className="text-xs text-amber-800">{fsNote}</p>}
              </section>
            </div>
          )}

          {hubTab === 'guide' && (
            <GuideKnowledgePanel maxUnlockedStageId={maxUnlockedStageId} />
          )}
        </div>
        )}
      </main>

      {/* Sortie Confirmation Dialog (「出撃しますか？（はい／いいえ）」) */}
      {confirmSortieOpen && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-300 bg-white p-6 shadow-2xl space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">出撃しますか？</h2>
              <p className="mt-1 text-xs text-slate-600">
                #{selectedIntel.stageId} {selectedIntel.region.name} — {selectedIntel.phaseLabel}
              </p>
            </div>
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs space-y-1 text-slate-700">
              <div>
                <span className="font-semibold">難易度:</span> {config.difficultyKey} ({effectiveMultiplier}×)
              </div>
              <div>
                <span className="font-semibold">装備:</span> {classMeta.label} / 武器 {profile.equippedWeaponIds.length}本 / 重量 {weightStats.totalWeight}/{weightStats.weightLimit}
              </div>
              <div className="text-amber-800">
                <span className="font-semibold">注意:</span> {selectedIntel.warning}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setConfirmSortieOpen(false)}
                className="rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                いいえ
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmSortieOpen(false);
                  onStartMission(selectedStageId);
                }}
                className="rounded-md bg-blue-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
              >
                はい
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
