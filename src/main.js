import * as THREE from 'three';
import { CFG } from './config.js';
import { Match, dailyMatch, today } from './match.js';
import { Run, STEP, distance, speedAt, strides, shieldAt } from './sim.js';
import { loadHorse, Knight, repaint, aimLance, aimDir, makeLance, makeShield } from './knight.js';
import { buildWorld, loadWorld } from './world.js';
import * as crest from './crest.js';
import { RingGame, ringYaw } from './ring.js';
import * as ads from './ads.js';
import * as audio from './audio.js';
import { LANGS, detectLang, setLang, getLang, t } from './lang.js';

const SHARE_URL = 'https://techgymjp.github.io/joust/';
const $ = (id) => document.getElementById(id);
const touch = matchMedia('(hover: none), (pointer: coarse)').matches;
const Q = touch ? CFG.quality.light : CFG.quality.full;
const { lerp, smoothstep, clamp } = THREE.MathUtils;
document.body.classList.toggle('touch', touch);

const PLAYER = { a: '#124a58', b: '#d9cba6', gold: '#b8862b', dark: '#0f2a30', coat: '#2e2119', points: '#0d0a08', mane: '#17110d' };
const RED = { a: '#9c2417', b: '#ded0ac', gold: '#c18d2c', dark: '#3d120c', coat: '#6b3417', points: '#120c09', mane: '#1c120c' };
const FOE_LOOK = {
  squire: { a: '#3f5a2a', b: '#d9cfae', gold: '#9c8250', dark: '#1c2912', plume: '#c9c2a4', coat: '#7a5a34', points: '#2a1d10', mane: '#d9c79c' },
  baron: { a: '#4b2450', b: '#c98f2c', gold: '#d9b45a', dark: '#200f24', plume: '#c98f2c', coat: '#a59c8c', points: '#55504a', mane: '#e4ddcc' },
  red: RED,
  elder: { a: '#27406b', b: '#c9ccd0', gold: '#a9adb3', dark: '#101d35', plume: '#e6e4dc', coat: '#c9c4b8', points: '#8a8278', mane: '#f1ede2' },
  black: { a: '#17161a', b: '#5d5a5c', gold: '#a8842f', dark: '#050506', plume: '#2a2730', coat: '#15120f', points: '#070606', mane: '#0c0a09' },
};

// 輪とりの柱と輪。柱は向こうの走路に立ち、輪は槍が通る高さにつるす
let gates = [];
function makeRings() {
  const wood = new THREE.MeshLambertMaterial({ color: '#7a5532' }), cord = new THREE.MeshLambertMaterial({ color: '#e8dcc0' }), band = new THREE.MeshLambertMaterial({ color: '#b03222' });
  const gold = new THREE.MeshStandardMaterial({ color: '#ffc23a', metalness: 0.6, roughness: 0.3, emissive: '#7a4a00' }), dull = new THREE.MeshStandardMaterial({ color: '#b99a5c', metalness: 0.7, roughness: 0.45 });
  const box = (w, h, d, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.castShadow = true; return o; };
  gates = Array.from({ length: CFG.ring.count }, () => {
    const post = new THREE.Group(), pole = box(0.12, 4.3, 0.12, wood), arm = box(2.1, 0.1, 0.1, wood), brace = box(0.07, 1.0, 0.07, wood), r1 = box(0.14, 0.14, 0.14, band);
    pole.position.set(-2.35, 2.15, 0); arm.position.set(-1.42, 4.2, 0); brace.position.set(-2.02, 3.85, 0); brace.rotation.z = -0.75; r1.position.set(-0.4, 4.2, 0); post.add(pole, arm, brace, r1);
    const hang = new THREE.Group(), line = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 1, 5), cord), ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.13, 10, 36), gold), ribbon = box(0.09, 0.05, 0.05, band);
    ring.castShadow = true; hang.add(line, ribbon); const g = { post, hang, line, ring, ribbon, gold, dull }; post.visible = hang.visible = ring.visible = false; scene.add(post, hang, ring); return g;
  });
}
const RING_Z = 48; // 走り出す所
function placeRing(tm) {
  const amp = Math.min(1, speedAt(tm) / 6), L = CFG.lance.length;
  me.root.position.z = RING_Z - run.dist(tm); me.pose(run.strides(tm), amp, clock); me.rider.rotation.set(0, 0, -0.1 * amp);
  me.lance.userData.setBroken(false); me.lance.position.set(GX, CFG.lance.gripY, GZ); aimLance(me.lance, run.degAt(tm), ringYaw(run.guardAt(tm)));
  foe.root.visible = splinters.visible = foeBits.visible = flyer.visible = false; struck = null;
  me.root.updateMatrixWorld(true); let held = 0; const next = run.rings.find((o) => o.t === null || o.t > tm);
  gates.forEach((g, i) => {
    const o = run.rings[i], a = o.deg * Math.PI / 180, y = ringYaw(o.side), x = PX + GZ - L * Math.cos(a) * Math.sin(y), z = RING_Z - (o.at - L * Math.cos(a)) - GX - L * Math.cos(a) * Math.cos(y);
    const past = o.t === null ? -1 : tm - o.t, R = o.half + 0.045; // 輪の内側が、当たる幅になる
    g.post.visible = g.hang.visible = g.ring.visible = true; g.post.position.set(0, 0, z); g.ring.scale.setScalar(R); g.ring.material = o === next ? g.gold : g.dull;
    const swing = past > 0 ? Math.sin(past * 8) * Math.exp(-past * 1.6) * (o.got ? 0.5 : o.why !== 'side' && Math.abs(o.d) < o.half + 0.12 ? 0.35 : 0.06) : 0, drop = 4.2 - o.y - R;
    g.hang.position.set(x, 4.2, z); g.hang.rotation.x = swing; g.line.scale.y = drop; g.line.position.y = -drop / 2; g.ribbon.position.y = -drop + 0.02;
    if (past >= 0 && o.got) { // 取った輪は、槍をすべって手元に寄る
      const slid = 1 - Math.exp(-past * 5), at = lerp(L - 0.05, 0.95 + held * 0.07, slid), r = lerp(R, 0.12, slid); held++; g.ring.scale.setScalar(r); // 馬に触れないよう、手前で止めて小さくそろえる
      _p.set(0, at, 0); me.lance.localToWorld(_p); me.lance.getWorldQuaternion(_q); g.ring.quaternion.copy(_q).multiply(_ringQ); g.ring.position.copy(_p); g.ring.position.y -= r - 0.055;
    } else { g.ring.quaternion.identity(); g.ring.rotation.x = swing; g.ring.position.set(x, 4.2 - Math.cos(swing) * (4.2 - o.y), z - Math.sin(swing) * (4.2 - o.y)); }
  });
  if (venue.dust) puffs(tm, RING_Z, 0, 1); else dust.visible = false;
  meetZ = me.root.position.z - 1.1; world.focus((PX + OX) / 2, me.root.position.z - 1.8);
  flag.position.set(PX + 1.25, 0, RING_Z - 5.5); flag.rotation.z = -smoothstep(tm, 0, 0.45) * 1.45;
}
const _ringQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
const hideRings = () => gates.forEach((g) => { g.post.visible = g.hang.visible = g.ring.visible = false; });

