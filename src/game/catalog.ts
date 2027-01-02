import { getArmorOverrides, getWeaponOverrides } from './editorStore';
import {
  ArmorDef,
  DROP_DIFFICULTY_LEVELS,
  GENERATED_ARMORS,
  GENERATED_WEAPONS,
  TIER_DEFS,
  WEAPON_ARCHETYPE_LIST,
  WeaponDef,
} from './weaponGenerator';
import { ARCHETYPE_ALLOWED_CLASSES, THIEF_DASH_CONFIG, WITCH_FLIGHT_CONFIG } from './classRules';
import type { AmmoElement, BodyClass, EnemyTier, WeaponCategory } from './types';

export type { ArmorDef, WeaponDef };
export { DROP_DIFFICULTY_LEVELS, TIER_DEFS, WEAPON_ARCHETYPE_LIST };

export const BODY_CLASS_LABELS: Record<BodyClass, string> = {
  knight: 'ナイト',
  witch: 'ウィッチ',
  tank: 'タンク',
  thief: 'シーフ',
};

export const BODY_CLASS_BASE: Record<
  BodyClass,
  {
    label: string;
    weightLimit: number;
    hpMult: number;
    baseMaxHp: number;
    baseSpeedMult: number;
    maxMp: number;
    mpRegenPerSec: number;
    flightMpPerSec: number;
    maxStamina: number;
    staminaRegenPerSec: number;
    dashStaminaPerSec: number;
    dashSpeedMult: number;
    summary: string;
  }
> = {
  knight: {
    label: 'ナイト',
    weightLimit: 20,
    hpMult: 1,
    baseMaxHp: 100,
    baseSpeedMult: 1.0,
    maxMp: 0,
    mpRegenPerSec: 0,
    flightMpPerSec: 0,
    maxStamina: 0,
    staminaRegenPerSec: 0,
    dashStaminaPerSec: 0,
    dashSpeedMult: 1.0,
    summary: '平均型・装備可能重量20・火力補正の防具が多い・幅広い武器対応',
  },
  witch: {
    label: 'ウィッチ',
    weightLimit: 10,
    hpMult: 1,
    baseMaxHp: 90,
    baseSpeedMult: 1.0,
    maxMp: WITCH_FLIGHT_CONFIG.maxMp,
    mpRegenPerSec: WITCH_FLIGHT_CONFIG.regenPerSec,
    flightMpPerSec: WITCH_FLIGHT_CONFIG.drainPerSec,
    maxStamina: 0,
    staminaRegenPerSec: 0,
    dashStaminaPerSec: 0,
    dashSpeedMult: 1.0,
    summary: '重量10・MP600(6秒全回復)・魔法溜め飛翔最大6秒(前後0.5秒ずつ地上判定・最大2倍速)・黒壁上に待機可',
  },
  tank: {
    label: 'タンク',
    weightLimit: 25,
    hpMult: 2, // HP2倍
    baseMaxHp: 100, // x2 = 200
    baseSpeedMult: 0.78, // 低速
    maxMp: 0,
    mpRegenPerSec: 0,
    flightMpPerSec: 0,
    maxStamina: 0,
    staminaRegenPerSec: 0,
    dashStaminaPerSec: 0,
    dashSpeedMult: 1.0,
    summary: 'HP2倍・低速・重量25・盾専用・正面ダメージ軽減の防具や専用重火器あり',
  },
  thief: {
    label: 'シーフ',
    weightLimit: 12,
    hpMult: 1,
    baseMaxHp: 90,
    baseSpeedMult: 1.08,
    maxMp: 0,
    mpRegenPerSec: 0,
    flightMpPerSec: 0,
    maxStamina: THIEF_DASH_CONFIG.maxStamina,
    staminaRegenPerSec: THIEF_DASH_CONFIG.regenPerSec,
    dashStaminaPerSec: THIEF_DASH_CONFIG.maxStamina / THIEF_DASH_CONFIG.defaultNonExclusiveDashSec,
    dashSpeedMult: THIEF_DASH_CONFIG.dashSpeedMult,
    summary: '重量12・ST100(2秒全回復)・溜め時ダッシュ(+30%速・通常2秒／専用装備やスナイパーは武器準拠)',
  },
};

