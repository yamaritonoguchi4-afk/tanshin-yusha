import {
  ARMOR_CATALOG,
  canClassEquipWeapon,
  DroppedEquipment,
  getArmorById,
  getResearchBonusPct,
  getSpecialById,
  getWeaponById,
  SPECIAL_CATALOG,
  WEAPON_CATALOG,
} from './catalog';
import { BodyClass, ClassLoadout, DEFAULT_KEY_BINDINGS, PlayerProfile, ScoreBreakdown, StageScoreRecord } from './types';

const ALL_BODY_CLASSES: BodyClass[] = ['knight', 'witch', 'tank', 'thief'];

function normalizeClassLoadout(
  raw: Partial<ClassLoadout> | undefined,
  cls: BodyClass,
  ownedWeapons: Record<string, number>,
  ownedArmors: Record<string, number>,
  ownedSpecials: Record<string, number>
): ClassLoadout {
  let equippedArmorId = raw?.equippedArmorId || '';
  const armor = equippedArmorId ? getArmorById(equippedArmorId) : null;
  if (!armor || !ownedArmors[equippedArmorId] || armor.bodyClass !== cls) {
    const fallback = ARMOR_CATALOG.find((a) => a.bodyClass === cls && ownedArmors[a.id]);
    equippedArmorId = fallback
      ? fallback.id
      : ARMOR_CATALOG.find((a) => a.bodyClass === cls)!.id;
  }

  const rawWeapons = Array.isArray(raw?.equippedWeaponIds) ? raw!.equippedWeaponIds : [];
  const equippedWeaponIds = rawWeapons.filter((id) => {
    if (!ownedWeapons[id]) return false;
    const w = getWeaponById(id);
    return canClassEquipWeapon(w, cls);
  });
  if (equippedWeaponIds.length === 0) {
    const fallbackW = WEAPON_CATALOG.find((w) => canClassEquipWeapon(w, cls) && ownedWeapons[w.id]);
    equippedWeaponIds.push(fallbackW ? fallbackW.id : 'handgun');
  }

  let equippedSpecialId: string | null = raw?.equippedSpecialId ?? null;
  if (equippedSpecialId) {
    const sp = getSpecialById(equippedSpecialId);
    if (!sp || !ownedSpecials[equippedSpecialId] || !sp.allowedClasses.includes(cls)) {
      equippedSpecialId = null;
    }
  }

  return {
    equippedArmorId,
    equippedWeaponIds,
    equippedSpecialId,
  };
}

export function createDefaultProfile(): PlayerProfile {
  const ownedWeapons: Record<string, number> = {};
  const ownedArmors: Record<string, number> = {};
  const ownedSpecials: Record<string, number> = {};

  for (const w of WEAPON_CATALOG) {
    if (w.unlockedByDefault) ownedWeapons[w.id] = 1;
  }
  for (const a of ARMOR_CATALOG) {
    if (a.unlockedByDefault) ownedArmors[a.id] = 1;
  }
  for (const s of SPECIAL_CATALOG) {
    if (s.unlockedByDefault) ownedSpecials[s.id] = 1;
  }

  const classLoadouts: Record<BodyClass, ClassLoadout> = {} as Record<BodyClass, ClassLoadout>;
  for (const cls of ALL_BODY_CLASSES) {
    classLoadouts[cls] = normalizeClassLoadout(
      cls === 'knight'
        ? { equippedArmorId: 'knight_mail', equippedWeaponIds: ['handgun'], equippedSpecialId: 'sp_medkit' }
        : undefined,
      cls,
      ownedWeapons,
      ownedArmors,
      ownedSpecials
    );
  }

  return {
    bodyClass: 'knight',
    equippedArmorId: classLoadouts.knight.equippedArmorId,
    equippedWeaponIds: [...classLoadouts.knight.equippedWeaponIds],
    equippedSpecialId: classLoadouts.knight.equippedSpecialId,
    classLoadouts,
    ownedWeapons,
    ownedArmors,
    ownedSpecials,
    clearedStageIds: [],
    selectedStageId: 1,
    permanentMaxHpBonus: 0,
    keyBindings: { ...DEFAULT_KEY_BINDINGS },
  };
}

