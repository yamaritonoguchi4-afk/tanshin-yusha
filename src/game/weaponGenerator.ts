import type {
  AmmoElement,
  BodyClass,
  ChargeEffectType,
  DropDifficultyLevel,
  WeaponArchetypeId,
  WeaponCategory,
  WeaponIconType,
} from './types';
import { computeWeapon30sDps } from './weaponStats';

/** Baseline 30s DPS for a Tier-0 (VeryEasy) single-target mid-range weapon of weight 8. */
export const BASE_TIER0_DPS = 70;
export const REFERENCE_WEAPON_WEIGHT = 8;

export interface ShieldVariantSpec {
  width: number;       // lateral push width (cells)
  depth: number;       // forward push depth (cells; ~width/3 except forward-wide variant)
  maxBashDist: number; // max forward bash distance at full charge (cells, <= 1.0)
  note: string;
}

export const SHIELD_VARIANT_SPECS: ShieldVariantSpec[] = [
  { width: 2.4, depth: 0.8, maxBashDist: 1.0, note: '横幅2.4・奥行0.8（約1/3）・突進最大1.0マス' },
  { width: 2.0, depth: 0.65, maxBashDist: 0.8, note: '横幅2.0・奥行0.65（約1/3）・突進最大0.8マス・最短間隔' },
  { width: 3.2, depth: 1.05, maxBashDist: 1.0, note: '横幅3.2・奥行1.05（約1/3）・突進最大1.0マス・最大横幅＆強ノックバック' },
  { width: 1.7, depth: 1.55, maxBashDist: 1.0, note: '横幅1.7・奥行1.55（前方広め型）・突進最大1.0マス' },
  { width: 2.8, depth: 0.95, maxBashDist: 0.95, note: '横幅2.8・奥行0.95（約1/3）・突進最大0.95マス・高反発' },
];

export function getShieldVariantSpec(variantIndex: number): ShieldVariantSpec {
  return SHIELD_VARIANT_SPECS[Math.max(0, Math.min(SHIELD_VARIANT_SPECS.length - 1, variantIndex))] || SHIELD_VARIANT_SPECS[0];
}

export const TIER_DEFS = [
  { key: 'VeryEasy', label: 'VeryEasy', suffix: 'Mk-I', dmgMult: 1, rarity: 1, minMult: 1 },
  { key: 'Easy', label: 'Easy', suffix: 'Mk-II', dmgMult: 2, rarity: 2, minMult: 2 },
  { key: 'Normal', label: 'Normal', suffix: 'Mk-III', dmgMult: 4, rarity: 3, minMult: 4 },
  { key: 'Hard', label: 'Hard', suffix: 'Mk-IV', dmgMult: 8, rarity: 4, minMult: 8 },
  { key: 'VeryHard', label: 'VeryHard', suffix: 'Mk-V', dmgMult: 16, rarity: 5, minMult: 16 },
  { key: 'Lunatic', label: 'Lunatic', suffix: 'Ω', dmgMult: 32, rarity: 6, minMult: 32 },
] as const;

export interface WeaponDef {
  id: string;
  archetype: WeaponArchetypeId;
  archetypeLabel: string;
  variantIndex: number; // 0..4
  variantLabel: string;
  tierIndex: number; // 0..5
  tierLabel: string;
  iconType: WeaponIconType;
  name: string;
  category: WeaponCategory;
  categoryLabel: string;
  defaultElement: AmmoElement;
  elementless?: boolean; // Magic: no element, hits ALL layers purely as damage area
  damage: number;
  range: number; // cells (1 cell = 1m)
  bulletSpeed: number; // cells/s
  fireCooldown: number; // seconds between shots (連射性)
  reloadTime: number; // seconds (切替中も進行)
  magSize: number; // 0 = no reload needed
  maxUses: number | null; // null = unlimited (∞), number = limited ammo
  aoeRadius: number; // 0 = single target
  knockback: number; // ノックバック / 爆風力
  chargeTime: number; // seconds (0 = instant, >0 = hold to charge)
  chargeEffect: ChargeEffectType;
  chargeDescription: string;
  mpCost: number; // Witch MP cost per shot
  weight: number;
  allowedClasses: BodyClass[];
  rarity: number; // 1..6
  dropMinMultiplier: number;
  isMelee: boolean;
  spreadCount: number;
  spreadAngle: number;
  description: string;
  unlockedByDefault: boolean;
  extras?: Record<string, number | string | boolean>;
}

export interface ArmorDef {
  id: string;
  bodyClass: BodyClass;
  variantIndex: number; // 0..4
  variantLabel: string;
  tierIndex: number; // 0..5
  tierLabel: string;
  name: string;
  weightLimit: number;
  hpBonus: number;
  speedMult: number;
  damageBonusPct: number;
  flightDurationPct: number;
  rangedResistPct: number;
  frontResistPct: number;
  dashBonusPct: number;
  evasionPct: number;
  rarity: number;
  dropMinMultiplier: number;
  description: string;
  unlockedByDefault: boolean;
  extras?: Record<string, number | string | boolean>;
}

// 100 Drop Difficulty Levels (Lv.1 .. Lv.100)
export const DROP_DIFFICULTY_LEVELS: DropDifficultyLevel[] = Array.from({ length: 100 }, (_, i) => {
  const level = i + 1;
  // Smooth exponential curve from 1.0x (Lv.1) to 32.0x (Lv.85) and up to 64.0x (Lv.100)
  let enemyMultiplier: number;
  if (level <= 85) {
    enemyMultiplier = Number(Math.pow(32, (level - 1) / 84).toFixed(2));
  } else {
    enemyMultiplier = Number((32 * Math.pow(2, (level - 85) / 15)).toFixed(2));
  }
  const tierIndex =
    enemyMultiplier < 1.8
      ? 0
      : enemyMultiplier < 3.5
      ? 1
      : enemyMultiplier < 7
      ? 2
      : enemyMultiplier < 14
      ? 3
      : enemyMultiplier < 28
      ? 4
      : 5;
  const tier = TIER_DEFS[tierIndex];
  return {
    level,
    label: `Lv.${level} (${tier.label})`,
    enemyMultiplier,
    tierIndex,
    tierName: tier.label,
    rarityCap: Math.min(6, tierIndex + 1),
    bonusDropChance: Number((0.05 + (level / 100) * 0.45).toFixed(3)),
    researchBonusChance: Number(((level / 100) * 0.35).toFixed(3)),
  };
});

