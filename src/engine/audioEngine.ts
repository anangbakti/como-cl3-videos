import { TOTAL_DURATION } from '../data/subtitles';
import { clamp } from './timelineMath';

export interface MixerVolumes {
  vo: number; // 0..1 (default 1.0)
  bgm: number; // 0..1 (default 0.25)
  sfx: number; // 0..1 (default 0.6)
}

export interface SfxCue {
  time: number;
  type: 'boom' | 'whoosh' | 'punch';
}

export const SFX_CUES: SfxCue[] = [
  { time: 1.7, type: 'boom' },
  { time: 3.5, type: 'whoosh' },
  { time: 11.0, type: 'whoosh' },
  { time: 11.3, type: 'punch' },
  { time: 12.9, type: 'punch' },
  { time: 15.0, type: 'punch' },
  { time: 18.0, type: 'whoosh' },
  { time: 21.0, type: 'boom' },
  { time: 29.8, type: 'whoosh' },
  { time: 33.4, type: 'punch' },
  { time: 34.3, type: 'punch' },
];

const BPM = 128;
const SIXTEENTH_SEC = 60 / BPM / 4; // ~0.1171875s per 16th note
// Driving D-minor epic sport bassline (Hz)
const BASS_PATTERN_HZ = [
  73.42, 73.42, 73.42, 73.42, // D2
  73.42, 73.42, 87.31, 82.41, // D2 -> F2 -> E2
  65.41, 65.41, 65.41, 65.41, // C2
  58.27, 58.27, 65.41, 73.42, // Bb1 -> C2 -> D2
];

const ARP_PATTERN_HZ = [
  293.66, 349.23, 440.0, 587.33, // Dm7
  523.25, 440.0, 349.23, 329.63,
];

/**
 * Web Audio API engine managing VO (master clock when loaded), procedural/custom BGM,
 * procedural SFX, 3-channel mixer, and MediaStreamDestination for 60 FPS video export.
 */
