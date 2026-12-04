/* Процедурный звук на WebAudio: двигатель по нагрузке, гусеницы, звуки модулей, зенитка, бомбы. */
const Sfx = {
  ctx: null,
  master: null,
  noise: null,
  engine: null,
  trackT: 0,

  init() {
    if (this.ctx) { this.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    const len = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    this.startEngine();
  },

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  },

  setVolume(v) {
    if (this.master) this.master.gain.value = 0.15 + 0.85 * U.clamp(v, 0, 1);
  },

  startEngine() {
    const c = this.ctx;
    // Основной тон дизеля
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = 50;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 220;
    const g = c.createGain();
    g.gain.value = 0;
    o.connect(f); f.connect(g); g.connect(this.master);
    o.start();

    // Грубая подпорка (суб-октава) для "тяжести"
    const o2 = c.createOscillator();
    o2.type = 'square';
    o2.frequency.value = 25;
    const f2 = c.createBiquadFilter();
    f2.type = 'lowpass';
    f2.frequency.value = 90;
    const g2 = c.createGain();
    g2.gain.value = 0;
    o2.connect(f2); f2.connect(g2); g2.connect(this.master);
    o2.start();

    // Шумовая "нагрузка" (клапаны, выхлоп)
    const n = c.createBufferSource();
    n.buffer = this.noise;
    n.loop = true;
    const nf = c.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.value = 420;
    nf.Q.value = 0.7;
    const ng = c.createGain();
    ng.gain.value = 0;
    n.connect(nf); nf.connect(ng); ng.connect(this.master);
    n.start();

    this.engine = { o, g, o2, g2, n, ng, nf };
  },

  // active: игрок жив, throttle: 0..1 газ, speedRatio: 0..1 скорость, damaged: двигатель повреждён
  engineUpdate(active, throttle, speedRatio, damaged) {
    if (!this.engine || !this.ctx) return;
    const t = this.ctx.currentTime;
    const load = U.clamp(throttle * 0.65 + speedRatio * 0.55, 0, 1);
    const rough = damaged ? 1.35 : 1;
    const vol = active ? (0.028 + load * 0.062) * rough : 0;
    const freq = (44 + load * 66) / rough;
    this.engine.g.gain.setTargetAtTime(vol, t, 0.12);
    this.engine.o.frequency.setTargetAtTime(freq, t, 0.12);
    this.engine.g2.gain.setTargetAtTime(vol * 0.55, t, 0.12);
    this.engine.o2.frequency.setTargetAtTime(freq * 0.5, t, 0.12);
    this.engine.ng.gain.setTargetAtTime(active ? 0.012 + load * 0.05 : 0, t, 0.15);
    this.engine.nf.frequency.setTargetAtTime(300 + load * 500, t, 0.2);
  },

  // Скрип/стук гусениц при повороте
  tracks(steer, speed, dt) {
    if (!this.ctx) return;
    const intensity = Math.min(1, Math.abs(steer) * Math.min(1, Math.abs(speed) / 120));
    if (intensity < 0.18) { this.trackT = 0; return; }
    this.trackT -= dt * intensity * 2.6;
    if (this.trackT <= 0) {
      this.trackT = 0.34;
      this.burst(0.09, 2400 + Math.random() * 700, 0.045, 'bandpass', 5);
    }
  },

  burst(dur, freq, vol, type = 'lowpass', q = 1) {
    if (!this.ctx || vol <= 0.005) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t);
    src.stop(t + dur + 0.05);
  },

  tone(dur, freq, vol, type = 'sine', slideTo) {
    if (!this.ctx || vol <= 0.005) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  },

  volFor(dist, base = 0.6) {
    return base * U.clamp(1 - dist / 1500, 0.03, 1);
  },

  shot(dist) {
    const v = this.volFor(dist, 0.7);
    this.burst(0.35, 500, v);
    this.burst(0.1, 2400, v * 0.4, 'highpass');
  },
  bigShot(dist) {
    const v = this.volFor(dist, 0.85);
    this.burst(0.5, 380, v);
    this.burst(0.16, 1900, v * 0.4, 'highpass');
    this.tone(0.3, 70, v * 0.7, 'sine', 40);
  },
  mgShot(dist) { this.burst(0.07, 1900, this.volFor(dist, 0.22), 'bandpass', 0.8); },
  flakShot(dist) {
    const v = this.volFor(dist, 0.3);
    this.burst(0.09, 1300, v, 'bandpass', 1.2);
    this.tone(0.06, 320, v * 0.5, 'square', 180);
  },
  explosion(dist) {
    const v = this.volFor(dist, 0.85);
    this.burst(0.9, 260, v);
    this.burst(0.45, 90, v * 0.9);
  },
  bigExplosion(dist) {
    const v = this.volFor(dist, 1.0);
    this.burst(1.4, 180, v);
    this.burst(0.8, 70, v);
    this.tone(0.5, 60, v * 0.6, 'sine', 30);
  },
  ricochet() { this.burst(0.14, 3300, 0.2, 'bandpass', 6); this.tone(0.1, 2400, 0.08, 'triangle', 900); },
  armorHit() { this.burst(0.18, 850, 0.35, 'bandpass', 2); },
  hit() { this.burst(0.15, 1100, 0.25, 'bandpass', 2); },
  // Специфические звуки повреждений модулей
  trackHit() { this.burst(0.22, 520, 0.4, 'bandpass', 1.5); this.tone(0.18, 160, 0.2, 'square', 70); },
  engineHit() { this.burst(0.3, 320, 0.35, 'lowpass'); this.tone(0.25, 110, 0.22, 'sawtooth', 60); },
  ammoRack() { this.burst(0.9, 160, 0.9); this.burst(0.5, 60, 0.9); this.tone(0.7, 90, 0.7, 'sine', 25); },
  crewHit() { this.burst(0.2, 640, 0.2, 'bandpass', 1.2); },
  gunHit() { this.burst(0.25, 950, 0.32, 'bandpass', 2); this.tone(0.2, 300, 0.14, 'triangle', 120); },
  fireAlarm() { this.tone(0.3, 880, 0.1, 'square', 660); },
  bombDrop() { this.tone(0.5, 1400, 0.1, 'sine', 500); },
  bombWhistle(dist) {
    const v = this.volFor(dist, 0.3);
    if (v > 0.02) this.tone(1.5, 1150, v * 0.35, 'sine', 380);
  },
  uiClick() { this.burst(0.05, 1400, 0.12, 'bandpass', 3); },
  uiBuy() { this.tone(0.12, 620, 0.12, 'triangle'); this.tone(0.18, 930, 0.1, 'triangle'); }
};
