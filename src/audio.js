// Phase G8: full WebAudio soundscape. No external files, all synthesised.
// Engine voices per vehicle type, horns (G6), city ambience, crows, station PA,
// footsteps, rain, police siren, mission jingle, cash blip and procedural radio.
export class Audio {
  constructor() { this.enabled = true; this.ctx = null; this._lastStation = 0; }
  ensure() {
    if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.enabled = false; } }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }
  _noiseBuf() {
    if (this._nb) return this._nb;
    const len = this.ctx.sampleRate * 2, b = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.025 * w) / 1.025; d[i] = last * 3.2; }
    this._nb = b; return b;
  }
  _loopNoise(type, freq, q) {
    const src = this.ctx.createBufferSource(); src.buffer = this._noiseBuf(); src.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain(); g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(this.ctx.destination); src.start();
    return { src, f, g };
  }
  _tone(freq, wave, t0, dur, gain, dest) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = wave; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest || this.ctx.destination); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  // per-vehicle engine character (Phase G8): bus drones low, two-wheelers buzz, rickshaw putt-putts
  engine(speed, on, type) {
    if (!this.enabled || !this.ctx) return;
    const V = {
      sedan:   { wave: 'sawtooth', base: 62, mul: 3.6, gain: 0.024 },
      hatch:   { wave: 'sawtooth', base: 66, mul: 3.8, gain: 0.023 },
      suv:     { wave: 'sawtooth', base: 52, mul: 3.2, gain: 0.028 },
      police:  { wave: 'sawtooth', base: 58, mul: 3.6, gain: 0.026 },
      bus:     { wave: 'sawtooth', base: 40, mul: 2.6, gain: 0.034 },
      bike:    { wave: 'square',   base: 88, mul: 5.5, gain: 0.017 },
      scooter: { wave: 'square',   base: 98, mul: 6.0, gain: 0.015 },
      rickshaw:{ wave: 'square',   base: 66, mul: 3.8, gain: 0.022, am: 9 }
    };
    const t = V[type] || V.sedan, s = Math.abs(speed || 0);
    if (on && !this.osc) {
      this.osc = this.ctx.createOscillator(); this.gain = this.ctx.createGain();
      this.osc.type = t.wave; this.gain.gain.value = t.gain * 0.55;
      this.osc.connect(this.gain); this.gain.connect(this.ctx.destination);
      if (t.am) { // the auto-rickshaw putter
        const lfo = this.ctx.createOscillator(), lg = this.ctx.createGain();
        lfo.frequency.value = t.am; lg.gain.value = t.gain * 0.5;
        lfo.connect(lg); lg.connect(this.gain.gain); lfo.start();
        this._engLfo = lfo;
      }
      this.osc.start(); this._engV = t;
    }
    if (!on && this.osc) {
      if (this._engLfo) { try { this._engLfo.stop(); } catch (e) {} this._engLfo = null; }
      this.osc.stop(); this.osc = null; this._engV = null; return;
    }
    if (this.osc) {
      this.osc.frequency.value = this._engV.base + s * this._engV.mul;
      this.gain.gain.value = this._engV.gain * (0.55 + Math.min(1, s * 0.06) * 0.45);
    }
  }
  horn(kind = 'car') {
    if (!this.enabled || !this.ctx) return;
    const voices = {
      car:     { type: 'square',   from: 420, to: 380, dur: 0.30, gain: 0.07 },
      sedan:   { type: 'square',   from: 420, to: 380, dur: 0.30, gain: 0.07 },
      suv:     { type: 'square',   from: 360, to: 330, dur: 0.35, gain: 0.08 },
      hatch:   { type: 'square',   from: 440, to: 400, dur: 0.28, gain: 0.07 },
      police:  { type: 'square',   from: 400, to: 350, dur: 0.35, gain: 0.08 },
      bus:     { type: 'sawtooth', from: 300, to: 260, dur: 0.45, gain: 0.09 },
      rickshaw:{ type: 'square',   from: 700, to: 660, dur: 0.18, gain: 0.06 },
      bike:    { type: 'square',   from: 620, to: 680, dur: 0.15, gain: 0.05 },
      scooter: { type: 'square',   from: 540, to: 600, dur: 0.16, gain: 0.05 }
    };
    const s = voices[kind] || voices.car, t0 = this.ctx.currentTime;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = s.type; o.frequency.setValueAtTime(s.from, t0);
    o.frequency.setValueAtTime(s.to, t0 + s.dur * 0.5);
    g.gain.setValueAtTime(s.gain, t0); g.gain.setValueAtTime(0.0001, t0 + s.dur);
    o.connect(g); g.connect(this.ctx.destination); o.start(t0); o.stop(t0 + s.dur + 0.02);
    if (kind === 'rickshaw' || kind === 'scooter') {
      const o2 = this.ctx.createOscillator(), g2 = this.ctx.createGain();
      o2.type = s.type; o2.frequency.setValueAtTime(s.to, t0 + s.dur + 0.06);
      g2.gain.setValueAtTime(s.gain * 0.9, t0 + s.dur + 0.06); g2.gain.setValueAtTime(0.0001, t0 + s.dur * 2 + 0.06);
      o2.connect(g2); g2.connect(this.ctx.destination); o2.start(t0 + s.dur + 0.06); o2.stop(t0 + s.dur * 2 + 0.08);
    }
  }
  blip(freq = 660) {
    if (!this.enabled || !this.ctx) return;
    this._tone(freq, 'sine', this.ctx.currentTime, 0.12, 0.06);
  }
  // ---- Phase G8 additions ----
  ambience(dt, o) {
    if (!this.enabled || !this.ctx) return;
    if (!this._amb) { this._amb = this._loopNoise('lowpass', 300, 0.7); this._amb.g.gain.value = 0.013; }
    const hour = (o && o.hour != null) ? o.hour : 12;
    const crowZone = (hour >= 5 && hour < 10) || (hour >= 16.5 && hour < 19.5);
    this._crowT = (this._crowT != null ? this._crowT : 4) - dt;
    if (this._crowT <= 0) {
      this._crowT = crowZone ? 5 + Math.random() * 9 : 25 + Math.random() * 40;
      if (crowZone) this._crow();
    }
    this._trainT = (this._trainT != null ? this._trainT : 30) - dt;
    if (this._trainT <= 0) { this._trainT = 70 + Math.random() * 110; this._trainHorn(); }
    const near = (o && o.stationDist != null) ? o.stationDist < 45 : false;
    this._annT = (this._annT != null ? this._annT : 12) - dt;
    if (this._annT <= 0) { this._annT = near ? 40 + Math.random() * 45 : 8; if (near) this._pa(); }
  }
  _crow() {
    const t0 = this.ctx.currentTime, n = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) {
      const t = t0 + i * 0.26, f = 1350 + Math.random() * 350;
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.62, t + 0.14);
      g.gain.setValueAtTime(0.032, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g); g.connect(this.ctx.destination); o.start(t); o.stop(t + 0.2);
    }
  }
  _trainHorn() { // a distant western-railway two-tone, low in the mix
    const t0 = this.ctx.currentTime + 0.1;
    [311, 415].forEach((f, i) => {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(i ? 0.012 : 0.016, t0 + 0.15);
      g.gain.setValueAtTime(i ? 0.012 : 0.016, t0 + 1.1); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.7);
      const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
      o.connect(lp); lp.connect(g); g.connect(this.ctx.destination); o.start(t0); o.stop(t0 + 1.8);
    });
  }
  _pa() { // station chime then a garbled announcement voice, synthesised
    const t0 = this.ctx.currentTime + 0.05;
    this._tone(830, 'sine', t0, 0.7, 0.05);
    this._tone(660, 'sine', t0 + 0.45, 0.9, 0.05);
    const phrases = 1 + Math.floor(Math.random() * 2);
    for (let p = 0; p < phrases; p++) {
      const ts = t0 + 1.1 + p * 1.8, dur = 1.0 + Math.random() * 0.5;
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      const bp = this.ctx.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.value = 110 + Math.random() * 45;
      bp.type = 'bandpass'; bp.Q.value = 2.5;
      for (let s = 0; s <= Math.floor(dur / 0.09); s++) bp.frequency.setValueAtTime(280 + Math.random() * 1100, ts + s * 0.09);
      g.gain.setValueAtTime(0.0001, ts); g.gain.linearRampToValueAtTime(0.02, ts + 0.12);
      g.gain.setValueAtTime(0.02, ts + dur - 0.15); g.gain.exponentialRampToValueAtTime(0.0001, ts + dur);
      o.connect(bp); bp.connect(g); g.connect(this.ctx.destination); o.start(ts); o.stop(ts + dur + 0.05);
    }
  }
  step(kind = 'asphalt') {
    if (!this.enabled || !this.ctx) return;
    const t0 = this.ctx.currentTime;
    const bands = { asphalt: 480, zebra: 1300, tile: 1900, wet: 420 };
    const src = this.ctx.createBufferSource(); src.buffer = this._noiseBuf();
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass';
    f.frequency.value = bands[kind] || 480; f.Q.value = kind === 'wet' ? 1.4 : 1.1;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.055, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09 + Math.random() * 0.04);
    src.connect(f); f.connect(g); g.connect(this.ctx.destination);
    src.start(t0, Math.random() * 1.5, 0.14);
    if (kind === 'wet') { // a little splash over the thud
      const s2 = this.ctx.createBufferSource(); s2.buffer = this._noiseBuf();
      const hp = this.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2400;
      const g2 = this.ctx.createGain();
      g2.gain.setValueAtTime(0.0001, t0 + 0.02); g2.gain.linearRampToValueAtTime(0.03, t0 + 0.03);
      g2.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.13);
      s2.connect(hp); hp.connect(g2); g2.connect(this.ctx.destination); s2.start(t0 + 0.02, Math.random() * 1.5, 0.12);
    }
  }
  rain(level) {
    if (!this.enabled || !this.ctx) return;
    if (level <= 0.004) { if (this._rain && this._rainOn) { this._rain.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.5); this._rainOn = false; } return; }
    if (!this._rain) { this._rain = this._loopNoise('bandpass', 2600, 0.4); this._rainOn = false; }
    const want = Math.min(0.05, level * 0.05);
    this._rain.g.gain.setTargetAtTime(want, this.ctx.currentTime, 0.6); this._rainOn = true;
  }
  siren(on) {
    if (!this.enabled || !this.ctx) return;
    if (on && !this._sir) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      const lfo = this.ctx.createOscillator(), lg = this.ctx.createGain();
      o.type = 'triangle'; o.frequency.value = 700;
      lfo.type = 'sine'; lfo.frequency.value = 0.55; lg.gain.value = 300;
      lfo.connect(lg); lg.connect(o.frequency);
      g.gain.value = 0.022;
      o.connect(g); g.connect(this.ctx.destination); o.start(); lfo.start();
      this._sir = { o, g, lfo };
    }
    if (!on && this._sir) {
      try { this._sir.o.stop(); this._sir.lfo.stop(); } catch (e) {}
      this._sir = null;
    }
  }
  jingle(big) {
    if (!this.enabled || !this.ctx) return;
    const t0 = this.ctx.currentTime + 0.02;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this._tone(f, 'sine', t0 + i * 0.1, 0.28, 0.06));
    if (big) [783.99, 1046.5, 1318.51].forEach((f, i) => this._tone(f, 'sine', t0 + 0.52 + i * 0.12, 0.3, 0.06));
  }
  cash() {
    if (!this.enabled || !this.ctx) return;
    const t0 = this.ctx.currentTime;
    this._tone(1318.5, 'sine', t0, 0.07, 0.045);
    this._tone(1760, 'sine', t0 + 0.06, 0.1, 0.045);
  }
  // ---- procedural radio: three original stations, scheduled with lookahead ----
  radioNext() {
    if (!this.enabled || !this.ctx) return null;
    const next = this._station + 1;
    if (next >= 3) { this.radioStop(); return 'off'; }
    this.radioStart(next);
    return this.STATIONS[next].name;
  }
  radioAuto() { if (this._station == null || this._station < 0) this.radioStart(this._lastStation != null ? this._lastStation : 0); }
  radioStart(i) {
    if (!this.enabled || !this.ctx) return;
    this.radioStop(true);
    const st = this.STATIONS[i];
    this._station = i; this._lastStation = i;
    this.radioG = this.ctx.createGain(); this.radioG.gain.value = 0.034;
    this.radioG.connect(this.ctx.destination);
    const beat = 60 / st.bpm;
    let next = this.ctx.currentTime + 0.15, bi = 0;
    this._radioTimer = setInterval(() => {
      if (!this.ctx || this._station == null || this._station < 0) return;
      while (next < this.ctx.currentTime + 0.4) {
        const chord = st.chords[Math.floor(bi / 4) % st.chords.length];
        if (bi % 4 === 0) { // pad for the bar
          chord.forEach((f) => {
            const o = this.ctx.createOscillator(), g = this.ctx.createGain();
            o.type = st.wave; o.frequency.value = f;
            g.gain.setValueAtTime(0.0001, next); g.gain.linearRampToValueAtTime(0.012, next + 0.1);
            g.gain.setValueAtTime(0.012, next + beat * 3.6); g.gain.exponentialRampToValueAtTime(0.0001, next + beat * 4);
            o.connect(g); g.connect(this.radioG); o.start(next); o.stop(next + beat * 4 + 0.05);
          });
        }
        if (bi % 4 === 0 || bi % 4 === 2) this._tone(chord[0] / 2, st.bass, next, beat * 0.9, 0.03, this.radioG);
        this._tone(chord[bi % 3] * 2, st.wave, next, beat * 0.55, 0.02, this.radioG);
        if (st.hat && (bi % 4 === 1 || bi % 4 === 3)) { // hats: short noise ticks
          const s = this.ctx.createBufferSource(); s.buffer = this._noiseBuf();
          const hp = this.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 6000;
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.012, next); g.gain.exponentialRampToValueAtTime(0.0001, next + 0.04);
          s.connect(hp); hp.connect(g); g.connect(this.radioG); s.start(next, Math.random(), 0.05);
        }
        next += beat; bi++;
      }
    }, 150);
  }
  radioStop(keep) {
    if (this._radioTimer) { clearInterval(this._radioTimer); this._radioTimer = null; }
    if (this.radioG) { try { this.radioG.disconnect(); } catch (e) {} this.radioG = null; }
    this._station = -1;
    if (!keep) this._lastStation = 0;
  }
}
Audio.prototype.STATIONS = [
  { name: 'Bhayander FM', bpm: 84,  wave: 'sine',     bass: 'triangle', hat: false,
    chords: [[220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7], [164.8, 196, 246.9]] },
  { name: 'City Beats',   bpm: 104, wave: 'square',   bass: 'sawtooth', hat: true,
    chords: [[146.8, 174.6, 220], [130.8, 164.8, 196], [116.5, 146.8, 174.6], [155.6, 196, 233.1]] },
  { name: 'Coastal Radio',bpm: 68,  wave: 'triangle', bass: 'sine',     hat: false,
    chords: [[196, 233.1, 293.7], [174.6, 220, 261.6], [146.8, 196, 246.9], [130.8, 174.6, 220]] }
];