// 並び：自分は右の走路を奥へ、相手は左の走路を手前へ。お互いの左側ですれ違う
const PX = 0.75, OX = -0.8, GX = 0.25, GZ = 0.2, SX = 0.32, SZ = 0.32;
const YAW = Math.asin((PX + GZ - (OX + SZ)) / CFG.lance.length);
const REACH = GX + CFG.lance.length * Math.cos(YAW) + SX;

let match = null, foeIndex = 0, struck = null, foes = {}, foeBits, lanceIndex = 1, daily = false, lances, flyers, myShield, shots = [], venue;
const store = { get(k) { try { return JSON.parse(localStorage.getItem('joust.' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('joust.' + k, JSON.stringify(v)); } catch { /* 使えない端末 */ } } };
let renderer, scene, cam, me, foe, world, dust, splinters, flyer, flag;
let state = 'load', run = null, clock = 0, simT = 0, acc = 0, idle = 0, plays = 0, dirty = true, lastBreath = 0, fenced = false;
let hit = null, replayT = 0;

let badge = crest.clean(store.get('crest')); crest.apply(PLAYER, badge);

function setup() {
  renderer = new THREE.WebGLRenderer({ canvas: $('game'), antialias: Q.antialias, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.72;
  renderer.shadowMap.enabled = !!Q.shadow; renderer.shadowMap.type = THREE.PCFShadowMap;
  ratio = Math.min(devicePixelRatio || 1, Q.pixelRatio);
  scene = new THREE.Scene();
  cam = new THREE.PerspectiveCamera(70, 1, 0.08, 2500);
  world = buildWorld(scene, renderer, Q);
  me = new Knight(PLAYER); me.root.rotation.y = Math.PI / 2; me.root.position.x = PX;
  scene.add(me.root);
  for (const f of CFG.foes) { const k = foes[f.id] = new Knight(FOE_LOOK[f.id], f); k.root.rotation.y = -Math.PI / 2; k.root.position.x = OX; k.root.visible = false; scene.add(k.root); }
  // 相手の槍先に小旗を付け、傾きを遠くからも見えるようにする
  for (const f of CFG.foes) { const k = foes[f.id], c = new THREE.Shape([[0, 0], [0, -0.34], [-0.62, -0.17]].map((q) => new THREE.Vector2(...q))), m = new THREE.Mesh(new THREE.ShapeGeometry(c), new THREE.MeshLambertMaterial({ color: FOE_LOOK[f.id].plume, side: THREE.DoubleSide })); m.position.y = CFG.lance.length - 0.25; m.rotation.y = Math.PI / 2; k.lance.userData.tip.add(m); }
  lances = CFG.lances.map((l, i) => { if (l.width === 1) return me.lance; const m = makeLance(PLAYER, l.width); m.position.copy(me.lance.position); m.visible = false; me.root.add(m); return m; });
  myShield = makeShield(PLAYER, 0.25); myShield.scale.setScalar(0.52); scene.add(myShield);
  setFoe(0);

  const g = new THREE.TetrahedronGeometry(0.5); g.scale(0.09, 1, 0.07);
  const bits = (n, cols) => {
    const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: '#fff' }), n), c = new THREE.Color(); m.castShadow = true;
    for (let i = 0; i < n; i++) m.setColorAt(i, c.set(cols[i % cols.length]));
    m.frustumCulled = false; scene.add(m); return m;
  };
  splinters = bits(Q.splinters, ['#fff']); tintBits(); foeBits = bits(Q.splinters >> 1, ['#d9b277', '#b98a4d', '#8a5f33', '#ead3a0']);
  flyers = CFG.lances.map((c) => { const g = new THREE.Group(), l = makeLance(PLAYER, c.width), tip = l.userData.tip; tip.position.y = -(l.userData.cut + CFG.lance.length) / 2; g.add(tip); g.visible = false; scene.add(g); return g; });
  setLance(1);

  // ひづめが蹴り上げる土ぼこり
  const dt = document.createElement('canvas'); dt.width = dt.height = 64; const dc = dt.getContext('2d');
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 3 + (i * 7) % 15, x = 32 + Math.cos(a) * r, y = 32 + Math.sin(a) * r, q = dc.createRadialGradient(x, y, 0, x, y, 14); q.addColorStop(0, 'rgba(255,255,255,.13)'); q.addColorStop(1, 'rgba(255,255,255,0)'); dc.fillStyle = q; dc.fillRect(0, 0, 64, 64); }
  const dg = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)); dg.instanceCount = Q.dust;
  dg.setAttribute('puff', new THREE.InstancedBufferAttribute(new Float32Array(Q.dust * 4), 4)); dg.setAttribute('fade', new THREE.InstancedBufferAttribute(new Float32Array(Q.dust), 1));
  dust = new THREE.Mesh(dg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: new THREE.CanvasTexture(dt) } },
    vertexShader: 'attribute vec4 puff; attribute float fade; varying vec2 u; varying float f; void main() { u = uv; f = fade; vec4 p = viewMatrix * vec4(puff.xyz, 1.); p.xy += position.xy * puff.w; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform sampler2D map; varying vec2 u; varying float f; void main() { gl_FragColor = vec4(.60, .47, .32, texture2D(map, u).a * f);\n#include <colorspace_fragment>\n}' }));
  dust.frustumCulled = false; dust.renderOrder = 5; scene.add(dust);

  makeRings();

  // 出走の合図の旗
  flag = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.4, 6), new THREE.MeshLambertMaterial({ color: '#e8ddc0' })); pole.position.y = 1.2;
  const pen = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.62), new THREE.MeshLambertMaterial({ color: '#c8402f', side: THREE.DoubleSide })); pen.position.set(-0.46, 2.05, 0);
  flag.add(pole, pen); scene.add(flag);
  addEventListener('resize', resize); resize();
}
function tintBits() { const c = new THREE.Color(), cols = ['#d9b277', '#b98a4d', PLAYER.a, PLAYER.b]; for (let i = 0; i < splinters.count; i++) splinters.setColorAt(i, c.set(cols[i % 4])); splinters.instanceColor.needsUpdate = true; }
let ratio = 1, light = false;
function resize() {
  renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false);
  cam.aspect = innerWidth / innerHeight; dirty = true;
}
// 縦画面でも横画面でも、見せたい横幅が入るようにする
function lens(vertical, minHorizontal) {
  const h = 2 * Math.atan(Math.tan(minHorizontal * Math.PI / 360) / cam.aspect) * 180 / Math.PI;
  cam.fov = clamp(Math.max(cam.aspect > 1 ? vertical * 0.75 : vertical, h), 20, 100); cam.updateProjectionMatrix();
}

const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const hash = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

