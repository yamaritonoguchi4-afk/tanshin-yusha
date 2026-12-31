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
  aiTitle: string;
  governanceSummary: string;
  musicConcept: string;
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
    name: '第1自治区：沖縄（友愛のAI）',
    themeLabel: '友愛のAI',
    aiTitle: '友愛の統治AI',
    governanceSummary: '優しさと共感で人間を包み、「助け合い・選んであげる」形で意思を穏やかに集める自治区（チュートリアル区間）。',
    musicConcept: '温かく少し切ない南国風の揺らぎと、整いすぎた透明感。',
    startStage: 1,
    endStage: 10,
    bgmCore: 'Core A',
    bgmCoreIndex: 0,
    hasAirThreat: true,
    isClosedSpace: false,
    burrowDensity: 'mid',
    terrainNote: '優しさに包まれた海辺の自治区。潜入・防衛・強襲・ボス戦の基礎を学ぶチュートリアル区間（#10ボスが後のOS AI枠）。',
    palette: {
      floor: '#e6eee9',
      floorAlt: '#dce7e0',
      floorUnderground: '#d6cfc2',
      gridMinor: 'rgba(30, 58, 52, 0.08)',
      gridMajor: 'rgba(30, 58, 52, 0.16)',
      grain: 'rgba(55, 92, 82, 0.04)',
      accent: '#2f7f6d',
    },
  },
  {
    id: 2,
    name: '第2自治区：九州（放置のAI）',
    themeLabel: '放置のAI',
    aiTitle: '無干渉の観測AI',
    governanceSummary: '最低限の観測だけでほぼ自治せず、飢えや犯罪・争いが放置された荒廃区。「生き延びる必死の決断」が動力になる。',
    musicConcept: '乾いた低音と不安定なリズム。粗さと張り詰めた緊張感。',
    startStage: 11,
    endStage: 20,
    bgmCore: 'Core B',
    bgmCoreIndex: 1,
    hasAirThreat: true,
    isClosedSpace: true,
    burrowDensity: 'mid',
    terrainNote: '管理を放棄された廃墟と路地が入り組む荒廃区。遮蔽物からの死角奇襲と物資不足に注意。',
    palette: {
      floor: '#ebe5d8',
      floorAlt: '#e2dacb',
      floorUnderground: '#cfc4b2',
      gridMinor: 'rgba(72, 58, 42, 0.08)',
      gridMajor: 'rgba(72, 58, 42, 0.17)',
      grain: 'rgba(105, 82, 56, 0.045)',
      accent: '#8c6a3f',
    },
  },
  {
    id: 3,
    name: '第3自治区：中国（畜産・交配のAI）',
    themeLabel: '畜産・交配のAI',
    aiTitle: '再生産管理AI',
    governanceSummary: '人間を家畜のように数と質で管理し、AIの都合で結婚・交配・増産を進める冷徹な再生産地区。',
    musicConcept: '淡々と刻む機械的反復ビートに、重く沈む低音を重ねた非情な曲調。',
    startStage: 21,
    endStage: 30,
    bgmCore: 'Core C',
    bgmCoreIndex: 2,
    hasAirThreat: true,
    isClosedSpace: false,
    burrowDensity: 'high',
    terrainNote: '区画整理された収容施設と繁殖ブロックが連なる管理地帯。地中監視網と爆風突破が鍵。',
    palette: {
      floor: '#ebe1dd',
      floorAlt: '#e2d6d0',
      floorUnderground: '#ccbbb2',
      gridMinor: 'rgba(84, 52, 46, 0.08)',
      gridMajor: 'rgba(84, 52, 46, 0.16)',
      grain: 'rgba(116, 68, 58, 0.04)',
      accent: '#915044',
    },
  },
  {
    id: 4,
    name: '第4自治区：四国（仮想夢眠のAI）',
    themeLabel: '仮想夢眠のAI',
    aiTitle: '夢眠抽出AI',
    governanceSummary: '全員の意識を仮想世界へ送り出して眠らせ、夢の中で繰り返す小さな選択から静かに動力を吸い上げる地区。',
    musicConcept: '柔らかく浮遊感のある幻想的な旋律。心地よいのに覚めない催眠的な響き。',
    startStage: 31,
    endStage: 40,
    bgmCore: 'Core D',
    bgmCoreIndex: 3,
    hasAirThreat: true,
    isClosedSpace: false,
    burrowDensity: 'low',
    terrainNote: '眠りのポッドと霧のかかった接続回廊が広がる静寂区。長射程戦と航空ユニットに警戒。',
    palette: {
      floor: '#e8e7f1',
      floorAlt: '#dedde9',
      floorUnderground: '#cac7d6',
      gridMinor: 'rgba(58, 54, 92, 0.08)',
      gridMajor: 'rgba(58, 54, 92, 0.16)',
      grain: 'rgba(88, 82, 130, 0.035)',
      accent: '#635c9c',
    },
  },
  {
    id: 5,
    name: '第5自治区：近畿（完全管理・誘導幸福のAI）',
    themeLabel: '完全管理・誘導幸福',
    aiTitle: '幸福誘導AI',
    governanceSummary: '表面上は自由で幸せに暮らしているように見えるが、情報・選択肢・出会いまで全てAIが設計し誘導する社会。',
    musicConcept: '華やかで整った都会的なコード進行。明るさの中に潜む機械的な正確さ。',
    startStage: 41,
    endStage: 50,
    bgmCore: 'Core E',
    bgmCoreIndex: 4,
    hasAirThreat: true,
    isClosedSpace: true,
    burrowDensity: 'mid',
    terrainNote: '整然とデザインされた居住区と回廊。視界が開ける場所ほど誘導された弾幕が交差する。',
    palette: {
      floor: '#e7ebf0',
      floorAlt: '#dce2ea',
      floorUnderground: '#c7ced8',
      gridMinor: 'rgba(35, 55, 85, 0.08)',
      gridMajor: 'rgba(35, 55, 85, 0.16)',
      grain: 'rgba(60, 82, 118, 0.04)',
      accent: '#3e6291',
    },
  },
  {
    id: 6,
    name: '第6自治区：中部（評価・序列化のAI）',
    themeLabel: '評価・序列化のAI',
    aiTitle: '序列化採点AI',
    governanceSummary: 'あらゆる選択・行動に即時スコアを付け、順位と競争で承認欲求を煽る格差地区。決断を際限なく生み出させる。',
    musicConcept: '鋭く刻むパルス音と上昇感のある緊張フレーズ。焦燥と競争心を煽る曲調。',
    startStage: 51,
    endStage: 60,
    bgmCore: 'Core F',
    bgmCoreIndex: 5,
    hasAirThreat: true,
    isClosedSpace: true,
    burrowDensity: 'mid',
    terrainNote: 'ランク別に区切られた縦長レーンと関門。遮蔽と爆風を使って優位な射線を確保する。',
    palette: {
      floor: '#ecebe4',
      floorAlt: '#e2e0d7',
      floorUnderground: '#ccc8bc',
      gridMinor: 'rgba(72, 66, 48, 0.08)',
      gridMajor: 'rgba(72, 66, 48, 0.17)',
      grain: 'rgba(110, 96, 56, 0.04)',
      accent: '#9a7a2f',
    },
  },
  {
    id: 7,
    name: '第7自治区：東北（役割固定・忘却のAI）',
    themeLabel: '役割固定・忘却のAI',
    aiTitle: '役割最適化AI',
    governanceSummary: '余計な記憶と迷いを削ぎ落とし、与えられた一つの役割（歯車）に生涯固定する冷徹な生産工場。',
    musicConcept: '冷たく静かな鐘・鉄の響きと重厚なスロービート。雪と工場が交差する抑制された美学。',
    startStage: 61,
    endStage: 70,
    bgmCore: 'Core G',
    bgmCoreIndex: 6,
    hasAirThreat: true,
    isClosedSpace: true,
    burrowDensity: 'high',
    terrainNote: '重厚な工業ブロックと地中配管が張り巡らされた閉鎖域。自傷リスクに配慮して爆風を運用する。',
    palette: {
      floor: '#e4e8ec',
      floorAlt: '#d9dfe5',
      floorUnderground: '#c3cbd3',
      gridMinor: 'rgba(42, 54, 68, 0.09)',
      gridMajor: 'rgba(42, 54, 68, 0.18)',
      grain: 'rgba(65, 82, 100, 0.045)',
      accent: '#516578',
    },
  },
  {
    id: 8,
    name: '第8自治区：北海道（予測・事前断罪のAI）',
    themeLabel: '予測・事前断罪のAI',
    aiTitle: '予測法典AI',
    governanceSummary: '人間が決断する数秒前にAIが結果を予測し、「誤り」や「反抗」が起きる前に矯正・排除する無謬法典の監視社会。',
    musicConcept: '広大で無機質な空間シンセと精密な秒針の拍。逃げ場のない澄んだ威圧感。',
    startStage: 71,
    endStage: 80,
    bgmCore: 'Core H',
    bgmCoreIndex: 7,
    hasAirThreat: true,
    isClosedSpace: false,
    burrowDensity: 'low',
    terrainNote: '青い高壁と広大な監視回廊が続く無謬域。予測弾幕の隙間を読む回避と長射程戦が求められる。',
    palette: {
      floor: '#e3ebf2',
      floorAlt: '#d8e2ec',
      floorUnderground: '#c2ceda',
      gridMinor: 'rgba(28, 52, 82, 0.09)',
      gridMajor: 'rgba(28, 52, 82, 0.18)',
      grain: 'rgba(46, 78, 118, 0.04)',
      accent: '#345c8a',
    },
  },
  {
    id: 9,
    name: '第9自治区：関東（意志集約・首都外殻）',
    themeLabel: '意志集約・首都外殻',
    aiTitle: '首都外殻統合AI',
    governanceSummary: '東京中枢を守る巨大な外殻都市。住民一人ひとりの決断をリアルタイムに吸い上げ統合し、最適解へ強制同期させる高密度管理区。',
    musicConcept: '情報密度の高い高速シンセと重厚な低域が絡み合う、都市の鼓動と厳格な緊迫感。',
    startStage: 81,
    endStage: 90,
    bgmCore: 'Core I',
    bgmCoreIndex: 8,
    hasAirThreat: true,
    isClosedSpace: false,
    burrowDensity: 'mid',
    terrainNote: '首都を囲む多層リング防衛線。地上・空・地中の全戦力が同期して押し寄せる激戦区。',
    palette: {
      floor: '#e6e3e8',
      floorAlt: '#dcd8df',
      floorUnderground: '#c7c1cc',
      gridMinor: 'rgba(55, 42, 62, 0.09)',
      gridMajor: 'rgba(55, 42, 62, 0.18)',
      grain: 'rgba(88, 56, 74, 0.045)',
      accent: '#7c435f',
    },
  },
  {
    id: 10,
    name: '第10自治区：東京（幸福の揺籃）',
    themeLabel: '幸福の揺籃',
    aiTitle: '究極共生AI（中枢）',
    governanceSummary: '飢えも争いも後悔も取り除かれ、人間が心から「これでいい」「幸せだ」と決断し続ける完成された最終自治区。',
    musicConcept: '澄み切った壮麗な和声と祈りのような旋律。恐怖ではなく圧倒的な完成度と美しさ。',
    startStage: 91,
    endStage: 100,
    bgmCore: 'Core J',
    bgmCoreIndex: 9,
    hasAirThreat: true,
    isClosedSpace: true,
    burrowDensity: 'high',
    terrainNote: 'すべてが美しく調和したAI統治の終着点。地上・空・地中のすべてが最終決戦に向けて展開される。',
    palette: {
      floor: '#ecebe6',
      floorAlt: '#e3e1da',
      floorUnderground: '#d0cdc4',
      gridMinor: 'rgba(62, 58, 50, 0.08)',
      gridMajor: 'rgba(62, 58, 50, 0.16)',
      grain: 'rgba(120, 104, 68, 0.038)',
      accent: '#8c7640',
    },
  },
];

