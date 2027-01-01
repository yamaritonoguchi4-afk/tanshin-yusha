export type BgmSlotKind = 'intel' | 'defense' | 'approach' | 'assault' | 'boss';

export type BgmScaleKind = 'major' | 'minor' | 'ryukyu' | 'pent_maj' | 'pent_min' | 'dorian';

export type BgmStyleKind =
  | 'island'
  | 'frontier'
  | 'industrial'
  | 'dream'
  | 'citypop'
  | 'synthwave'
  | 'bell'
  | 'techno'
  | 'cyber'
  | 'hymn';

export type BgmBassStyle = 'sustained' | 'march' | 'bouncy' | 'driving' | 'syncopated' | 'octave' | 'ostinato';
export type BgmDrumStyle = 'minimal' | 'sway' | 'march' | 'shuffle' | 'four_floor' | 'breakbeat' | 'timpani' | 'clockwork' | 'soft_pulse';
export type BgmArpStyle = 'none' | 'gentle' | 'sparkle' | 'pulse' | 'sweep' | 'chime' | 'cascade';

export interface BgmTrackDef {
  id: string; // 'bgm_1_1' .. 'bgm_10_5'
  districtId: number; // 1..10
  districtIndex: number; // 0..9
  districtName: string;
  slot: 1 | 2 | 3 | 4 | 5;
  slotKind: BgmSlotKind;
  roleLabel: string;
  title: string;
  mood: string;
  keyLabel: string;
  bpm: number;
  rootMidi: number;
  scale: BgmScaleKind;
  isMajor: boolean;
  style: BgmStyleKind;
  chords: [number, number, number, number]; // 4-bar chord degree progression (0-based in diatonic major/minor)
  // 4 distinct bars × 8 eighth-note steps (values = diatonic scale degree relative to rootMidi)
  // H (-2) = smooth legato hold/tie extending previous note seamlessly; R (-1) = breath rest
  melody: [number[], number[], number[], number[]];
  leadWave: OscillatorType;
  leadOctave: number; // 1 or 2 above rootMidi
  leadDetune: number; // warm chorus cents (0..7)
  padWave: OscillatorType;
  padGain: number;
  bassStyle: BgmBassStyle;
  drumStyle: BgmDrumStyle;
  arpStyle: BgmArpStyle;
  reverbSend: number; // 0.14..0.46
  filterHz: number; // warm master filter target above ground
  hasChoir?: boolean;
}

const H = -2; // Smooth legato hold/tie of previous note (zero choppy gap!)
const R = -1; // Breath rest

