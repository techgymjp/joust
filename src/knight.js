// 馬・騎士・槍。馬の体は assets/horse.bin（自社の馬モデルを軽く焼いたもの）、
// よろい・馬着・鞍・毛は assets/knight.bin（tools/build_knight.py で作る）。
// 座標は x 前 / y 上 / z 右。模様は架空のもので、十字や実在の紋章は使わない。
import * as THREE from 'three';
import { Batch, mat4, canvasTexture } from './geo.js';
import { CFG } from './config.js';
import { field, mark } from './crest.js';

const BONES = [['root', null, [0, 0, 0]], ['body', 'root', [0, 1.25, 0]], ['neck1', 'body', [0.6, 1.45, 0]],
  ['neck2', 'neck1', [0.78, 1.72, 0]], ['head', 'neck2', [0.95, 1.95, 0]], ['tail', 'body', [-0.84, 1.5, 0]]];
const LEGS = [['LH', false, -1, 0], ['RH', false, 1, 0.11], ['LF', true, -1, 0.42], ['RF', true, 1, 0.53]];
for (const [n, front, s] of LEGS) {
  const z = s * (front ? 0.155 : 0.165);
  if (front) BONES.push([n + 0, 'body', [0.6, 1.2, z]], [n + 1, n + 0, [0.56, 0.62, z]], [n + 2, n + 1, [0.557, 0.2, z]]);
  else BONES.push([n + 0, 'body', [-0.56, 1.32, z]], [n + 1, n + 0, [-0.62, 0.6, z]], [n + 2, n + 1, [-0.586, 0.2, z]]);
}

let horseData, partData;
export async function loadHorse(url, url2) {
  const get = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u} ${r.status}`); return r.arrayBuffer(); };
  const [b, k] = await Promise.all([get(url), get(url2)]), [n, m] = new Uint32Array(b, 0, 2);
  let o = 8;
  const take = (T, len) => { const a = new T(b, o, len); o += a.byteLength; return a; };
  const pos = take(Int16Array, n * 3), idx = take(Uint16Array, m), nor = take(Int8Array, n * 3),
    shade = take(Uint8Array, n), si = take(Uint8Array, n * 4), sw = take(Uint8Array, n * 4);
  const J = new Uint32Array(k, 0, 1)[0], info = JSON.parse(new TextDecoder().decode(new Uint8Array(k, 4, J))), at = 4 + J;
  horseData = { n, pos: Float32Array.from(pos, (v) => v / 10000), idx, nor, shade, si, sw, ao: new Uint8Array(k, at + info.horseAO.c, n) };
  partData = {};
  for (const [name, I] of Object.entries(info)) {
    if (!I.p) continue;
    const g = new THREE.BufferGeometry(), c = new Uint8Array(k, at + I.c, I.n * 3);
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(new Int16Array(k, at + I.p, I.n * 3), (v) => v / 10000), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(k, at + I.nr, I.n * 3), 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(c, (v) => (v / 255) ** 2), 3)); // 絵は平方根で詰めてある
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(k, at + I.i, I.m), 1));
    if (I.uv !== undefined) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(k, at + I.uv, I.n * 2), 2));
    if (I.si !== undefined) { g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(k, at + I.si, I.n * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(k, at + I.sw, I.n * 4), 4, true)); }
    partData[name] = g;
  }
}

const NOISE = `
float h3(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
// 鋼：板金のうねり・くもり・細かい傷。革と真鍮は頂点の色で見分ける
let steel;
function steelMat() {
  if (steel) return steel;
  steel = new THREE.MeshStandardMaterial({ color: '#f4efe6', metalness: 1, roughness: 0.27, envMapIntensity: 1.5, vertexColors: true });
  steel.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;' + NOISE)
      .replace('#include <roughnessmap_fragment>', `float nA = n3(vO * 26.), nB = n3(vO * vec3(240., 60., 240.));
        float leather = 1. - smoothstep(.12, .3, vColor.r / max(.02, max(vColor.r, vColor.g + .4 * vColor.r))) ; leather = step(vColor.b * 2.6, vColor.r) * step(vColor.g * 1.55, vColor.r);
        float roughnessFactor = mix(clamp(roughness + (nA - .5) * .22 + (nB - .5) * .12, .12, .8), .62, leather);`)
      .replace('#include <metalnessmap_fragment>', 'diffuseColor.rgb = pow(diffuseColor.rgb, vec3(mix(.62, .8, leather)));\n#include <metalnessmap_fragment>').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * (1. - leather);')
      .replace('#include <normal_fragment_maps>', `normal = normalize(normal + (vec3(n3(vO * 34. + 5.), n3(vO * 34. + 9.), n3(vO * 34. + 17.)) - .5) * .11);`);
  };
  return steel;
}
const cloth = () => new THREE.MeshLambertMaterial({ vertexColors: true });