interface VariantSpec {
  label: string;
  prefix: string;
  dmgMult: number;
  rangeMult: number;
  reloadMult: number;
  fireCdMult: number;
  kbMult: number;
  aoeAdd: number;
  weightAdd: number;
  magMult?: number;
  usesMult?: number;
  chargeTimeAdd?: number;
  spreadAdd?: number;
  speedMult?: number;
  mpMult?: number;
  note: string;
}

const STANDARD_VARIANTS: VariantSpec[] = [
  {
    label: '標準型',
    prefix: 'ネオ',
    dmgMult: 1.0,
    rangeMult: 1.0,
    reloadMult: 1.0,
    fireCdMult: 1.0,
    kbMult: 1.0,
    aoeAdd: 0,
    weightAdd: 0,
    note: 'AI標準設計。全性能バランス型。',
  },
  {
    label: '速射・軽量型',
    prefix: 'パルス',
    dmgMult: 0.78,
    rangeMult: 0.92,
    reloadMult: 0.68,
    fireCdMult: 0.7,
    kbMult: 0.65,
    aoeAdd: 0,
    weightAdd: -1,
    magMult: 1.35,
    speedMult: 1.12,
    note: '軽量フレーム・高速リロード・連射特化。',
  },
  {
    label: '重撃・爆風型',
    prefix: 'グラビティ',
    dmgMult: 1.48,
    rangeMult: 0.94,
    reloadMult: 1.35,
    fireCdMult: 1.3,
    kbMult: 2.0,
    aoeAdd: 0.45,
    weightAdd: 2.5,
    magMult: 0.75,
    usesMult: 0.35,
    note: '高威力・強ノックバック爆風搭載（壁破壊向き・少弾数）。',
  },
  {
    label: '長射程・精密型',
    prefix: 'クロノ',
    dmgMult: 1.12,
    rangeMult: 1.35,
    reloadMult: 1.1,
    fireCdMult: 1.08,
    kbMult: 0.9,
    aoeAdd: 0,
    weightAdd: 1,
    speedMult: 1.25,
    note: 'センサー誘導で長射程・高弾速を実現。',
  },
  {
    label: '過負荷・拡散型',
    prefix: 'クォンタム',
    dmgMult: 1.22,
    rangeMult: 1.08,
    reloadMult: 1.25,
    fireCdMult: 1.15,
    kbMult: 1.45,
    aoeAdd: 0.25,
    weightAdd: 1.5,
    chargeTimeAdd: 0.2,
    mpMult: 1.2,
    note: '量子コンデンサ内蔵・高出力タクティカル仕様。',
  },
];

interface ArchetypeBlueprint {
  archetype: WeaponArchetypeId;
  archetypeLabel: string;
  baseName: string;
  category: WeaponCategory;
  categoryLabel: string;
  defaultElement: AmmoElement;
  elementless?: boolean;
  baseDamage: number;
  range: number;
  bulletSpeed: number;
  fireCooldown: number;
  reloadTime: number;
  magSize: number;
  maxUses: number | null; // null = ∞
  aoeRadius: number;
  knockback: number;
  chargeTime: number;
  chargeEffect: ChargeEffectType;
  chargeDescription: string;
  mpCost: number;
  weight: number;
  /** Combined role balance multiplier relative to neutral mid-range single-target weight-8 baseline (1.0). */
  dpsRoleMult: number;
  allowedClasses: BodyClass[];
  isMelee: boolean;
  spreadCount: number;
  spreadAngle: number;
  baseDesc: string;
  unlockFirst?: boolean;
  canonicalFirstId?: string;
}

const HG_SPEED = 12.667;

