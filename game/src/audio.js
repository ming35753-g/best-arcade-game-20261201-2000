// Synthesized sound effects for ORE RUSH — no audio files.
// Everything is built from oscillators and filtered noise through one
// WebAudio graph. All calls are safe before any user gesture: the context
// is created lazily and every method silently no-ops when audio is
// unavailable (headless browsers, muted tabs).

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.noiseBuffer = null;
  }

  // Create the AudioContext on first use (must follow a user gesture in
  // most browsers). Safe to call repeatedly; safe to call before any
  // gesture — it just stays suspended until one arrives.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx !== null;
    }
    try {
      const AC =
        window.AudioContext ||
        window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.42;
      this.master.connect(this.ctx.destination);
      // One shared white-noise buffer for explosions and impacts.
      const len = this.ctx.sampleRate * 0.5;
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      return true;
    } catch (err) {
      this.ctx = null;
      return false;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(
        muted ? 0 : 0.42,
        this.ctx.currentTime,
        0.01,
      );
    }
  }

  // --- primitive builders -------------------------------------------------

  // A short oscillator blip that slides from freqA to freqB.
  tone(freqA, freqB, seconds, type, volume, when = 0) {
    if (!this.ensure()) return;
    try {
      const t0 = this.ctx.currentTime + when;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(1, freqA), t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqB), t0 + seconds);
      gain.gain.setValueAtTime(volume, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + seconds + 0.02);
    } catch (err) {
      /* audio must never break the game */
    }
  }

  // A burst of filtered noise (explosions, impacts).
  noise(seconds, filterFreq, volume, type = "lowpass", when = 0) {
    if (!this.ensure()) return;
    try {
      const t0 = this.ctx.currentTime + when;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = filterFreq;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(volume, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start(t0);
      src.stop(t0 + seconds + 0.02);
    } catch (err) {
      /* audio must never break the game */
    }
  }

  // --- game sounds (one method per world event) ---------------------------

  // Laser shot: a quick square blip sliding down.
  shoot() {
    this.tone(880, 240, 0.09, "square", 0.12);
  }

  // Rock breaking: noise burst + low thump. Bigger rocks sound deeper.
  rockBreak(size) {
    if (size === "large") {
      this.noise(0.35, 900, 0.5);
      this.tone(160, 45, 0.3, "sine", 0.5);
    } else if (size === "medium") {
      this.noise(0.25, 1400, 0.4);
      this.tone(220, 70, 0.22, "sine", 0.4);
    } else {
      this.noise(0.16, 2200, 0.32);
      this.tone(320, 110, 0.15, "sine", 0.3);
    }
  }

  // Ore pickup: a bright ping that climbs with the combo multiplier.
  orePickup(comboMult) {
    const base = 620 + 70 * Math.min(comboMult, 8);
    this.tone(base, base * 1.6, 0.12, "sine", 0.28);
    this.tone(base * 2, base * 2.4, 0.08, "triangle", 0.1);
  }

  // Power-up collected: a rising two-note chime.
  powerup() {
    this.tone(523, 523, 0.1, "triangle", 0.3);
    this.tone(784, 784, 0.16, "triangle", 0.3, 0.09);
    this.tone(1046, 1046, 0.2, "sine", 0.22, 0.18);
  }

  // New wave: a low-to-high sweep.
  waveStart() {
    this.tone(196, 392, 0.28, "sawtooth", 0.16);
    this.tone(392, 587, 0.2, "triangle", 0.14, 0.12);
  }

  // Ship hit: harsh noise + falling saw.
  shipHit() {
    this.noise(0.4, 700, 0.55);
    this.tone(320, 55, 0.45, "sawtooth", 0.4);
  }

  // Extra life: a cheerful four-note arpeggio.
  extraLife() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((f, i) => this.tone(f, f, 0.14, "triangle", 0.26, i * 0.08));
  }

  // Game over: a slow descending minor phrase.
  gameOver() {
    const notes = [392, 370, 330, 262];
    notes.forEach((f, i) => this.tone(f, f * 0.94, 0.34, "sawtooth", 0.16, i * 0.22));
    this.noise(0.9, 500, 0.2, "lowpass", 0.1);
  }

  // Wave cleared: a short victory jingle.
  waveClear() {
    this.tone(659, 659, 0.1, "triangle", 0.25);
    this.tone(880, 880, 0.18, "triangle", 0.25, 0.09);
  }

  // UI click / start.
  uiClick() {
    this.tone(660, 880, 0.07, "sine", 0.2);
  }
}