function setLance(i) {
  lanceIndex = i; lances.forEach((l, k) => { l.visible = k === i; }); flyers.forEach((f) => { f.visible = false; });
  me.lance = lances[i]; flyer = flyers[i];
}
function setFoe(i) {
  foeIndex = i; if (foe) foe.root.visible = false;
  foe = foes[CFG.foes[i].id]; foe.root.visible = true;
}
// 相手の槍。盾を隠さないよう立てて走り、途中で狙う側へ傾け、すれ違う間際に下ろす
const _w = new THREE.Vector3(), _a = new THREE.Vector3();
const dirOf = (deg, yaw, out) => { const a = deg * Math.PI / 180; return out.set(Math.cos(a) * Math.cos(yaw), Math.sin(a), -Math.cos(a) * Math.sin(yaw)); };
const stance = (side, out) => (side === 0 ? dirOf(42, 0, out) : dirOf(58, side * Math.PI / 2, out)); // 中央は手前へ倒す
function foeLance(tm, deg, yaw, jolt) {
  const a = run.aim, T = run.meet; dirOf(80, -0.1, _w);
  if (a) {
    const seq = a.fake === null ? [[a.tell, a.side]] : [[a.tell, a.fake], [CFG.guard.feint, a.side]];
    for (const [left, side] of seq) _w.lerp(stance(side, _a), smoothstep(tm, T - left, T - left + 0.22));
  }
  _w.lerp(dirOf(deg, yaw, _a), smoothstep(tm, T - 0.42, T - 0.03));
  if (jolt) dirOf(deg + jolt * 13, yaw - jolt * 0.16, _w);
  aimDir(foe.lance, _w.x, _w.y, _w.z);
}
// 相手の歩幅も速さに合わせて伸ばす
const foePhase = (tm) => strides(tm) * (1 + (foe.foe.speed - 1) * 0.6) + 0.37;
// 砕けた木片を散らす。dir は飛ぶ向き（自分の槍なら相手側へ）
function burst(mesh, at, a, dir) {
  mesh.visible = a >= 0 && a < 2.2 && !!at;
  if (!mesh.visible) return;
  for (let i = 0; i < mesh.count; i++) {
    const r = (k) => hash(i + (dir > 0 ? 0 : 400), k), grow = 0.35 + r(1) * 0.65, big = 0.1 + r(2) * r(2) * 0.42;
    const vx = (r(3) - 0.55) * 6.5 * dir, vy = 0.6 + r(4) * 5.2, vz = (r(5) - 0.75) * 8 * dir, drag = (1 - Math.exp(-a * 1.8)) / 1.8;
    _p.set(at.x + vx * drag, Math.max(0.03, at.y + (r(6) - 0.5) * 0.15 + vy * drag - 4.4 * a * a), at.z + (r(7) - 0.2) * 0.9 * dir + vz * drag);
    _q.setFromEuler(_e.set(r(8) * 6 + a * (r(9) - 0.5) * 30, r(10) * 6, r(11) * 6 + a * (r(12) - 0.5) * 30));
    mesh.setMatrixAt(i, _m.compose(_p, _q, _s.set(0.5 + grow, big, 0.5 + grow).multiplyScalar(state === 'after' ? smoothstep(_p.distanceTo(cam.position), 0.8, 2) : 1)));
  }
  mesh.instanceMatrix.needsUpdate = true;
}

// ある時刻の試合場をそのまま組み立てる。再生も同じ関数で描く
function place(tm) {
  if (run.ring) return placeRing(tm);
  const T = run.meet, half = run.half + REACH / 2, k = foe.foe.speed, farHalf = run.half * k + REACH / 2, x = distance(tm), ph = run.strides(tm), mz = half - run.dist(T) - REACH / 2, amp = Math.min(1, speedAt(tm) / 6);
  me.root.position.z = half - run.dist(tm); foe.root.position.z = -farHalf + x * k;
  me.pose(ph, amp, clock); foe.pose(foePhase(tm), amp, clock);
  const after = tm - T, broke = hit && after >= 0;
  me.lance.userData.setBroken(!!broke);
  const kick = broke ? Math.exp(-after * 3) * Math.sin(Math.min(after * 9, Math.PI)) : 0;
  const pass = after > 0 && !hit ? smoothstep(after, 0, 0.35) * (run.result?.touch ? 0.9 : 0.55) : 0; // 外れたら相手に触れないよう外へ引く
  aimLance(me.lance, run.degAt(Math.min(tm, T)) + kick * 13, YAW - kick * 0.16 - pass);
  me.lance.position.set(GX - kick * 0.12, CFG.lance.gripY, GZ);
  // 相手の槍。盾を隠さないよう立てて走り、すれ違う間際に下ろす。点は、始まる前に決まっている
  const parried = run.parried, hitMe = !!run.aim && after >= 0, jolt = hitMe ? Math.exp(-after * 3) * Math.sin(Math.min(after * 9, Math.PI)) : 0;
  const aimY = parried ? 1.62 : 1.84, foeDeg = Math.asin((aimY - CFG.lance.gripY) / CFG.lance.length) * 180 / Math.PI;
  struck = hitMe ? { x: PX - SZ, y: aimY, z: mz + REACH / 2 - SX } : null;
  foe.lance.userData.setBroken(hitMe);
  foeLance(tm, foeDeg, YAW, jolt);
  foe.shield.position.y = shieldAt(foe.foe, run.bout, T - tm) - 1.6;
  me.rider.rotation.z = -0.1 * amp + kick * 0.2 + jolt * (parried ? 0.15 : 0.5); me.rider.rotation.y = jolt * (parried ? 0.1 : 0.3);
  const lean = broke ? smoothstep(after, 0, 0.13) * (1 - smoothstep(after, 0.55, 1.5)) : 0;
  foe.rider.rotation.set(0, lean * 0.35, lean * 0.72);
  const at = hit && { ...hit, z: hit.z + mz };
  burst(splinters, at, after, 1); burst(foeBits, struck, after, -1); flyer.visible = splinters.visible;
  if (flyer.visible) {
    const back = CFG.lance.length * 0.22;
    flyer.position.set(at.x + Math.sin(YAW) * back + 1.1 * after, Math.max(0.05, at.y + 3.4 * after - 4.9 * after * after), at.z + Math.cos(YAW) * back - 1.2 * after);
    aimLance(flyer, hit.deg, YAW); flyer.quaternion.premultiply(_q.setFromEuler(_e.set(0, Math.PI / 2, 0)));
    flyer.quaternion.premultiply(_q.setFromEuler(_e.set(after * 7, after * 2, after * -3)));
  }
  if (venue.dust) puffs(tm, half, farHalf, k); else dust.visible = false;
  meetZ = mz;
  world.focus((PX + OX) / 2, state === 'run' || state === 'after' ? me.root.position.z - 1.8 : (me.root.position.z + foe.root.position.z) / 2 - 0.4);
  flag.position.set(PX + 1.25, 0, half - 5.5); flag.rotation.z = -smoothstep(tm, 0, 0.45) * 1.45;
}