// 21 futuristic weapon archetypes × 5 feature variants × 6 difficulty tiers = 630 weapons
const ARCHETYPE_BLUEPRINTS: ArchetypeBlueprint[] = [
  {
    archetype: 'sword',
    archetypeLabel: '剣',
    baseName: 'プラズマブレード',
    category: 'melee',
    categoryLabel: '近接',
    defaultElement: 'black',
    baseDamage: 96,
    range: 1.05,
    bulletSpeed: 0,
    fireCooldown: 0.1,
    reloadTime: 0,
    magSize: 0,
    maxUses: null,
    aoeRadius: 0,
    knockback: 0,
    chargeTime: 0.6,
    chargeEffect: 'power_range',
    chargeDescription: '溜めで扇形斬撃の威力とリーチを拡大',
    mpCost: 0,
    weight: 4,
    // Melee 2x buff (0.72 -> 1.44)
    dpsRoleMult: 1.44,
    allowedClasses: ['knight', 'thief'],
    isMelee: true,
    spreadCount: 1,
    spreadAngle: 0,
    baseDesc: 'ユニット密着の扇形斬撃。剣の型によって扇形の広さ（面積）が異なる。',
    unlockFirst: true,
  },
  {
    archetype: 'grenade',
    archetypeLabel: '手榴弾',
    baseName: 'イオン・グレネード',
    category: 'ranged',
    categoryLabel: '投擲',
    defaultElement: 'blue',
    baseDamage: 120,
    range: 5.5,
    bulletSpeed: HG_SPEED * 0.58,
    fireCooldown: 0.65,
    reloadTime: 3.5,
    magSize: 1,
    maxUses: 10,
    aoeRadius: 2.2,
    knockback: 24.0,
    chargeTime: 1.1,
    chargeEffect: 'throw_distance',
    chargeDescription: '溜め時間に応じて投擲距離が延長（最大1.9倍）',
    mpCost: 0,
    weight: 4,
    // Light (0.5x) * AoE (0.45x) * 10-ammo scarce (2.2x) => ~0.50x baseline (~35 DPS, ~105/throw)
    dpsRoleMult: 0.99,
    allowedClasses: ['knight', 'tank', 'thief', 'witch'],
    isMelee: false,
    spreadCount: 1,
    spreadAngle: 0,
    baseDesc: '爆風で敵と壁を吹き飛ばす投擲爆弾。溜めで飛距離調整可能。',
    unlockFirst: true,
  },
  {
    archetype: 'greatsword',
    archetypeLabel: '大剣',
    baseName: 'バスター・モノリス',
    category: 'melee',
    categoryLabel: '近接',
    defaultElement: 'black',
    baseDamage: 230,
    range: 2.85,
    bulletSpeed: 0,
    fireCooldown: 0.3,
    reloadTime: 0,
    magSize: 0,
    maxUses: null,
    aoeRadius: 0.7,
    knockback: 12.0,
    chargeTime: 1.0,
    chargeEffect: 'slam_blast',
    chargeDescription: '溜めで衝撃波範囲とノックバック・威力を大幅強化',
    mpCost: 0,
    weight: 8,
    // Melee 2x buff (1.30 -> 2.60)
    dpsRoleMult: 2.60,
    allowedClasses: ['knight', 'tank'],
    isMelee: true,
    spreadCount: 1,
    spreadAngle: 0,
    baseDesc: '重力刃を備えた超大型剣。溜め衝撃波で壁破壊も可能。',
  },
  {
    archetype: 'spear',
    archetypeLabel: '槍',
    baseName: 'ヴォイド・パイク',
    category: 'melee',
    categoryLabel: '近接',
    defaultElement: 'black',
    baseDamage: 112,
    range: 3.15,
    bulletSpeed: 0,
    fireCooldown: 0.1,
    reloadTime: 0,
    magSize: 0,
    maxUses: null,
    aoeRadius: 0,
    knockback: 0,
    chargeTime: 0.75,
    chargeEffect: 'power_range',
    chargeDescription: '溜めで貫通突き距離と威力を強化',
    mpCost: 0,
    weight: 7,
    // Melee 2x buff (1.25 -> 2.50)
    dpsRoleMult: 2.50,
    allowedClasses: ['knight', 'tank'],
    isMelee: true,
    spreadCount: 1,
    spreadAngle: 0,
    baseDesc: '長射程の光子槍。安全な距離から敵を突き刺せる。',
  },
  {
    archetype: 'bow',
    archetypeLabel: '弓',
    baseName: 'レール・リカーブ',
    category: 'ranged',
    categoryLabel: '遠距離',
    defaultElement: 'blue',
    baseDamage: 54,
    range: 6.4,
    bulletSpeed: HG_SPEED * 1.35,
    fireCooldown: 0.3,
    reloadTime: 1.2,
    magSize: 1,
    maxUses: 9000,
    aoeRadius: 0,
    knockback: 0,
    chargeTime: 1.0,
    chargeEffect: 'power_range',
    chargeDescription: '溜めで矢の威力・射程・弾速が大幅上昇',
    mpCost: 0,
    weight: 7,
    // Main weight 7 (0.875x) * neutral long-range (1.0x)
    dpsRoleMult: 1.0,
    allowedClasses: ['knight', 'thief', 'witch'],
    isMelee: false,
    spreadCount: 1,
    spreadAngle: 0,
    baseDesc: '電磁弦で光子矢を射出する未来弓。長距離溜め撃ちが得意。',
  },
  {
    archetype: 'handgun',
    archetypeLabel: 'ハンドガン',
    baseName: 'アーク・ピストル',
    category: 'ranged',
    categoryLabel: '遠距離',
    defaultElement: 'blue',
    baseDamage: 25,
    range: 3.0,
    bulletSpeed: HG_SPEED,
    fireCooldown: 0.22,
    reloadTime: 4.0,
    magSize: 12,
    maxUses: 9000,
    aoeRadius: 0,
    knockback: 0,
    chargeTime: 0,
    chargeEffect: 'none',
    chargeDescription: '溜めなし（即射）',
    mpCost: 0,
    weight: 4,
    // Light sub (0.5x weight * 0.5x light-cut) * short-range (1.25x) => ~0.31x baseline (~22 DPS)
    dpsRoleMult: 0.62,
    allowedClasses: ['knight', 'witch', 'tank', 'thief'],
    isMelee: false,
    spreadCount: 1,
    spreadAngle: 0,
    baseDesc: '標準AIサイドアーム。軽量・安定運用（壁破壊は不可）。',
    unlockFirst: true,
    canonicalFirstId: 'handgun',
  },
  {
    archetype: 'assault_rifle',
    archetypeLabel: 'アサルトライフル',
    baseName: 'ヴェクター・ライフル',
    category: 'ranged',
    categoryLabel: '遠距離',
    defaultElement: 'blue',
    baseDamage: 32,
    range: 5.4,
    bulletSpeed: HG_SPEED * 1.18,
    fireCooldown: 0.12,
    reloadTime: 15.0,
    magSize: 20,
    maxUses: 9000,
    aoeRadius: 0,
    knockback: 0,
    chargeTime: 0,
    chargeEffect: 'none',
    chargeDescription: '溜めなし（20発連射→15秒リロード）',
    mpCost: 0,
    weight: 8,
    // Reference benchmark: main weight 8, mid-range single-target => 1.00x (70 DPS Tier-0)
    dpsRoleMult: 1.0,
    allowedClasses: ['knight', 'tank', 'thief'],
    isMelee: false,
    spreadCount: 1,
    spreadAngle: 0.04,
    baseDesc: '20発撃つと15秒リロード。複数持ち替えて運用すると強力。',
  },
  {
    archetype: 'shotgun',
    archetypeLabel: '散弾銃',
    baseName: 'フラック・スキャッター',
    category: 'ranged',
    categoryLabel: '遠距離',
    defaultElement: 'black',
    baseDamage: 22,
    range: 3.4,
    bulletSpeed: HG_SPEED * 0.96,
    fireCooldown: 0.55,
    reloadTime: 8.0,
    magSize: 6,
    maxUses: 9000,
    aoeRadius: 0,
    knockback: 4.0,
    chargeTime: 0,
    chargeEffect: 'none',
    chargeDescription: '溜めなし（5発同時散弾）',
    mpCost: 0,
    weight: 8,
    // Main weight 8 * spread (2.0x nominal full-hit; ~50% hit => ~1.0x) * short-range (1.15x)
    dpsRoleMult: 2.30,
    allowedClasses: ['knight', 'tank'],
    isMelee: false,
    spreadCount: 5,
    spreadAngle: 0.42,
    baseDesc: '近距離で絶大な威力と吹き飛ばしを誇る5方向散弾砲。',
  },
  {
    archetype: 'sniper',
    archetypeLabel: 'スナイパーライフル',
    baseName: 'オービタル・レール',
    category: 'ranged',
    categoryLabel: '遠距離',
    defaultElement: 'blue',
    baseDamage: 220,
    range: 10.5,
    bulletSpeed: HG_SPEED * 1.9,
    fireCooldown: 0.95,
    reloadTime: 10.0,
    magSize: 3,
    maxUses: 10,
    aoeRadius: 0,
    knockback: 10.0,
    chargeTime: 1.15,
    chargeEffect: 'power_range',
    chargeDescription: '溜め中スナイプモード（ズーム・射程+45%・威力+35%・貫通3体）',
    mpCost: 0,
    weight: 8,
    // Main weight 8 * single-target non-piercing (2.2x) with 10-ammo scarcity
    dpsRoleMult: 2.20,
    allowedClasses: ['knight', 'thief'],
    isMelee: false,
    spreadCount: 1,
    spreadAngle: 0,
    baseDesc: '破格の威力を誇る電磁狙撃銃。弾数は希少な10発制限。',
  },
  {
    archetype: 'mine',
    archetypeLabel: '地雷',
    baseName: 'タクティカル・マイン',
    category: 'ground',
    categoryLabel: '設置',
    defaultElement: 'yellow',
    baseDamage: 180,
    range: 3.0,
    bulletSpeed: HG_SPEED * 0.45,
    fireCooldown: 0.6,
    reloadTime: 2.5,
    magSize: 1,
    maxUses: 10,
    aoeRadius: 2.5,
    knockback: 30.0,
    chargeTime: 0.9,
    chargeEffect: 'throw_distance',
    chargeDescription: '溜めで地雷の設置・投擲距離を延長',
    mpCost: 0,
    weight: 4,
    // Light (0.5x) * AoE (0.45x) * 10-ammo scarce (2.4x) => ~0.54x baseline (~38 DPS)
    dpsRoleMult: 1.08,
    allowedClasses: ['thief'],
    isMelee: false,
    spreadCount: 1,
    spreadAngle: 0,
    baseDesc: '接近敵を自動起爆する高爆風地雷。地中敵にも有効で壁も破砕。',
  },
  {
    archetype: 'flamethrower',
    archetypeLabel: '火炎放射',
    baseName: 'テルミット・トーチ',
    category: 'ground',
    categoryLabel: '近中距離',
    defaultElement: 'black',
    baseDamage: 16,
    range: 3.3,
    bulletSpeed: HG_SPEED * 0.5,
    fireCooldown: 0.08,
    reloadTime: 12.0,
    magSize: 40,
    maxUses: 9000,
    aoeRadius: 0.75,
    knockback: 0,
    chargeTime: 0,
    chargeEffect: 'none',
    chargeDescription: '溜めなし（40連続放射→12秒リロード）',
    mpCost: 0,
    weight: 8,
    // Main weight 8 * AoE stream (0.45x) * short-range (1.25x) => ~0.56x baseline
    dpsRoleMult: 0.56,
    allowedClasses: ['knight', 'tank'],
    isMelee: false,
    spreadCount: 1,
    spreadAngle: 0.22,
    baseDesc: '高温プラズマ炎を連続放射し面で焼き払う（壁破壊は不可）。',
  },
  {
    archetype: 'shield',
    archetypeLabel: '盾',
    baseName: 'イージス・バッシュ',
    category: 'melee',
    categoryLabel: '防御・近接',
    defaultElement: 'black',
    baseDamage: 48,
    range: 0.8,
    bulletSpeed: 0,
    fireCooldown: 0.1,
    reloadTime: 0,
    magSize: 0,
    maxUses: null,
    aoeRadius: 2.4,
    knockback: 18.0,
    chargeTime: 0.65,
    chargeEffect: 'slam_blast',
    chargeDescription: 'チャージ中(最長10秒): ヘイト最優先＆前方被ダメ65%軽減（3秒以上継続で再発動1秒待機） / 解放: 最大1マス前進バッシュ＆前方弾消去',
    mpCost: 0,
    weight: 8,
    // Melee 2x buff (0.24 -> 0.48)
    dpsRoleMult: 0.48,
    allowedClasses: ['tank'],
    isMelee: true,
    spreadCount: 1,
    spreadAngle: 0,
    baseDesc: 'ユニット密着の前方押し出し矩形で敵弾を消しつつ弾き返す重装盾（タンク専用）。',
  },
  {
    archetype: 'knife',
    archetypeLabel: 'ナイフ',
    baseName: 'モノエッジ・ダガー',
    category: 'melee',
    categoryLabel: '近接',
    defaultElement: 'black',
    baseDamage: 68,
    range: 1.65,
    bulletSpeed: 0,
    fireCooldown: 0.2,
    reloadTime: 0,
    magSize: 0,
    maxUses: null,
    aoeRadius: 0,
    knockback: 0,
    chargeTime: 0,
    chargeEffect: 'none',
    chargeDescription: '2マス前方へ高速突進（ノックバックなし・突進中は無敵・終了後は通常被弾）',
    mpCost: 0,
    weight: 2,
    // Melee 2x buff (0.74 -> 1.48)
    dpsRoleMult: 1.48,
    allowedClasses: ['thief'],
    isMelee: true,
    spreadCount: 1,
    spreadAngle: 0,
    baseDesc: '極軽量の単分子ナイフ。攻撃時に2マス突進する（突進中は無敵・ノックバックなし）。',
  },
  {
    archetype: 'throwing_knife',
    archetypeLabel: '投げナイフ',
    baseName: 'マイクロ・ダーツ',
    category: 'ranged',
    categoryLabel: '投擲',
    defaultElement: 'blue',
    baseDamage: 36,
    range: 4.8,
    bulletSpeed: HG_SPEED * 1.15,
    fireCooldown: 0.2,
    reloadTime: 4.5,
    magSize: 8,
    maxUses: 9000,
    aoeRadius: 0,
    knockback: 0,
    chargeTime: 0.75,
    chargeEffect: 'throw_distance',
    chargeDescription: '溜めで投擲距離と飛翔速度を延長',
    mpCost: 0,
    weight: 3,
    // Light sub (0.375x weight * 0.50x light-cut) * neutral => ~0.19x baseline (~13 DPS)
    dpsRoleMult: 0.50,
    allowedClasses: ['knight', 'thief', 'witch'],
    isMelee: false,
    spreadCount: 1,
    spreadAngle: 0,
    baseDesc: '軽量な未来投擲刃。8本投げ切ったら4.5秒補充。',
  },
  {
    archetype: 'launcher',
    archetypeLabel: 'ランチャー',
    baseName: 'ハイパー・ランチャー',
    category: 'ranged',
    categoryLabel: '重火器',
    defaultElement: 'blue',
    baseDamage: 340,
    range: 6.8,
    bulletSpeed: HG_SPEED * 0.62,
    fireCooldown: 0.9,
    reloadTime: 14.0,
    magSize: 1,
    maxUses: 3,
    aoeRadius: 2.6,
    knockback: 42.0,
    chargeTime: 0,
    chargeEffect: 'none',
    chargeDescription: '溜めなし（超爆風ロケット・残弾3）',
    mpCost: 0,
    weight: 10,
    // Heavy (1.25x) * huge AoE (0.40x) * 3-ammo scarce trump card (2.0x) => 1.0x (~70 DPS, ~700/shot)
    dpsRoleMult: 0.80,
    allowedClasses: ['knight', 'tank'],
    isMelee: false,
    spreadCount: 1,
    spreadAngle: 0,
    baseDesc: '青壁すら大きく削る破格の爆風砲。希少な3発制限（重撃型は1発）。',
  },
  {
    archetype: 'drone',
    archetypeLabel: 'ドローン',
    baseName: 'ビット・ドロイド',
    category: 'air',
    categoryLabel: '自立兵器',
    defaultElement: 'blue',
    baseDamage: 34,
    range: 12.4,
    bulletSpeed: HG_SPEED * 0.95,
    fireCooldown: 0.42,
    reloadTime: 10.0,
    magSize: 8,
    maxUses: 9000,
    aoeRadius: 0,
    knockback: 0,
    chargeTime: 0,
    chargeEffect: 'none',
    chargeDescription: '溜めなし（追尾支援射撃機を射出）',
    mpCost: 0,
    weight: 5.5,
    // Keep effective DPS (~0.35x baseline) while capping all drone variants at weight <= 7
    dpsRoleMult: 0.51,
    allowedClasses: ['knight', 'witch', 'thief'],
    isMelee: false,
    spreadCount: 2,
    spreadAngle: 0.35,
    baseDesc: 'AI誘導の小型ドローン弾を2連射する支援兵器。',
  },
  {
    archetype: 'homing_missile',
    archetypeLabel: '追尾型携帯ミサイル',
    baseName: 'シーカー・ポッド',
    category: 'air',
    categoryLabel: '誘導兵器',
    defaultElement: 'blue',
    baseDamage: 260,
    range: 9.2,
    bulletSpeed: HG_SPEED * 0.72,
    fireCooldown: 0.85,
    reloadTime: 12.0,
    magSize: 1,
    maxUses: 3,
    aoeRadius: 2.0,
    knockback: 32.0,
    chargeTime: 0.7,
    chargeEffect: 'power_range',
    chargeDescription: '溜めでロックオン誘導威力と射程を強化',
    mpCost: 0,
    weight: 9,
    // Heavy (1.125x) * homing (0.35x) * AoE (0.45x) * 3-ammo scarce (2.8x) => ~0.50x baseline (~350/missile)
    dpsRoleMult: 0.44,
    allowedClasses: ['knight', 'tank', 'thief'],
    isMelee: false,
    spreadCount: 1,
    spreadAngle: 0,
    baseDesc: '自律追尾し大爆風を起こす切札ミサイル。希少な3発制限（重撃型は1発）。',
  },
  {
    archetype: 'shuriken',
    archetypeLabel: '手裏剣',
    baseName: 'サイバー・シュリケン',
    category: 'ranged',
    categoryLabel: '投擲',
    defaultElement: 'blue',
    baseDamage: 26,
    range: 4.9,
    bulletSpeed: HG_SPEED * 1.18,
    fireCooldown: 0.24,
    reloadTime: 5.0,
    magSize: 6,
    maxUses: 9000,
    aoeRadius: 0,
    knockback: 0,
    chargeTime: 0.8,
    chargeEffect: 'throw_distance',
    chargeDescription: '溜めで投擲距離を伸ばし3方向へ高速旋回',
    mpCost: 0,
    weight: 3,
    // Light (0.375x * 0.50x light-cut) * 3-way spread (2.0x nominal full-hit) => ~0.375x baseline
    dpsRoleMult: 1.0,
    allowedClasses: ['knight', 'thief'],
    isMelee: false,
    spreadCount: 3,
    spreadAngle: 0.22,
    baseDesc: '3連発の高速回転手裏剣。貫通性があり集団戦に強い。',
  },
  {
    archetype: 'wire',
    archetypeLabel: '鋼線（灰・自傷）',
    baseName: 'ナノワイヤー・ランス',
    category: 'ground',
    categoryLabel: '特殊近中',
    defaultElement: 'black',
    baseDamage: 92,
    range: 5.4,
    bulletSpeed: HG_SPEED * 1.45,
    fireCooldown: 0.42,
    reloadTime: 4.5,
    magSize: 1,
    maxUses: 9000,
    aoeRadius: 0.25,
    knockback: -5.5,
    chargeTime: 0,
    chargeEffect: 'none',
    chargeDescription: '長押し移動で灰色の鋼線トラップを設置（自傷あり・高威力2倍 / 1回ごとにリロード / 平均約2秒）',
    mpCost: 0,
    weight: 4,
    // Gray self-damaging steel wire: 2x damage (1.14 vs orange 0.57)
    dpsRoleMult: 1.14,
    allowedClasses: ['thief'],
    isMelee: false,
    spreadCount: 1,
    spreadAngle: 0,
    baseDesc: '灰色鋼線（自傷あり・高威力2倍）。1回設置ごとにリロード。長押し移動した経路に20秒持続する鋼線トラップを設置（空中無効・乗っている間1回ヒット／離れると再ヒット）。',
  },
  {
    archetype: 'wire_orange',
    archetypeLabel: '鋼線（橙・安全）',
    baseName: 'オレンジワイヤー・トラップ',
    category: 'ground',
    categoryLabel: '特殊近中',
    defaultElement: 'black',
    baseDamage: 46,
    range: 5.4,
    bulletSpeed: HG_SPEED * 1.45,
    fireCooldown: 0.42,
    reloadTime: 4.5,
    magSize: 1,
    maxUses: 9000,
    aoeRadius: 0.25,
    knockback: -5.5,
    chargeTime: 0,
    chargeEffect: 'none',
    chargeDescription: '長押し移動でオレンジ色の鋼線トラップを設置（自傷なし・敵のみヒット / 1回ごとにリロード / 平均約2秒）',
    mpCost: 0,
    weight: 4,
    // Orange safe steel wire: standard damage (0.57), no self-damage
    dpsRoleMult: 0.57,
    allowedClasses: ['thief'],
    isMelee: false,
    spreadCount: 1,
    spreadAngle: 0,
    baseDesc: 'オレンジ色鋼線（自傷なし・敵のみヒット）。1回設置ごとにリロード。長押し移動した経路に20秒持続する鋼線トラップを設置（空中無効・乗っている間1回ヒット／離れると再ヒット）。',
  },
  {
    archetype: 'hammer',
    archetypeLabel: 'ハンマー',
    baseName: 'グラビティ・モール',
    category: 'melee',
    categoryLabel: '近接重撃',
    defaultElement: 'black',
    baseDamage: 270,
    range: 2.45,
    bulletSpeed: 0,
    fireCooldown: 0.3,
    reloadTime: 0,
    magSize: 0,
    maxUses: null,
    aoeRadius: 1.5,
    knockback: 32.0,
    chargeTime: 1.15,
    chargeEffect: 'slam_blast',
    chargeDescription: '溜めで重力爆風範囲・威力・吹飛し力を倍増',
    mpCost: 0,
    weight: 10,
    // Melee 2x buff (0.625 -> 1.25)
    dpsRoleMult: 1.25,
    allowedClasses: ['knight', 'tank'],
    isMelee: true,
    spreadCount: 1,
    spreadAngle: 0,
    baseDesc: '反重力コア内蔵の未来ハンマー。壁破壊に特化した衝撃を放つ。',
  },
  {
    archetype: 'laser',
    archetypeLabel: '魔法（ホウキ）',
    baseName: 'ホウキ・レイ',
    category: 'air',
    categoryLabel: '魔法(無属性)',
    defaultElement: 'blue',
    elementless: true,
    baseDamage: 68,
    range: 6.8,
    bulletSpeed: HG_SPEED * 2.2,
    fireCooldown: 0.45,
    reloadTime: 1.5,
    magSize: 1,
    maxUses: null,
    aoeRadius: 0.9,
    knockback: 14.0,
    chargeTime: 6.0,
    chargeEffect: 'magic_power_area',
    chargeDescription: '溜め中は飛翔しながら充填（最大6秒・前後0.5秒ずつ地上判定）。解放で高威力の無属性貫通レーザー。',
    mpCost: 130,
    weight: 3.5,
    dpsRoleMult: 1.15,
    allowedClasses: ['witch'],
    isMelee: false,
    spreadCount: 1,
    spreadAngle: 0,
    baseDesc: '属性を持たない貫通魔法レーザー。溜め中に飛翔し、解放で壁と全層の敵を貫く（ウィッチ専用）。',
    unlockFirst: true,
  },
  {
    archetype: 'magic_wings',
    archetypeLabel: '魔法（ツバサ）',
    baseName: 'ツバサ・プリズム',
    category: 'air',
    categoryLabel: '魔法(無属性)',
    defaultElement: 'blue',
    elementless: true,
    baseDamage: 24,
    range: 8.6,
    bulletSpeed: HG_SPEED * 1.45,
    fireCooldown: 0.45,
    reloadTime: 1.4,
    magSize: 1,
    maxUses: null,
    aoeRadius: 0.35,
    knockback: 4.5,
    chargeTime: 6.0,
    chargeEffect: 'magic_power_area',
    chargeDescription: '溜め中は飛翔しながら充填（最大6秒・前後0.5秒ずつ地上判定）。解放で追尾散弾レーザーを放つ。',
    mpCost: 110,
    weight: 3.5,
    dpsRoleMult: 0.78,
    allowedClasses: ['witch'],
    isMelee: false,
    spreadCount: 5,
    spreadAngle: 0.72,
    baseDesc: '威力を抑えた散弾型の追尾魔法レーザー。全層の敵を自動で追いかけ、溜め中は飛翔できる（ウィッチ専用）。',
    unlockFirst: true,
  },
];

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function generateWeaponCatalog(): WeaponDef[] {
  const list: WeaponDef[] = [];
  for (const bp of ARCHETYPE_BLUEPRINTS) {
    for (let vIdx = 0; vIdx < STANDARD_VARIANTS.length; vIdx++) {
      const v = STANDARD_VARIANTS[vIdx];
      // Base stats for this archetype + variant (fixed across all 6 difficulty tiers!)
      const isShieldBp = bp.archetype === 'shield';
      const shieldSpec = isShieldBp ? getShieldVariantSpec(vIdx) : null;
      const range = shieldSpec ? shieldSpec.depth : round2(bp.range * v.rangeMult);
      const reloadTime = bp.reloadTime > 0 ? round2(bp.reloadTime * v.reloadMult * 0.5) : 0;
      const fireCooldown = Math.max(0.06, round2(bp.fireCooldown * v.fireCdMult));
      const magSize = bp.magSize > 0 ? Math.max(1, Math.round(bp.magSize * (v.magMult ?? 1))) : 0;
      const maxUses =
        bp.maxUses === null
          ? null
          : bp.maxUses >= 9000
          ? 9000
          : Math.max(1, Math.round(bp.maxUses * (v.usesMult ?? 1)));
      const knockback = round1(bp.knockback * v.kbMult);
      const aoeRadius = shieldSpec
        ? shieldSpec.width
        : round2(Math.max(0, bp.aoeRadius > 0 || v.aoeAdd >= 0.4 ? bp.aoeRadius + v.aoeAdd : bp.aoeRadius));
      const rawWeight = Math.max(1.0, round1(bp.weight + v.weightAdd * (bp.weight / REFERENCE_WEAPON_WEIGHT)));
      const weight = bp.archetype === 'drone' ? Math.min(7.0, rawWeight) : rawWeight;
      const bulletSpeed = bp.bulletSpeed > 0 ? round2(bp.bulletSpeed * (v.speedMult ?? 1)) : 0;
      const mpCost = bp.mpCost > 0 ? Math.max(1, Math.round(bp.mpCost * (v.mpMult ?? 1))) : 0;
      const chargeTime =
        bp.chargeTime > 0 ? round2(bp.chargeTime + (v.chargeTimeAdd ?? 0)) : 0;

      // Calibrate Tier-0 per-shot damage directly from the 30-second DPS formula:
      // targetDps = BASE_TIER0_DPS * (weight / 8) * bp.dpsRoleMult * variantFactor
      const weightRatio = weight / REFERENCE_WEAPON_WEIGHT;
      // Subtle variant character tweak on DPS while keeping tiers tightly balanced
      const variantDpsMult =
        vIdx === 0 ? 1.0 : vIdx === 1 ? 0.96 : vIdx === 2 ? 1.05 : vIdx === 3 ? 1.02 : 1.04;
      const targetTier0Dps = Math.max(
        4,
        BASE_TIER0_DPS * weightRatio * bp.dpsRoleMult * variantDpsMult
      );
      const unitProbe = computeWeapon30sDps({
        damage: 1000,
        spreadCount: bp.spreadCount,
        fireCooldown,
        magSize,
        reloadTime,
        maxUses,
        mpCost,
      });
      const varBaseDamage =
        unitProbe.dps > 0
          ? Math.max(1, Math.round((targetTier0Dps / unitProbe.dps) * 1000))
          : Math.max(1, Math.round(bp.baseDamage * v.dmgMult));

      for (let tIdx = 0; tIdx < TIER_DEFS.length; tIdx++) {
        const tier = TIER_DEFS[tIdx];
        // IMPORTANT: Difficulty tiers modify BASE DAMAGE ONLY!
        const finalDamage = Math.max(1, Math.round(varBaseDamage * tier.dmgMult));
        const isCanonical = vIdx === 0 && tIdx === 0 && Boolean(bp.canonicalFirstId);
        const id = isCanonical
          ? bp.canonicalFirstId!
          : `${bp.archetype}_v${vIdx + 1}_t${tIdx + 1}`;
        const unlockedByDefault = Boolean(bp.unlockFirst && vIdx === 0 && tIdx === 0);

        list.push({
          id,
          archetype: bp.archetype,
          archetypeLabel: bp.archetypeLabel,
          variantIndex: vIdx,
          variantLabel: v.label,
          tierIndex: tIdx,
          tierLabel: tier.label,
          iconType: bp.archetype,
          name: `${v.prefix}・${bp.baseName} ${tier.suffix}`,
          category: bp.category,
          categoryLabel: bp.categoryLabel,
          defaultElement: bp.defaultElement,
          elementless: bp.elementless,
          damage: finalDamage,
          range,
          bulletSpeed,
          fireCooldown,
          reloadTime,
          magSize,
          maxUses,
          aoeRadius,
          knockback,
          chargeTime,
          chargeEffect: bp.chargeEffect,
          chargeDescription: bp.chargeDescription,
          mpCost,
          weight,
          allowedClasses: mpCost > 0 ? ['witch'] : [...bp.allowedClasses],
          rarity: tier.rarity,
          dropMinMultiplier: tier.minMult,
          isMelee: bp.isMelee,
          spreadCount: bp.spreadCount,
          spreadAngle: bp.spreadAngle,
          description: shieldSpec
            ? `${bp.baseDesc} [${v.label}] ${shieldSpec.note}`
            : `${bp.baseDesc} [${v.label}] ${v.note}`,
          unlockedByDefault,
        });
      }
    }
  }
  return list;
}

