// 유품의 3D 모형 (2026-12-06 다시 씀, 사용자 "외형이 너무 단조로운데" → "응, 유품부터").
// 같은 종류도 look 씨앗으로 실루엣이 갈린다(칼날 넷, 막이 넷, 손잡이 끝 셋 / 도끼 셋 / 방패 셋 / 투구 셋 / 목걸이 셋).
// 등급은 층으로 쌓인다: 꽝 녹, 평범 무쇠와 긁힘, 좋음 다마스쿠스 결과 놋쇠, 대박 금 세공과 보석과 금 상감,
// 전설 빛나는 날끝, 빛나는 결 또는 달은빛 쇠, 떠도는 결정, 후광. 금속은 주변 빛을 비추게 환경 지도를 직접 건다.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rustTexture, glowSprite, runeStrip, leatherTexture } from './textures.js';

const LEATHER = leatherTexture();
const SPARK = glowSprite('#ffffff');
const rustMap = rustTexture(21);
rustMap.repeat.set(2, 2);

let ENV = null;
// 장면이 만든 환경 지도를 유품 금속에 건다 (scene.js 가 부른다)
export function setRelicEnv(tex) { ENV = tex; }

const GEM_COLORS = [0xff3d3d, 0x3db8ff, 0x5dff7a, 0xffc23d, 0xc84dff];
const LEATHER_TINTS = [0x8a2a30, 0x2a3a8a, 0x2a6a3a, 0x5a2a6a];
const LEGEND_GLOW = [0x9a4dff, 0x3d9aff, 0xff4d9a, 0x4dffd0];

// ------------------------------------------------------------------ 결 지도 (회색조, 범프와 거칠기로 쓴다)

