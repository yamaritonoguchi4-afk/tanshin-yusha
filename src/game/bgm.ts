import { getRegionForStage, getStagePhaseInfo } from './regions';

export type BgmArrangement = 'concept' | 'defense' | 'approach' | 'assault' | 'boss';

export interface BgmArrangementMeta {
  id: BgmArrangement;
  label: string;
  stageRange: string;
  detail: string;
}

export const BGM_ARRANGEMENT_LIST: ReadonlyArray<BgmArrangementMeta> = [
  {
    id: 'concept',
    label: 'コンセプト主題',
    stageRange: '1〜2話',
    detail: '静かで雰囲気のある原曲。各自治区の音階と旋律を穏やかに提示（約96〜108 BPM）',
  },
  {
    id: 'defense',
    label: '防衛戦（堅牢）',
    stageRange: '3話',
    detail: '腰を据えて守り抜く重厚な行進ビートと持続和音。コンセプト旋律を控えめに挿入（約116 BPM）',
  },
  {
    id: 'approach',
    label: '拠点接近（高揚）',
    stageRange: '4〜5話',
    detail: '明るく躍動する進行と駆け上がるアルペジオでワクワク感を前面に（約130 BPM）',
  },
  {
    id: 'assault',
    label: '強襲（アップテンポ）',
    stageRange: '6〜9話',
    detail: '疾走感ある高速ベースと力強いビートの白熱バトル曲（約146〜152 BPM）',
  },
  {
    id: 'boss',
    label: 'ボス戦（壮大）',
    stageRange: '10話',
    detail: '厚い和音パッド・重低音ティンパニ・オクターブ旋律・高音アルペジオの壮麗な決戦曲（約128 BPM）',
  },
];

// Strictly consonant diatonic scales (zero tritones / zero minor-2nd clashes)
const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11]; // I, II, III, IV, V, VI, VII
const MINOR_SCALE = [0, 2, 3, 5, 7, 8, 10]; // i, II, III, iv, v, VI, VII

function scaleMidi(rootMidi: number, isMajor: boolean, degree: number, octaveOffset = 0): number {
  const scale = isMajor ? MAJOR_SCALE : MINOR_SCALE;
  const wrapped = ((degree % 7) + 7) % 7;
  const oct = Math.floor(degree / 7) + octaveOffset;
  return rootMidi + oct * 12 + scale[wrapped];
}

// Pure major/minor triad degrees (never plays diminished vii° / ii°)
function safeTriadDegrees(isMajor: boolean, chordDeg: number): [number, number, number] {
  const d = ((chordDeg % 7) + 7) % 7;
  if (isMajor && d === 6) return [4, 6, 8]; // avoid Bdim -> substitute V
  if (!isMajor && d === 1) return [5, 7, 9]; // avoid ii° -> substitute VI
  return [d, d + 2, d + 4];
}

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface DistrictTheme {
  id: string;
  regionLabel: string;
  aiTitle: string;
  mood: string;
  baseMidi: number; // tonic MIDI (around C3..G3)
  isMajor: boolean;
  conceptBpm: number;
  leadWave: OscillatorType;
  motif: number[]; // 8-step signature motif (scale degrees, -1 = rest) — woven tastefully into each phase
}