// --- 4 Body Classes × 5 Feature Variants × 6 Difficulty Tiers = 120 futuristic armors ---
interface ArmorClassBlueprint {
  bodyClass: BodyClass;
  baseName: string;
  weightLimit: number;
  baseHp: number;
  canonicalFirstId: string;
  variants: Array<{
    label: string;
    prefix: string;
    hpMult: number;
    speedMult: number;
    dmgPct: number;
    flightPct: number;
    rangedResPct: number;
    frontResPct: number;
    dashPct: number;
    evasionPct: number;
    note: string;
  }>;
}

const ARMOR_CLASS_BLUEPRINTS: ArmorClassBlueprint[] = [
  {
    bodyClass: 'knight',
    baseName: 'エクソメイル',
    weightLimit: 20,
    baseHp: 20,
    canonicalFirstId: 'knight_mail',
    variants: [
      { label: '標準型', prefix: 'ネオ', hpMult: 1.0, speedMult: 1.0, dmgPct: 5, flightPct: 0, rangedResPct: 0, frontResPct: 5, dashPct: 0, evasionPct: 0, note: '攻守バランス型ナイトフレーム。' },
      { label: '強襲火力型', prefix: 'ブレイズ', hpMult: 0.75, speedMult: 1.04, dmgPct: 16, flightPct: 0, rangedResPct: 0, frontResPct: 0, dashPct: 0, evasionPct: 0, note: '出力増幅モジュールで火力特化。' },
      { label: '重装耐久型', prefix: 'フォート', hpMult: 1.6, speedMult: 0.96, dmgPct: 4, flightPct: 0, rangedResPct: 6, frontResPct: 14, dashPct: 0, evasionPct: 0, note: '装甲厚を重視した堅牢仕様。' },
      { label: '機動戦術型', prefix: 'パルス', hpMult: 0.9, speedMult: 1.1, dmgPct: 8, flightPct: 0, rangedResPct: 0, frontResPct: 0, dashPct: 0, evasionPct: 6, note: 'サーボ強化で軽快な立ち回り。' },
      { label: '対弾防壁型', prefix: 'クロノ', hpMult: 1.15, speedMult: 1.0, dmgPct: 6, flightPct: 0, rangedResPct: 15, frontResPct: 10, dashPct: 0, evasionPct: 0, note: '光学偏向フィールドを内蔵。' },
    ],
  },
  {
    bodyClass: 'witch',
    baseName: 'アストラルローブ',
    weightLimit: 10,
    baseHp: 14,
    canonicalFirstId: 'witch_robe',
    variants: [
      { label: '標準型', prefix: 'ネオ', hpMult: 1.0, speedMult: 1.0, dmgPct: 4, flightPct: 12, rangedResPct: 10, frontResPct: 0, dashPct: 0, evasionPct: 0, note: '飛翔と耐性のバランス型魔導衣。' },
      { label: '長期飛翔型', prefix: 'エアロ', hpMult: 0.9, speedMult: 1.06, dmgPct: 0, flightPct: 30, rangedResPct: 8, frontResPct: 0, dashPct: 0, evasionPct: 4, note: '反重力効率を最大化した空中戦仕様。' },
      { label: '遠隔遮断型', prefix: 'プリズム', hpMult: 1.15, speedMult: 1.0, dmgPct: 2, flightPct: 10, rangedResPct: 24, frontResPct: 0, dashPct: 0, evasionPct: 0, note: '対射撃バリアに優れた魔導装甲。' },
      { label: '魔力収束型', prefix: 'クォンタム', hpMult: 0.85, speedMult: 1.02, dmgPct: 18, flightPct: 8, rangedResPct: 6, frontResPct: 0, dashPct: 0, evasionPct: 0, note: '高出力魔法ダメージに特化。' },
      { label: '高速詠唱型', prefix: 'パルス', hpMult: 0.95, speedMult: 1.12, dmgPct: 8, flightPct: 18, rangedResPct: 10, frontResPct: 0, dashPct: 0, evasionPct: 6, note: '機動回避と飛翔制御を両立。' },
    ],
  },
  {
    bodyClass: 'tank',
    baseName: 'タイタンプレート',
    weightLimit: 25,
    baseHp: 45,
    canonicalFirstId: 'tank_plate',
    variants: [
      { label: '標準型', prefix: 'ネオ', hpMult: 1.0, speedMult: 1.0, dmgPct: 0, flightPct: 0, rangedResPct: 4, frontResPct: 20, dashPct: 0, evasionPct: 0, note: 'HP2倍基盤・正面軽減の標準重装甲。' },
      { label: '正面防壁型', prefix: 'イージス', hpMult: 1.15, speedMult: 0.96, dmgPct: 0, flightPct: 0, rangedResPct: 10, frontResPct: 36, dashPct: 0, evasionPct: 0, note: '前面からの被弾を大幅カット。' },
      { label: '超装甲HP型', prefix: 'モノリス', hpMult: 1.75, speedMult: 0.92, dmgPct: 2, flightPct: 0, rangedResPct: 6, frontResPct: 16, dashPct: 0, evasionPct: 0, note: '最大HP特化の移動要塞フレーム。' },
      { label: '砲戦ブースター型', prefix: 'グラビティ', hpMult: 0.95, speedMult: 1.02, dmgPct: 14, flightPct: 0, rangedResPct: 0, frontResPct: 14, dashPct: 0, evasionPct: 0, note: '重火器火力を引き上げる増幅装甲。' },
      { label: '軽量化突撃型', prefix: 'パルス', hpMult: 0.85, speedMult: 1.14, dmgPct: 4, flightPct: 0, rangedResPct: 4, frontResPct: 18, dashPct: 0, evasionPct: 0, note: 'スラスター補助で低速を補う。' },
    ],
  },
  {
    bodyClass: 'thief',
    baseName: 'シャドウクローク',
    weightLimit: 12,
    baseHp: 12,
    canonicalFirstId: 'thief_vest',
    variants: [
      { label: '標準型', prefix: 'ネオ', hpMult: 1.0, speedMult: 1.06, dmgPct: 2, flightPct: 0, rangedResPct: 0, frontResPct: 0, dashPct: 10, evasionPct: 10, note: '移動・ダッシュ・回避のバランス型。' },
      { label: '回避特化型', prefix: 'ミラージュ', hpMult: 0.85, speedMult: 1.08, dmgPct: 0, flightPct: 0, rangedResPct: 6, frontResPct: 0, dashPct: 8, evasionPct: 24, note: '光学迷彩により高確率で被弾回避。' },
      { label: '超高速ダッシュ型', prefix: 'ストライド', hpMult: 0.8, speedMult: 1.16, dmgPct: 4, flightPct: 0, rangedResPct: 0, frontResPct: 0, dashPct: 28, evasionPct: 10, note: '移動速度とダッシュ効率を極限強化。' },
      { label: '暗殺火力型', prefix: 'ファントム', hpMult: 0.9, speedMult: 1.08, dmgPct: 18, flightPct: 0, rangedResPct: 0, frontResPct: 0, dashPct: 10, evasionPct: 12, note: '急所攻撃ダメージを増幅する潜行服。' },
      { label: '耐久支援型', prefix: 'クロノ', hpMult: 1.5, speedMult: 1.04, dmgPct: 4, flightPct: 0, rangedResPct: 8, frontResPct: 0, dashPct: 8, evasionPct: 8, note: '生存性を高めた安定型スカウト装甲。' },
    ],
  },
];

