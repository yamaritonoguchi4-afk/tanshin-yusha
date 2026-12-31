import type { OperatorCallout, OperatorLogEntry, StagePhaseKind } from './types';

export interface RegionPalette {
  floor: string;
  floorAlt: string;
  floorUnderground: string;
  gridMinor: string;
  gridMajor: string;
  grain: string;
  accent: string;
}

export interface RegionDef {
  id: number; // 1..10
  name: string;
  themeLabel: string;
  startStage: number;
  endStage: number;
  bgmCore: string; // 'Core A'..'Core J'
  bgmCoreIndex: number; // 0..9
  hasAirThreat: boolean;
  isClosedSpace: boolean;
  burrowDensity: 'low' | 'mid' | 'high';
  terrainNote: string;
  palette: RegionPalette;
}

export const REGION_DEFS: RegionDef[] = [
  {
    id: 1,
    name: '第1地区：沖縄（草原・巣外周）',
    themeLabel: '草原・巣外周',
    startStage: 1,
    endStage: 10,
    bgmCore: 'Core A',
    bgmCoreIndex: 0,
    hasAirThreat: true,
    isClosedSpace: false,
    burrowDensity: 'mid',
    terrainNote: '軍隊アリの巣外縁。低壁と高壁が混在し、潜入〜防衛の基礎を問う。',
    palette: {
      floor: '#e7ece4',
      floorAlt: '#dfe6db',
      floorUnderground: '#d8cfc0',
      gridMinor: 'rgba(30, 41, 59, 0.08)',
      gridMajor: 'rgba(30, 41, 59, 0.16)',
      grain: 'rgba(71, 85, 69, 0.04)',
      accent: '#4d7c5f',
    },
  },
  {
    id: 2,
    name: '第2地区：森林',
    themeLabel: '森林',
    startStage: 11,
    endStage: 20,
    bgmCore: 'Core B',
    bgmCoreIndex: 1,
    hasAirThreat: true,
    isClosedSpace: true,
    burrowDensity: 'mid',
    terrainNote: '視界を区切る遮蔽が多い密林帯。死角からの奇襲と地中トラップに注意。',
    palette: {
      floor: '#dfe7df',
      floorAlt: '#d6dfd6',
      floorUnderground: '#cfc6b8',
      gridMinor: 'rgba(20, 45, 30, 0.08)',
      gridMajor: 'rgba(20, 45, 30, 0.17)',
      grain: 'rgba(34, 60, 40, 0.045)',
      accent: '#3f624d',
    },
  },
  {
    id: 3,
    name: '第3地区：砂漠',
    themeLabel: '砂漠',
    startStage: 21,
    endStage: 30,
    bgmCore: 'Core C',
    bgmCoreIndex: 2,
    hasAirThreat: true,
    isClosedSpace: false,
    burrowDensity: 'high',
    terrainNote: '地中潜伏型が密集する乾燥地帯。爆風・範囲武器で潜伏中の敵を炙り出すのが有効。',
    palette: {
      floor: '#efe8d8',
      floorAlt: '#e6ddca',
      floorUnderground: '#d1bfa1',
      gridMinor: 'rgba(92, 70, 40, 0.08)',
      gridMajor: 'rgba(92, 70, 40, 0.16)',
      grain: 'rgba(130, 98, 56, 0.04)',
      accent: '#9a7b4f',
    },
  },
  {
    id: 4,
    name: '第4地区：雪原',
    themeLabel: '雪原',
    startStage: 31,
    endStage: 40,
    bgmCore: 'Core D',
    bgmCoreIndex: 3,
    hasAirThreat: true,
    isClosedSpace: false,
    burrowDensity: 'low',
    terrainNote: '開けた視界と長射程戦が中心の凍土。青い高壁と航空戦力の連携に警戒。',
    palette: {
      floor: '#e6ecf2',
      floorAlt: '#dde5ee',
      floorUnderground: '#c7d0d9',
      gridMinor: 'rgba(30, 58, 95, 0.08)',
      gridMajor: 'rgba(30, 58, 95, 0.16)',
      grain: 'rgba(71, 85, 105, 0.035)',
      accent: '#4a6b8a',
    },
  },
  {
    id: 5,
    name: '第5地区：洞窟／地下深層',
    themeLabel: '洞窟／地下深層',
    startStage: 41,
    endStage: 50,
    bgmCore: 'Core E',
    bgmCoreIndex: 4,
    hasAirThreat: false,
    isClosedSpace: true,
    burrowDensity: 'high',
    terrainNote: '閉所環境と地中敵が支配する深層。爆発物の自傷リスクが高いため距離管理が必須。',
    palette: {
      floor: '#dfd9d1',
      floorAlt: '#d5cec5',
      floorUnderground: '#c4b8aa',
      gridMinor: 'rgba(55, 45, 38, 0.09)',
      gridMajor: 'rgba(55, 45, 38, 0.18)',
      grain: 'rgba(68, 55, 46, 0.05)',
      accent: '#7c6248',
    },
  },
  {
    id: 6,
    name: '第6地区：遺跡',
    themeLabel: '遺跡',
    startStage: 51,
    endStage: 60,
    bgmCore: 'Core F',
    bgmCoreIndex: 5,
    hasAirThreat: true,
    isClosedSpace: true,
    burrowDensity: 'mid',
    terrainNote: '古いAI構造物が残る石造区画。低壁を使った射線管理と爆風による経路開拓が鍵。',
    palette: {
      floor: '#e8e6e1',
      floorAlt: '#dedbd4',
      floorUnderground: '#cac5ba',
      gridMinor: 'rgba(60, 58, 52, 0.08)',
      gridMajor: 'rgba(60, 58, 52, 0.17)',
      grain: 'rgba(82, 78, 70, 0.045)',
      accent: '#6f6a5f',
    },
  },
  {
    id: 7,
    name: '第7地区：火山',
    themeLabel: '火山',
    startStage: 61,
    endStage: 70,
    bgmCore: 'Core G',
    bgmCoreIndex: 6,
    hasAirThreat: true,
    isClosedSpace: false,
    burrowDensity: 'high',
    terrainNote: '地殻が脆い高危険域。地中からの強襲と高火力重装部隊が同時展開される。',
    palette: {
      floor: '#e9deda',
      floorAlt: '#e0d3ce',
      floorUnderground: '#ccb7af',
      gridMinor: 'rgba(88, 45, 35, 0.08)',
      gridMajor: 'rgba(88, 45, 35, 0.17)',
      grain: 'rgba(120, 56, 42, 0.045)',
      accent: '#9a4d3b',
    },
  },
  {
    id: 8,
    name: '第8地区：要塞',
    themeLabel: '要塞',
    startStage: 71,
    endStage: 80,
    bgmCore: 'Core H',
    bgmCoreIndex: 7,
    hasAirThreat: true,
    isClosedSpace: true,
    burrowDensity: 'low',
    terrainNote: '青い高壁が張り巡らされた軍事拠点。爆風兵器での突破ルート構築が重要。',
    palette: {
      floor: '#e2e6ea',
      floorAlt: '#d8dde3',
      floorUnderground: '#c5cbd3',
      gridMinor: 'rgba(30, 41, 59, 0.09)',
      gridMajor: 'rgba(30, 41, 59, 0.18)',
      grain: 'rgba(51, 65, 85, 0.04)',
      accent: '#475569',
    },
  },
  {
    id: 9,
    name: '第9地区：高地／空域',
    themeLabel: '高地／空域',
    startStage: 81,
    endStage: 90,
    bgmCore: 'Core I',
    bgmCoreIndex: 8,
    hasAirThreat: true,
    isClosedSpace: false,
    burrowDensity: 'low',
    terrainNote: '航空戦力が主力の高高度域。青属性・対空誘導・無属性魔法の採用が推奨される。',
    palette: {
      floor: '#e4ebf2',
      floorAlt: '#dbe3ec',
      floorUnderground: '#c6cfd9',
      gridMinor: 'rgba(30, 64, 110, 0.08)',
      gridMajor: 'rgba(30, 64, 110, 0.16)',
      grain: 'rgba(59, 90, 130, 0.035)',
      accent: '#3b6ea5',
    },
  },
  {
    id: 10,
    name: '第10地区：最終エリア／中枢',
    themeLabel: '最終エリア／中枢',
    startStage: 91,
    endStage: 100,
    bgmCore: 'Core J',
    bgmCoreIndex: 9,
    hasAirThreat: true,
    isClosedSpace: true,
    burrowDensity: 'high',
    terrainNote: 'AI統治ネットワークの中枢。地上・空・地中すべての複合脅威が総動員される。',
    palette: {
      floor: '#e4e4e7',
      floorAlt: '#dadadf',
      floorUnderground: '#c8c4cc',
      gridMinor: 'rgba(39, 39, 50, 0.09)',
      gridMajor: 'rgba(39, 39, 50, 0.18)',
      grain: 'rgba(63, 63, 76, 0.045)',
      accent: '#52525b',
    },
  },
];

