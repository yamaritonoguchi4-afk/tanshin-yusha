import { getRegionForStage, getStagePhaseInfo } from './regions';

type Wave = OscillatorType;

interface CoreTrack {
  id: string;
  bpm: number;
  baseMidi: number; // root offset (e.g. 57 = A3)
  leadWave: Wave;
  subWave: Wave;
  lead: number[]; // semitone offsets relative to baseMidi (-99 = rest)
  bass: number[]; // 16-step pattern
  counter: number[]; // added on stages 5..7 & boss full layer
  drums: number[]; // 0=none, 1=hat, 2=snare, 3=kick
}

const R = -99; // Rest

// 12 ultra-compact procedural core sequences (Core A..J regions, Core K area boss, Core L final boss)
const CORE_TRACKS: CoreTrack[] = [
  // Core A: Okinawa / Grassland
  { id: 'Core A', bpm: 112, baseMidi: 57, leadWave: 'triangle', subWave: 'square',
    lead: [0,R,3,5,7,R,5,3, 0,R,2,3,5,R,R,R], bass: [0,R,0,R,3,R,3,R, 5,R,5,R,7,R,5,R],
    counter: [12,R,R,10,R,R,7,R, 10,R,R,7,R,R,5,R], drums: [3,0,1,0,2,0,1,0,3,0,1,0,2,0,1,1] },
  // Core B: Forest
  { id: 'Core B', bpm: 108, baseMidi: 55, leadWave: 'sine', subWave: 'triangle',
    lead: [0,2,3,R,7,5,3,R, 2,R,5,7,8,7,5,R], bass: [0,R,R,0,3,R,R,3, 5,R,R,5,2,R,R,R],
    counter: [7,R,10,R,12,R,10,R, 8,R,7,R,5,R,3,R], drums: [3,0,0,1,2,0,1,0,3,0,0,1,2,0,1,0] },
  // Core C: Desert
  { id: 'Core C', bpm: 116, baseMidi: 59, leadWave: 'sawtooth', subWave: 'triangle',
    lead: [0,1,4,5,7,R,5,4, 1,R,4,1,0,R,R,R], bass: [0,R,0,7,0,R,0,7, 1,R,1,5,0,R,R,R],
    counter: [12,R,11,R,8,R,7,R, 8,R,5,R,4,R,R,R], drums: [3,0,1,1,2,0,1,0,3,1,0,1,2,0,1,1] },
  // Core D: Snowfield
  { id: 'Core D', bpm: 102, baseMidi: 62, leadWave: 'sine', subWave: 'sine',
    lead: [0,R,7,R,5,R,3,2, 0,R,3,R,7,R,10,R], bass: [-12,R,R,R,-7,R,R,R, -9,R,R,R,-5,R,R,R],
    counter: [12,14,15,R,14,12,10,R, 7,10,12,R,10,R,7,R], drums: [3,0,1,0,0,0,1,0,3,0,1,0,2,0,0,0] },
  // Core E: Cave / Deep Underground
  { id: 'Core E', bpm: 96, baseMidi: 50, leadWave: 'triangle', subWave: 'sawtooth',
    lead: [0,R,R,3,1,R,R,0, -2,R,0,R,3,R,R,R], bass: [0,R,0,R,-2,R,-2,R, 1,R,1,R,0,R,-5,R],
    counter: [7,R,6,R,3,R,R,R, 5,R,3,R,1,R,0,R], drums: [3,0,0,0,2,0,0,1,3,0,0,0,2,0,1,0] },
  // Core F: Ruins
  { id: 'Core F', bpm: 106, baseMidi: 52, leadWave: 'square', subWave: 'triangle',
    lead: [0,R,5,7,10,R,7,5, 3,R,5,3,2,R,R,R], bass: [0,R,7,R,5,R,3,R, 0,R,5,R,2,R,-5,R],
    counter: [12,R,10,R,7,R,10,R, 12,R,14,R,10,R,7,R], drums: [3,0,1,0,2,0,1,0,3,1,1,0,2,0,1,0] },
  // Core G: Volcano
  { id: 'Core G', bpm: 124, baseMidi: 53, leadWave: 'sawtooth', subWave: 'square',
    lead: [0,0,3,5,7,5,3,1, 0,R,7,8,7,5,3,R], bass: [0,0,0,R,3,3,R,5, 1,1,1,R,-2,-2,0,R],
    counter: [12,R,12,R,15,R,14,R, 12,R,10,R,8,R,7,R], drums: [3,1,2,1,3,1,2,1,3,1,2,1,3,1,2,2] },
  // Core H: Fortress
  { id: 'Core H', bpm: 120, baseMidi: 57, leadWave: 'square', subWave: 'sawtooth',
    lead: [0,R,0,7,5,R,3,2, 0,R,7,10,7,R,5,R], bass: [0,0,R,0,-2,-2,R,-2, -4,-4,R,-4,-5,-5,R,0],
    counter: [7,7,R,12,10,R,7,5, 7,R,12,14,12,R,10,R], drums: [3,0,3,1,2,0,1,1,3,0,3,1,2,1,2,1] },
  // Core I: Highlands / Sky
  { id: 'Core I', bpm: 118, baseMidi: 64, leadWave: 'triangle', subWave: 'sine',
    lead: [0,2,4,7,9,R,7,4, 2,4,7,11,9,R,7,R], bass: [0,R,7,R,4,R,9,R, 2,R,7,R,5,R,7,R],
    counter: [12,R,14,R,16,R,14,R, 12,R,11,R,9,R,7,R], drums: [3,0,1,1,2,0,1,0,3,0,1,1,2,0,1,1] },
  // Core J: Final Area / Core
  { id: 'Core J', bpm: 128, baseMidi: 55, leadWave: 'sawtooth', subWave: 'sawtooth',
    lead: [0,3,7,10,12,R,10,7, 8,7,5,3,2,R,5,R], bass: [0,0,3,0,5,0,7,0, -4,-4,0,-4,-5,-5,0,2],
    counter: [12,15,19,R,17,15,14,R, 15,14,12,R,10,R,7,R], drums: [3,1,2,1,3,1,2,1,3,1,2,1,3,2,1,2] },
  // Core K: Area Boss (Stages 10, 20..90)
  { id: 'Core K', bpm: 138, baseMidi: 52, leadWave: 'sawtooth', subWave: 'square',
    lead: [0,0,7,6,5,3,0,3, 7,7,12,10,8,7,5,6], bass: [0,0,0,0,3,3,3,3, -2,-2,-2,-2,-5,-5,0,0],
    counter: [12,R,15,14,12,R,10,R, 15,R,19,17,15,R,14,R], drums: [3,1,2,1,3,3,2,1,3,1,2,1,3,2,2,1] },
  // Core L: Final Boss (Stage 100)
  { id: 'Core L', bpm: 148, baseMidi: 50, leadWave: 'sawtooth', subWave: 'sawtooth',
    lead: [0,7,12,10,8,7,10,12, 15,14,12,10,8,7,5,7], bass: [0,0,7,0,3,3,8,3, -2,-2,5,-2,-5,-5,0,2],
    counter: [12,15,19,17,15,12,15,19, 20,19,17,15,14,12,10,14], drums: [3,1,2,1,3,3,2,2,3,1,2,1,3,2,3,2] },
];

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

