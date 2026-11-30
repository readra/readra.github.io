// 그림 파일 없이 코드로 만드는 질감 (나무 바닥, 회벽, 녹)
import * as THREE from 'three';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function rand(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

export function woodTexture(seed = 3, base = [92, 60, 36]) {
  const [c, x] = canvas(1024, 1024);
  const r = rand(seed);
  const planks = 6;
  const pw = c.width / planks;
  for (let p = 0; p < planks; p++) {
    const k = 0.75 + r() * 0.4;
    x.fillStyle = `rgb(${base[0] * k | 0},${base[1] * k | 0},${base[2] * k | 0})`;
    x.fillRect(p * pw, 0, pw, c.height);
    for (let i = 0; i < 70; i++) {
      const y0 = r() * c.height;
      x.strokeStyle = `rgba(${20 + r() * 30 | 0},${12 + r() * 20 | 0},6,${0.08 + r() * 0.18})`;
      x.lineWidth = 1 + r() * 3;
      x.beginPath();
      x.moveTo(p * pw, y0);
      for (let s = 0; s <= 8; s++) x.lineTo(p * pw + (pw * s) / 8, y0 + Math.sin(s + r() * 2) * 6);
      x.stroke();
    }
    for (let i = 0; i < 2; i++) {
      const kx = p * pw + r() * pw; const ky = r() * c.height;
      x.fillStyle = 'rgba(25,14,6,0.5)';
      x.beginPath(); x.ellipse(kx, ky, 6 + r() * 8, 4 + r() * 5, 0, 0, Math.PI * 2); x.fill();
    }
    x.fillStyle = 'rgba(0,0,0,0.55)';
    x.fillRect(p * pw, 0, 3, c.height);
    const cut = r() * c.height;
    x.fillRect(p * pw, cut, pw, 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

export function plasterTexture(seed = 7) {
  const [c, x] = canvas(512, 512);
  const r = rand(seed);
  x.fillStyle = '#6b5a48';
  x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const v = 70 + r() * 60;
    x.fillStyle = `rgba(${v + 20 | 0},${v | 0},${v - 15 | 0},${0.05 + r() * 0.08})`;
    x.fillRect(r() * 512, r() * 512, 2 + r() * 6, 2 + r() * 6);
  }
  for (let i = 0; i < 26; i++) {
    x.fillStyle = `rgba(40,28,18,${0.05 + r() * 0.12})`;
    x.beginPath(); x.arc(r() * 512, r() * 512, 10 + r() * 60, 0, Math.PI * 2); x.fill();
  }
  // 돌 줄눈
  x.strokeStyle = 'rgba(30,20,12,0.35)'; x.lineWidth = 3;
  for (let row = 0; row < 8; row++) {
    const y = row * 64;
    x.beginPath(); x.moveTo(0, y); x.lineTo(512, y); x.stroke();
    for (let col = 0; col < 4; col++) {
      const xx = col * 128 + (row % 2) * 64;
      x.beginPath(); x.moveTo(xx, y); x.lineTo(xx, y + 64); x.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// 녹: 3D 물건에 입히는 것과, 긁기 덮개에 쓰는 것 둘
export function drawRust(ctx2d, w, h, seed = 11) {
  const r = rand(seed);
  const g = ctx2d.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#5a3a22'); g.addColorStop(0.5, '#7a4a26'); g.addColorStop(1, '#4a2f1c');
  ctx2d.fillStyle = g;
  ctx2d.fillRect(0, 0, w, h);
  const blots = Math.floor((w * h) / 90);
  for (let i = 0; i < blots; i++) {
    const hue = r();
    const col = hue < 0.4 ? [150, 78, 30] : hue < 0.7 ? [95, 55, 30] : hue < 0.9 ? [60, 42, 30] : [170, 110, 60];
    ctx2d.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${0.08 + r() * 0.25})`;
    const s = 1 + r() * r() * 14;
    ctx2d.beginPath(); ctx2d.arc(r() * w, r() * h, s, 0, Math.PI * 2); ctx2d.fill();
  }
  for (let i = 0; i < blots / 6; i++) {
    ctx2d.fillStyle = `rgba(20,12,6,${0.1 + r() * 0.3})`;
    ctx2d.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
}

export function rustTexture(seed = 11) {
  const [c, x] = canvas(512, 512);
  drawRust(x, 512, 512, seed);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// 길거리 불빛 (창밖)
export function glowSprite(color = '#ffb26b') {
  const [c, x] = canvas(128, 128);
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, color); g.addColorStop(0.25, color + 'aa'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function rugTexture() {
  const [c, x] = canvas(512, 320);
  x.fillStyle = '#3a1014'; x.fillRect(0, 0, 512, 320);
  x.strokeStyle = '#8a5a2a'; x.lineWidth = 10; x.strokeRect(18, 18, 476, 284);
  x.strokeStyle = '#5a2a18'; x.lineWidth = 4; x.strokeRect(38, 38, 436, 244);
  for (let i = 0; i < 9; i++) {
    const cx = 80 + i * 44;
    x.fillStyle = i % 2 ? '#4a1a18' : '#5a3a1c';
    x.beginPath(); x.moveTo(cx, 120); x.lineTo(cx + 18, 160); x.lineTo(cx, 200); x.lineTo(cx - 18, 160); x.closePath(); x.fill();
  }
  const r = rand(5);
  for (let i = 0; i < 4000; i++) { x.fillStyle = `rgba(0,0,0,${r() * 0.18})`; x.fillRect(r() * 512, r() * 320, 2, 2); }
  for (let i = 0; i < 30; i++) { x.fillStyle = `rgba(20,10,8,${0.1 + r() * 0.2})`; x.beginPath(); x.arc(r() * 512, r() * 320, 10 + r() * 40, 0, Math.PI * 2); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// 새김 글자 띠 (흰 글자, 투명 바탕): 발광 재질의 알파로 쓴다
export function runeStrip(seed = 1, vertical = true) {
  const [c, x] = canvas(vertical ? 64 : 512, vertical ? 512 : 64);
  const glyphs = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';
  const r = rand(seed * 31 + 7);
  x.fillStyle = '#fff'; x.font = 'bold 44px serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let i = 0; i < 9; i++) {
    const ch = glyphs[Math.floor(r() * glyphs.length)];
    if (vertical) x.fillText(ch, 32, 30 + i * 54); else x.fillText(ch, 30 + i * 54, 32);
  }
  const t = new THREE.CanvasTexture(c); return t;
}

export function leatherTexture() {
  const [c, x] = canvas(64, 256);
  x.fillStyle = '#4a2c18'; x.fillRect(0, 0, 64, 256);
  for (let y = 0; y < 256; y += 16) {
    x.fillStyle = 'rgba(0,0,0,0.45)'; x.fillRect(0, y, 64, 3);
    x.fillStyle = 'rgba(255,220,180,0.08)'; x.fillRect(0, y + 4, 64, 4);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

export function clothTexture(hex = '#3d2a4a') {
  const [c, x] = canvas(128, 256);
  x.fillStyle = hex; x.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 128; i += 4) { x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(i, 0, 2, 256); }
  x.fillStyle = '#b08a44'; x.fillRect(0, 230, 128, 8);
  x.beginPath(); x.moveTo(0, 240); for (let i = 0; i <= 8; i++) x.lineTo(i * 16, i % 2 ? 256 : 240); x.lineTo(128, 240); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// 창밖 집 앞면: 회벽에 검은 나무 뼈대 (반목조)
export function facadeTexture(seed = 1) {
  const [c, x] = canvas(256, 384);
  const r = rand(seed * 13 + 3);
  const tones = ['#c9b89a', '#bfae8e', '#d4c4a4', '#b8a888'];
  x.fillStyle = tones[seed % 4]; x.fillRect(0, 0, 256, 384);
  for (let i = 0; i < 1500; i++) { x.fillStyle = `rgba(80,60,40,${r() * 0.12})`; x.fillRect(r() * 256, r() * 384, 3, 3); }
  x.fillStyle = '#3a2618';
  [0, 125, 250].forEach((xx) => x.fillRect(xx, 0, 8, 384));
  [0, 180, 376].forEach((yy) => x.fillRect(0, yy, 256, 8));
  x.lineWidth = 7; x.strokeStyle = '#3a2618';
  x.beginPath(); x.moveTo(8, 180); x.lineTo(125, 8); x.moveTo(250, 180); x.lineTo(133, 8); x.stroke();
  // 창과 덧문
  [[40, 230], [160, 230], [40, 60], [165, 70]].forEach(([wx, wy], i) => {
    x.fillStyle = '#2a3440'; x.fillRect(wx, wy, 50, 70);
    x.fillStyle = '#6a7a8a'; x.fillRect(wx + 4, wy + 4, 19, 28); x.fillRect(wx + 27, wy + 4, 19, 28);
    x.fillStyle = ['#5a2a1a', '#2a4a3a', '#5a4a2a', '#3a2a4a'][(i + seed) % 4];
    x.fillRect(wx - 14, wy, 12, 70); x.fillRect(wx + 52, wy, 12, 70);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function skyTexture() {
  const [c, x] = canvas(16, 256);
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#6f9cc8'); g.addColorStop(0.6, '#b9d0e0'); g.addColorStop(1, '#e8e2d0');
  x.fillStyle = g; x.fillRect(0, 0, 16, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
