import { BODY_CLASS_BASE, BODY_CLASS_LABELS, getAllEffectiveWeapons, WEAPON_ARCHETYPE_LIST } from './catalog';
import { getThiefDashProfile, THIEF_DASH_CONFIG, WITCH_FLIGHT_CONFIG } from './classRules';
import { getEffectiveRoleStats } from './mapGen';
import { getRegionForStage, getStagePhaseInfo } from './regions';
import type { BodyClass, EnemyRole } from './types';

export interface StageGuideEntry {
  stageId: number;
  regionName: string;
  phaseLabel: string;
  recommendedClass: BodyClass;
  recommendedClassLabel: string;
  recommendedWeapons: string[];
  enemyTypes: string[];
  /** In-world operator intel / protagonist field memo ONLY (zero meta/system phrasing). */
  fieldMemo: string;
  /** In-world operator tip ONLY. */
  operatorReport: string;
}

export interface EnemyManualEntry {
  role: EnemyRole;
  label: string;
  threatNote: string;
  firstAppearsStage: number;
  hp: number;
  damage: number;
  speed: number;
  coneRange: number;
  attackInterval: number;
  tactics: string;
}

const ENEMY_MANUAL_META: Array<{
  role: EnemyRole;
  label: string;
  firstAppearsStage: number;
  threatNote: string;
  tactics: string;
}> = [
  {
    role: 'normal',
    label: '一般兵（地上）',
    firstAppearsStage: 1,
    threatNote: '基本の地上歩兵。見つけると一直線に接近する。',
    tactics: '視界の外から回り込むか、近接で素早く処理する。',
  },
  {
    role: 'gun',
    label: '射撃兵（地上／空中）',
    firstAppearsStage: 1,
    threatNote: '距離を保ちながら弾を撃つ。空中型は青い層から狙ってくる。',
    tactics: '黒壁を遮蔽物にするか、空中型は青属性弾・無属性魔法で迎撃する。',
  },
  {
    role: 'sword',
    label: '剣兵（近接突撃）',
    firstAppearsStage: 2,
    threatNote: '動きが速く一気に間合いを詰める近接兵。',
    tactics: '槍や大剣のリーチ、盾のノックバック、または飛行中の無敵でいなす。',
  },
  {
    role: 'shield',
    label: '盾兵（重装地上）',
    firstAppearsStage: 4,
    threatNote: '耐久が高く押し返しにくい重装ユニット。',
    tactics: '爆風や重撃武器で体勢を崩すか、回り込んで無属性魔法を当てる。',
  },
  {
    role: 'mid_boss',
    label: '中ボス（大型機械）',
    firstAppearsStage: 5,
    threatNote: '広範囲の弾幕と高い耐久力を持つ指揮ユニット。',
    tactics: '各部の砲台や弱点を優先して削ると弾幕の密度が落ちる。',
  },
  {
    role: 'boss',
    label: '地区ボス（中枢指揮機）',
    firstAppearsStage: 10,
    threatNote: '各地区の要所に潜む最優先討伐対象。扇状・全周囲の複合弾幕を放つ。',
    tactics: '遮蔽物を活用し、リロードやMPの切れ目に被弾しないよう距離を管理する。',
  },
];

/**
 * Evenly distributes class spotlights across each 10-stage region.
 * Stage 3 (defense) always spotlights Tank per design rule.
 */
function pickRecommendedClass(ep: number, regionIdx: number): BodyClass {
  switch (ep) {
    case 1:
      return 'thief';
    case 2:
      return 'knight';
    case 3:
      return 'tank';
    case 4:
      return 'witch';
    case 5:
      return 'knight';
    case 6:
      return 'tank';
    case 7:
      return 'thief';
    case 8:
      return 'witch';
    case 9:
      return 'knight';
    default: {
      const cycle: BodyClass[] = ['knight', 'witch', 'tank', 'thief'];
      return cycle[regionIdx % cycle.length];
    }
  }
}

function getRecommendedWeaponsFor(bodyClass: BodyClass, ep: number): string[] {
  if (ep === 3) return ['盾', 'ハンマー', '大剣'];
  if (bodyClass === 'witch') {
    return ep === 8 || ep === 10
      ? ['魔法（ホウキ）', '魔法（ツバサ）', 'ドローン']
      : ['魔法（ツバサ）', '魔法（ホウキ）', '手榴弾'];
  }
  if (bodyClass === 'tank') {
    return ['盾', '大剣', '槍'];
  }
  if (bodyClass === 'thief') {
    return ep === 1
      ? ['ナイフ', '鋼線（橙）', 'スナイパーライフル']
      : ['ナイフ', '手裏剣', 'スナイパーライフル'];
  }
  return ['剣', '槍', 'アサルトライフル'];
}