/** Merge a loaded/partial profile safely so old TY1. saves upgrade cleanly. */
export function normalizeProfile(raw?: Partial<PlayerProfile> | null): PlayerProfile {
  const base = createDefaultProfile();
  if (!raw) return base;

  const bodyClass: BodyClass =
    raw.bodyClass === 'witch' || raw.bodyClass === 'tank' || raw.bodyClass === 'thief'
      ? raw.bodyClass
      : 'knight';

  const ownedWeapons = { ...base.ownedWeapons, ...(raw.ownedWeapons || {}) };
  const ownedArmors = { ...base.ownedArmors, ...(raw.ownedArmors || {}) };
  const ownedSpecials = { ...base.ownedSpecials, ...(raw.ownedSpecials || {}) };

  const activeLoadout = normalizeClassLoadout(
    {
      equippedArmorId: raw.equippedArmorId ?? base.equippedArmorId,
      equippedWeaponIds: Array.isArray(raw.equippedWeaponIds) ? raw.equippedWeaponIds : ['handgun'],
      equippedSpecialId: raw.equippedSpecialId ?? null,
    },
    bodyClass,
    ownedWeapons,
    ownedArmors,
    ownedSpecials
  );

  const classLoadouts: Record<BodyClass, ClassLoadout> = {} as Record<BodyClass, ClassLoadout>;
  for (const cls of ALL_BODY_CLASSES) {
    if (cls === bodyClass) {
      classLoadouts[cls] = {
        equippedArmorId: activeLoadout.equippedArmorId,
        equippedWeaponIds: [...activeLoadout.equippedWeaponIds],
        equippedSpecialId: activeLoadout.equippedSpecialId,
      };
    } else {
      classLoadouts[cls] = normalizeClassLoadout(
        raw.classLoadouts?.[cls],
        cls,
        ownedWeapons,
        ownedArmors,
        ownedSpecials
      );
    }
  }

  return {
    bodyClass,
    equippedArmorId: activeLoadout.equippedArmorId,
    equippedWeaponIds: activeLoadout.equippedWeaponIds,
    equippedSpecialId: activeLoadout.equippedSpecialId,
    classLoadouts,
    ownedWeapons,
    ownedArmors,
    ownedSpecials,
    clearedStageIds: Array.isArray(raw.clearedStageIds) ? raw.clearedStageIds : [],
    selectedStageId: typeof raw.selectedStageId === 'number' ? raw.selectedStageId : 1,
    permanentMaxHpBonus: Math.max(0, Math.round(raw.permanentMaxHpBonus || 0)),
    keyBindings: {
      ...DEFAULT_KEY_BINDINGS,
      ...(raw.keyBindings || {}),
    },
    operatorLogs: Array.isArray(raw.operatorLogs) ? raw.operatorLogs.slice(-80) : [],
    hiddenBalanceBias: typeof raw.hiddenBalanceBias === 'number' ? raw.hiddenBalanceBias : 0,
    touchControls: raw.touchControls
      ? {
          enabled: raw.touchControls.enabled || 'auto',
          leftZoneWidthPct: Math.max(25, Math.min(60, Number(raw.touchControls.leftZoneWidthPct) || 42)),
          rightZoneWidthPct: Math.max(25, Math.min(60, Number(raw.touchControls.rightZoneWidthPct) || 42)),
          buttonScale: Math.max(0.7, Math.min(1.6, Number(raw.touchControls.buttonScale) || 1.0)),
          opacity: Math.max(0.3, Math.min(1.0, Number(raw.touchControls.opacity) || 0.76)),
          preset:
            raw.touchControls.preset === 'compact' || raw.touchControls.preset === 'left_handed'
              ? raw.touchControls.preset
              : 'standard',
          joystickOffsetX: Math.max(-100, Math.min(120, Number(raw.touchControls.joystickOffsetX) || 0)),
          joystickOffsetY: Math.max(-120, Math.min(80, Number(raw.touchControls.joystickOffsetY) || 0)),
          attackOffsetX: Math.max(-120, Math.min(80, Number(raw.touchControls.attackOffsetX) || 0)),
          attackOffsetY: Math.max(-120, Math.min(80, Number(raw.touchControls.attackOffsetY) || 0)),
          subBtnOffsetX: Math.max(-120, Math.min(80, Number(raw.touchControls.subBtnOffsetX) || 0)),
          subBtnOffsetY: Math.max(-120, Math.min(80, Number(raw.touchControls.subBtnOffsetY) || 0)),
        }
      : undefined,
    stageScores:
      raw.stageScores && typeof raw.stageScores === 'object' ? { ...raw.stageScores } : {},
    defeatedEnemyKeys: Array.isArray(raw.defeatedEnemyKeys)
      ? Array.from(new Set(raw.defeatedEnemyKeys.filter((k): k is string => typeof k === 'string')))
      : [],
  };
}