export const TIER_RARITY_ATTENUATION: Record<EnemyTier, number> = {
  normal: 0.8, // 80%減衰
  mid_boss: 0.3, // 30%減衰
  boss: 0.0, // 0%減衰
};

export type SpecialEffectType =
  | 'medkit'
  | 'nova'
  | 'barrier'
  | 'overcharge'
  | 'blink'
  | 'airstrike';

export interface SpecialDef {
  id: string;
  name: string;
  allowedClasses: BodyClass[];
  weight: number;
  maxUses: number; // NOT refilled by ammo drops!
  cooldown: number; // seconds
  effectType: SpecialEffectType;
  power: number;
  rarity: number;
  dropMinMultiplier: number;
  description: string;
  unlockedByDefault: boolean;
  extras?: Record<string, number | string | boolean>;
}

export interface StageDef {
  id: number;
  name: string;
  subtitle: string;
  implemented: boolean;
  recommendedMult: number;
  dropLevel: number; // 1..100
  seed: number;
}

// 660 futuristic AI-dropped weapons (22 archetypes × 5 variants × 6 tiers)
export const WEAPON_CATALOG: WeaponDef[] = GENERATED_WEAPONS;

// 120 futuristic armors (4 classes × 5 variants × 6 tiers)
export const ARMOR_CATALOG: ArmorDef[] = GENERATED_ARMORS;

// Special gear is currently on hold (一旦保留) — minimal starter kept for backward compatibility
export const SPECIAL_CATALOG: SpecialDef[] = [
  {
    id: 'sp_medkit',
    name: '応急キット（保留枠）',
    allowedClasses: ['knight', 'witch', 'tank', 'thief'],
    weight: 1,
    maxUses: 3,
    cooldown: 6,
    effectType: 'medkit',
    power: 35,
    rarity: 1,
    dropMinMultiplier: 1,
    description: '特殊兵装は現在構想中のため一旦保留。暫定の回復キット。',
    unlockedByDefault: true,
  },
];

// 100 Stage Slots (10 Regions × 10 Stages — all playable; custom maps override default generation!)
export const STAGE_CATALOG: StageDef[] = Array.from({ length: 100 }, (_, i) => {
  const id = i + 1;
  const dropInfo = DROP_DIFFICULTY_LEVELS[Math.min(99, i)];
  const regionIdx = Math.floor(i / 10) + 1;
  const ep = (i % 10) + 1;
  const regionNames = [
    '沖縄・巣外周',
    '森林',
    '砂漠',
    '雪原',
    '洞窟／深層',
    '遺跡',
    '火山',
    '要塞',
    '高地／空域',
    '最終中枢',
  ];
  const phaseLabel =
    ep <= 4 ? '潜入・工作' : ep <= 8 ? '防衛戦・迎撃' : ep === 9 ? '全方位決戦' : id === 100 ? '最終ボス戦' : 'ボス一騎打ち';
  return {
    id,
    name: `${regionNames[regionIdx - 1]} ${id}話`,
    subtitle: phaseLabel,
    implemented: true,
    recommendedMult: Math.max(1, Math.round(dropInfo.enemyMultiplier)),
    dropLevel: id,
    seed: 20261227 + id * 97,
  };
});

function normalizeWeaponClassRestriction(w: WeaponDef): WeaponDef {
  if (w.mpCost > 0) {
    return w.allowedClasses.length === 1 && w.allowedClasses[0] === 'witch'
      ? w
      : { ...w, allowedClasses: ['witch'] };
  }
  const forced = ARCHETYPE_ALLOWED_CLASSES[w.archetype];
  if (forced) {
    const same =
      w.allowedClasses.length === forced.length &&
      forced.every((c) => w.allowedClasses.includes(c));
    return same ? w : { ...w, allowedClasses: [...forced] };
  }
  return w;
}