// 土ぼこりも時刻だけから決めるので、再生でも同じ形になる
let meetZ = 0;
const OFFS = [0, 0.11, 0.42, 0.53];
function puffs(tm, half, farHalf, k_) {
  const A = dust.geometry.attributes, now = run.strides(tm), rate = run.speed(tm) / (2.2 + 0.32 * CFG.run.speed), n = Q.dust / 2;
  for (let i = 0; i < Q.dust; i++) {
    const foeSide = i >= n, k = i % n, leg = k % 4, s = (foeSide ? foePhase(tm) : now) - OFFS[leg], hit_ = Math.floor(s) - (k >> 2), age = (s - Math.floor(s) + (k >> 2)) / (foeSide ? rate * (1 + (k_ - 1) * 0.6) : rate), t0 = tm - age;
    if (t0 < 0.3 || age > 1.5 || (foeSide && run.ring)) { A.fade.setX(i, 0); continue; }
    const r = (q) => hash(hit_ * 4 + leg + (foeSide ? 500 : 0), q), x = foeSide ? distance(t0) : run.dist(t0), dir = foeSide ? 1 : -1, z = (foeSide ? -farHalf + x * k_ : half - x) + dir * (leg < 2 ? -0.75 : 0.45);
    A.puff.setXYZW(i, (foeSide ? OX : PX) + (r(1) - 0.5) * (0.4 + age * 0.9), 0.08 + age * (0.35 + r(2) * 0.5), z - dir * age * 0.7, 0.35 + age * (1.1 + r(3)));
    A.fade.setX(i, 0.75 * Math.exp(-age * 2.4) * Math.min(1, age * 14) * Math.min(1, speedAt(t0) / 7));
  }
  A.puff.needsUpdate = A.fade.needsUpdate = true; dust.visible = true;
}

function riderCam(tm) {
  me.firstPerson(true); lens(70 + 9 * smoothstep(tm - run.dashAt, 0, 0.5) * (tm > run.dashAt ? 1 : 0), 34);
  const after = Math.max(0, tm - run.meet), sh = after > 0 ? Math.exp(-after * 7) * ((hit ? 0.05 : 0) + (struck ? 0.07 : 0)) : 0;
  cam.position.set(PX - 0.06 + Math.sin(clock * 91) * sh, 2.13 + me.bob * 0.35 + Math.sin(clock * 77) * sh, me.root.position.z + 0.75);
  cam.rotation.set(-0.055 + sh * Math.sin(clock * 60) * 0.4, run.ring ? 0.2 : 0.08, 0, 'YXZ');
  // 自分の盾。寄せた側へ動く
  const g = run.guardAt(Math.min(tm, run.meet)), kick = after > 0 && run.aim ? Math.exp(-after * 6) * 0.12 : 0;
  myShield.visible = !run.ring; myShield.position.set(cam.position.x - 0.10 + g * 0.21, 1.79 + me.bob * 0.6 - kick * 0.5, cam.position.z - 0.98 + kick); myShield.rotation.set(-0.32, g * -0.35, g * -0.16);
}
function sideCam(k) {
  myShield.visible = false; me.firstPerson(false); lens(48, 47);
  const z = meetZ - 0.55 + k * 0.35, up = cam.aspect < 1 ? -0.62 : -0.25;
  cam.position.set(5.9 - k * 0.5, 2.15, z + 0.5); cam.lookAt(-0.3, 1.75 + up, z - 0.35);
}
function titleCam() {
  me.root.visible = false; flag.visible = myShield.visible = false; foe.shield.position.y = foe.foe.shieldY - 1.6; splinters.visible = foeBits.visible = flyer.visible = dust.visible = false; foe.lance.userData.setBroken(false); world.focus(OX, 0);
  foe.root.position.z = 0; foe.pose(0, 0, clock); aimLance(foe.lance, 84, 0); foe.rider.rotation.set(0, 0, Math.sin(clock * 1.1) * 0.012);
  lens(44, 27);
  const a = 0.62 + Math.sin(clock * 0.16) * 0.12, d = 6.2;
  cam.position.set(OX + Math.sin(a) * d, 1.5, Math.cos(a) * d); cam.lookAt(OX, 1.72, 0);
}

// 紋章作り：自分の騎士を手前に立たせ、ゆっくり左右へ向ける
function crestCam() {
  foe.root.visible = flag.visible = myShield.visible = splinters.visible = foeBits.visible = flyer.visible = dust.visible = false;
  me.root.visible = true; me.firstPerson(false); me.lance.userData.setBroken(false); world.focus(2.6, 0);
  me.root.position.set(2.6, me.root.position.y, 0); me.pose(0, 0, clock); aimLance(me.lance, 84, 0); me.rider.rotation.set(0, 0, 0);
  const turn = 0.75 + Math.sin((clock - crestAt) * 0.5) * 0.6; me.root.rotation.y = Math.PI / 2 - turn;
  lens(44, 30); const low = cam.aspect < 1 ? 1.05 : 1.5; cam.position.set(2.6, 1.75, -5.7); cam.lookAt(cam.aspect < 1 ? 2.6 : 1.4, low, 0);
}
let crestAt = 0, tab = 'pattern';
function openCrest() { audio.unlock(); crestAt = clock; me.root.rotation.y = 0; setVenue('meadow'); audio.setRain(0); screen('crest'); showTab(tab); dirty = true; }
function closeCrest() { store.set('crest', badge); tintBits(); me.root.rotation.y = Math.PI / 2; me.root.position.x = PX; foe.root.visible = true; toTitle(); }
function setCrest(v) { badge = crest.clean(v); crest.apply(PLAYER, badge); repaint(PLAYER); showTab(tab); audio.play('armor', 0.4, 1.1); dirty = true; }
function showTab(name) {
  tab = name; for (const b of $('c-tabs').children) b.setAttribute('aria-selected', b.dataset.tab === name);
  const box = $('c-box'), focus = document.activeElement?.dataset?.pick; box.dataset.tab = name;
  box.replaceChildren(...(name === 'color' ? ['a', 'b', 'ink'] : [name]).map((part) => {
    const row = document.createElement('div'); row.setAttribute('role', 'radiogroup'); row.setAttribute('aria-label', t('c_' + name));
    row.append(...crest.optionsOf(part).map((o, i) => {
      const b = document.createElement('button'); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', badge[part] === i); b.setAttribute('aria-label', `${t('c_' + name)} ${i + 1}`); b.dataset.pick = part + i;
      if (name === 'color') { b.className = 'dye'; b.style.background = o; }
      else { const c = document.createElement('canvas'), V = crest.apply({ gold: PLAYER.gold }, { ...badge, [part]: i }); c.width = 88; c.height = 96; crest.badge(c.getContext('2d'), 44, 48, 90, V, part === 'mark'); b.append(c); }
      b.onclick = () => setCrest({ ...badge, [part]: i }); return b;
    })); return row;
  }));
  if (focus) box.querySelector(`[data-pick="${focus}"]`)?.focus({ preventScroll: true });
}