const DISTRICT_THEMES: DistrictTheme[] = [
  {
    id: 'Core A',
    regionLabel: '第1自治区：沖縄（友愛のAI）',
    aiTitle: '友愛のAI',
    mood: '温かく透明感のある穏やかな長調（C Major）',
    baseMidi: 48, // C3
    isMajor: true,
    conceptBpm: 100,
    leadWave: 'triangle',
    motif: [0, 2, 4, -1, 4, 2, 1, 0],
  },
  {
    id: 'Core B',
    regionLabel: '第2自治区：九州（放置のAI）',
    aiTitle: '放置のAI',
    mood: '乾いた哀愁と芯のある短調（D Minor）',
    baseMidi: 50, // D3
    isMajor: false,
    conceptBpm: 98,
    leadWave: 'triangle',
    motif: [0, -1, 2, 3, 4, -1, 2, 0],
  },
  {
    id: 'Core C',
    regionLabel: '第3自治区：中国（畜産・交配のAI）',
    aiTitle: '畜産・交配のAI',
    mood: '淡々と刻む重厚な短調（E Minor）',
    baseMidi: 52, // E3
    isMajor: false,
    conceptBpm: 104,
    leadWave: 'triangle',
    motif: [0, 0, 2, 0, 4, 3, 2, -1],
  },
  {
    id: 'Core D',
    regionLabel: '第4自治区：四国（仮想夢眠のAI）',
    aiTitle: '仮想夢眠のAI',
    mood: '夢のように柔らかい浮遊感の長調（F Major）',
    baseMidi: 53, // F3
    isMajor: true,
    conceptBpm: 92,
    leadWave: 'sine',
    motif: [0, -1, 2, 4, 5, -1, 4, 2],
  },
  {
    id: 'Core E',
    regionLabel: '第5自治区：近畿（完全管理・誘導幸福）',
    aiTitle: '完全管理・誘導幸福',
    mood: '華やかで整いすぎた明るい長調（G Major）',
    baseMidi: 55, // G3
    isMajor: true,
    conceptBpm: 108,
    leadWave: 'triangle',
    motif: [0, 2, 4, 6, 4, -1, 2, 1],
  },
  {
    id: 'Core F',
    regionLabel: '第6自治区：中部（評価・序列化のAI）',
    aiTitle: '評価・序列化のAI',
    mood: '上昇感のある端正な緊張短調（A Minor）',
    baseMidi: 45, // A2
    isMajor: false,
    conceptBpm: 106,
    leadWave: 'triangle',
    motif: [0, 2, 4, 5, 4, 2, 4, -1],
  },
  {
    id: 'Core G',
    regionLabel: '第7自治区：東北（役割固定・忘却のAI）',
    aiTitle: '役割固定・忘却のAI',
    mood: '冷たく静謐な鐘のような短調（B Minor）',
    baseMidi: 47, // B2
    isMajor: false,
    conceptBpm: 90,
    leadWave: 'sine',
    motif: [4, -1, 2, 0, -1, 3, 2, 0],
  },
  {
    id: 'Core H',
    regionLabel: '第8自治区：北海道（予測・事前断罪のAI）',
    aiTitle: '予測・事前断罪のAI',
    mood: '澄み渡る冷徹な広さの短調（C Minor）',
    baseMidi: 48, // C3
    isMajor: false,
    conceptBpm: 102,
    leadWave: 'triangle',
    motif: [0, -1, 4, 3, 2, -1, 4, 0],
  },
  {
    id: 'Core I',
    regionLabel: '第9自治区：関東（意志集約・首都外殻）',
    aiTitle: '意志集約・首都外殻',
    mood: '都市の鼓動と重厚な緊迫の短調（F Minor）',
    baseMidi: 41, // F2
    isMajor: false,
    conceptBpm: 108,
    leadWave: 'triangle',
    motif: [0, 2, 4, 2, 5, 4, 2, 0],
  },
  {
    id: 'Core J',
    regionLabel: '第10自治区：東京（幸福の揺籃）',
    aiTitle: '幸福の揺籃',
    mood: '澄み切って荘麗な祈りの長調（D Major）',
    baseMidi: 50, // D3
    isMajor: true,
    conceptBpm: 102,
    leadWave: 'triangle',
    motif: [0, -1, 4, 5, 6, 4, 2, 0],
  },
];

export const BGM_TRACK_LIST: ReadonlyArray<{
  index: number;
  id: string;
  label: string;
  aiTitle: string;
  mood: string;
  bpm: number;
  leadWave: OscillatorType;
  subWave: OscillatorType;
}> = DISTRICT_THEMES.map((t, index) => ({
  index,
  id: t.id,
  label: t.regionLabel,
  aiTitle: t.aiTitle,
  mood: t.mood,
  bpm: t.conceptBpm,
  leadWave: t.leadWave,
  subWave: 'sine',
}));

function getArrangementLabel(arr: BgmArrangement, isFinalBoss = false): string {
  if (isFinalBoss) return '最終ボス・壮大';
  switch (arr) {
    case 'concept':
      return 'コンセプト主題';
    case 'defense':
      return '防衛戦';
    case 'approach':
      return '拠点接近・高揚';
    case 'assault':
      return '強襲・アップテンポ';
    case 'boss':
      return 'ボス戦・壮大';
  }
}

class ProceduralBGM {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private makeupGain: GainNode | null = null;
  private warmthFilter: BiquadFilterNode | null = null;
  private drumGain: GainNode | null = null;
  private drumFilter: BiquadFilterNode | null = null;
  private timer: number | null = null;
  private step = 0; // 0..63 (4 full musical bars!)
  private activeVoices = 0;
  private readonly MAX_VOICES = 18;

