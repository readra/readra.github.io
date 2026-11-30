// 유품과 사람의 3D 모형. 등급마다 겉모습 층(새김, 보석, 빛, 기운)이 더해진다 (18 "단순한 판", README 만들 것 2)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rustTexture, glowSprite, runeStrip, leatherTexture } from './textures.js';

const LEATHER = leatherTexture();

const SPARK = glowSprite('#ffffff');

const rustMap = rustTexture(21);
rustMap.repeat.set(2, 2);

const GEM_COLORS = [0xff4d3d, 0x46c8ff, 0x7dff8a, 0xffc23d, 0xd04dff];

function matFor(tier, revealed, part, look) {
  if (!revealed || tier === 0) {
    return new THREE.MeshStandardMaterial({
      color: part === 'grip' ? 0x3a2414 : revealed ? 0x4a3020 : 0x6e4a30,
      map: rustMap, roughness: 0.95, metalness: part === 'grip' ? 0 : 0.35,
    });
  }
  if (part === 'grip') return new THREE.MeshStandardMaterial({ map: LEATHER, color: tier >= 3 ? 0x8a3a40 : 0xffffff, roughness: 0.7 });
  if (part === 'trim') {
    if (tier === 1) return new THREE.MeshStandardMaterial({ color: 0x8a8f96, metalness: 1, roughness: 0.45 });
    return new THREE.MeshStandardMaterial({ color: tier === 4 ? 0xfff0c0 : 0xd8a646, metalness: 1, roughness: 0.22,
      emissive: tier === 4 ? 0x553300 : 0x000000 });
  }
  // 날과 몸
  if (tier === 1) return new THREE.MeshStandardMaterial({ color: 0xb9bec6, metalness: 1, roughness: 0.38 });
  if (tier === 2) return new THREE.MeshStandardMaterial({ color: 0xdfe6ef, metalness: 1, roughness: 0.16 });
  if (tier === 3) return new THREE.MeshStandardMaterial({ color: 0x7088b8, metalness: 1, roughness: 0.16 });
  const glow = [0x7a2aa8, 0x2a6ab8, 0xa82a6a][look % 3];
  return new THREE.MeshStandardMaterial({ color: 0xe6e8ff, metalness: 1, roughness: 0.1, emissive: glow, emissiveIntensity: 0.55 });
}

function gemMat(tier, look) {
  const c = GEM_COLORS[(look >> 3) % GEM_COLORS.length];
  return new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: tier === 4 ? 4 : 2.2, roughness: 0.1, metalness: 0.2 });
}

function runeMat(tier) {
  const c = tier === 4 ? 0xff7ad9 : 0x6fe3ff;
  return new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
}

function bladeShape(len, width, tip) {
  const s = new THREE.Shape();
  s.moveTo(-width / 2, 0);
  s.lineTo(-width / 2 * 0.92, len - tip);
  s.lineTo(0, len);
  s.lineTo(width / 2 * 0.92, len - tip);
  s.lineTo(width / 2, 0);
  s.lineTo(-width / 2, 0);
  return s;
}

function extrude(shape, depth, bevel) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, steps: 1 });
  g.center();
  return g;
}

function add(group, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  group.add(m);
  return m;
}

function sword(g, tier, rev, look, len, width) {
  const blade = matFor(tier, rev, 'blade', look);
  const trim = matFor(tier, rev, 'trim', look);
  const grip = matFor(tier, rev, 'grip', look);
  const bg = extrude(bladeShape(len, width, width * 1.6), 0.02, 0.012);
  add(g, bg, blade, 0, len / 2 + 0.06, 0);
  // 홈 (날 가운데 골)
  if (rev || tier < 0) {
    const fuller = new THREE.MeshStandardMaterial({ color: 0x000000, transparent: true, opacity: 0.35, roughness: 1 });
    add(g, new THREE.BoxGeometry(width * 0.16, len * 0.62, 0.002), fuller, 0, 0.08 + len * 0.31, 0.0225).castShadow = false;
    add(g, new THREE.BoxGeometry(width * 0.16, len * 0.62, 0.002), fuller, 0, 0.08 + len * 0.31, -0.0225).castShadow = false;
  }
  const guardW = width * (tier >= 3 && rev ? 4.2 : 3.4);
  add(g, new RoundedBoxGeometry(guardW, 0.06, 0.07, 3, 0.02), trim, 0, 0.06, 0);
  if (rev && tier >= 2) {
    add(g, new THREE.SphereGeometry(0.035, 12, 10), trim, -guardW / 2, 0.06, 0);
    add(g, new THREE.SphereGeometry(0.035, 12, 10), trim, guardW / 2, 0.06, 0);
  }
  const gl = len * 0.26;
  add(g, new THREE.CylinderGeometry(0.028, 0.032, gl, 12), grip, 0, -gl / 2 + 0.02, 0);
  for (let i = 0; i < 5; i++) add(g, new THREE.TorusGeometry(0.031, 0.006, 6, 14), grip, 0, -0.01 - (i * gl) / 5, 0, Math.PI / 2);
  add(g, new THREE.OctahedronGeometry(0.055, 0), trim, 0, -gl - 0.01, 0);
  if (rev && tier >= 3) {
    add(g, new THREE.OctahedronGeometry(0.035, 1), gemMat(tier, look), 0, 0.06, 0.045);
    add(g, new THREE.OctahedronGeometry(0.03, 1), gemMat(tier, look), 0, -gl - 0.01, 0.0);
    const rm = new THREE.MeshBasicMaterial({ color: tier === 4 ? 0xff7ad9 : 0x6fe3ff, alphaMap: runeStrip(look), transparent: true, depthWrite: false, toneMapped: false });
    const rl = len * (tier === 4 ? 0.72 : 0.45);
    add(g, new THREE.PlaneGeometry(width * 0.38, rl), rm, 0, 0.14 + rl / 2, 0.027).castShadow = false;
    const back = add(g, new THREE.PlaneGeometry(width * 0.38, rl), rm, 0, 0.14 + rl / 2, -0.027, 0, Math.PI, 0); back.castShadow = false;
  }
}

