// 강화 장면: 어두운 대장간, 모루 위의 유품, 화로 빛, 불티. 성공, 실패, 파괴 연출
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { glowSprite, plasterTexture } from './textures.js';
import { buildRelic, tickAura, setRelicEnv } from './models.js';

const ITEM_AT = new THREE.Vector3(0, 1.45, 0);
const CAM = { pos: new THREE.Vector3(0, 1.95, 2.3), look: new THREE.Vector3(0, 1.32, 0) };

export class Forge {
  constructor(el) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    el.appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0e0907);
    this.scene.fog = new THREE.FogExp2(0x140c08, 0.12);
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.25;
    setRelicEnv(this.scene.environment);
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.05, 40);
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.7, 0.55, 0.78);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.t = 0; this.shakeT = 0; this.flashT = 0; this.popT = 0; this.nudgeT = 0;
    this.item = null;
    this.build();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.last = performance.now();
    const loop = () => { requestAnimationFrame(loop); const now = performance.now(); this.step(Math.min(0.05, (now - this.last) / 1000)); this.last = now; };
    loop();
  }

  resize() {
    const w = window.innerWidth; const h = window.innerHeight;
    this.renderer.setSize(w, h); this.composer.setSize(w, h); this.bloom.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.9 ? 62 : 42;
    // 아래 패널에 가리지 않게 그림을 조금 위로
    this.camera.setViewOffset(w, h, 0, h * (w / h < 0.9 ? 0.16 : 0.1), w, h);
    this.camera.updateProjectionMatrix();
  }

  build() {
    const S = this.scene;
    const stone = plasterTexture(4); stone.repeat.set(4, 4);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshStandardMaterial({ map: stone, color: 0x5a4a40, roughness: 0.95 }));
    floor.rotation.x = -Math.PI / 2; S.add(floor);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(14, 6), new THREE.MeshStandardMaterial({ map: stone, color: 0x3a2c24, roughness: 1 }));
    wall.position.set(0, 3, -4); S.add(wall);
    // 모루
    const iron = new THREE.MeshStandardMaterial({ color: 0x2a2a2e, metalness: 0.85, roughness: 0.42 });
    const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); S.add(m); return m; };
    add(new THREE.CylinderGeometry(0.38, 0.5, 0.75, 20), new THREE.MeshStandardMaterial({ color: 0x4a3222, roughness: 0.9 }), 0, 0.37, 0);
    add(new THREE.BoxGeometry(0.42, 0.22, 0.32), iron, 0, 0.86, 0);
    add(new THREE.BoxGeometry(0.95, 0.16, 0.36), iron, 0, 1.03, 0);
    const horn = add(new THREE.ConeGeometry(0.16, 0.5, 16), iron, 0.68, 1.03, 0); horn.rotation.z = -Math.PI / 2;
    // 화로
    const coal = add(new THREE.BoxGeometry(1.6, 0.3, 0.8), new THREE.MeshStandardMaterial({ color: 0x1a0d08, emissive: 0xff5a1a, emissiveIntensity: 1.6, roughness: 1 }), -2.6, 0.9, -3.2);
    coal.userData.coal = true; this.coal = coal;
    add(new THREE.BoxGeometry(1.9, 0.75, 1.0), new THREE.MeshStandardMaterial({ color: 0x3a2a22, roughness: 1 }), -2.6, 0.37, -3.2);
    this.forgeLight = new THREE.PointLight(0xff6a24, 14, 7, 1.6); this.forgeLight.position.set(-2.3, 1.4, -2.6); S.add(this.forgeLight);
    // 빛
    S.add(new THREE.HemisphereLight(0x6a5a7a, 0x1a1008, 0.35));
    const key = new THREE.SpotLight(0xffe2c0, 26, 8, 0.5, 0.6, 1.2); key.position.set(1.2, 3.6, 2.2); key.target.position.copy(ITEM_AT); S.add(key, key.target);
    const rim = new THREE.PointLight(0x8aa0ff, 3, 5, 2); rim.position.set(0.6, 1.9, -1.2); S.add(rim);
    this.flash = new THREE.PointLight(0xffffff, 0, 6, 1.5); this.flash.position.set(0, 1.7, 0.8); S.add(this.flash);
    // 떠오르는 불티
    const n = 120; const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i * 3] = -2.6 + (Math.random() - 0.5) * 1.6; pos[i * 3 + 1] = 1 + Math.random() * 3; pos[i * 3 + 2] = -3.2 + (Math.random() - 0.5) * 0.8; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.embers = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xff9a4a, size: 0.05, map: glowSprite('#ffffff'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    S.add(this.embers);
    // 튀는 불꽃과 파편 (한 묶음을 돌려 쓴다)
    this.bursts = [];
  }

  setItem(item, lookTier) {
    if (this.item) this.scene.remove(this.item);
    this.item = null;
    if (!item) return;
    const relic = { type: item.type, look: item.look, tier: Math.max(0, lookTier) };
    this.item = buildRelic(relic, lookTier >= 0);
    this.item.position.copy(ITEM_AT);
    this.item.scale.setScalar(0.85);
    this.scene.add(this.item);
  }

  // 망치질: 카메라가 움찔하고 불꽃이 튄다
  hammer(power = 1) {
    this.nudgeT = 0.12 * power;
    this.burst(0xffb060, 18 * power, 1.6);
    this.flash.color.set(0xffc080); this.flashT = 0.12; this.flashMax = 6 * power;
  }

  success(level, lookTier, item) {
    this.setItem(item, lookTier);
    this.popT = 0.35;
    this.flash.color.set(level >= 7 ? 0xffe08a : 0xffffff); this.flashT = 0.45; this.flashMax = 10 + level * 4;
    this.burst(level >= 7 ? 0xffd060 : 0xfff0c0, 40 + level * 12, 2.6);
    this.bloomKick = 0.6 + level * 0.12;
    this.shakeT = level >= 7 ? 0.35 : 0.12;
  }

  fail(hard = false) {
    this.shakeT = hard ? 0.4 : 0.2;
    this.burst(0x9a7a6a, 16, 1.2);
  }

  destroy() {
    if (!this.item) return;
    const box = new THREE.Box3().setFromObject(this.item);
    this.scene.remove(this.item); this.item = null;
    this.shakeT = 0.7;
    this.flash.color.set(0xff4020); this.flashT = 0.5; this.flashMax = 14;
    this.burst(0x8a8a90, 90, 3.2, box);
    this.burst(0xff5020, 50, 2.4, box);
  }

  burst(color, n, speed, box = null) {
    n = Math.max(1, Math.round(n));
    const pos = new Float32Array(n * 3); const vel = [];
    for (let i = 0; i < n; i++) {
      const p = box ? new THREE.Vector3(THREE.MathUtils.lerp(box.min.x, box.max.x, Math.random()), THREE.MathUtils.lerp(box.min.y, box.max.y, Math.random()), 0) : ITEM_AT.clone();
      pos.set([p.x, p.y, p.z], i * 3);
      vel.push(new THREE.Vector3((Math.random() - 0.5) * speed, Math.random() * speed * 0.9, (Math.random() - 0.2) * speed * 0.6));
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: box ? 0.05 : 0.035, map: glowSprite('#ffffff'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.scene.add(pts);
    this.bursts.push({ pts, vel, t: 0 });
  }

  toScreen(v = ITEM_AT) {
    const p = v.clone().project(this.camera);
    return { x: (p.x * 0.5 + 0.5) * window.innerWidth, y: (-p.y * 0.5 + 0.5) * window.innerHeight };
  }

  step(dt) {
    this.t += dt;
    const t = this.t;
    this.forgeLight.intensity = 12 + Math.sin(t * 7) * 2 + Math.sin(t * 17) * 1.2;
    this.coal.material.emissiveIntensity = 1.4 + Math.sin(t * 5) * 0.25;
    const ep = this.embers.geometry.attributes.position;
    for (let i = 0; i < ep.count; i++) { let y = ep.getY(i) + dt * (0.35 + (i % 5) * 0.08); if (y > 4) y = 1; ep.setY(i, y); ep.setX(i, ep.getX(i) + Math.sin(t * 2 + i) * dt * 0.05); }
    ep.needsUpdate = true;
    if (this.item) {
      this.item.rotation.y += dt * 0.5;
      this.item.position.y = ITEM_AT.y + Math.sin(t * 1.6) * 0.03;
      const s = 0.85 * (1 + Math.max(0, this.popT) * 0.6);
      this.item.scale.setScalar(s);
      tickAura(this.item, t);
    }
    this.popT -= dt;
    if (this.flashT > 0) { this.flashT -= dt; this.flash.intensity = Math.max(0, this.flashT) / 0.45 * this.flashMax; } else this.flash.intensity = 0;
    this.bloom.strength = 0.7 + Math.max(0, (this.bloomKick || 0));
    this.bloomKick = Math.max(0, (this.bloomKick || 0) - dt * 1.5);
    for (const b of [...this.bursts]) {
      b.t += dt;
      const p = b.pts.geometry.attributes.position;
      b.vel.forEach((v, i) => { v.y -= dt * 3.2; p.setXYZ(i, p.getX(i) + v.x * dt, Math.max(0.02, p.getY(i) + v.y * dt), p.getZ(i) + v.z * dt); });
      p.needsUpdate = true;
      b.pts.material.opacity = Math.max(0, 1 - b.t / 1.4);
      if (b.t > 1.4) { this.scene.remove(b.pts); this.bursts.splice(this.bursts.indexOf(b), 1); }
    }
    const sh = Math.max(0, this.shakeT); this.shakeT -= dt;
    const nu = Math.max(0, this.nudgeT); this.nudgeT -= dt;
    this.camera.position.set(CAM.pos.x + (Math.random() - 0.5) * sh * 0.12, CAM.pos.y + (Math.random() - 0.5) * sh * 0.12 - nu * 0.3, CAM.pos.z - nu * 0.5);
    this.camera.lookAt(CAM.look);
    this.composer.render();
  }
}
