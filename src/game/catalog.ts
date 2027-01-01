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
    maxMp: 500,
    mpRegenPerSec: 500 / 15, // 15秒で全回復
    flightMpPerSec: 500 / 5, // MP500で約5秒飛翔
    maxStamina: 0,
    staminaRegenPerSec: 0,
    dashStaminaPerSec: 0,
    dashSpeedMult: 1.0,
    summary: '重量10・MP500(15秒全回復)・飛翔5秒・遠距離耐性や飛翔補正の防具が多い',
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
    summary: 'HP2倍・低速・重量25・正面ダメージ軽減の防具や専用重火器あり',
  },
  thief: {
    label: 'シーフ',
    weightLimit: 10,
    hpMult: 1,
    baseMaxHp: 90,
    baseSpeedMult: 1.08,
    maxMp: 0,
    mpRegenPerSec: 0,
    flightMpPerSec: 0,
    maxStamina: 100,
    staminaRegenPerSec: 100 / 5, // 5秒で全回復
    dashStaminaPerSec: 100 / 3, // スタミナ100で約3秒ダッシュ
    dashSpeedMult: 1.3, // ダッシュ時+30%
    summary: '重量10・スタミナ100(5秒全回復)・ダッシュ3秒(+30%速)・回避補正あり',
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

// 630 futuristic AI-dropped weapons (21 archetypes × 5 variants × 6 tiers)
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
    subtitle: `${phaseLabel} · ドロップ Lv.${id} (${dropInfo.tierName})`,
    implemented: true,
    recommendedMult: Math.max(1, Math.round(dropInfo.enemyMultiplier)),
    dropLevel: id,
    seed: 20261227 + id * 97,
  };
});

const ARCHETYPE_ALLOWED_CLASSES: Partial<Record<string, BodyClass[]>> = {
  mine: ['thief'],
  wire: ['thief'],
  shield: ['tank'],
  shuriken: ['knight', 'thief'],
};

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

/** Returns true if the given body class is allowed to equip the weapon (MP: Witch-only; mine/wire: Thief-only; shield: Tank-only; shuriken: Knight/Thief). */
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

/**
 * Rolls a random equipment drop based on enemy multiplier (100-tier drop difficulty table)
 * and tier rarity attenuation:
 * - normal: 80% attenuation
 * - mid_boss: 30% attenuation
 * - boss: 0% attenuation
 * Note: Special gear is currently on hold, so drops are Weapon (70%) / Armor (30%).
 */
export function rollEquipmentDrop(
  tier: EnemyTier,
  effectiveMultiplier: number,
  rarityBoost = 0,
  forceWeapon = false
): DroppedEquipment {
  const attenuation = TIER_RARITY_ATTENUATION[tier];
  const keepFactor = 1 - attenuation; // 0.2, 0.7, 1.0
  const dropLv = getDropDifficultyByMultiplier(effectiveMultiplier);
  const maxRarity = Math.min(
    6,
    Math.max(
      1,
      Math.round(
        dropLv.rarityCap * (0.35 + 0.65 * keepFactor) +
          rarityBoost +
          (Math.random() < keepFactor * 0.45 ? 1 : 0)
      )
    )
  );
  const minRarity = rarityBoost >= 2 ? Math.min(maxRarity, Math.max(1, rarityBoost)) : 1;

  const isWeapon = forceWeapon || Math.random() < 0.7;
  if (isWeapon) {
    const all = getAllEffectiveWeapons();
    const effectiveMultFloor = Math.max(effectiveMultiplier, rarityBoost > 0 ? 1 + rarityBoost * 8 : 1);
    const pool = all.filter(
      (w) =>
        w.dropMinMultiplier <= Math.max(1, effectiveMultFloor) &&
        w.rarity <= maxRarity &&
        w.rarity >= minRarity
    );
    const fallbackPool = all.filter((w) => w.rarity <= maxRarity && w.rarity >= 1);
    const pick =
      pool.length > 0
        ? pool
        : fallbackPool.length > 0
        ? fallbackPool
        : all.filter((w) => w.rarity === 1);
    const chosen = pick[Math.floor(Math.random() * pick.length)];
    return { kind: 'weapon', itemId: chosen.id, name: chosen.name, rarity: chosen.rarity };
  }
  const allArmors = getAllEffectiveArmors();
  const effectiveMultFloor = Math.max(effectiveMultiplier, rarityBoost > 0 ? 1 + rarityBoost * 8 : 1);
  const pool = allArmors.filter(
    (a) =>
      a.dropMinMultiplier <= Math.max(1, effectiveMultFloor) &&
      a.rarity <= maxRarity &&
      a.rarity >= minRarity
  );
  const fallbackPool = allArmors.filter((a) => a.rarity <= maxRarity && a.rarity >= 1);
  const pick =
    pool.length > 0
      ? pool
      : fallbackPool.length > 0
      ? fallbackPool
      : allArmors.filter((a) => a.rarity === 1);
  const chosen = pick[Math.floor(Math.random() * pick.length)];
  return { kind: 'armor', itemId: chosen.id, name: chosen.name, rarity: chosen.rarity };
}