function axe(g, tier, rev, look) {
  const head = matFor(tier, rev, 'blade', look);
  const trim = matFor(tier, rev, 'trim', look);
  const grip = matFor(tier, rev, 'grip', look);
  add(g, new THREE.CylinderGeometry(0.03, 0.036, 1.0, 12), grip, 0, 0.4, 0);
  const s = new THREE.Shape();
  s.moveTo(0, -0.08); s.quadraticCurveTo(0.16, -0.22, 0.3, -0.24); s.quadraticCurveTo(0.36, 0, 0.3, 0.24);
  s.quadraticCurveTo(0.16, 0.22, 0, 0.08); s.lineTo(0, -0.08);
  const hg = extrude(s, 0.03, 0.012);
  add(g, hg, head, 0.15, 0.78, 0);
  if (rev && tier >= 2) {
    const s2 = new THREE.Shape();
    s2.moveTo(0, -0.05); s2.quadraticCurveTo(-0.12, -0.12, -0.2, -0.13); s2.quadraticCurveTo(-0.23, 0, -0.2, 0.13);
    s2.quadraticCurveTo(-0.12, 0.12, 0, 0.05); s2.lineTo(0, -0.05);
    add(g, extrude(s2, 0.03, 0.01), head, -0.1, 0.78, 0);
  }
  add(g, new RoundedBoxGeometry(0.1, 0.18, 0.08, 3, 0.02), trim, 0, 0.78, 0);
  add(g, new THREE.SphereGeometry(0.045, 12, 10), trim, 0, -0.1, 0);
  if (rev && tier >= 3) {
    add(g, new THREE.OctahedronGeometry(0.04, 1), gemMat(tier, look), 0, 0.78, 0.05);
    const rm = runeMat(tier);
    for (let i = 0; i < (tier === 4 ? 6 : 3); i++) add(g, new THREE.BoxGeometry(0.02, 0.06, 0.002), rm, 0.2 + i * 0.03, 0.78 + (i % 2) * 0.05 - 0.02, 0.03).castShadow = false;
  }
}

function shield(g, tier, rev, look) {
  const face = matFor(tier, rev, 'blade', look);
  const trim = matFor(tier, rev, 'trim', look);
  const s = new THREE.Shape();
  s.moveTo(-0.32, 0.36); s.lineTo(0.32, 0.36); s.quadraticCurveTo(0.34, -0.1, 0, -0.46); s.quadraticCurveTo(-0.34, -0.1, -0.32, 0.36);
  add(g, extrude(s, 0.04, 0.02), face, 0, 0.46, 0);
  const rim = new THREE.Shape();
  rim.moveTo(-0.36, 0.4); rim.lineTo(0.36, 0.4); rim.quadraticCurveTo(0.38, -0.12, 0, -0.52); rim.quadraticCurveTo(-0.38, -0.12, -0.36, 0.4);
  rim.holes.push(new THREE.Path(s.getPoints()));
  add(g, extrude(rim, 0.05, 0.01), trim, 0, 0.45, 0);
  add(g, new THREE.SphereGeometry(0.09, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), trim, 0, 0.5, 0.03, Math.PI / 2);
  if (rev && tier >= 2) {
    add(g, new RoundedBoxGeometry(0.05, 0.62, 0.02, 2, 0.01), trim, 0, 0.47, 0.035);
    add(g, new RoundedBoxGeometry(0.5, 0.05, 0.02, 2, 0.01), trim, 0, 0.62, 0.035);
  }
  if (rev && tier >= 3) {
    add(g, new THREE.OctahedronGeometry(0.06, 1), gemMat(tier, look), 0, 0.5, 0.11);
    const rm = runeMat(tier);
    for (let i = 0; i < (tier === 4 ? 10 : 6); i++) {
      const a = (i / (tier === 4 ? 10 : 6)) * Math.PI * 2;
      add(g, new THREE.BoxGeometry(0.03, 0.012, 0.002), rm, Math.cos(a) * 0.18, 0.5 + Math.sin(a) * 0.18, 0.04, 0, 0, a).castShadow = false;
    }
  }
}

