// The backup controls. Gives the game exactly what a phone would.
const KEYS = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'gas', ArrowUp: 'gas', KeyS: 'brake', ArrowDown: 'brake', Space: 'drift' };
export class KeyboardInput {
  held = new Set(); steer = 0; onPress = () => {};
  constructor() {
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input, select')) return;
      if (e.target.closest?.('button, summary') && (e.code === 'Space' || e.code === 'Enter')) return; // let buttons be buttons
      if (KEYS[e.code]) { e.preventDefault(); this.held.add(e.code); }
      if (!e.repeat) this.onPress(e.code, KEYS[e.code]);
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('blur', () => this.held.clear());
  }
  read(dt) {
    const on = new Set([...this.held].map((c) => KEYS[c]));
    const want = (on.has('right') ? 1 : 0) - (on.has('left') ? 1 : 0);
    this.steer += (want - this.steer) * (1 - Math.exp(-(want ? 9 : 16) * dt)); // keys are all or nothing, so ease them
    return { active: on.size > 0, steer: Math.abs(this.steer) < 0.01 ? 0 : this.steer, gas: on.has('gas'), brake: on.has('brake'), drift: on.has('drift') };
  }
}
