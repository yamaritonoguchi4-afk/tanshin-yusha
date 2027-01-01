import {
  BGM_50_TRACKS,
  BgmScaleKind,
  BgmSlotKind,
  BgmTrackDef,
  getBgmTrackByStage,
} from './bgmTracks';

export { BGM_50_TRACKS };
export type { BgmTrackDef, BgmSlotKind };

export type BgmArrangement = 'concept' | 'defense' | 'approach' | 'assault' | 'boss';

export interface BgmArrangementMeta {
  id: BgmArrangement;
  label: string;
  stageRange: string;
  detail: string;
}

export const BGM_ARRANGEMENT_LIST: ReadonlyArray<BgmArrangementMeta> = [
  { id: 'concept', label: '潜入・コンセプト', stageRange: '1〜2話', detail: '各自治区の独立コンセプト楽曲（10曲）' },
  { id: 'defense', label: '防衛戦', stageRange: '3話', detail: '各自治区の独立防衛楽曲（10曲）' },
  { id: 'approach', label: '拠点接近（高揚）', stageRange: '4〜5話', detail: '各自治区の独立・高揚アプローチ楽曲（10曲）' },
  { id: 'assault', label: '強襲（アップテンポ）', stageRange: '6〜9話', detail: '各自治区の独立強襲楽曲（10曲）' },
  { id: 'boss', label: 'ボス決戦（壮大）', stageRange: '10話', detail: '各自治区の独立ボス決戦楽曲（10曲）' },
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
}> = Array.from({ length: 10 }, (_, idx) => {
  const first = BGM_50_TRACKS[idx * 5];
  return {
    index: idx,
    id: `第${idx + 1}自治区`,
    label: first.districtName,
    aiTitle: first.title,
    mood: first.mood,
    bpm: first.bpm,
    leadWave: first.leadWave,
    subWave: first.padWave,
  };
});

// Strictly consonant diatonic & modal scales (zero tritone/minor-2nd clashes)
const SCALES: Record<BgmScaleKind, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  ryukyu: [0, 4, 5, 7, 11, 12, 16], // Lush warm Okinawan/Ryukyu tones (0-4-5-7-11)
  pent_maj: [0, 2, 4, 7, 9, 12, 14],
  pent_min: [0, 3, 5, 7, 10, 12, 15],
};

// Always map chord progression degrees strictly onto standard major/minor so harmony is rock-solid
const CHORD_MAJOR = [0, 2, 4, 5, 7, 9, 11];
const CHORD_MINOR = [0, 2, 3, 5, 7, 8, 10];

function chordMidi(rootMidi: number, isMajor: boolean, degree: number, octOffset = 0): number {
  const s = isMajor ? CHORD_MAJOR : CHORD_MINOR;
  const wrapped = ((degree % 7) + 7) % 7;
  const oct = Math.floor(degree / 7) + octOffset;
  return rootMidi + oct * 12 + s[wrapped];
}

function safeTriad(isMajor: boolean, deg: number): [number, number, number] {
  const d = ((deg % 7) + 7) % 7;
  if (isMajor && d === 6) return [4, 6, 8]; // avoid dim chord
  if (!isMajor && d === 1) return [5, 7, 9]; // avoid dim chord
  return [d, d + 2, d + 4];
}

function melodyMidi(track: BgmTrackDef, degree: number, octOffset = 0): number {
  const s = SCALES[track.scale];
  const wrapped = ((degree % 7) + 7) % 7;
  const oct = Math.floor(degree / 7) + octOffset;
  return track.rootMidi + oct * 12 + s[wrapped];
}

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

class ProceduralBGM {
  private ctx: AudioContext | null = null;
  private dryGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbSendGain: GainNode | null = null;
  private warmthFilter: BiquadFilterNode | null = null;
  private drumGain: GainNode | null = null;
  private drumFilter: BiquadFilterNode | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private makeupGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Lookahead scheduler state (hardware AudioContext clock = ZERO jitter!)
  private timer: number | null = null;
  private nextStepTime = 0;
  private currentStep = 0; // 0..31 (4 bars × 8 eighth-notes per bar)
  private activeVoices = 0;
  private readonly MAX_VOICES = 32;
  private readonly LOOKAHEAD_SEC = 0.16;
  private readonly POLL_MS = 35;