function heater(w, h) { // 盾の形
  const s = new THREE.Shape();
  s.moveTo(-w, h * 0.92); s.quadraticCurveTo(0, h * 1.06, w, h * 0.92);
  s.lineTo(w, h * 0.1); s.quadraticCurveTo(w * 0.92, -h * 0.55, 0, -h); s.quadraticCurveTo(-w * 0.92, -h * 0.55, -w, h * 0.1); s.closePath();
  return s;
}

// 使い込んだ感じ：むら・すり傷・はげ
function wear(c, S, H, n, dark, light) {
  let q = 9; const r = () => ((q = (q * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) { const x = r() * S, y = r() * H, l = 3 + r() * r() * 46, a = (r() - 0.5) * 1.2 + (r() < 0.3 ? 1.5 : 0); c.strokeStyle = r() < 0.55 ? dark : light; c.globalAlpha = 0.1 + r() * 0.4; c.lineWidth = 0.4 + r() * 1.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
  for (let i = 0; i < n / 5; i++) { const x = r() * S, y = r() * H, R = 6 + r() * 50, g = c.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, dark); g.addColorStop(1, 'rgba(60,40,20,0)'); c.fillStyle = g; c.globalAlpha = 0.05 + r() * 0.1; c.fillRect(x - R, y - R, R * 2, R * 2); }
  c.globalAlpha = 1;
}
// 同じ騎士の盾・槍・布は、同じ絵を分け合う。紋章を変えたら repaint で描き直す
function painted(livery, name, w, h, draw, rep) {
  const all = livery.paints ||= {};
  return (all[name] ||= { tex: canvasTexture(w, h, draw, rep), draw, w, h }).tex;
}
export function repaint(livery) {
  for (const { tex, draw, w, h } of Object.values(livery.paints || {})) { const c = tex.image.getContext('2d'); c.globalAlpha = 1; draw(c, w, h); tex.needsUpdate = true; }
  livery.plumeMat?.color.set(livery.plume || livery.a).multiplyScalar(2.2);
}
export function makeShield(livery, size) {
  const H = size + 0.03, W = H * 0.84, curve = (x) => -x * x * 1.15;
  const map = painted(livery, 'shield', 512, 512, (c, S) => {
    field(c, S, livery);
    const dia = (r, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(256, 256 - r); c.lineTo(256 + r * 0.85, 256); c.lineTo(256, 256 + r); c.lineTo(256 - r * 0.85, 256); c.fill(); };
    if (livery.mark) mark(c, 256, 256, 150, livery);
    else { dia(150, livery.gold); dia(118, livery.dark); dia(68, livery.gold); } // 相手は、中心のひし形＝狙い目
    wear(c, S, S, 260, 'rgba(50,32,18,1)', 'rgba(235,215,175,1)');
  });
  const sh = heater(W, H), bend = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + curve(p.getX(i))); g.computeVertexNormals(); return g; };
  // 反りを付けるため、格子に切った面を盾の形で切り抜く
  const pts = sh.getPoints(16), half = (y) => { let w = 0; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; if ((a.y - y) * (b.y - y) <= 0 && a.y !== b.y) w = Math.max(w, Math.abs(a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y))); } return w; };
  const g = new THREE.PlaneGeometry(1, 1, 14, 28), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const v = p.getY(i) + 0.5, top = H * (0.92 + 0.07 * (1 - (p.getX(i) * 2) ** 2)), y = -H + (top + H) * v, x = p.getX(i) * 2 * Math.max(0.001, half(Math.min(y, H * 0.919))); p.setXYZ(i, x, y, 0); uv.setXY(i, x / W / 2 + 0.5, y / H / 2 + 0.5); }
  const face = new THREE.Mesh(bend(g), new THREE.MeshStandardMaterial({ map, roughness: 0.55, side: THREE.DoubleSide }));
  const line = new THREE.CatmullRomCurve3(pts.slice(0, -1).map((q) => new THREE.Vector3(q.x, q.y, curve(q.x))), true, 'catmullrom', 0.05);
  const rim = new THREE.Mesh(new THREE.TubeGeometry(line, 90, 0.0125, 7, true), new THREE.MeshStandardMaterial({ color: livery.gold, metalness: 0.85, roughness: 0.4 }));
  const grp = new THREE.Group(); grp.add(rim, face); return grp;
}

