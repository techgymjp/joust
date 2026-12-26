// 馬・騎士・槍。馬の体は assets/horse.bin（自社の馬モデルを軽く焼いたもの）。
// 座標は x 前 / y 上 / z 右。模様は架空のもので、十字や実在の紋章は使わない。
import * as THREE from 'three';
import { Batch, mat4, canvasTexture } from './geo.js';
import { CFG } from './config.js';

const BONES = [['root', null, [0, 0, 0]], ['body', 'root', [0, 1.25, 0]], ['neck1', 'body', [0.6, 1.45, 0]],
  ['neck2', 'neck1', [0.78, 1.72, 0]], ['head', 'neck2', [0.95, 1.95, 0]], ['tail', 'body', [-0.84, 1.5, 0]]];
const LEGS = [['LH', false, -1, 0], ['RH', false, 1, 0.11], ['LF', true, -1, 0.42], ['RF', true, 1, 0.53]];
for (const [n, front, s] of LEGS) {
  const z = s * (front ? 0.155 : 0.165);
  if (front) BONES.push([n + 0, 'body', [0.6, 1.2, z]], [n + 1, n + 0, [0.56, 0.62, z]], [n + 2, n + 1, [0.557, 0.2, z]]);
  else BONES.push([n + 0, 'body', [-0.56, 1.32, z]], [n + 1, n + 0, [-0.62, 0.6, z]], [n + 2, n + 1, [-0.586, 0.2, z]]);
}

let horseData;
export async function loadHorse(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('horse ' + r.status);
  const b = await r.arrayBuffer(), [n, m] = new Uint32Array(b, 0, 2);
  let o = 8;
  const take = (T, len) => { const a = new T(b, o, len); o += a.byteLength; return a; };
  const pos = take(Int16Array, n * 3), idx = take(Uint16Array, m), nor = take(Int8Array, n * 3),
    shade = take(Uint8Array, n), si = take(Uint8Array, n * 4), sw = take(Uint8Array, n * 4);
  horseData = { n, pos: Float32Array.from(pos, (v) => v / 10000), idx, nor, shade, si, sw };
}

let steel;
function steelMat() {
  if (steel) return steel;
  const matcap = canvasTexture(128, 128, (g, w) => {
    const l = g.createLinearGradient(0, 0, 0, w);
    [[0, '#f6fbff'], [0.3, '#b9c9d6'], [0.47, '#6f8291'], [0.53, '#3d463f'], [0.72, '#77806a'], [1, '#2b3029']].forEach(([a, c]) => l.addColorStop(a, c));
    g.fillStyle = l; g.fillRect(0, 0, w, w);
    const h = g.createRadialGradient(42, 32, 2, 42, 32, 34);
    h.addColorStop(0, 'rgba(255,255,255,1)'); h.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = h; g.fillRect(0, 0, w, w);
  });
  steel = new THREE.MeshMatcapMaterial({ matcap, vertexColors: true });
  return steel;
}
const cloth = () => new THREE.MeshLambertMaterial({ vertexColors: true });

function heater(w, h) { // 盾の形
  const s = new THREE.Shape();
  s.moveTo(-w, h * 0.92); s.quadraticCurveTo(0, h * 1.06, w, h * 0.92);
  s.lineTo(w, h * 0.1); s.quadraticCurveTo(w * 0.92, -h * 0.55, 0, -h); s.quadraticCurveTo(-w * 0.92, -h * 0.55, -w, h * 0.1); s.closePath();
  return s;
}

export function makeShield(livery) {
  const H = CFG.target.shieldHalf + 0.03, W = H * 0.84;
  const g = new THREE.ShapeGeometry(heater(W, H), 14);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W / 2 + 0.5, p.getY(i) / H / 2 + 0.5);
  const map = canvasTexture(256, 256, (c, S) => {
    c.fillStyle = livery.a; c.fillRect(0, 0, S, S);
    c.fillStyle = livery.b; for (let i = -1; i < 4; i += 2) { c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64 + 64, 0); c.lineTo(i * 64 + 64, S); c.lineTo(i * 64, S); c.fill(); }
    // 中心のひし形＝狙い目
    const dia = (r, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(128, 128 - r); c.lineTo(128 + r * 0.85, 128); c.lineTo(128, 128 + r); c.lineTo(128 - r * 0.85, 128); c.fill(); };
    dia(74, livery.gold); dia(58, livery.dark); dia(34, livery.gold);
  });
  const face = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide }));
  const grp = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.ExtrudeGeometry(heater(W + 0.018, H + 0.018), { depth: 0.022, bevelEnabled: false, curveSegments: 10 }), new THREE.MeshLambertMaterial({ color: livery.gold }));
  rim.position.z = -0.026;
  grp.add(rim, face);
  return grp;
}