export function recordStageScore(
  profile: PlayerProfile,
  breakdown: ScoreBreakdown
): { profile: PlayerProfile; isNewBest: boolean } {
  const prevScores = profile.stageScores || {};
  const existing: StageScoreRecord | undefined = prevScores[breakdown.stageId];
  const isNewBest = !existing || breakdown.totalScore > existing.bestScore;
  const mergedHistory = [...(existing?.history || []), breakdown]
    .sort((a, b) => b.totalScore - a.totalScore || a.clearTimeSec - b.clearTimeSec)
    .slice(0, 8);
  const nextRecord: StageScoreRecord = {
    bestScore: existing ? Math.max(existing.bestScore, breakdown.totalScore) : breakdown.totalScore,
    bestRank: isNewBest ? breakdown.rank : existing!.bestRank,
    bestTimeSec: existing ? Math.min(existing.bestTimeSec, breakdown.clearTimeSec) : breakdown.clearTimeSec,
    minKills: existing ? Math.min(existing.minKills, breakdown.kills) : breakdown.kills,
    plays: (existing?.plays || 0) + 1,
    history: mergedHistory,
  };
  return {
    profile: {
      ...profile,
      stageScores: {
        ...prevScores,
        [breakdown.stageId]: nextRecord,
      },
    },
    isNewBest,
  };
}

export function switchProfileBodyClass(profile: PlayerProfile, nextClass: BodyClass): PlayerProfile {
  if (profile.bodyClass === nextClass) {
    return normalizeProfile(profile);
  }
  const savedCurrent = normalizeClassLoadout(
    {
      equippedArmorId: profile.equippedArmorId,
      equippedWeaponIds: profile.equippedWeaponIds,
      equippedSpecialId: profile.equippedSpecialId,
    },
    profile.bodyClass,
    profile.ownedWeapons,
    profile.ownedArmors,
    profile.ownedSpecials
  );
  const nextLoadout = normalizeClassLoadout(
    profile.classLoadouts?.[nextClass],
    nextClass,
    profile.ownedWeapons,
    profile.ownedArmors,
    profile.ownedSpecials
  );

  const classLoadouts: Partial<Record<BodyClass, ClassLoadout>> = {
    ...(profile.classLoadouts || {}),
    [profile.bodyClass]: savedCurrent,
    [nextClass]: {
      equippedArmorId: nextLoadout.equippedArmorId,
      equippedWeaponIds: [...nextLoadout.equippedWeaponIds],
      equippedSpecialId: nextLoadout.equippedSpecialId,
    },
  };

  return {
    ...profile,
    bodyClass: nextClass,
    equippedArmorId: nextLoadout.equippedArmorId,
    equippedWeaponIds: [...nextLoadout.equippedWeaponIds],
    equippedSpecialId: nextLoadout.equippedSpecialId,
    classLoadouts,
  };
}