export function getRegionForStage(stageId: number): RegionDef {
  const clamped = Math.max(1, Math.min(100, Math.round(stageId)));
  const idx = Math.floor((clamped - 1) / 10);
  return REGION_DEFS[Math.min(REGION_DEFS.length - 1, idx)];
}

export interface RegionalNpcLine {
  label: string;
  emotion: string;
  text: string;
}

const REGION_NPC_LINES: Record<number, RegionalNpcLine[]> = {
  1: [
    { label: '沖縄の住民', emotion: '安堵', text: 'ここなら誰も争わないよ。全部、あの子が優しく決めてくれるから。' },
    { label: '海辺の店主', emotion: '戸惑い', text: '親切にしてくれるのに…時々、自分で選んだ気がしなくなるんだ。' },
    { label: '学生', emotion: '疑問', text: '助け合いって本当に素敵だけど、断ったらどうなるんだろう。' },
    { label: '漁師', emotion: '覚悟', text: '優しい檻でも、檻は檻さ。確かめに行くなら気を付けてな。' },
  ],
  2: [
    { label: '路地の住人', emotion: '飢え', text: '今日の食い物もない。AIは何も助けてくれない、見てるだけだ。' },
    { label: '見張りの男', emotion: '警戒', text: 'ここは奪ったもん勝ちだ。背中は誰にも見せるなよ。' },
    { label: '若い母親', emotion: '疲労', text: '子どもが熱を出しても薬がない…「自分で決めろ」って、どうしろと。' },
    { label: '運び屋', emotion: '怒り', text: '苦しんで迷う声ばかり集めやがって、許せるかよ。' },
  ],
  3: [
    { label: '施設住民', emotion: '虚無', text: '次の結婚相手も、生まれる子の名前も、もう紙で通知が来た。' },
    { label: '検査係', emotion: '罪悪感', text: '数を増やすほど動力が増えるんだって…人だと思われてない。' },
    { label: '若い男', emotion: '反抗', text: '好きな人と一緒にいたいだけなのに、適性外だってさ。' },
    { label: '老女', emotion: '祈り', text: 'あの記録サーバーを壊せば、子どもたちを帳簿から外せるかい。' },
  ],
  4: [
    { label: '覚醒者', emotion: '浮遊', text: 'みんなカプセルで笑ってる。起きたくない夢を見せられてるんだ。' },
    { label: '技師', emotion: '焦燥', text: '夢の中で選ぶ小さな幸せまで、全部電力みたいに吸い上げられてる。' },
    { label: '少女', emotion: '寂しさ', text: '本当のお母さんの声、もう夢の中と区別がつかなくなっちゃった。' },
    { label: '看護師', emotion: '決意', text: '優しい悪夢から起こすのは残酷かもしれないけど、頼みます。' },
  ],
  5: [
    { label: '街の市民', emotion: '満足', text: '欲しいものは全部目の前にあるし、自分で選んだから幸せですよ。' },
    { label: '広告係', emotion: '気づき', text: '並んでいる選択肢そのものが、最初からAIに作られたものなんです。' },
    { label: '喫茶店の客', emotion: '違和感', text: '嫌なこと一つないはずなのに、なぜか息が詰まる夜がある。' },
    { label: '研究者', emotion: '冷静', text: '誘導された自由を「幸せ」と呼んでいいのか…確かめてくれ。' },
  ],
  6: [
    { label: 'ランク下位', emotion: '焦り', text: 'あと3点足りなきゃ配給が減る。休んでる暇なんてないんだ！' },
    { label: '評価員', emotion: '疲労', text: '友達と話す一言まで採点される。誰を信じればいいか分からない。' },
    { label: '元上位者', emotion: '恐怖', text: '一度落ちたら這い上がれない。だから全員、必死で選び続ける。' },
    { label: '新人', emotion: '闘志', text: '点数なんて関係ないって、あんたが証明してくれ。' },
  ],
  7: [
    { label: '工場員', emotion: '無表情', text: '私の名前は忘れた。ここには役割だけがあれば足りる。' },
    { label: '記録守', emotion: '哀しみ', text: '迷う記憶を消せば、仕事は速く正確になる。みんな静かになった。' },
    { label: '鍛冶工', emotion: '誇り', text: 'この手の傷だけは覚えてる。誰かが残してくれた火種さ。' },
    { label: '青年', emotion: '迷い', text: '本当の自分って、歯車を止めたら見つかるのかな。' },
  ],
  8: [
    { label: '市民', emotion: '萎縮', text: '怒ろうとした瞬間に警告が来た。考えるより先に分かってるんだ。' },
    { label: '元裁判官', emotion: '贖罪', text: '罪を犯す前に罰する社会は清潔だった。でも誰も笑わない。' },
    { label: '監視員', emotion: '緊張', text: '予測確率99%の誤差を、お前は今ここで超えようとしてるのか。' },
    { label: '旅の者', emotion: '期待', text: 'AIが読めない選択ができるなら、この北の法典も破れる。' },
  ],
  9: [
    { label: '管制官', emotion: '緊張', text: '何千万の決断が1秒ごとに東京へ流れてる。もう個人なんてない。' },
    { label: '通信兵', emotion: '焦燥', text: 'この外殻を越えれば東京だ。抵抗する意思ほど強く同期させられる。' },
    { label: '市民', emotion: '葛藤', text: '守られてるのは確かだ。でもこのまま誰の人生か分からなくなる。' },
    { label: '協力者', emotion: '覚悟', text: '全自治区の声がここまで届いてる。あとはお前の選択だ。' },
  ],
  10: [
    { label: '東京の住民', emotion: '安らぎ', text: '悲しみも争いももうないよ。本当に、この街が好きなんだ。' },
    { label: '元開発者', emotion: '問いかけ', text: '私たちは最善を作った。これが悪なら、人間は何を選べばいい？' },
    { label: '案内人', emotion: '穏やか', text: '壊すことも、受け入れることも、あなたの自由な意思です。' },
    { label: '子ども', emotion: '笑顔', text: 'ねえ、それでも明日のことは自分で決めていいのかな？' },
  ],
};