function rnd(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const texCache = {};
function grayTex(key, draw, size = 256) {
  if (texCache[key]) return texCache[key];
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d');
  x.fillStyle = '#808080'; x.fillRect(0, 0, size, size);
  draw(x, size, rnd(key.length * 977 + 13));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return (texCache[key] = t);
}
// 긁힘: 가는 선이 마구 난다
const SCRATCH = () => grayTex('scratch', (x, s, r) => {
  for (let i = 0; i < 260; i++) {
    const v = r() > 0.5 ? 150 : 90; x.strokeStyle = `rgb(${v},${v},${v})`; x.lineWidth = r() * 1.2 + 0.3;
    const px = r() * s, py = r() * s, a = r() * Math.PI, l = 8 + r() * 50;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
  }
});
// 다마스쿠스 결: 물결무늬 층
const ETCH = () => grayTex('etch', (x, s, r) => {
  for (let y = -20; y < s + 20; y += 5) {
    const v = (y / 5) % 2 ? 165 : 95; x.strokeStyle = `rgb(${v},${v},${v})`; x.lineWidth = 2.6;
    x.beginPath();
    for (let px = 0; px <= s; px += 4) {
      const yy = y + Math.sin(px * 0.045 + y * 0.09) * 9 + Math.sin(px * 0.13 + y) * 3;
      px ? x.lineTo(px, yy) : x.moveTo(px, yy);
    }
    x.stroke();
  }
});
// 금 세공: 덩굴무늬 소용돌이
const FILIGREE = () => grayTex('filigree', (x, s, r) => {
  x.strokeStyle = '#e8e8e8'; x.lineWidth = 3;
  for (let i = 0; i < 26; i++) {
    const cx = r() * s, cy = r() * s, rr = 6 + r() * 16;
    x.beginPath();
    for (let a = 0; a < Math.PI * 3.2; a += 0.15) { const k = rr * (1 - a / (Math.PI * 3.6)); x.lineTo(cx + Math.cos(a) * k, cy + Math.sin(a) * k); }
    x.stroke();
  }
});
// 두드린 쇠: 우묵한 자국
const HAMMER = () => grayTex('hammer', (x, s, r) => {
  for (let i = 0; i < 180; i++) {
    const cx = r() * s, cy = r() * s, rr = 5 + r() * 12;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, rr);
    g.addColorStop(0, 'rgba(60,60,60,0.55)'); g.addColorStop(1, 'rgba(128,128,128,0)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rr, 0, Math.PI * 2); x.fill();
  }
});
// 빛나는 결 (전설의 검은 쇠): 번개처럼 갈라진 금, 검은 바탕에 흰 선
function veinTex(seed) {
  const key = 'vein' + (seed % 4);
  if (texCache[key]) return texCache[key];
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256);
  const r = rnd(seed % 4 + 5);
  x.strokeStyle = '#fff'; x.shadowColor = '#fff'; x.shadowBlur = 6;
  for (let i = 0; i < 7; i++) {
    let px = r() * 256, py = 0; x.lineWidth = 1 + r() * 2.2; x.beginPath(); x.moveTo(px, py);
    while (py < 256) { px += (r() - 0.5) * 34; py += 10 + r() * 22; x.lineTo(px, py); }
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return (texCache[key] = t);
}

// ------------------------------------------------------------------ 재질

function std({ env = 1.4, ...o }) {
  const m = new THREE.MeshStandardMaterial(o);
  if (ENV && o.metalness > 0.5) { m.envMap = ENV; m.envMapIntensity = env * 0.55; } // 0.55: 진열 화면에서 쇠가 하얗게 날아가지 않게 (2026-12-06 화면 확인)
  return m;
}

// part: blade(날과 몸), trim(막이와 테두리), grip(손잡이), wood(자루와 판)
function matFor(tier, part, look) {
  if (tier <= 0) {
    return new THREE.MeshStandardMaterial({ color: part === 'grip' || part === 'wood' ? 0x3a2414 : tier === 0 ? 0x4a3020 : 0x6e4a30,
      map: rustMap, roughness: 0.95, metalness: part === 'grip' || part === 'wood' ? 0 : 0.35 });
  }
  if (part === 'wood') return new THREE.MeshStandardMaterial({ color: tier >= 3 ? 0x3a2216 : 0x6a4a2e, roughness: 0.75, bumpMap: HAMMER(), bumpScale: 0.6 });
  if (part === 'grip') {
    const tint = tier >= 3 ? LEATHER_TINTS[(look >> 5) % LEATHER_TINTS.length] : tier === 2 ? 0x8a6a50 : 0xffffff;
    return new THREE.MeshStandardMaterial({ map: LEATHER, color: tint, roughness: 0.7 });
  }
  if (part === 'trim') {
    if (tier === 1) return std({ color: 0x6a6e74, metalness: 1, roughness: 0.5, bumpMap: HAMMER(), bumpScale: 1, env: 1.0 });
    if (tier === 2) return std({ color: 0xc99a4a, metalness: 1, roughness: 0.32, env: 1.5 });
    if (tier === 3) return std({ color: 0xffc94d, metalness: 1, roughness: 0.2, bumpMap: FILIGREE(), bumpScale: 2, env: 1.9 });
    return std({ color: 0xfff0c8, metalness: 1, roughness: 0.12, bumpMap: FILIGREE(), bumpScale: 2, emissive: 0x4a3000, env: 2.2 });
  }
  if (tier === 1) return std({ color: 0x9a9ea4, metalness: 1, roughness: 0.5, bumpMap: SCRATCH(), bumpScale: 1.2, env: 1.0 });
  if (tier === 2) return std({ color: 0xdfe4ea, metalness: 1, roughness: 0.2, bumpMap: ETCH(), bumpScale: 1.4, env: 1.7 });
  if (tier === 3) {
    const c = [0x7088c8, 0xe8d8a8, 0x43464f][(look >> 7) % 3]; // 푸른 쇠, 금빛 쇠, 검은 쇠
    return std({ color: c, metalness: 1, roughness: 0.16, bumpMap: ETCH(), bumpScale: 1.8, env: 1.9 });
  }
  const glow = LEGEND_GLOW[(look >> 2) % LEGEND_GLOW.length];
  if (look % 2) {
    // 검은 쇠에 빛나는 결
    return std({ color: 0x1c1826, metalness: 1, roughness: 0.18, emissive: glow, emissiveMap: veinTex(look), emissiveIntensity: 2.4, env: 1.6 });
  }
  // 달은빛 쇠
  return std({ color: 0xeef0ff, metalness: 1, roughness: 0.06, emissive: glow, emissiveIntensity: 0.35, env: 2.4 });
}

function gemMat(tier, look, big = false) {
  const c = GEM_COLORS[(look >> 3) % GEM_COLORS.length];
  return new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: tier >= 4 ? 4.5 : big ? 2.6 : 2.0, roughness: 0.05, metalness: 0.1, flatShading: true });
}
const glowMat = (c, op = 0.9) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
const runeMat = (tier, look, vertical = true) => new THREE.MeshBasicMaterial({ color: tier === 4 ? LEGEND_GLOW[(look >> 2) % 4] : 0x6fe3ff,
  alphaMap: runeStrip(look, vertical), transparent: true, depthWrite: false, toneMapped: false });

// ------------------------------------------------------------------도구

function add(group, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  m.castShadow = shadow; m.receiveShadow = true;
  group.add(m);
  return m;
}
function extrude(shape, depth, bevel, center = true) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, steps: 1, curveSegments: 18 });
  if (center) g.center(); else g.translate(0, 0, -depth / 2);
  return g;
}
const gem = (r, detail = 0) => new THREE.OctahedronGeometry(r, detail);
const V = (x, y) => new THREE.Vector2(x, y);

