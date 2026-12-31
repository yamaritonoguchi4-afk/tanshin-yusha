class SoundFX {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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

  private beep(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'square',
    gainPeak = 0.06
  ): void {
    const ctx = this.ensureContext();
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

  shoot(element: 'blue' | 'black' | 'yellow'): void {
    if (element === 'blue') this.beep(660, 240, 0.07, 'square', 0.04);
    else if (element === 'black') this.beep(420, 140, 0.07, 'sawtooth', 0.04);
    else this.beep(520, 300, 0.08, 'triangle', 0.045);
  }

  melee(): void {
    this.beep(280, 110, 0.11, 'sawtooth', 0.055);
  }

  hit(): void {
    this.beep(220, 95, 0.045, 'square', 0.03);
  }

  kill(isWall: boolean): void {
    if (isWall) this.beep(150, 62, 0.11, 'sawtooth', 0.05);
    else this.beep(320, 90, 0.14, 'square', 0.055);
  }

  ambushWarning(): void {
    this.beep(880, 660, 0.12, 'square', 0.045);
  }

  ambushEmerge(): void {
    this.beep(180, 420, 0.16, 'sawtooth', 0.06);
  }

  layerSwitch(toUnderground: boolean): void {
    if (toUnderground) this.beep(380, 140, 0.15, 'triangle', 0.05);
    else this.beep(160, 440, 0.15, 'triangle', 0.05);
  }

  pickup(isMaxHp: boolean): void {
    if (isMaxHp) {
      this.beep(523, 784, 0.12, 'triangle', 0.06);
      setTimeout(() => this.beep(784, 1046, 0.14, 'triangle', 0.06), 75);
    } else {
      this.beep(440, 660, 0.11, 'sine', 0.055);
    }
  }

  playerHurt(): void {
    this.beep(190, 75, 0.14, 'sawtooth', 0.065);
  }

  victory(): void {
    this.beep(523, 523, 0.12, 'triangle', 0.07);
    setTimeout(() => this.beep(659, 659, 0.12, 'triangle', 0.07), 110);
    setTimeout(() => this.beep(784, 1046, 0.25, 'triangle', 0.08), 220);
  }
}

export const soundFX = new SoundFX();
