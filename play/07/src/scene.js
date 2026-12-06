// 가게 3D 장면: 방, 빛, 진열 자리, 살펴보기, 손님 걸음
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { woodTexture, plasterTexture, glowSprite, rustTexture, rugTexture, clothTexture, facadeTexture, skyTexture } from './textures.js';
import { buildRelic, buildPerson, tickAura, setRelicEnv } from './models.js';

export const SLOTS = {
  windows: [[-4.6, 1.02, -6.35], [-2.7, 1.02, -6.35], [-0.8, 1.02, -6.35], [1.1, 1.02, -6.35]],
  // 다섯째 판: 창고 = 정면 유리 앞 진열대 여덟 칸 (가게를 볼 때 보이는 자리)
  stands: [-4.7, -3.75, -2.8, -1.85, -0.9, 0.05, 1.0, 1.95].map((x) => [x, 1.02, -6.2]),
  vault: [[-3.35, 1.32, 1.2], [-2.9, 1.32, 1.2], [-3.35, 1.82, 1.2], [-2.9, 1.82, 1.2], [-3.12, 2.3, 1.2]],
};
const DOOR = new THREE.Vector3(4.4, 0, -7.6);
const HOME = { pos: new THREE.Vector3(0, 2.55, 2.7), look: new THREE.Vector3(0, 1.05, -4.6) };
const INSPECT = { pos: new THREE.Vector3(0.1, 1.95, 3.6), look: new THREE.Vector3(0.15, 1.35, 0.5) };
const ITEM_AT = new THREE.Vector3(-0.55, 1.62, 1.3);
// 휴대폰 세로 화면의 감정 시점: 가로가 좁아 물건 쪽으로 당겨 본다
const INSPECT_TALL = { pos: new THREE.Vector3(-0.3, 1.9, 3.0), look: new THREE.Vector3(-0.3, 1.4, 0.6) };

export class Shop {
  constructor(el) {
    this.el = el;
    this.clock = new THREE.Clock();
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    el.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x2a2018);
    this.scene.fog = new THREE.FogExp2(0x4a3a2c, 0.018);
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.28;
    setRelicEnv(this.scene.environment); // 유품 금속은 가게보다 주변 빛을 세게 비춘다 (models.js)

