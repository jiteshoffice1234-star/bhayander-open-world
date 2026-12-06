// Touch controls for phones/tablets: virtual joystick, action buttons,
// drag-to-look, and the light performance profile. Desktop play is untouched;
// add ?touch=1 on a desktop browser to preview the controls with a mouse.
import { IS_TOUCH } from './core/input.js?v=0.9.4';

const STYLE_BTN = (size, pos, big) => 'position:absolute;' + pos + `width:${size}px;height:${size}px;border-radius:50%;` +
  'display:flex;align-items:center;justify-content:center;background:rgba(15,17,24,0.55);' +
  'border:1px solid rgba(255,255,255,0.3);color:#e8e8e8;pointer-events:auto;touch-action:none;' +
  `user-select:none;-webkit-user-select:none;font:${big ? 15 : 11}px monospace;font-weight:700;`;

// Bottom-right action cluster + top-right utility row. Codes map to the same
// handlers the keyboard uses (input.once for taps, input.keys for holds).
const ACTIONS = [
  { label: 'F', code: 'KeyF', size: 66, pos: 'right:24px;bottom:calc(24px + env(safe-area-inset-bottom));', big: true, title: 'Enter / exit vehicle' },
  { label: 'E', code: 'KeyE', size: 52, pos: 'right:104px;bottom:calc(28px + env(safe-area-inset-bottom));', title: 'Interact' },
  { label: 'HIT', code: 'KeyQ', size: 52, pos: 'right:26px;bottom:calc(110px + env(safe-area-inset-bottom));', title: 'Attack' },
  { label: 'JUMP', code: 'Space', size: 52, pos: 'right:106px;bottom:calc(108px + env(safe-area-inset-bottom));', hold: true, title: 'Jump / handbrake' }
];
const UTILS = [
  { label: 'MAP', code: 'KeyM', pos: 'right:14px;top:104px;', title: 'World map' },
  { label: 'CAM', code: 'KeyV', pos: 'right:68px;top:104px;', title: 'Camera view' },
  { label: 'II', code: 'Escape', pos: 'right:122px;top:104px;', title: 'Pause' },
  { label: 'RADIO', code: 'KeyR', pos: 'right:176px;top:104px;', title: 'Cycle radio station' }
];