export const BGM_50_TRACKS: BgmTrackDef[] = [
  // =========================================================================
  // 第1自治区：沖縄 — 友愛のAI（琉球音階・温かい海辺と整いすぎた透明感）
  // =========================================================================
  {
    id: 'bgm_1_1',
    districtId: 1, districtIndex: 0, districtName: '第1自治区：沖縄（友愛のAI）',
    slot: 1, slotKind: 'intel', roleLabel: '1〜2話：潜入・コンセプト',
    title: '珊瑚と友愛の風', mood: '温かく透明感のある琉球風の揺らぎ', keyLabel: 'C Major（琉球）',
    bpm: 96, rootMidi: 48, scale: 'ryukyu', isMajor: true, style: 'island',
    chords: [0, 3, 4, 0],
    melody: [
      [0, H, 2, H, 3, H, 4, H],
      [6, H, 4, H, 3, H, 2, H],
      [3, H, 4, H, 6, H, 7, H],
      [4, H, 3, H, 2, H, 0, H],
    ],
    leadWave: 'triangle', leadOctave: 2, leadDetune: 3, padWave: 'sine', padGain: 0.10,
    bassStyle: 'sustained', drumStyle: 'sway', arpStyle: 'gentle', reverbSend: 0.30, filterHz: 3400,
  },
  {
    id: 'bgm_1_2',
    districtId: 1, districtIndex: 0, districtName: '第1自治区：沖縄（友愛のAI）',
    slot: 2, slotKind: 'defense', roleLabel: '3話：防衛戦',
    title: '優しき防波堤', mood: '穏やかさを保ちつつ踏みとどまる防衛の鼓動', keyLabel: 'A Minor',
    bpm: 112, rootMidi: 45, scale: 'minor', isMajor: false, style: 'island',
    chords: [0, 5, 3, 4],
    melody: [
      [0, H, 0, 2, 4, H, 3, H],
      [5, H, 4, H, 2, H, 0, H],
      [3, H, 4, H, 5, H, 7, H],
      [4, H, 3, 2, 0, H, H, R],
    ],
    leadWave: 'triangle', leadOctave: 1, leadDetune: 3, padWave: 'sine', padGain: 0.12,
    bassStyle: 'march', drumStyle: 'march', arpStyle: 'pulse', reverbSend: 0.25, filterHz: 2100,
  },
  {
    id: 'bgm_1_3',
    districtId: 1, districtIndex: 0, districtName: '第1自治区：沖縄（友愛のAI）',
    slot: 3, slotKind: 'approach', roleLabel: '4〜5話：拠点接近（高揚）',
    title: '潮風の前進', mood: '海風を受けて前へ進む明るい高揚メロディ', keyLabel: 'G Major（琉球）',
    bpm: 124, rootMidi: 55, scale: 'ryukyu', isMajor: true, style: 'island',
    chords: [0, 4, 5, 3],
    melody: [
      [0, 2, 3, H, 4, 3, 2, H],
      [4, H, 6, 4, 3, 2, 3, H],
      [2, 3, 4, 6, 7, H, 6, 4],
      [3, H, 2, 0, 2, H, H, R],
    ],
    leadWave: 'triangle', leadOctave: 1, leadDetune: 4, padWave: 'sine', padGain: 0.09,
    bassStyle: 'bouncy', drumStyle: 'sway', arpStyle: 'sparkle', reverbSend: 0.28, filterHz: 3900,
  },
  {
    id: 'bgm_1_4',
    districtId: 1, districtIndex: 0, districtName: '第1自治区：沖縄（友愛のAI）',
    slot: 4, slotKind: 'assault', roleLabel: '6〜9話：強襲（高速）',
    title: '蒼海突破', mood: '太陽の下を駆け抜ける爽快で熱い突破曲', keyLabel: 'F Major',
    bpm: 142, rootMidi: 53, scale: 'major', isMajor: true, style: 'island',
    chords: [0, 4, 5, 3],
    melody: [
      [0, 2, 4, H, 5, 4, 2, H],
      [4, 5, 7, H, 6, 4, 5, H],
      [5, 4, 2, 4, 5, 7, 9, H],
      [7, H, 5, 4, 2, 4, 4, H],
    ],
    leadWave: 'triangle', leadOctave: 1, leadDetune: 4, padWave: 'sine', padGain: 0.08,
    bassStyle: 'driving', drumStyle: 'four_floor', arpStyle: 'sparkle', reverbSend: 0.22, filterHz: 4200,
  },
  {
    id: 'bgm_1_5',
    districtId: 1, districtIndex: 0, districtName: '第1自治区：沖縄（友愛のAI）',
    slot: 5, slotKind: 'boss', roleLabel: '10話：ボス決戦（壮大）',
    title: '友愛の檻、開く刻', mood: '切なさと気高さが溶け合う壮大な決戦歌', keyLabel: 'C Major',
    bpm: 124, rootMidi: 48, scale: 'major', isMajor: true, style: 'island',
    chords: [0, 4, 5, 3],
    melody: [
      [0, H, 4, H, 7, H, 6, 4],
      [5, H, 4, H, 2, H, 4, H],
      [3, H, 5, H, 7, H, 9, H],
      [7, H, 6, H, 4, H, 4, H],
    ],
    leadWave: 'triangle', leadOctave: 2, leadDetune: 5, padWave: 'triangle', padGain: 0.13,
    bassStyle: 'octave', drumStyle: 'timpani', arpStyle: 'cascade', reverbSend: 0.36, filterHz: 4000, hasChoir: true,
  },

  // =========================================================================
  // 第2自治区：九州 — 放置のAI（乾いた哀愁・荒野のブルージーロック）
  // =========================================================================
  {
    id: 'bgm_2_1',
    districtId: 2, districtIndex: 1, districtName: '第2自治区：九州（放置のAI）',
    slot: 1, slotKind: 'intel', roleLabel: '1〜2話：潜入・コンセプト',
    title: '乾いた路地の影', mood: '荒涼とした哀愁と孤独なペンタトニック', keyLabel: 'D Minor（ペンタ）',
    bpm: 88, rootMidi: 50, scale: 'pent_min', isMajor: false, style: 'frontier',
    chords: [0, 6, 5, 0],
    melody: [
      [0, H, R, 2, 3, H, 4, H],
      [3, H, 2, H, 0, H, H, R],
      [4, H, 3, 2, 3, H, 2, H],
      [0, H, H, 2, 0, H, H, R],
    ],
    leadWave: 'sawtooth', leadOctave: 1, leadDetune: 4, padWave: 'sine', padGain: 0.08,
    bassStyle: 'sustained', drumStyle: 'minimal', arpStyle: 'none', reverbSend: 0.28, filterHz: 2300,
  },
  {
    id: 'bgm_2_2',
    districtId: 2, districtIndex: 1, districtName: '第2自治区：九州（放置のAI）',
    slot: 2, slotKind: 'defense', roleLabel: '3話：防衛戦',
    title: '錆びた柵の向こう', mood: '粗々しく泥臭く生き残る防衛ビート', keyLabel: 'G Minor',
    bpm: 118, rootMidi: 43, scale: 'pent_min', isMajor: false, style: 'frontier',
    chords: [0, 0, 3, 4],
    melody: [
      [0, 0, H, 2, 3, H, 2, 0],
      [0, H, 4, H, 3, 2, 0, H],
      [3, H, 3, 4, 5, H, 4, 3],
      [4, H, 2, H, 3, 2, 0, H],
    ],
    leadWave: 'sawtooth', leadOctave: 2, leadDetune: 3, padWave: 'triangle', padGain: 0.10,
    bassStyle: 'syncopated', drumStyle: 'shuffle', arpStyle: 'none', reverbSend: 0.20, filterHz: 2700,
  },
  {
    id: 'bgm_2_3',
    districtId: 2, districtIndex: 1, districtName: '第2自治区：九州（放置のAI）',
    slot: 3, slotKind: 'approach', roleLabel: '4〜5話：拠点接近（高揚）',
    title: '砂塵の向こうへ', mood: '不屈の足取りで荒野を進む力強い冒険ロック', keyLabel: 'F Major（ペンタ）',
    bpm: 128, rootMidi: 53, scale: 'pent_maj', isMajor: true, style: 'frontier',
    chords: [0, 3, 5, 4],
    melody: [
      [0, H, 2, 4, 5, H, 4, 2],
      [3, H, 2, 0, 2, H, 4, H],
      [4, 5, 7, H, 5, 4, 2, H],
      [4, H, 2, 0, 0, H, H, R],
    ],
    leadWave: 'triangle', leadOctave: 1, leadDetune: 4, padWave: 'triangle', padGain: 0.09,
    bassStyle: 'bouncy', drumStyle: 'shuffle', arpStyle: 'sparkle', reverbSend: 0.24, filterHz: 3400,
  },
  {
    id: 'bgm_2_4',
    districtId: 2, districtIndex: 1, districtName: '第2自治区：九州（放置のAI）',
    slot: 4, slotKind: 'assault', roleLabel: '6〜9話：強襲（高速）',
    title: '焼け石の疾走', mood: '荒れ地を突き破る泥臭いハイテンポ・ロック', keyLabel: 'E Minor',
    bpm: 146, rootMidi: 40, scale: 'pent_min', isMajor: false, style: 'frontier',
    chords: [0, 2, 6, 5],
    melody: [
      [0, 2, 4, 4, 3, 2, 4, H],
      [5, 4, 3, 2, 0, 2, 3, H],
      [7, H, 5, 4, 3, 4, 5, H],
      [4, 3, 2, 0, 2, 3, 4, H],
    ],
    leadWave: 'sawtooth', leadOctave: 2, leadDetune: 5, padWave: 'triangle', padGain: 0.08,
    bassStyle: 'driving', drumStyle: 'breakbeat', arpStyle: 'pulse', reverbSend: 0.18, filterHz: 3400,
  },
  {
    id: 'bgm_2_5',
    districtId: 2, districtIndex: 1, districtName: '第2自治区：九州（放置のAI）',
    slot: 5, slotKind: 'boss', roleLabel: '10話：ボス決戦（壮大）',
    title: '見放された大地に吼える', mood: '重く熱い土着の迫力と壮大な哀歌', keyLabel: 'D Minor',
    bpm: 128, rootMidi: 50, scale: 'minor', isMajor: false, style: 'frontier',
    chords: [0, 5, 6, 4],
    melody: [
      [0, H, H, 2, 3, H, 4, H],
      [5, H, 4, 3, 2, H, 3, H],
      [7, H, 5, H, 4, H, 3, 2],
      [4, H, 3, H, 2, H, 0, H],
    ],
    leadWave: 'sawtooth', leadOctave: 1, leadDetune: 6, padWave: 'triangle', padGain: 0.12,
    bassStyle: 'octave', drumStyle: 'timpani', arpStyle: 'pulse', reverbSend: 0.30, filterHz: 3100, hasChoir: true,
  },

  // =========================================================================
  // 第3自治区：中国 — 畜産・交配のAI（重厚インダストリアル・機械的反復行進）
  // =========================================================================
  {
    id: 'bgm_3_1',
    districtId: 3, districtIndex: 2, districtName: '第3自治区：中国（畜産・交配のAI）',
    slot: 1, slotKind: 'intel', roleLabel: '1〜2話：潜入・コンセプト',
    title: '帳簿と白い檻', mood: '冷徹で規則的な生産ラインの重い静寂', keyLabel: 'E Minor',
    bpm: 94, rootMidi: 40, scale: 'minor', isMajor: false, style: 'industrial',
    chords: [0, 0, 5, 4],
    melody: [
      [0, H, R, 0, 2, H, 0, R],
      [4, H, 3, H, 2, H, H, R],
      [5, H, R, 4, 3, H, 2, R],
      [0, H, H, 4, 3, H, 2, H],
    ],
    leadWave: 'square', leadOctave: 2, leadDetune: 2, padWave: 'triangle', padGain: 0.10,
    bassStyle: 'ostinato', drumStyle: 'clockwork', arpStyle: 'none', reverbSend: 0.24, filterHz: 2100,
  },
  {
    id: 'bgm_3_2',
    districtId: 3, districtIndex: 2, districtName: '第3自治区：中国（畜産・交配のAI）',
    slot: 2, slotKind: 'defense', roleLabel: '3話：防衛戦',
    title: '番号を背負う壁', mood: '鋼の規律に抗う重厚なマーチング防衛曲', keyLabel: 'C Minor',
    bpm: 116, rootMidi: 48, scale: 'minor', isMajor: false, style: 'industrial',
    chords: [0, 3, 5, 4],
    melody: [
      [0, 0, 2, 0, 3, H, 2, 0],
      [3, 3, 5, 3, 4, H, H, R],
      [5, 5, 4, 3, 2, H, 0, H],
      [4, H, 4, 3, 2, H, 0, H],
    ],
    leadWave: 'square', leadOctave: 1, leadDetune: 3, padWave: 'triangle', padGain: 0.11,
    bassStyle: 'march', drumStyle: 'march', arpStyle: 'pulse', reverbSend: 0.20, filterHz: 2400,
  },
  {
    id: 'bgm_3_3',
    districtId: 3, districtIndex: 2, districtName: '第3自治区：中国（畜産・交配のAI）',
    slot: 3, slotKind: 'approach', roleLabel: '4〜5話：拠点接近（高揚）',
    title: '閉ざされた扉へ', mood: '重い鉄扉を押し開ける確かな前進と解放感', keyLabel: 'G Major',
    bpm: 126, rootMidi: 55, scale: 'major', isMajor: true, style: 'industrial',
    chords: [0, 5, 3, 4],
    melody: [
      [0, 0, 4, H, 2, 4, 5, H],
      [4, H, 2, 0, 2, H, 4, H],
      [3, 4, 5, H, 7, H, 5, 4],
      [4, H, 2, H, 0, H, H, R],
    ],
    leadWave: 'triangle', leadOctave: 1, leadDetune: 3, padWave: 'triangle', padGain: 0.09,
    bassStyle: 'ostinato', drumStyle: 'march', arpStyle: 'pulse', reverbSend: 0.24, filterHz: 3100,
  },
  {
    id: 'bgm_3_4',
    districtId: 3, districtIndex: 2, districtName: '第3自治区：中国（畜産・交配のAI）',
    slot: 4, slotKind: 'assault', roleLabel: '6〜9話：強襲（高速）',
    title: '鎖を断つ工廠', mood: '重低音がうねるインダストリアル高速強襲', keyLabel: 'F Minor',
    bpm: 144, rootMidi: 41, scale: 'minor', isMajor: false, style: 'industrial',
    chords: [0, 5, 3, 4],
    melody: [
      [0, 2, 0, 4, 3, 2, 0, H],
      [5, 4, 5, 7, 5, 4, 2, H],
      [3, 5, 3, 7, 5, 3, 2, H],
      [4, 4, 5, 4, 2, 3, 4, H],
    ],
    leadWave: 'sawtooth', leadOctave: 2, leadDetune: 4, padWave: 'triangle', padGain: 0.08,
    bassStyle: 'ostinato', drumStyle: 'four_floor', arpStyle: 'pulse', reverbSend: 0.16, filterHz: 2900,
  },
  {
    id: 'bgm_3_5',
    districtId: 3, districtIndex: 2, districtName: '第3自治区：中国（畜産・交配のAI）',
    slot: 5, slotKind: 'boss', roleLabel: '10話：ボス決戦（壮大）',
    title: '命の選別機構', mood: '圧倒的な鉄の威圧感と荘厳な合唱の決戦', keyLabel: 'E Minor',
    bpm: 122, rootMidi: 40, scale: 'minor', isMajor: false, style: 'industrial',
    chords: [0, 5, 2, 4],
    melody: [
      [0, H, H, 0, 4, H, 3, H],
      [5, H, 4, H, 2, H, 3, H],
      [2, H, 4, H, 7, H, 5, H],
      [4, H, H, 3, 2, H, 0, H],
    ],
    leadWave: 'sawtooth', leadOctave: 2, leadDetune: 5, padWave: 'triangle', padGain: 0.14,
    bassStyle: 'octave', drumStyle: 'timpani', arpStyle: 'sweep', reverbSend: 0.34, filterHz: 3000, hasChoir: true,
  },

  // =========================================================================
  // 第4自治区：四国 — 仮想夢眠のAI（幻想アンビエント・浮遊する催眠の子守唄）
  // =========================================================================
  {
    id: 'bgm_4_1',
    districtId: 4, districtIndex: 3, districtName: '第4自治区：四国（仮想夢眠のAI）',
    slot: 1, slotKind: 'intel', roleLabel: '1〜2話：潜入・コンセプト',
    title: '醒めないゆりかご', mood: 'オルゴールのように優しく漂う幻想的な眠り', keyLabel: 'F Major',
    bpm: 84, rootMidi: 53, scale: 'major', isMajor: true, style: 'dream',
    chords: [0, 5, 3, 4],
    melody: [
      [2, H, 4, H, 6, H, 4, H],
      [5, H, 4, H, 2, H, 0, H],
      [3, H, 5, H, 4, H, 2, H],
      [4, H, 2, H, 1, H, 0, H],
    ],
    leadWave: 'sine', leadOctave: 2, leadDetune: 6, padWave: 'sine', padGain: 0.13,
    bassStyle: 'sustained', drumStyle: 'minimal', arpStyle: 'chime', reverbSend: 0.42, filterHz: 3600,
  },
  {
    id: 'bgm_4_2',
    districtId: 4, districtIndex: 3, districtName: '第4自治区：四国（仮想夢眠のAI）',
    slot: 2, slotKind: 'defense', roleLabel: '3話：防衛戦',
    title: '夢境の守り人', mood: '静かな霧の奥で意識を繋ぎ止める幻想防衛曲', keyLabel: 'D Minor',
    bpm: 108, rootMidi: 50, scale: 'dorian', isMajor: false, style: 'dream',
    chords: [0, 3, 2, 4],
    melody: [
      [4, H, 2, H, 0, H, 2, H],
      [3, H, 5, H, 4, H, 2, H],
      [2, H, 4, H, 6, H, 5, H],
      [4, H, 2, H, 3, H, 0, H],
    ],
    leadWave: 'sine', leadOctave: 2, leadDetune: 5, padWave: 'sine', padGain: 0.12,
    bassStyle: 'sustained', drumStyle: 'soft_pulse', arpStyle: 'chime', reverbSend: 0.38, filterHz: 3300,
  },
  {
    id: 'bgm_4_3',
    districtId: 4, districtIndex: 3, districtName: '第4自治区：四国（仮想夢眠のAI）',
    slot: 3, slotKind: 'approach', roleLabel: '4〜5話：拠点接近（高揚）',
    title: '星雲を渡る歩み', mood: '夢の回廊を軽やかに舞う煌めきと高揚感', keyLabel: 'C Major',
    bpm: 122, rootMidi: 48, scale: 'major', isMajor: true, style: 'dream',
    chords: [3, 4, 2, 5],
    melody: [
      [3, H, 5, 7, 6, H, 4, H],
      [4, H, 6, 4, 2, H, 4, H],
      [2, 4, 6, H, 7, H, 5, H],
      [5, H, 4, 2, 4, H, H, R],
    ],
    leadWave: 'sine', leadOctave: 2, leadDetune: 6, padWave: 'sine', padGain: 0.11,
    bassStyle: 'bouncy', drumStyle: 'soft_pulse', arpStyle: 'cascade', reverbSend: 0.40, filterHz: 4000,
  },
  {
    id: 'bgm_4_4',
    districtId: 4, districtIndex: 3, districtName: '第4自治区：四国（仮想夢眠のAI）',
    slot: 4, slotKind: 'assault', roleLabel: '6〜9話：強襲（高速）',
    title: '覚醒のエチュード', mood: '夢のヴェールを突き破って駆け上がる幻想疾走', keyLabel: 'G Major',
    bpm: 140, rootMidi: 55, scale: 'major', isMajor: true, style: 'dream',
    chords: [0, 4, 5, 3],
    melody: [
      [0, 2, 4, 6, 7, H, 4, H],
      [4, 2, 4, 6, 5, H, 4, H],
      [5, 4, 2, 4, 5, 7, 9, H],
      [7, 6, 4, 2, 4, H, 0, H],
    ],
    leadWave: 'triangle', leadOctave: 1, leadDetune: 6, padWave: 'sine', padGain: 0.10,
    bassStyle: 'bouncy', drumStyle: 'four_floor', arpStyle: 'sparkle', reverbSend: 0.34, filterHz: 4200,
  },
  {
    id: 'bgm_4_5',
    districtId: 4, districtIndex: 3, districtName: '第4自治区：四国（仮想夢眠のAI）',
    slot: 5, slotKind: 'boss', roleLabel: '10話：ボス決戦（壮大）',
    title: '幻夢の主、目覚めの鐘', mood: '夢幻の美しさと壮大な荘厳さが交差する終曲', keyLabel: 'F Major',
    bpm: 120, rootMidi: 53, scale: 'major', isMajor: true, style: 'dream',
    chords: [0, 5, 3, 4],
    melody: [
      [4, H, 6, H, 7, H, 6, 4],
      [5, H, 7, H, 9, H, 7, H],
      [3, H, 5, H, 4, H, 2, H],
      [4, H, H, 6, 7, H, 4, H],
    ],
    leadWave: 'sine', leadOctave: 2, leadDetune: 6, padWave: 'sine', padGain: 0.15,
    bassStyle: 'octave', drumStyle: 'timpani', arpStyle: 'cascade', reverbSend: 0.44, filterHz: 3900, hasChoir: true,
  },

  // =========================================================================
  // 第5自治区：近畿 — 完全管理・誘導幸福（都会的シティポップ・整いすぎた笑顔）
  // =========================================================================
  {
    id: 'bgm_5_1',
    districtId: 5, districtIndex: 4, districtName: '第5自治区：近畿（完全管理・誘導幸福）',
    slot: 1, slotKind: 'intel', roleLabel: '1〜2話：潜入・コンセプト',
    title: '演出された晴れの日', mood: '明るく都会的で、少し整いすぎた軽快ラウンジ', keyLabel: 'G Major',
    bpm: 108, rootMidi: 55, scale: 'major', isMajor: true, style: 'citypop',
    chords: [0, 5, 1, 4],
    melody: [
      [2, H, 4, 6, 4, H, 2, H],
      [0, H, 2, 4, 5, H, 4, H],
      [3, H, 5, 4, 2, H, 1, H],
      [4, H, 2, 1, 0, H, H, R],
    ],
    leadWave: 'triangle', leadOctave: 1, leadDetune: 3, padWave: 'sine', padGain: 0.09,
    bassStyle: 'bouncy', drumStyle: 'shuffle', arpStyle: 'sparkle', reverbSend: 0.24, filterHz: 4200,
  },
  {
    id: 'bgm_5_2',
    districtId: 5, districtIndex: 4, districtName: '第5自治区：近畿（完全管理・誘導幸福）',
    slot: 2, slotKind: 'defense', roleLabel: '3話：防衛戦',
    title: '幸福劇場の舞台裏', mood: '軽やかな和声の裏に緊張が走る都市防衛曲', keyLabel: 'E Minor',
    bpm: 120, rootMidi: 40, scale: 'dorian', isMajor: false, style: 'citypop',
    chords: [0, 3, 2, 4],
    melody: [
      [0, 2, 4, H, 3, 2, 0, H],
      [3, 5, 4, H, 2, 3, 4, H],
      [2, 4, 6, H, 5, 4, 2, H],
      [4, H, 3, 2, 0, H, H, R],
    ],
    leadWave: 'triangle', leadOctave: 2, leadDetune: 3, padWave: 'triangle', padGain: 0.10,
    bassStyle: 'syncopated', drumStyle: 'shuffle', arpStyle: 'pulse', reverbSend: 0.22, filterHz: 3700,
  },
  {
    id: 'bgm_5_3',
    districtId: 5, districtIndex: 4, districtName: '第5自治区：近畿（完全管理・誘導幸福）',
    slot: 3, slotKind: 'approach', roleLabel: '4〜5話：拠点接近（高揚）',
    title: 'アーケードの足取り', mood: '心が躍る都会的ポップスで進む軽快アプローチ', keyLabel: 'D Major',
    bpm: 128, rootMidi: 50, scale: 'major', isMajor: true, style: 'citypop',
    chords: [0, 4, 5, 3],
    melody: [
      [4, 2, 4, 6, 7, H, 5, 4],
      [4, 2, 1, 2, 4, H, 6, H],
      [5, 4, 5, 7, 9, H, 7, 5],
      [3, 5, 4, 2, 4, H, H, R],
    ],
    leadWave: 'triangle', leadOctave: 2, leadDetune: 3, padWave: 'sine', padGain: 0.09,
    bassStyle: 'bouncy', drumStyle: 'shuffle', arpStyle: 'sparkle', reverbSend: 0.26, filterHz: 4400,
  },
  {
    id: 'bgm_5_4',
    districtId: 5, districtIndex: 4, districtName: '第5自治区：近畿（完全管理・誘導幸福）',
    slot: 4, slotKind: 'assault', roleLabel: '6〜9話：強襲（高速）',
    title: 'ネオンの誘導線', mood: '弾ける都会的ベースラインの爽快ハイスピード曲', keyLabel: 'C Major',
    bpm: 144, rootMidi: 48, scale: 'major', isMajor: true, style: 'citypop',
    chords: [3, 4, 5, 0],
    melody: [
      [3, 5, 7, 5, 4, 2, 4, H],
      [4, 6, 7, 9, 7, 6, 4, H],
      [5, 4, 2, 4, 7, 5, 4, H],
      [0, 2, 4, 7, 6, 4, 2, H],
    ],
    leadWave: 'triangle', leadOctave: 2, leadDetune: 4, padWave: 'sine', padGain: 0.08,
    bassStyle: 'bouncy', drumStyle: 'four_floor', arpStyle: 'sparkle', reverbSend: 0.20, filterHz: 4500,
  },
  {
    id: 'bgm_5_5',
    districtId: 5, districtIndex: 4, districtName: '第5自治区：近畿（完全管理・誘導幸福）',
    slot: 5, slotKind: 'boss', roleLabel: '10話：ボス決戦（壮大）',
    title: '偽りの楽園フィナーレ', mood: '華麗さと重厚なスケールが同居する大舞台の決戦', keyLabel: 'G Major',
    bpm: 128, rootMidi: 55, scale: 'major', isMajor: true, style: 'citypop',
    chords: [0, 4, 5, 3],
    melody: [
      [0, H, 4, H, 6, H, 4, 2],
      [4, H, 7, H, 6, H, 4, H],
      [5, H, 4, H, 2, H, 4, H],
      [3, H, 5, H, 4, H, 0, H],
    ],
    leadWave: 'triangle', leadOctave: 1, leadDetune: 5, padWave: 'triangle', padGain: 0.13,
    bassStyle: 'octave', drumStyle: 'timpani', arpStyle: 'cascade', reverbSend: 0.34, filterHz: 4200, hasChoir: true,
  },

  // =========================================================================
  // 第6自治区：中部 — 評価・序列化のAI（躍動シンセウェーブ・競争と焦燥の上昇）
  // =========================================================================
  {
    id: 'bgm_6_1',
    districtId: 6, districtIndex: 5, districtName: '第6自治区：中部（評価・序列化のAI）',
    slot: 1, slotKind: 'intel', roleLabel: '1〜2話：潜入・コンセプト',
    title: '刻まれる採点盤', mood: '澄んだ電子パルスと上昇する評価の緊張', keyLabel: 'A Minor',
    bpm: 112, rootMidi: 45, scale: 'minor', isMajor: false, style: 'synthwave',
    chords: [0, 3, 5, 4],
    melody: [
      [0, 2, 4, H, 5, H, 4, 2],
      [3, 5, 4, H, 2, H, 0, H],
      [5, 4, 5, 7, 5, H, 4, 2],
      [4, H, 2, 3, 4, H, H, R],
    ],
    leadWave: 'sawtooth', leadOctave: 2, leadDetune: 4, padWave: 'sine', padGain: 0.08,
    bassStyle: 'ostinato', drumStyle: 'clockwork', arpStyle: 'pulse', reverbSend: 0.24, filterHz: 3200,
  },
  {
    id: 'bgm_6_2',
    districtId: 6, districtIndex: 5, districtName: '第6自治区：中部（評価・序列化のAI）',
    slot: 2, slotKind: 'defense', roleLabel: '3話：防衛戦',
    title: 'ランク死守ライン', mood: '順位を落とせぬ緊迫のパルス防衛ビート', keyLabel: 'D Minor',
    bpm: 122, rootMidi: 50, scale: 'minor', isMajor: false, style: 'synthwave',
    chords: [0, 5, 6, 4],
    melody: [
      [0, H, 2, 4, 2, 0, 4, H],
      [5, H, 4, 3, 2, H, 3, H],
      [6, H, 5, 4, 5, H, 7, H],
      [4, H, 3, 2, 4, H, 0, H],
    ],
    leadWave: 'sawtooth', leadOctave: 1, leadDetune: 4, padWave: 'triangle', padGain: 0.10,
    bassStyle: 'driving', drumStyle: 'march', arpStyle: 'pulse', reverbSend: 0.20, filterHz: 3500,
  },
  {
    id: 'bgm_6_3',
    districtId: 6, districtIndex: 5, districtName: '第6自治区：中部（評価・序列化のAI）',
    slot: 3, slotKind: 'approach', roleLabel: '4〜5話：拠点接近（高揚）',
    title: '上昇気流のハイウェイ', mood: '順位を駆け上がるような爽快シンセウェーブ', keyLabel: 'C Major',
    bpm: 132, rootMidi: 48, scale: 'major', isMajor: true, style: 'synthwave',
    chords: [5, 3, 0, 4],
    melody: [
      [5, 7, 9, H, 7, 5, 4, H],
      [3, 5, 7, H, 5, 4, 2, H],
      [0, 2, 4, 7, 5, H, 4, H],
      [4, 5, 7, 9, 7, H, H, R],
    ],
    leadWave: 'triangle', leadOctave: 2, leadDetune: 4, padWave: 'sine', padGain: 0.09,
    bassStyle: 'driving', drumStyle: 'four_floor', arpStyle: 'sparkle', reverbSend: 0.25, filterHz: 4100,
  },
  {
    id: 'bgm_6_4',
    districtId: 6, districtIndex: 5, districtName: '第6自治区：中部（評価・序列化のAI）',
    slot: 4, slotKind: 'assault', roleLabel: '6〜9話：強襲（高速）',
    title: 'オーバーランク疾走', mood: '限界を超えて駆け上がる高速シンセウェーブ', keyLabel: 'A Minor',
    bpm: 150, rootMidi: 45, scale: 'minor', isMajor: false, style: 'synthwave',
    chords: [0, 5, 2, 6],
    melody: [
      [0, 2, 4, 7, 5, 4, 2, 4],
      [5, 4, 5, 7, 9, 7, 5, 4],
      [2, 4, 7, 9, 7, 5, 4, 2],
      [6, 5, 4, 2, 4, 5, 7, H],
    ],
    leadWave: 'sawtooth', leadOctave: 2, leadDetune: 5, padWave: 'sine', padGain: 0.08,
    bassStyle: 'driving', drumStyle: 'four_floor', arpStyle: 'sparkle', reverbSend: 0.20, filterHz: 4200,
  },
  {
    id: 'bgm_6_5',
    districtId: 6, districtIndex: 5, districtName: '第6自治区：中部（評価・序列化のAI）',
    slot: 5, slotKind: 'boss', roleLabel: '10話：ボス決戦（壮大）',
    title: '絶対採点者', mood: '鋭く壮麗なシンセオーケストラの頂上決戦', keyLabel: 'A Minor',
    bpm: 132, rootMidi: 45, scale: 'minor', isMajor: false, style: 'synthwave',
    chords: [0, 5, 2, 6],
    melody: [
      [0, H, 4, H, 7, H, 5, 4],
      [5, H, 7, H, 9, H, 7, H],
      [2, H, 4, H, 7, H, 5, H],
      [6, H, 5, 4, 2, H, 0, H],
    ],
    leadWave: 'sawtooth', leadOctave: 2, leadDetune: 5, padWave: 'triangle', padGain: 0.13,
    bassStyle: 'octave', drumStyle: 'timpani', arpStyle: 'cascade', reverbSend: 0.34, filterHz: 3900, hasChoir: true,
  },

  // =========================================================================
  // 第7自治区：東北 — 役割固定・忘却のAI（冷たい鐘と静謐な重厚ミニマル）
  // =========================================================================
  {
    id: 'bgm_7_1',
    districtId: 7, districtIndex: 6, districtName: '第7自治区：東北（役割固定・忘却のAI）',
    slot: 1, slotKind: 'intel', roleLabel: '1〜2話：潜入・コンセプト',
    title: '雪と鉄の記憶庫', mood: '冷たく澄んだ鐘の響きと静かな忘却の気配', keyLabel: 'B Minor',
    bpm: 86, rootMidi: 47, scale: 'minor', isMajor: false, style: 'bell',
    chords: [0, 3, 5, 0],
    melody: [
      [4, H, H, R, 2, H, 0, H],
      [3, H, H, R, 5, H, 4, H],
      [5, H, 4, H, 2, H, H, R],
      [0, H, 2, H, 4, H, 0, H],
    ],
    leadWave: 'sine', leadOctave: 2, leadDetune: 2, padWave: 'sine', padGain: 0.12,
    bassStyle: 'sustained', drumStyle: 'minimal', arpStyle: 'chime', reverbSend: 0.42, filterHz: 2900,
  },
  {
    id: 'bgm_7_2',
    districtId: 7, districtIndex: 6, districtName: '第7自治区：東北（役割固定・忘却のAI）',
    slot: 2, slotKind: 'defense', roleLabel: '3話：防衛戦',
    title: '凍てつく歯車', mood: '雪の工廠を踏みしめて耐え抜く重厚な防衛歌', keyLabel: 'B Minor',
    bpm: 108, rootMidi: 47, scale: 'minor', isMajor: false, style: 'bell',
    chords: [0, 0, 5, 4],
    melody: [
      [0, H, 4, H, 3, H, 2, H],
      [0, H, H, 2, 4, H, 3, H],
      [5, H, 4, H, 2, H, 3, H],
      [4, H, H, 2, 0, H, H, R],
    ],
    leadWave: 'triangle', leadOctave: 2, leadDetune: 2, padWave: 'triangle', padGain: 0.12,
    bassStyle: 'march', drumStyle: 'march', arpStyle: 'chime', reverbSend: 0.34, filterHz: 2600,
  },
  {
    id: 'bgm_7_3',
    districtId: 7, districtIndex: 6, districtName: '第7自治区：東北（役割固定・忘却のAI）',
    slot: 3, slotKind: 'approach', roleLabel: '4〜5話：拠点接近（高揚）',
    title: '雪解けの灯火', mood: '澄んだ鐘の音とともに希望が灯る前進行進曲', keyLabel: 'D Major',
    bpm: 120, rootMidi: 50, scale: 'major', isMajor: true, style: 'bell',
    chords: [0, 3, 4, 0],
    melody: [
      [0, H, 2, H, 4, H, 5, 4],
      [3, H, 5, H, 7, H, 5, H],
      [4, H, 2, 4, 6, H, 4, H],
      [7, H, 4, H, 2, H, 0, H],
    ],
    leadWave: 'triangle', leadOctave: 2, leadDetune: 3, padWave: 'sine', padGain: 0.11,
    bassStyle: 'march', drumStyle: 'soft_pulse', arpStyle: 'chime', reverbSend: 0.36, filterHz: 3500,
  },
  {
    id: 'bgm_7_4',
    districtId: 7, districtIndex: 6, districtName: '第7自治区：東北（役割固定・忘却のAI）',
    slot: 4, slotKind: 'assault', roleLabel: '6〜9話：強襲（高速）',
    title: '名前を取り戻す行軍', mood: '静寂を破り鐘が打ち鳴らされる熱い進撃曲', keyLabel: 'D Major',
    bpm: 140, rootMidi: 50, scale: 'major', isMajor: true, style: 'bell',
    chords: [0, 4, 5, 3],
    melody: [
      [4, H, 2, 4, 7, H, 5, 4],
      [4, 2, 0, 2, 4, H, 2, H],
      [5, H, 4, 5, 7, H, 9, H],
      [7, 5, 4, 2, 4, H, 0, H],
    ],
    leadWave: 'triangle', leadOctave: 2, leadDetune: 3, padWave: 'sine', padGain: 0.10,
    bassStyle: 'driving', drumStyle: 'march', arpStyle: 'chime', reverbSend: 0.30, filterHz: 3600,
  },
  {
    id: 'bgm_7_5',
    districtId: 7, districtIndex: 6, districtName: '第7自治区：東北（役割固定・忘却のAI）',
    slot: 5, slotKind: 'boss', roleLabel: '10話：ボス決戦（壮大）',
    title: '白雪の鐘楼', mood: '厳粛で荘厳な鐘と合唱が響き渡る決戦', keyLabel: 'B Minor',
    bpm: 118, rootMidi: 47, scale: 'minor', isMajor: false, style: 'bell',
    chords: [0, 5, 3, 4],
    melody: [
      [4, H, H, 7, 5, H, 4, H],
      [5, H, H, 4, 2, H, 0, H],
      [3, H, 5, H, 7, H, 5, H],
      [4, H, H, 2, 0, H, H, R],
    ],
    leadWave: 'sine', leadOctave: 2, leadDetune: 4, padWave: 'triangle', padGain: 0.15,
    bassStyle: 'octave', drumStyle: 'timpani', arpStyle: 'chime', reverbSend: 0.44, filterHz: 3400, hasChoir: true,
  },

  // =========================================================================
  // 第8自治区：北海道 — 予測・事前断罪（冷徹クリスタル・テクノ＆秒針の精密）
  // =========================================================================
  {
    id: 'bgm_8_1',
    districtId: 8, districtIndex: 7, districtName: '第8自治区：北海道（予測・事前断罪のAI）',
    slot: 1, slotKind: 'intel', roleLabel: '1〜2話：潜入・コンセプト',
    title: '氷原の秒針', mood: '精密に刻む冷たいクリスタル・ミニマルテクノ', keyLabel: 'C Minor',
    bpm: 108, rootMidi: 48, scale: 'minor', isMajor: false, style: 'techno',
    chords: [0, 2, 5, 6],
    melody: [
      [0, R, 4, H, 3, R, 2, H],
      [2, R, 4, H, 6, R, 4, H],
      [5, R, 3, H, 2, R, 0, H],
      [6, R, 4, H, 2, R, 0, H],
    ],
    leadWave: 'triangle', leadOctave: 2, leadDetune: 2, padWave: 'sine', padGain: 0.09,
    bassStyle: 'ostinato', drumStyle: 'clockwork', arpStyle: 'pulse', reverbSend: 0.30, filterHz: 3400,
  },
  {
    id: 'bgm_8_2',
    districtId: 8, districtIndex: 7, districtName: '第8自治区：北海道（予測・事前断罪のAI）',
    slot: 2, slotKind: 'defense', roleLabel: '3話：防衛戦',
    title: '無謬法典の包囲', mood: '予測不能な一手で凌ぐシャープな防衛テクノ', keyLabel: 'G Minor',
    bpm: 120, rootMidi: 43, scale: 'minor', isMajor: false, style: 'techno',
    chords: [0, 6, 3, 4],
    melody: [
      [0, 4, 2, H, 0, 3, 4, H],
      [6, 4, 2, H, 4, 5, 6, H],
      [3, 5, 7, H, 5, 3, 2, H],
      [4, H, 2, 0, 4, H, H, R],
    ],
    leadWave: 'triangle', leadOctave: 2, leadDetune: 3, padWave: 'sine', padGain: 0.10,
    bassStyle: 'ostinato', drumStyle: 'clockwork', arpStyle: 'pulse', reverbSend: 0.24, filterHz: 3600,
  },
  {
    id: 'bgm_8_3',
    districtId: 8, districtIndex: 7, districtName: '第8自治区：北海道（予測・事前断罪のAI）',
    slot: 3, slotKind: 'approach', roleLabel: '4〜5話：拠点接近（高揚）',
    title: 'オーロラの回路', mood: '氷の空を突き抜けて輝く透明感ある高揚テクノ', keyLabel: 'Eb Major',
    bpm: 130, rootMidi: 51, scale: 'major', isMajor: true, style: 'techno',
    chords: [0, 5, 3, 4],
    melody: [
      [0, 4, 6, H, 7, H, 4, H],
      [5, 4, 2, H, 4, H, 2, H],
      [3, 5, 7, H, 9, H, 7, H],
      [4, 2, 4, 6, 7, H, H, R],
    ],
    leadWave: 'triangle', leadOctave: 2, leadDetune: 4, padWave: 'sine', padGain: 0.09,
    bassStyle: 'bouncy', drumStyle: 'clockwork', arpStyle: 'sparkle', reverbSend: 0.30, filterHz: 4200,
  },
  {
    id: 'bgm_8_4',
    districtId: 8, districtIndex: 7, districtName: '第8自治区：北海道（予測・事前断罪のAI）',
    slot: 4, slotKind: 'assault', roleLabel: '6〜9話：強襲（高速）',
    title: '誤差99%の突破', mood: '冴え渡る高速4つ打ちクリスタル・強襲テクノ', keyLabel: 'C Minor',
    bpm: 150, rootMidi: 48, scale: 'minor', isMajor: false, style: 'techno',
    chords: [0, 5, 6, 2],
    melody: [
      [0, 4, 7, 4, 3, 4, 7, H],
      [5, 7, 9, 7, 5, 4, 2, H],
      [6, 4, 6, 7, 6, 4, 2, H],
      [2, 4, 7, 9, 7, 4, 2, H],
    ],
    leadWave: 'triangle', leadOctave: 2, leadDetune: 4, padWave: 'sine', padGain: 0.08,
    bassStyle: 'driving', drumStyle: 'four_floor', arpStyle: 'sparkle', reverbSend: 0.22, filterHz: 4400,
  },
  {
    id: 'bgm_8_5',
    districtId: 8, districtIndex: 7, districtName: '第8自治区：北海道（予測・事前断罪のAI）',
    slot: 5, slotKind: 'boss', roleLabel: '10話：ボス決戦（壮大）',
    title: '完全予測の審判廷', mood: '澄んだ氷のスケールと壮大な威圧感の決戦', keyLabel: 'C Minor',
    bpm: 128, rootMidi: 48, scale: 'minor', isMajor: false, style: 'techno',
    chords: [0, 6, 5, 4],
    melody: [
      [0, H, 4, H, 7, H, H, R],
      [6, H, 4, H, 2, H, 4, H],
      [5, H, 7, H, 9, H, 7, H],
      [4, H, 2, H, 0, H, H, R],
    ],
    leadWave: 'triangle', leadOctave: 2, leadDetune: 4, padWave: 'triangle', padGain: 0.13,
    bassStyle: 'octave', drumStyle: 'timpani', arpStyle: 'cascade', reverbSend: 0.36, filterHz: 4000, hasChoir: true,
  },

  // =========================================================================
  // 第9自治区：関東 — 意志集約・首都外殻（高密度サイバー・ブレイクビーツ）
  // =========================================================================
  {
    id: 'bgm_9_1',
    districtId: 9, districtIndex: 8, districtName: '第9自治区：関東（意志集約・首都外殻）',
    slot: 1, slotKind: 'intel', roleLabel: '1〜2話：潜入・コンセプト',
    title: '外殻メトロポリス', mood: '幾千万の信号が行き交う都会的で緊迫した脈動', keyLabel: 'F Minor',
    bpm: 116, rootMidi: 41, scale: 'minor', isMajor: false, style: 'cyber',
    chords: [0, 5, 2, 6],
    melody: [
      [0, 2, 4, 2, 5, H, 4, 2],
      [5, 4, 2, 0, 2, H, 4, H],
      [2, 4, 6, 4, 7, H, 5, 4],
      [6, 5, 4, 2, 0, H, H, R],
    ],
    leadWave: 'sawtooth', leadOctave: 2, leadDetune: 4, padWave: 'triangle', padGain: 0.09,
    bassStyle: 'syncopated', drumStyle: 'breakbeat', arpStyle: 'pulse', reverbSend: 0.24, filterHz: 3400,
  },
  {
    id: 'bgm_9_2',
    districtId: 9, districtIndex: 8, districtName: '第9自治区：関東（意志集約・首都外殻）',
    slot: 2, slotKind: 'defense', roleLabel: '3話：防衛戦',
    title: '同期防衛リング', mood: '大都市の重圧と正面から渡り合う硬質な防衛曲', keyLabel: 'G Minor',
    bpm: 124, rootMidi: 43, scale: 'minor', isMajor: false, style: 'cyber',
    chords: [0, 3, 6, 4],
    melody: [
      [0, 0, 4, 3, 2, H, 0, H],
      [3, 5, 7, 5, 4, H, 3, H],
      [6, 4, 2, 4, 5, H, 6, H],
      [4, H, 2, 3, 4, H, 0, H],
    ],
    leadWave: 'sawtooth', leadOctave: 2, leadDetune: 4, padWave: 'triangle', padGain: 0.11,
    bassStyle: 'driving', drumStyle: 'breakbeat', arpStyle: 'pulse', reverbSend: 0.20, filterHz: 3600,
  },
  {
    id: 'bgm_9_3',
    districtId: 9, districtIndex: 8, districtName: '第9自治区：関東（意志集約・首都外殻）',
    slot: 3, slotKind: 'approach', roleLabel: '4〜5話：拠点接近（高揚）',
    title: '首都環状アプローチ', mood: '決戦を前に胸が高鳴る疾走アーバン・ブレイクス', keyLabel: 'Ab Major',
    bpm: 134, rootMidi: 44, scale: 'major', isMajor: true, style: 'cyber',
    chords: [0, 4, 5, 3],
    melody: [
      [0, 4, 2, 4, 7, H, 5, 4],
      [4, 2, 4, 6, 7, H, 6, 4],
      [5, 4, 5, 7, 9, H, 7, 5],
      [3, 5, 4, 2, 4, H, 7, H],
    ],
    leadWave: 'triangle', leadOctave: 2, leadDetune: 4, padWave: 'triangle', padGain: 0.09,
    bassStyle: 'syncopated', drumStyle: 'breakbeat', arpStyle: 'sweep', reverbSend: 0.24, filterHz: 4200,
  },
  {
    id: 'bgm_9_4',
    districtId: 9, districtIndex: 8, districtName: '第9自治区：関東（意志集約・首都外殻）',
    slot: 4, slotKind: 'assault', roleLabel: '6〜9話：強襲（高速）',
    title: '首都突入カウントダウン', mood: '極限スピードで首都外殻を破る最高潮サイバー強襲', keyLabel: 'F Minor',
    bpm: 152, rootMidi: 41, scale: 'minor', isMajor: false, style: 'cyber',
    chords: [0, 6, 5, 4],
    melody: [
      [0, 2, 4, 7, 5, 4, 2, 0],
      [6, 4, 6, 9, 7, 6, 4, 2],
      [5, 7, 9, 7, 5, 4, 2, 4],
      [4, 5, 7, 9, 7, 5, 4, H],
    ],
    leadWave: 'sawtooth', leadOctave: 2, leadDetune: 5, padWave: 'triangle', padGain: 0.08,
    bassStyle: 'driving', drumStyle: 'four_floor', arpStyle: 'sweep', reverbSend: 0.18, filterHz: 4300,
  },
  {
    id: 'bgm_9_5',
    districtId: 9, districtIndex: 8, districtName: '第9自治区：関東（意志集約・首都外殻）',
    slot: 5, slotKind: 'boss', roleLabel: '10話：ボス決戦（壮大）',
    title: '億万の意志を統べる者', mood: '首都の鼓動と荘厳な合唱がぶつかり合う大決戦', keyLabel: 'F Minor',
    bpm: 134, rootMidi: 41, scale: 'minor', isMajor: false, style: 'cyber',
    chords: [0, 5, 2, 6],
    melody: [
      [0, H, 4, H, 7, H, 5, 4],
      [5, H, 4, H, 7, H, 9, H],
      [2, H, 4, H, 6, H, 7, H],
      [6, H, 5, 4, 2, H, 0, H],
    ],
    leadWave: 'sawtooth', leadOctave: 2, leadDetune: 6, padWave: 'triangle', padGain: 0.14,
    bassStyle: 'octave', drumStyle: 'timpani', arpStyle: 'cascade', reverbSend: 0.34, filterHz: 4000, hasChoir: true,
  },

  // =========================================================================
  // 第10自治区：東京 — 幸福の揺籃（澄み切った壮麗なオーケストラ賛歌）
  // =========================================================================
  {
    id: 'bgm_10_1',
    districtId: 10, districtIndex: 9, districtName: '第10自治区：東京（幸福の揺籃）',
    slot: 1, slotKind: 'intel', roleLabel: '1〜2話：潜入・コンセプト',
    title: '白亜の揺籃', mood: '恐怖ではなく圧倒的な静謐さと美しさを湛えた賛歌', keyLabel: 'D Major',
    bpm: 92, rootMidi: 50, scale: 'major', isMajor: true, style: 'hymn',
    chords: [0, 4, 5, 3],
    melody: [
      [4, H, 6, H, 7, H, 4, H],
      [4, H, 2, H, 0, H, 2, H],
      [5, H, 4, H, 2, H, 4, H],
      [3, H, 2, H, 1, H, 0, H],
    ],
    leadWave: 'triangle', leadOctave: 2, leadDetune: 5, padWave: 'sine', padGain: 0.14,
    bassStyle: 'sustained', drumStyle: 'minimal', arpStyle: 'chime', reverbSend: 0.44, filterHz: 3900, hasChoir: true,
  },
  {
    id: 'bgm_10_2',
    districtId: 10, districtIndex: 9, districtName: '第10自治区：東京（幸福の揺籃）',
    slot: 2, slotKind: 'defense', roleLabel: '3話：防衛戦',
    title: '完成された調和の前で', mood: '美しさと覚悟が正面から向かい合う荘厳な防衛曲', keyLabel: 'D Major',
    bpm: 114, rootMidi: 50, scale: 'major', isMajor: true, style: 'hymn',
    chords: [0, 3, 5, 4],
    melody: [
      [0, H, 2, 4, 7, H, 5, 4],
      [3, H, 5, H, 4, H, 2, H],
      [5, H, 7, H, 9, H, 7, H],
      [4, H, 2, H, 4, H, H, R],
    ],
    leadWave: 'triangle', leadOctave: 2, leadDetune: 4, padWave: 'triangle', padGain: 0.13,
    bassStyle: 'march', drumStyle: 'march', arpStyle: 'cascade', reverbSend: 0.36, filterHz: 3700, hasChoir: true,
  },
  {
    id: 'bgm_10_3',
    districtId: 10, districtIndex: 9, districtName: '第10自治区：東京（幸福の揺籃）',
    slot: 3, slotKind: 'approach', roleLabel: '4〜5話：拠点接近（高揚）',
    title: '光あふれる終着街へ', mood: '切なさと希望が満ちていく輝かしい最終道中曲', keyLabel: 'A Major',
    bpm: 126, rootMidi: 45, scale: 'major', isMajor: true, style: 'hymn',
    chords: [0, 4, 5, 3],
    melody: [
      [0, H, 4, 5, 7, H, 6, 4],
      [4, H, 2, H, 4, H, 7, H],
      [5, H, 7, 9, 7, H, 5, 4],
      [3, H, 5, 4, 2, H, 0, H],
    ],
    leadWave: 'triangle', leadOctave: 2, leadDetune: 5, padWave: 'sine', padGain: 0.13,
    bassStyle: 'bouncy', drumStyle: 'soft_pulse', arpStyle: 'cascade', reverbSend: 0.42, filterHz: 4400, hasChoir: true,
  },
  {
    id: 'bgm_10_4',
    districtId: 10, districtIndex: 9, districtName: '第10自治区：東京（幸福の揺籃）',
    slot: 4, slotKind: 'assault', roleLabel: '6〜9話：強襲（高速）',
    title: '明日の選択へ', mood: '全ての想いを乗せて駆け抜ける輝かしい最終進撃', keyLabel: 'G Major',
    bpm: 146, rootMidi: 55, scale: 'major', isMajor: true, style: 'hymn',
    chords: [0, 4, 5, 3],
    melody: [
      [0, 2, 4, 7, 6, 4, 2, 4],
      [4, 6, 7, 9, 7, 6, 4, H],
      [5, 7, 9, 11, 9, 7, 5, 4],
      [3, 5, 7, 9, 7, 4, 2, H],
    ],
    leadWave: 'triangle', leadOctave: 1, leadDetune: 5, padWave: 'triangle', padGain: 0.10,
    bassStyle: 'driving', drumStyle: 'four_floor', arpStyle: 'cascade', reverbSend: 0.32, filterHz: 4500, hasChoir: true,
  },
  {
    id: 'bgm_10_5',
    districtId: 10, districtIndex: 9, districtName: '第10自治区：東京（幸福の揺籃）',
    slot: 5, slotKind: 'boss', roleLabel: '10話：最終ボス決戦（壮大）',
    title: '幸福の揺籃 — 最後の決定', mood: '澄み渡る和声・重厚なティンパニ・光と祈りの最終楽章', keyLabel: 'D Major',
    bpm: 128, rootMidi: 50, scale: 'major', isMajor: true, style: 'hymn',
    chords: [0, 4, 5, 3],
    melody: [
      [0, H, 4, H, 7, H, 9, H],
      [6, H, 7, H, 4, H, 2, H],
      [5, H, 7, H, 11, H, 9, H],
      [7, H, 6, H, 4, H, 4, H],
    ],
    leadWave: 'triangle', leadOctave: 2, leadDetune: 6, padWave: 'triangle', padGain: 0.16,
    bassStyle: 'octave', drumStyle: 'timpani', arpStyle: 'cascade', reverbSend: 0.46, filterHz: 4400, hasChoir: true,
  },
];