export function makeLance(livery) {
  const L = CFG.lance.length, back = 0.55;
  const tex = canvasTexture(64, 256, (c, w, h) => {
    c.fillStyle = livery.b; c.fillRect(0, 0, w, h); c.fillStyle = livery.a;
    for (let i = -1; i < 4; i++) { c.beginPath(); c.moveTo(0, i * 64 + 64); c.lineTo(w, i * 64); c.lineTo(w, i * 64 + 32); c.lineTo(0, i * 64 + 96); c.fill(); }
  }, [1, 2.4]);
  const wood = new THREE.MeshLambertMaterial({ map: tex });
  const cut = L * 0.56, r = (y) => 0.047 - 0.022 * (y / L);
  const piece = (y0, y1) => { const g = new THREE.CylinderGeometry(r(y1), r(y0), y1 - y0, 12, 1); g.translate(0, (y0 + y1) / 2, 0); return new THREE.Mesh(g, wood); };
  const root = new THREE.Group(), stub = piece(0.1, cut), tip = new THREE.Group();
  const steelB = new Batch().limb([0, -back, 0], [0, 0.1, 0], 0.036, 0.034, '#8b6a45');
  steelB.add(new THREE.CylinderGeometry(0.12, 0.045, 0.13, 18, 1, true), '#fff', mat4([0, 0.165, 0]));
  steelB.add(new THREE.CylinderGeometry(0.12, 0.045, 0.13, 18, 1, true), '#dfe6ea', mat4([0, 0.165, 0], [0, 0, 0], [-1, 1, 1]));
  root.add(steelB.mesh(steelMat()));
  const front = piece(cut, L - 0.06);
  // 先は尖らせず、試合用の三つ爪
  const crown = new Batch().add(new THREE.CylinderGeometry(0.045, 0.032, 0.07, 12), livery.gold, mat4([0, L - 0.045, 0]));
  for (let i = 0; i < 3; i++) crown.ball(0.022, livery.gold, [Math.cos(i * 2.09) * 0.03, L - 0.01, Math.sin(i * 2.09) * 0.03], [1, 1.2, 1], [0, 0, 0], 8);
  tip.add(front, crown.mesh(cloth()));
  // 折れ口
  const jag = new Batch();
  for (let i = 0; i < 9; i++) { const a = i * 0.7, h = 0.12 + ((i * 37) % 10) * 0.02; jag.add(new THREE.ConeGeometry(0.013, h, 4), '#efcf95', mat4([Math.cos(a) * 0.022, cut + h / 2 - 0.02, Math.sin(a) * 0.022], [Math.sin(a) * 0.18, 0, -Math.cos(a) * 0.18])); }
  const jagged = new THREE.Mesh(jag.build(), new THREE.MeshLambertMaterial({ vertexColors: true })); jagged.visible = false;
  root.add(stub, tip, jagged);
  root.userData = { tip, cut, setBroken(b) { tip.visible = !b; jagged.visible = b; } };
  return root;
}

const UP = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3();
// 槍を、上下の角度と左向きの角度で向ける（馬の座標で）
export function aimLance(lance, deg, yaw) {
  const a = deg * Math.PI / 180;
  _d.set(Math.cos(a) * Math.cos(yaw), Math.sin(a), -Math.cos(a) * Math.sin(yaw));
  lance.quaternion.setFromUnitVectors(UP, _d);
}

