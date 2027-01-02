import { WITCH_FLIGHT_CONFIG } from './classRules';
import type { AmmoElement, EnemyRole, Layer } from './types';
import type { WeaponDef } from './weaponGenerator';

export interface DpsCalcOptions {
  /** Window duration in seconds (default: 30s) */
  durationSec?: number;
  /** Starting / max MP pool for MP weapons (default: WITCH_FLIGHT_CONFIG.maxMp) */
  maxMp?: number;
  /** MP regeneration per second (default: WITCH_FLIGHT_CONFIG.regenPerSec) */
  mpRegenPerSec?: number;
  /** Armor + research multiplier (default: 1.0) */
  damageMultiplier?: number;
  /** Expected hit ratio per shot (0..1, e.g. 0.5 for partial shotgun pellets; default: 1.0) */
  hitRatio?: number;
  /** Record cumulative damage timeline points for charting */
  recordTimeline?: boolean;
}

export interface DpsTimelinePoint {
  t: number;
  dmg: number;
}

export interface WeaponDpsResult {
  durationSec: number;
  totalDamage: number;
  dps: number;
  perShotDamage: number;
  shotsFired: number;
  reloadCount: number;
  limitedBy: 'time' | 'ammo' | 'mp';
  mpConsumed: number;
  damagePerMp: number;
  maxMpPoolDamage: number;
  timeline: DpsTimelinePoint[];
}

export const DEFAULT_DPS_WINDOW_SEC = 30;
export const WITCH_MAX_MP = WITCH_FLIGHT_CONFIG.maxMp;
export const WITCH_MP_REGEN_PER_SEC = WITCH_FLIGHT_CONFIG.regenPerSec;

/**
 * Simulates uncharged sustained firing over a fixed window (default 30 seconds),
 * accounting for fire cooldown, magazine reload time, finite ammo (maxUses),
 * and MP consumption + regeneration.
 */
export function computeWeapon30sDps(
  weapon: Pick<
    WeaponDef,
    | 'damage'
    | 'spreadCount'
    | 'fireCooldown'
    | 'magSize'
    | 'reloadTime'
    | 'maxUses'
    | 'mpCost'
  >,
  options: DpsCalcOptions = {}
): WeaponDpsResult {
  const durationSec = Math.max(1, options.durationSec ?? DEFAULT_DPS_WINDOW_SEC);
  const maxMp = options.maxMp ?? WITCH_MAX_MP;
  const mpRegenPerSec = options.mpRegenPerSec ?? WITCH_MP_REGEN_PER_SEC;
  const dmgMult = options.damageMultiplier ?? 1;
  const hitRatio = Math.max(0, Math.min(1, options.hitRatio ?? 1));
  const recordTimeline = Boolean(options.recordTimeline);

  const pellets = Math.max(1, weapon.spreadCount || 1);
  const perShotRaw = Math.max(1, Math.round(weapon.damage * dmgMult)) * pellets * hitRatio;
  const fireCd = Math.max(0.04, weapon.fireCooldown || 0.25);
  const hasMag = weapon.magSize > 0 && weapon.reloadTime > 0;
  const magSize = hasMag ? weapon.magSize : Infinity;
  const reloadTime = hasMag ? weapon.reloadTime : 0;
  const finiteAmmo = weapon.maxUses !== null && weapon.maxUses < 9000;
  let ammoLeft = finiteAmmo ? Math.max(0, weapon.maxUses!) : Infinity;
  const mpCost = Math.max(0, weapon.mpCost || 0);

  let t = 0;
  let magLeft = magSize;
  let mp = maxMp;
  let totalDamage = 0;
  let shotsFired = 0;
  let reloadCount = 0;
  let mpConsumed = 0;
  let limitedBy: 'time' | 'ammo' | 'mp' = 'time';

  const timeline: DpsTimelinePoint[] = recordTimeline ? [{ t: 0, dmg: 0 }] : [];
  let nextSampleT = 1;
  const pushSamplesUpTo = (limitT: number) => {
    if (!recordTimeline) return;
    while (nextSampleT <= Math.min(durationSec, limitT)) {
      timeline.push({ t: nextSampleT, dmg: Math.round(totalDamage) });
      nextSampleT += 1;
    }
  };

  let guard = 0;
  while (t <= durationSec + 1e-6 && guard < 10000) {
    guard++;
    if (ammoLeft <= 0) {
      limitedBy = 'ammo';
      break;
    }
    // Check MP availability and wait for regen if needed
    if (mpCost > 0 && mp < mpCost) {
      if (mpRegenPerSec <= 0) {
        limitedBy = 'mp';
        break;
      }
      const waitSec = (mpCost - mp) / mpRegenPerSec;
      if (t + waitSec > durationSec + 1e-6) {
        limitedBy = 'mp';
        break;
      }
      pushSamplesUpTo(t + waitSec);
      t += waitSec;
      mp = Math.min(maxMp, mp + waitSec * mpRegenPerSec);
    }

    // Fire a shot at time t
    shotsFired++;
    totalDamage += perShotRaw;
    if (finiteAmmo) ammoLeft--;
    if (hasMag) magLeft--;
    if (mpCost > 0) {
      mp = Math.max(0, mp - mpCost);
      mpConsumed += mpCost;
    }
    pushSamplesUpTo(t);

    if (ammoLeft <= 0) {
      limitedBy = 'ammo';
      break;
    }

    // Wait cooldown or reload before the next shot
    let wait = fireCd;
    if (hasMag && magLeft <= 0) {
      wait = Math.max(fireCd, reloadTime);
      reloadCount++;
      magLeft = magSize;
    }
    if (t + wait > durationSec + 1e-6) break;
    pushSamplesUpTo(t + wait);
    t += wait;
    if (mpCost > 0) {
      mp = Math.min(maxMp, mp + wait * mpRegenPerSec);
    }
  }

  pushSamplesUpTo(durationSec);
  if (recordTimeline && (timeline.length === 0 || timeline[timeline.length - 1].t < durationSec)) {
    timeline.push({ t: durationSec, dmg: Math.round(totalDamage) });
  }

  const damagePerMp = mpCost > 0 ? perShotRaw / mpCost : 0;
  const maxMpPoolDamage =
    mpCost > 0 ? Math.floor(maxMp / mpCost) * perShotRaw : 0;

  return {
    durationSec,
    totalDamage: Math.round(totalDamage),
    dps: Number((totalDamage / durationSec).toFixed(1)),
    perShotDamage: Math.round(perShotRaw),
    shotsFired,
    reloadCount,
    limitedBy,
    mpConsumed,
    damagePerMp: Number(damagePerMp.toFixed(2)),
    maxMpPoolDamage: Math.round(maxMpPoolDamage),
    timeline,
  };
}

