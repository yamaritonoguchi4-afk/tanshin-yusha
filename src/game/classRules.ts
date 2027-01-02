import type { BodyClass, WeaponArchetypeId, WeaponDef } from './types';

/**
 * Single source of truth for Witch flight mechanics.
 * Used by game engine, catalog, editors, Guide Knowledge manual, and Handoff Prompt.
 */
export const WITCH_FLIGHT_CONFIG = {
  maxMp: 600,
  /** Total continuous flight duration at full MP (includes 0.5s takeoff + 0.5s landing). */
  maxFlightSec: 6.0,
  /** Full MP regeneration time when not flying. */
  regenSec: 6.0,
  /** MP drained per second while charging magic flight (base, before armor flight bonus). */
  drainPerSec: 600 / 6.0,
  /** MP regenerated per second when grounded/not charging magic. */
  regenPerSec: 600 / 6.0,
  /** Initial takeoff ramp (black/ground hitbox, speed 1.0x -> 2.0x). */
  takeoffSec: 0.5,
  /** Final landing ramp after releasing charge (black/ground hitbox, speed 2.0x -> 1.0x). */
  landingSec: 0.5,
  /** Max speed multiplier reached at end of takeoff. */
  maxSpeedMult: 2.0,
  /** Weapon warning color thresholds (ratio of current MP / max MP). */
  yellowThreshold: 0.5,
  redThreshold: 0.2,
} as const;

/**
 * Single source of truth for Thief charge-dash mechanics.
 * Used by game engine, catalog, editors, Guide Knowledge manual, and Handoff Prompt.
 */
export const THIEF_DASH_CONFIG = {
  maxStamina: 100,
  /** Full stamina regeneration time when not dashing. */
  regenSec: 2.0,
  /** Stamina regenerated per second. */
  regenPerSec: 100 / 2.0,
  /** Dash speed multiplier while charging (before armor dashBonusPct). */
  dashSpeedMult: 1.3,
  /** Standard max dash/charge duration for non-Thief-exclusive weapons (except sniper). */
  defaultNonExclusiveDashSec: 2.0,
} as const;

export type ThiefExhaustPenalty = 'charge_locked' | 'dash_locked' | 'wire_locked';

export interface ThiefDashProfile {
  /** Max dash/charge duration in seconds at full stamina. */
  maxDurationSec: number;
  /** Stamina consumed per second while charging/dashing with this weapon. */
  staminaPerSec: number;
  /** Penalty applied when stamina reaches 0 until stamina fully recovers. */
  exhaustPenalty: ThiefExhaustPenalty;
  /** Plain-Japanese explanation shown in manual/editor/handoff. */
  exhaustLabel: string;
}

export function isMagicArchetype(archetype: string): boolean {
  return archetype === 'laser' || archetype === 'magic_wings';
}

/**
 * Returns Thief's charge-dash stamina rule for a given weapon.
 * Non-Thief-exclusive weapons all share 2.0s dash (except sniper, which follows its chargeTime).
 * Thief-exclusive weapons define their own dash duration and exhaustion penalty.
 */
export function getThiefDashProfile(
  weapon: Pick<WeaponDef, 'archetype' | 'chargeTime' | 'allowedClasses'>
): ThiefDashProfile {
  if (weapon.archetype === 'sniper') {
    const dur = Math.max(0.5, weapon.chargeTime || 1.15);
    return {
      maxDurationSec: dur,
      staminaPerSec: THIEF_DASH_CONFIG.maxStamina / dur,
      exhaustPenalty: 'charge_locked',
      exhaustLabel: 'ST全快まで溜め不可（通常射撃は可）',
    };
  }
  switch (weapon.archetype) {
    case 'knife':
      return {
        maxDurationSec: 1.2,
        staminaPerSec: THIEF_DASH_CONFIG.maxStamina / 1.2,
        exhaustPenalty: 'dash_locked',
        exhaustLabel: 'ST全快まで溜めダッシュ不可（突進攻撃は可）',
      };
    case 'mine':
      return {
        maxDurationSec: 2.5,
        staminaPerSec: THIEF_DASH_CONFIG.maxStamina / 2.5,
        exhaustPenalty: 'charge_locked',
        exhaustLabel: 'ST全快まで溜め不可（通常設置は可）',
      };
    case 'wire':
    case 'wire_orange':
      return {
        maxDurationSec: 2.0,
        staminaPerSec: THIEF_DASH_CONFIG.maxStamina / 2.0,
        exhaustPenalty: 'wire_locked',
        exhaustLabel: 'ST全快まで鋼線設置不可',
      };
    default: {
      const dur = THIEF_DASH_CONFIG.defaultNonExclusiveDashSec;
      return {
        maxDurationSec: dur,
        staminaPerSec: THIEF_DASH_CONFIG.maxStamina / dur,
        exhaustPenalty: 'charge_locked',
        exhaustLabel: 'ST全快まで溜め不可（通常攻撃は可）',
      };
    }
  }
}

/**
 * Returns warning color for Witch's held weapon based on remaining MP ratio.
 * <20% or exhausted -> red; <50% -> yellow; otherwise null.
 */
export function getWitchWeaponWarningColor(
  mp: number,
  maxMp: number,
  exhausted: boolean
): string | null {
  if (maxMp <= 0) return null;
  const ratio = mp / maxMp;
  if (exhausted || ratio < WITCH_FLIGHT_CONFIG.redThreshold) return '#dc2626';
  if (ratio < WITCH_FLIGHT_CONFIG.yellowThreshold) return '#eab308';
  return null;
}

/** Single-source archetype restriction map used by catalog, editor, and manual. */
export const ARCHETYPE_ALLOWED_CLASSES: Partial<Record<WeaponArchetypeId, BodyClass[]>> = {
  mine: ['thief'],
  wire: ['thief'],
  wire_orange: ['thief'],
  knife: ['thief'],
  shield: ['tank'],
  sniper: ['knight', 'thief'],
  shuriken: ['knight', 'thief'],
  laser: ['witch'],
  magic_wings: ['witch'],
};