export function getRegionForStage(stageId: number): RegionDef {
  const clamped = Math.max(1, Math.min(100, Math.round(stageId)));
  const idx = Math.floor((clamped - 1) / 10);
  return REGION_DEFS[Math.min(REGION_DEFS.length - 1, idx)];
}

export function getStagePhaseInfo(stageId: number): {
  phase: StagePhaseKind;
  episodeInRegion: number;
  label: string;
  warning: string;
  recommended: string;
} {
  const ep = ((Math.max(1, stageId) - 1) % 10) + 1;
  if (ep <= 4) {
    return {
      phase: 'infiltration',
      episodeInRegion: ep,
      label: '潜入・工作',
      warning: '警戒前の巡回網が展開中。死角と地中ルートを活用し戦力を削げ。',
      recommended: '軽量装備・静音/中距離武器・黒壁越しの射線管理',
    };
  }
  if (ep <= 8) {
    return {
      phase: 'defense',
      episodeInRegion: ep,
      label: '防衛戦・迎撃',
      warning: '位置露見により索敵部隊と突撃部隊が混在。複数武器のローテーション推奨。',
      recommended: '連射武器複数本・散弾/衝撃波・爆風での壁破壊',
    };
  }
  if (ep === 9) {
    return {
      phase: 'allout',
      episodeInRegion: ep,
      label: '全方位決戦',
      warning: '全方位から突撃部隊が接近する総力戦。爆発物の自傷に十分注意。',
      recommended: '範囲攻撃・無属性魔法・高耐久防具または飛翔/ダッシュ',
    };
  }
  return {
    phase: 'boss_duel',
    episodeInRegion: ep,
    label: stageId === 100 ? '最終ボス一騎打ち' : 'ボス一騎打ち',
    warning:
      stageId === 100
        ? 'AI統治中枢・最終決戦。全部位破壊と弱点集中攻撃で撃破せよ。'
        : 'エリアボスとの一騎打ち。部位破壊と弱点核への射撃・爆風管理が必須。',
    recommended: '高威力・長射程・青/黒/黄の3属性または無属性レーザー',
  };
}

