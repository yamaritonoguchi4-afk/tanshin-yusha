export type SeId =
  | 'shoot_blue'
  | 'shoot_black'
  | 'shoot_yellow'
  | 'melee'
  | 'hit'
  | 'kill_normal'
  | 'kill_wall'
  | 'ambushWarning'
  | 'ambushEmerge'
  | 'layerSwitch'
  | 'pickup_heal'
  | 'pickup_maxhp'
  | 'dialogueCollect'
  | 'playerHurt'
  | 'victory';

export interface SeMeta {
  id: SeId;
  label: string;
  category: '攻撃' | '命中・撃破' | '環境・警報' | '回収・結果';
  detail: string;
  defaultEnabled: boolean;
  defaultVolume: number;
}

export interface SeItemConfig {
  enabled: boolean;
  volume: number; // 0..1
}

export interface SePersistedState {
  masterVolume: number;
  items: Record<SeId, SeItemConfig>;
}

export const SE_CATALOG: ReadonlyArray<SeMeta> = [
  { id: 'shoot_blue', label: '射撃（青・遠距離）', category: '攻撃', detail: '矩形波 660→240Hz / 0.07s', defaultEnabled: true, defaultVolume: 0.7 },
  { id: 'shoot_black', label: '射撃（黒・重撃）', category: '攻撃', detail: 'ノコギリ波 420→140Hz / 0.07s', defaultEnabled: true, defaultVolume: 0.7 },
  { id: 'shoot_yellow', label: '射撃（黄・対潜）', category: '攻撃', detail: '三角波 520→300Hz / 0.08s', defaultEnabled: true, defaultVolume: 0.7 },
  { id: 'melee', label: '近接攻撃', category: '攻撃', detail: 'ノコギリ波 280→110Hz / 0.11s', defaultEnabled: true, defaultVolume: 0.75 },
  { id: 'hit', label: '命中ヒット', category: '命中・撃破', detail: '矩形波 220→95Hz / 0.045s', defaultEnabled: true, defaultVolume: 0.65 },
  { id: 'kill_normal', label: '敵撃破', category: '命中・撃破', detail: '矩形波 320→90Hz / 0.14s', defaultEnabled: true, defaultVolume: 0.8 },
  { id: 'kill_wall', label: '壁破壊', category: '命中・撃破', detail: 'ノコギリ波 150→62Hz / 0.11s', defaultEnabled: true, defaultVolume: 0.75 },
  { id: 'ambushWarning', label: '地中接近警告', category: '環境・警報', detail: '矩形波 880→660Hz（初期OFF・移動時の耳障り防止）', defaultEnabled: false, defaultVolume: 0.35 },
  { id: 'ambushEmerge', label: '地中出現', category: '環境・警報', detail: 'ノコギリ波 180→420Hz / 0.16s', defaultEnabled: true, defaultVolume: 0.6 },
  { id: 'layerSwitch', label: '地上／地下切替（F）', category: '環境・警報', detail: '三角波 380↔140Hz（初期OFF）', defaultEnabled: false, defaultVolume: 0.45 },
  { id: 'pickup_heal', label: '回復アイテム取得', category: '回収・結果', detail: 'サイン波 440→660Hz / 0.11s', defaultEnabled: true, defaultVolume: 0.8 },
  { id: 'pickup_maxhp', label: '最大HP上昇取得', category: '回収・結果', detail: '三角波 523→1046Hz 和音', defaultEnabled: true, defaultVolume: 0.85 },
  { id: 'dialogueCollect', label: '会話ボーナス回収', category: '回収・結果', detail: '三角波+サイン波 チャイム', defaultEnabled: true, defaultVolume: 0.85 },
  { id: 'playerHurt', label: '被ダメージ', category: '回収・結果', detail: 'ノコギリ波 190→75Hz / 0.14s', defaultEnabled: true, defaultVolume: 0.85 },
  { id: 'victory', label: 'ミッションクリア', category: '回収・結果', detail: '三角波 C5→E5→G5→C6', defaultEnabled: true, defaultVolume: 0.9 },
];

