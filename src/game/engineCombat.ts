import type { NpcUnit, ScoreBreakdown, ScoreRank, StagePhaseKind } from './types';

export interface ScoreCalcInput {
  stageId: number;
  phaseKind: StagePhaseKind;
  missionElapsedSec: number;
  kills: number;
  npcs: NpcUnit[];
  hitCount: number;
  alertsTriggered: number;
  shotsFired: number;
  usedNonMeleeWeapon: boolean;
  dialogueBonusEarned: number;
  dialoguesCollected: number;
  dialogueTotal: number;
  damageTaken: number;
  mpUsed: number;
  npcKills: number;
}

/**
 * Pure mission score & rank calculation extracted from GameEngine.
 * Keeps scoring rules deterministic, testable, and decoupled from canvas/loop state.
 */
export function computeMissionScoreBreakdown(input: ScoreCalcInput): ScoreBreakdown {
  const clearTimeSec = Math.max(0.1, Number(input.missionElapsedSec.toFixed(1)));
  const isIntel = input.phaseKind === 'intel';
  const isDefense = input.phaseKind === 'defense';
  const baseScore = isDefense ? 1600 : 1000;

  // Tiered clear time bonus (excluded on defense stages)
  const timeBonus = isDefense
    ? 0
    : clearTimeSec <= 30
    ? 1200
    : clearTimeSec <= 60
    ? 800
    : clearTimeSec <= 90
    ? 500
    : clearTimeSec <= 120
    ? 300
    : clearTimeSec <= 180
    ? 150
    : 0;

  const missionBonuses: Array<{ label: string; points: number; highlight?: boolean }> = [];
  const residentsTotal = input.npcs.length;
  const residentsSpoken = input.npcs.filter((n) => n.alive !== false && Boolean(n.spoken)).length;
  if (isIntel && residentsTotal > 0 && residentsSpoken === residentsTotal) {
    missionBonuses.push({
      label: `住民全員と会話 (${residentsSpoken}/${residentsTotal})`,
      points: 10000,
      highlight: true,
    });
  }
  if (input.hitCount === 0) {
    missionBonuses.push({ label: '被弾回数0回', points: 500 });
  }
  if (input.alertsTriggered === 0) {
    missionBonuses.push({ label: '一度も索敵されずクリア', points: 500 });
  }
  if (input.shotsFired === 0) {
    missionBonuses.push({ label: '一度も攻撃せずクリア', points: 500 });
  } else if (!input.usedNonMeleeWeapon) {
    missionBonuses.push({ label: '近距離武器だけでクリア', points: 1000 });
  }
  const missionBonusTotal = missionBonuses.reduce((sum, b) => sum + b.points, 0);

  const ammoPenalty = Math.min(800, input.shotsFired * 2);
  const damagePenalty = Math.min(900, Math.round(input.damageTaken * 4));
  const mpPenalty = Math.min(500, Math.round(input.mpUsed * 0.25));
  const alertPenalty = isIntel
    ? Math.min(800, input.alertsTriggered * 120)
    : Math.min(400, input.alertsTriggered * 40);
  const npcKillPenalty = input.npcKills * 600;

  const rawTotal =
    baseScore +
    timeBonus +
    missionBonusTotal +
    input.dialogueBonusEarned -
    ammoPenalty -
    damagePenalty -
    mpPenalty -
    alertPenalty -
    npcKillPenalty;
  const totalScore = input.npcKills > 0 ? rawTotal : Math.max(100, rawTotal);

  const rank: ScoreRank =
    totalScore >= 3200
      ? 'S'
      : totalScore >= 2400
      ? 'A'
      : totalScore >= 1500
      ? 'B'
      : 'C';

  return {
    stageId: input.stageId,
    phaseKind: input.phaseKind,
    totalScore,
    rank,
    clearTimeSec,
    kills: input.kills,
    baseScore,
    stealthBonus: 0,
    timeBonus,
    missionBonuses,
    missionBonusTotal,
    hitCount: input.hitCount,
    shotsFired: input.shotsFired,
    ammoPenalty,
    damageTaken: Math.round(input.damageTaken),
    damagePenalty,
    mpUsed: Math.round(input.mpUsed),
    mpPenalty,
    alertsTriggered: input.alertsTriggered,
    alertPenalty,
    dialogueBonus: input.dialogueBonusEarned,
    dialoguesCollected: input.dialoguesCollected,
    dialogueTotal: input.dialogueTotal,
    residentsSpoken,
    residentsTotal,
    npcKills: input.npcKills,
    npcKillPenalty,
    achievedAt: new Date().toISOString(),
  };
}