function helm(g, tier, rev, look) {
  const body = matFor(tier, rev, 'blade', look);
  const trim = matFor(tier, rev, 'trim', look);
  add(g, new THREE.SphereGeometry(0.22, 28, 18, 0, Math.PI * 2, 0, Math.PI / 2), body, 0, 0.3, 0);
  add(g, new THREE.CylinderGeometry(0.22, 0.23, 0.22, 28, 1, true), body, 0, 0.19, 0);
  add(g, new THREE.TorusGeometry(0.225, 0.012, 8, 32), trim, 0, 0.3, 0, Math.PI / 2);
  const slit = new THREE.MeshStandardMaterial({ color: 0x050302, roughness: 1 });
  add(g, new THREE.BoxGeometry(0.2, 0.025, 0.05), slit, 0, 0.24, 0.205);
  add(g, new THREE.BoxGeometry(0.025, 0.12, 0.05), slit, 0, 0.17, 0.215);
  if (rev && tier >= 2) add(g, new THREE.ConeGeometry(0.04, 0.16, 10), trim, 0, 0.58, 0);
  if (rev && tier >= 3) {
    add(g, new THREE.OctahedronGeometry(0.04, 1), gemMat(tier, look), 0, 0.42, 0.2);
    if (tier === 4) {
      add(g, new THREE.ConeGeometry(0.03, 0.26, 8), trim, -0.2, 0.42, 0, 0, 0, 0.7);
      add(g, new THREE.ConeGeometry(0.03, 0.26, 8), trim, 0.2, 0.42, 0, 0, 0, -0.7);
    }
  }
}

function amulet(g, tier, rev, look) {
  const trim = matFor(tier, rev, 'trim', look);
  add(g, new THREE.TorusGeometry(0.2, 0.008, 6, 40), trim, 0, 0.45, 0);
  add(g, new THREE.TorusGeometry(0.075, 0.016, 10, 28), trim, 0, 0.2, 0.0);
  const core = rev && tier >= 2 ? gemMat(Math.max(3, tier), look) : matFor(tier, rev, 'blade', look);
  add(g, new THREE.OctahedronGeometry(0.06, rev && tier >= 2 ? 1 : 0), core, 0, 0.2, 0);
  if (rev && tier >= 3) for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    add(g, new THREE.SphereGeometry(0.015, 8, 6), trim, Math.cos(a) * 0.1, 0.2 + Math.sin(a) * 0.1, 0);
  }
}

// 유품 하나. revealed 가 false 면 녹이 슨 모습, true 면 등급의 모습
export function buildRelic(relic, revealed) {
  const g = new THREE.Group();
  const tier = revealed ? relic.tier : -1;
  const look = relic.look;
  switch (relic.type) {
    case 'greatsword': sword(g, tier, revealed, look, 1.05, 0.13); break;
    case 'longsword': sword(g, tier, revealed, look, 0.85, 0.08); break;
    case 'dagger': sword(g, tier, revealed, look, 0.42, 0.07); break;
    case 'axe': axe(g, tier, revealed, look); break;
    case 'shield': shield(g, tier, revealed, look); break;
    case 'helm': helm(g, tier, revealed, look); break;
    default: amulet(g, tier, revealed, look);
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
  const color = tier === 4 ? 0xff7ad9 : GEM_COLORS[(look >> 3) % GEM_COLORS.length];
  const light = new THREE.PointLight(color, tier === 4 ? 3.5 : 1.6, 2.2, 2);
  wrap.add(light);
  const n = tier === 4 ? 70 : 30;
  const pos = new Float32Array(n * 3);
  const seeds = new Float32Array(n);
  for (let i = 0; i < n; i++) { seeds[i] = Math.random(); pos[i * 3] = 0; pos[i * 3 + 1] = 0; pos[i * 3 + 2] = 0; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color, map: SPARK, size: tier === 4 ? 0.09 : 0.06, transparent: true, opacity: 0.9,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const pts = new THREE.Points(geo, mat);
  pts.userData.seeds = seeds;
  pts.userData.aura = true;
  wrap.add(pts);
}

export function tickAura(obj, t) {
  obj.traverse((o) => {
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
