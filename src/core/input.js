// Keyboard + mouse input with a simple pressed/once layer.
// Touch devices skip pointer lock; src/touch.js injects virtual keys instead.
export const IS_TOUCH = ('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0 ||
  new URLSearchParams(location.search).has('touch');

export class Input {
  constructor(opts = {}) {
    this.isTouch = !!opts.touch;
    this.keys = new Set(); this.once = new Set(); this.mouse = { dx: 0, dy: 0, down: false };
    this.wantLock = false;
    window.addEventListener('keydown', e => {
      if (['KeyW','KeyA','KeyS','KeyD','Space','ShiftLeft','ShiftRight','KeyF','KeyV','KeyE','KeyH','KeyM','KeyP','KeyQ','Escape','KeyR'].includes(e.code)) e.preventDefault();
      if (!this.keys.has(e.code)) this.once.add(e.code);
      this.keys.add(e.code);
    });
    // Hold grace: a very short key press (tap, or a dropped-keyup frame on a
    // lagging machine) still counts as held for a few frames of movement.
    window.addEventListener('keyup', e => {
      if (!this.keys.has(e.code)) return;
      setTimeout(() => this.keys.delete(e.code), 90);
    });
    window.addEventListener('blur', () => this.keys.clear());
    document.addEventListener('mousemove', e => { if (document.pointerLockElement) { this.mouse.dx += e.movementX; this.mouse.dy += e.movementY; } });
    if (!this.isTouch) document.addEventListener('mousedown', () => { this.mouse.down = true; if (this.wantLock && !document.pointerLockElement) document.body.requestPointerLock?.(); });
    document.addEventListener('mouseup', () => this.mouse.down = false);
  }
  lockPointer() { if (this.isTouch) return; this.wantLock = true; document.body.requestPointerLock?.(); }
  unlockPointer() { this.wantLock = false; if (document.pointerLockElement) document.exitPointerLock(); }
  down(code) { return this.keys.has(code); }
  pressed(code) { return this.once.has(code); }
  endFrame() { this.once.clear(); this.mouse.dx = 0; this.mouse.dy = 0; }
}