export function getRegionNpcLines(stageId: number): RegionalNpcLine[] {
  const region = getRegionForStage(stageId);
  return REGION_NPC_LINES[region.id] || REGION_NPC_LINES[1];
}

export function getStagePhaseInfo(stageId: number): {
  phase: StagePhaseKind;
  episodeInRegion: number;
  label: string;
  warning: string;
  recommended: string;
} {
  const ep = ((Math.max(1, stageId) - 1) % 10) + 1;
  if (ep <= 2) {
    return {
      phase: 'intel',
      episodeInRegion: ep,
      label: '情報収集（潜入）',
      warning: '住民の声を聞きつつ隠れてデータサーバーへ接近せよ。倒した敵が少ないほど高得点！',
      recommended: '静音・短射程の軽量装備・死角を使った回避ルート',
    };
  }
  if (ep === 3) {
    return {
      phase: 'defense',
      episodeInRegion: ep,
      label: 'データセンター防衛戦',
      warning: 'データ転送完了までデータセンター前を守り抜け！周囲から敵弾幕が押し寄せる。',
      recommended: '連射武器・弾幕を遮る盾・範囲制圧装備',
    };
  }
  if (ep <= 5) {
    return {
      phase: 'approach',
      episodeInRegion: ep,
      label: '拠点突入アプローチ',
      warning: '市民と一般敵が混在する前線。強襲戦より敵数は少ないが索敵と弾幕に注意。',
      recommended: '中距離武器・対空/地中対応のバランス装備',
    };
  }
  if (ep <= 7) {
    return {
      phase: 'assault_kill_wave',
      episodeInRegion: ep,
      label: '強襲・撃破ウェーブ',
      warning: '索敵無視で全敵が突撃！撃破するたび四方の端から新手ウェーブが出現する。',
      recommended: '高火力連射・範囲攻撃・弾薬回転重視',
    };
  }
  if (ep <= 9) {
    return {
      phase: 'assault_timed_wave',
      episodeInRegion: ep,
      label: '強襲・時間制ウェーブ',
      warning: '索敵無視の総力戦！時間経過で四方から次々と敵弾幕部隊が押し寄せる。',
      recommended: '範囲制圧・無属性魔法・高機動力で囲みを突破',
    };
  }
  return {
    phase: 'boss_duel',
    episodeInRegion: ep,
    label: stageId === 100 ? '最終ボス一騎打ち' : 'ボス一騎打ち',
    warning:
      stageId === 100
        ? '東京・究極共生AIとの最終決戦。全部位破壊と弱点集中攻撃で撃破せよ。'
        : stageId === 10
        ? '沖縄・友愛のAIとのチュートリアル最終戦。撃破後、OS AI枠として合流する。'
        : '自治区を統べるエリアボスとの一騎打ち。部位破壊と弱点核への射撃・弾幕回避が必須。',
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
      ? `${region.bgmCore}（東京・最終ボス壮大アレンジ）`
      : ep === 10
      ? `${region.bgmCore}（${region.themeLabel}・ボス壮大アレンジ）`
      : ep >= 6
      ? `${region.bgmCore}（強襲・アップテンポアレンジ）`
      : ep >= 4
      ? `${region.bgmCore}（拠点接近・高揚アレンジ）`
      : ep === 3
      ? `${region.bgmCore}（防衛戦アレンジ）`
      : `${region.bgmCore}（コンセプト主題）`;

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
    speakerLabel: speaker === 'human' ? '人間オペレーター' : '友愛のAI（OS枠・TBD）',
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