// 날의 윤곽 (0 곧은 날, 1 나뭇잎 날, 2 외날 굽은 칼, 3 물결 날). 밑동이 y=0, 끝이 y=len
function bladeShape(v, len, w) {
  const s = new THREE.Shape();
  const h = w / 2;
  if (v === 1) {
    s.moveTo(-h * 0.8, 0); s.quadraticCurveTo(-h * 1.5, len * 0.6, 0, len); s.quadraticCurveTo(h * 1.5, len * 0.6, h * 0.8, 0);
  } else if (v === 2) {
    s.moveTo(-h, 0); s.lineTo(-h, len * 0.88); s.quadraticCurveTo(-h * 0.6, len, h * 0.2, len * 0.98);
    s.quadraticCurveTo(h * 1.9, len * 0.75, h, 0);
  } else if (v === 3) {
    s.moveTo(-h, 0);
    const n = 7;
    for (let i = 1; i <= n; i++) { const t = i / (n + 1); s.lineTo(-h * (1 - t * 0.45) - Math.sin(i * Math.PI) * 0 - (i % 2 ? h * 0.35 : 0), len * t * 0.92); }
    s.lineTo(0, len);
    for (let i = n; i >= 1; i--) { const t = i / (n + 1); s.lineTo(h * (1 - t * 0.45) + (i % 2 ? h * 0.35 : 0), len * t * 0.92); }
    s.lineTo(h, 0);
  } else {
    s.moveTo(-h, 0); s.lineTo(-h * 0.9, len - w * 1.6); s.lineTo(0, len); s.lineTo(h * 0.9, len - w * 1.6); s.lineTo(h, 0);
  }
  s.closePath();
  return s;
}

// 전설: 윤곽을 조금 키운 빛 껍질을 뒤에 둬 날끝이 빛나 보이게 한다
function edgeGlow(g, geo, color, x, y, z, scale = 1.07) {
  const m = add(g, geo, glowMat(color, 0.3), x, y, z, 0, 0, 0, false);
  m.scale.set(scale, 1.03, 0.4);
  return m;
}

// ------------------------------------------------------------------ 종류별

function sword(g, tier, look, len, w, kind) {
  const blade = matFor(tier, 'blade', look), trim = matFor(tier, 'trim', look), grip = matFor(tier, 'grip', look);
  let bv = look % 4;
  if (kind === 'dagger' && bv === 3) bv = 1;
  const geo = extrude(bladeShape(bv, len, w), 0.022, 0.012, false);
  add(g, geo, blade, 0, 0.07, 0);
  if (tier === 0) add(g, new THREE.BoxGeometry(w * 0.4, w * 0.5, 0.06), new THREE.MeshBasicMaterial({ color: 0x2a2018 }), w * 0.45, 0.07 + len * 0.55, 0); // 이 빠진 자리
  if (tier >= 4) edgeGlow(g, geo, LEGEND_GLOW[(look >> 2) % 4], 0, 0.07, 0);
  // 날 가운데 골, 대박부터 금 상감
  if (bv !== 2) {
    const fl = tier >= 3 ? std({ color: 0xffcf5a, metalness: 1, roughness: 0.2, emissive: 0x3a2400, env: 2 })
      : new THREE.MeshStandardMaterial({ color: 0x000000, transparent: true, opacity: 0.3, roughness: 1 });
    for (const z of [0.0125, -0.0125]) add(g, new THREE.BoxGeometry(w * (tier >= 3 ? 0.09 : 0.16), len * 0.6, 0.004), fl, 0, 0.1 + len * 0.3, z, 0, 0, 0, false);
  }
  // 막이 (0 곧은 막대, 1 아래로 굽은 막이, 2 위로 굽은 초승달, 3 고리 막이)
  const gv = (look >> 2) % 4;
  const gw = w * (tier >= 3 ? 4.4 : 3.6);
  if (gv === 1 || gv === 2) {
    const d = gv === 1 ? -1 : 1;
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-gw / 2, 0.06 + d * 0.06, 0), new THREE.Vector3(-gw / 4, 0.055, 0),
      new THREE.Vector3(0, 0.06, 0), new THREE.Vector3(gw / 4, 0.055, 0), new THREE.Vector3(gw / 2, 0.06 + d * 0.06, 0)]);
    add(g, new THREE.TubeGeometry(curve, 30, 0.02, 10), trim);
    for (const sx of [-1, 1]) add(g, new THREE.SphereGeometry(0.03, 12, 10), trim, sx * gw / 2, 0.06 + d * 0.06, 0);
  } else {
    add(g, new RoundedBoxGeometry(gw, 0.055, 0.065, 3, 0.02), trim, 0, 0.06, 0);
    for (const sx of [-1, 1]) add(g, new RoundedBoxGeometry(0.05, 0.08, 0.075, 3, 0.02), trim, sx * gw / 2, 0.06, 0);
    if (gv === 3) add(g, new THREE.TorusGeometry(0.07, 0.011, 8, 28), trim, 0, 0.06, 0, Math.PI / 2);
  }
  add(g, new RoundedBoxGeometry(w * 1.3, 0.1, 0.06, 3, 0.02), trim, 0, 0.1, 0); // 날 밑 쇠
  // 전설: 막이 위로 날개
  if (tier >= 4) for (const sx of [-1, 1]) {
    const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(sx * 0.12, 0.02, sx * 0.2, 0.14); s.quadraticCurveTo(sx * 0.1, 0.06, 0, 0.04); s.closePath();
    add(g, extrude(s, 0.02, 0.006, false), trim, sx * gw * 0.3, 0.07, 0);
  }
  // 손잡이: 가운데가 조금 부푼 술통 모양, 좋음부터 쇠줄 감기
  const gl = Math.max(0.16, len * 0.24);
  const prof = []; for (let i = 0; i <= 8; i++) { const t = i / 8; prof.push(V(0.026 + Math.sin(t * Math.PI) * 0.006, -t * gl)); }
  add(g, new THREE.LatheGeometry(prof, 16), grip, 0, 0.03, 0);
  if (tier >= 2) {
    const pts = []; for (let i = 0; i <= 120; i++) { const t = i / 120, a = t * Math.PI * 2 * 9; pts.push(new THREE.Vector3(Math.cos(a) * 0.031, 0.03 - t * gl, Math.sin(a) * 0.031)); }
    add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 240, 0.004, 5), trim, 0, 0, 0, 0, 0, 0, false);
  } else {
    for (let i = 0; i < 5; i++) add(g, new THREE.TorusGeometry(0.031, 0.006, 6, 14), grip, 0, 0.01 - (i * gl) / 5, 0, Math.PI / 2);
  }
  // 손잡이 끝 (0 바퀴, 1 향병 마개, 2 구슬)
  const pv = (look >> 4) % 3;
  const py = 0.03 - gl - 0.035;
  if (pv === 0) add(g, new THREE.CylinderGeometry(0.055, 0.055, 0.03, 20), trim, 0, py, 0, Math.PI / 2);
  else if (pv === 1) add(g, new THREE.LatheGeometry([V(0.001, 0.05), V(0.03, 0.04), V(0.045, 0.0), V(0.02, -0.035), V(0.001, -0.04)], 16), trim, 0, py, 0);
  else add(g, new THREE.SphereGeometry(0.042, 16, 12), trim, 0, py, 0);
  // 대박부터 보석과 새김
  if (tier >= 3) {
    for (const z of [0.04, -0.04]) add(g, gem(0.03, 0), gemMat(tier, look), 0, 0.06, z);
    add(g, gem(0.028, 0), gemMat(tier, look), 0, py, pv === 0 ? 0.03 : 0.035);
    const rl = len * (tier === 4 ? 0.7 : 0.42);
    for (const [z, ry] of [[0.0135, 0], [-0.0135, Math.PI]]) add(g, new THREE.PlaneGeometry(w * 0.32, rl), runeMat(tier, look), 0, 0.16 + rl / 2, z, 0, ry, 0, false);
  }
}

