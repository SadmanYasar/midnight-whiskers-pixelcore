// WebAudio Sample Engine powered by ElevenLabs Sound Effects
// Preloads & decodes all 14 MP3 buffers into AudioContext with clean WebAudio oscillator fallback.

const SOUND_FILES = {
  meow: './assets/audio/meow.mp3',
  meowReply: './assets/audio/meow-reply.mp3',
  step: './assets/audio/paw-step.mp3',
  hop: './assets/audio/hop.mp3',
  munch: './assets/audio/munch.mp3',
  zoomies: './assets/audio/zoomies.mp3',
  chime: './assets/audio/taiyaki-chime.mp3',
  clunk: './assets/audio/vending-clunk.mp3',
  boing: './assets/audio/yarn-boing.mp3',
  horn: './assets/audio/taxi-horn.mp3',
  uiSelect: './assets/audio/ui-select.mp3',
  uiConfirm: './assets/audio/ui-confirm.mp3',
  blip: './assets/audio/dialog-blip.mp3',
  ambience: './assets/audio/night-ambience.mp3'
};

export const AudioSys = {
  ctx: null,
  sfxGain: null,
  ambienceGain: null,
  ambienceSource: null,
  muted: false,
  ambienceEnabled: true,
  ambienceStarted: false,
  rawBuffers: new Map(),
  decodedBuffers: new Map(),
  preloading: null,

  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = this.muted ? 0 : 0.85;
        this.sfxGain.connect(this.ctx.destination);

        this.ambienceGain = this.ctx.createGain();
        this.ambienceGain.gain.value = 0.0;
        this.ambienceGain.connect(this.ctx.destination);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().then(() => this._decodePending()).catch(() => {});
    } else {
      this._decodePending();
    }
  },

  async preload(onProgress) {
    if (this.preloading) return this.preloading;
    this.preloading = (async () => {
      const entries = Object.entries(SOUND_FILES);
      let done = 0;
      await Promise.all(
        entries.map(async ([key, url]) => {
          try {
            const res = await fetch(url);
            if (res.ok) {
              const ab = await res.arrayBuffer();
              this.rawBuffers.set(key, ab);
              if (this.ctx) {
                try {
                  const decoded = await this.ctx.decodeAudioData(ab.slice(0));
                  this.decodedBuffers.set(key, decoded);
                } catch {
                  // Will decode once AudioContext unlocks on user gesture
                }
              }
            }
          } catch {
            // Keep oscillator fallback ready
          } finally {
            done++;
            onProgress?.(done / entries.length);
          }
        })
      );
    })();
    return this.preloading;
  },

  async _decodePending() {
    if (!this.ctx) return;
    for (const [key, ab] of this.rawBuffers.entries()) {
      if (!this.decodedBuffers.has(key)) {
        try {
          const decoded = await this.ctx.decodeAudioData(ab.slice(0));
          this.decodedBuffers.set(key, decoded);
          if (key === 'ambience' && this.ambienceStarted && !this.ambienceSource) {
            this._launchAmbienceLoop();
          }
        } catch {
          // ignore decode error
        }
      }
    }
  },

  _playBuffer(key, { gain = 0.75, rate = 1.0, jitter = 0.0 } = {}) {
    if (this.muted) return false;
    this.init();
    if (!this.ctx || !this.sfxGain) return false;
    const buf = this.decodedBuffers.get(key);
    if (!buf) return false;

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = Math.max(0.5, rate + (Math.random() - 0.5) * jitter);
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(g);
    g.connect(this.sfxGain);
    src.start(0);
    return true;
  },

  startAmbience() {
    this.ambienceStarted = true;
    this.init();
    if (!this.ctx) return;
    if (this.decodedBuffers.has('ambience') && !this.ambienceSource) {
      this._launchAmbienceLoop();
    } else {
      this._decodePending();
    }
  },

  _launchAmbienceLoop() {
    if (!this.ctx || !this.ambienceGain || this.ambienceSource) return;
    const buf = this.decodedBuffers.get('ambience');
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(this.ambienceGain);
    src.start(0);
    this.ambienceSource = src;
    this._updateAmbienceVolume();
  },

  _updateAmbienceVolume() {
    if (!this.ctx || !this.ambienceGain) return;
    const target = !this.muted && this.ambienceEnabled && this.ambienceStarted ? 0.24 : 0.0;
    this.ambienceGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.35);
  },

  setAmbienceEnabled(enabled) {
    this.ambienceEnabled = !!enabled;
    this._updateAmbienceVolume();
  },

  setMuted(muted) {
    this.muted = !!muted;
    if (this.ctx && this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.03);
    }
    this._updateAmbienceVolume();
  },

  playUiSelect() {
    if (this._playBuffer('uiSelect', { gain: 0.42, jitter: 0.04 })) return;
    this._osc(780, 960, 0.055, 'sine', 0.06);
  },

  playUiConfirm() {
    if (this._playBuffer('uiConfirm', { gain: 0.58 })) return;
    this._osc(660, 1046, 0.14, 'triangle', 0.09);
  },

  playMeow(pitchMul = 1.0) {
    if (this._playBuffer('meow', { gain: 0.82, rate: pitchMul, jitter: 0.08 })) return;
    this._osc(530 * pitchMul, 860 * pitchMul, 0.28, 'triangle', 0.12);
  },

  playMeowReply() {
    if (this._playBuffer('meowReply', { gain: 0.78, jitter: 0.10 })) return;
    this._osc(620, 790, 0.28, 'triangle', 0.11);
  },

  playStep() {
    if (this._playBuffer('step', { gain: 0.26, jitter: 0.18 })) return;
    this._osc(150, 65, 0.04, 'sine', 0.02);
  },

  playHop() {
    if (this._playBuffer('hop', { gain: 0.52, jitter: 0.08 })) return;
    this._osc(260, 480, 0.11, 'sine', 0.08);
  },

  playMunch() {
    if (this._playBuffer('munch', { gain: 0.72 })) return;
    this._osc(220, 95, 0.12, 'sawtooth', 0.05);
  },

  playZoomies() {
    if (this._playBuffer('zoomies', { gain: 0.78 })) return;
    this._osc(520, 1100, 0.28, 'sine', 0.10);
  },

  playChime() {
    if (this._playBuffer('chime', { gain: 0.82 })) return;
    this._osc(660, 1046, 0.26, 'sine', 0.10);
  },

  playClunk() {
    if (this._playBuffer('clunk', { gain: 0.80 })) return;
    this._osc(160, 95, 0.16, 'triangle', 0.10);
  },

  playBoing() {
    if (this._playBuffer('boing', { gain: 0.58, jitter: 0.12 })) return;
    this._osc(195, 385, 0.10, 'sine', 0.07);
  },

  playHorn() {
    if (this._playBuffer('horn', { gain: 0.65 })) return;
    this._osc(440, 554, 0.14, 'triangle', 0.05);
  },

  playBlip(pitch = 430) {
    if (this._playBuffer('blip', { gain: 0.24, rate: pitch / 430, jitter: 0.12 })) return;
    this._osc(pitch, pitch, 0.035, 'square', 0.018);
  },

  _osc(f0, f1, dur, type, vol) {
    if (this.muted) return;
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
};