function getEnemyLabelsForStage(ep: number, hasAirThreat: boolean): string[] {
  if (ep === 3) return ['一般兵', '剣兵', '盾兵（地上のみ・飛来なし）'];
  if (ep <= 2) {
    return hasAirThreat
      ? ['一般兵', '射撃兵（地上・空中）', '剣兵']
      : ['一般兵', '射撃兵（地上）', '剣兵'];
  }
  if (ep <= 5) {
    return hasAirThreat
      ? ['一般兵', '射撃兵（地上・空中）', '剣兵', '盾兵', '中ボス']
      : ['一般兵', '射撃兵（地上）', '剣兵', '盾兵', '中ボス'];
  }
  if (ep <= 9) {
    return hasAirThreat
      ? ['一般兵', '射撃兵（地上・空中）', '剣兵', '盾兵']
      : ['一般兵', '射撃兵（地上）', '剣兵', '盾兵'];
  }
  return hasAirThreat
    ? ['一般兵', '射撃兵（地上・空中）', '盾兵', '中ボス', '地区ボス']
    : ['一般兵', '射撃兵（地上）', '盾兵', '中ボス', '地区ボス'];
}

/**
 * Generates purely in-world Stage Guide entries up to maxUnlockedStageId.
 * ZERO meta/system/settings phrasing allowed here (strict immersion rule).
 */
export function buildStageGuideEntries(maxUnlockedStageId: number): StageGuideEntry[] {
  const cap = Math.max(1, Math.min(100, Math.floor(maxUnlockedStageId)));
  const entries: StageGuideEntry[] = [];

  for (let stageId = 1; stageId <= cap; stageId++) {
    const region = getRegionForStage(stageId);
    const phaseInfo = getStagePhaseInfo(stageId);
    const ep = ((stageId - 1) % 10) + 1;
    const regionIdx = Math.floor((stageId - 1) / 10);
    const recommendedClass = pickRecommendedClass(ep, regionIdx);
    const recommendedWeapons = getRecommendedWeaponsFor(recommendedClass, ep);
    const enemyTypes = getEnemyLabelsForStage(ep, region.hasAirThreat);

    let fieldMemo = '';
    let operatorReport = '';
    if (ep === 1) {
      fieldMemo = `${region.name}の外周に入った。住民たちの言葉を拾い集めながら、奥のデータ端子まで気配を消して抜けたい。`;
      operatorReport = '通信確認。敵の索敵網は薄い。急がず街の声を聞き、必要なら影に身を潜めて進め。';
    } else if (ep === 2) {
      fieldMemo = `地区の生活圏に近づいてきた。住民同士の言葉に隠された事情を聞き逃さないよう、余計な発砲は控えよう。`;
      operatorReport = '住民への誤射は避けろ。巡回兵の視線を読み、静かにデータ端子へ接触しろ。';
    } else if (ep === 3) {
      fieldMemo = `防衛サーバー周辺の迎撃任務だ。敵は四方から地上を押し寄せてくる。正面に立って引き受け、端末を守り切るしかない。`;
      operatorReport = '端末から離れすぎると封鎖が進む。盾を構えて敵の注意を引き付け、味方端末への接触を阻め。';
    } else if (ep === 4) {
      fieldMemo = `遮蔽物が入り組んだ接近路だ。空を飛ぶか、壁の裏をすり抜けるか、動きやすい経路を見極めよう。`;
      operatorReport = '黒い低壁なら飛翔で越えられる。青い高壁は抜けないから回り込め。';
    } else if (ep === 5) {
      fieldMemo = `拠点の外門前だ。大型の指揮ユニットが目を光らせている。長引く前に足場を崩して突破口を開こう。`;
      operatorReport = '前方の中型機の反応が強い。弾幕が厚くなる前に、周囲の護衛を片づけておけ。';
    } else if (ep <= 7) {
      fieldMemo = `強襲作戦の火蓋が切られた。休む間もなく増援が押し寄せる。弾と体力の残量を見ながら押し返せ。`;
      operatorReport = '敵の波状攻撃を確認。遮蔽と近接・範囲武装を切り替え、包囲される前に数を減らせ。';
    } else if (ep <= 9) {
      fieldMemo = `敵の主力がこちらに集中し始めた。地上だけではない、空や足元からも気配が迫っている。`;
      operatorReport = '多方向からの同時接近だ。飛翔や機動を活用し、一箇所に留まらず戦線を維持しろ。';
    } else {
      fieldMemo = `${region.name}の最深部だ。この地区を束ねる中枢指揮機が待っている。持てる武装すべてを使って終わらせる。`;
      operatorReport = 'ボス個体を捕捉。攻撃前の隙と弾幕の波をよく見ろ。……必ず戻ってこい。';
    }

    entries.push({
      stageId,
      regionName: region.name,
      phaseLabel: phaseInfo.label,
      recommendedClass,
      recommendedClassLabel: BODY_CLASS_LABELS[recommendedClass],
      recommendedWeapons,
      enemyTypes,
      fieldMemo,
      operatorReport,
    });
  }

  return entries;
}