function axe(g, tier, look) {
  const head = matFor(tier, 'blade', look), trim = matFor(tier, 'trim', look), wood = matFor(tier, 'wood', look), grip = matFor(tier, 'grip', look);
  const v = look % 3;
  add(g, new THREE.CylinderGeometry(0.028, 0.036, 1.05, 12), wood, 0, 0.4, 0);
  add(g, new THREE.CylinderGeometry(0.04, 0.04, 0.22, 12), grip, 0, 0.0, 0); // 쥐는 곳 가죽
  const bit = (dir) => {
    const s = new THREE.Shape();
    if (v === 1) { s.moveTo(0, -0.06); s.quadraticCurveTo(dir * 0.2, -0.32, dir * 0.34, -0.3); s.quadraticCurveTo(dir * 0.46, 0, dir * 0.34, 0.3); s.quadraticCurveTo(dir * 0.2, 0.32, 0, 0.06); }
    else { s.moveTo(0, -0.08); s.quadraticCurveTo(dir * 0.14, -0.26, dir * 0.3, -0.27); s.quadraticCurveTo(dir * 0.36, 0, dir * 0.3, 0.2); s.quadraticCurveTo(dir * 0.16, 0.16, 0, 0.08); }
    s.closePath(); return s;
  };
  const dirs = v === 2 ? [1, -1] : [1];
  for (const d of dirs) {
    const geo = extrude(bit(d), 0.03, 0.012, false);
    add(g, geo, head, d * 0.04, 0.8, 0);
    if (tier >= 3) { const r = add(g, geo, trim, d * 0.04, 0.8, 0); r.scale.set(1.06, 1.06, 0.6); r.position.z = -0.004; }
    if (tier >= 4) edgeGlow(g, geo, LEGEND_GLOW[(look >> 2) % 4], d * 0.04, 0.8, 0, 1.08);
  }
  if (v !== 2 && tier >= 2) add(g, new THREE.ConeGeometry(0.03, 0.16, 8), head, -0.1, 0.8, 0, 0, 0, Math.PI / 2); // 뒤 뿔
  add(g, new RoundedBoxGeometry(0.1, 0.2, 0.08, 3, 0.02), trim, 0, 0.8, 0);
  add(g, new THREE.SphereGeometry(0.045, 12, 10), trim, 0, -0.13, 0);
  if (tier >= 3) for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(0.012, 0.3, 0.075), trim, sx * 0.03, 0.62, 0); // 자루 덧쇠
  if (tier >= 3) {
    add(g, gem(0.045, 0), gemMat(tier, look, true), 0, 0.8, 0.05);
    add(g, new THREE.PlaneGeometry(0.24, 0.05), runeMat(tier, look, false), 0.2, 0.8, 0.018, 0, 0, 0, false);
  }
}

