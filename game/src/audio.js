// Every sound in the game is synthesized with WebAudio — no audio files,
// no network, nothing to download. The context is created on the first
// user gesture (browsers refuse to start audio before one) and each effect
// is a short oscillator sweep or a burst of filtered noise. M mutes.
export class SoundFX {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.noiseBuffer = null;
  }

  /** Build the audio context. Call from a click or key press. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return;
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.35;
    this.master.connect(this.ctx.destination);
    // Half a second of white noise, reused by every explosion.
    const length = Math.floor(this.ctx.sampleRate * 0.5);
    this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.35;
    return this.muted;
  }

  /** One tone sliding from `from` Hz to `to` Hz over `seconds`. */
  tone(from, to, seconds, type, volume, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(1, from), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  /** A burst of low-passed noise, for explosions and impacts. */
  noise(seconds, volume, filterFreq, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(t0);
    source.stop(t0 + seconds + 0.02);
  }

  shoot() {
    this.tone(720, 240, 0.09, 'square', 0.12);
  }

  /** A rock breaking: bigger rocks boom lower and longer. */
  breakRock(size) {
    const big = size === 'large';
    this.noise(big ? 0.35 : 0.22, big ? 0.5 : 0.32, big ? 700 : 1200);
    this.tone(big ? 160 : 220, 50, big ? 0.3 : 0.18, 'sine', 0.3);
  }

  hit() {
    this.noise(0.4, 0.55, 500);
    this.tone(200, 40, 0.4, 'sawtooth', 0.3);
  }

  /** Pickup chime: the pitch climbs with the combo, so a hot streak sings. */
  pickup(combo) {
    const base = 520 * Math.pow(1.059, Math.min(combo, 12));
    this.tone(base, base * 1.5, 0.12, 'sine', 0.22);
  }

  powerup() {
    this.tone(440, 440, 0.08, 'triangle', 0.2);
    this.tone(660, 660, 0.08, 'triangle', 0.2, 0.08);
    this.tone(880, 880, 0.14, 'triangle', 0.22, 0.16);
  }

  waveStart(wave) {
    this.tone(330, 330, 0.1, 'triangle', 0.2);
    this.tone(415, 415, 0.1, 'triangle', 0.2, 0.1);
    this.tone(494 + wave * 8, 494 + wave * 8, 0.18, 'triangle', 0.22, 0.2);
  }

  extraLife() {
    [523, 659, 784, 1047].forEach((freq, i) => this.tone(freq, freq, 0.12, 'sine', 0.2, i * 0.09));
  }

  gameOver() {
    [392, 330, 262, 196].forEach((freq, i) => this.tone(freq, freq * 0.94, 0.28, 'triangle', 0.22, i * 0.22));
  }
}