/** Returns true if the given body class is allowed to equip the weapon (MP/magic: Witch-only; mine/wire/knife: Thief-only; shield: Tank-only; shuriken/sniper: Knight/Thief). */
export function canClassEquipWeapon(weapon: WeaponDef, bodyClass: BodyClass): boolean {
  if (weapon.mpCost > 0 && bodyClass !== 'witch') return false;
  const forced = ARCHETYPE_ALLOWED_CLASSES[weapon.archetype];
  if (forced && !forced.includes(bodyClass)) return false;
  return weapon.allowedClasses.includes(bodyClass);
}

/** Returns base weapon definition with creator editor overrides applied live. */
export function getWeaponById(id: string): WeaponDef {
  const base = WEAPON_CATALOG.find((w) => w.id === id) || WEAPON_CATALOG[0];
  const ov = getWeaponOverrides()[base.id];
  const merged = ov ? { ...base, ...(ov as Partial<WeaponDef>) } : base;
  return normalizeWeaponClassRestriction(merged);
}

/** Returns base armor definition with creator editor overrides applied live. */
export function getArmorById(id: string): ArmorDef {
  const base = ARMOR_CATALOG.find((a) => a.id === id) || ARMOR_CATALOG[0];
  const ov = getArmorOverrides()[base.id];
  if (!ov) return base;
  return { ...base, ...(ov as Partial<ArmorDef>) };
}

export function getAllEffectiveWeapons(): WeaponDef[] {
  const overrides = getWeaponOverrides();
  return WEAPON_CATALOG.map((w) =>
    normalizeWeaponClassRestriction(
      overrides[w.id] ? { ...w, ...(overrides[w.id] as Partial<WeaponDef>) } : w
    )
  );
}

export function getAllEffectiveArmors(): ArmorDef[] {
  const overrides = getArmorOverrides();
  return ARMOR_CATALOG.map((a) =>
    overrides[a.id] ? { ...a, ...(overrides[a.id] as Partial<ArmorDef>) } : a
  );
}

export function getSpecialById(id: string): SpecialDef | null {
  return SPECIAL_CATALOG.find((s) => s.id === id) || null;
}

/** Research bonus: +1% per 100 collected copies */
export function getResearchBonusPct(count: number): number {
  return Math.floor(Math.max(0, count) / 100);
}

export function getDropDifficultyByMultiplier(effectiveMultiplier: number) {
  let best = DROP_DIFFICULTY_LEVELS[0];
  for (const d of DROP_DIFFICULTY_LEVELS) {
    if (d.enemyMultiplier <= Math.max(1, effectiveMultiplier)) {
      best = d;
    } else {
      break;
    }
  }
  return best;
}

export interface DroppedEquipment {
  kind: 'weapon' | 'armor' | 'special';
  itemId: string;
  name: string;
  rarity: number;
}

export interface HigherTierDropOdds {
  plusOneChance: number;
  plusTwoChance: number;
}

/**
 * Returns rare over-tier drop chances for stages 60..100.
 * - Stages 1..59: 0% over-tier (drops stay within current difficulty cap)
 * - Stages 60..100: +1 tier chance scales smoothly (Normal 0.8%->5%, MidBoss 3%->15%, Boss 6%->25%)
 * - Stages 80..100: +2 tier ultra-rare chance scales smoothly (Normal 0%->0.5%, MidBoss 0%->2.5%, Boss 0%->5%)
 */