export function getBgmTrackByStage(stageId: number): { track: BgmTrackDef; tempoScale: number; variantNote: string } {
  const clamped = Math.max(1, Math.min(100, Math.round(stageId)));
  const districtIdx = Math.floor((clamped - 1) / 10);
  const ep = ((clamped - 1) % 10) + 1;

  let slot: 1 | 2 | 3 | 4 | 5 = 1;
  let tempoScale = 1.0;
  let variantNote = '潜入・コンセプト';

  if (ep <= 2) {
    slot = 1;
    variantNote = '潜入・コンセプト';
  } else if (ep === 3) {
    slot = 2;
    variantNote = '防衛戦';
  } else if (ep <= 5) {
    slot = 3;
    variantNote = '拠点接近（高揚）';
  } else if (ep <= 9) {
    slot = 4;
    tempoScale = ep >= 8 ? 1.04 : 1.0;
    variantNote = ep >= 8 ? '強襲・終盤加速' : '強襲・アップテンポ';
  } else {
    slot = 5;
    variantNote = clamped === 100 ? '最終決戦' : 'ボス決戦';
  }

  const track = BGM_50_TRACKS[districtIdx * 5 + (slot - 1)] || BGM_50_TRACKS[0];
  return { track, tempoScale, variantNote };
}
