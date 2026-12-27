// Every sound is synthesised here: a small electric motor, tyres, knocks, piano-ish keys, nitro.
export class Sound {
  muted = false;
  unlock() {
    if (this.ctx) return this.ctx.resume();
    if (!globalThis.AudioContext) return; // a race without sound is better than none
    const c = this.ctx = new AudioContext();
    this.out = c.createDynamicsCompressor();
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.5;
    this.out.connect(this.master).connect(c.destination);
    const noise = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    const motor = this.motor = { gain: c.createGain(), tone: c.createBiquadFilter(), osc: [] };
    motor.tone.type = 'lowpass'; motor.gain.gain.value = 0;
    for (const [type, k, v] of [['sawtooth', 1, 0.35], ['square', 0.5, 0.25], ['triangle', 3.01, 0.22]]) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = type; g.gain.value = v; o.connect(g).connect(motor.tone); o.start();
      motor.osc.push([o, k]);
    }
    motor.tone.connect(motor.gain).connect(this.out);
    this.tyres = this.#hiss('bandpass', 1700, 5);
    this.wind = this.#hiss('lowpass', 700, 0.5);
  }
  #hiss(type, hz, q) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise; s.loop = true; f.type = type; f.frequency.value = hz; f.Q.value = q; g.gain.value = 0;
    s.connect(f).connect(g).connect(this.out); s.start();
    return { f, g };
  }
  toggle() { this.muted = !this.muted; if (this.master) this.master.gain.value = this.muted ? 0 : 0.5; return this.muted; }

  update(car, gas, silent) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, set = (p, v, k = 0.05) => p.setTargetAtTime(v, t, k), s = Math.abs(car.speed);
    const hz = 58 + s * 3.6 + (gas ? 16 : 0) + (car.boost > 0 ? 70 : 0) + (car.grounded ? 0 : 40);
    for (const [o, k] of this.motor.osc) set(o.frequency, hz * k);
    set(this.motor.tone.frequency, 420 + s * 26 + (gas ? 500 : 0));
    set(this.motor.gain.gain, silent ? 0 : 0.045 + Math.min(1, s / 64) * 0.06 + (gas ? 0.03 : 0));
    set(this.tyres.g.gain, car.grounded ? Math.min(0.16, Math.max(0, Math.abs(car.side) - 5) * 0.008) : 0);
    set(this.tyres.f.frequency, 1300 + Math.abs(car.side) * 22);
    set(this.wind.g.gain, Math.min(0.2, (s / 92) ** 2 * 0.2 + (car.boost > 0 ? 0.12 : 0)));
  }

  #blip(type, from, to, len, vol) {
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + len);
  }
  #puff(hz, to, len, vol) {
    const own = 0.95 + Math.random() * 0.1; hz *= own; to *= own; // never twice exactly the same
    const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = 'bandpass'; f.frequency.setValueAtTime(hz, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(this.out); s.start(t, Math.random()); s.stop(t + len);
  }
  play(name, power = 1, n = 0) {
    if (this.ctx?.state !== 'running') return;
    if (name === 'key') { // the keyboard plays a five-note scale, so driving over it is a tune
      const note = 220 * 2 ** ([0, 2, 4, 7, 9][n % 5] / 12 + (Math.floor(n / 5) % 3));
      this.#blip('triangle', note, note * 0.995, 0.35, 0.13); this.#puff(3000, 1500, 0.03, 0.2);
    } else if (name === 'click') { this.#blip('square', 1500 + Math.random() * 500, 700, 0.04, 0.06); this.#puff(2600, 1200, 0.03, 0.18); }
    else if (name === 'knock') { this.#blip('sine', 420, 120, 0.12, 0.2 * power + 0.08); this.#puff(1800, 600, 0.06, 0.2); }
    else if (name === 'hit') { this.#blip('sine', 170, 45, 0.28, 0.55 * power + 0.12); this.#puff(900, 200, 0.16, 0.45 * power); }
    else if (name === 'bump') { this.#blip('triangle', 210, 90, 0.16, 0.4 * power + 0.12); this.#puff(1300, 400, 0.1, 0.3); }
    else if (name === 'pad') { this.#puff(600, 4200, 0.45, 0.4); this.#blip('triangle', 330, 1320, 0.35, 0.14); }
    else if (name === 'land') { this.#blip('sine', 130, 50, 0.2, 0.45 * power + 0.1); this.#puff(500, 160, 0.14, 0.25); }
    else if (name === 'nitro') { this.#puff(400, 3800, 0.75, 0.55); this.#blip('sawtooth', 110, 700, 0.6, 0.12); }
    else if (name === 'driftBoost') { this.#puff(900, 2800, 0.3, 0.3 * power); this.#blip('triangle', 440, 990, 0.2, 0.14); }
    else if (name === 'light') this.#blip('triangle', 392, 392, 0.28, 0.28);
    else if (name === 'go') { this.#blip('triangle', 784, 784, 0.6, 0.3); this.#blip('square', 392, 392, 0.4, 0.06); }
    else if (name === 'lap') [659, 988].forEach((hz, i) => setTimeout(() => this.#blip('triangle', hz, hz, 0.3, 0.2), i * 110));
    else if (name === 'miss') [330, 247].forEach((hz, i) => setTimeout(() => this.#blip('square', hz, hz * 0.94, 0.28, 0.1), i * 170));
    else if (name === 'finish') [523, 659, 784, 1047].forEach((hz, i) => setTimeout(() => this.#blip('triangle', hz, hz, 0.5, 0.2), i * 130));
    else if (name === 'box') [523, 784, 659, 1047].forEach((hz, i) => setTimeout(() => this.#blip('square', hz, hz, 0.09, 0.05), i * 70));
    else if (name === 'spin') { this.#blip('sawtooth', 900 * (0.8 + power * 0.2), 130, 0.75, 0.13 * power); this.#puff(2400, 700, 0.6, 0.35 * power); this.#blip('sine', 150, 50, 0.25, 0.4 * power); }
    else if (name === 'pop') { this.#blip('sine', 500, 1500, 0.07, 0.35); this.#puff(3500, 1200, 0.12, 0.35); }
    else if (name === 'bubble') this.#blip('sine', 320, 900, 0.4, 0.2 * power);
    else if (name === 'splash') { this.#puff(1100, 260, 0.35, 0.5 * power); this.#blip('sine', 260, 90, 0.2, 0.25 * power); }
    else if (name === 'roll') { this.#puff(700, 1500, 0.5, 0.35 * power); this.#blip('triangle', 700, 380, 0.3, 0.15 * power); }
    else if (name === 'spring') { this.#blip('triangle', 180, 1100, 0.32, 0.3 * power); setTimeout(() => this.#blip('triangle', 900, 420, 0.25, 0.1 * power), 90); }
    else if (name === 'plane') this.#puff(1800, 5200, 0.6, 0.35 * power);
    else if (name === 'alarm') this.#blip('square', 1175, 1175, 0.07, 0.07);
    else if (name === 'strike') [784, 988, 1175, 1568].forEach((hz, i) => setTimeout(() => this.#blip('triangle', hz, hz, 0.22, 0.18), i * 60));
    else if (name === 'join') [523, 659, 784].forEach((hz, i) => setTimeout(() => this.#blip('triangle', hz, hz, 0.3, 0.16), i * 90));
  }
}
