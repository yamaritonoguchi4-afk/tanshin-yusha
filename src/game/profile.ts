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
import { BodyClass, DEFAULT_KEY_BINDINGS, PlayerProfile, ScoreBreakdown, StageScoreRecord } from './types';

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

  return {
    bodyClass: 'knight',
    equippedArmorId: 'knight_mail',
    equippedWeaponIds: ['handgun'],
    equippedSpecialId: 'sp_medkit',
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

  // Ensure starter armor matching class
  let equippedArmorId = raw.equippedArmorId || base.equippedArmorId;
  const armor = getArmorById(equippedArmorId);
  if (!ownedArmors[equippedArmorId] || armor.bodyClass !== bodyClass) {
    const fallback = ARMOR_CATALOG.find((a) => a.bodyClass === bodyClass && ownedArmors[a.id]);
    equippedArmorId = fallback ? fallback.id : ARMOR_CATALOG.find((a) => a.bodyClass === bodyClass)!.id;
  }

  // Filter equipped weapons by ownership & class restriction (unlimited slots, duplicates allowed!)
  const rawWeapons = Array.isArray(raw.equippedWeaponIds) ? raw.equippedWeaponIds : ['handgun'];
  const equippedWeaponIds = rawWeapons.filter((id) => {
    if (!ownedWeapons[id]) return false;
    const w = getWeaponById(id);
    return canClassEquipWeapon(w, bodyClass);
  });
  if (equippedWeaponIds.length === 0) {
    const fallbackW = WEAPON_CATALOG.find((w) => canClassEquipWeapon(w, bodyClass) && ownedWeapons[w.id]);
    equippedWeaponIds.push(fallbackW ? fallbackW.id : 'handgun');
  }

  // Filter special gear by ownership & class restriction
  let equippedSpecialId: string | null = raw.equippedSpecialId ?? null;
  if (equippedSpecialId) {
    const sp = getSpecialById(equippedSpecialId);
    if (!sp || !ownedSpecials[equippedSpecialId] || !sp.allowedClasses.includes(bodyClass)) {
      equippedSpecialId = null;
    }
  }

  return {
    bodyClass,
    equippedArmorId,
    equippedWeaponIds,
    equippedSpecialId,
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
    driveAutoSync: typeof raw.driveAutoSync === 'boolean' ? raw.driveAutoSync : true,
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
  const nextArmor =
    ARMOR_CATALOG.find((a) => a.bodyClass === nextClass && profile.ownedArmors[a.id]) ||
    ARMOR_CATALOG.find((a) => a.bodyClass === nextClass)!;

  const validWeapons = profile.equippedWeaponIds.filter((id) =>
    canClassEquipWeapon(getWeaponById(id), nextClass)
  );
  if (validWeapons.length === 0) {
    const starter = WEAPON_CATALOG.find(
      (w) => canClassEquipWeapon(w, nextClass) && profile.ownedWeapons[w.id]
    );
    validWeapons.push(starter ? starter.id : 'handgun');
  }

  let nextSpecial = profile.equippedSpecialId;
  if (nextSpecial) {
    const sp = getSpecialById(nextSpecial);
    if (!sp || !sp.allowedClasses.includes(nextClass)) {
      const alt = SPECIAL_CATALOG.find(
        (s) => s.allowedClasses.includes(nextClass) && profile.ownedSpecials[s.id]
      );
      nextSpecial = alt ? alt.id : null;
    }
  }

  return {
    ...profile,
    bodyClass: nextClass,
    equippedArmorId: nextArmor.id,
    equippedWeaponIds: validWeapons,
    equippedSpecialId: nextSpecial,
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
  const excess = Math.max(0, totalWeight - weightLimit);
  const overweightRatio = weightLimit > 0 ? excess / weightLimit : 0;
  // Exceeding weight reduces movement speed proportionally to the excess ratio
  const speedMultiplierFromWeight = Math.max(0.35, 1 - overweightRatio);
  return {
    totalWeight: Number(totalWeight.toFixed(1)),
    weightLimit,
    overweightRatio,
    speedMultiplierFromWeight,
  };
}

export function computeMaxHpFromProfile(profile: PlayerProfile): number {
  const armor = getArmorById(profile.equippedArmorId);
  const baseClassHp = profile.bodyClass === 'tank' ? 100 : profile.bodyClass === 'knight' ? 100 : 90;
  const mult = profile.bodyClass === 'tank' ? 2 : 1;
  const spBonusPct = profile.equippedSpecialId
    ? getResearchBonusPct(profile.ownedSpecials[profile.equippedSpecialId] || 0)
    : 0;
  const raw = (baseClassHp + armor.hpBonus + profile.permanentMaxHpBonus) * mult;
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
