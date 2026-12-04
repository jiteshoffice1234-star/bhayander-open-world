// Tiny event bus so systems stay decoupled.
export class Bus {
  constructor() { this.map = new Map(); }
  on(ev, fn) { if (!this.map.has(ev)) this.map.set(ev, []); this.map.get(ev).push(fn); }
  emit(ev, data) { (this.map.get(ev) || []).forEach(fn => fn(data)); }
}