export interface StageIntel {
  stageId: number;
  region: RegionDef;
  episodeInRegion: number;
  phase: StagePhaseKind;
  phaseLabel: string;
  warning: string;
  recommended: string;
  bgmLabel: string;
  operatorsActiveByDefault: boolean;
  layerSummary: string;
}

export function getStageIntel(stageId: number): StageIntel {
  const region = getRegionForStage(stageId);
  const phaseInfo = getStagePhaseInfo(stageId);
  const ep = phaseInfo.episodeInRegion;
  const bgmLabel =
    stageId === 100
      ? 'Core L (最終ボス専用フルレイヤー)'
      : ep === 10
      ? `Core K (${region.themeLabel}キー・エリアボス)`
      : ep >= 8
      ? `${region.bgmCore} (緊張アレンジ +2半音)`
      : ep >= 5
      ? `${region.bgmCore} (展開アレンジ BPM+6%)`
      : `${region.bgmCore} (通常)`;

  const layers = [
    '地上(黒)',
    region.hasAirThreat ? '空(青)' : null,
    `地中(黄〜茶・密度:${region.burrowDensity === 'high' ? '高' : region.burrowDensity === 'mid' ? '中' : '低'})`,
  ]
    .filter(Boolean)
    .join(' / ');

  return {
    stageId,
    region,
    episodeInRegion: ep,
    phase: phaseInfo.phase,
    phaseLabel: phaseInfo.label,
    warning: phaseInfo.warning,
    recommended: phaseInfo.recommended,
    bgmLabel,
    operatorsActiveByDefault: stageId > 10,
    layerSummary: layers,
  };
}

export function areOperatorsUnlocked(clearedStageIds: number[], previewOperators?: boolean): boolean {
  if (previewOperators) return true;
  if (clearedStageIds.includes(10)) return true;
  return clearedStageIds.some((id) => id >= 11);
}

export function createOperatorCallout(
  id: number,
  speaker: 'human' | 'okinawa_ai',
  text: string,
  tag: OperatorCallout['tag'] = 'nav',
  durationSec = 4.6
): OperatorCallout {
  return {
    id,
    speaker,
    speakerLabel: speaker === 'human' ? '人間オペレーター' : '沖縄統治AI（TBD）',
    tag,
    text,
    life: durationSec,
    maxLife: durationSec,
  };
}

export function createSecretAiLog(stageId: number, event: string, detail: string): OperatorLogEntry {
  return {
    at: new Date().toISOString(),
    stageId,
    event,
    detail,
  };
}