// ---------- 進行 ----------
function screen(name) {
  for (const id of ['title', 'help', 'pick', 'crest', 'pause', 'result']) $(id).hidden = id !== name;
  $('hint').hidden = true; ads.banner(['title', 'help', 'pause', 'result'].includes(name)); $('hud').hidden = !(match || game) || name === 'title' || name === 'help' || name === 'pick' || name === 'crest'; $('dash').hidden = $('stop').hidden = name !== null; document.body.dataset.screen = name || ''; $('call').classList.remove('go');
}
function setVenue(name) { venue = world.venue(name); audio.setRain(state === 'title' ? 0.12 : name === 'rain' ? 0.5 : 0); }
// 相手の紹介と槍選び
function pick(isDaily) {
  audio.unlock(); game = null; ringMode = false; $('k-lances').hidden = false; daily = isDaily; state = 'title'; run = null; hit = null;
  const saved = daily ? store.get('daily') : null, d = daily ? dailyMatch() : null, done = saved?.day === today() && saved.done;
  match = null; setFoe(daily ? d.index : ladder()); setVenue(foe.foe.venue); if (foe.foe.venue !== 'rain') audio.setRain(0);
  $('k-step').textContent = daily ? t('daily') : `${foeIndex + 1} / ${CFG.foes.length}`;
  $('k-name').textContent = t(foe.foe.id); $('k-desc').textContent = done ? `${saved.me} - ${saved.them} ${t(saved.me > saved.them ? 'won' : 'lost')}` : t('f_' + foe.foe.id);
  $('k-done').hidden = !done; $('k-lances').hidden = $('go').hidden = done;
  screen('pick'); dirty = true;
}
// ---- 輪とり
let ringMode = false, game = null, ringShot = null, redo = 0, before = null;
function pickRing() {
  audio.unlock(); ringMode = true; daily = false; match = game = run = hit = null; state = 'title'; setFoe(ladder()); setVenue('meadow');
  $('k-step').textContent = t('r_best', { n: store.get('ring') || 0 }); $('k-name').textContent = t('ring'); $('k-desc').textContent = t('r_desc');
  $('k-done').hidden = $('k-lances').hidden = true; $('go').hidden = false; screen('pick'); dirty = true;
}
function beginRing() {
  if (!game || game.over) { game = new RingGame(); ringShot = null; redo = 0; }
  ringRun();
}
function ringRun() {
  before = { level: game.level, score: game.score, misses: game.misses, shot: ringShot }; setLance(1); setVenue(['meadow', 'sea', 'rain'][game.level % 3]);
  run = game.next(); hit = null; simT = acc = 0; fenced = false; lastBreath = 0; plays++;
  me.root.visible = flag.visible = true; screen(null); $('hint').hidden = plays > 3; hud(); flash(t('r_run', { n: game.level }), t('ring'));
  state = 'run'; $('dash').classList.remove('used'); audio.setMusic(0.35, 0.3); audio.play('horn', 0.5);
}
function ringPass(o) {
  game.add(o); hud();
  if (o.got) { audio.play('clank', 0.6, 1.5 + 0.12 * run.rings.filter((q) => q.got).length); audio.play('cheer', 0.25 + 0.1 * o.points); navigator.vibrate?.(35); ringShot = { run, t: run.t + 0.03, level: game.level - 1 }; }
  else { audio.play('whoosh', 0.7); say('miss'); navigator.vibrate?.(60); }
  if (game.over) { state = 'after'; run.pressed = false; }
}
function ringResult() {
  if (ringShot) { run = ringShot.run; replayT = ringShot.t; setVenue(['meadow', 'sea', 'rain'][ringShot.level % 3]); } else replayT = simT;
  state = 'result'; hit = null; const best = store.get('ring') || 0, n = game.score, fresh = n > best; if (fresh) store.set('ring', n);
  $('r-name').textContent = t('r_pts', { n }); $('r-pts').textContent = fresh ? t('r_new') : t('r_best', { n: best }); $('r-why').textContent = t('w_' + game.why); $('r-guard').textContent = '';
  $('result').dataset.zone = 'ring'; $('r-match').hidden = true; $('again').hidden = false; $('again').textContent = t('rematch');
  audio.play(fresh ? 'cheer' : 'horn', fresh ? 1.1 : 0.25, fresh ? 1 : 0.7); audio.setMusic(0.5); audio.setRain(0); audio.setWind(0.12);
  ready = null; const g = game; setTimeout(() => { if (state === 'result' && game === g) ready = photo(); }, 900);
  hud(); $('toast').hidden = true; screen('result'); offerRedo(); dirty = true; $('again').focus({ preventScroll: true });
}
// 広告を見て、失敗した1本（輪とりは最後の1走）を、同じ条件でやり直す。アプリ版だけ。1試合に5回まで
const REDO = 5;
function offerRedo() {
  const failed = game ? game.over : match && !match.daily && !match.won && run.result?.points === 0;
  $('redo').hidden = !(state === 'result' && failed && redo < REDO && ads.canReward()); $('r-redo').textContent = redo ? t('redoN', { n: redo }) : '';
}
async function doRedo() {
  $('redo').disabled = true; const ok = await ads.reward(); $('redo').disabled = false;
  if (!ok || state !== 'result') return offerRedo();
  redo++;
  if (game) { Object.assign(game, before); delete game.shot; ringShot = before.shot; ringRun(); }
  else { match.mine.pop(); match.theirs.pop(); match.parries.pop(); shots.pop(); begin(); }
}
// ---- 一時停止
let paused = false;
function pause() { if (paused || !(state === 'run' || state === 'after' || state === 'replay')) return; paused = true; finger = null; run.pressed = false; audio.hold(true); $('pause').hidden = false; ads.banner(true); }
function unpause() { paused = false; $('pause').hidden = true; audio.hold(false); }
const resume = () => withAd(() => { unpause(); ads.banner(false); });
// アプリでは、決まった場面で全画面広告をはさむ。Web 版では、そのまま進む
let waiting = false;
async function withAd(f) { if (!ads.native) return f(); if (waiting) return; waiting = true; await ads.interstitial(); waiting = false; f(); }
const home = () => withAd(() => { if (paused) unpause(); document.body.classList.remove('replay'); toTitle(); });

