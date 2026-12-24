// All sounds are synthesised, so there are no audio files to load.
export class Sound {
  muted = false;
  start() { // must run inside a tap
    try {
      if (!this.ctx) {
        const c = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
        this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.5; this.out.connect(c.destination);
        this.hum = c.createOscillator(); this.humGain = c.createGain();
        this.hum.type = 'triangle'; this.humGain.gain.value = 0;
        this.hum.connect(this.humGain).connect(this.out); this.hum.start();
      }
      if (this.ctx.state !== 'running') this.ctx.resume()?.catch?.(() => {});
    } catch { this.ctx = null; }
  }
  mute(on) { this.muted = on; if (this.ctx) this.out.gain.setTargetAtTime(on ? 0 : 0.5, this.ctx.currentTime, 0.02); }
  spin(k) {
    if (!this.ctx) return;
    this.hum.frequency.setTargetAtTime(110 + k * 420, this.ctx.currentTime, 0.03);
    this.humGain.gain.setTargetAtTime(k > 0.02 ? 0.05 + k * 0.09 : 0, this.ctx.currentTime, 0.03);
  }
  note(type, from, to, len, vol, delay = 0) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + len + 0.02);
  }
  noise(from, to, len, vol, delay = 0) { // filtered hiss, for wet and crunchy things
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + delay, buf = c.createBuffer(1, Math.ceil(c.sampleRate * len), c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = buf; f.type = 'lowpass'; f.Q.value = 6;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    s.connect(f).connect(g).connect(this.out); s.start(t);
  }
  play(e) {
    if (e.type === 'launch') this.note('sine', 300 + e.power * 200, 900 + e.power * 700, 0.28, 0.35);
    if (e.type === 'land') { this.note('sine', 240, 90, 0.16, 0.6); this.note('triangle', 660, 880, 0.12, 0.2, 0.05); }
    if (e.type === 'wall') this.note('triangle', 420, 260, 0.12, 0.35);
    if (e.type === 'crumble') for (let i = 0; i < 4; i++) this.note('square', 170 - i * 25, 60, 0.09, 0.16, i * 0.05);
    if (e.type === 'kicked') { this.noise(900, 90, 0.2, 1); this.note('sine', 170, 45, 0.25, 0.9); this.note('triangle', 500, 1900, 0.9, 0.25, 0.05); }
    if (e.type === 'grabbed') { this.note('sine', 200, 110, 0.15, 0.7); this.note('triangle', 1500, 1900, 0.12, 0.25, 0.05); }
    if (e.type === 'ride' && e.ride === 'bounce') { this.note('sine', 140, 620, 0.32, 0.6); this.noise(900, 300, 0.1, 0.35); }
    if (e.type === 'fall') this.note('triangle', 1900, 420, e.time, 0.3);
    if (e.type === 'splat') {
      this.noise(1600, 120, 0.35, 1); this.noise(3200, 700, 0.06, 0.7); this.noise(700, 200, 0.25, 0.4, 0.16);
      this.note('sine', 130, 40, 0.25, 0.9);
      [523, 659, 784, 1047].forEach((f, i) => this.note('sine', f, f, 0.7, 0.13, 0.6 + i * 0.12));   // the soul leaves
    }
    if (e.type === 'zone') (e.zone.id === 'heaven' ? [523, 659, 784, 988, 1175, 1568] : [523, 784, 1047]).forEach((f, i) => this.note('sine', f, f, e.zone.id === 'heaven' ? 1.6 : 0.4, 0.16, i * 0.09));
  }
}