function emblem(kind) {
  const s = new THREE.Shape();
  if (kind === 0) { // 십자
    const a = 0.035, b = 0.14;
    s.moveTo(-a, b); s.lineTo(a, b); s.lineTo(a, a); s.lineTo(b, a); s.lineTo(b, -a); s.lineTo(a, -a); s.lineTo(a, -b * 1.3);
    s.lineTo(-a, -b * 1.3); s.lineTo(-a, -a); s.lineTo(-b, -a); s.lineTo(-b, a); s.lineTo(-a, a);
  } else if (kind === 1) { // 해
    for (let i = 0; i < 24; i++) { const r = i % 2 ? 0.08 : 0.15, a = (i / 24) * Math.PI * 2; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(r, 0); }
  } else { // 별
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.06 : 0.15, a = (i / 10) * Math.PI * 2 + Math.PI / 2; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  }
  s.closePath(); return s;
}

function shield(g, tier, look) {
  const v = look % 3;
  const trim = matFor(tier, 'trim', look);
  const paint = [0x6a1a1a, 0x1a2a5a, 0x1f4a2a, 0x4a1a4a][(look >> 3) % 4];
  const face = tier <= 0 ? matFor(tier, 'blade', look) : tier === 1 ? matFor(1, 'wood', look)
    : tier === 2 ? new THREE.MeshStandardMaterial({ color: paint, roughness: 0.6, bumpMap: HAMMER(), bumpScale: 0.8 })
      : matFor(tier, 'blade', look);
  const outline = (k) => {
    const s = new THREE.Shape();
    if (v === 1) s.absarc(0, 0, 0.4 * k, 0, Math.PI * 2, false);
    else if (v === 2) { s.moveTo(-0.28 * k, 0.4 * k); s.quadraticCurveTo(0, 0.5 * k, 0.28 * k, 0.4 * k); s.quadraticCurveTo(0.3 * k, -0.1 * k, 0, -0.62 * k); s.quadraticCurveTo(-0.3 * k, -0.1 * k, -0.28 * k, 0.4 * k); }
    else { s.moveTo(-0.34 * k, 0.38 * k); s.lineTo(0.34 * k, 0.38 * k); s.quadraticCurveTo(0.36 * k, -0.1 * k, 0, -0.5 * k); s.quadraticCurveTo(-0.36 * k, -0.1 * k, -0.34 * k, 0.38 * k); }
    return s;
  };
  const inner = outline(1);
  const fgeo = extrude(inner, 0.045, 0.018, false);
  add(g, fgeo, face, 0, 0.5, 0);
  const rim = outline(1.08); rim.holes.push(new THREE.Path(inner.getPoints(48)));
  add(g, extrude(rim, 0.06, 0.01, false), trim, 0, 0.5, 0);
  if (tier === 1) for (let i = -2; i <= 2; i++) add(g, new THREE.BoxGeometry(0.006, 0.8, 0.002), new THREE.MeshBasicMaterial({ color: 0x2a1a10 }), i * 0.12, 0.48, 0.034, 0, 0, 0, false); // 판자 틈
  // 가운데 혹 (둥근 방패) 또는 문장
  if (v === 1) add(g, new THREE.SphereGeometry(0.1, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), trim, 0, 0.5, 0.025, Math.PI / 2);
  if (tier >= 2) {
    const em = add(g, extrude(emblem((look >> 5) % 3), 0.015, 0.006, false), tier >= 3 ? trim : std({ color: 0xd8c08a, metalness: 1, roughness: 0.35, env: 1.4 }), 0, v === 1 ? 0.5 : 0.53, 0.04);
    if (v === 1) { em.scale.setScalar(0.6); em.position.set(0, 0.5, 0.1); }
  }
  if (tier >= 1) for (let i = 0; i < 10; i++) { // 테두리 징
    const a = (i / 10) * Math.PI * 2; const r = v === 1 ? 0.42 : 0.33;
    add(g, new THREE.SphereGeometry(0.014, 8, 6), trim, Math.cos(a) * r, 0.5 + Math.sin(a) * r * (v === 1 ? 1 : 0.95), 0.035);
  }
  if (tier >= 3) {
    add(g, gem(0.05, 0), gemMat(tier, look, true), 0, v === 1 ? 0.5 : 0.53, v === 1 ? 0.13 : 0.07);
    const n = tier === 4 ? 12 : 8;
    const rm = new THREE.MeshBasicMaterial({ color: tier === 4 ? LEGEND_GLOW[(look >> 2) % 4] : 0x6fe3ff, toneMapped: false });
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; add(g, new THREE.BoxGeometry(0.03, 0.01, 0.002), rm, Math.cos(a) * 0.22, 0.5 + Math.sin(a) * 0.22, 0.05, 0, 0, a, false); }
  }
  if (tier >= 4) edgeGlow(g, fgeo, LEGEND_GLOW[(look >> 2) % 4], 0, 0.5, -0.02, 1.12);
}

