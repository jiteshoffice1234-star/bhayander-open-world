// Small WebAudio soundscape: engine hum, horn, UI blips. No external files.
export class Audio {
  constructor() { this.enabled = true; this.ctx = null; }
  ensure() {
    if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.enabled = false; } }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }
  engine(speed, on) {
    if (!this.enabled || !this.ctx) return;
    if (on && !this.osc) {
      this.osc = this.ctx.createOscillator(); this.gain = this.ctx.createGain();
      this.osc.type = 'sawtooth'; this.gain.gain.value = 0.03;
      this.osc.connect(this.gain); this.gain.connect(this.ctx.destination); this.osc.start();
    }
    if (!on && this.osc) { this.osc.stop(); this.osc = null; return; }
    if (this.osc) { this.osc.frequency.value = 55 + Math.abs(speed) * 4.5; this.gain.gain.value = 0.018 + Math.min(0.05, Math.abs(speed) * 0.0016); }
  }
  horn(kind = 'car') { // Phase G6: per-type voices, two-wheelers tinny and short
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
    if (kind === 'rickshaw' || kind === 'scooter') { // the classic double beep
      const o2 = this.ctx.createOscillator(), g2 = this.ctx.createGain();
      o2.type = s.type; o2.frequency.setValueAtTime(s.to, t0 + s.dur + 0.06);
      g2.gain.setValueAtTime(s.gain * 0.9, t0 + s.dur + 0.06); g2.gain.setValueAtTime(0.0001, t0 + s.dur * 2 + 0.06);
      o2.connect(g2); g2.connect(this.ctx.destination); o2.start(t0 + s.dur + 0.06); o2.stop(t0 + s.dur * 2 + 0.08);
    }
  }
  blip(freq = 660) {
    if (!this.enabled || !this.ctx) return;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'sine'; o.frequency.value = freq; g.gain.value = 0.06;
    o.connect(g); g.connect(this.ctx.destination); o.start(); o.stop(this.ctx.currentTime + 0.12);
  }
}
