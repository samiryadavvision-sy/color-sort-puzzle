class SoundEngine {
  private ctx: AudioContext | null = null;
  private soundEnabled = true;
  private musicEnabled = false;
  private vibrationEnabled = true;
  private paused = false;
  private unlocked = false;
  private musicTimer: number | null = null;
  private musicStep = 0;

  private ensureContext(): AudioContext | null {
    if (!this.unlocked) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended' && !this.paused) {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended' && !this.paused) {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    this.unlocked = true;
    this.ensureContext();
    if (this.musicEnabled && !this.paused) {
      this.startMusicLoop();
    }
  }

  public setSettings(sound: boolean, music: boolean, vibration: boolean): void {
    this.soundEnabled = sound;
    this.vibrationEnabled = vibration;
    const prevMusic = this.musicEnabled;
    this.musicEnabled = music;

    if (music && !prevMusic && this.unlocked && !this.paused) {
      this.startMusicLoop();
    } else if (!music && prevMusic) {
      this.stopMusicLoop();
    }
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.stopMusicLoop();
      if (this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    } else {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (this.musicEnabled && this.unlocked) {
        this.startMusicLoop();
      }
    }
  }

  private vibrate(pattern: number | number[]): void {
    if (!this.vibrationEnabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore on unsupported devices
      }
    }
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    gainPeak: number,
    delaySec = 0
  ): void {
    if (!this.soundEnabled || this.paused) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + durationSec);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  public playTap(): void {
    this.unlock();
    this.playTone(540, 680, 0.06, 'sine', 0.08);
  }

  public playPick(): void {
    this.unlock();
    this.playTone(380, 620, 0.09, 'sine', 0.14);
    this.vibrate(12);
  }

  public playDrop(): void {
    this.unlock();
    this.playTone(520, 260, 0.11, 'triangle', 0.16);
    this.vibrate(16);
  }

  public playPour(): void {
    this.unlock();
    if (!this.soundEnabled || this.paused) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const dur = 0.28;
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.35;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(650, now);
    filter.frequency.exponentialRampToValueAtTime(1250, now + dur);
    filter.Q.value = 4.5;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + dur);

    this.playTone(340, 490, 0.22, 'sine', 0.07, 0.03);
    this.vibrate(16);
  }

  public playInvalid(): void {
    this.unlock();
    this.playTone(170, 125, 0.1, 'sawtooth', 0.08, 0);
    this.playTone(150, 110, 0.11, 'sawtooth', 0.08, 0.09);
    this.vibrate(15);
  }

  public playReveal(): void {
    this.unlock();
    this.playTone(620, 940, 0.1, 'triangle', 0.12, 0);
    this.playTone(880, 1180, 0.12, 'sine', 0.1, 0.05);
  }

  public playTubeComplete(): void {
    this.unlock();
    this.playTone(523.25, 523.25, 0.12, 'triangle', 0.14, 0);
    this.playTone(659.25, 659.25, 0.12, 'triangle', 0.14, 0.06);
    this.playTone(783.99, 783.99, 0.16, 'triangle', 0.16, 0.12);
    this.playTone(1046.5, 1046.5, 0.22, 'sine', 0.14, 0.18);
    this.vibrate(22);
  }

  public playLevelWin(): void {
    this.unlock();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this.playTone(f, f, 0.24, 'triangle', 0.16, idx * 0.085);
    });
    this.playTone(1046.5, 1318.5, 0.35, 'sine', 0.14, 0.34);
    this.vibrate([20, 40, 30]);
  }

  public playCoin(): void {
    this.unlock();
    this.playTone(987.77, 987.77, 0.08, 'sine', 0.13, 0);
    this.playTone(1318.51, 1318.51, 0.18, 'sine', 0.15, 0.07);
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null || !this.musicEnabled || this.paused) return;
    const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 440.0, 392.0];
    const playStep = () => {
      if (!this.musicEnabled || this.paused || !this.unlocked) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const freq = scale[this.musicStep % scale.length];
      this.musicStep += 1;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.032, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.48);
    };

    playStep();
    this.musicTimer = window.setInterval(playStep, 480);
  }

  private stopMusicLoop(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

export const soundEngine = new SoundEngine();