export function generateArmorCatalog(): ArmorDef[] {
  const list: ArmorDef[] = [];
  for (const cb of ARMOR_CLASS_BLUEPRINTS) {
    for (let vIdx = 0; vIdx < cb.variants.length; vIdx++) {
      const v = cb.variants[vIdx];
      for (let tIdx = 0; tIdx < TIER_DEFS.length; tIdx++) {
        const tier = TIER_DEFS[tIdx];
        // Scale HP bonus & primary armor stats cleanly across 6 tiers
        const tierScale = 1 + tIdx * 0.25;
        const hpBonus =
          tIdx === 0 && vIdx === 0 ? 0 : Math.round(cb.baseHp * v.hpMult * tier.dmgMult * 0.55);
        const isCanonical = vIdx === 0 && tIdx === 0;
        const id = isCanonical
          ? cb.canonicalFirstId
          : `${cb.bodyClass}_v${vIdx + 1}_t${tIdx + 1}`;
        list.push({
          id,
          bodyClass: cb.bodyClass,
          variantIndex: vIdx,
          variantLabel: v.label,
          tierIndex: tIdx,
          tierLabel: tier.label,
          name: `${v.prefix}・${cb.baseName} ${tier.suffix}`,
          weightLimit: cb.weightLimit,
          hpBonus,
          speedMult: round2(v.speedMult + tIdx * 0.01),
          damageBonusPct: Math.min(80, Math.round(v.dmgPct * tierScale)),
          flightDurationPct: Math.min(80, Math.round(v.flightPct * tierScale)),
          rangedResistPct: Math.min(60, Math.round(v.rangedResPct * tierScale)),
          frontResistPct: Math.min(70, Math.round(v.frontResPct * tierScale)),
          dashBonusPct: Math.min(75, Math.round(v.dashPct * tierScale)),
          evasionPct: Math.min(55, Math.round(v.evasionPct * (1 + tIdx * 0.14))),
          rarity: tier.rarity,
          dropMinMultiplier: tier.minMult,
          description: `${v.note} [${v.label}]`,
          unlockedByDefault: isCanonical,
        });
      }
    }
  }
  return list;
}

export const GENERATED_WEAPONS: WeaponDef[] = generateWeaponCatalog();
export const GENERATED_ARMORS: ArmorDef[] = generateArmorCatalog();

export const WEAPON_ARCHETYPE_LIST: Array<{ id: WeaponArchetypeId; label: string }> =
  ARCHETYPE_BLUEPRINTS.map((bp) => ({ id: bp.archetype, label: bp.archetypeLabel }));
