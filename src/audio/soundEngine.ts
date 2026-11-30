/**
 * Procedural 1982 Bureaucratic 8-Bit Web Audio Engine for BREACH.
 * Papers, Please-inspired low-fi march BGM + tactile stamp, paper, teleprinter & buzzer SFX.
 * Pure Web Audio API with zero external assets.
 */

export interface AudioSettings {
  master: number; // 0..1
  bgm: number; // 0..1
  sfx: number; // 0..1
  scanlines: boolean;
}

export type AudioVolumes = AudioSettings;

const STORAGE_KEY = 'breach_audio_settings_v1';

const DEFAULT_SETTINGS: AudioSettings = {
  master: 0.7,
  bgm: 0.45,
  sfx: 0.75,
  scanlines: false,
};

// Deep somber bureaucratic march bassline (D minor / Phrygian feel)
const MARCH_BASS = [73.42, 0, 110.0, 0, 73.42, 0, 82.41, 69.3, 73.42, 0, 110.0, 0, 98.0, 0, 87.31, 82.41];
const MARCH_LEAD = [0, 0, 293.66, 0, 0, 0, 261.63, 293.66, 0, 0, 329.63, 0, 293.66, 0, 220.0, 0];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private settings: AudioSettings;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private bgmPlaying = false;
  private urgentMode = false;

  constructor() {
    this.settings = this.loadSettings();
  }

  private loadSettings(): AudioSettings {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_SETTINGS };
    }
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      const parsed = JSON.parse(raw) as Partial<AudioSettings>;
      return {
        master: typeof parsed.master === 'number' ? parsed.master : DEFAULT_SETTINGS.master,
        bgm: typeof parsed.bgm === 'number' ? parsed.bgm : DEFAULT_SETTINGS.bgm,
        sfx: typeof parsed.sfx === 'number' ? parsed.sfx : DEFAULT_SETTINGS.sfx,
        scanlines: typeof parsed.scanlines === 'boolean' ? parsed.scanlines : DEFAULT_SETTINGS.scanlines,
      };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  private saveSettings(): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // ignore storage errors
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.bgmGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.bgmGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.bgmGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.settings.master, now, 0.02);
    this.bgmGain.gain.setTargetAtTime(this.settings.bgm * 0.42, now, 0.02);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfx * 0.72, now, 0.02);
  }

  getSettings(): AudioSettings {
    return { ...this.settings };
  }

  unlock(): void {
    this.ensureContext();
  }

  updateSettings(partial: Partial<AudioSettings>): AudioSettings {
    this.settings = { ...this.settings, ...partial };
    this.saveSettings();
    this.applyVolumes();
    return this.getSettings();
  }

  setUrgency(urgent: boolean): void {
    if (this.urgentMode === urgent) return;
    this.urgentMode = urgent;
    if (this.bgmPlaying) {
      this.stopBgmLoop();
      this.startBgmLoop();
    }
  }

  startBgm(): void {
    this.ensureContext();
    if (this.bgmPlaying) return;
    this.bgmPlaying = true;
    this.startBgmLoop();
  }

  stopBgm(): void {
    this.bgmPlaying = false;
    this.stopBgmLoop();
  }

  private stopBgmLoop(): void {
    if (this.bgmTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private startBgmLoop(): void {
    if (typeof window === 'undefined') return;
    const intervalMs = this.urgentMode ? 210 : 270;
    this.bgmTimer = window.setInterval(() => {
      if (!this.bgmPlaying) return;
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running' || !this.bgmGain) return;
      if (this.settings.master <= 0.01 || this.settings.bgm <= 0.01) return;

      const step = this.bgmStep++;
      const now = ctx.currentTime;

      // Heavy low-brass / square march bass
      const bassFreq = MARCH_BASS[step % MARCH_BASS.length];
      if (bassFreq > 0) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(bassFreq, now);
        gain.gain.setValueAtTime(0.22, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(gain);
        gain.connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + 0.24);
      }

      // Sparse solemn square motif
      const leadFreq = MARCH_LEAD[step % MARCH_LEAD.length] * (this.urgentMode ? 1.06 : 1);
      if (leadFreq > 0) {
        const leadOsc = ctx.createOscillator();
        const leadGain = ctx.createGain();
        leadOsc.type = 'square';
        leadOsc.frequency.setValueAtTime(leadFreq, now);
        leadGain.gain.setValueAtTime(0.06, now);
        leadGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        leadOsc.connect(leadGain);
        leadGain.connect(this.bgmGain);
        leadOsc.start(now);
        leadOsc.stop(now + 0.22);
      }
    }, intervalMs);
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'square',
    volume = 0.25,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  private noiseBurst(duration: number, volume = 0.22, delay = 0, crush = 8): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let hold = 0;
    for (let i = 0; i < bufferSize; i++) {
      if (i % crush === 0) hold = Math.random() * 2 - 1;
      data[i] = hold;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    const now = ctx.currentTime + delay;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
  }

  /** Mechanical switch / typewriter click */
  playClick(): void {
    this.noiseBurst(0.025, 0.14, 0, 4);
    this.tone(420, 260, 0.035, 'square', 0.12);
  }

  /** Paper slide / dossier draw */
  playDraw(): void {
    this.noiseBurst(0.09, 0.15, 0, 3);
    this.tone(260, 340, 0.06, 'triangle', 0.1, 0.02);
  }

  /** Rulebook page turn */
  playPanelOpen(): void {
    this.noiseBurst(0.11, 0.16, 0, 3);
    this.tone(300, 480, 0.08, 'triangle', 0.12, 0.03);
  }

  /** Rubber stamp thump (control deployed) */
  playDeploy(): void {
    this.noiseBurst(0.055, 0.24, 0, 12);
    this.tone(145, 55, 0.11, 'triangle', 0.34);
    this.tone(220, 110, 0.07, 'square', 0.12, 0.02);
  }

  /** Heavy green APPROVED/BLOCKED stamp thump + chime */
  playBlocked(): void {
    this.noiseBurst(0.06, 0.25, 0, 12);
    this.tone(150, 52, 0.12, 'triangle', 0.36);
    this.tone(392, 523.25, 0.12, 'square', 0.14, 0.08);
  }

  /** Harsh teleprinter / citation printer buzzer on Breach */
  playBreach(): void {
    this.noiseBurst(0.16, 0.22, 0, 10);
    this.tone(190, 150, 0.12, 'sawtooth', 0.28);
    this.tone(150, 110, 0.16, 'sawtooth', 0.26, 0.12);
    this.noiseBurst(0.1, 0.18, 0.22, 6);
  }

  /** Booth bell / incoming attack teleprinter signal */
  playEvent(): void {
    this.tone(520, 520, 0.06, 'square', 0.16);
    this.noiseBurst(0.04, 0.12, 0.07, 5);
    this.tone(620, 620, 0.08, 'square', 0.16, 0.1);
  }

  /** End-of-day victory fanfare (low-fi solemn brass) */
  playVictory(): void {
    [293.66, 349.23, 440, 587.33].forEach((freq, i) => {
      this.tone(freq, freq, 0.16, 'square', 0.2, i * 0.13);
    });
  }

  /** End-of-day defeat cadence */
  playDefeat(): void {
    [293.66, 261.63, 233.08, 196.0].forEach((freq, i) => {
      this.tone(freq, freq * 0.96, 0.2, 'sawtooth', 0.22, i * 0.16);
    });
  }
}

export const soundEngine = new SoundEngine();