  private theme: DistrictTheme = DISTRICT_THEMES[0];
  private arrangement: BgmArrangement = 'concept';
  private isFinalBoss = false;
  private isLateAssault = false;
  private bpm = 100;
  private volume = 0.6;
  private muted = false;
  private enabled = true;
  private underground = false;
  private userDrumLevel = 0.85;
  private pausedByVisibility = false;
  private playing = false;
  private currentLabel = 'Core A（コンセプト主題）';
  private noiseBuffer: AudioBuffer | null = null;

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.pausedByVisibility = true;
          this.stopScheduler();
        } else {
          this.pausedByVisibility = false;
          if (this.playing && this.enabled && !this.muted) {
            this.startScheduler();
          }
        }
      });
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();

      // Gentle master warmth filter prevents harsh digital edges while keeping melodies clear
      this.warmthFilter = this.ctx.createBiquadFilter();
      this.warmthFilter.type = 'lowpass';
      this.warmthFilter.frequency.value = this.targetFilterHz();
      this.warmthFilter.Q.value = 0.65;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.effectiveMasterGain();

      // Gentle DynamicsCompressor + makeup gain gives loud, rich, clip-free presence
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -16;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 3.5;
      this.compressor.attack.value = 0.008;
      this.compressor.release.value = 0.14;

      this.makeupGain = this.ctx.createGain();
      this.makeupGain.gain.value = 1.65;

      // Dedicated filtered drum bus so percussion sounds crisp and warm, never harsh static
      this.drumFilter = this.ctx.createBiquadFilter();
      this.drumFilter.type = 'lowpass';
      this.drumFilter.frequency.value = 4200;
      this.drumFilter.Q.value = 0.6;

      this.drumGain = this.ctx.createGain();
      this.drumGain.gain.value = this.effectiveDrumGain();

      this.drumGain.connect(this.drumFilter);
      this.drumFilter.connect(this.warmthFilter);
      this.warmthFilter.connect(this.masterGain);
      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.makeupGain);
      this.makeupGain.connect(this.ctx.destination);

      const len = Math.floor(this.ctx.sampleRate * 0.14);
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private targetFilterHz(): number {
    if (this.underground) return 750;
    switch (this.arrangement) {
      case 'concept':
        return 3200;
      case 'defense':
        return 2900;
      case 'approach':
        return 4400;
      case 'assault':
        return 4200;
      case 'boss':
        return 4000;
    }
  }

  private effectiveMasterGain(): number {
    if (!this.enabled || this.muted) return 0;
    return Math.max(0, Math.min(1, this.volume)) * 1.4;
  }

  private effectiveDrumGain(): number {
    const phaseMul =
      this.arrangement === 'concept'
        ? 0.45
        : this.arrangement === 'defense'
        ? 0.95
        : this.arrangement === 'approach'
        ? 0.85
        : this.arrangement === 'assault'
        ? 1.05
        : 1.1;
    const ugMul = this.underground ? 0.35 : 1.0;
    return phaseMul * ugMul * this.userDrumLevel;
  }

  private computeBpm(): number {
    switch (this.arrangement) {
      case 'concept':
        return this.theme.conceptBpm; // ~90-108 BPM calm
      case 'defense':
        return 116; // grounded marching resolve
      case 'approach':
        return 130; // bright adventurous lift
      case 'assault':
        return this.isLateAssault ? 152 : 144; // exhilarating high tempo!
      case 'boss':
        return this.isFinalBoss ? 132 : 126; // massive stately epic weight
    }
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && this.playing && !this.pausedByVisibility) {
      this.startScheduler();
    }
  }

  public setSettings(enabled: boolean, volume: number, muted: boolean): void {
    this.enabled = enabled;
    this.volume = Math.max(0, Math.min(1, volume));
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.effectiveMasterGain(), this.ctx.currentTime, 0.05);
    }
    if (!enabled || muted) {
      this.stopScheduler();
    } else if (this.playing && !this.pausedByVisibility && this.ctx) {
      this.startScheduler();
    }
  }

  public setDrumLevel(level: number): void {
    this.userDrumLevel = Math.max(0, Math.min(1.5, level));
    if (this.drumGain && this.ctx) {
      this.drumGain.gain.setTargetAtTime(this.effectiveDrumGain(), this.ctx.currentTime, 0.08);
    }
  }

  public getDrumLevel(): number {
    return this.userDrumLevel;
  }

  public isUnderground(): boolean {
    return this.underground;
  }

  public setUnderground(isUnderground: boolean): void {
    this.underground = isUnderground;
    if (this.warmthFilter && this.ctx) {
      this.warmthFilter.frequency.setTargetAtTime(this.targetFilterHz(), this.ctx.currentTime, 0.14);
    }
    if (this.drumGain && this.ctx) {
      this.drumGain.gain.setTargetAtTime(this.effectiveDrumGain(), this.ctx.currentTime, 0.12);
    }
  }

  public getTrackLabel(): string {
    return this.currentLabel;
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  private applyState(
    theme: DistrictTheme,
    arrangement: BgmArrangement,
    isFinalBoss = false,
    isLateAssault = false
  ): void {
    this.theme = theme;
    this.arrangement = arrangement;
    this.isFinalBoss = isFinalBoss;
    this.isLateAssault = isLateAssault;
    this.bpm = this.computeBpm();
    this.currentLabel = `${theme.id}（${getArrangementLabel(arrangement, isFinalBoss)}）`;
    if (this.warmthFilter && this.ctx) {
      this.warmthFilter.frequency.setTargetAtTime(this.targetFilterHz(), this.ctx.currentTime, 0.12);
    }
    if (this.drumGain && this.ctx) {
      this.drumGain.gain.setTargetAtTime(this.effectiveDrumGain(), this.ctx.currentTime, 0.1);
    }
  }

  public previewTrack(
    trackIndex: number,
    underground = false,
    arrangement: BgmArrangement = 'concept'
  ): void {
    const safeIdx = Math.max(0, Math.min(DISTRICT_THEMES.length - 1, trackIndex));
    const theme = DISTRICT_THEMES[safeIdx];
    this.underground = underground;
    this.applyState(theme, arrangement, safeIdx === 9 && arrangement === 'boss', false);
    this.step = 0;
    this.playing = true;
    this.enabled = true;
    this.muted = false;
    const ctx = this.ensureContext();
    if (this.masterGain && ctx) {
      this.masterGain.gain.setTargetAtTime(this.effectiveMasterGain(), ctx.currentTime, 0.03);
    }
    if (this.warmthFilter && ctx) {
      this.warmthFilter.frequency.setTargetAtTime(this.targetFilterHz(), ctx.currentTime, 0.06);
    }
    if (this.drumGain && ctx) {
      this.drumGain.gain.setTargetAtTime(this.effectiveDrumGain(), ctx.currentTime, 0.06);
    }
    if (ctx && !this.pausedByVisibility) {
      this.startScheduler();
    }
  }

  public playStage(stageId: number): void {
    const region = getRegionForStage(stageId);
    const phase = getStagePhaseInfo(stageId);
    const ep = phase.episodeInRegion;
    const theme = DISTRICT_THEMES[region.bgmCoreIndex] || DISTRICT_THEMES[0];

    let arrangement: BgmArrangement = 'concept';
    if (ep === 10) arrangement = 'boss';
    else if (ep >= 6) arrangement = 'assault';
    else if (ep >= 4) arrangement = 'approach';
    else if (ep === 3) arrangement = 'defense';
    else arrangement = 'concept';

    this.applyState(theme, arrangement, stageId === 100, ep >= 8 && ep <= 9);
    this.step = 0;
    this.playing = true;
    const ctx = this.ensureContext();
    if (this.masterGain && ctx) {
      this.masterGain.gain.setTargetAtTime(this.effectiveMasterGain(), ctx.currentTime, 0.03);
    }
    if (this.warmthFilter && ctx) {
      this.warmthFilter.frequency.setTargetAtTime(this.targetFilterHz(), ctx.currentTime, 0.08);
    }
    if (this.drumGain && ctx) {
      this.drumGain.gain.setTargetAtTime(this.effectiveDrumGain(), ctx.currentTime, 0.08);
    }
    if (ctx && this.enabled && !this.muted && !this.pausedByVisibility) {
      this.startScheduler();
    }
  }

  public stop(): void {
    this.playing = false;
    this.stopScheduler();
  }

  private stopScheduler(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  private startScheduler(): void {
    this.stopScheduler();
    const stepMs = Math.max(76, Math.round((60 / this.bpm / 4) * 1000));
    this.tick();
    this.timer = window.setInterval(() => this.tick(), stepMs);
  }

  private playVoice(
    midi: number,
    wave: OscillatorType,
    dur: number,
    gainPeak: number,
    attack = 0.02,
    toDrums = false,
    pitchDropTo?: number
  ): void {
    if (!this.ctx || !this.warmthFilter || !this.drumGain) return;
    if (this.activeVoices >= this.MAX_VOICES) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = wave;
    const startHz = midiToHz(midi);
    osc.frequency.setValueAtTime(startHz, now);
    if (pitchDropTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(36, pitchDropTo), now + Math.min(dur, 0.18));
    }

    const safePeak = Math.max(0.002, Math.min(0.65, gainPeak * 1.45));
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(safePeak, now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(g);
    g.connect(toDrums ? this.drumGain : this.warmthFilter);
    this.activeVoices++;
    osc.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      osc.disconnect();
      g.disconnect();
    };
    osc.start(now);
    osc.stop(now + dur + 0.04);
  }

  private playSoftPerc(dur: number, gainPeak: number, centerHz = 2200, q = 0.9): void {
    if (!this.ctx || !this.noiseBuffer || !this.drumGain) return;
    if (this.activeVoices >= this.MAX_VOICES) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = centerHz;
    bp.Q.value = q;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(Math.min(0.5, gainPeak * 1.35), now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.drumGain);
    this.activeVoices++;
    src.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      src.disconnect();
      bp.disconnect();
      g.disconnect();
    };
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  private playDrumKick(startHz: number, endHz: number, dur: number, peak: number): void {
    if (!this.ctx || !this.drumGain) return;
    if (this.activeVoices >= this.MAX_VOICES) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(32, endHz), now + dur * 0.8);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(Math.min(0.7, peak * 1.45), now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(this.drumGain);
    this.activeVoices++;
    osc.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      osc.disconnect();
      g.disconnect();
    };
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  private playPadTriad(triad: [number, number, number], barDur: number, gainPeak: number, attack = 0.12, octaveUp = 1, includeHighOct = false): void {
    const { baseMidi, isMajor } = this.theme;
    for (let i = 0; i < 3; i++) {
      const m = scaleMidi(baseMidi, isMajor, triad[i], octaveUp);
      this.playVoice(m, i === 0 ? 'triangle' : 'sine', barDur, gainPeak, attack);
    }
    if (includeHighOct) {
      this.playVoice(scaleMidi(baseMidi, isMajor, triad[0], octaveUp + 1), 'sine', barDur, gainPeak * 0.85, attack * 1.4);
    }
  }

  private tick(): void {
    if (!this.playing || !this.enabled || this.muted || this.pausedByVisibility || !this.ctx) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
      return;
    }
    if (this.ctx.state !== 'running') return;

    const totalStep = this.step % 64; // 4 full bars!
    const bar = Math.floor(totalStep / 16); // 0..3
    const s = totalStep % 16; // 0..15 within bar
    const stepSec = Math.max(0.072, 60 / this.bpm / 4);

    switch (this.arrangement) {
      case 'concept':
        this.tickConcept(bar, s, stepSec);
        break;
      case 'defense':
        this.tickDefense(bar, s, stepSec);
        break;
      case 'approach':
        this.tickApproach(bar, s, stepSec);
        break;
      case 'assault':
        this.tickAssault(bar, s, stepSec);
        break;
      case 'boss':
        this.tickBoss(bar, s, stepSec);
        break;
    }

    this.step++;
  }

  // 1〜2話: 穏やかで雰囲気のあるコンセプト主題（原曲）
  private tickConcept(bar: number, s: number, stepSec: number): void {
    const { baseMidi, isMajor, leadWave, motif } = this.theme;
    const prog = isMajor ? [0, 5, 3, 4] : [0, 5, 2, 4];
    const triad = safeTriadDegrees(isMajor, prog[bar]);

    if (s === 0) {
      this.playPadTriad(triad, stepSec * 15.2, 0.068, 0.24, 1);
      // Warm deep root bass note breathing gently
      this.playVoice(scaleMidi(baseMidi, isMajor, triad[0], 0), 'sine', stepSec * 12, 0.22, 0.08);
    }

    // Softly pulse the 5th in the middle of the bar
    if (s === 8) {
      this.playVoice(scaleMidi(baseMidi, isMajor, triad[2], 0), 'sine', stepSec * 6.5, 0.14, 0.06);
    }

    // District signature motif sung clearly across bars 0/2, gentle answering phrase on bars 1/3
    if (s % 2 === 0) {
      const mIdx = s / 2;
      if (bar === 0 || bar === 2) {
        const deg = motif[mIdx];
        if (deg >= 0) {
          this.playVoice(scaleMidi(baseMidi, isMajor, deg, 2), leadWave, stepSec * 2.8, 0.18, 0.025);
        }
      } else {
        // Gentle diatonic answer following the active chord tones
        const ans = [triad[2], -1, triad[1], triad[0], triad[1], -1, triad[2], -1][mIdx];
        if (ans >= 0) {
          this.playVoice(scaleMidi(baseMidi, isMajor, ans, 2), 'sine', stepSec * 2.6, 0.14, 0.03);
        }
      }
    }

    // Minimal gentle pulse percussion
    if (s === 0) this.playDrumKick(92, 48, 0.16, 0.22);
    if (s === 8) this.playSoftPerc(0.05, 0.06, 1500, 1.2);
  }

  // 3話: 防衛戦 — 堅牢で覚悟のある行進ビート＆持続和音（コンセプト旋律は添える程度）
  private tickDefense(bar: number, s: number, stepSec: number): void {
    const { baseMidi, isMajor, motif } = this.theme;
    // Grounded siege progression anchoring solidly on tonic
    const prog = isMajor ? [0, 0, 3, 4] : [0, 2, 3, 4];
    const triad = safeTriadDegrees(isMajor, prog[bar]);

    // Heavy sustained fortress low-brass chord
    if (s === 0) {
      this.playPadTriad(triad, stepSec * 14.5, 0.088, 0.09, 1);
      // Firm octave tonic/root anchor
      this.playVoice(scaleMidi(baseMidi, isMajor, triad[0], -1), 'sine', stepSec * 7.5, 0.24, 0.03);
    }

    // Steady rhythmic fortress bass pulse (unmistakably grounded & tense)
    if (s % 4 === 0) {
      const bassDeg = s === 8 ? triad[2] - 7 : triad[0];
      this.playVoice(scaleMidi(baseMidi, isMajor, bassDeg, 0), 'triangle', stepSec * 3.1, 0.23, 0.014);
    } else if (s % 2 === 0) {
      this.playVoice(scaleMidi(baseMidi, isMajor, triad[0], 0), 'sine', stepSec * 1.3, 0.12, 0.01);
    }

    // Defensive staccato mid-chord pulse on beats 2 & 4
    if (s === 4 || s === 12) {
      this.playVoice(scaleMidi(baseMidi, isMajor, triad[0], 1), 'triangle', stepSec * 1.5, 0.09, 0.012);
      this.playVoice(scaleMidi(baseMidi, isMajor, triad[2], 1), 'triangle', stepSec * 1.5, 0.08, 0.012);
    }

    // Heroic resolute defense melody (bars 0 & 2), subtly echoing district motif on bar 3
    if (bar === 0 || bar === 2) {
      const defLine = [triad[0], -1, triad[0], -1, triad[2], -1, triad[1], -1, triad[2], -1, triad[0], -1, triad[1], -1, triad[0], -1];
      const deg = defLine[s];
      if (deg !== -1) {
        this.playVoice(scaleMidi(baseMidi, isMajor, deg, 2), 'triangle', stepSec * 2.2, 0.19, 0.018);
      }
    } else if (bar === 1) {
      const holdLine = [triad[2], -1, -1, -1, triad[1], -1, triad[2], -1, triad[0] + 7, -1, -1, -1, triad[2], -1, -1, -1];
      const deg = holdLine[s];
      if (deg !== -1) {
        this.playVoice(scaleMidi(baseMidi, isMajor, deg, 2), 'triangle', stepSec * 3.2, 0.2, 0.02);
      }
    } else if (s % 2 === 0) {
      // Subtle hint of district motif folded cleanly inside bar 3
      const deg = motif[s / 2];
      if (deg >= 0) {
        this.playVoice(scaleMidi(baseMidi, isMajor, deg, 2), 'sine', stepSec * 2.0, 0.16, 0.02);
      }
    }

    // Unmistakable marching siege drums (strong 1-2-3-4 gravity!)
    if (s === 0 || s === 8) {
      this.playDrumKick(104, 46, 0.2, 0.38);
    } else if (s === 10) {
      this.playDrumKick(96, 48, 0.14, 0.26);
    }
    if (s === 4 || s === 12) {
      this.playSoftPerc(0.11, 0.22, 1650, 0.85);
      this.playDrumKick(150, 88, 0.09, 0.18); // low snare body
    }
    if (s % 2 === 1) {
      this.playSoftPerc(0.032, 0.06, 2600, 1.4);
    }
  }

  // 4〜5話: 拠点接近 — 明るくワクワクする高揚感のある冒険アレンジ
  private tickApproach(bar: number, s: number, stepSec: number): void {
    const { baseMidi, isMajor } = this.theme;
    // Always uplift to a heroic, optimistic progression!
    const useMajorScale = true;
    const tonicMidi = isMajor ? baseMidi : baseMidi + 3; // relative major lift for minor districts!
    const prog = [0, 4, 5, 3]; // Classic uplifting I - V - vi - IV!
    const triad = safeTriadDegrees(useMajorScale, prog[bar]);

    // Sparkling buoyant 8th-note adventure arpeggio
    if (s % 2 === 0) {
      const arpSeq = [triad[0], triad[1], triad[2], triad[0] + 7, triad[2], triad[1], triad[2], triad[0] + 7];
      const deg = arpSeq[s / 2];
      this.playVoice(scaleMidi(tonicMidi, true, deg, 1), 'triangle', stepSec * 1.6, 0.11, 0.01);
    }

    // Bouncy upbeat bassline (galloping forward energy!)
    if (s === 0 || s === 6 || s === 8 || s === 14) {
      const bDeg = s === 6 || s === 14 ? triad[2] - 7 : triad[0];
      this.playVoice(scaleMidi(tonicMidi, true, bDeg, 0), 'triangle', stepSec * 2.0, 0.22, 0.012);
    }

    // Exciting soaring melody (district motif quoted briefly on bar 2!)
    const melodyBars: number[][] = [
      [0, -1, 2, -1, 4, -1, 4, 5, 4, -1, 2, -1, 1, -1, -1, -1],
      [4, -1, 5, -1, 7, -1, 5, -1, 4, -1, 2, -1, 4, -1, -1, -1],
      [
        this.theme.motif[0], -1, this.theme.motif[1], -1,
        this.theme.motif[2], -1, this.theme.motif[3], -1,
        this.theme.motif[4], -1, this.theme.motif[5], -1,
        this.theme.motif[6], -1, this.theme.motif[7], -1,
      ],
      [5, -1, 4, -1, 2, -1, 4, -1, 7, -1, -1, -1, 4, -1, -1, -1],
    ];
    const mDeg = melodyBars[bar][s];
    if (mDeg >= 0) {
      this.playVoice(scaleMidi(tonicMidi, true, mDeg, 2), 'triangle', stepSec * 2.1, 0.2, 0.014);
      if (bar === 3 && s === 8) {
        // Uplifting octave sparkle peak
        this.playVoice(scaleMidi(tonicMidi, true, mDeg, 3), 'sine', stepSec * 3.2, 0.12, 0.02);
      }
    }

    // Forward-moving crisp adventure drums
    if (s === 0 || s === 6 || s === 8) this.playDrumKick(118, 52, 0.13, 0.28);
    if (s === 4 || s === 12) this.playSoftPerc(0.085, 0.17, 2200, 1.0);
    if (s % 2 === 0) this.playSoftPerc(0.028, 0.065, 3100, 1.4);
  }

  // 6〜9話: 強襲 — 白熱のアップテンポ・疾走バトル曲（コンセプト旋律はフックで軽く添える）
  private tickAssault(bar: number, s: number, stepSec: number): void {
    const { baseMidi, isMajor, motif } = this.theme;
    // Urgent driving action progression (i - VI - III - VII in minor, vi - IV - I - V in major)
    const prog = isMajor ? [5, 3, 0, 4] : [0, 5, 2, 6];
    const triad = safeTriadDegrees(isMajor, prog[bar]);

    // Rapid driving 8th-note bassline (pure momentum!)
    if (s % 2 === 0) {
      const octShift = s % 4 === 2 ? 1 : 0;
      this.playVoice(scaleMidi(baseMidi, isMajor, triad[0], octShift), 'triangle', stepSec * 1.45, 0.22, 0.008);
    }

    // Energetic rhythmic chord stabs on off-beats
    if (s === 0 || s === 3 || s === 6 || s === 12) {
      this.playVoice(scaleMidi(baseMidi, isMajor, triad[0], 1), 'triangle', stepSec * 1.2, 0.09, 0.008);
      this.playVoice(scaleMidi(baseMidi, isMajor, triad[2], 1), 'triangle', stepSec * 1.2, 0.085, 0.008);
    }

    // High-energy rushing combat melody
    const leadPatterns: number[][] = [
      [triad[0] + 7, -1, triad[2], triad[0] + 7, triad[1] + 7, -1, triad[2], -1, triad[0] + 7, -1, triad[2], triad[1], triad[0], -1, triad[2], -1],
      [triad[2], -1, triad[0] + 7, -1, triad[1] + 7, -1, triad[2] + 7, -1, triad[0] + 7, -1, triad[2], -1, triad[1], -1, triad[0], -1],
      [
        motif[0], -1, motif[1], -1, motif[2], -1, motif[3], -1,
        motif[4], -1, motif[5], -1, motif[6], -1, motif[7], -1,
      ],
      [triad[0], triad[2], triad[0] + 7, -1, triad[1] + 7, -1, triad[2] + 7, -1, triad[0] + 7, -1, triad[2], -1, triad[1], triad[2], triad[0] + 7, -1],
    ];
    const deg = leadPatterns[bar][s];
    if (deg >= 0) {
      this.playVoice(scaleMidi(baseMidi, isMajor, deg, 2), 'triangle', stepSec * 1.5, 0.21, 0.01);
    }

    // High-energy punchy combat drums (four-on-the-floor drive!)
    if (s % 4 === 0 || (this.isLateAssault && s === 14)) {
      this.playDrumKick(126, 48, 0.13, 0.34);
    }
    if (s === 4 || s === 12) {
      this.playSoftPerc(0.08, 0.22, 2100, 0.9);
    }
    if (s % 2 === 1) {
      this.playSoftPerc(0.025, 0.065, 3200, 1.5);
    }
  }

  // 10話: ボス戦 — 圧倒的に壮大な決戦オーケストラ・シンセ（コンセプト旋律は気高い主題として挿入）
  private tickBoss(bar: number, s: number, stepSec: number): void {
    const { baseMidi, isMajor, motif } = this.theme;
    // Wide epic 4-bar harmonic arc (always grand, completely consonant!)
    const prog = isMajor ? [0, 4, 5, 3] : [0, 5, 2, 6];
    const triad = safeTriadDegrees(isMajor, prog[bar]);

    // 1) Massive lush orchestral pad/choir chord swell across the full bar
    if (s === 0) {
      this.playPadTriad(triad, stepSec * 15.8, 0.105, 0.16, 1, this.isFinalBoss || bar >= 2);
      // Monumental double-octave sub-bass swell
      this.playVoice(scaleMidi(baseMidi, isMajor, triad[0], -1), 'sine', stepSec * 15, 0.26, 0.06);
      this.playVoice(scaleMidi(baseMidi, isMajor, triad[0], 0), 'triangle', stepSec * 14, 0.2, 0.05);
      // Stage 100 celestial fifth shimmer (pure consonance on root!)
      if (this.isFinalBoss) {
        this.playVoice(scaleMidi(baseMidi, isMajor, triad[2], 2), 'sine', stepSec * 14, 0.065, 0.22);
      }
    }

    // 2) Rolling heroic bass ostinato driving beneath the choir
    if (s === 8) {
      this.playVoice(scaleMidi(baseMidi, isMajor, triad[2], -1), 'sine', stepSec * 7.2, 0.22, 0.04);
      this.playVoice(scaleMidi(baseMidi, isMajor, triad[0], 0), 'triangle', stepSec * 6.5, 0.17, 0.03);
    }
    if (s === 4 || s === 12) {
      this.playVoice(scaleMidi(baseMidi, isMajor, triad[0], 0), 'triangle', stepSec * 2.5, 0.14, 0.02);
    }

    // 3) Sweeping harp/celesta-like soaring arpeggio (builds immense scale on bars 1-3)
    const arpStep = bar === 0 ? s % 4 === 0 : s % 2 === 0;
    if (arpStep) {
      const arpNotes = [triad[0], triad[1], triad[2], triad[0] + 7, triad[2], triad[1]];
      const aDeg = arpNotes[(bar * 4 + Math.floor(s / 2)) % arpNotes.length];
      this.playVoice(
        scaleMidi(baseMidi, isMajor, aDeg, 2),
        'sine',
        stepSec * 2.4,
        bar >= 2 ? 0.095 : 0.075,
        0.015
      );
    }

    // 4) Soaring dramatic boss melody (pure octave double — ZERO parallel-5th dissonance!)
    const bossMelodies: number[][] = [
      // Bar 0: Noble fanfare rise
      [triad[0], -1, -1, -1, triad[2], -1, -1, -1, triad[0] + 7, -1, -1, -1, triad[2], -1, triad[1], -1],
      // Bar 1: Sweeping climax arch
      [triad[1], -1, triad[2], -1, triad[0] + 7, -1, -1, -1, triad[1] + 7, -1, triad[0] + 7, -1, triad[2], -1, -1, -1],
      // Bar 2: District motif reborn as a grand anthem
      [
        motif[0], -1, motif[1], -1, motif[2], -1, motif[3], -1,
        motif[4], -1, motif[5], -1, motif[6], -1, motif[7], -1,
      ],
      // Bar 3: Dramatic resolve preparing the loop back to Bar 0
      [triad[2], -1, -1, -1, triad[0] + 7, -1, -1, -1, triad[2], -1, triad[1], -1, triad[0], -1, -1, -1],
    ];
    const bDeg = bossMelodies[bar][s];
    if (bDeg >= 0) {
      const mainMidi = scaleMidi(baseMidi, isMajor, bDeg, 2);
      this.playVoice(mainMidi, 'triangle', stepSec * 3.8, 0.22, 0.025);
      // Warm lower-octave brass double (pure consonant octave!)
      this.playVoice(mainMidi - 12, 'triangle', stepSec * 3.8, 0.14, 0.03);
    }

    // 5) Cinematic timpani & orchestral snare crescendo
    if (s === 0 || s === 6 || s === 8) {
      this.playDrumKick(92, 40, 0.26, 0.4); // deep timpani boom
    }
    if (s === 12) {
      this.playSoftPerc(0.14, 0.22, 1600, 0.8);
      this.playDrumKick(96, 42, 0.22, 0.34);
    }
    if (bar === 3 && (s === 14 || s === 15)) {
      this.playDrumKick(100, 44, 0.14, 0.26); // dramatic turnaround timpani roll
    }
    if (s % 4 === 2) {
      this.playSoftPerc(0.038, 0.06, 2200, 1.2);
    }
  }
}

export const bgmFX = new ProceduralBGM();