export class TouchControls {
  constructor(game) {
    this.enabled = IS_TOUCH;
    if (!this.enabled) return;
    this.game = game;
    this.input = game.input;
    this.joyId = null; this.lookId = null; this.lx = 0; this.ly = 0;
    this.active = { w: false, a: false, s: false, d: false };
    this.sprint = false;
    document.body.style.webkitTapHighlightColor = 'transparent';
    this.buildUI();
    this.bindLook();
    // The touch layer shows during play and on the map; menus and pause hide it.
        const sync = () => {
      const st = game.state;
      if (this.root) this.root.style.display = (st === 'playing' || st === 'map') ? 'block' : 'none';
    };
    sync();
    setInterval(sync, 250);
    document.addEventListener('contextmenu', e => e.preventDefault());
    // Real-device hardening: without opt-out, browsers cancel pointer drags for
    // pan/zoom and iOS ignores user-scalable=no.
    const stopTouch = e => e.preventDefault();
    const canvas = document.getElementById('game');
    if (canvas) {
      canvas.addEventListener('touchmove', stopTouch, { passive: false });
      canvas.addEventListener('touchstart', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
    }
    document.addEventListener('gesturestart', stopTouch, { passive: false });
    // "Press F to enter..." reads wrong on a phone; say Tap instead.
    const hud = game.hud, orig = hud.prompt.bind(hud);
    hud.prompt = t => orig(t ? String(t).replace(/^Press /, 'Tap ') : t);
  }

  buildUI() {
    const root = document.createElement('div');
    root.id = 'touchui';
    root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:20;';
    // Joystick (bottom-left; the minimap moves up out of its way)
    const base = document.createElement('div');
    base.id = 'touch-joy';
    base.style.cssText = 'position:absolute;left:26px;bottom:calc(26px + env(safe-area-inset-bottom));width:128px;height:128px;border-radius:50%;' +
      'background:rgba(15,17,24,0.4);border:1px solid rgba(255,255,255,0.25);pointer-events:auto;touch-action:none;';
    const knob = document.createElement('div');
    knob.style.cssText = 'position:absolute;left:36px;top:36px;width:56px;height:56px;border-radius:50%;' +
      'background:rgba(255,255,255,0.28);border:1px solid rgba(255,255,255,0.45);pointer-events:none;';
    base.appendChild(knob);
    root.appendChild(base);
    this.knob = knob;
    // RUN toggle above the joystick
    const run = document.createElement('div');
    run.textContent = 'RUN';
    run.style.cssText = 'position:absolute;left:36px;bottom:calc(170px + env(safe-area-inset-bottom));width:56px;height:26px;border-radius:14px;' +
      'display:flex;align-items:center;justify-content:center;background:rgba(15,17,24,0.5);' +
      'border:1px solid rgba(255,255,255,0.3);color:#e8e8e8;pointer-events:auto;touch-action:none;' +
      'user-select:none;font:11px monospace;font-weight:700;';
    run.addEventListener('pointerdown', e => {
      e.preventDefault();
      this.sprint = !this.sprint;
      run.style.background = this.sprint ? 'rgba(245,185,66,0.65)' : 'rgba(15,17,24,0.5)';
      if (this.sprint) this.input.keys.add('ShiftLeft'); else this.input.keys.delete('ShiftLeft');
    });
    root.appendChild(run);
    for (const a of ACTIONS) root.appendChild(this.mkBtn(a));
    for (const u of UTILS) root.appendChild(this.mkBtn(u, true));
    document.body.appendChild(root);
    this.root = root;
    // The minimap shares the bottom-left corner with the joystick: lift it under the objective panel.
    const mini = document.getElementById('minimap-wrap');
    if (mini) { mini.style.bottom = 'auto'; mini.style.top = '84px'; }
    // The speed readout shares the bottom-right corner with the buttons: tuck it under the clock.
    const speed = document.getElementById('hud-speed');
    if (speed) { speed.style.bottom = 'auto'; speed.style.right = 'auto'; speed.style.left = '50%'; speed.style.top = '52px'; speed.style.transform = 'translateX(-50%)'; }

    base.addEventListener('pointerdown', e => {
      if (this.joyId !== null) return;
      this.joyId = e.pointerId;
      try { base.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
      this.joyMove(e, base);
    });
    base.addEventListener('pointermove', e => { if (e.pointerId === this.joyId) this.joyMove(e, base); });
    const jend = e => {
      if (e.pointerId !== this.joyId) return;
      this.joyId = null;
      knob.style.transform = 'translate(0px,0px)';
      this.setAxis(0, 0);
    };
    base.addEventListener('pointerup', jend);
    base.addEventListener('pointercancel', jend);
    window.addEventListener('pointerup', jend);
    window.addEventListener('pointercancel', jend);
  }

  mkBtn(a, pill) {
    const b = document.createElement('div');
    b.textContent = a.label;
    b.title = a.title || '';
    b.style.cssText = pill
      ? 'position:absolute;' + a.pos + 'width:48px;height:30px;border-radius:15px;display:flex;align-items:center;justify-content:center;' +
        'background:rgba(15,17,24,0.55);border:1px solid rgba(255,255,255,0.3);color:#e8e8e8;pointer-events:auto;touch-action:none;user-select:none;font:11px monospace;font-weight:700;'
      : STYLE_BTN(a.size, a.pos, a.big);
    b.addEventListener('pointerdown', e => {
      e.preventDefault();
      // State-aware toggles: the map and pause screens only listen for real
      // keydowns, so a tap has to close them directly instead of via KeyM/Escape.
      if (a.code === 'KeyM' && this.game.state === 'map') { this.game.toggleMap(false); return; }
      if (a.code === 'Escape' && this.game.state === 'paused') { this.game.togglePause(false); return; }
      if (a.hold) {
        this.input.keys.add(a.code);
        const rel = () => this.input.keys.delete(a.code);
        b.addEventListener('pointerup', rel, { once: true });
        b.addEventListener('pointercancel', rel, { once: true });
      } else {
        this.input.once.add(a.code);
      }
      b.style.background = 'rgba(245,185,66,0.55)';
      setTimeout(() => { b.style.background = ''; }, 140);
    });
    return b;
  }

  joyMove(e, base) {
    const r = base.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dx = e.clientX - cx, dy = e.clientY - cy;
    const maxR = r.width / 2 - 12, len = Math.hypot(dx, dy);
    if (len > maxR) { dx = dx / len * maxR; dy = dy / len * maxR; }
    this.knob.style.transform = `translate(${dx}px,${dy}px)`;
    this.setAxis(dx / maxR, dy / maxR);
  }

  // Joystick axes become W/A/S/D with hysteresis so edges never flicker.
  setAxis(ax, ay) {
    const TH = { on: 0.38, off: 0.22 };
    const set = (key, v) => {
      const st = this.active[key];
      if (st && Math.abs(v) < TH.off) { this.input.keys.delete(key); this.active[key] = false; }
      else if (!st && Math.abs(v) > TH.on) { this.input.keys.add(key); this.active[key] = true; }
    };
    set('KeyW', -ay); set('KeyS', ay); set('KeyA', -ax); set('KeyD', ax);
  }

  // Drag anywhere on the world (not on the touch UI or a menu) to look around.
  bindLook() {
    const skip = t => t && t.closest && (t.closest('#touchui') || t.closest('.screen'));
    window.addEventListener('pointerdown', e => {
      if (this.lookId !== null || skip(e.target) || this.game.state !== 'playing') return;
      this.lookId = e.pointerId; this.lx = e.clientX; this.ly = e.clientY;
    });
    window.addEventListener('pointermove', e => {
      if (e.pointerId !== this.lookId) return;
      this.input.mouse.dx += (e.clientX - this.lx) * 1.7;
      this.input.mouse.dy += (e.clientY - this.ly) * 1.7;
      this.lx = e.clientX; this.ly = e.clientY;
    });
    const end = e => { if (e.pointerId === this.lookId) this.lookId = null; };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }
}