export class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private voGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private mediaDest: MediaStreamAudioDestinationNode | null = null;

  private voBuffer: AudioBuffer | null = null;
  private customBgmBuffer: AudioBuffer | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private activeVoSource: AudioBufferSourceNode | null = null;
  private activeBgmSource: AudioBufferSourceNode | null = null;

  private volumes: MixerVolumes = { vo: 1.0, bgm: 0.25, sfx: 0.6 };

  private isPlaying = false;
  private playStartCtxTime = 0;
  private playStartOffset = 0;
  private lastScheduledBgmStep = -1;
  private triggeredSfx = new Set<number>();

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 1;

      this.voGain = this.ctx.createGain();
      this.bgmGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.voGain.gain.value = this.volumes.vo;
      this.bgmGain.gain.value = this.volumes.bgm;
      this.sfxGain.gain.value = this.volumes.sfx;

      this.voGain.connect(this.masterGain);
      this.bgmGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);

      this.masterGain.connect(this.ctx.destination);
      this.mediaDest = this.ctx.createMediaStreamDestination();
      this.masterGain.connect(this.mediaDest);

      // Create reusable 1.5s white noise buffer for whoosh/hi-hat synthesis
      const len = Math.floor(this.ctx.sampleRate * 1.5);
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    return this.ctx;
  }

  public async decodeFile(file: File): Promise<AudioBuffer> {
    const ctx = this.ensureContext();
    const arrayBuffer = await file.arrayBuffer();
    return ctx.decodeAudioData(arrayBuffer.slice(0));
  }

  public setVoBuffer(buffer: AudioBuffer | null): void {
    this.voBuffer = buffer;
    if (this.isPlaying) {
      const current = this.getMasterClockTime();
      this.stop();
      void this.playFrom(current);
    }
  }

  public hasVo(): boolean {
    return this.voBuffer !== null;
  }

  public setCustomBgmBuffer(buffer: AudioBuffer | null): void {
    this.customBgmBuffer = buffer;
    if (this.isPlaying) {
      const current = this.getMasterClockTime();
      this.stop();
      void this.playFrom(current);
    }
  }

  public setVolumes(next: MixerVolumes): void {
    this.volumes = {
      vo: clamp(next.vo, 0, 1),
      bgm: clamp(next.bgm, 0, 1),
      sfx: clamp(next.sfx, 0, 1),
    };
    if (this.ctx && this.voGain && this.bgmGain && this.sfxGain) {
      const now = this.ctx.currentTime;
      this.voGain.gain.setTargetAtTime(this.volumes.vo, now, 0.02);
      this.bgmGain.gain.setTargetAtTime(this.volumes.bgm, now, 0.02);
      this.sfxGain.gain.setTargetAtTime(this.volumes.sfx, now, 0.02);
    }
  }

  public getExportStream(): MediaStream {
    this.ensureContext();
    return this.mediaDest!.stream;
  }

  /**
   * Starts synchronized playback of VO (acting as master clock), BGM, and SFX from offsetSec.
   */
  public async playFrom(offsetSec: number): Promise<void> {
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    this.stopSourcesOnly();

    const safeOffset = clamp(offsetSec, 0, TOTAL_DURATION);
    const startAt = ctx.currentTime + 0.03;

    this.playStartCtxTime = startAt;
    this.playStartOffset = safeOffset;
    this.isPlaying = true;
    this.lastScheduledBgmStep = Math.floor(safeOffset / SIXTEENTH_SEC) - 1;
    this.triggeredSfx.clear();

    // Mark SFX before offset as already played so they don't fire immediately on scrub-play
    SFX_CUES.forEach((cue, idx) => {
      if (cue.time < safeOffset - 0.02) {
        this.triggeredSfx.add(idx);
      }
    });

    // 1. Start VO buffer anchored exactly to startAt (this locks the master clock to VO)
    if (this.voBuffer && this.voGain && safeOffset < this.voBuffer.duration) {
      const voSrc = ctx.createBufferSource();
      voSrc.buffer = this.voBuffer;
      voSrc.connect(this.voGain);
      voSrc.start(startAt, safeOffset);
      this.activeVoSource = voSrc;
    }

    // 2. Start custom BGM buffer if user uploaded one
    if (this.customBgmBuffer && this.bgmGain) {
      const bgmSrc = ctx.createBufferSource();
      bgmSrc.buffer = this.customBgmBuffer;
      bgmSrc.loop = true;

      // Apply fade-out envelope from 36.5s to 37.5s
      const fadeEnv = ctx.createGain();
      fadeEnv.gain.setValueAtTime(1, startAt);
      const fadeStartOffset = Math.max(0, 36.5 - safeOffset);
      const fadeEndOffset = Math.max(0.05, TOTAL_DURATION - safeOffset);
      fadeEnv.gain.setValueAtTime(1, startAt + fadeStartOffset);
      fadeEnv.gain.linearRampToValueAtTime(0.0001, startAt + fadeEndOffset);

      bgmSrc.connect(fadeEnv);
      fadeEnv.connect(this.bgmGain);
      bgmSrc.start(startAt, safeOffset % this.customBgmBuffer.duration);
      this.activeBgmSource = bgmSrc;
    }

    // Kick off initial lookahead scheduling immediately
    this.tickScheduler();
  }

  /**
   * Returns precise timeline time anchored to the Web Audio hardware clock
   * (100% locked to VO audio buffer playback when VO is loaded).
   */
  public getMasterClockTime(): number {
    if (!this.isPlaying || !this.ctx) {
      return this.playStartOffset;
    }
    const elapsed = Math.max(0, this.ctx.currentTime - this.playStartCtxTime);
    return clamp(this.playStartOffset + elapsed, 0, TOTAL_DURATION);
  }

  /**
   * Called every animation frame while playing to schedule upcoming procedural BGM beats
   * and SFX with sub-millisecond Web Audio precision (lookahead = 140ms).
   */
  public tickScheduler(): void {
    if (!this.isPlaying || !this.ctx) {
      return;
    }

    const currentTimeline = this.getMasterClockTime();
    const lookaheadTimeline = Math.min(TOTAL_DURATION, currentTimeline + 0.14);

    // 1. Schedule procedural 128 BPM sport/epic BGM when no custom BGM is uploaded
    if (!this.customBgmBuffer) {
      const maxStep = Math.floor(lookaheadTimeline / SIXTEENTH_SEC);
      for (let step = this.lastScheduledBgmStep + 1; step <= maxStep; step += 1) {
        const stepTimeline = step * SIXTEENTH_SEC;
        if (stepTimeline >= TOTAL_DURATION) break;
        const when = this.playStartCtxTime + (stepTimeline - this.playStartOffset);
        if (when >= this.ctx.currentTime - 0.05) {
          this.scheduleProceduralBgmStep(step, stepTimeline, Math.max(when, this.ctx.currentTime));
        }
        this.lastScheduledBgmStep = step;
      }
    }

    // 2. Schedule procedural SFX cues (Boom, Whoosh, Punch/Pop)
    for (let i = 0; i < SFX_CUES.length; i += 1) {
      if (this.triggeredSfx.has(i)) continue;
      const cue = SFX_CUES[i];
      if (cue.time <= lookaheadTimeline) {
        this.triggeredSfx.add(i);
        const when = this.playStartCtxTime + (cue.time - this.playStartOffset);
        if (when >= this.ctx.currentTime - 0.06) {
          this.triggerSfx(cue.type, Math.max(when, this.ctx.currentTime));
        }
      }
    }
  }

  private scheduleProceduralBgmStep(step: number, timelineSec: number, when: number): void {
    if (!this.ctx || !this.bgmGain) return;

    // Fade out from 36.5s to 37.5s
    const fadeMul = timelineSec >= 36.5 ? clamp((TOTAL_DURATION - timelineSec) / 1.0, 0, 1) : 1;
    if (fadeMul <= 0.005) return;

    // Intensity zones: intro (0-11s), rising (11-18s), climax (18-36.5s)
    const intensity = timelineSec >= 18.0 ? 1.0 : timelineSec >= 11.0 ? 0.78 : 0.56;
    const stepInBar = step % 16;

    // 4-on-the-floor punchy kick (steps 0, 4, 8, 12)
    if (stepInBar % 4 === 0) {
      this.synthKick(when, 0.85 * intensity * fadeMul);
    }

    // Driving 16th-note sport bass pulse
    const bassPlay =
      intensity >= 0.78 || stepInBar % 2 === 0;
    if (bassPlay) {
      const freq = BASS_PATTERN_HZ[stepInBar];
      this.synthBass(when, freq, 0.34 * intensity * fadeMul, intensity >= 0.78 ? 1100 : 520);
    }

    // Crisp hi-hats (offbeats in intro, 16ths in rising/climax)
    if (stepInBar % 4 === 2 || (intensity >= 0.78 && stepInBar % 2 === 1)) {
      const accent = stepInBar % 4 === 2 ? 0.22 : 0.11;
      this.synthHiHat(when, accent * intensity * fadeMul, stepInBar % 4 === 2 ? 0.065 : 0.032);
    }

    // Climax epic sport synth lead stab & arp (from 11s lightly, full at 18s)
    if (timelineSec >= 11.0 && stepInBar % 2 === 0) {
      const arpFreq = ARP_PATTERN_HZ[(step / 2) % ARP_PATTERN_HZ.length];
      const level = timelineSec >= 18.0 ? 0.16 : 0.08;
      this.synthEpicArp(when, arpFreq, level * fadeMul);
    }
  }

  private synthKick(when: number, level: number): void {
    if (!this.ctx || !this.bgmGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, when);
    osc.frequency.exponentialRampToValueAtTime(42, when + 0.09);

    gain.gain.setValueAtTime(level, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.16);

    osc.connect(gain);
    gain.connect(this.bgmGain);
    osc.start(when);
    osc.stop(when + 0.17);
  }

  private synthBass(when: number, freq: number, level: number, cutoff: number): void {
    if (!this.ctx || !this.bgmGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, when);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, when);
    filter.frequency.exponentialRampToValueAtTime(190, when + 0.1);
    filter.Q.value = 3.2;

    gain.gain.setValueAtTime(level, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.11);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmGain);
    osc.start(when);
    osc.stop(when + 0.12);
  }

  private synthHiHat(when: number, level: number, duration: number): void {
    if (!this.ctx || !this.bgmGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(7500, when);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(level, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmGain);
    src.start(when, Math.random() * 0.5, duration + 0.01);
  }

  private synthEpicArp(when: number, freq: number, level: number): void {
    if (!this.ctx || !this.bgmGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, when);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq * 2.2, when);
    filter.Q.value = 1.6;

    gain.gain.setValueAtTime(0.001, when);
    gain.gain.linearRampToValueAtTime(level, when + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.21);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmGain);
    osc.start(when);
    osc.stop(when + 0.22);
  }

  private triggerSfx(type: SfxCue['type'], when: number): void {
    if (!this.ctx || !this.sfxGain) return;

    if (type === 'boom') {
      // Cinematic sub bass impact boom
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(125, when);
      osc.frequency.exponentialRampToValueAtTime(28, when + 0.55);

      gain.gain.setValueAtTime(0.95, when);
      gain.gain.exponentialRampToValueAtTime(0.001, when + 0.72);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(when);
      osc.stop(when + 0.75);

      // Crisp metallic punch layer
      if (this.noiseBuffer) {
        const noise = this.ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1600, when);
        lp.frequency.exponentialRampToValueAtTime(140, when + 0.25);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.45, when);
        ng.gain.exponentialRampToValueAtTime(0.001, when + 0.28);
        noise.connect(lp);
        lp.connect(ng);
        ng.connect(this.sfxGain);
        noise.start(when, 0, 0.3);
      }
    } else if (type === 'whoosh') {
      // Bandpass swept air whoosh
      if (!this.noiseBuffer) return;
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 2.6;
      bp.frequency.setValueAtTime(280, when);
      bp.frequency.exponentialRampToValueAtTime(2600, when + 0.16);
      bp.frequency.exponentialRampToValueAtTime(420, when + 0.34);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, when);
      gain.gain.linearRampToValueAtTime(0.52, when + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, when + 0.36);

      noise.connect(bp);
      bp.connect(gain);
      gain.connect(this.sfxGain);
      noise.start(when, 0.1, 0.38);
    } else if (type === 'punch') {
      // Snappy scoreboard slam / pop
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(260, when);
      osc.frequency.exponentialRampToValueAtTime(58, when + 0.11);

      gain.gain.setValueAtTime(0.72, when);
      gain.gain.exponentialRampToValueAtTime(0.001, when + 0.16);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(when);
      osc.stop(when + 0.18);

      // High snap pop
      const snap = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      snap.type = 'sine';
      snap.frequency.setValueAtTime(880, when);
      snap.frequency.exponentialRampToValueAtTime(220, when + 0.05);
      sg.gain.setValueAtTime(0.28, when);
      sg.gain.exponentialRampToValueAtTime(0.001, when + 0.06);
      snap.connect(sg);
      sg.connect(this.sfxGain);
      snap.start(when);
      snap.stop(when + 0.07);
    }
  }

  private stopSourcesOnly(): void {
    if (this.activeVoSource) {
      try {
        this.activeVoSource.stop();
        this.activeVoSource.disconnect();
      } catch {
        // already stopped
      }
      this.activeVoSource = null;
    }
    if (this.activeBgmSource) {
      try {
        this.activeBgmSource.stop();
        this.activeBgmSource.disconnect();
      } catch {
        // already stopped
      }
      this.activeBgmSource = null;
    }
  }

  public stop(): void {
    if (this.isPlaying) {
      this.playStartOffset = this.getMasterClockTime();
    }
    this.isPlaying = false;
    this.stopSourcesOnly();
  }

  public setPausedTime(offsetSec: number): void {
    this.playStartOffset = clamp(offsetSec, 0, TOTAL_DURATION);
  }

  public dispose(): void {
    this.stop();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
