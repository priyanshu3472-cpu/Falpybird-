/**
 * Procedural Web Audio API Comic Sound Engine for Dragon Flap.
 * Zero external audio assets; handles autoplay unlock, mute state, and clean BGM scheduling.
 */

import { ASSETS } from './types';

/**
 * Clipped window for the crying cat meme audio:
 * Trims 1.71s of initial silence and captures one full iconic cry burst (1.71s -> 5.11s)
 * ending right at the natural pause before the loop repeats.
 */
export const CRY_CAT_CLIP = {
  startSec: 1.71,
  durationSec: 3.4,
  fadeInSec: 0.025,
  fadeOutSec: 0.16,
  delayAfterBonkSec: 0.12,
} as const;

class DragonAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private cryRawBytes: Promise<ArrayBuffer | null> | null = null;
  private cryBuffer: AudioBuffer | null = null;
  private cryDecodeStarted = false;
  private activeCrySource: AudioBufferSourceNode | null = null;
  private activeCryGain: GainNode | null = null;
  private fallbackCryAudio: HTMLAudioElement | null = null;
  private fallbackStopTimer: number | null = null;
  private muted = false;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private bgmPlaying = false;

  private fetchCryBytes(): Promise<ArrayBuffer | null> {
    if (!this.cryRawBytes) {
      if (typeof fetch === 'undefined') {
        this.cryRawBytes = Promise.resolve(null);
      } else {
        this.cryRawBytes = fetch(ASSETS.cryCatAudio)
          .then((res) => (res.ok ? res.arrayBuffer() : null))
          .catch(() => null);
      }
    }
    return this.cryRawBytes;
  }

  private preloadCryBuffer(ctx: AudioContext): void {
    if (this.cryBuffer || this.cryDecodeStarted) return;
    this.cryDecodeStarted = true;
    this.fetchCryBytes()
      .then((buf) => {
        if (!buf) {
          this.cryDecodeStarted = false;
          return null;
        }
        return ctx.decodeAudioData(buf.slice(0));
      })
      .then((decoded) => {
        if (decoded) {
          this.cryBuffer = decoded;
        } else {
          this.cryDecodeStarted = false;
        }
      })
      .catch(() => {
        this.cryDecodeStarted = false;
      });
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.24;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.85;
      this.sfxGain.connect(this.masterGain);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // Ignore resume errors before user gesture
      });
    }

    this.preloadCryBuffer(this.ctx);
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.45);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public preload(): void {
    this.fetchCryBytes();
  }

  public unlock(): void {
    this.fetchCryBytes();
    this.ensureContext();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.015);
    }
    if (muted) {
      this.stopMusic();
      this.stopCrashCry();
    }
  }

  public stopCrashCry(): void {
    if (this.activeCrySource) {
      try {
        if (this.activeCryGain && this.ctx) {
          const now = this.ctx.currentTime;
          this.activeCryGain.gain.cancelScheduledValues(now);
          this.activeCryGain.gain.setTargetAtTime(0.0001, now, 0.015);
          this.activeCrySource.stop(now + 0.06);
        } else {
          this.activeCrySource.stop();
        }
      } catch {
        // Source may have already finished
      }
      this.activeCrySource = null;
      this.activeCryGain = null;
    }

    if (this.fallbackStopTimer !== null) {
      window.clearTimeout(this.fallbackStopTimer);
      this.fallbackStopTimer = null;
    }
    if (this.fallbackCryAudio) {
      this.fallbackCryAudio.pause();
      this.fallbackCryAudio.currentTime = CRY_CAT_CLIP.startSec;
    }
  }

  /** Bouncy comic wing-flap whoosh with subtle pitch variation */
  public playFlap(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const now = ctx.currentTime;
    const pitchJitter = 0.93 + Math.random() * 0.14;

    // Bouncy rising triangle blip
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240 * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(520 * pitchJitter, now + 0.095);
    osc.frequency.exponentialRampToValueAtTime(360 * pitchJitter, now + 0.14);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.145);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);

    // Soft filtered air-whoosh
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(900 * pitchJitter, now);
      filter.frequency.exponentialRampToValueAtTime(2100 * pitchJitter, now + 0.09);
      filter.Q.value = 1.6;

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.14, now + 0.02);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.sfxGain);
      noise.start(now);
      noise.stop(now + 0.12);
    }
  }

  /** Crisp two-note arcade chime for passing a pipe (+1) */
  public playScore(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const now = ctx.currentTime;
    const notes = [880, 1174.66]; // A5 -> D6
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.24, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.2);

      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(start);
      osc.stop(start + 0.21);
    });
  }

  /** Upbeat dragon arcade fanfare on Level Up */
  public playLevelUp(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const now = ctx.currentTime;
    const fanfare = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
    fanfare.forEach((freq, idx) => {
      const start = now + idx * 0.075;
      const dur = idx === fanfare.length - 1 ? 0.36 : 0.14;
      const osc = ctx.createOscillator();
      const harmonic = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      harmonic.type = 'square';
      osc.frequency.setValueAtTime(freq, start);
      harmonic.frequency.setValueAtTime(freq * 2, start);

      const hGain = ctx.createGain();
      hGain.gain.value = 0.08;

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.26, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);

      osc.connect(gain);
      harmonic.connect(hGain);
      hGain.connect(gain);
      gain.connect(this.sfxGain!);

      osc.start(start);
      harmonic.start(start);
      osc.stop(start + dur + 0.02);
      harmonic.stop(start + dur + 0.02);
    });
  }

  /** Dramatic comic BONK followed immediately by the clipped crying cat meme audio */
  public playCrash(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    this.stopCrashCry();
    const now = ctx.currentTime;

    // 1. Punchy Comic BONK thud
    const bonkOsc = ctx.createOscillator();
    const bonkGain = ctx.createGain();
    bonkOsc.type = 'sawtooth';
    bonkOsc.frequency.setValueAtTime(260, now);
    bonkOsc.frequency.exponentialRampToValueAtTime(62, now + 0.15);

    bonkGain.gain.setValueAtTime(0.36, now);
    bonkGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    bonkOsc.connect(bonkGain);
    bonkGain.connect(this.sfxGain);
    bonkOsc.start(now);
    bonkOsc.stop(now + 0.19);

    // Impact crunch noise
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1200, now);
      lp.frequency.exponentialRampToValueAtTime(220, now + 0.13);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.24, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      noise.connect(lp);
      lp.connect(ng);
      ng.connect(this.sfxGain);
      noise.start(now);
      noise.stop(now + 0.16);
    }

    // 2. Clipped Crying Cat Meme Audio (1.71s -> 5.11s) synced with crash & Game Over card
    if (this.cryBuffer) {
      const startWhen = now + CRY_CAT_CLIP.delayAfterBonkSec;
      const safeOffset = Math.min(CRY_CAT_CLIP.startSec, Math.max(0, this.cryBuffer.duration - 0.5));
      const safeDuration = Math.min(CRY_CAT_CLIP.durationSec, this.cryBuffer.duration - safeOffset);

      const src = ctx.createBufferSource();
      src.buffer = this.cryBuffer;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, startWhen);
      gain.gain.linearRampToValueAtTime(1.05, startWhen + CRY_CAT_CLIP.fadeInSec);
      const fadeOutStart = Math.max(
        startWhen + CRY_CAT_CLIP.fadeInSec,
        startWhen + safeDuration - CRY_CAT_CLIP.fadeOutSec
      );
      gain.gain.setValueAtTime(1.05, fadeOutStart);
      gain.gain.exponentialRampToValueAtTime(0.001, startWhen + safeDuration);

      src.connect(gain);
      gain.connect(this.sfxGain);

      this.activeCrySource = src;
      this.activeCryGain = gain;
      src.onended = () => {
        if (this.activeCrySource === src) {
          this.activeCrySource = null;
          this.activeCryGain = null;
        }
      };

      src.start(startWhen, safeOffset, safeDuration);
      return;
    }

    // Resilient HTMLAudioElement clip fallback if Web Audio decode is still in flight
    if (typeof Audio !== 'undefined') {
      if (!this.fallbackCryAudio) {
        this.fallbackCryAudio = new Audio(ASSETS.cryCatAudio);
        this.fallbackCryAudio.preload = 'auto';
      }
      const el = this.fallbackCryAudio;
      el.volume = 0.82;
      try {
        el.currentTime = CRY_CAT_CLIP.startSec;
      } catch {
        // Ignore if metadata not loaded yet
      }
      this.fallbackStopTimer = window.setTimeout(() => {
        if (this.muted) return;
        el.play().catch(() => {
          // Ignore autoplay rejections
        });
        this.fallbackStopTimer = window.setTimeout(() => {
          el.pause();
          this.fallbackStopTimer = null;
        }, CRY_CAT_CLIP.durationSec * 1000);
      }, CRY_CAT_CLIP.delayAfterBonkSec * 1000);
    }
  }

  /** Happy celebration fanfare when beating Personal Best score */
  public playNewBest(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const now = ctx.currentTime;
    const melody = [
      { f: 523.25, t: 0.0, d: 0.11 },
      { f: 659.25, t: 0.1, d: 0.11 },
      { f: 783.99, t: 0.2, d: 0.11 },
      { f: 1046.5, t: 0.3, d: 0.16 },
      { f: 987.77, t: 0.45, d: 0.1 },
      { f: 1046.5, t: 0.56, d: 0.42 },
    ];

    melody.forEach((n) => {
      const t0 = now + n.t;
      const osc = ctx.createOscillator();
      const sparkle = ctx.createOscillator();
      const gain = ctx.createGain();
      const sGain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.f, t0);
      sparkle.type = 'sine';
      sparkle.frequency.setValueAtTime(n.f * 2, t0);
      sGain.gain.value = 0.14;

      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.25, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + n.d);

      osc.connect(gain);
      sparkle.connect(sGain);
      sGain.connect(gain);
      gain.connect(this.sfxGain!);

      osc.start(t0);
      sparkle.start(t0);
      osc.stop(t0 + n.d + 0.02);
      sparkle.stop(t0 + n.d + 0.02);
    });
  }

  /** Upbeat, cheerful chibi-fantasy arcade flight BGM loop */
  public startMusic(): void {
    if (this.muted || this.bgmPlaying) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) return;

    this.bgmPlaying = true;
    this.bgmStep = 0;

    // Cheerful bouncy 16-step melody in C Major pentatonic + playful bass
    const lead = [
      523.25, 0, 659.25, 783.99, 880.0, 0, 783.99, 659.25,
      587.33, 0, 659.25, 783.99, 1046.5, 0, 880.0, 783.99,
      659.25, 0, 783.99, 880.0, 1046.5, 0, 880.0, 783.99,
      659.25, 587.33, 523.25, 587.33, 659.25, 0, 523.25, 0,
    ];
    const bass = [
      130.81, 0, 196.0, 0, 146.83, 0, 196.0, 0,
      146.83, 0, 220.0, 0, 196.0, 0, 146.83, 0,
      164.81, 0, 196.0, 0, 174.61, 0, 220.0, 0,
      196.0, 0, 146.83, 0, 130.81, 0, 196.0, 0,
    ];

    const stepMs = 155;
    const playTick = () => {
      if (!this.bgmPlaying || this.muted || !this.ctx || !this.musicGain) return;
      if (this.ctx.state !== 'running') return;

      const idx = this.bgmStep % lead.length;
      const now = this.ctx.currentTime;

      const lFreq = lead[idx];
      if (lFreq > 0) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(lFreq, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.28, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.connect(g);
        g.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 0.145);
      }

      const bFreq = bass[idx];
      if (bFreq > 0) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(bFreq, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.22, now + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.connect(g);
        g.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 0.17);
      }

      this.bgmStep++;
    };

    playTick();
    this.bgmTimer = window.setInterval(playTick, stepMs);
  }

  public stopMusic(): void {
    this.bgmPlaying = false;
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

export const dragonAudio = new DragonAudioEngine();