export interface TestTargetDef {
  key: string; // 'dummy' or `${role}:${layer}`
  label: string;
  role: EnemyRole | 'dummy';
  layer: Layer;
  infiniteHp: boolean;
  note: string;
}

export const IMMORTAL_DUMMY_TARGET: TestTargetDef = {
  key: 'dummy',
  label: 'サンドバッグ（体力無限・不動）',
  role: 'dummy',
  layer: 'ground',
  infiniteHp: true,
  note: '地上属性・HP無限の計測用ターゲット',
};

export const ALL_ENEMY_TEST_TARGETS: TestTargetDef[] = [
  { key: 'normal:ground', label: '一般兵（地上）', role: 'normal', layer: 'ground', infiniteHp: false, note: '標準の地上歩兵' },
  { key: 'gun:ground', label: '銃兵（地上）', role: 'gun', layer: 'ground', infiniteHp: false, note: 'やや低HP・遠距離射撃兵' },
  { key: 'sword:ground', label: '剣兵（地上）', role: 'sword', layer: 'ground', infiniteHp: false, note: '高速接近型の近接兵' },
  { key: 'shield:ground', label: '盾兵（地上）', role: 'shield', layer: 'ground', infiniteHp: false, note: '高耐久・重装ユニット' },
  { key: 'normal:air', label: '航空兵（空）', role: 'normal', layer: 'air', infiniteHp: false, note: '青/無属性のみ命中' },
  { key: 'gun:air', label: '航空銃兵（空）', role: 'gun', layer: 'air', infiniteHp: false, note: '青/無属性のみ命中' },
  { key: 'normal:underground', label: '潜伏兵（地中）', role: 'normal', layer: 'underground', infiniteHp: false, note: '黄/無属性・爆風で命中' },
  { key: 'mid_boss:ground', label: '中ボス（地上）', role: 'mid_boss', layer: 'ground', infiniteHp: false, note: '高HP・部位破壊あり' },
  { key: 'boss:ground', label: 'エリアボス（地上）', role: 'boss', layer: 'ground', infiniteHp: false, note: '超高HP・部位破壊/弱点あり' },
];

export function canElementHitLayer(
  element: AmmoElement,
  elementless: boolean | undefined,
  aoeRadius: number,
  targetLayer: Layer
): boolean {
  if (elementless) return true;
  if (targetLayer === 'air') return element === 'blue';
  if (targetLayer === 'underground') return element === 'yellow' || aoeRadius > 0;
  return element === 'blue' || element === 'black';
}

export function getEnemyDefeatKey(role: EnemyRole, homeLayer: Layer): string {
  return `${role}:${homeLayer}`;
}