export function getHigherTierDropChances(stageId: number, tier: EnemyTier): HigherTierDropOdds {
  if (stageId < 60) {
    return { plusOneChance: 0, plusTwoChance: 0 };
  }
  const p1 = Math.min(1, (stageId - 59) / 41);
  const plusOneBase = tier === 'boss' ? 0.06 : tier === 'mid_boss' ? 0.03 : 0.008;
  const plusOneMax = tier === 'boss' ? 0.25 : tier === 'mid_boss' ? 0.15 : 0.05;
  const plusOneChance = Number((plusOneBase + (plusOneMax - plusOneBase) * p1).toFixed(4));

  let plusTwoChance = 0;
  if (stageId >= 80) {
    const p2 = Math.min(1, (stageId - 79) / 21);
    const plusTwoMax = tier === 'boss' ? 0.05 : tier === 'mid_boss' ? 0.025 : 0.005;
    plusTwoChance = Number((plusTwoMax * p2).toFixed(4));
  }
  return { plusOneChance, plusTwoChance };
}

function pickByTargetRarity<T extends { rarity: number }>(items: T[], targetRarity: number): T {
  const exact = items.filter((it) => it.rarity === targetRarity);
  if (exact.length > 0) return exact[Math.floor(Math.random() * exact.length)];
  for (let r = targetRarity - 1; r >= 1; r--) {
    const lower = items.filter((it) => it.rarity === r);
    if (lower.length > 0) return lower[Math.floor(Math.random() * lower.length)];
  }
  return items[Math.floor(Math.random() * items.length)];
}

/**
 * Rolls a random equipment drop based on:
 * - selected difficulty multiplier (base rarity cap ★1..★6)
 * - enemy tier ('normal' | 'mid_boss' | 'boss')
 * - stageId (Stage 60+ unlocks rare +1 tier drops; Stage 80+ unlocks ultra-rare +2 tier drops)
 * - bodyClass (weapons ONLY drop from weapons equippable by the currently equipped body class)
 * Note: Special gear is currently on hold, so drops are Weapon (70%) / Armor (30%).
 */
export function rollEquipmentDrop(
  tier: EnemyTier,
  effectiveMultiplier: number,
  rarityBoost = 0,
  forceWeapon = false,
  stageId = 1,
  bodyClass?: BodyClass
): DroppedEquipment {
  const dropLv = getDropDifficultyByMultiplier(effectiveMultiplier);
  const baseCap = Math.min(6, Math.max(1, dropLv.rarityCap + Math.max(0, rarityBoost)));
  const { plusOneChance, plusTwoChance } = getHigherTierDropChances(stageId, tier);

  const overRoll = Math.random();
  let targetRarity: number;
  if (overRoll < plusTwoChance) {
    targetRarity = Math.min(6, baseCap + 2);
  } else if (overRoll < plusTwoChance + plusOneChance) {
    targetRarity = Math.min(6, baseCap + 1);
  } else {
    const r = Math.random();
    if (tier === 'boss') {
      targetRarity = r < 0.75 ? baseCap : Math.max(1, baseCap - 1);
    } else if (tier === 'mid_boss') {
      targetRarity =
        r < 0.45
          ? baseCap
          : r < 0.8
          ? Math.max(1, baseCap - 1)
          : 1 + Math.floor(Math.random() * baseCap);
    } else {
      const normalTop = Math.max(1, baseCap - 1);
      targetRarity =
        r < 0.15
          ? baseCap
          : r < 0.45
          ? normalTop
          : 1 + Math.floor(Math.random() * normalTop);
    }
  }

  const isWeapon = forceWeapon || Math.random() < 0.7;
  if (isWeapon) {
    const all = getAllEffectiveWeapons();
    const classFiltered = bodyClass
      ? all.filter((w) => canClassEquipWeapon(w, bodyClass))
      : all;
    const pool = classFiltered.length > 0 ? classFiltered : all;
    const chosen = pickByTargetRarity(pool, targetRarity);
    return { kind: 'weapon', itemId: chosen.id, name: chosen.name, rarity: chosen.rarity };
  }

  const allArmors = getAllEffectiveArmors();
  const chosen = pickByTargetRarity(allArmors, targetRarity);
  return { kind: 'armor', itemId: chosen.id, name: chosen.name, rarity: chosen.rarity };
}