export class Knight {
  constructor(livery) {
    this.root = new THREE.Group();
    this.livery = livery;
    this.bones = {}; const rest = {};
    for (const [n, par, p] of BONES) {
      const b = new THREE.Bone(); rest[n] = new THREE.Vector3(...p);
      b.position.copy(rest[n]); if (par) { b.position.sub(rest[par]); this.bones[par].add(b); }
      this.bones[n] = b;
    }
    const H = horseData, g = new THREE.BufferGeometry(), coat = new THREE.Color(livery.coat), hoof = new THREE.Color('#2a2420');
    g.setAttribute('position', new THREE.BufferAttribute(H.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(H.nor, 3, true));
    const col = new Uint8Array(H.n * 3), c = new THREE.Color();
    for (let i = 0; i < H.n; i++) { c.copy(hoof).lerp(coat, Math.min(1, H.shade[i] / 190)); col[i * 3] = c.r * 255; col[i * 3 + 1] = c.g * 255; col[i * 3 + 2] = c.b * 255; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3, true));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(H.si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(H.sw, 4, true));
    g.setIndex(new THREE.BufferAttribute(H.idx, 1));
    const skin = new THREE.SkinnedMesh(g, cloth());
    skin.frustumCulled = false; skin.add(this.bones.root); skin.updateMatrixWorld(true);
    skin.bind(new THREE.Skeleton(BONES.map((b) => this.bones[b[0]])));
    this.root.add(skin);
    const on = (bone, mesh) => { mesh.position.sub(rest[bone]); this.bones[bone].add(mesh); return mesh; };

    // たてがみと尾
    const mane1 = new Batch(), mane2 = new Batch(), tail = new Batch();
    for (let i = 0; i < 17; i++) {
      const u = i / 16, x = 0.4 + u * 0.53, y = 1.63 + u * 0.41, len = 0.2 + ((i * 7) % 5) * 0.02;
      (u < 0.55 ? mane1 : mane2).add(new THREE.ConeGeometry(0.055, len, 5), livery.mane, mat4([x - 0.03, y - 0.04, 0.045], [2.62, 0, 0.25], [1, 1, 0.55]));
    }
    mane2.add(new THREE.ConeGeometry(0.035, 0.17, 5), livery.mane, mat4([1.02, 1.98, 0], [0, 0, 3.7]));
    for (let i = 0; i < 7; i++) tail.limb([-0.88, 1.42, (i - 3) * 0.012], [-1.12 - (i % 3) * 0.07, 0.62 + (i % 4) * 0.07, (i - 3) * 0.05], 0.05, 0.012, livery.mane, 6);
    on('neck1', mane1.mesh(cloth())); on('neck2', mane2.mesh(cloth())); on('tail', tail.mesh(cloth()));

    // 馬の面当て（シャンフロン）と手綱
    const f = new Batch();
    f.add(new THREE.SphereGeometry(1, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#fff', mat4([1.085, 1.83, 0], [0, 0, -0.58], [0.09, 0.115, 0.082]));
    f.add(new THREE.CylinderGeometry(0.062, 0.088, 0.36, 10, 1, false, 0, Math.PI), '#fff', mat4([1.07, 1.77, 0], [0, 0, 0.58 + Math.PI], [1, 1, 1]));
    f.add(new THREE.ConeGeometry(0.05, 0.08, 10), livery.gold, mat4([1.12, 1.87, 0], [0, 0, -0.95]));
    on('head', f.mesh(steelMat()));
    const br = new Batch();
    for (const s of [-1, 1]) { br.limb([0.97, 2.0, s * 0.1], [1.19, 1.56, s * 0.078], 0.012, 0.012, livery.dark, 5); br.ball(0.02, '#0b0807', [1.045, 1.873, s * 0.094], [1.2, 0.9, 0.7], [0, 0, 0], 8); }
    on('head', br.mesh(cloth()));

    // 馬着（ひらひらする布）
    const NX = 26, NZ = 18, cg = new THREE.PlaneGeometry(1, 1, NX, NZ), uv = cg.attributes.uv;
    this.clothRest = [];
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
      const u = i / NX, v = j / NZ * 2 - 1, x = -0.95 + u * 1.66, av = Math.abs(v), s = Math.sign(v);
      const top = 1.62 - 0.05 * Math.sin(u * Math.PI) - 0.14 * Math.max(0, 0.12 - u) / 0.12, half = 0.33 + 0.035 * Math.cos((u - 0.2) * 6) - 0.1 * Math.max(0, 0.1 - u) / 0.1 - 0.07 * Math.max(0, u - 0.85) / 0.15;
      let y, z;
      if (av < 0.4) { const a = av / 0.4 * Math.PI / 2; y = top - 0.3 + 0.3 * Math.cos(a); z = s * half * Math.sin(a); }
      else { const d = (av - 0.4) / 0.6; const dag = j === 0 || j === NZ ? (i % 2) * 0.07 : 0; y = top - 0.3 - d * 0.66 + dag; z = s * (half + d * 0.07); }
      const k = j * (NX + 1) + i; uv.setXY(k, u * 4, v * 1.5 + 0.5);
      this.clothRest.push([x, y, z, av < 0.4 ? 0 : (av - 0.4) / 0.6]);
    }
    const ct = canvasTexture(128, 128, (q, S) => {
      q.fillStyle = livery.a; q.fillRect(0, 0, S, S); q.fillStyle = livery.b; q.fillRect(S / 2, 0, S / 2, S);
      const dia = (x, y, col) => { q.fillStyle = col; q.beginPath(); q.moveTo(x, y - 17); q.lineTo(x + 12, y); q.lineTo(x, y + 17); q.lineTo(x - 12, y); q.fill(); };
      dia(32, 32, livery.gold); dia(96, 32, livery.a); dia(32, 96, livery.gold); dia(96, 96, livery.a);
    }, [1, 1]);
    this.cloth = new THREE.Mesh(cg, new THREE.MeshLambertMaterial({ map: ct, side: THREE.DoubleSide }));
    this.cloth.frustumCulled = false; this.cloth.position.set(0, -1.25, 0); this.bones.body.add(this.cloth);
    this.wave(0, 0); cg.computeVertexNormals();

    // 鞍
    const sd = new Batch().ball(0.2, '#5b3220', [0.03, 1.6, 0], [1.5, 0.35, 1.1]);
    const arch = (x, r) => new Batch().add(new THREE.TorusGeometry(r, 0.035, 6, 14, Math.PI), livery.dark, mat4([x, 1.58, 0], [0, Math.PI / 2, 0], [1.1, 1, 1])).add(new THREE.CircleGeometry(r, 14, 0, Math.PI), livery.a, mat4([x, 1.58, 0], [0, Math.PI / 2, 0], [1.1, 1, 1])).add(new THREE.CircleGeometry(r, 14, 0, Math.PI), livery.a, mat4([x, 1.58, 0], [0, -Math.PI / 2, 0], [1.1, 1, 1]));
    on('body', sd.mesh(cloth())); on('body', arch(0.27, 0.17).mesh(cloth()));
    this.cantle = on('body', arch(-0.25, 0.25).mesh(cloth()));

    this.buildRider(livery);
    this.lance = makeLance(livery);
    this.lance.position.set(0.25, CFG.lance.gripY, 0.2);
    this.root.add(this.lance);
    const sh = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color: '#1c2410', transparent: true, opacity: 0.38, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.scale.set(1.25, 0.5, 1); sh.position.y = 0.02; this.root.add(sh);
  }

  buildRider(V) {
    this.rider = new THREE.Group(); this.rider.position.y = 1.6; // 腰で曲がる
    this.root.add(this.rider);
    const a = new Batch(), b = new Batch(), W = '#ffffff';
    // 上半身（布の上着と胸甲）
    a.ball(0.2, W, [0, 0.42, 0], [0.92, 1.18, 1.18]);
    b.add(new THREE.CylinderGeometry(0.175, 0.25, 0.32, 16), V.a, mat4([0, 0.12, 0], [0, 0, 0], [0.88, 1, 1.05]));
    b.add(new THREE.CylinderGeometry(0.18, 0.18, 0.05, 16), V.gold, mat4([0, 0.27, 0], [0, 0, 0], [0.92, 1, 1.05]));
    // 兜：目のすき間と、通気の穴
    a.add(new THREE.CylinderGeometry(0.1, 0.14, 0.1, 14), W, mat4([0.01, 0.68, 0]));
    a.add(new THREE.CylinderGeometry(0.135, 0.13, 0.2, 18), W, mat4([0.02, 0.8, 0], [0, 0, 0], [1.12, 1, 1]));
    a.add(new THREE.SphereGeometry(0.135, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), W, mat4([0.02, 0.9, 0], [0, 0, 0], [1.12, 0.85, 1]));
    b.add(new THREE.CylinderGeometry(0.139, 0.139, 0.022, 18, 1, false, Math.PI * 0.14, Math.PI * 0.72), '#0c0d0f', mat4([0.022, 0.865, 0], [0, 0, 0], [1.12, 1, 1]));
    b.box(0.016, 0.2, 0.022, V.gold, [0.175, 0.79, 0]);
    for (let i = 0; i < 6; i++) b.ball(0.009, '#111', [0.166 - (i % 3) * 0.006, 0.8 - (i >> 1) * 0.03, (i % 2 ? 1 : -1) * 0.045], [1, 1, 1], [0, 0, 0], 6);
    // 羽根飾り
    for (let i = 0; i < 7; i++) b.ball(0.055, i % 2 ? V.b : V.a, [-0.02 - i * 0.045, 1.04 + Math.sin(i * 0.55) * 0.07 - i * 0.012, 0], [1.1, 1.25, 0.6], [0, 0, 0.5], 8);
    // 肩当て・腕
    for (const s of [-1, 1]) a.ball(0.115, W, [0, 0.58, s * 0.255], [1.05, 0.85, 0.95]);
    a.limb([0, 0.55, 0.27], [-0.17, 0.4, 0.42], 0.07, 0.06, W).ball(0.07, W, [-0.17, 0.4, 0.42]).limb([-0.17, 0.4, 0.42], [0.2, 0.34, 0.26], 0.06, 0.045, W).ball(0.062, W, [0.24, 0.34, 0.24]);
    a.limb([0, 0.55, -0.27], [0.1, 0.24, -0.33], 0.07, 0.058, W).ball(0.066, W, [0.1, 0.24, -0.33]).limb([0.1, 0.24, -0.33], [0.36, 0.13, -0.16], 0.058, 0.045, W).ball(0.058, W, [0.38, 0.13, -0.15]);
    this.rider.add(a.mesh(steelMat()), b.mesh(cloth()));
    this.shield = makeShield(V);
    this.shield.position.set(0.32, CFG.target.shieldY - 1.6, -0.32);
    this.shield.rotation.y = Math.PI / 2 + 0.38; // 前を向き、やや左へ
    this.rider.add(this.shield);
    // 脚は馬の側に固定
    const l = new Batch();
    for (const s of [-1, 1]) l.limb([0.02, 1.62, s * 0.15], [0.3, 1.27, s * 0.37], 0.1, 0.075, W).ball(0.085, W, [0.3, 1.27, s * 0.37]).limb([0.3, 1.27, s * 0.37], [0.2, 0.84, s * 0.41], 0.072, 0.05, W).box(0.25, 0.06, 0.09, W, [0.27, 0.8, s * 0.41]);
    this.legs = l.mesh(steelMat()); this.root.add(this.legs);
  }

  firstPerson(on) { this.rider.visible = this.legs.visible = this.cantle.visible = !on; }

  wave(phase, amp) {
    const p = this.cloth.geometry.attributes.position, w = phase * Math.PI * 2;
    for (let k = 0; k < this.clothRest.length; k++) {
      const [x, y, z, d] = this.clothRest[k], f = Math.sin(w - x * 5) * d * amp;
      p.setXYZ(k, x - d * 0.16 * amp, y + (f + 0.6) * 0.09 * d * amp, z + Math.sign(z) * (f + 0.8) * 0.07 * amp * d);
    }
    p.needsUpdate = true;
  }

  // 歩様：phase は進んだ距離から決まる（sim.js と同じ）
  pose(phase, a, time) {
    const B = this.bones, p = ((phase % 1) + 1) % 1, D = 0.36, w = p * Math.PI * 2, L2 = THREE.MathUtils.lerp;
    for (const [n, front, , off] of LEGS) {
      const q = (p - off + 1) % 1, A = front ? 0.5 : 0.42; let u, l, f;
      if (q < D) { const s = q / D, k = Math.sin(s * Math.PI); u = L2(A, -A, s); l = (front ? 0.05 : -0.12) * k; f = -(u + l) - (front ? 0.25 : 0.2) * k; }
      else { const s = (q - D) / (1 - D), k = Math.sin(s * Math.PI); u = L2(-A, A * 1.05, 0.5 - 0.5 * Math.cos(s * Math.PI)); l = -(front ? 1.55 : 0.95) * k; f = (front ? 0.55 : 0.45) * Math.sin(s * Math.PI * 0.9) - 0.15 * (1 - s); }
      B[n + 0].rotation.z = u * a; B[n + 1].rotation.z = l * a; B[n + 2].rotation.z = f * a;
    }
    this.bob = (Math.sin(w - 1.2) * 0.07 - 0.03) * a;
    B.body.position.y = 1.25 + this.bob;
    B.body.rotation.z = Math.sin(w + 0.6) * 0.06 * a;
    B.neck1.rotation.z = -0.74 * a + Math.sin(w + 2.2) * 0.07 * a + Math.sin(time * 0.6) * 0.03 * (1 - a);
    B.neck2.rotation.z = -0.12 * a + Math.sin(w + 2.5) * 0.05 * a;
    B.head.rotation.z = 0.52 * a + Math.sin(w + 2.9) * 0.06 * a + Math.sin(time * 0.8) * 0.05 * (1 - a);
    B.tail.rotation.z = -0.1 - 0.6 * a + Math.sin(w * 2) * 0.08 * a;
    B.tail.rotation.x = Math.sin(time * 2) * 0.1;
    this.wave(phase, a);
  }
}
