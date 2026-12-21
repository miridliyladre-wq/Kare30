import { MusicMood } from "../types/studio";

/**
 * Real-time Web Audio API studio mixer that synthesizes clean musical backing tracks
 * and mixes AI Turkish voiceovers + user audio into both speaker output and a
 * MediaStreamAudioDestinationNode for full video+audio recording export.
 */
export class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;
  private exportDest: MediaStreamAudioDestinationNode | null = null;

  private schedulerId: number | null = null;
  private nextStepTime = 0;
  private currentStep = 0;
  private isPlaying = false;

  private mood: MusicMood = "lofi";
  private musicVolume = 0.45;
  private voiceVolume = 0.95;
  private muted = false;

  private voiceBuffer: AudioBuffer | null = null;
  private voiceSource: AudioBufferSourceNode | null = null;
  private customMusicBuffer: AudioBuffer | null = null;
  private customMusicSource: AudioBufferSourceNode | null = null;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.voiceGain = this.ctx.createGain();
      this.exportDest = this.ctx.createMediaStreamDestination();

      this.musicGain.connect(this.masterGain);
      this.voiceGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.masterGain.connect(this.exportDest);

      this.applyVolumes();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public getExportAudioStream(): MediaStream {
    this.ensureContext();
    return this.exportDest!.stream;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    this.applyVolumes();
  }

  public setConfig(mood: MusicMood, musicVolume: number, voiceVolume: number) {
    this.mood = mood;
    this.musicVolume = musicVolume;
    this.voiceVolume = voiceVolume;
    this.applyVolumes();
  }

  private applyVolumes() {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.voiceGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, now, 0.03);
    // Gentle auto-ducking when voiceover is present
    const duckFactor = this.voiceBuffer ? 0.65 : 1;
    this.musicGain.gain.setTargetAtTime(this.musicVolume * duckFactor, now, 0.05);
    this.voiceGain.gain.setTargetAtTime(this.voiceVolume, now, 0.05);
  }

  public async loadVoiceoverFromUrl(url: string | undefined) {
    if (!url) {
      this.voiceBuffer = null;
      this.applyVolumes();
      return;
    }
    const ctx = this.ensureContext();
    const res = await fetch(url);
    const arr = await res.arrayBuffer();
    this.voiceBuffer = await ctx.decodeAudioData(arr);
    this.applyVolumes();
  }

  public async loadCustomMusicFromUrl(url: string | undefined) {
    if (!url) {
      this.customMusicBuffer = null;
      return;
    }
    const ctx = this.ensureContext();
    const res = await fetch(url);
    const arr = await res.arrayBuffer();
    this.customMusicBuffer = await ctx.decodeAudioData(arr);
  }

  public start(offsetSec = 0) {
    const ctx = this.ensureContext();
    this.stop();
    this.isPlaying = true;
    this.applyVolumes();

    // Start AI Voiceover synced to offsetSec
    if (this.voiceBuffer && offsetSec < this.voiceBuffer.duration) {
      const vSrc = ctx.createBufferSource();
      vSrc.buffer = this.voiceBuffer;
      vSrc.connect(this.voiceGain!);
      vSrc.start(ctx.currentTime + 0.04, Math.max(0, offsetSec));
      this.voiceSource = vSrc;
    }

    // Start custom uploaded music if provided
    if (this.customMusicBuffer) {
      const mSrc = ctx.createBufferSource();
      mSrc.buffer = this.customMusicBuffer;
      mSrc.loop = true;
      mSrc.connect(this.musicGain!);
      mSrc.start(ctx.currentTime + 0.04, offsetSec % this.customMusicBuffer.duration);
      this.customMusicSource = mSrc;
      return;
    }

    if (this.mood === "none") return;

    this.currentStep = Math.floor(offsetSec * 4) % 32;
    this.nextStepTime = ctx.currentTime + 0.05;
    this.schedulerId = window.setInterval(() => this.scheduleLoop(), 40);
  }

  public async dispose() {
    this.stop();
    if (this.ctx && this.ctx.state !== "closed") await this.ctx.close();
  }

  public stop() {
    this.isPlaying = false;
    if (this.schedulerId !== null) {
      clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    if (this.voiceSource) {
      try {
        this.voiceSource.stop();
      } catch {
        // already stopped
      }
      this.voiceSource.disconnect();
      this.voiceSource = null;
    }
    if (this.customMusicSource) {
      try {
        this.customMusicSource.stop();
      } catch {
        // already stopped
      }
      this.customMusicSource.disconnect();
      this.customMusicSource = null;
    }
  }

  private getStepSeconds(): number {
    switch (this.mood) {
      case "upbeat":
        return 60 / 116 / 2; // 8th notes at 116 BPM
      case "cinematic":
        return 60 / 72 / 2;
      case "ambient":
        return 60 / 64 / 2;
      case "lofi":
      default:
        return 60 / 84 / 2;
    }
  }

  private scheduleLoop() {
    if (!this.isPlaying || !this.ctx || !this.musicGain) return;
    const lookahead = 0.16;
    while (this.nextStepTime < this.ctx.currentTime + lookahead) {
      this.triggerStep(this.currentStep, this.nextStepTime);
      this.nextStepTime += this.getStepSeconds();
      this.currentStep = (this.currentStep + 1) % 32;
    }
  }

  private playWarmChord(freqs: number[], time: number, duration: number, gainLevel: number) {
    if (!this.ctx || !this.musicGain) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(this.mood === "cinematic" ? 1300 : 1050, time);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gainLevel, time + 0.08);
    env.gain.exponentialRampToValueAtTime(0.0008, time + duration);

    filter.connect(env);
    env.connect(this.musicGain);

    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      osc.type = this.mood === "ambient" ? "sine" : "triangle";
      osc.frequency.setValueAtTime(f, time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + duration + 0.05);
    }
  }

  private playKick(time: number, punch = 0.28) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(125, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);

    env.gain.setValueAtTime(punch, time);
    env.gain.exponentialRampToValueAtTime(0.001, time + 0.22);

    osc.connect(env);
    env.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.24);
  }

  private playSoftHat(time: number, level = 0.045) {
    if (!this.ctx || !this.musicGain) return;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.035);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(6500, time);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(level, time);

    src.connect(hp);
    hp.connect(env);
    env.connect(this.musicGain);
    src.start(time);
  }

  private triggerStep(step: number, time: number) {
    // Rich warm 4-bar chord progressions (Fmaj7 - Em7 - Dm7 - Cmaj7)
    const chords = [
      [174.61, 220.0, 261.63, 329.63],
      [164.81, 196.0, 246.94, 293.66],
      [146.83, 174.61, 220.0, 261.63],
      [130.81, 164.81, 196.0, 246.94],
    ];
    const bar = Math.floor(step / 8);

    if (this.mood === "lofi") {
      if (step % 8 === 0) {
        this.playWarmChord(chords[bar], time, 2.3, 0.13);
      }
      if (step % 8 === 0 || step % 8 === 5) this.playKick(time, 0.24);
      if (step % 2 === 1) this.playSoftHat(time, 0.032);
    } else if (this.mood === "upbeat") {
      if (step % 4 === 0) {
        this.playWarmChord(chords[bar], time, 0.9, 0.11);
      }
      if (step % 2 === 0) this.playKick(time, 0.28);
      if (step % 2 === 1) this.playSoftHat(time, 0.055);
    } else if (this.mood === "cinematic") {
      if (step % 8 === 0) {
        this.playWarmChord(chords[bar], time, 3.2, 0.15);
      }
      if (step % 4 === 2) {
        const arp = chords[bar][step % 4] * 2;
        this.playWarmChord([arp], time, 0.9, 0.07);
      }
    } else if (this.mood === "ambient") {
      if (step % 16 === 0) {
        this.playWarmChord(chords[bar], time, 5.2, 0.13);
      }
    }
  }
}