export function makeLance(livery, width = 1) {
  const L = CFG.lance.length, back = 0.55;
  const tex = painted(livery, 'lance', 256, 1024, (c, w, h) => {
    c.fillStyle = livery.b; c.fillRect(0, 0, w, h); c.fillStyle = livery.a;
    for (let i = -1; i < 9; i++) { c.beginPath(); c.moveTo(0, i * 128 + 128); c.lineTo(w, i * 128); c.lineTo(w, i * 128 + 64); c.lineTo(0, i * 128 + 192); c.fill(); }
    for (let i = 0; i < 700; i++) { c.globalAlpha = 0.05 + ((i * 37) % 10) * 0.012; c.fillStyle = i % 3 ? '#3a2412' : '#fff3d8'; c.fillRect((i * 73) % w, (i * 191) % h, 1 + (i % 2), 30 + ((i * 53) % 150)); } // 木目
    c.globalAlpha = 1; wear(c, w, h, 260, 'rgba(70,42,20,1)', 'rgba(226,189,127,1)');
  }, [1, 1.6]);
  const wood = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62 });
  const cut = L * 0.56, r = (y) => (y < 0.9 ? 0.038 + 0.014 * Math.sin(Math.min(1, y / 0.9) * Math.PI * 0.6) : 0.0513 - 0.025 * ((y - 0.9) / (L - 0.9)));
  const piece = (y0, y1) => { const g = new THREE.CylinderGeometry(1, 1, y1 - y0, 18, 14); g.translate(0, (y0 + y1) / 2, 0); const q = g.attributes.position; for (let i = 0; i < q.count; i++) { const k = r(q.getY(i)); q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k); } const m = new THREE.Mesh(g, wood); m.castShadow = true; m.scale.set(width, 1, width); return m; };
  const root = new THREE.Group(), stub = piece(0.1, cut), tip = new THREE.Group();
  const bell = new THREE.SplineCurve([[0.036, -0.07], [0.047, -0.045], [0.066, 0], [0.092, 0.04], [0.116, 0.064], [0.123, 0.07], [0.12, 0.075]].map((q) => new THREE.Vector2(...q))).getPoints(26);
  const steelB = new Batch().limb([0, -back, 0], [0, -0.12, 0], 0.046, 0.036, '#3a1f10', 14).limb([0, -0.12, 0], [0, 0.12, 0], 0.031, 0.031, '#33190c', 14).limb([0, -0.14, 0], [0, -0.115, 0], 0.045, 0.045, '#c8963c', 14);
  steelB.add(new THREE.LatheGeometry(bell, 56), '#fff', mat4([0, 0.165, 0]));
  steelB.add(new THREE.LatheGeometry(bell, 56), '#dfe6ea', mat4([0, 0.165, 0], [0, 0, 0], [-1, 1, 1]));
  root.add(steelB.mesh(steelMat()));
  const front = piece(cut, L - 0.06);
  // 先は尖らせず、試合用の三つ爪
  const crown = new Batch().add(new THREE.CylinderGeometry(0.045, 0.032, 0.07, 12), livery.gold, mat4([0, L - 0.045, 0]));
  for (let i = 0; i < 3; i++) crown.ball(0.022, livery.gold, [Math.cos(i * 2.09) * 0.03, L - 0.01, Math.sin(i * 2.09) * 0.03], [1, 1.2, 1], [0, 0, 0], 8);
  tip.add(front, crown.mesh(cloth()));
  // 折れ口
  const jag = new Batch();
  for (let i = 0; i < 9; i++) { const a = i * 0.7, h = 0.12 + ((i * 37) % 10) * 0.02; jag.add(new THREE.ConeGeometry(0.013, h, 4), '#efcf95', mat4([Math.cos(a) * 0.022, cut + h / 2 - 0.02, Math.sin(a) * 0.022], [Math.sin(a) * 0.18, 0, -Math.cos(a) * 0.18])); }
  const jagged = new THREE.Mesh(jag.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })); jagged.visible = false;
  root.add(stub, tip, jagged);
  root.userData = { tip, cut, setBroken(b) { tip.visible = !b; jagged.visible = b; } };
  return root;
}

