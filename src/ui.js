// Screens: main menu, pause, settings, controls, map. Settings persist.
import { CONFIG } from './config.js?v=0.9.2';
export class UI {
  constructor(game) {
    this.game = game;
    this.$ = id => document.getElementById(id);
    const s = this.loadSettings();
    this.settings = s;
    this.wire();
    this.applySettings();
  }
  loadSettings() {
    try { return JSON.parse(localStorage.getItem('bow-settings')) || { quality: 'medium', draw: 'mid', traffic: 'normal', shadows: !(window.matchMedia && window.matchMedia('(pointer: coarse)').matches), audio: true }; }
    catch (e) { return { quality: 'medium', draw: 'mid', traffic: 'normal', shadows: !(window.matchMedia && window.matchMedia('(pointer: coarse)').matches), audio: true }; }
  }
  saveSettings() { localStorage.setItem('bow-settings', JSON.stringify(this.settings)); }
  applySettings() {
    const s = this.settings;
    for (const [k, v] of [['quality', s.quality], ['draw', s.draw], ['traffic', s.traffic]]) {
      const el = this.$('set-' + k); if (el) el.value = v;
    }
    this.$('set-shadows').checked = s.shadows; this.$('set-audio').checked = s.audio;
    this.game.applyGraphics?.(s);
  }
  show(id) { ['menu', 'loading', 'pause', 'settings', 'controls', 'map'].forEach(x => this.$(x).classList.toggle('hidden', x !== id)); }
  hideAll() { ['menu', 'loading', 'pause', 'settings', 'controls', 'map'].forEach(x => this.$(x).classList.add('hidden')); }
  wire() {
    this.$('btn-new').onclick = () => { this.game.audio.blip(); this.game.newGame(); };
    this.$('btn-continue').onclick = () => { this.game.audio.blip(); this.game.continueGame(); };
    this.$('btn-settings').onclick = () => { this._back = 'menu'; this.show('settings'); };
    this.$('btn-controls').onclick = () => this.show('controls');
    this.$('btn-close-controls').onclick = () => this.show('menu');
    this.$('btn-resume').onclick = () => this.game.togglePause(false);
    this.$('btn-save').onclick = async () => { await this.game.saveGame(); this.game.hud.showToast('Game saved'); };
    this.$('btn-psettings').onclick = () => { this._back = 'pause'; this.show('settings'); };
    this.$('btn-quit').onclick = () => this.game.quitToMenu();
    this.$('btn-close-settings').onclick = () => {
      const s = this.settings;
      s.quality = this.$('set-quality').value; s.draw = this.$('set-draw').value;
      s.traffic = this.$('set-traffic').value; s.shadows = this.$('set-shadows').checked; s.audio = this.$('set-audio').checked;
      this.saveSettings(); this.applySettings();
      this.show(this._back === 'pause' ? 'pause' : 'menu');
    };
    this.$('btn-close-map').onclick = () => this.game.toggleMap(false);
    this.$('bigmap').onclick = e => {
      const r = e.target.getBoundingClientRect();
      const W = CONFIG_GRID_SPAN();
      const x = ((e.clientX - r.left) / r.width - 0.5) * W;
      const z = ((e.clientY - r.top) / r.height - 0.5) * W;
      this.game.setWaypoint(x, z);
      this.game.toggleMap(false);
    };
  }
}
function CONFIG_GRID_SPAN() { return CONFIG.grid * (CONFIG.block + CONFIG.road); }