const ladder = () => clamp(want ?? (store.get('foe') || 0), 0, CFG.foes.length - 1);
let want = null;
function toTitle() { match = game = null; hideRings(); state = 'title'; run = null; hit = null; setFoe(ladder()); setVenue(foe.foe.venue); audio.setRain(0); audio.setWind(0.12); audio.setMusic(0.5); screen('title'); dirty = true; }
function begin() {
  audio.unlock(); if (ringMode) return beginRing();
  hideRings(); foe.root.visible = true;
  if (match?.over) return pick(false);
  if (!match) {
    match = daily ? dailyMatch() : new Match(foeIndex); shots = []; redo = 0;
    const s = daily && store.get('daily'); if (s && s.day === today() && !s.done) { match.mine = s.mine; match.theirs = s.theirs; match.parries = s.parries; } // 途中で閉じても続きから
  }
  setLance(lanceIndex); setVenue(match.foe.venue);
  run = match.next(CFG.lances[lanceIndex]); hit = null; simT = 0; acc = 0; fenced = false; lastBreath = 0; plays++;
  me.root.visible = flag.visible = true;
  screen(null); $('hint').hidden = plays > 3; hud(); call();
  state = 'run'; $('dash').classList.remove('used'); audio.setMusic(0.2, 0.3); audio.play('horn', 0.5);
}
// 上の点数表
function hud() {
  $('t-foe').hidden = !!game;
  if (game) { // 輪とり：この走の輪と、外した数
    const pips = (id, a) => $(id).replaceChildren(...a.map(([s, c]) => { const e = document.createElement('i'); e.textContent = s; e.className = c; return e; })), nx = run.next;
    pips('p-me', run.rings.map((o) => (o.got === null ? ['', o === nx ? 'now' : 'yet'] : [o.got ? o.points : '×', '']))); $('t-me').textContent = game.score;
    pips('p-foe', Array.from({ length: CFG.ring.lives }, (_, i) => (i < game.misses ? ['×', ''] : ['', 'yet']))); $('n-foe').textContent = t('r_miss'); return;
  }
  const row = (id, list) => { const n = Math.max(CFG.bouts, match.bout + (match.over || state === 'result' && !match.tied ? 0 : 1)); $(id).replaceChildren(...Array.from({ length: n }, (_, i) => { const e = document.createElement('i'); e.textContent = list[i] ?? ''; e.className = i === match.bout && !match.over ? 'now' : list[i] === undefined ? 'yet' : ''; return e; })); };
  row('p-me', match.mine); row('p-foe', match.theirs);
  $('n-foe').textContent = t(match.foe.id); $('t-me').textContent = match.me; $('t-foe').textContent = match.them;
}
function flash(a, b) { const c = $('call'); $('c-n').textContent = a; $('c-foe').textContent = b; c.classList.remove('go'); void c.offsetWidth; c.classList.add('go'); }
function say(key) { const c = $('call'); $('c-n').textContent = t(key); $('c-foe').textContent = ''; c.classList.remove('go'); void c.offsetWidth; c.classList.add('go'); }
function call() {
  const c = $('call'); $('c-foe').textContent = t(match.foe.id); $('c-n').textContent = match.bout >= CFG.bouts ? t('tie') : t('bout', { n: match.bout + 1 });
  c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
}
function impact() {
  const r = run.result; match.add(run);
  if (match.daily) store.set('daily', { day: match.daily, mine: match.mine, theirs: match.theirs, parries: match.parries, me: match.me, them: match.them, done: match.over });
  else if (match.won) { want = null; store.set('foe', (foeIndex + 1) % CFG.foes.length); }
  state = 'after'; run.pressed = false; audio.setWind(0.25);
  if (r.hit) {
    hit = { x: OX + SZ, y: r.tipY, z: -REACH / 2 + SX, deg: run.degAt(run.meet) };
    audio.play('crack', r.zone === 'arm' ? 0.85 : 1.15); audio.play('clank', r.zone === 'perfect' ? 0.55 : 0.3); audio.play('cheer', Math.min(1.1, r.points * 0.3) * (r.zone === 'perfect' ? 1.3 : 1));
    navigator.vibrate?.(r.points === 3 ? [70, 30, 40] : 45);
    $('flash').classList.remove('go'); void $('flash').offsetWidth; $('flash').classList.add('go');
  } else audio.play('whoosh', 0.9);
  if (r.touch && !r.hit) audio.play('thunk', 1);
  if (run.parried) { audio.play('clank', 0.8, 1.25); say('parry'); } else { setTimeout(() => audio.play('crack', 0.8, 0.8), 45); audio.play('clank', 0.5, 0.75); if (!r.hit) navigator.vibrate?.(60); }
  shots.push({ run, hit });
}
function startReplay() {
  state = 'replay'; replayT = run.meet - CFG.replay.before;
  document.body.classList.add('replay');
}
function endReplay() {
  if (state !== 'replay') return;
  state = 'result'; replayT = run.meet + (hit ? CFG.replay.after : CFG.replay.missAfter);
  document.body.classList.remove('replay');
  const r = run.result;
  $('r-name').textContent = t(r.zone); $('r-pts').textContent = t('pts', { n: r.points }); $('r-why').textContent = t('w_' + r.why);
  $('result').dataset.zone = r.hit ? r.zone : 'miss';
  const hf = run.foe.shieldHalf, dd = Math.abs(r.d) <= hf ? r.d / hf * 0.27 : r.d + Math.sign(r.d) * (0.27 - hf); // 絵の盾の大きさに合わせる
  $('r-guard').textContent = t(run.parried ? 'parry' : 'noparry'); $('r-guard').dataset.ok = run.parried;
  $('dot').setAttribute('cy', 60 - clamp(dd, -0.75, 0.62) * 80);
  const m = match, last = !m.daily && foeIndex === CFG.foes.length - 1;
  ready = null; if (m.over) setTimeout(() => { if (state === 'result' && match === m) ready = photo(); }, 900); // 共有用の写真を先に用意
  $('r-match').hidden = !m.over && !m.tied; $('r-match').dataset.end = m.won ? 'win' : m.over ? 'lose' : 'tie';
  $('r-match').textContent = m.tied ? t('tie') : m.won ? t(last ? 'champ' : 'win') : m.over ? t('lose') : '';
  $('again').hidden = !!m.daily && m.over;
  $('again').textContent = t(!m.over ? 'next' : !m.won ? 'rematch' : last ? 'restart' : 'nextFoe');
  if (m.over) audio.play(m.won ? 'cheer' : 'horn', m.won ? 1.1 : 0.25, m.won ? 1 : 0.7);
  hud();
  audio.setMusic(r.hit ? 0.5 : 0.3); $('toast').hidden = true; screen('result'); offerRedo(); dirty = true;
  $('again').focus({ preventScroll: true });
}

// 指1本で、押している間は槍、左右にすべらせると盾
let finger = null;
function slide(e) {
  if (!finger || e.pointerId !== finger.id || state !== 'run') return;
  const dx = e.clientX - finger.x, need = CFG.guard.slide; if (Math.abs(dx) < need) return;
  finger.x = e.clientX; moveGuard(Math.sign(dx));
  if (finger.again && performance.now() - finger.at < 170) run.pressed = false; // すばやく払った時は、盾だけを動かす
}
function moveGuard(s) { const g = clamp(run.guard + s, -1, 1); if (g !== run.guard) { run.setGuard(g); audio.play('armor', 0.5, 0.8); } }
function dash() { if (state === 'run' && run.dash()) { audio.play('whoosh', 0.8, 0.8); audio.play('horn', 0.25, 1.5); $('dash').classList.add('used'); navigator.vibrate?.(30); } }
const press = (v) => {
  if (state === 'run') { run.pressed = v; if (v) $('hint').hidden = true; } else if (v && state === 'replay' && replayT > run.meet - CFG.replay.before + 0.03) endReplay();
};
addEventListener('pointerdown', (e) => { audio.unlock(); if (e.target.closest('.screen')) return; if (e.target.closest('#stop')) { e.preventDefault(); return pause(); } if (e.target.closest('#dash')) { e.preventDefault(); return dash(); } if (e.button === 0 && !finger) { finger = { id: e.pointerId, x: e.clientX, at: performance.now(), again: !!run?.everPressed }; press(true); } });
addEventListener('pointermove', slide);
for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, (e) => { if (finger && e.pointerId !== undefined && e.pointerId !== finger.id) return; finger = null; press(false); });
document.addEventListener('visibilitychange', () => { press(false); if (document.hidden) pause(); });
addEventListener('keydown', (e) => { if (state === 'run' && !e.repeat) { if (e.code === 'ArrowLeft' || e.code === 'KeyA') moveGuard(-1); if (e.code === 'ArrowRight' || e.code === 'KeyD') moveGuard(1); if (e.code.startsWith('Shift')) dash(); if (e.code === 'Escape') pause(); } });
addEventListener('keydown', (e) => { if (e.code !== 'Space' || !(state === 'run' || state === 'after' || state === 'replay')) return; e.preventDefault(); if (!e.repeat) press(true); });
addEventListener('keyup', (e) => { if (e.code === 'Space') { if (state === 'run') e.preventDefault(); press(false); } });
addEventListener('contextmenu', (e) => e.preventDefault());