export interface ProfileWeightStats {
  totalWeight: number;
  weightLimit: number;
  overweightRatio: number; // 0 if within limit, >0 proportional excess
  speedMultiplierFromWeight: number; // >= 0.35
}

export function computeWeightStats(profile: PlayerProfile): ProfileWeightStats {
  const armor = getArmorById(profile.equippedArmorId);
  const weightLimit = armor.weightLimit;
  let totalWeight = 0;
  for (const wid of profile.equippedWeaponIds) {
    totalWeight += getWeaponById(wid).weight;
  }
  if (profile.equippedSpecialId) {
    const sp = getSpecialById(profile.equippedSpecialId);
    if (sp) totalWeight += sp.weight;
  }
  const roundedTotal = Number(totalWeight.toFixed(1));
  const excess = Math.max(0, roundedTotal - weightLimit);
  const overweightRatio = weightLimit > 0 ? excess / weightLimit : 0;
  // Exceeding weight by any amount immediately applies a -30% speed penalty,
  // then continues reducing proportionally to the excess ratio (floored at 0.35).
  const speedMultiplierFromWeight =
    excess > 1e-6 ? Math.max(0.35, 0.7 - overweightRatio) : 1;
  return {
    totalWeight: roundedTotal,
    weightLimit,
    overweightRatio,
    speedMultiplierFromWeight,
  };
}

export function getEffectivePermanentHpBonus(bodyClass: BodyClass, rawBonus: number): number {
  const clean = Math.max(0, Math.round(rawBonus || 0));
  if (bodyClass === 'witch') {
    return Math.ceil(clean / 2);
  }
  return clean;
}

export function computeMaxHpFromProfile(profile: PlayerProfile): number {
  const armor = getArmorById(profile.equippedArmorId);
  const baseClassHp = profile.bodyClass === 'tank' ? 100 : profile.bodyClass === 'knight' ? 100 : 90;
  const mult = profile.bodyClass === 'tank' ? 2 : 1;
  const effectivePermHp = getEffectivePermanentHpBonus(
    profile.bodyClass,
    profile.permanentMaxHpBonus
  );
  const spBonusPct = profile.equippedSpecialId
    ? getResearchBonusPct(profile.ownedSpecials[profile.equippedSpecialId] || 0)
    : 0;
  const raw = (baseClassHp + armor.hpBonus + effectivePermHp) * mult;
  return Math.max(1, Math.round(raw * (1 + spBonusPct / 100)));
}

export function grantEquipmentToProfile(
  profile: PlayerProfile,
  item: DroppedEquipment
): { profile: PlayerProfile; isNew: boolean; newCount: number } {
  if (item.kind === 'weapon') {
    const prev = profile.ownedWeapons[item.itemId] || 0;
    const next = prev + 1;
    return {
      profile: {
        ...profile,
        ownedWeapons: { ...profile.ownedWeapons, [item.itemId]: next },
      },
      isNew: prev === 0,
      newCount: next,
    };
  }
  if (item.kind === 'armor') {
    const prev = profile.ownedArmors[item.itemId] || 0;
    const next = prev + 1;
    return {
      profile: {
        ...profile,
        ownedArmors: { ...profile.ownedArmors, [item.itemId]: next },
      },
      isNew: prev === 0,
      newCount: next,
    };
  }
  const prev = profile.ownedSpecials[item.itemId] || 0;
  const next = prev + 1;
  return {
    profile: {
      ...profile,
      ownedSpecials: { ...profile.ownedSpecials, [item.itemId]: next },
    },
    isNew: prev === 0,
    newCount: next,
  };
}
