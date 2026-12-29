import { ANGKLUNG_NOTES } from "../data/angklungNotes";

const SILENCE_THRESHOLD = 0.015;
const ATTACK_SECONDS = 0.015;
const RELEASE_SECONDS = 0.16;
const CROSSFADE_SECONDS = 0.075;

function createSeamlessLoopBuffer(audioCtx, buffer) {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const totalSamples = buffer.length;

  let startIdx = 0;
  let endIdx = totalSamples;

  // Detect leading silence across all channels
  const margin = Math.floor(sampleRate * 0.015);
  outerStart: for (let i = 0; i < totalSamples; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      if (Math.abs(buffer.getChannelData(ch)[i]) > SILENCE_THRESHOLD) {
        startIdx = Math.max(0, i - margin);
        break outerStart;
      }
    }
  }

  // Detect trailing silence across all channels
  outerEnd: for (let i = totalSamples - 1; i > startIdx; i--) {
    for (let ch = 0; ch < numChannels; ch++) {
      if (Math.abs(buffer.getChannelData(ch)[i]) > SILENCE_THRESHOLD) {
        endIdx = Math.min(totalSamples, i + margin);
        break outerEnd;
      }
    }
  }

  const trimmedLength = endIdx - startIdx;
  if (trimmedLength < sampleRate * 0.35) {
    return buffer;
  }

  const fadeSamples = Math.min(
    Math.floor(sampleRate * CROSSFADE_SECONDS),
    Math.floor(trimmedLength * 0.18)
  );
  const outLength = trimmedLength - fadeSamples;

  if (fadeSamples < 32 || outLength < fadeSamples * 2) {
    return buffer;
  }

  const loopBuffer = audioCtx.createBuffer(numChannels, outLength, sampleRate);

  for (let ch = 0; ch < numChannels; ch++) {
    const src = buffer.getChannelData(ch);
    const dst = loopBuffer.getChannelData(ch);

    // Equal-power crossfade between tail and head so the loop wraps seamlessly
    for (let i = 0; i < fadeSamples; i++) {
      const t = i / fadeSamples;
      const tailSample = src[endIdx - fadeSamples + i];
      const headSample = src[startIdx + i];
      dst[i] =
        tailSample * Math.cos(t * Math.PI * 0.5) +
        headSample * Math.sin(t * Math.PI * 0.5);
    }

    for (let i = fadeSamples; i < outLength; i++) {
      dst[i] = src[startIdx + i];
    }
  }

  return loopBuffer;
}

class AngklungAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.buffers = new Map();
    this.fallbackAudios = new Map();
    this.activeVoices = new Map();
    this.volume = 0.85;
    this.muted = false;
    this.loadedCount = 0;
    this.totalCount = ANGKLUNG_NOTES.length;
    this.error = null;
    this.preloadPromise = null;
    this.listeners = new Set();
    this.useFallback = false;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    listener(this.getStatus());
    return () => {
      this.listeners.delete(listener);
    };
  }

  getStatus() {
    return {
      ready: this.loadedCount === this.totalCount && this.totalCount > 0,
      loadedCount: this.loadedCount,
      totalCount: this.totalCount,
      error: this.error,
      useFallback: this.useFallback,
    };
  }

  emitStatus() {
    const status = this.getStatus();
    this.listeners.forEach((fn) => fn(status));
  }

  ensureContext() {
    if (this.ctx) {
      return this.ctx;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      this.useFallback = true;
      return null;
    }

    try {
      this.ctx = new AudioCtx();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(14, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(4, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.004, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.16, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(
        this.muted ? 0 : this.volume,
        this.ctx.currentTime
      );

      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);
      return this.ctx;
    } catch {
      this.useFallback = true;
      return null;
    }
  }

  async unlock() {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch {
        // Ignore resume rejection if triggered outside a valid gesture
      }
    }
  }

  preload() {
    if (this.preloadPromise) {
      return this.preloadPromise;
    }

    const ctx = this.ensureContext();
    this.error = null;

    this.preloadPromise = Promise.all(
      ANGKLUNG_NOTES.map(async (note) => {
        try {
          if (!ctx || this.useFallback) {
            this.initFallbackAudio(note);
            this.loadedCount += 1;
            this.emitStatus();
            return;
          }

          const response = await fetch(note.soundUrl);
          if (!response.ok) {
            throw new Error(`HTTP ${response.status} loading ${note.soundUrl}`);
          }
          const arrayBuffer = await response.arrayBuffer();

          const decoded = await ctx.decodeAudioData(arrayBuffer);
          const seamless = createSeamlessLoopBuffer(ctx, decoded);
          this.buffers.set(note.id, seamless);
          this.loadedCount += 1;
          this.emitStatus();
        } catch (err) {
          // Graceful HTMLAudio fallback for this note
          this.initFallbackAudio(note);
          this.loadedCount += 1;
          if (!this.buffers.size && err) {
            this.error = "Some samples fell back to standard audio playback.";
          }
          this.emitStatus();
        }
      })
    );

    return this.preloadPromise;
  }

  initFallbackAudio(note) {
    if (this.fallbackAudios.has(note.id)) {
      return this.fallbackAudios.get(note.id);
    }
    const audio = new Audio(note.soundUrl);
    audio.preload = "auto";
    audio.loop = true;
    audio.volume = this.muted ? 0 : this.volume;
    this.fallbackAudios.set(note.id, audio);
    return audio;
  }

  setVolume(value) {
    const clamped = Math.max(0, Math.min(1, value));
    this.volume = clamped;
    this.applyGain();
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    this.applyGain();
  }

  applyGain() {
    const target = this.muted ? 0 : this.volume;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.02);
    }
    this.fallbackAudios.forEach((audio) => {
      audio.volume = target;
    });
  }

  startNote(noteId) {
    if (this.activeVoices.has(noteId)) {
      return;
    }

    const ctx = this.ensureContext();
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    const buffer = this.buffers.get(noteId);
    if (ctx && buffer && this.masterGain) {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = 0;
      source.loopEnd = buffer.duration;

      const voiceGain = ctx.createGain();
      const now = ctx.currentTime;
      voiceGain.gain.setValueAtTime(0.0001, now);
      voiceGain.gain.exponentialRampToValueAtTime(1, now + ATTACK_SECONDS);

      source.connect(voiceGain);
      voiceGain.connect(this.masterGain);
      source.start(now, 0);

      this.activeVoices.set(noteId, {
        type: "webaudio",
        source,
        gain: voiceGain,
        cleanupTimer: null,
      });
      return;
    }

    // Fallback: HTMLAudioElement
    const note = ANGKLUNG_NOTES.find((n) => n.id === noteId);
    if (!note) return;

    const audio = this.initFallbackAudio(note);
    audio.volume = this.muted ? 0 : this.volume;
    try {
      audio.currentTime = 0;
    } catch {
      // Ignore if metadata not loaded yet
    }
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {});
    }
    this.activeVoices.set(noteId, {
      type: "html",
      audio,
    });
  }

  stopNote(noteId) {
    const voice = this.activeVoices.get(noteId);
    if (!voice) {
      return;
    }
    this.activeVoices.delete(noteId);

    if (voice.type === "webaudio" && this.ctx) {
      const now = this.ctx.currentTime;
      const { source, gain } = voice;
      try {
        gain.gain.cancelScheduledValues(now);
        const currentValue = Math.max(0.0001, gain.gain.value);
        gain.gain.setValueAtTime(currentValue, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + RELEASE_SECONDS);
        source.stop(now + RELEASE_SECONDS + 0.03);
        window.setTimeout(() => {
          try {
            source.disconnect();
            gain.disconnect();
          } catch {
            // Already disconnected
          }
        }, Math.ceil((RELEASE_SECONDS + 0.08) * 1000));
      } catch {
        try {
          source.stop();
          source.disconnect();
          gain.disconnect();
        } catch {
          // Ignore already stopped source
        }
      }
      return;
    }

    if (voice.type === "html" && voice.audio) {
      try {
        voice.audio.pause();
        voice.audio.currentTime = 0;
      } catch {
        // Ignore
      }
    }
  }

  stopAll() {
    const ids = Array.from(this.activeVoices.keys());
    ids.forEach((id) => this.stopNote(id));
  }

  isPlaying(noteId) {
    return this.activeVoices.has(noteId);
  }
}

export const angklungAudio = new AngklungAudioEngine();