    this.camera = new THREE.PerspectiveCamera(48, 1, 0.05, 60);
    this.camPos = HOME.pos.clone();
    this.camLook = HOME.look.clone();
    this.camTarget = HOME;
    this.camera.position.copy(this.camPos);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.55, 0.6, 0.82);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.flickers = [];
    this.people = [];
    this.displayed = new Map(); // relic.id -> object
    this.inspectObj = null;
    this.shakeT = 0;
    this.punchT = 0;
    this.timeScale = 1;
    this.buildRoom();
    this.dress();
    this.buildLights();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.raycaster = new THREE.Raycaster();
    this.loop();
  }

  resize() {
    const w = window.innerWidth; const h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloom.setSize(w, h);
    const a = w / h;
    this.camera.aspect = a;
    this.tall = a < 0.9;
    if (a >= 1.3) { this.camera.fov = 48; this.camera.clearViewOffset(); } else if (a >= 0.9) { this.camera.fov = 60; this.camera.clearViewOffset(); } else {
      // 휴대폰 세로 화면: 가로 시야를 지키게 세로 시야를 넓히고(상한 100도), 아래쪽 패널에 가리지 않게 그림을 위로 올린다
      const hf = Math.atan(Math.tan((30 * Math.PI) / 180) * 1.1);
      this.camera.fov = Math.min(100, (2 * Math.atan(Math.tan(hf) / a) * 180) / Math.PI);
      this.camera.setViewOffset(w, h, 0, h * 0.2, w, h);
    }
    this.camera.updateProjectionMatrix();
  }

  mesh(geo, mat, x, y, z, { cast = true, receive = true } = {}) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = cast; m.receiveShadow = receive;
    this.scene.add(m);
    return m;
  }

  buildRoom() {
    const floorTex = woodTexture(5, [86, 58, 38]); floorTex.repeat.set(3, 4);
    const floor = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.82 });
    const f = this.mesh(new THREE.PlaneGeometry(12, 13), floor, 0, 0, -1.5, { cast: false });
    f.rotation.x = -Math.PI / 2;
    const wallTex = plasterTexture(9); wallTex.repeat.set(3, 1.2);
    const wall = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.95 });
    const side = (x) => { const w = this.mesh(new THREE.PlaneGeometry(13, 4.2), wall, x, 2.1, -1.5, { cast: false }); w.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; };
    side(-6); side(6);
    const back = this.mesh(new THREE.PlaneGeometry(12, 4.2), wall, 0, 2.1, 4.9, { cast: false }); back.rotation.y = Math.PI;
    const ceil = this.mesh(new THREE.PlaneGeometry(12, 13), new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 1 }), 0, 4.1, -1.5, { cast: false });
    ceil.rotation.x = Math.PI / 2;
    const beamMat = new THREE.MeshStandardMaterial({ map: woodTexture(12, [60, 38, 22]), roughness: 0.9 });
    for (let z = -6; z <= 3; z += 2.2) this.mesh(new THREE.BoxGeometry(12, 0.25, 0.3), beamMat, 0, 3.95, z);

    // 앞벽: 큰 유리창과 문
    const frontZ = -7;
    const wallParts = [[-5.8, 2.1, 0.4, 4.2], [3.05, 2.1, 0.5, 4.2], [5.6, 2.1, 0.8, 4.2], [-1.4, 3.65, 8.4, 0.9], [-1.4, 0.3, 8.4, 0.6], [4.4, 3.55, 1.6, 1.1]];
    wallParts.forEach(([x, y, w, h]) => this.mesh(new THREE.BoxGeometry(w, h, 0.3), wall, x, y, frontZ));
    const frame = new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.7 });
    for (let i = 0; i <= 4; i++) this.mesh(new THREE.BoxGeometry(0.09, 2.6, 0.12), frame, -5.6 + i * 2.1, 1.9, frontZ + 0.05);
    this.mesh(new THREE.BoxGeometry(8.4, 0.09, 0.12), frame, -1.4, 2.4, frontZ + 0.05);
    const glass = new THREE.MeshPhysicalMaterial({ color: 0x223040, roughness: 0.05, metalness: 0, transmission: 0.0, transparent: true, opacity: 0.18 });
    this.mesh(new THREE.PlaneGeometry(8.4, 2.6), glass, -1.4, 1.9, frontZ + 0.02, { cast: false, receive: false });
    // 문
    const doorMat = new THREE.MeshStandardMaterial({ map: woodTexture(31, [70, 44, 26]), roughness: 0.8 });
    this.door = this.mesh(new THREE.BoxGeometry(1.4, 2.95, 0.1), doorMat, 4.4, 1.5, frontZ - 0.02);
    this.door.geometry.translate(0.7, 0, 0); this.door.position.x = 3.7;
    // 창밖 거리: 안개 속 불빛
    const outside = new THREE.Mesh(new THREE.PlaneGeometry(30, 10), new THREE.MeshBasicMaterial({ map: skyTexture(), fog: false }));
    outside.position.set(0, 3, -14); this.scene.add(outside);
    const roof = new THREE.MeshStandardMaterial({ color: 0x4a2a20, roughness: 0.9, fog: false });
    for (let i = 0; i < 6; i++) {
      const w = 2.6 + (i % 3) * 0.4; const h = 3.6 + ((i * 7) % 3) * 0.6; const x = -9 + i * 3.3;
      const front = new THREE.MeshStandardMaterial({ map: facadeTexture(i), roughness: 1, fog: false });
      const side = new THREE.MeshStandardMaterial({ color: 0x8a7a62, roughness: 1, fog: false });
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 1.5), [side, side, side, side, front, side]); b.position.set(x, h / 2, -12.5); b.receiveShadow = true; this.scene.add(b);
      const r = new THREE.Mesh(new THREE.ConeGeometry(w * 0.78, 1.6, 4), roof); r.position.set(x, h + 0.8, -12.5); r.rotation.y = Math.PI / 4; this.scene.add(r);
    }
    const street = new THREE.Mesh(new THREE.PlaneGeometry(30, 6), new THREE.MeshStandardMaterial({ color: 0x7a7060, roughness: 1, fog: false }));
    street.rotation.x = -Math.PI / 2; street.position.set(0, 0, -10); this.scene.add(street);
    const spr = glowSprite('#ffae5a');
    for (let i = 0; i < 0; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: spr, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      s.position.set(-9 + i * 2.4 + Math.random(), 1.4 + Math.random() * 1.8, -11 - Math.random() * 2);
      s.scale.setScalar(0.6 + Math.random() * 0.8);
      this.scene.add(s);
    }

    // 정면 유리 진열대
    const plinth = new THREE.MeshStandardMaterial({ map: woodTexture(41, [74, 46, 28]), roughness: 0.6 });
    this.mesh(new RoundedBoxGeometry(8.2, 0.55, 0.9, 3, 0.05), plinth, -1.75, 0.45, -6.35);
    const velvet = new THREE.MeshStandardMaterial({ color: 0x3d0f16, roughness: 0.95 });
    this.windowPads = SLOTS.windows.map(([x, , z]) => this.mesh(new THREE.CylinderGeometry(0.42, 0.45, 0.06, 32), velvet, x, 0.75, z));

    // 벽 가판대 (선반 두 단)
    const shelfMat = new THREE.MeshStandardMaterial({ map: woodTexture(51, [80, 52, 32]), roughness: 0.75 });
    this.standPads = SLOTS.stands.map(([x, y, z]) => {
      const m = this.mesh(new RoundedBoxGeometry(1.6, 0.07, 1.5, 2, 0.02), shelfMat, x + (x < 0 ? -0.45 : 0.45), y - 0.36, z);
      return m;
    });
    [-5.55, 5.55].forEach((x) => [-5.3, -1.7].forEach((z) => this.mesh(new THREE.BoxGeometry(0.12, 2.4, 0.12), frame, x, 1.2, z)));

    // 계산대
    const counterMat = new THREE.MeshStandardMaterial({ map: woodTexture(61, [96, 60, 34]), roughness: 0.55 });
    this.mesh(new RoundedBoxGeometry(4.6, 1.0, 1.0, 3, 0.05), counterMat, 0, 0.5, 1.15);
    this.mesh(new RoundedBoxGeometry(4.9, 0.08, 1.2, 3, 0.03), counterMat, 0, 1.04, 1.15);
    const cloth = new THREE.MeshStandardMaterial({ color: 0x2b0d12, roughness: 1 });
    this.mesh(new THREE.BoxGeometry(1.6, 0.01, 0.8), cloth, 0, 1.085, 1.1);
    // 촛대
    const brass = new THREE.MeshStandardMaterial({ color: 0xb08a44, metalness: 1, roughness: 0.35 });
    this.mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.05, 20), brass, 1.55, 1.11, 1.25);
    this.mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 16), new THREE.MeshStandardMaterial({ color: 0xeadfc8, roughness: 0.9 }), 1.55, 1.24, 1.25);
    this.flame = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffc070, toneMapped: false }));
    this.flame.scale.set(1, 1.8, 1); this.flame.position.set(1.55, 1.39, 1.25); this.scene.add(this.flame);

    // 수집장 (계산대 옆 유리장)
    const cab = new THREE.MeshStandardMaterial({ map: woodTexture(71, [52, 30, 18]), roughness: 0.6 });
    this.mesh(new RoundedBoxGeometry(1.2, 2.6, 0.6, 3, 0.04), cab, -3.12, 1.3, 1.45);
    this.mesh(new THREE.PlaneGeometry(1.0, 2.2), new THREE.MeshPhysicalMaterial({ color: 0x9ab0c0, transparent: true, opacity: 0.12, roughness: 0.05 }), -3.12, 1.4, 1.13, { cast: false });
    [1.05, 1.55, 2.05].forEach((y) => this.mesh(new THREE.BoxGeometry(1.0, 0.03, 0.5), cab, -3.12, y, 1.4));
    this.vaultLamp = new THREE.PointLight(0xffd59a, 0, 1.6, 2);
    this.vaultLamp.position.set(-3.12, 2.4, 1.0); this.scene.add(this.vaultLamp);

    // 상자와 통 (빈 곳 채우기)
    const crate = new THREE.MeshStandardMaterial({ map: woodTexture(81, [90, 64, 40]), roughness: 0.9 });
    [[4.6, 0.3, 0.6, 0.6], [5.1, 0.25, 1.4, 0.5], [4.85, 0.85, 0.9, 0.5]].forEach(([x, y, z, s]) => this.mesh(new RoundedBoxGeometry(s, s, s, 2, 0.03), crate, x, y, z));
  }

  // 가게 꾸미기: 깔개, 벽에 건 옛 무구, 병과 단지, 통, 걸린 천, 먼지와 달빛 줄기
  dress() {
    const rug = this.mesh(new THREE.PlaneGeometry(4.6, 2.9), new THREE.MeshStandardMaterial({ map: rugTexture(), roughness: 1 }), 0.2, 0.012, -3.1, { cast: false });
    rug.rotation.x = -Math.PI / 2;
    // 벽에 건 장식 (팔지 않는 가게의 물건)
    const deco = (relic, x, y, z, ry, s, rz = 0) => { const o = buildRelic(relic, true); o.position.set(x, y, z); o.rotation.set(0, ry, rz); o.scale.setScalar(s); this.scene.add(o); };
    deco({ type: 'shield', tier: 1, look: 3 }, -5.9, 3.05, -3.5, Math.PI / 2, 0.75);
    deco({ type: 'longsword', tier: 1, look: 4 }, -5.92, 3.05, -2.2, Math.PI / 2, 0.9, 0.7);
    deco({ type: 'longsword', tier: 1, look: 5 }, -5.92, 3.05, -2.2, Math.PI / 2, 0.9, -0.7);
    deco({ type: 'helm', tier: 1, look: 6 }, 5.9, 3.05, -3.6, -Math.PI / 2, 0.55);
    deco({ type: 'axe', tier: 0, look: 7 }, 5.92, 3.0, -2.2, -Math.PI / 2, 0.9, 0.4);
    // 병과 단지
    const glassCols = [0x5a8a4a, 0x8a3a2a, 0x3a5a8a, 0x8a7a3a];
    const bottle = (x, y, z, h, col) => {
      const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(0.07, 0), new THREE.Vector2(0.075, h * 0.6), new THREE.Vector2(0.03, h * 0.8), new THREE.Vector2(0.025, h)];
      const m = this.mesh(new THREE.LatheGeometry(pts, 16), new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.15, transparent: true, opacity: 0.75, metalness: 0 }), x, y, z);
      const cork = this.mesh(new THREE.CylinderGeometry(0.026, 0.024, 0.04, 8), new THREE.MeshStandardMaterial({ color: 0x6a4a2a }), x, y + h + 0.01, z);
      return [m, cork];
    };
    [[1.0, 1.08, 1.45, 0.26], [1.18, 1.08, 1.5, 0.2], [2.0, 1.08, 1.3, 0.3], [-1.3, 1.08, 1.5, 0.22]].forEach(([x, y, z, h], i) => bottle(x, y, z, h, glassCols[i % 4]));
    [[-3.12, 2.08, 1.4, 0.24], [-2.85, 2.08, 1.4, 0.18]].forEach(([x, y, z, h], i) => bottle(x, y, z, h, glassCols[(i + 2) % 4]));
    // 통
    const barrelMat = new THREE.MeshStandardMaterial({ map: woodTexture(91, [92, 62, 36]), roughness: 0.85 });
    const hoop = new THREE.MeshStandardMaterial({ color: 0x2a2420, metalness: 0.8, roughness: 0.5 });
    [[5.2, -5.9], [5.5, -5.1]].forEach(([x, z]) => {
      const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector2(0.34 + Math.sin(t * Math.PI) * 0.06, t * 0.95)); }
      this.mesh(new THREE.LatheGeometry(pts, 24), barrelMat, x, 0, z);
      [0.12, 0.83].forEach((y) => { const h = this.mesh(new THREE.TorusGeometry(0.37, 0.015, 6, 28), hoop, x, y, z); h.rotation.x = Math.PI / 2; });
    });
    // 들보에 건 천
    this.banners = [[-4.2, -5.6, '#3d2a4a'], [2.6, -5.6, '#2a3a3a']].map(([x, z, col]) => {
      const geo = new THREE.PlaneGeometry(0.7, 1.1, 6, 12);
      const m = this.mesh(geo, new THREE.MeshStandardMaterial({ map: clothTexture(col), roughness: 1, side: THREE.DoubleSide }), x, 3.35, z, { receive: false });
      m.userData.base = Float32Array.from(geo.attributes.position.array);
      return m;
    });
    // 먼지
    const n = 260; const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 10; pos[i * 3 + 1] = Math.random() * 3.6; pos[i * 3 + 2] = -6.5 + Math.random() * 8; }
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xffe2b0, size: 0.025, map: glowSprite('#ffffff'), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.scene.add(this.dust);
    // 달빛 줄기 (창에서 바닥으로 비스듬히)
    const shaftTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, 'rgba(255,230,180,0.6)'); g.addColorStop(1, 'rgba(255,230,180,0)');
      x.fillStyle = g; x.fillRect(0, 0, 64, 256); const h = x.createLinearGradient(0, 0, 64, 0); h.addColorStop(0, 'rgba(0,0,0,1)'); h.addColorStop(0.5, 'rgba(0,0,0,0)'); h.addColorStop(1, 'rgba(0,0,0,1)');
      x.globalCompositeOperation = 'destination-out'; x.fillStyle = h; x.fillRect(0, 0, 64, 256); return new THREE.CanvasTexture(c); })();
    const shaftMat = new THREE.MeshBasicMaterial({ map: shaftTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, opacity: 0.16 });
    [-4.6, -2.5, -0.4].forEach((x) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 4.2), shaftMat);
      m.position.set(x + 0.3, 1.6, -5.2); m.rotation.set(-0.75, 0.15, 0); this.scene.add(m);
    });
  }

  // 대박 순간: 카메라가 물건 쪽으로 다가가고 빛이 한 번 터진다
  punch(tier) {
    this.punchT = tier === 4 ? 1.6 : 1.0;
    this.punchK = tier === 4 ? 1 : 0.6;
  }

  buildLights() {
    this.scene.add(new THREE.HemisphereLight(0xd8d0c0, 0x4a3420, 1.1));
    // 살펴보는 물건을 비추는 빛 (앞 위에서 따뜻하게, 뒤에서 차갑게)
    const key = new THREE.SpotLight(0xfff0dc, 0, 6, 0.26, 0.45, 1.2);
    key.position.set(-2.0, 3.0, 3.0); key.target.position.copy(ITEM_AT);
    const rim = new THREE.SpotLight(0x88aaff, 0, 6, 0.5, 0.6, 1.2);
    rim.position.set(-1.6, 2.6, -0.8); rim.target.position.copy(ITEM_AT);
    this.scene.add(key, key.target, rim, rim.target);
    this.keyLights = [key, rim];
    const moon = new THREE.DirectionalLight(0xffe8c0, 3.2); // 낮 햇빛 (창으로 들어옴)
    moon.position.set(-4, 6, -14); moon.target.position.set(-1, 0, -3);
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    Object.assign(moon.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 });
    moon.shadow.bias = -0.0005;
    this.scene.add(moon, moon.target);
    const candle = new THREE.PointLight(0xff9a4a, 6, 9, 1.6);
    candle.position.set(1.55, 1.45, 1.25);
    candle.castShadow = true; candle.shadow.mapSize.set(1024, 1024); candle.shadow.bias = -0.002;
    this.scene.add(candle);
    this.flickers.push({ light: candle, base: 6 });
    this.lantern(1.8, 3.3, -3.4, 7);
    this.lampLights = [[-5.4, 2.9, -3.5], [5.4, 2.9, -3.5], [-1.5, 3.2, -6]].map(([x, y, z]) => this.lantern(x, y, z, 0));
    this.windowLight = new THREE.SpotLight(0xffe0b0, 7, 7, 1.0, 0.6, 1.3);
    this.windowLight.position.set(-1.6, 3.6, -5.6); this.windowLight.target.position.set(-1.6, 0.9, -6.35);
    this.scene.add(this.windowLight, this.windowLight.target);
  }

  lantern(x, y, z, intensity) {
    const brass = new THREE.MeshStandardMaterial({ color: 0x5a4020, metalness: 0.8, roughness: 0.5 });
    const g = new THREE.Group();
    const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.32, 6, 1, true), brass); g.add(cage);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffb060, toneMapped: false }));
    g.add(bulb);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 4.1 - y, 4), brass); chain.position.y = (4.1 - y) / 2 + 0.16; g.add(chain);
    g.position.set(x, y, z);
    this.scene.add(g);
    const l = new THREE.PointLight(0xff9a50, intensity, 10, 1.5);
    l.position.set(x, y - 0.1, z);
    this.scene.add(l);
    g.visible = intensity > 0;
    const item = { light: l, base: intensity, group: g };
    this.flickers.push(item);
    return item;
  }

  setShop(shop) {
    this.lampLights.forEach((it, i) => { const on = i < shop.lamps; it.base = on ? 5 : 0; it.group.visible = on; });
    this.standPads.forEach((m, i) => { m.visible = i < shop.stands; });
    this.windowPads.forEach((m, i) => { m.visible = i < shop.windows; });
    this.vaultLamp.intensity = 1.2;
  }

  setWindowGlow(attract) {
    this.windowLight.intensity = 7 + attract * 5;
  }

  // 진열된 것을 다시 그린다
  syncDisplay(g) {
    const want = new Map();
    ['windows', 'stands', 'vault'].forEach((where) => g[where].forEach((r, i) => want.set(r.id, { r, where, i })));
    for (const [id, obj] of this.displayed) if (!want.has(id)) { this.scene.remove(obj); this.displayed.delete(id); }
    for (const [id, { r, where, i }] of want) {
      let obj = this.displayed.get(id);
      if (!obj) { obj = buildRelic(r, !r.rusty); this.scene.add(obj); this.displayed.set(id, obj); }
      const [x, y, z] = SLOTS[where][i];
      const s = where === 'vault' ? 0.4 : where === 'windows' ? 1.5 : 0.8;
      obj.scale.setScalar(s);
      obj.position.set(x, y + (where === 'windows' ? 0.55 : where === 'stands' ? 0.5 : 0), z);
      obj.rotation.set(0, 0, 0);
      obj.userData.where = where;
      obj.userData.baseY = obj.position.y;
      obj.visible = true;
      if ((obj.userData.lv ?? 0) !== (r.lv ?? 0)) setLevelFx(obj, r.lv ?? 0, false);
    }
  }

  objFor(relic) { return this.displayed.get(relic.id); }

  // 계산대 위에서 살펴보기
  inspect(relic, revealed) {
    this.clearInspect();
    const obj = buildRelic(relic, revealed);
    obj.position.copy(ITEM_AT);
    obj.scale.setScalar(0.9);
    obj.userData.spin = true;
    this.scene.add(obj);
    this.inspectObj = obj;
    this.camTarget = INSPECT;
    this.keyLights[0].intensity = 22; this.keyLights[1].intensity = 10;
    return obj;
  }

  setInspectRevealed(relic) {
    if (!this.inspectObj) return;
    const rot = this.inspectObj.rotation.y;
    this.scene.remove(this.inspectObj);
    this.inspectObj = buildRelic(relic, true);
    this.inspectObj.position.copy(ITEM_AT);
    this.inspectObj.scale.setScalar(0.9);
    this.inspectObj.rotation.y = rot;
    this.inspectObj.userData.spin = true;
    this.scene.add(this.inspectObj);
  }

  // 녹 긁기: 물건 표면에 녹 껍질을 입히고, 문지른 자리만 껍질을 지운다 (화면 덮개가 아니라 물건 위에서)
  // 셋째 판: clueAt 만큼 벗기면 손이 멈추고 onClue. resume() 뒤에는 nickSpeed 보다 세게 문지르면 onNick (흠집)
  beginScratch({ onProgress, onDone, onStroke, clueAt = 2, onClue, nickSpeed = Infinity, onNick }) {
    const obj = this.inspectObj;
    this.scratching = true;
    obj.rotation.set(0, 0, 0);
    obj.position.copy(ITEM_AT);
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
    const min = new THREE.Vector2(box.min.x - 0.02, box.min.y - 0.02);
    const size = new THREE.Vector2(box.max.x - box.min.x + 0.04, box.max.y - box.min.y + 0.04);
    const mask = document.createElement('canvas');
    mask.width = mask.height = 256;
    const mx = mask.getContext('2d');
    mx.fillStyle = '#fff'; mx.fillRect(0, 0, 256, 256);
    const maskTex = new THREE.CanvasTexture(mask);
    const rust = rustTexture(obj.userData.relic.look % 997);
    rust.repeat.set(3, 3);
    const mat = new THREE.MeshStandardMaterial({ color: 0x8a5a38, map: rust, roughness: 0.97, metalness: 0.25,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uMask = { value: maskTex };
      sh.uniforms.uMin = { value: min };
      sh.uniforms.uSize = { value: size };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 uMin; uniform vec2 uSize; varying vec2 vMaskUv;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 mwp = modelMatrix * vec4(transformed, 1.0); vMaskUv = (mwp.xy - uMin) / uSize;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uMask; varying vec2 vMaskUv;')
        .replace('void main() {', 'void main() {\n if (texture2D(uMask, vMaskUv).r < 0.5) discard;');
    };
    const skins = [];
    const hidden = [];
    const seep = []; // 녹 사이로 새는 빛 (대박, 전설)
    const bases = [];
    obj.traverse((o) => {
      if (o.isMesh) bases.push(o);
      if (o.isPoints) { if (o.visible) { hidden.push(o); o.visible = false; } }
      if (o.isPointLight) { o.userData.base = o.intensity; o.intensity = 0; seep.push(o); }
    });
    for (const o of bases) {
      const s = new THREE.Mesh(o.geometry, mat);
      s.castShadow = false;
      o.add(s);
      skins.push(s);
    }
    // 물건이 덮는 칸을 미리 센다 (얼마나 벗겼는지 셈)
    const ray = new THREE.Raycaster();
    const cells = [];
    const meshes = [];
    meshes.push(...bases);
    for (let i = 0; i < 24; i++) for (let j = 0; j < 24; j++) {
      const u = (i + 0.5) / 24; const v = (j + 0.5) / 24;
      ray.set(new THREE.Vector3(min.x + u * size.x, min.y + v * size.y, box.max.z + 1), new THREE.Vector3(0, 0, -1));
      if (ray.intersectObjects(meshes, false).length) cells.push([u, v]);
    }
    const el = this.renderer.domElement;
    let down = false; let last = null; let strokes = 0; let done = false;
    let clued = false; let paused = false; let lastNick = 0; let lastMoveAt = performance.now(); let smooth = 0;
    const uvAt = (e) => {
      const v = new THREE.Vector2((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
      this.raycaster.setFromCamera(v, this.camera);
      // 물건 앞의 평면(z)에 대어 uv 를 얻는다. 물건 밖에서 문질러도 가장자리가 벗겨지게
      const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -ITEM_AT.z);
      const p = new THREE.Vector3();
      if (!this.raycaster.ray.intersectPlane(plane, p)) return null;
      this.lastScratchPoint = p.clone();
      return [(p.x - min.x) / size.x, (p.y - min.y) / size.y];
    };
    const cleared = () => {
      const d = mx.getImageData(0, 0, 256, 256).data;
      let c = 0;
      for (const [u, v] of cells) {
        const x = Math.min(255, u * 256 | 0); const y = Math.min(255, (1 - v) * 256 | 0);
        if (d[(y * 256 + x) * 4] < 128) c++;
      }
      return cells.length ? c / cells.length : 1;
    };
    const paint = (a, b) => {
      mx.strokeStyle = '#000'; mx.lineCap = 'round'; mx.lineWidth = 26;
      mx.beginPath(); mx.moveTo(a[0] * 256, (1 - a[1]) * 256); mx.lineTo(b[0] * 256, (1 - b[1]) * 256); mx.stroke();
      // 가장자리 부스러기
      mx.fillStyle = '#000';
      for (let k = 0; k < 3; k++) { mx.beginPath(); mx.arc(b[0] * 256 + (Math.random() - 0.5) * 30, (1 - b[1]) * 256 + (Math.random() - 0.5) * 30, 2 + Math.random() * 5, 0, Math.PI * 2); mx.fill(); }
      maskTex.needsUpdate = true;
    };
    const detach = () => {
      el.removeEventListener('pointerdown', onDown); el.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp);
      el.style.cursor = '';
    };
    // 녹슨 채로 멈춘다 (껍질은 그대로)
    const stop = () => { if (done) return; done = true; detach(); this.scratching = false; };
    const showClue = () => {
      clued = true; paused = true; down = false;
      onStroke?.('stop');
      onClue?.();
    };
    const resume = () => { paused = false; seep.forEach((o) => { o.intensity = o.userData.base * Math.min(1, cleared() * 1.3); }); };
    // 단서 자리까지 한 번에 (위에서부터 줄로 벗긴다)
    const skipToClue = () => {
      if (clued) return;
      for (let y = 1; y > 0 && cleared() < clueAt; y -= 0.06) paint([0, y], [1, y]);
      onProgress?.(cleared());
      showClue();
    };
    const finish = () => {
      if (done) return; done = true;
      detach();
      // 남은 녹이 부서져 떨어진다
      this.crumble(obj, skins);
      hidden.forEach((o) => { o.visible = true; });
      seep.forEach((o) => { o.intensity = o.userData.base; });
      this.scratching = false;
      onDone?.();
    };
    const onDown = (e) => { if (paused) return; down = true; lastMoveAt = performance.now(); smooth = 0; last = uvAt(e); onStroke?.('start'); };
    const onUp = () => { if (down) onStroke?.('stop'); down = false; };
    const onMove = (e) => {
      if (!down || paused) return;
      const uv = uvAt(e); if (!uv || !last) { last = uv; return; }
      paint(last, uv);
      const dist = Math.hypot(uv[0] - last[0], uv[1] - last[1]);
      onStroke?.('move', dist * 60);
      // 흠집은 1초에 물건 몇 개 너비만큼 문지르나로 본다 (이벤트 빈도와 무관하게)
      const now = performance.now();
      // 물건의 긴 쪽을 1로 잰 거리. 순간값이 튀지 않게 고르게 한다
      const span = Math.hypot((uv[0] - last[0]) * size.x, (uv[1] - last[1]) * size.y) / Math.max(size.x, size.y);
      const inst = span / Math.max((now - lastMoveAt) / 1000, 1 / 60);
      lastMoveAt = now;
      smooth = smooth * 0.6 + inst * 0.4;
      const speed = smooth;
      this.lastSpeed = speed;
      if (clued && speed > nickSpeed && now - lastNick > 350) {
        lastNick = performance.now();
        this.spark(this.lastScratchPoint, 14);
        onNick?.();
      }
      last = uv;
      this.spark(this.lastScratchPoint, 3);
      if (++strokes % 6 === 0) {
        const c = cleared(); onProgress?.(c);
        // 단서 전에는 빛이 새지 않는다 (단서가 빗나갈 수 있게)
        if (clued) seep.forEach((o) => { o.intensity = o.userData.base * Math.min(1, c * 1.3); });
        if (!clued && c >= clueAt) showClue();
        else if (c > 0.72) finish();
      }
    };
    el.style.cursor = 'grab';
    el.addEventListener('pointerdown', onDown); el.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp);
    return { finish, paint, cleared, stop, resume, skipToClue };
  }

  // 긁을 때 튀는 불티
  spark(at, n = 3) {
    if (!at) return;
    if (!this.sparkPts) {
      const cap = 240;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cap * 3), 3));
      this.sparkPts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffb060, size: 0.035, map: glowSprite('#ffffff'),
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      this.sparkPts.frustumCulled = false;
      this.scene.add(this.sparkPts);
      this.sparkList = [];
    }
    for (let i = 0; i < n; i++) {
      if (this.sparkList.length >= 240) this.sparkList.shift();
      this.sparkList.push({ p: at.clone().add(new THREE.Vector3(0, 0, 0.08)), v: new THREE.Vector3((Math.random() - 0.5) * 1.6, Math.random() * 1.4, 0.4 + Math.random()), life: 0.5 + Math.random() * 0.3 });
    }
  }

  tickSparks(dt) {
    if (!this.sparkPts) return;
    const pos = this.sparkPts.geometry.attributes.position;
    this.sparkList = this.sparkList.filter((s) => (s.life -= dt) > 0);
    this.sparkList.forEach((s, i) => { s.v.y -= 4 * dt; s.p.addScaledVector(s.v, dt); pos.setXYZ(i, s.p.x, s.p.y, s.p.z); });
    for (let i = this.sparkList.length; i < pos.count; i++) pos.setXYZ(i, 0, -99, 0);
    pos.needsUpdate = true;
  }

  // 남은 녹 껍질을 부스러기로 흩뜨리고 지운다
  crumble(obj, skins) {
    skins.forEach((s) => s.parent && s.parent.remove(s));
    const box = new THREE.Box3().setFromObject(obj);
    const n = 90;
    const pos = new Float32Array(n * 3); const vel = [];
    for (let i = 0; i < n; i++) {
      pos[i * 3] = THREE.MathUtils.lerp(box.min.x, box.max.x, Math.random());
      pos[i * 3 + 1] = THREE.MathUtils.lerp(box.min.y, box.max.y, Math.random());
      pos[i * 3 + 2] = box.max.z;
      vel.push(new THREE.Vector3((Math.random() - 0.5) * 0.8, Math.random() * 0.6, Math.random() * 0.6));
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x7a4a26, size: 0.03, transparent: true }));
    this.scene.add(pts);
    this.debris = { pts, vel, t: 0 };
  }

  stopSpin() { if (this.inspectObj) { this.inspectObj.userData.spin = false; this.inspectObj.rotation.y = 0.0; } }

  clearInspect() {
    if (this.inspectObj) this.scene.remove(this.inspectObj);
    this.inspectObj = null;
    if (this.keyLights) { this.keyLights[0].intensity = 0; this.keyLights[1].intensity = 0; }
  }

  home() { this.camTarget = HOME; }

  // 화면 위 사각형 (긁기 덮개를 놓을 자리)
  screenRect(obj) {
    const box = new THREE.Box3().setFromObject(obj);
    const pts = [];
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) pts.push(new THREE.Vector3(x, y, z));
    let minX = Infinity; let minY = Infinity; let maxX = -Infinity; let maxY = -Infinity;
    for (const p of pts) {
      p.project(this.camera);
      const sx = (p.x * 0.5 + 0.5) * window.innerWidth; const sy = (-p.y * 0.5 + 0.5) * window.innerHeight;
      minX = Math.min(minX, sx); maxX = Math.max(maxX, sx); minY = Math.min(minY, sy); maxY = Math.max(maxY, sy);
    }
    return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
  }

  // ── 다섯째 판: 강화 연출 ──
  levelFx(lv) { if (this.inspectObj) setLevelFx(this.inspectObj, lv, true); }

  flashAt(color, max, dur) {
    if (!this.flash) { this.flash = new THREE.PointLight(0xffffff, 0, 6, 1.4); this.scene.add(this.flash); }
    this.flash.position.copy(ITEM_AT).add(new THREE.Vector3(0.2, 0.3, 0.9));
    this.flash.color.set(color); this.flashMax = max; this.flashDur = dur; this.flashT = dur;
  }

  hammer(power = 1) {
    const at = ITEM_AT.clone();
    this.spark(at, Math.round(14 * power));
    this.flashAt(0xffc080, 6 * power, 0.15);
    this.shake(0.15 * power);
  }

  enhanceSuccess(lv) {
    const at = ITEM_AT.clone();
    this.spark(at, 40 + lv * 14);
    this.flashAt(LEVEL_COLOR(lv), 10 + lv * 4, 0.6);
    this.bloomKick = 0.4 + lv * 0.12;
    if (lv >= 5) this.punch(lv >= 9 ? 4 : 3);
    this.shake(lv >= 7 ? 1 : 0.35);
    if (this.inspectObj) this.inspectObj.userData.pop = 0.35;
  }

  enhanceFail(hard) { this.shake(hard ? 0.8 : 0.4); this.spark(ITEM_AT.clone(), 8); }

  enhanceDestroy() {
    if (!this.inspectObj) return;
    this.crumble(this.inspectObj, []);
    if (this.debris) { this.debris.pts.material.color.set(0x9a9aa0); this.debris.pts.material.size = 0.05; }
    this.spark(ITEM_AT.clone(), 120);
    this.flashAt(0xff3010, 16, 0.7);
    this.shake(2);
    this.scene.remove(this.inspectObj); this.inspectObj = null;
  }

  toScreen(v) {
    const p = v.clone().project(this.camera);
    return { x: (p.x * 0.5 + 0.5) * window.innerWidth, y: (-p.y * 0.5 + 0.5) * window.innerHeight };
  }

  pick(clientX, clientY) {
    const v = new THREE.Vector2((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
    this.raycaster.setFromCamera(v, this.camera);
    const objs = [...this.displayed.values()];
    const hit = this.raycaster.intersectObjects(objs, true)[0];
    if (!hit) return null;
    let o = hit.object;
    while (o && !o.userData.relic) o = o.parent;
    return o ? o.userData.relic : null;
  }

  shake(power = 1) { this.shakeT = 0.5 * power; }

  // 사람: 문으로 들어와 목표까지 걷고, 일을 보고, 나간다
  addPerson(seed, target, { stay = 1.2, onArrive, onLeave, leave = true } = {}) {
    const p = buildPerson(seed);
    p.position.copy(DOOR);
    this.scene.add(p);
    const person = { obj: p, path: [DOOR.clone(), new THREE.Vector3(3.4, 0, -5.6), target.clone()], i: 1, stay, onArrive, onLeave, leave, state: 'in', t: 0 };
    this.people.push(person);
    this.doorSwing = 1;
    return person;
  }

  release(person) { person.state = 'out'; person.path = [person.obj.position.clone(), new THREE.Vector3(3.4, 0, -5.6), DOOR.clone()]; person.i = 1; this.doorSwing = 1; }

  tickPeople(dt) {
    for (const p of [...this.people]) {
      if (p.state === 'wait') {
        p.t += dt * this.timeScale;
        if (p.leave && p.t >= p.stay) { this.release(p); }
        continue;
      }
      const tgt = p.path[p.i];
      const d = tgt.clone().sub(p.obj.position); d.y = 0;
      const step = 3.4 * dt * this.timeScale;
      if (d.length() <= step) {
        p.obj.position.copy(tgt);
        p.i += 1;
        if (p.i >= p.path.length) {
          if (p.state === 'in') { p.state = 'wait'; p.t = 0; p.onArrive?.(p); }
          else { this.scene.remove(p.obj); this.people.splice(this.people.indexOf(p), 1); p.onLeave?.(p); }
        }
      } else {
        d.normalize();
        p.obj.position.addScaledVector(d, step);
        p.obj.rotation.y = Math.atan2(d.x, d.z);
        p.obj.position.y = Math.abs(Math.sin(performance.now() / 140)) * 0.04;
      }
    }
  }

  facePerson(p, at) { const d = at.clone().sub(p.obj.position); p.obj.rotation.y = Math.atan2(d.x, d.z); }

  loop() {
    requestAnimationFrame(() => this.loop());
    this.tick(Math.min(0.05, this.clock.getDelta()));
  }

  // 확인용: 창이 숨어 있어도 프레임을 직접 넘긴다 (window.__step)
  step(n = 30, dt = 1 / 30) { for (let i = 0; i < n; i++) { this.clock.elapsedTime += dt; this.tick(dt); } }

  tick(dt) {
    const t = this.clock.elapsedTime;
    for (const f of this.flickers) f.light.intensity = f.base * (0.86 + 0.1 * Math.sin(t * 9 + f.base) + 0.06 * Math.sin(t * 23));
    this.flame.scale.y = 1.8 + Math.sin(t * 17) * 0.2;
    const goal = this.tall && this.camTarget === INSPECT ? INSPECT_TALL : this.camTarget;
    this.camPos.lerp(goal.pos, 1 - Math.exp(-dt * 3));
    this.camLook.lerp(goal.look, 1 - Math.exp(-dt * 3));
    this.camera.position.copy(this.camPos);
    // 숨결: 카메라가 아주 조금 흔들린다
    this.camera.position.x += Math.sin(t * 0.4) * 0.03;
    this.camera.position.y += Math.sin(t * 0.55) * 0.02;
    let look = this.camLook;
    if (this.punchT > 0 && this.inspectObj) {
      this.punchT -= dt;
      const k = Math.sin(Math.min(1, this.punchT) * Math.PI) * this.punchK;
      this.camera.position.lerp(this.inspectObj.position.clone().add(new THREE.Vector3(0.3, 0.1, 1.6)), k * 0.45);
      look = this.camLook.clone().lerp(this.inspectObj.position, k);
      this.bloom.strength = 0.55 + k * 1.2;
    } else this.bloom.strength = 0.55;
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      const k = this.shakeT * 0.12;
      this.camera.position.x += (Math.random() - 0.5) * k; this.camera.position.y += (Math.random() - 0.5) * k;
    }
    this.camera.lookAt(look);
    if (this.inspectObj) {
      if (this.inspectObj.userData.spin) this.inspectObj.rotation.y += dt * 0.7;
      if (!this.scratching) this.inspectObj.position.y = ITEM_AT.y + Math.sin(t * 1.6) * 0.03;
      tickAura(this.inspectObj, t);
      tickLevelFx(this.inspectObj, t, dt);
    }
    for (const obj of this.displayed.values()) {
      if (obj.userData.where === 'windows' || obj.userData.where === 'stands') { obj.rotation.y += dt * 0.4; obj.position.y = obj.userData.baseY + Math.sin(t * 1.3 + obj.position.x) * 0.03; }
      tickAura(obj, t);
      tickLevelFx(obj, t, dt);
    }
    if (this.flashT > 0) { this.flashT -= dt; this.flash.intensity = Math.max(0, this.flashT / this.flashDur) * this.flashMax; } else if (this.flash) this.flash.intensity = 0;
    if (this.bloomKick > 0) { this.bloomKick -= dt * 1.2; this.bloom.strength += Math.max(0, this.bloomKick); }
    if (this.doorSwing > 0) { this.doorSwing -= dt * 0.8; this.door.rotation.y = -Math.sin(Math.max(0, this.doorSwing) * Math.PI) * 1.2; }
    if (this.debris) {
      const d = this.debris; d.t += dt;
      const p = d.pts.geometry.attributes.position;
      for (let i = 0; i < d.vel.length; i++) { d.vel[i].y -= 3 * dt; p.setXYZ(i, p.getX(i) + d.vel[i].x * dt, p.getY(i) + d.vel[i].y * dt, p.getZ(i) + d.vel[i].z * dt); }
      p.needsUpdate = true; d.pts.material.opacity = Math.max(0, 1 - d.t);
      if (d.t > 1) { this.scene.remove(d.pts); this.debris = null; }
    }
    if (this.dust) {
      const p = this.dust.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        let y = p.getY(i) + Math.sin(t * 0.3 + i) * 0.0015 + 0.0008;
        if (y > 3.8) y = 0.1;
        p.setXYZ(i, p.getX(i) + Math.sin(t * 0.2 + i * 1.7) * 0.0015, y, p.getZ(i));
      }
      p.needsUpdate = true;
    }
    if (this.banners) this.banners.forEach((m, j) => {
      const p = m.geometry.attributes.position; const b = m.userData.base;
      for (let i = 0; i < p.count; i++) { const y = b[i * 3 + 1]; const k = (0.55 - y) / 1.1; p.setZ(i, Math.sin(t * 1.2 + j + y * 2) * 0.04 * k); }
      p.needsUpdate = true;
    });
    this.tickPeople(dt);
    this.tickSparks(dt);
    this.composer.render(dt);
  }
}