function helm(g, tier, look) {
  const v = look % 3;
  const body = matFor(tier, 'blade', look), trim = matFor(tier, 'trim', look);
  if (tier >= 1) body.roughness = Math.max(body.roughness, 0.34); // 둥근 투구는 빛을 한 점에 모아 하얗게 날아간다
  const slitMat = tier >= 4 ? glowMat(LEGEND_GLOW[(look >> 2) % 4], 1) : new THREE.MeshStandardMaterial({ color: 0x050302, roughness: 1 });
  if (v === 2) { // 통 투구
    add(g, new THREE.CylinderGeometry(0.21, 0.22, 0.38, 28), body, 0, 0.25, 0);
    add(g, new THREE.SphereGeometry(0.21, 28, 10, 0, Math.PI * 2, 0, 0.5), body, 0, 0.42, 0);
    add(g, new THREE.BoxGeometry(0.26, 0.028, 0.06), slitMat, 0, 0.3, 0.2);
    for (let i = 0; i < 6; i++) add(g, new THREE.SphereGeometry(0.008, 6, 4), slitMat, 0.06 + (i % 3) * 0.03, 0.18 + Math.floor(i / 3) * 0.03, 0.212);
    add(g, new THREE.BoxGeometry(0.025, 0.36, 0.02), trim, 0, 0.25, 0.215);
  } else {
    add(g, new THREE.SphereGeometry(0.22, 28, 18, 0, Math.PI * 2, 0, Math.PI / 2), body, 0, 0.3, 0);
    if (v === 1) { // 코막이 투구: 뾰족한 정수리
      add(g, new THREE.ConeGeometry(0.2, 0.16, 28), body, 0, 0.56, 0);
      add(g, new THREE.BoxGeometry(0.03, 0.2, 0.03), trim, 0, 0.22, 0.225);
      add(g, new THREE.CylinderGeometry(0.222, 0.224, 0.06, 28, 1, true), trim, 0, 0.29, 0);
    } else {
      add(g, new THREE.CylinderGeometry(0.22, 0.23, 0.22, 28, 1, true), body, 0, 0.19, 0);
      add(g, new THREE.BoxGeometry(0.2, 0.025, 0.05), slitMat, 0, 0.24, 0.205);
      add(g, new THREE.BoxGeometry(0.025, 0.12, 0.05), slitMat, 0, 0.17, 0.215);
      add(g, new THREE.TorusGeometry(0.225, 0.012, 8, 32), trim, 0, 0.3, 0, Math.PI / 2);
    }
  }
  if (tier >= 2) {
    add(g, new THREE.BoxGeometry(0.02, 0.06, 0.4), trim, 0, v === 2 ? 0.48 : 0.5, 0); // 볏
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; add(g, new THREE.SphereGeometry(0.01, 6, 4), trim, Math.cos(a) * 0.226, 0.32, Math.sin(a) * 0.226); }
  }
  if (tier >= 3) {
    add(g, gem(0.04, 0), gemMat(tier, look, true), 0, 0.4, 0.21);
    const plume = new THREE.MeshStandardMaterial({ color: LEATHER_TINTS[(look >> 5) % 4], roughness: 0.9 });
    const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector3(0, 0.55 + Math.sin(t * Math.PI) * 0.12, -t * 0.42)); }
    add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.035, 8), plume);
  }
  if (tier >= 4) {
    const horns = (look >> 6) % 2;
    for (const sx of [-1, 1]) {
      if (horns) {
        const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector3(sx * (0.2 + t * 0.22), 0.38 + t * 0.2 - t * t * 0.05, t * 0.08)); }
        add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.03, 8), trim);
      } else {
        const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.12, 0.3, 0.05, 0.42); s.quadraticCurveTo(0.03, 0.2, -0.04, 0.05); s.closePath();
        const w = add(g, extrude(s, 0.015, 0.006, false), trim, sx * 0.21, 0.3, -0.02, 0, sx * 1.2, 0);
        w.scale.x = sx;
      }
    }
    for (let i = 0; i < 5; i++) add(g, new THREE.ConeGeometry(0.018, 0.09, 6), trim, (i - 2) * 0.06, 0.4 + (2 - Math.abs(i - 2)) * 0.02, 0.17); // 관 가시
  }
}