  private track: BgmTrackDef = BGM_50_TRACKS[0];
  private tempoScale = 1.0;
  private volume = 0.7;
  private muted = false;
  private enabled = true;
  private underground = false;
  private userDrumLevel = 0.85;
  private pausedByVisibility = false;
  private playing = false;
  private currentLabel = BGM_50_TRACKS[0].title;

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

  private buildReverbImpulse(ctx: AudioContext, durationSec = 1.45, decay = 2.6): AudioBuffer {
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * durationSec);
    const impulse = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.pow(1 - t, decay);
        const white = (Math.random() * 2 - 1) * env;
        // Soft low-pass smoothing on the impulse prevents metallic hiss
        lp = lp * 0.72 + white * 0.28;
        data[i] = lp;
      }
    }
    return impulse;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();

      this.dryGain = this.ctx.createGain();
      this.dryGain.gain.value = 0.92;

      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.buildReverbImpulse(this.ctx, 1.5, 2.7);

      this.reverbSendGain = this.ctx.createGain();
      this.reverbSendGain.gain.value = this.track.reverbSend;

      this.warmthFilter = this.ctx.createBiquadFilter();
      this.warmthFilter.type = 'lowpass';
      this.warmthFilter.frequency.value = this.targetFilterHz();
      this.warmthFilter.Q.value = 0.6;

      this.drumFilter = this.ctx.createBiquadFilter();
      this.drumFilter.type = 'lowpass';
      this.drumFilter.frequency.value = 4000;
      this.drumFilter.Q.value = 0.6;

      this.drumGain = this.ctx.createGain();
      this.drumGain.gain.value = this.effectiveDrumGain();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.effectiveMasterGain();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -16;
      this.compressor.knee.value = 20;
      this.compressor.ratio.value = 3.5;
      this.compressor.attack.value = 0.01;
      this.compressor.release.value = 0.16;

      this.makeupGain = this.ctx.createGain();
      this.makeupGain.gain.value = 1.65;

      // Signal routing:
      // Melodic bus -> dry + warm reverb send -> warmthFilter -> master -> compressor -> makeup -> destination
      this.dryGain.connect(this.warmthFilter);
      this.reverbSendGain.connect(this.reverbNode);
      this.reverbNode.connect(this.warmthFilter);

      this.drumGain.connect(this.drumFilter);
      this.drumFilter.connect(this.warmthFilter);

      this.warmthFilter.connect(this.masterGain);
      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.makeupGain);
      this.makeupGain.connect(this.ctx.destination);

      const nLen = Math.floor(this.ctx.sampleRate * 0.14);
      this.noiseBuffer = this.ctx.createBuffer(1, nLen, this.ctx.sampleRate);
      const nd = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < nLen; i++) {
        nd[i] = Math.random() * 2 - 1;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private targetFilterHz(): number {
    if (this.underground) return 750;
    return this.track.filterHz;
  }

  private effectiveMasterGain(): number {
    if (!this.enabled || this.muted) return 0;
    return Math.max(0, Math.min(1, this.volume)) * 1.35;
  }

  private effectiveDrumGain(): number {
    const ugMul = this.underground ? 0.35 : 1.0;
    const tempoMul = this.tempoScale < 0.95 ? 0.85 : 1.0;
    return ugMul * tempoMul * this.userDrumLevel;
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

  public getCurrentTrackId(): string {
    return this.track.id;
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  private activateTrack(track: BgmTrackDef, tempoScale: number, label: string): void {
    this.track = track;
    this.tempoScale = tempoScale;
    this.currentLabel = label;
    this.currentStep = 0;
    this.playing = true;
    const ctx = this.ensureContext();
    if (ctx) {
      if (this.masterGain) {
        this.masterGain.gain.setTargetAtTime(this.effectiveMasterGain(), ctx.currentTime, 0.04);
      }
      if (this.warmthFilter) {
        this.warmthFilter.frequency.setTargetAtTime(this.targetFilterHz(), ctx.currentTime, 0.08);
      }
      if (this.reverbSendGain) {
        this.reverbSendGain.gain.setTargetAtTime(track.reverbSend, ctx.currentTime, 0.08);
      }
      if (this.drumGain) {
        this.drumGain.gain.setTargetAtTime(this.effectiveDrumGain(), ctx.currentTime, 0.08);
      }
      if (this.enabled && !this.muted && !this.pausedByVisibility) {
        this.startScheduler();
      }
    }
  }

  public previewTrackById(trackId: string, underground = false, tempoScale = 1.0): void {
    const found = BGM_50_TRACKS.find((t) => t.id === trackId) || BGM_50_TRACKS[0];
    this.underground = underground;
    this.enabled = true;
    this.muted = false;
    this.activateTrack(found, tempoScale, `${found.title}（${found.roleLabel}）`);
  }

  // Backward-compatible preview helper (used by BaseHubModal)
  public previewTrack(
    districtIndex: number,
    underground = false,
    arrangement: BgmArrangement = 'concept'
  ): void {
    const safeDist = Math.max(0, Math.min(9, districtIndex));
    const slot =
      arrangement === 'defense'
        ? 2
        : arrangement === 'approach'
        ? 3
        : arrangement === 'assault'
        ? 4
        : arrangement === 'boss'
        ? 5
        : 1;
    const track = BGM_50_TRACKS[safeDist * 5 + (slot - 1)] || BGM_50_TRACKS[0];
    this.underground = underground;
    this.enabled = true;
    this.muted = false;
    this.activateTrack(track, 1.0, `${track.title}（${track.roleLabel}）`);
  }

  public playStage(stageId: number): void {
    const { track, tempoScale, variantNote } = getBgmTrackByStage(stageId);
    this.activateTrack(track, tempoScale, `${track.title}（${variantNote}）`);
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
    const ctx = this.ctx;
    if (!ctx) return;
    this.nextStepTime = ctx.currentTime + 0.04;
    this.pumpSchedule();
    this.timer = window.setInterval(() => this.pumpSchedule(), this.POLL_MS);
  }

  private eighthDurationSec(): number {
    const bpm = Math.max(68, this.track.bpm * this.tempoScale);
    return 60 / bpm / 2; // 8 eighth-notes per 4/4 bar
  }

  private pumpSchedule(): void {
    if (!this.playing || !this.enabled || this.muted || this.pausedByVisibility || !this.ctx) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
      return;
    }
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    // Recover cleanly if tab resumed after pause
    if (this.nextStepTime < now - 0.15) {
      this.nextStepTime = now + 0.04;
    }

    const stepDur = this.eighthDurationSec();
    while (this.nextStepTime < now + this.LOOKAHEAD_SEC) {
      this.scheduleStep(this.currentStep, this.nextStepTime, stepDur);
      this.nextStepTime += stepDur;
      this.currentStep = (this.currentStep + 1) % 32; // 4 bars × 8 eighth-notes
    }
  }

  private scheduleNote(
    when: number,
    midi: number,
    wave: OscillatorType,
    dur: number,
    gainPeak: number,
    attack = 0.025,
    release = 0.16,
    detuneCents = 0,
    sendReverb = true
  ): void {
    if (!this.ctx || !this.dryGain || !this.reverbSendGain) return;
    if (this.activeVoices >= this.MAX_VOICES) return;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(midiToHz(midi), when);
    if (detuneCents !== 0) {
      osc.detune.setValueAtTime(detuneCents, when);
    }

    const safeAtk = Math.min(attack, dur * 0.35);
    const totalDur = Math.max(0.06, dur + release);
    const peak = Math.max(0.002, Math.min(0.45, gainPeak));

    // Smooth ADSR envelope: zero clicks, zero abrupt chop-offs!
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(peak, when + safeAtk);
    g.gain.setValueAtTime(peak * 0.88, when + Math.max(safeAtk, dur * 0.72));
    g.gain.exponentialRampToValueAtTime(0.0001, when + totalDur);

    osc.connect(g);
    g.connect(this.dryGain);
    if (sendReverb) {
      g.connect(this.reverbSendGain);
    }

    this.activeVoices++;
    osc.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      osc.disconnect();
      g.disconnect();
    };
    osc.start(when);
    osc.stop(when + totalDur + 0.03);
  }

  private scheduleKick(when: number, startHz: number, endHz: number, dur: number, peak: number): void {
    if (!this.ctx || !this.drumGain) return;
    if (this.activeVoices >= this.MAX_VOICES) return;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, when);
    osc.frequency.exponentialRampToValueAtTime(Math.max(34, endHz), when + dur * 0.85);
    g.gain.setValueAtTime(0.001, when);
    g.gain.linearRampToValueAtTime(Math.min(0.65, peak), when + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    osc.connect(g);
    g.connect(this.drumGain);
    this.activeVoices++;
    osc.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      osc.disconnect();
      g.disconnect();
    };
    osc.start(when);
    osc.stop(when + dur + 0.03);
  }

  private schedulePerc(when: number, dur: number, peak: number, centerHz = 2100, q = 0.85): void {
    if (!this.ctx || !this.noiseBuffer || !this.drumGain) return;
    if (this.activeVoices >= this.MAX_VOICES) return;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(centerHz, when);
    bp.Q.setValueAtTime(q, when);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(Math.min(0.42, peak), when);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);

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
    src.start(when);
    src.stop(when + dur + 0.02);
  }

  // Count how many consecutive H (-2) hold slots follow the current step (even across bar boundaries!)
  private measureLegatoSteps(stepIdx: number): number {
    let count = 1;
    for (let k = 1; k < 16; k++) {
      const next = (stepIdx + k) % 32;
      const nb = Math.floor(next / 8);
      const ns = next % 8;
      if (this.track.melody[nb][ns] === -2) {
        count++;
      } else {
        break;
      }
    }
    return count;
  }

  private scheduleStep(stepIdx: number, when: number, eighthSec: number): void {
    const t = this.track;
    const bar = Math.floor(stepIdx / 8); // 0..3
    const s = stepIdx % 8; // 0..7 (eighth-notes)
    const barSec = eighthSec * 8;
    const triad = safeTriad(t.isMajor, t.chords[bar]);

    // 1) Seamless overlapping chord pad (zero gap between bars!)
    if (s === 0) {
      const padAttack = t.style === 'dream' || t.style === 'bell' || t.style === 'hymn' ? 0.32 : 0.16;
      const padRelease = 0.58; // Overlaps smoothly into the next bar's pad!
      for (let i = 0; i < 3; i++) {
        const m = chordMidi(t.rootMidi, t.isMajor, triad[i], 1);
        this.scheduleNote(when, m, t.padWave, barSec * 0.96, t.padGain, padAttack, padRelease, i === 1 ? 3 : -3, true);
      }
      if (t.hasChoir) {
        const top = chordMidi(t.rootMidi, t.isMajor, triad[0], 2);
        this.scheduleNote(when, top, 'sine', barSec * 0.98, t.padGain * 0.65, 0.38, 0.72, 4, true);
        if (t.slotKind === 'boss') {
          const fifth = chordMidi(t.rootMidi, t.isMajor, triad[2], 2);
          this.scheduleNote(when, fifth, 'sine', barSec * 0.98, t.padGain * 0.5, 0.44, 0.76, -4, true);
        }
      }
    }

    // 2) Legato melody (holds across H slots + smooth release overlap!)
    const mDeg = t.melody[bar][s];
    if (mDeg >= 0) {
      const holdSteps = this.measureLegatoSteps(stepIdx);
      const noteDur = holdSteps * eighthSec;
      const midi = melodyMidi(t, mDeg, t.leadOctave);
      const leadAtk = t.style === 'dream' || t.style === 'hymn' || t.style === 'bell' ? 0.045 : 0.02;
      const leadRel = t.slotKind === 'assault' ? 0.14 : 0.28;
      const leadGain = t.slotKind === 'boss' ? 0.26 : t.slotKind === 'assault' ? 0.23 : 0.21;

      this.scheduleNote(when, midi, t.leadWave, noteDur, leadGain, leadAtk, leadRel, 0, true);
      // Warm chorus double for singing richness
      if (t.leadDetune > 0) {
        this.scheduleNote(when, midi, 'sine', noteDur, leadGain * 0.48, leadAtk * 1.2, leadRel + 0.06, t.leadDetune, true);
      }
      // Majestic octave double for boss finale tracks (pure consonance!)
      if (t.slotKind === 'boss') {
        this.scheduleNote(when, midi - 12, 'triangle', noteDur, leadGain * 0.55, leadAtk * 1.3, leadRel + 0.08, -3, true);
      }
    }

    // 3) District-specific Bass patterns
    this.scheduleBass(when, s, eighthSec, triad);

    // 4) District-specific Arpeggio / Texture patterns
    this.scheduleArp(when, s, eighthSec, triad);

    // 5) District-specific Drum / Percussion grooves
    this.scheduleDrums(when, bar, s);
  }

  private scheduleBass(when: number, s: number, eighthSec: number, triad: [number, number, number]): void {
    const t = this.track;
    const rootLow = chordMidi(t.rootMidi, t.isMajor, triad[0], 0);
    const fifthLow = chordMidi(t.rootMidi, t.isMajor, triad[2], -1);

    switch (t.bassStyle) {
      case 'sustained':
        if (s === 0) this.scheduleNote(when, rootLow, 'sine', eighthSec * 7.5, 0.24, 0.08, 0.4, 0, false);
        if (s === 4) this.scheduleNote(when, fifthLow + 12, 'sine', eighthSec * 3.8, 0.14, 0.06, 0.3, 0, false);
        break;
      case 'march':
        if (s === 0 || s === 4) {
          const m = s === 0 ? rootLow : fifthLow + 12;
          this.scheduleNote(when, m, 'triangle', eighthSec * 2.8, 0.22, 0.015, 0.22, 0, false);
        } else if (s === 2 || s === 6) {
          this.scheduleNote(when, rootLow, 'sine', eighthSec * 1.5, 0.13, 0.012, 0.14, 0, false);
        }
        break;
      case 'bouncy':
        if (s === 0 || s === 3 || s === 6) {
          const m = s === 3 ? fifthLow + 12 : rootLow;
          this.scheduleNote(when, m, 'triangle', eighthSec * 1.9, 0.22, 0.012, 0.15, 0, false);
        }
        break;
      case 'driving':
        this.scheduleNote(
          when,
          s % 2 === 0 ? rootLow : rootLow + 12,
          'triangle',
          eighthSec * 1.15,
          s % 2 === 0 ? 0.22 : 0.13,
          0.01,
          0.12,
          0,
          false
        );
        break;
      case 'syncopated':
        if (s === 0 || s === 2 || s === 3 || s === 6) {
          const m = s === 3 ? fifthLow + 12 : rootLow;
          this.scheduleNote(when, m, 'triangle', eighthSec * 1.45, 0.22, 0.012, 0.14, 0, false);
        }
        break;
      case 'ostinato':
        if (s % 2 === 0) {
          this.scheduleNote(when, rootLow, 'triangle', eighthSec * 1.7, 0.22, 0.012, 0.14, 0, false);
        } else {
          this.scheduleNote(when, fifthLow + 12, 'sine', eighthSec * 1.2, 0.14, 0.01, 0.1, 0, false);
        }
        break;
      case 'octave':
        if (s === 0) {
          this.scheduleNote(when, rootLow - 12, 'sine', eighthSec * 7.8, 0.27, 0.05, 0.45, 0, false);
          this.scheduleNote(when, rootLow, 'triangle', eighthSec * 7.2, 0.20, 0.04, 0.36, 0, false);
        } else if (s === 4) {
          this.scheduleNote(when, fifthLow, 'sine', eighthSec * 3.8, 0.22, 0.04, 0.32, 0, false);
        }
        break;
    }
  }

  private scheduleArp(when: number, s: number, eighthSec: number, triad: [number, number, number]): void {
    const t = this.track;
    if (t.arpStyle === 'none') return;

    const seq = [triad[0], triad[1], triad[2], triad[0] + 7];
    const deg = seq[s % 4];
    let midi = chordMidi(t.rootMidi, t.isMajor, deg, 1);
    if (t.slotKind === 'defense' && midi > 67) midi -= 12;

    switch (t.arpStyle) {
      case 'gentle': {
        const gMidi = midi + 12 > (t.slotKind === 'defense' ? 72 : 79) ? midi : midi + 12;
        if (s % 2 === 0) this.scheduleNote(when, gMidi, 'sine', eighthSec * 2.4, 0.065, 0.03, 0.32, 0, true);
        break;
      }
      case 'sparkle':
        this.scheduleNote(when, midi + 12, 'triangle', eighthSec * 1.3, 0.085, 0.012, 0.2, 2, true);
        break;
      case 'pulse':
        this.scheduleNote(when, midi, 'sine', eighthSec * 1.15, 0.095, 0.01, 0.14, 0, true);
        break;
      case 'sweep':
        this.scheduleNote(when, midi + (s >= 4 ? 12 : 0), 'triangle', eighthSec * 1.6, 0.095, 0.015, 0.22, 3, true);
        break;
      case 'chime':
        if (s === 0 || s === 3 || s === 6) {
          this.scheduleNote(when, midi + 12, 'sine', eighthSec * 3.8, 0.11, 0.012, 0.65, 3, true);
        }
        break;
      case 'cascade': {
        const up = [triad[0], triad[1], triad[2], triad[0] + 7, triad[1] + 7, triad[2] + 7, triad[0] + 7, triad[2]];
        const cm = chordMidi(t.rootMidi, t.isMajor, up[s], 1);
        this.scheduleNote(when, cm, 'sine', eighthSec * 2.2, 0.09, 0.018, 0.35, 3, true);
        break;
      }
    }
  }

  private scheduleDrums(when: number, bar: number, s: number): void {
    const t = this.track;
    switch (t.drumStyle) {
      case 'minimal':
        if (s === 0) this.scheduleKick(when, 90, 46, 0.22, 0.24);
        if (s === 4) this.schedulePerc(when, 0.06, 0.055, 1600, 1.3);
        break;
      case 'sway':
        if (s === 0 || s === 6) this.scheduleKick(when, 98, 48, 0.18, 0.28);
        if (s === 4) this.schedulePerc(when, 0.08, 0.11, 1800, 1.0);
        if (s === 2 || s === 6) this.schedulePerc(when, 0.035, 0.05, 2900, 1.4);
        break;
      case 'soft_pulse':
        if (s === 0 || s === 4) this.scheduleKick(when, 94, 46, 0.2, 0.28);
        if (s % 2 === 1) this.schedulePerc(when, 0.035, 0.05, 2500, 1.3);
        break;
      case 'march':
        if (s === 0 || s === 4) this.scheduleKick(when, 106, 46, 0.22, 0.40);
        if (s === 2 || s === 6) {
          this.schedulePerc(when, 0.11, 0.22, 1650, 0.9);
          this.scheduleKick(when, 148, 86, 0.09, 0.16);
        }
        if (s === 7 && bar === 3) this.schedulePerc(when, 0.09, 0.18, 1700, 0.9);
        break;
      case 'shuffle':
        if (s === 0 || s === 5) this.scheduleKick(when, 114, 50, 0.16, 0.34);
        if (s === 2 || s === 6) this.schedulePerc(when, 0.085, 0.19, 2100, 0.95);
        if (s % 2 === 1) this.schedulePerc(when, 0.03, 0.06, 3000, 1.3);
        break;
      case 'four_floor':
        if (s % 2 === 0) this.scheduleKick(when, 122, 48, 0.15, 0.38);
        if (s === 2 || s === 6) this.schedulePerc(when, 0.085, 0.22, 2200, 0.9);
        if (s % 2 === 1) this.schedulePerc(when, 0.028, 0.075, 3200, 1.4);
        break;
      case 'breakbeat':
        if (s === 0 || s === 3 || s === 5) this.scheduleKick(when, 126, 48, 0.14, 0.38);
        if (s === 2 || s === 6) this.schedulePerc(when, 0.09, 0.23, 2100, 0.85);
        if (s === 7) this.schedulePerc(when, 0.04, 0.09, 2800, 1.2);
        break;
      case 'clockwork':
        if (s === 0 || s === 4) this.scheduleKick(when, 102, 46, 0.17, 0.34);
        this.schedulePerc(when, 0.024, s % 2 === 0 ? 0.07 : 0.04, 3400, 1.8);
        if (s === 2 || s === 6) this.schedulePerc(when, 0.08, 0.15, 1900, 1.1);
        break;
      case 'timpani':
        if (s === 0 || s === 3 || s === 4) this.scheduleKick(when, 90, 38, 0.32, 0.44);
        if (s === 6) {
          this.schedulePerc(when, 0.15, 0.24, 1550, 0.78);
          this.scheduleKick(when, 96, 40, 0.28, 0.38);
        }
        if (bar === 3 && s === 7) this.scheduleKick(when, 100, 42, 0.22, 0.32);
        break;
    }
  }
}

export const bgmFX = new ProceduralBGM();