// ---------- 毎フレーム ----------
let last = 0, slow = 0, frames = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000;
  if (touch && state === 'title' && raw < 0.03) return; // 待っている間は半分のコマ数
  last = now; if (paused) return;
  const dt = Math.min(raw, 0.05); clock += dt;
  if (state === 'title') { if (!$('help').hidden && !dirty) return; world.update(clock, 0); $('crest').hidden ? titleCam() : crestCam(); }
  else if (state === 'run' || state === 'after') {
    tune(raw);
    if (state === 'run') {
      acc += dt;
      while (acc >= STEP && !run.result) {
        acc -= STEP; run.step(); if (run.passed) { ringPass(run.passed); if (state !== 'run') break; }
        for (let i = 0; i < run.hooves; i++) audio.play('hoof', 0.55 + Math.random() * 0.12, 0.92 + Math.random() * 0.16);
      }
      simT = run.t; sounds();
      if (run.result) { if (run.ring) state = 'after'; else impact(); }
    } else {
      const a = run.strides(simT); simT += dt;
      if (Math.floor(run.strides(simT) * 2) > Math.floor(a * 2)) audio.play('hoof', 0.35);
    }
    place(simT); riderCam(simT); world.update(clock, hit ? 1 : 0);
    if (run.ring) { if (state === 'after' && simT > run.t + (game.over ? 1 : 0.5)) { if (game.over) ringResult(); else ringRun(); } }
    else if (state === 'after' && simT > run.meet + (hit ? 0.62 : 0.5)) startReplay();
  } else if (state === 'replay') {
    const from = run.meet - CFG.replay.before, to = run.meet + (hit ? CFG.replay.after : CFG.replay.missAfter), was = replayT;
    replayT += dt * CFG.replay.rate;
    if (hit && was < run.meet && replayT >= run.meet) audio.play('crack', 0.6, 0.7);
    place(Math.min(replayT, to)); sideCam((replayT - from) / (to - from)); world.update(clock, hit ? 1 : 0);
    if (replayT >= to + (hit ? 0.05 : 0.16)) endReplay();
  } else if (state === 'result') {
    if (!dirty) return; // 止まった1枚なので描き直さない
    place(replayT); sideCam(1);
  }
  dirty = false;
  renderer.render(scene, cam);
}
function sounds() {
  const left = run.ring ? 9 : run.meet - simT; $('dash').disabled = !run.canDash;
  if (left < 1.1) audio.setMusic(0, 0.12); // すれ違う直前は、ひづめだけを残す
  audio.setWind(left < 0.9 ? 0 : 0.18 + 0.3 * run.speed(simT) / CFG.run.speed);
  if (left > 1 && simT - lastBreath > 1.15) { lastBreath = simT; audio.play('breath', 0.35 + run.tired * 0.4, 0.95 + run.tired * 0.25); }
  if (left > 1 && run.hooves && Math.random() < 0.35) audio.play('armor', 0.16, 0.9 + Math.random() * 0.3, 0.3);
  if (run.fence && !fenced) { fenced = true; audio.play('thunk', 0.7); }
}
// 重い端末では解像度を下げる
function tune(raw) {
  if (raw > 0.2) return;
  slow += raw; if (++frames < 45) return;
  if (slow / frames > 0.026 && ratio <= Q.minPixelRatio && !light) { light = true; world.lighten(); }
  if (slow / frames > 0.0215 && ratio > Q.minPixelRatio) { ratio = Math.max(Q.minPixelRatio, ratio * 0.8); resize(); }
  slow = frames = 0;
}

