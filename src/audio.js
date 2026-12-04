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
  horn() {
    if (!this.enabled || !this.ctx) return;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'square'; o.frequency.value = 420; g.gain.value = 0.08;
    o.connect(g); g.connect(this.ctx.destination); o.start();
    o.frequency.setValueAtTime(380, this.ctx.currentTime + 0.15);
    o.stop(this.ctx.currentTime + 0.3);
  }
  blip(freq = 660) {
    if (!this.enabled || !this.ctx) return;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'sine'; o.frequency.value = freq; g.gain.value = 0.06;
    o.connect(g); g.connect(this.ctx.destination); o.start(); o.stop(this.ctx.currentTime + 0.12);
  }
}
