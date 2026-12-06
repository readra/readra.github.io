// 소리는 모두 코드로 만든다 (README 만들 것 6)
let ctx = null;
let master = null;
let scratchNode = null;

function ac() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.55;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, t0, dur, { type = 'sine', gain = 0.3, attack = 0.005, glide = 0 } = {}) {
  const c = ac();
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (glide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * glide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(master);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

function noiseBuffer(c, secs = 1) {
  const b = c.createBuffer(1, c.sampleRate * secs, c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

function noise(t0, dur, { freq = 2000, q = 1, gain = 0.2, type = 'bandpass' } = {}) {
  const c = ac();
  const s = c.createBufferSource();
  s.buffer = noiseBuffer(c, dur + 0.1);
  const f = c.createBiquadFilter();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f).connect(g).connect(master);
  s.start(t0);
}

export const sfx = {
  unlock() { ac(); },
  coin(n = 1) {
    const c = ac();
    for (let i = 0; i < Math.min(n, 6); i++) {
      const t = c.currentTime + i * 0.07;
      tone(2400 + Math.random() * 300, t, 0.18, { type: 'triangle', gain: 0.18 });
      tone(3600 + Math.random() * 400, t + 0.02, 0.22, { gain: 0.08 });
      noise(t, 0.04, { freq: 6000, gain: 0.08, type: 'highpass' });
    }
  },
  // 넷째 판 고침: 연쇄 계산에서 힘이 하나 일할 때마다 한 단계씩 높아지는 소리
  tick(step = 0) {
    const c = ac(); const t = c.currentTime;
    const f = 880 * Math.pow(1.122, step * 2);
    tone(f, t, 0.25, { type: 'triangle', gain: 0.16 });
    tone(f * 1.5, t + 0.03, 0.3, { gain: 0.07 });
    noise(t, 0.05, { freq: 5000, gain: 0.06, type: 'highpass' });
  },
  door() {
    const c = ac(); const t = c.currentTime;
    [1318, 1760, 2637].forEach((f, i) => tone(f, t + i * 0.01, 1.4 - i * 0.3, { gain: 0.12 - i * 0.03 }));
    tone(1318, t + 0.18, 1.0, { gain: 0.07 });
  },
  step() { const c = ac(); noise(c.currentTime, 0.08, { freq: 300, gain: 0.12, q: 0.7 }); },
  heartbeat(n = 2) {
    const c = ac();
    for (let i = 0; i < n; i++) {
      const t = c.currentTime + i * 0.42;
      tone(62, t, 0.16, { gain: 0.5, glide: 0.7 });
      tone(58, t + 0.14, 0.18, { gain: 0.35, glide: 0.7 });
    }
  },
  fail() {
    const c = ac(); const t = c.currentTime;
    tone(180, t, 0.5, { type: 'triangle', gain: 0.25, glide: 0.5 });
    noise(t, 0.25, { freq: 400, gain: 0.15 });
  },
  deal() {
    const c = ac(); const t = c.currentTime;
    noise(t, 0.12, { freq: 900, gain: 0.25, q: 0.5 });
    tone(220, t, 0.2, { type: 'triangle', gain: 0.2, glide: 0.8 });
    this.coin(3);
  },
  scratchStart() {
    const c = ac();
    if (scratchNode) return;
    const s = c.createBufferSource();
    s.buffer = noiseBuffer(c, 2); s.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 3200; f.Q.value = 0.8;
    const g = c.createGain(); g.gain.value = 0;
    s.connect(f).connect(g).connect(master); s.start();
    scratchNode = { s, g, f };
  },
  scratchLevel(v) {
    if (!scratchNode) return;
    const c = ac();
    scratchNode.g.gain.setTargetAtTime(Math.min(0.22, v * 0.02), c.currentTime, 0.03);
    scratchNode.f.frequency.setTargetAtTime(2400 + v * 120, c.currentTime, 0.05);
  },
  scratchStop() {
    if (!scratchNode) return;
    const c = ac();
    scratchNode.g.gain.setTargetAtTime(0, c.currentTime, 0.05);
    const n = scratchNode; scratchNode = null;
    setTimeout(() => n.s.stop(), 300);
  },
  reveal(tier) {
    const c = ac(); const t = c.currentTime;
    if (tier === 0) {
      tone(110, t, 0.6, { type: 'sawtooth', gain: 0.12, glide: 0.6 });
      noise(t, 0.4, { freq: 250, gain: 0.25 });
      return;
    }
    const scale = [523, 659, 784, 1046, 1318, 1568, 2093];
    const notes = tier === 1 ? [0] : tier === 2 ? [0, 1, 2] : tier === 3 ? [0, 1, 2, 3, 4] : [0, 1, 2, 3, 4, 5, 6];
    notes.forEach((n, i) => tone(scale[n], t + i * 0.07, 1.2, { type: 'triangle', gain: 0.16 }));
    if (tier >= 3) {
      noise(t, 1.6, { freq: 8000, gain: 0.12, type: 'highpass' });
      [261, 329, 392].forEach((f) => tone(f, t + 0.35, 2.2, { gain: 0.1, attack: 0.2 }));
      tone(55, t, 1.5, { gain: 0.35, glide: 0.7 });
    }
    if (tier === 4) {
      [523, 659, 784, 1046].forEach((f) => tone(f * 1.5, t + 0.6, 2.8, { gain: 0.08, attack: 0.4 }));
      setTimeout(() => this.coin(6), 700);
    }
  },
};