// ---------- 画面の部品 ----------
$('start').onclick = () => pick(false); $('today').onclick = () => pick(true); $('ring').onclick = pickRing; $('go').onclick = () => { audio.unlock(); withAd(begin); }; $('k-back').onclick = toTitle; $('redo').onclick = doRedo;
$('again').onclick = () => { audio.unlock(); if (game) withAd(begin); else begin(); }; // 試合の「次へ」は、相手の紹介を出してから
$('stop').onclick = pause; $('p-go').onclick = resume; $('p-home').onclick = home;
for (const [i, l] of CFG.lances.entries()) {
  const b = document.createElement('button'), n = document.createElement('b'), d = document.createElement('span'); n.dataset.t = l.id; d.dataset.t = 'd_' + l.id; b.append(n, d); b.setAttribute('role', 'radio');
  b.onclick = () => { lanceIndex = i; [...$('k-lances').children].forEach((c, k) => c.setAttribute('aria-checked', k === i)); }; b.setAttribute('aria-checked', i === lanceIndex); $('k-lances').append(b);
} $('home').onclick = home;
$('how').onclick = () => { audio.unlock(); screen('help'); }; $('back').onclick = () => withAd(() => screen('title'));
$('crest-open').onclick = openCrest; $('c-done').onclick = closeCrest; $('c-any').onclick = () => { let v; do v = crest.shuffle(); while (v.mark === badge.mark || v.a === badge.a); setCrest(v); };
for (const b of $('c-tabs').children) b.onclick = () => showTab(b.dataset.tab);
$('sound').checked = audio.soundOn(); $('sound').onchange = (e) => { audio.unlock(); audio.setSound(e.target.checked); };
for (const [v, n] of LANGS) $('lang').add(new Option(n, v));
setLang(detectLang()); $('lang').value = getLang();
$('lang').onchange = (e) => setLang(e.target.value, true);
$('share').onclick = async () => {
  const r = run.result, m = match, text = (game ? t('shareText', { r: t('ring'), p: t('r_pts', { n: game.score }) }) : m.over ? t('shareText', { r: t(m.foe.id), p: `${m.me} - ${m.them} ${t(m.won ? 'won' : 'lost')}` }) : t('shareText', { r: t(r.zone), p: t('pts', { n: r.points }) })) + (redo ? ` (${t('redoN', { n: redo })})` : '') + ' #techgym';
  const full = `${text} ${SHARE_URL}`, box = $('toast'), blob = await (ready || (state === 'result' ? photo() : null)), file = blob && new File([blob], 'joust.jpg', { type: 'image/jpeg' });
  if (ads.native) try { // アプリでは、端末の共有メニューを開く
    const Share = ads.plugin('Share'), Files = ads.plugin('Filesystem'), o = { title: t('title'), text: full };
    if (blob && Files) { const data = await new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.readAsDataURL(blob); }); o.files = [(await Files.writeFile({ path: 'joust.jpg', data, directory: 'CACHE' })).uri]; }
    await Share.share(o); return;
  } catch (e) { if (/cancel/i.test(e?.message || '')) return; }
  if (navigator.share) try {
    if (file && navigator.canShare?.({ files: [file] })) await navigator.share({ text: full, files: [file] }); else await navigator.share({ title: t('title'), text, url: SHARE_URL });
    return;
  } catch (e) { if (e.name === 'AbortError') return; }
  let ok = true;
  try { await navigator.clipboard.writeText(full); } catch { ok = false; }
  box.textContent = ok ? t('copied') : full; box.hidden = false;
  if (file) { const a = document.createElement('a'), im = new Image(); a.href = im.src = URL.createObjectURL(file); a.download = file.name; im.alt = ''; a.append(im); box.append(a); } // 押すと写真を保存できる
};
// 槍が砕けた瞬間を横から撮った1枚。3本のうち、いちばん点の高い本を使う
let ready = null;
async function photo() {
  const best = game ? ringShot : shots.reduce((a, b) => (b.run.result.points >= a.run.result.points ? b : a), shots[0]); if (!best) return null;
  const keep = [run, hit, state], S = 1080, c = document.createElement('canvas'), q = c.getContext('2d'); c.width = c.height = S;
  try {
    [run, hit] = [best.run, best.hit]; renderer.setPixelRatio(1); renderer.setSize(S, S, false); cam.aspect = 1;
    place(game ? best.t : run.meet + 0.11); sideCam(1); renderer.render(scene, cam); q.drawImage(renderer.domElement, 0, 0, S, S);
  } finally { [run, hit, state] = keep; resize(); place(replayT); sideCam(1); renderer.render(scene, cam); }
  const f = getComputedStyle(document.body).fontFamily, line = (s, x, y, size, align, color = '#fff9ea', W = S - 400) => { q.font = `800 ${size}px ${f}`; q.textAlign = align; q.lineWidth = size / 7; q.strokeStyle = '#0c1f23'; q.lineJoin = 'round'; q.strokeText(s, x, y, W); q.fillStyle = color; q.fillText(s, x, y, W); };
  q.fillStyle = '#0c1f23d9'; q.fillRect(0, S - 196, S, 196); q.fillStyle = '#e6b23c'; q.fillRect(0, S - 200, S, 4);
  crest.badge(q, 104, S - 104, 168, PLAYER); crest.badge(q, S - 104, S - 104, 168, game ? PLAYER : foe.livery); // 自分と相手の紋章
  line(t('title'), S / 2, 84, 58, 'center', '#fff9ea', S - 90); line(game ? `${t('ring')}  ${t('r_pts', { n: game.score })}` : `${t('you')}  ${match.me} - ${match.them}  ${t(match.foe.id)}`, S / 2, S - 112, 50, 'center', '#e6b23c'); line('techgymjp.github.io/joust  #techgym', S / 2, S - 42, 34, 'center');
  return new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.88));
}

(async () => {
  const bar = (v) => { $('bar').style.width = `${v * 100}%`; };
  try {
    let a = 0, b = 0; const both = () => bar(a * 0.45 + b * 0.4);
    await Promise.all([loadHorse('assets/horse.bin', 'assets/knight.bin'), loadWorld((v) => { a = v; both(); }), audio.loadAudio((v) => { b = v; both(); })]);
    setup(); bar(0.9);
    // 当たった瞬間に引っかからないよう、全部の絵を先に一度描いておく
    run = new Run(CFG.foes[0], 7); run.aim = { side: 0, tell: 2, fake: null }; run.history = [2]; venue = world.venue('meadow');
    hit = { x: OX + SZ, y: 1.86, z: 0, deg: 2 };
    for (let i = CFG.foes.length - 1; i >= 0; i--) { setFoe(i); place(run.meet + 0.1); sideCam(1); renderer.render(scene, cam); riderCam(run.meet + 0.1); renderer.render(scene, cam); }
    run = new RingGame(1).next(); run.t = 2; run.history = [60]; place(2); riderCam(2); renderer.render(scene, cam); hideRings();
    const w = +new URLSearchParams(location.search).get('foe'); if (w >= 1 && w <= CFG.foes.length) want = w - 1; // @web-only
    bar(1); $('load').hidden = true; toTitle(); requestAnimationFrame(frame); setupApp();
  } catch (e) { console.error(e); $('load').textContent = t('error'); }
})();

// アプリ版：戻るボタン、広告、版の表示
function setupApp() {
  ads.init(() => { $('adset').hidden = !ads.needsPrivacy(); offerRedo(); });
  $('adset').onclick = ads.privacyOptions; $('app').hidden = !ads.native; $('play').hidden = ads.native; $('ver').textContent = globalThis.APP_VERSION || '';
  ads.plugin('App')?.addListener('backButton', () => {
    if (waiting) return;
    if (paused) return resume();
    if (state === 'run' || state === 'after' || state === 'replay') return pause();
    if (!$('help').hidden) return $('back').click();
    if (!$('crest').hidden) return closeCrest();
    if (!$('pick').hidden) return toTitle();
    ads.plugin('App').exitApp();
  });
}

// @web-only-start 確認用（?test）：好きな瞬間を1枚だけ描く
if (new URLSearchParams(location.search).has('test')) window.__joust = {
  get state() { return state; }, get run() { return run; }, CFG, press, info: () => renderer.info.render,
  get match() { return match; }, get game() { return game; },
  shoot(r) { ratio = r; resize(); place(simT); riderCam(simT); renderer.render(scene, cam); }, // 止めたまま、細かく描き直す
  sharp(r) { ratio = r; resize(); }, // 解像度を決めて描き直す
  still(kind, dt = 0, tip = 1.86, broke = true, who = 0, side = 0, guard = 0, dashAt = 0, lance = 1) {
    setFoe(who); setLance(lance); venue = null; setVenue(foe.foe.venue);
    state = 'still'; screen(null); clock = 3; me.root.visible = flag.visible = true;
    const deg = Math.asin((tip - CFG.lance.gripY) / CFG.lance.length) * 180 / Math.PI;
    run = new Run(CFG.foes[who], 7, CFG.lances[lance]); run.aim = { side, tell: 2, fake: null }; run.setGuard(guard); if (dashAt) { run.t = dashAt; run.dash(); } run.history = [kind === 'far' ? 48 : deg]; hit = broke ? { x: OX + SZ, y: tip, z: -REACH / 2 + SX, deg } : null;
    if (kind === 'title') { me.root.visible = flag.visible = false; titleCam(); } else { const T = run.meet; place(T + dt); (kind === 'side' ? sideCam : riderCam)(kind === 'side' ? 1 : T + dt); world.update(3, 1); }
    renderer.render(scene, cam);
  },
};
// @web-only-end