function amulet(g, tier, look) {
  const v = look % 3;
  const trim = matFor(tier, 'trim', look);
  // 사슬: 작은 고리를 줄줄이
  for (let i = 0; i < 26; i++) {
    const a = Math.PI * 0.15 + (i / 25) * Math.PI * 1.7;
    const l = add(g, new THREE.TorusGeometry(0.016, 0.0045, 6, 12), trim, Math.cos(a + Math.PI / 2) * 0.2, 0.47 + Math.sin(a + Math.PI / 2) * 0.24, 0, 0, i % 2 ? Math.PI / 2 : 0, a, false);
    l.castShadow = false;
  }
  const frame = new THREE.Shape();
  if (v === 1) { frame.moveTo(0, 0.12); frame.quadraticCurveTo(0.11, 0.02, 0, -0.13); frame.quadraticCurveTo(-0.11, 0.02, 0, 0.12); }
  else if (v === 2) { for (let i = 0; i < 16; i++) { const r = i % 2 ? 0.065 : 0.12, a = (i / 16) * Math.PI * 2 + Math.PI / 2; i ? frame.lineTo(Math.cos(a) * r, Math.sin(a) * r) : frame.moveTo(Math.cos(a) * r, Math.sin(a) * r); } }
  else frame.absarc(0, 0, 0.1, 0, Math.PI * 2, false);
  frame.closePath();
  add(g, extrude(frame, 0.025, 0.008, false), tier <= 1 ? matFor(tier, 'blade', look) : trim, 0, 0.2, 0);
  add(g, new THREE.TorusGeometry(0.02, 0.006, 6, 12), trim, 0, v === 1 ? 0.33 : 0.31, 0);
  if (tier === 2) add(g, new THREE.SphereGeometry(0.045, 16, 12), new THREE.MeshStandardMaterial({ color: 0x3a6a8a, roughness: 0.3 }), 0, 0.2, 0.02); // 흐린 돌
  if (tier >= 3) {
    add(g, gem(tier >= 4 ? 0.07 : 0.055, 0), gemMat(tier, look, true), 0, 0.2, 0.035);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; add(g, gem(0.014, 0), gemMat(3, look + 8), Math.cos(a) * 0.085, 0.2 + Math.sin(a) * 0.085, 0.02); }
  }
}

// ------------------------------------------------------------------ 하나 짓기

// 유품 하나. revealed 가 false 면 녹이 슨 모습, true 면 등급의 모습
export function buildRelic(relic, revealed) {
  const g = new THREE.Group();
  const tier = revealed ? relic.tier : -1;
  const look = relic.look >>> 0;
  switch (relic.type) {
    case 'greatsword': sword(g, tier, look, 1.05, 0.13, 'great'); break;
    case 'longsword': sword(g, tier, look, 0.85, 0.085, 'long'); break;
    case 'dagger': sword(g, tier, look, 0.42, 0.075, 'dagger'); break;
    case 'axe': axe(g, tier, look); break;
    case 'shield': shield(g, tier, look); break;
    case 'helm': helm(g, tier, look); break;
    default: amulet(g, tier, look);
  }
  // 크기를 맞춘다: 가장 긴 변이 1
  const box = new THREE.Box3().setFromObject(g);
  const size = box.getSize(new THREE.Vector3());
  const k = 1 / Math.max(size.x, size.y, size.z);
  const center = box.getCenter(new THREE.Vector3());
  g.children.forEach((c) => c.position.sub(center));
  const wrap = new THREE.Group();
  g.scale.setScalar(k);
  wrap.add(g);
  wrap.userData.relic = relic;
  wrap.userData.tier = tier;
  if (revealed && tier >= 3) addAura(wrap, tier, look);
  return wrap;
}

function addAura(wrap, tier, look) {
  const color = tier === 4 ? LEGEND_GLOW[(look >> 2) % 4] : GEM_COLORS[(look >> 3) % GEM_COLORS.length];
  wrap.add(new THREE.PointLight(color, tier === 4 ? 3.5 : 1.6, 2.2, 2));
  const n = tier === 4 ? 70 : 30;
  const pos = new Float32Array(n * 3);
  const seeds = new Float32Array(n);
  for (let i = 0; i < n; i++) seeds[i] = Math.random();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, map: SPARK, size: tier === 4 ? 0.09 : 0.06, transparent: true, opacity: 0.9,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  pts.userData.seeds = seeds;
  pts.userData.aura = true;
  wrap.add(pts);
  if (tier === 4) {
    // 떠도는 결정 셋과 후광
    const orbit = new THREE.Group();
    orbit.userData.orbit = true;
    const cm = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 3, roughness: 0.1, flatShading: true });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.035, 0), cm);
      c.scale.y = 1.8; c.position.set(Math.cos(a) * 0.42, (i - 1) * 0.18, Math.sin(a) * 0.42);
      orbit.add(c);
    }
    wrap.add(orbit);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.006, 6, 64), glowMat(color, 0.6));
    halo.rotation.x = Math.PI / 2.4; halo.userData.halo = true;
    wrap.add(halo);
  }
}

export function tickAura(obj, t) {
  obj.traverse((o) => {
    if (o.userData.orbit) { o.rotation.y = t * 0.7; o.children.forEach((c, i) => { c.rotation.y = t * 2 + i; c.position.y = (i - 1) * 0.18 + Math.sin(t * 1.5 + i * 2) * 0.04; }); return; }
    if (o.userData.halo) { o.rotation.z = t * 0.3; o.material.opacity = 0.45 + Math.sin(t * 2) * 0.15; return; }
    if (!o.userData.aura) return;
    const p = o.geometry.attributes.position;
    const s = o.userData.seeds;
    for (let i = 0; i < s.length; i++) {
      const ph = (t * 0.25 + s[i]) % 1;
      const a = s[i] * 40 + t * 0.8;
      const r = 0.25 + 0.15 * Math.sin(s[i] * 13 + t);
      p.setXYZ(i, Math.cos(a) * r, -0.5 + ph * 1.1, Math.sin(a) * r);
    }
    p.needsUpdate = true;
    o.material.opacity = 0.9;
  });
}