export const SELLER_SPOT = new THREE.Vector3(0.75, 0, -0.1);
export function spotFor(where, i) {
  const [x, , z] = SLOTS[where][i];
  if (where === 'windows') return new THREE.Vector3(x, 0, z + 1.2);
  if (where === 'stands') return new THREE.Vector3(x < 0 ? x + 1.4 : x - 1.4, 0, z);
  return new THREE.Vector3(-2, 0, 0);
}

// ── 다섯째 판: 강화 단계의 빛 (+1~3 초록, +4~6 파랑, +7~8 보라, +9~10 금) ──
export const LEVEL_COLOR = (lv) => (lv >= 9 ? 0xffc23a : lv >= 7 ? 0xc46bff : lv >= 4 ? 0x4aa8ff : 0x6cff8a);
const css = (hex) => `#${hex.toString(16).padStart(6, '0')}`;

export function setLevelFx(obj, lv, big) {
  const old = obj.children.find((c) => c.userData.lvfx);
  if (old) obj.remove(old);
  obj.userData.lv = lv;
  if (!lv) return;
  const col = LEVEL_COLOR(lv);
  const fx = new THREE.Group(); fx.userData.lvfx = true;
  const k = 1 / (obj.scale.x || 1); // 물건 크기와 따로 쓰려고
  const add = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false };
  // 뒤의 후광
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSprite(css(col)), color: col, opacity: 0.16 + lv * 0.022, ...add }));
  halo.scale.setScalar(0.5 + lv * 0.05); halo.userData.lvHalo = true; fx.add(halo);
  // 도는 고리: +4부터 하나, +7부터 둘, +9부터 셋
  const rings = lv >= 9 ? 3 : lv >= 7 ? 2 : lv >= 4 ? 1 : 0;
  for (let i = 0; i < rings; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3 + i * 0.05, 0.004 + lv * 0.0007, 8, 64), new THREE.MeshBasicMaterial({ color: col, opacity: 0.7, ...add }));
    ring.rotation.x = Math.PI / 2 + (i - 1) * 0.35; ring.rotation.y = i * 1.1;
    ring.userData.lvRing = i; fx.add(ring);
  }
  // 둘레를 돌며 오르는 불티
  const n = 6 + lv * 7;
  const pos = new Float32Array(n * 3);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: col, size: 0.022 + lv * 0.002, map: glowSprite('#ffffff'), ...add }));
  pts.userData.lvPts = Array.from({ length: n }, () => Math.random());
  pts.frustumCulled = false; fx.add(pts);
  // +10: 아래에서 솟는 빛기둥
  if (lv >= 10) {
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 2.4, 32, 1, true), new THREE.MeshBasicMaterial({ color: col, opacity: 0.22, side: THREE.DoubleSide, ...add }));
    beam.position.y = 0.6; beam.userData.lvBeam = true; fx.add(beam);
  }
  if (big) { const l = new THREE.PointLight(col, 1 + lv * 0.5, 2.5, 1.6); l.position.set(0, 0.1, 0.4); fx.add(l); }
  fx.scale.setScalar(k * (big ? 1 : 1.2));
  obj.add(fx);
}