const SE_STORAGE_KEY = 'sheetant_se_settings_v2';

function buildDefaultSeState(): SePersistedState {
  const items = {} as Record<SeId, SeItemConfig>;
  for (const meta of SE_CATALOG) {
    items[meta.id] = {
      enabled: meta.defaultEnabled,
      volume: meta.defaultVolume,
    };
  }
  return {
    masterVolume: 0.36,
    items,
  };
}

function loadPersistedSeState(): SePersistedState {
  const base = buildDefaultSeState();
  if (typeof window === 'undefined') return base;
  try {
    const raw = window.localStorage.getItem(SE_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<SePersistedState>;
    if (typeof parsed.masterVolume === 'number' && Number.isFinite(parsed.masterVolume)) {
      base.masterVolume = Math.max(0, Math.min(1, parsed.masterVolume));
    }
    if (parsed.items && typeof parsed.items === 'object') {
      for (const meta of SE_CATALOG) {
        const entry = parsed.items[meta.id];
        if (entry && typeof entry === 'object') {
          if (typeof entry.enabled === 'boolean') base.items[meta.id].enabled = entry.enabled;
          if (typeof entry.volume === 'number' && Number.isFinite(entry.volume)) {
            base.items[meta.id].volume = Math.max(0, Math.min(1, entry.volume));
          }
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  return base;
}

class SoundFX {
  private ctx: AudioContext | null = null;
  public enabled = true;
  private state: SePersistedState = loadPersistedSeState();

  private persist(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(SE_STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // ignore storage errors
    }
  }

  private ensureContext(force = false): AudioContext | null {
    if (!force && !this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock(): void {
    this.ensureContext();
  }

  getState(): SePersistedState {
    const items = {} as Record<SeId, SeItemConfig>;
    for (const meta of SE_CATALOG) {
      items[meta.id] = { ...this.state.items[meta.id] };
    }
    return {
      masterVolume: this.state.masterVolume,
      items,
    };
  }

  setMasterVolume(vol: number): void {
    this.state.masterVolume = Math.max(0, Math.min(1, vol));
    this.persist();
  }

  setItemConfig(id: SeId, partial: Partial<SeItemConfig>): void {
    const cur = this.state.items[id];
    if (!cur) return;
    this.state.items[id] = {
      enabled: partial.enabled ?? cur.enabled,
      volume: partial.volume !== undefined ? Math.max(0, Math.min(1, partial.volume)) : cur.volume,
    };
    this.persist();
  }

  resetDefaults(): SePersistedState {
    this.state = buildDefaultSeState();
    this.persist();
    return this.getState();
  }

  private getGainScale(id: SeId, force = false): number {
    if (force) {
      const itemVol = this.state.items[id]?.volume ?? 0.7;
      return Math.max(0.05, this.state.masterVolume) * Math.max(0.1, itemVol);
    }
    if (!this.enabled) return 0;
    const item = this.state.items[id];
    if (!item || !item.enabled) return 0;
    return this.state.masterVolume * item.volume;
  }

  private beep(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'square',
    gainPeak = 0.06,
    force = false
  ): void {
    if (gainPeak <= 0.0005) return;
    const ctx = this.ensureContext(force);
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  shoot(element: 'blue' | 'black' | 'yellow', force = false): void {
    const id: SeId =
      element === 'blue' ? 'shoot_blue' : element === 'black' ? 'shoot_black' : 'shoot_yellow';
    const scale = this.getGainScale(id, force);
    if (scale <= 0) return;
    if (element === 'blue') this.beep(520, 220, 0.06, 'triangle', 0.024 * scale, force);
    else if (element === 'black') this.beep(360, 140, 0.06, 'triangle', 0.026 * scale, force);
    else this.beep(440, 260, 0.065, 'sine', 0.026 * scale, force);
  }

  melee(force = false): void {
    const scale = this.getGainScale('melee', force);
    if (scale <= 0) return;
    this.beep(260, 110, 0.09, 'triangle', 0.032 * scale, force);
  }

  hit(force = false): void {
    const scale = this.getGainScale('hit', force);
    if (scale <= 0) return;
    this.beep(200, 95, 0.04, 'sine', 0.018 * scale, force);
  }

  kill(isWall: boolean, force = false): void {
    const id: SeId = isWall ? 'kill_wall' : 'kill_normal';
    const scale = this.getGainScale(id, force);
    if (scale <= 0) return;
    if (isWall) this.beep(140, 62, 0.095, 'triangle', 0.028 * scale, force);
    else this.beep(280, 90, 0.11, 'triangle', 0.032 * scale, force);
  }

  ambushWarning(force = false): void {
    const scale = this.getGainScale('ambushWarning', force);
    if (scale <= 0) return;
    this.beep(880, 660, 0.12, 'square', 0.045 * scale, force);
  }

  ambushEmerge(force = false): void {
    const scale = this.getGainScale('ambushEmerge', force);
    if (scale <= 0) return;
    this.beep(180, 420, 0.16, 'sawtooth', 0.06 * scale, force);
  }

  layerSwitch(toUnderground: boolean, force = false): void {
    const scale = this.getGainScale('layerSwitch', force);
    if (scale <= 0) return;
    if (toUnderground) this.beep(380, 140, 0.15, 'triangle', 0.05 * scale, force);
    else this.beep(160, 440, 0.15, 'triangle', 0.05 * scale, force);
  }

  pickup(isMaxHp: boolean, force = false): void {
    const id: SeId = isMaxHp ? 'pickup_maxhp' : 'pickup_heal';
    const scale = this.getGainScale(id, force);
    if (scale <= 0) return;
    if (isMaxHp) {
      this.beep(523, 784, 0.12, 'triangle', 0.065 * scale, force);
      setTimeout(() => this.beep(784, 1046, 0.14, 'triangle', 0.065 * scale, force), 75);
    } else {
      this.beep(440, 660, 0.11, 'sine', 0.06 * scale, force);
    }
  }

  playerHurt(force = false): void {
    const scale = this.getGainScale('playerHurt', force);
    if (scale <= 0) return;
    this.beep(175, 78, 0.12, 'triangle', 0.036 * scale, force);
  }

  dialogueCollect(force = false): void {
    const scale = this.getGainScale('dialogueCollect', force);
    if (scale <= 0) return;
    this.beep(587, 784, 0.09, 'sine', 0.036 * scale, force);
    setTimeout(() => this.beep(880, 1046, 0.14, 'sine', 0.034 * scale, force), 70);
  }

  victory(force = false): void {
    const scale = this.getGainScale('victory', force);
    if (scale <= 0) return;
    this.beep(523, 523, 0.12, 'triangle', 0.045 * scale, force);
    setTimeout(() => this.beep(659, 659, 0.12, 'triangle', 0.045 * scale, force), 110);
    setTimeout(() => this.beep(784, 1046, 0.25, 'triangle', 0.05 * scale, force), 220);
  }

  previewSe(id: SeId): void {
    switch (id) {
      case 'shoot_blue':
        this.shoot('blue', true);
        break;
      case 'shoot_black':
        this.shoot('black', true);
        break;
      case 'shoot_yellow':
        this.shoot('yellow', true);
        break;
      case 'melee':
        this.melee(true);
        break;
      case 'hit':
        this.hit(true);
        break;
      case 'kill_normal':
        this.kill(false, true);
        break;
      case 'kill_wall':
        this.kill(true, true);
        break;
      case 'ambushWarning':
        this.ambushWarning(true);
        break;
      case 'ambushEmerge':
        this.ambushEmerge(true);
        break;
      case 'layerSwitch':
        this.layerSwitch(true, true);
        break;
      case 'pickup_heal':
        this.pickup(false, true);
        break;
      case 'pickup_maxhp':
        this.pickup(true, true);
        break;
      case 'dialogueCollect':
        this.dialogueCollect(true);
        break;
      case 'playerHurt':
        this.playerHurt(true);
        break;
      case 'victory':
        this.victory(true);
        break;
    }
  }
}

export const soundFX = new SoundFX();