// 두건을 쓴 사람 (유족과 손님): 망토, 어깨, 두건, 그늘진 얼굴, 빛나는 눈
export function buildPerson(seed = 1) {
  const r = (n) => ((Math.sin(seed * 9301 + n * 49297) + 1) / 2);
  const g = new THREE.Group();
  const hue = [0.02, 0.08, 0.58, 0.33, 0.95][Math.floor(r(1) * 5)];
  const cloak = new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(hue, 0.12 + r(2) * 0.1, 0.05 + r(3) * 0.035), roughness: 0.95, side: THREE.DoubleSide });
  const trim = new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(0.09, 0.3, 0.14), roughness: 0.8 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x050302, roughness: 1 });
  const skin = new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(0.06, 0.35, 0.28 + r(4) * 0.12), roughness: 0.75 });
  const h = 1.6 + r(5) * 0.22;
  // 망토: 아래로 퍼지는 종 모양
  const pts = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const w = 0.36 - t * 0.17 + Math.sin(t * Math.PI * 0.9) * 0.05;
    pts.push(new THREE.Vector2(w, t * h * 0.78));
  }
  pts.push(new THREE.Vector2(0.001, h * 0.78));
  const bodyGeo = new THREE.LatheGeometry(pts, 40);
  // 옷자락 주름: 아래로 갈수록 세게
  const bp = bodyGeo.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i); const y = bp.getY(i); const z = bp.getZ(i);
    const a = Math.atan2(z, x); const k = 1 - y / (h * 0.78);
    const f = 1 + Math.sin(a * 9 + seed) * 0.05 * k + Math.sin(a * 4) * 0.03 * k;
    bp.setXYZ(i, x * f, y, z * f);
  }
  bodyGeo.computeVertexNormals();
  const body = new THREE.Mesh(bodyGeo, cloak);
  body.castShadow = true; body.receiveShadow = true; g.add(body);
  // 어깨 망토
  const capePts = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8; capePts.push(new THREE.Vector2(0.3 - t * 0.14, h * 0.6 + t * h * 0.17)); }
  const cape = new THREE.Mesh(new THREE.LatheGeometry(capePts, 32), new THREE.MeshStandardMaterial({ color: cloak.color.clone().multiplyScalar(0.75), roughness: 0.95, side: THREE.DoubleSide }));
  cape.castShadow = true; g.add(cape);
  // 어깨와 팔
  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), cloak);
  shoulders.scale.set(1.15, 0.55, 0.85); shoulders.position.y = h * 0.74; shoulders.castShadow = true; g.add(shoulders);
  [-1, 1].forEach((sd) => {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.48, 4, 10), cloak);
    arm.position.set(sd * 0.25, h * 0.55, 0.05); arm.rotation.z = sd * 0.12; arm.rotation.x = -0.25; arm.castShadow = true; g.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), skin);
    hand.position.set(sd * 0.29, h * 0.36, 0.13); g.add(hand);
  });
  // 허리끈
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.018, 6, 28), trim);
  belt.rotation.x = Math.PI / 2; belt.position.y = h * 0.46; g.add(belt);
  // 두건: 뒤로 늘어진 구, 앞은 그늘
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.17, 28, 18, Math.PI / 2 + 0.75, Math.PI * 2 - 1.5, 0, Math.PI * 0.82), cloak);
  hood.scale.set(1, 1.18, 1.12); hood.position.set(0, h * 0.86, -0.015); hood.castShadow = true; g.add(hood);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.2, 14), cloak);
  tip.position.set(0, h * 0.9, -0.15); tip.rotation.x = -1.1; g.add(tip);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.125, 20, 14), dark);
  face.scale.set(0.85, 1.0, 0.75); face.position.set(0, h * 0.85, 0.03); g.add(face);
  const eyeMat = new THREE.MeshBasicMaterial({ color: r(6) > 0.5 ? 0xffd9a0 : 0xbfe3ff, toneMapped: false });
  [-0.042, 0.042].forEach((x) => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), eyeMat); e.position.set(x, h * 0.865, 0.16); g.add(e); });
  // 손에 든 것: 등불이나 지팡이
  const prop = r(7);
  if (prop < 0.35) {
    const lamp = new THREE.Group();
    const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.12, 6, 1, true), new THREE.MeshStandardMaterial({ color: 0x3a2a18, metalness: 0.7, roughness: 0.5, side: THREE.DoubleSide }));
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb060, toneMapped: false }));
    lamp.add(cage, fl);
    const ll = new THREE.PointLight(0xff9a50, 0.9, 2.2, 2); lamp.add(ll);
    lamp.position.set(0.3, h * 0.33, 0.18); g.add(lamp);
  } else if (prop < 0.6) {
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, h * 1.05, 8), new THREE.MeshStandardMaterial({ color: 0x3a2414, roughness: 0.8 }));
    staff.position.set(-0.3, h * 0.5, 0.14); staff.rotation.z = 0.05; staff.castShadow = true; g.add(staff);
  }
  g.userData.height = h;
  return g;
}