class ProceduralBGM {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private drumGain: GainNode | null = null;
  private timer: number | null = null;
  private step = 0;
  private activeVoices = 0;
  private readonly MAX_VOICES = 10;

  private currentTrack: CoreTrack = CORE_TRACKS[0];
  private bpm = 112;
  private transpose = 0;
  private useCounter = false;
  private drumBoost = 1.0;
  private volume = 0.35;
  private muted = false;
  private enabled = true;
  private underground = false;
  private pausedByVisibility = false;
  private playing = false;
  private currentLabel = 'Core A';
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
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = this.underground ? 750 : 18000;
      this.filter.Q.value = 1.0;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.effectiveMasterGain();

      this.drumGain = this.ctx.createGain();
      this.drumGain.gain.value = this.underground ? 0.22 : 0.85 * this.drumBoost;

      this.drumGain.connect(this.filter);
      this.filter.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // Tiny reusable white noise buffer for snare/hat
      const len = Math.floor(this.ctx.sampleRate * 0.12);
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

  private effectiveMasterGain(): number {
    if (!this.enabled || this.muted) return 0;
    return Math.max(0, Math.min(1, this.volume)) * 0.28;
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

  public setUnderground(isUnderground: boolean): void {
    this.underground = isUnderground;
    if (this.filter && this.ctx) {
      this.filter.frequency.setTargetAtTime(isUnderground ? 750 : 18000, this.ctx.currentTime, 0.14);
    }
    if (this.drumGain && this.ctx) {
      this.drumGain.gain.setTargetAtTime(
        isUnderground ? 0.22 : Math.min(1.2, 0.85 * this.drumBoost),
        this.ctx.currentTime,
        0.12
      );
    }
  }

  public getTrackLabel(): string {
    return this.currentLabel;
  }

  public playStage(stageId: number): void {
    const region = getRegionForStage(stageId);
    const phase = getStagePhaseInfo(stageId);
    const ep = phase.episodeInRegion;

    if (stageId === 100) {
      this.currentTrack = CORE_TRACKS[11]; // Core L
      this.bpm = this.currentTrack.bpm;
      this.transpose = 0;
      this.useCounter = true;
      this.drumBoost = 1.25;
      this.currentLabel = 'Core L (最終決戦)';
    } else if (ep === 10) {
      this.currentTrack = CORE_TRACKS[10]; // Core K shifted by region key
      this.bpm = this.currentTrack.bpm;
      this.transpose = (region.id - 1) % 5;
      this.useCounter = true;
      this.drumBoost = 1.15;
      this.currentLabel = `Core K (${region.themeLabel})`;
    } else {
      this.currentTrack = CORE_TRACKS[region.bgmCoreIndex] || CORE_TRACKS[0];
      if (ep >= 8) {
        this.bpm = Math.round(this.currentTrack.bpm * 1.07);
        this.transpose = 2;
        this.useCounter = true;
        this.drumBoost = 1.2;
        this.currentLabel = `${this.currentTrack.id} (緊張)`;
      } else if (ep >= 5) {
        this.bpm = Math.round(this.currentTrack.bpm * 1.06);
        this.transpose = 0;
        this.useCounter = true;
        this.drumBoost = 1.0;
        this.currentLabel = `${this.currentTrack.id} (展開)`;
      } else {
        this.bpm = this.currentTrack.bpm;
        this.transpose = 0;
        this.useCounter = false;
        this.drumBoost = 0.85;
        this.currentLabel = this.currentTrack.id;
      }
    }

    this.step = 0;
    this.playing = true;
    this.setUnderground(this.underground);
    if (this.ctx && this.enabled && !this.muted && !this.pausedByVisibility) {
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
    const stepMs = Math.max(85, Math.round((60 / this.bpm / 4) * 1000));
    this.timer = window.setInterval(() => this.tick(), stepMs);
  }

  private spawnTone(
    freq: number,
    wave: Wave,
    dur: number,
    gainLevel: number,
    toDrums = false
  ): void {
    if (!this.ctx || !this.filter || !this.drumGain) return;
    if (this.activeVoices >= this.MAX_VOICES) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainLevel, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(g);
    g.connect(toDrums ? this.drumGain : this.filter);
    this.activeVoices++;
    osc.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      osc.disconnect();
      g.disconnect();
    };
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private spawnNoise(dur: number, gainLevel: number): void {
    if (!this.ctx || !this.noiseBuffer || !this.drumGain) return;
    if (this.activeVoices >= this.MAX_VOICES) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainLevel, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(g);
    g.connect(this.drumGain);
    this.activeVoices++;
    src.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      src.disconnect();
      g.disconnect();
    };
    src.start(now);
    src.stop(now + dur + 0.01);
  }

  private tick(): void {
    if (!this.playing || !this.enabled || this.muted || this.pausedByVisibility || !this.ctx) return;
    if (this.ctx.state !== 'running') return;
    const idx = this.step % 16;
    const t = this.currentTrack;
    const stepSec = Math.max(0.08, 60 / this.bpm / 4);

    const leadNote = t.lead[idx];
    if (leadNote !== R) {
      this.spawnTone(
        midiToHz(t.baseMidi + 12 + leadNote + this.transpose),
        t.leadWave,
        stepSec * 1.4,
        0.22
      );
    }

    const bassNote = t.bass[idx];
    if (bassNote !== R) {
      this.spawnTone(
        midiToHz(t.baseMidi - 12 + bassNote + this.transpose),
        t.subWave,
        stepSec * 1.7,
        this.drumBoost > 1.05 ? 0.24 : 0.18
      );
    }

    if (this.useCounter) {
      const cNote = t.counter[idx];
      if (cNote !== R) {
        this.spawnTone(
          midiToHz(t.baseMidi + 12 + cNote + this.transpose),
          'triangle',
          stepSec * 1.2,
          0.11
        );
      }
    }

    const drum = t.drums[idx];
    if (drum === 3) {
      this.spawnTone(92, 'sine', 0.11, 0.34, true);
    } else if (drum === 2) {
      this.spawnNoise(0.085, 0.22);
    } else if (drum === 1) {
      this.spawnNoise(0.03, 0.09);
    }

    this.step++;
  }
}

export const bgmFX = new ProceduralBGM();