export function tickLevelFx(obj, t, dt) {
  if (obj.userData.pop > 0) { obj.userData.pop -= dt; }
  const fx = obj.children.find((c) => c.userData.lvfx);
  if (!fx) return;
  const lv = obj.userData.lv || 0;
  const pop = Math.max(0, obj.userData.pop || 0);
  fx.children.forEach((c) => {
    if (c.userData.lvHalo) { const s = (0.5 + lv * 0.05) * (1 + Math.sin(t * 2.2) * 0.06 + pop * 1.5); c.scale.setScalar(s); }
    else if (c.userData.lvRing != null) { c.rotation.z = t * (0.6 + c.userData.lvRing * 0.35) * (c.userData.lvRing % 2 ? -1 : 1); }
    else if (c.userData.lvBeam) { c.material.opacity = 0.16 + Math.sin(t * 3) * 0.06; }
    else if (c.userData.lvPts) {
      const p = c.geometry.attributes.position; const sd = c.userData.lvPts;
      for (let i = 0; i < sd.length; i++) {
        const ph = (t * (0.18 + lv * 0.02) + sd[i]) % 1;
        const a = sd[i] * 50 + t * (0.8 + lv * 0.08);
        const r = 0.2 + 0.08 * Math.sin(sd[i] * 17 + t);
        p.setXYZ(i, Math.cos(a) * r, -0.45 + ph * 1.1, Math.sin(a) * r);
      }
      p.needsUpdate = true;
      c.material.opacity = 0.9;
    }
  });
}