const UP = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3(), _v = new THREE.Vector3();
// 槍を、上下の角度と左向きの角度で向ける（馬の座標で）
export function aimLance(lance, deg, yaw) {
  const a = deg * Math.PI / 180;
  _d.set(Math.cos(a) * Math.cos(yaw), Math.sin(a), -Math.cos(a) * Math.sin(yaw));
  lance.quaternion.setFromUnitVectors(UP, _d);
}

// 向きをそのまま指定する
export const aimDir = (lance, x, y, z) => lance.quaternion.setFromUnitVectors(UP, _d.set(x, y, z).normalize());

export class Knight {
  constructor(livery, foe = CFG.foes[0]) {
    this.foe = foe;
    this.root = new THREE.Group();
    this.livery = livery;
    this.bones = {}; const rest = {};
    for (const [n, par, p] of BONES) {
      const b = new THREE.Bone(); rest[n] = new THREE.Vector3(...p);
      b.position.copy(rest[n]); if (par) { b.position.sub(rest[par]); this.bones[par].add(b); }
      this.bones[n] = b;
    }
    const H = horseData, g = new THREE.BufferGeometry(), coat = new THREE.Color(livery.coat), dark = new THREE.Color(livery.points), hoof = new THREE.Color('#2b221b');
    // 馬着の下になる首と肩は少しだけ細くして、首を曲げても布から出ないようにする
    const slim = Float32Array.from(H.pos), sm = THREE.MathUtils.smoothstep;
    for (let i = 0; i < H.n * 3; i += 3) { const x = slim[i], y = slim[i + 1], w = 0.028 * sm(x, 0.28, 0.4) * (1 - sm(x, 0.93, 1.02)) * sm(y, 1.2, 1.36) / 127; for (let k = 0; k < 3; k++) slim[i + k] -= H.nor[i + k] * w; }
    g.setAttribute('position', new THREE.BufferAttribute(slim, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(H.nor, 3, true));
    const col = new Float32Array(H.n * 3), c = new THREE.Color(), st = THREE.MathUtils.smoothstep;
    for (let i = 0; i < H.n; i++) { // 毛色：脚先と鼻先は濃く、腹は少し明るく、背に銭形のむら
      const x = H.pos[i * 3], y = H.pos[i * 3 + 1], z = H.pos[i * 3 + 2], leg = x < 0.75 ? 1 - st(y, 0.5, 0.95) : 0, muz = 1 - st(Math.hypot(x - 1.23, y - 1.54), 0.07, 0.2);
      c.copy(coat).multiplyScalar(0.86 + 0.2 * Math.sin(x * 21 + Math.sin(y * 17) * 2) * Math.sin(y * 23 + z * 15) + 0.18 * (1 - st(y, 0.95, 1.2)) * (y > 0.9 ? 1 : 0)).lerp(dark, Math.max(leg * 0.92, muz * 0.8));
      if (y < 0.1) c.lerp(hoof, 0.8);
      const ao = (H.ao[i] / 255) ** 0.8; col[i * 3] = c.r * ao; col[i * 3 + 1] = c.g * ao; col[i * 3 + 2] = c.b * ao;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(H.si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(H.sw, 4, true));
    // 馬着の下に隠れる面は描かない（突き抜けも起きない）
    const under = (k) => { const x = H.pos[k * 3], y = H.pos[k * 3 + 1], nx = H.nor[k * 3] / 127; return (x > 0.33 && x < 0.8 && y > 1.12 + Math.max(0, x - 0.5) * 1.3 && nx < 0.42) || (x < -0.3 && x > -0.93 && y > 0.98 && nx > -0.85); };
    const keep = []; for (let i = 0; i < H.idx.length; i += 3) { const [a, b, d] = [H.idx[i], H.idx[i + 1], H.idx[i + 2]]; if (!(under(a) && under(b) && under(d))) keep.push(a, b, d); }
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(keep), 1));
    const skin = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, envMapIntensity: 0.55 }));
    skin.frustumCulled = false; skin.castShadow = skin.receiveShadow = true; skin.add(this.bones.root); skin.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(BONES.map((b) => this.bones[b[0]]));
    skin.bind(skeleton); this.root.add(skin);
    const on = (bone, mesh) => { mesh.position.sub(rest[bone]); this.bones[bone].add(mesh); return mesh; };
    const part = (name, mat, shadow) => { const m = new THREE.Mesh(partData[name], mat); m.castShadow = !!shadow; m.receiveShadow = true; return m; };
    const hair = new THREE.MeshStandardMaterial({ color: livery.mane, vertexColors: true, roughness: 0.5, side: THREE.DoubleSide });
    for (const [n, b] of [['mane1', 'neck1'], ['mane2', 'neck2'], ['tail', 'tail']]) on(b, part(n, hair, n === 'tail'));
    on('head', part('head', steelMat()));
    const leather = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.62, 0.5, 0.42), vertexColors: true, roughness: 0.55, envMapIntensity: 0.7 });
    leather.onBeforeCompile = (s) => { // 革のしぼ・こすれ・縫い目
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;' + NOISE)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float grain = n3(vO * 420.), worn = n3(vO * 17.) * .6 + n3(vO * 48.) * .4, q = abs(fract(vO.z * 11. + .5) - .5) / 11.;
          float seat = step(abs(vO.x), .235), seam = seat * (1. - smoothstep(.0012, .006, q));
          diffuseColor.rgb *= (.62 + .8 * smoothstep(.35, .8, worn)) * (.85 + .3 * grain) * (1. - .55 * seam) * mix(vec3(1.), vec3(1.7, 1.5, 1.2), seat * step(q, .0016) * step(.45, fract(vO.x * 95.)));`)
        .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (vec3(grain, fract(grain * 3.7), fract(grain * 7.3)) - .5) * .16);');
    };
    on('body', part('saddle', leather)); this.cantle = on('body', part('cantle', leather));

    // 馬着：布として垂らした形。走りに合わせて、すそほど大きくなびく
    const ct = painted(livery, 'cap', 512, 512, (q, S) => {
      field(q, S, livery, true);
      const dia = (x, y, col, k) => { q.fillStyle = col; q.beginPath(); q.moveTo(x, y - 62 * k); q.lineTo(x + 42 * k, y); q.lineTo(x, y + 62 * k); q.lineTo(x - 42 * k, y); q.fill(); };
      if (livery.mark) for (const [x, y] of [[128, 128], [384, 128], [128, 384], [384, 384]]) mark(q, x, y, 54, livery);
      else for (const [x, y, c1, c2] of [[128, 128, livery.gold, livery.a], [384, 128, livery.a, livery.b], [128, 384, livery.gold, livery.a], [384, 384, livery.a, livery.b]]) { dia(x, y, c1, 1); dia(x, y, c2, 0.7); dia(x, y, c1, 0.4); }
      q.globalAlpha = 0.05; for (let i = 0; i < S; i += 4) { q.fillStyle = i % 8 ? '#000' : '#fff'; q.fillRect(i, 0, 1.5, S); q.fillRect(0, i, S, 1.5); } q.globalAlpha = 1; // 織り目
      wear(q, S, S, 60, 'rgba(60,45,30,1)', 'rgba(255,245,220,1)');
    }, [1, 1]);
    const cm = new THREE.MeshStandardMaterial({ map: ct, vertexColors: true, roughness: 0.88, side: THREE.DoubleSide });
    this.wind = { value: new THREE.Vector2() };
    cm.onBeforeCompile = (s) => {
      s.uniforms.wind = this.wind;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 wind;').replace('#include <begin_vertex>', `#include <begin_vertex>
        { float d = clamp((1.42 - position.y) * 1.35, 0., 1.); d *= d; float w = wind.x * 6.2832, f = sin(w - position.x * 5.5) + .35 * sin(w * 2. + position.x * 13. + position.y * 6.);
          transformed += vec3(-.17 * d, (.05 + .05 * f) * d, sign(position.z) * (.075 + .055 * f) * d) * wind.y; }`);
    };
    const cap = new THREE.SkinnedMesh(partData.cap, cm); cap.frustumCulled = false; cap.castShadow = cap.receiveShadow = true; this.root.add(cap); cap.bind(skeleton, skin.bindMatrix);
    this.cap = cap;

    this.buildRider(livery);
    this.lance = makeLance(livery);
    this.lance.position.set(0.25, CFG.lance.gripY, 0.2);
    this.root.add(this.lance);
    // 手綱
    const rg = new THREE.CylinderGeometry(0.008, 0.008, 1, 5); rg.translate(0, 0.5, 0);
    this.reins = [-1, 1].map((s) => { const m = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ color: '#2c160b', roughness: 0.6 })); m.userData.bit = new THREE.Vector3(1.2, 1.54, s * 0.085).sub(rest.head); this.root.add(m); return m; });
  }

  buildRider(V) {
    this.rider = new THREE.Group(); this.arm = new THREE.Group(); this.rider.position.y = this.arm.position.y = 1.6; // 腰で曲がる
    this.root.add(this.rider, this.arm);
    const add = (g, n, m, sh) => { const o = new THREE.Mesh(partData[n], m); o.position.y = -1.6; if (g === this.rider) o.scale.set(1 + (this.foe.bulk - 1) * 0.6, 1, this.foe.bulk); o.castShadow = sh; o.receiveShadow = true; g.add(o); return o; };
    add(this.rider, 'rider', steelMat(), true); add(this.arm, 'armR', steelMat(), true);
    const t = painted(V, 'cloth', 64, 64, (c) => { c.fillStyle = V.a; c.fillRect(0, 0, 64, 64); c.fillStyle = V.b; c.fillRect(32, 0, 32, 64); c.fillStyle = V.gold; c.fillRect(0, 0, 64, 7); }, [1, 1]);
    add(this.rider, 'cloth', new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }));
    add(this.rider, 'plume', V.plumeMat = new THREE.MeshLambertMaterial({ color: new THREE.Color(V.plume || V.a).multiplyScalar(2.2), vertexColors: true, side: THREE.DoubleSide }), true);
    this.shield = makeShield(V, this.foe.shieldHalf);
    this.shield.position.set(0.37 + (this.foe.bulk - 1) * 0.2, this.foe.shieldY - 1.6, -0.32);
    this.shield.rotation.y = Math.PI / 2 + 0.38; // 前を向き、やや左へ
    this.shield.traverse((o) => { o.castShadow = true; });
    this.rider.add(this.shield);
    this.legs = new THREE.Mesh(partData.legs, steelMat()); this.legs.castShadow = this.legs.receiveShadow = true; this.root.add(this.legs);
  }

  firstPerson(on) { this.rider.visible = this.legs.visible = this.cantle.visible = !on; for (const m of this.reins) m.visible = !on; }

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
    this.wind.value.set(p, a);
    this.arm.rotation.copy(this.rider.rotation);
    B.root.updateMatrixWorld(true);
    for (const m of this.reins) { // くつわから左手へ
      _v.copy(m.userData.bit); B.head.localToWorld(_v); this.root.worldToLocal(_v); _d.set(0.38, 1.72, -0.1); m.position.copy(_v); _d.sub(_v); m.scale.y = _d.length(); m.quaternion.setFromUnitVectors(UP, _d.normalize());
    }
  }
}