/**
 * Returns live enemy manual entries limited to enemies encountered up to maxUnlockedStageId.
 */
export function buildEnemyManualEntries(maxUnlockedStageId: number): EnemyManualEntry[] {
  const cap = Math.max(1, Math.min(100, Math.floor(maxUnlockedStageId)));
  return ENEMY_MANUAL_META.filter((m) => m.firstAppearsStage <= cap).map((m) => {
    const s = getEffectiveRoleStats(m.role);
    return {
      role: m.role,
      label: m.label,
      threatNote: m.threatNote,
      firstAppearsStage: m.firstAppearsStage,
      hp: s.baseHp,
      damage: s.baseDamage,
      speed: s.speed,
      coneRange: s.coneRange,
      attackInterval: s.attackInterval,
      tactics: m.tactics,
    };
  });
}

export interface ClassManualEntry {
  bodyClass: BodyClass;
  label: string;
  weightLimit: number;
  baseHp: number;
  hpMult: number;
  speedPct: number;
  resourceNote: string;
  summary: string;
}

export function buildClassManualEntries(): ClassManualEntry[] {
  return (['knight', 'witch', 'tank', 'thief'] as BodyClass[]).map((c) => {
    const b = BODY_CLASS_BASE[c];
    const resourceNote =
      c === 'witch'
        ? `MP ${WITCH_FLIGHT_CONFIG.maxMp}（${WITCH_FLIGHT_CONFIG.regenSec}秒全回復・魔法溜め飛行 最大${WITCH_FLIGHT_CONFIG.maxFlightSec}秒［前後0.5秒ずつ地上判定・最大2倍速］／使い切り時は全快までMP消費不可）`
        : c === 'thief'
        ? `ST ${THIEF_DASH_CONFIG.maxStamina}（${THIEF_DASH_CONFIG.regenSec}秒全回復・溜めダッシュ標準${THIEF_DASH_CONFIG.defaultNonExclusiveDashSec}秒［スナイパーは溜め時間準拠］／速度+30%）`
        : c === 'tank'
        ? 'HP2倍・盾チャージで敵ヘイト最優先＆前方被ダメ65%軽減（最長10秒・3秒以上で再発動1秒待機）'
        : '標準バランス型（幅広い武器種・安定機動）';
    return {
      bodyClass: c,
      label: b.label,
      weightLimit: b.weightLimit,
      baseHp: b.baseMaxHp * b.hpMult,
      hpMult: b.hpMult,
      speedPct: Math.round(b.baseSpeedMult * 100),
      resourceNote,
      summary: b.summary,
    };
  });
}

export interface WeaponManualEntry {
  archetype: string;
  label: string;
  categoryLabel: string;
  allowedClassesLabel: string;
  weightRange: string;
  damageRange: string;
  rangeText: string;
  chargeText: string;
  thiefDashNote: string;
  description: string;
}

export function buildWeaponManualEntries(): WeaponManualEntry[] {
  const all = getAllEffectiveWeapons();
  return WEAPON_ARCHETYPE_LIST.map((arch) => {
    const matching = all.filter((w) => w.archetype === arch.id);
    const sample = matching[0];
    const weights = matching.map((w) => w.weight);
    const minW = Math.min(...weights);
    const maxW = Math.max(...weights);
    const dmgs = matching.map((w) => w.damage);
    const minD = Math.min(...dmgs);
    const maxD = Math.max(...dmgs);
    const allowedLabel = sample
      ? sample.allowedClasses.map((c) => BODY_CLASS_LABELS[c]).join(' / ')
      : '';
    const dashProf = sample ? getThiefDashProfile(sample) : null;
    const isThiefUsable = sample ? sample.allowedClasses.includes('thief') : false;
    return {
      archetype: arch.id,
      label: arch.label,
      categoryLabel: sample?.categoryLabel || '',
      allowedClassesLabel: allowedLabel,
      weightRange: minW === maxW ? `${minW}` : `${minW}〜${maxW}`,
      damageRange: minD === maxD ? `${minD}` : `${minD}〜${maxD}`,
      rangeText: sample ? `${sample.range}マス` : '-',
      chargeText: sample?.chargeDescription || '溜めなし',
      thiefDashNote:
        isThiefUsable && dashProf
          ? `${dashProf.maxDurationSec.toFixed(1)}秒 / ${dashProf.exhaustLabel}`
          : '-',
      description: sample?.description.split('[')[0].trim() || '',
    };
  });
}
