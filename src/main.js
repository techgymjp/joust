import * as THREE from 'three';
import { CFG } from './config.js';
import { Match } from './match.js';
import { Run, STEP, distance, speedAt, strides } from './sim.js';
import { loadHorse, Knight, aimLance, makeLance } from './knight.js';
import { buildWorld, loadWorld } from './world.js';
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
};

// 並び：自分は右の走路を奥へ、相手は左の走路を手前へ。お互いの左側ですれ違う
const PX = 0.75, OX = -0.8, GX = 0.25, GZ = 0.2, SX = 0.32, SZ = 0.32;
const YAW = Math.asin((PX + GZ - (OX + SZ)) / CFG.lance.length);
const REACH = GX + CFG.lance.length * Math.cos(YAW) + SX;

let match = null, foeIndex = 0, struck = null, foes = {}, foeBits;
let renderer, scene, cam, me, foe, world, dust, splinters, flyer, flag;
let state = 'load', run = null, clock = 0, simT = 0, acc = 0, idle = 0, plays = 0, dirty = true, lastBreath = 0, fenced = false;
let hit = null, replayT = 0;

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
  setFoe(0);

  const g = new THREE.TetrahedronGeometry(0.5); g.scale(0.09, 1, 0.07);
  const bits = (n, cols) => {
    const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: '#fff' }), n), c = new THREE.Color(); m.castShadow = true;
    for (let i = 0; i < n; i++) m.setColorAt(i, c.set(cols[i % cols.length]));
    m.frustumCulled = false; scene.add(m); return m;
  };
  splinters = bits(Q.splinters, ['#d9b277', '#b98a4d', PLAYER.a, PLAYER.b]); foeBits = bits(Q.splinters >> 1, ['#d9b277', '#b98a4d', '#8a5f33', '#ead3a0']);
  flyer = new THREE.Group();
  const l = makeLance(PLAYER), tip = l.userData.tip; tip.position.y = -(l.userData.cut + CFG.lance.length) / 2; flyer.add(tip); scene.add(flyer);

  // ひづめが蹴り上げる土ぼこり
  const dt = document.createElement('canvas'); dt.width = dt.height = 64; const dc = dt.getContext('2d');
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 3 + (i * 7) % 15, x = 32 + Math.cos(a) * r, y = 32 + Math.sin(a) * r, q = dc.createRadialGradient(x, y, 0, x, y, 14); q.addColorStop(0, 'rgba(255,255,255,.13)'); q.addColorStop(1, 'rgba(255,255,255,0)'); dc.fillStyle = q; dc.fillRect(0, 0, 64, 64); }
  const dg = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)); dg.instanceCount = Q.dust;
  dg.setAttribute('puff', new THREE.InstancedBufferAttribute(new Float32Array(Q.dust * 4), 4)); dg.setAttribute('fade', new THREE.InstancedBufferAttribute(new Float32Array(Q.dust), 1));
  dust = new THREE.Mesh(dg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: new THREE.CanvasTexture(dt) } },
    vertexShader: 'attribute vec4 puff; attribute float fade; varying vec2 u; varying float f; void main() { u = uv; f = fade; vec4 p = viewMatrix * vec4(puff.xyz, 1.); p.xy += position.xy * puff.w; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform sampler2D map; varying vec2 u; varying float f; void main() { gl_FragColor = vec4(.60, .47, .32, texture2D(map, u).a * f);\n#include <colorspace_fragment>\n}' }));
  dust.frustumCulled = false; dust.renderOrder = 5; scene.add(dust);

  // 出走の合図の旗
  flag = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.4, 6), new THREE.MeshLambertMaterial({ color: '#e8ddc0' })); pole.position.y = 1.2;
  const pen = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.62), new THREE.MeshLambertMaterial({ color: '#c8402f', side: THREE.DoubleSide })); pen.position.set(-0.46, 2.05, 0);
  flag.add(pole, pen); scene.add(flag);
  addEventListener('resize', resize); resize();
}
let ratio = 1;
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

function setFoe(i) {
  foeIndex = i; if (foe) foe.root.visible = false;
  foe = foes[CFG.foes[i].id]; foe.root.visible = true;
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
  const T = run.meet, half = distance(T) + REACH / 2, k = foe.foe.speed, farHalf = distance(T) * k + REACH / 2, x = distance(tm), ph = strides(tm), amp = Math.min(1, speedAt(tm) / 6);
  me.root.position.z = half - x; foe.root.position.z = -farHalf + x * k;
  me.pose(ph, amp, clock); foe.pose(foePhase(tm), amp, clock);
  const after = tm - T, broke = hit && after >= 0;
  me.lance.userData.setBroken(!!broke);
  const kick = broke ? Math.exp(-after * 3) * Math.sin(Math.min(after * 9, Math.PI)) : 0;
  const pass = after > 0 && !hit ? smoothstep(after, 0, 0.35) * 0.55 : 0; // 外れたら相手に触れないよう外へ引く
  aimLance(me.lance, run.degAt(Math.min(tm, T)) + kick * 13, YAW - kick * 0.16 - pass);
  me.lance.position.set(GX - kick * 0.12, CFG.lance.gripY, GZ);
  // 相手の槍。盾を隠さないよう立てて走り、すれ違う間際に下ろす。点は、始まる前に決まっている
  const pts = run.foePoints || 0, down = smoothstep(tm, T - 0.5, T - 0.03), hitMe = pts > 0 && after >= 0, jolt = hitMe ? Math.exp(-after * 3) * Math.sin(Math.min(after * 9, Math.PI)) : 0;
  const aimY = { 3: 1.84, 2: 2.02, 1: 1.6 }[pts], foeDeg = pts ? Math.asin((aimY - CFG.lance.gripY) / CFG.lance.length) * 180 / Math.PI : 13;
  struck = hitMe ? { x: PX - SZ, y: aimY, z: REACH / 2 - SX } : null;
  foe.lance.userData.setBroken(hitMe);
  aimLance(foe.lance, lerp(74, foeDeg, down) + jolt * 13, lerp(-0.12, pts ? YAW : 0.02, down) - jolt * 0.16);
  me.rider.rotation.z = -0.1 * amp + kick * 0.2 + jolt * 0.5; me.rider.rotation.y = jolt * 0.3;
  const lean = broke ? smoothstep(after, 0, 0.13) * (1 - smoothstep(after, 0.55, 1.5)) : 0;
  foe.rider.rotation.set(0, lean * 0.35, lean * 0.72);
  burst(splinters, hit, after, 1); burst(foeBits, struck, after, -1); flyer.visible = splinters.visible;
  if (flyer.visible) {
    const back = CFG.lance.length * 0.22;
    flyer.position.set(hit.x + Math.sin(YAW) * back + 1.1 * after, Math.max(0.05, hit.y + 3.4 * after - 4.9 * after * after), hit.z + Math.cos(YAW) * back - 1.2 * after);
    aimLance(flyer, hit.deg, YAW); flyer.quaternion.premultiply(_q.setFromEuler(_e.set(0, Math.PI / 2, 0)));
    flyer.quaternion.premultiply(_q.setFromEuler(_e.set(after * 7, after * 2, after * -3)));
  }
  puffs(tm, half, farHalf, k);
  world.focus((PX + OX) / 2, state === 'run' || state === 'after' ? me.root.position.z - 1.8 : (me.root.position.z + foe.root.position.z) / 2 - 0.4);
  flag.position.set(PX + 1.25, 0, half - 5.5); flag.rotation.z = -smoothstep(tm, 0, 0.45) * 1.45;
}

// 土ぼこりも時刻だけから決めるので、再生でも同じ形になる
const OFFS = [0, 0.11, 0.42, 0.53];
function puffs(tm, half, farHalf, k_) {
  const A = dust.geometry.attributes, now = strides(tm), rate = CFG.run.speed / (2.2 + 0.32 * CFG.run.speed), n = Q.dust / 2;
  for (let i = 0; i < Q.dust; i++) {
    const foeSide = i >= n, k = i % n, leg = k % 4, s = (foeSide ? foePhase(tm) : now) - OFFS[leg], hit_ = Math.floor(s) - (k >> 2), age = (s - Math.floor(s) + (k >> 2)) / (foeSide ? rate * (1 + (k_ - 1) * 0.6) : rate), t0 = tm - age;
    if (t0 < 0.3 || age > 1.5) { A.fade.setX(i, 0); continue; }
    const r = (q) => hash(hit_ * 4 + leg + (foeSide ? 500 : 0), q), x = distance(t0), dir = foeSide ? 1 : -1, z = (foeSide ? -farHalf + x * k_ : half - x) + dir * (leg < 2 ? -0.75 : 0.45);
    A.puff.setXYZW(i, (foeSide ? OX : PX) + (r(1) - 0.5) * (0.4 + age * 0.9), 0.08 + age * (0.35 + r(2) * 0.5), z - dir * age * 0.7, 0.35 + age * (1.1 + r(3)));
    A.fade.setX(i, 0.75 * Math.exp(-age * 2.4) * Math.min(1, age * 14) * Math.min(1, speedAt(t0) / 7));
  }
  A.puff.needsUpdate = A.fade.needsUpdate = true; dust.visible = true;
}

function riderCam(tm) {
  me.firstPerson(true); lens(70, 34);
  const after = Math.max(0, tm - run.meet), sh = after > 0 ? Math.exp(-after * 7) * ((hit ? 0.05 : 0) + (struck ? 0.07 : 0)) : 0;
  cam.position.set(PX - 0.06 + Math.sin(clock * 91) * sh, 2.13 + me.bob * 0.35 + Math.sin(clock * 77) * sh, me.root.position.z + 0.75);
  cam.rotation.set(-0.055 + sh * Math.sin(clock * 60) * 0.4, 0.08, 0, 'YXZ');
}
function sideCam(k) {
  me.firstPerson(false); lens(48, 47);
  const z = -0.55 + k * 0.35, up = cam.aspect < 1 ? -0.62 : -0.25;
  cam.position.set(5.9 - k * 0.5, 2.15, z + 0.5); cam.lookAt(-0.3, 1.75 + up, z - 0.35);
}
function titleCam() {
  me.root.visible = false; flag.visible = false; splinters.visible = foeBits.visible = flyer.visible = dust.visible = false; foe.lance.userData.setBroken(false); world.focus(OX, 0);
  foe.root.position.z = 0; foe.pose(0, 0, clock); aimLance(foe.lance, 84, 0); foe.rider.rotation.set(0, 0, Math.sin(clock * 1.1) * 0.012);
  lens(44, 27);
  const a = 0.62 + Math.sin(clock * 0.16) * 0.12, d = 6.2;
  cam.position.set(OX + Math.sin(a) * d, 1.5, Math.cos(a) * d); cam.lookAt(OX, 1.72, 0);
}

// ---------- 進行 ----------
function screen(name) {
  for (const id of ['title', 'help', 'result']) $(id).hidden = id !== name;
  $('hint').hidden = true; $('hud').hidden = !match || name === 'title' || name === 'help'; $('call').classList.remove('go');
}
function toTitle() { match = null; state = 'title'; run = null; hit = null; audio.setWind(0.12); audio.setMusic(0.5); screen('title'); dirty = true; }
function begin() {
  audio.unlock();
  if (!match || match.over) { if (match?.won) setFoe((foeIndex + 1) % CFG.foes.length); match = new Match(foeIndex); }
  run = new Run(match.foe); run.foePoints = match.foePoints; hit = null; simT = 0; acc = 0; fenced = false; lastBreath = 0; plays++;
  me.root.visible = flag.visible = true;
  screen(null); $('hint').hidden = plays > 3; hud(); call();
  state = 'run'; audio.setMusic(0.2, 0.3); audio.play('horn', 0.5);
}
// 上の点数表
function hud() {
  const row = (id, list) => { const n = Math.max(CFG.bouts, match.bout + (match.over || state === 'result' && !match.tied ? 0 : 1)); $(id).replaceChildren(...Array.from({ length: n }, (_, i) => { const e = document.createElement('i'); e.textContent = list[i] ?? ''; e.className = i === match.bout && !match.over ? 'now' : list[i] === undefined ? 'yet' : ''; return e; })); };
  row('p-me', match.mine); row('p-foe', match.theirs);
  $('n-foe').textContent = t(match.foe.id); $('t-me').textContent = match.me; $('t-foe').textContent = match.them;
}
function call() {
  const c = $('call'); $('c-foe').textContent = t(match.foe.id); $('c-n').textContent = match.bout >= CFG.bouts ? t('tie') : t('bout', { n: match.bout + 1 });
  c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
}
function impact() {
  const r = run.result; match.add(r.points);
  state = 'after'; run.pressed = false; audio.setWind(0.25);
  if (r.hit) {
    hit = { x: OX + SZ, y: r.tipY, z: -REACH / 2 + SX, deg: run.degAt(run.meet) };
    audio.play('crack', r.zone === 'arm' ? 0.85 : 1.15); audio.play('clank', r.zone === 'perfect' ? 0.55 : 0.3); audio.play('cheer', { 1: 0.35, 2: 0.6, 3: 0.9 }[r.points] * (r.zone === 'perfect' ? 1.3 : 1));
    navigator.vibrate?.(r.points === 3 ? [70, 30, 40] : 45);
    $('flash').classList.remove('go'); void $('flash').offsetWidth; $('flash').classList.add('go');
  } else audio.play('whoosh', 0.9);
  if (run.foePoints) { setTimeout(() => audio.play('crack', 0.8, 0.8), 45); audio.play('clank', 0.5, 0.75); if (!r.hit) navigator.vibrate?.(60); }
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
  $('dot').setAttribute('cy', 60 - clamp(dd, -0.75, 0.62) * 80);
  const m = match, last = foeIndex === CFG.foes.length - 1;
  $('r-match').hidden = !m.over && !m.tied; $('r-match').dataset.end = m.won ? 'win' : m.over ? 'lose' : 'tie';
  $('r-match').textContent = m.tied ? t('tie') : m.won ? t(last ? 'champ' : 'win') : m.over ? t('lose') : '';
  $('again').textContent = t(!m.over ? 'next' : !m.won ? 'rematch' : last ? 'restart' : 'nextFoe');
  if (m.over) audio.play(m.won ? 'cheer' : 'horn', m.won ? 1.1 : 0.25, m.won ? 1 : 0.7);
  hud();
  audio.setMusic(r.hit ? 0.5 : 0.3); $('toast').hidden = true; screen('result'); dirty = true;
  $('again').focus({ preventScroll: true });
}

const press = (v) => {
  if (state === 'run') { run.pressed = v; if (v) $('hint').hidden = true; } else if (v && state === 'replay' && replayT > run.meet - CFG.replay.before + 0.03) endReplay();
};
addEventListener('pointerdown', (e) => { audio.unlock(); if (e.target.closest('.screen')) return; if (e.button === 0) press(true); });
for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => press(false));
document.addEventListener('visibilitychange', () => press(false));
addEventListener('keydown', (e) => { if (e.code !== 'Space' || !(state === 'run' || state === 'after' || state === 'replay')) return; e.preventDefault(); if (!e.repeat) press(true); });
addEventListener('keyup', (e) => { if (e.code === 'Space') { if (state === 'run') e.preventDefault(); press(false); } });
addEventListener('contextmenu', (e) => e.preventDefault());

// ---------- 毎フレーム ----------
let last = 0, slow = 0, frames = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000;
  if (touch && state === 'title' && raw < 0.03) return; // 待っている間は半分のコマ数
  last = now;
  const dt = Math.min(raw, 0.05); clock += dt;
  if (state === 'title') { if (!$('help').hidden && !dirty) return; world.update(clock, 0); titleCam(); }
  else if (state === 'run' || state === 'after') {
    tune(raw);
    if (state === 'run') {
      acc += dt;
      while (acc >= STEP && !run.result) {
        acc -= STEP; run.step();
        for (let i = 0; i < run.hooves; i++) audio.play('hoof', 0.55 + Math.random() * 0.12, 0.92 + Math.random() * 0.16);
      }
      simT = run.t; sounds();
      if (run.result) impact();
    } else {
      const a = strides(simT); simT += dt;
      if (Math.floor(strides(simT) * 2) > Math.floor(a * 2)) audio.play('hoof', 0.35);
    }
    place(simT); riderCam(simT); world.update(clock, hit ? 1 : 0);
    if (state === 'after' && simT > run.meet + (hit ? 0.62 : 0.5)) startReplay();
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
  const left = run.meet - simT;
  if (left < 1.1) audio.setMusic(0, 0.12); // すれ違う直前は、ひづめだけを残す
  audio.setWind(left < 0.9 ? 0 : 0.18 + 0.3 * speedAt(simT) / CFG.run.speed);
  if (left > 1 && simT - lastBreath > 1.15) { lastBreath = simT; audio.play('breath', 0.35 + run.tired * 0.4, 0.95 + run.tired * 0.25); }
  if (left > 1 && run.hooves && Math.random() < 0.35) audio.play('armor', 0.16, 0.9 + Math.random() * 0.3, 0.3);
  if (run.fence && !fenced) { fenced = true; audio.play('thunk', 0.7); }
}
// 重い端末では解像度を下げる
function tune(raw) {
  if (raw > 0.2) return;
  slow += raw; if (++frames < 45) return;
  if (slow / frames > 0.0215 && ratio > Q.minPixelRatio) { ratio = Math.max(Q.minPixelRatio, ratio * 0.8); resize(); }
  slow = frames = 0;
}

// ---------- 画面の部品 ----------
$('start').onclick = begin; $('again').onclick = begin; $('home').onclick = toTitle;
$('how').onclick = () => { audio.unlock(); screen('help'); }; $('back').onclick = () => screen('title');
$('sound').checked = audio.soundOn(); $('sound').onchange = (e) => { audio.unlock(); audio.setSound(e.target.checked); };
for (const [v, n] of LANGS) $('lang').add(new Option(n, v));
setLang(detectLang()); $('lang').value = getLang();
$('lang').onchange = (e) => setLang(e.target.value, true);
$('share').onclick = async () => {
  const r = run.result, m = match, text = (m.over ? t('shareText', { r: t(m.foe.id), p: `${m.me} - ${m.them} ${t(m.won ? 'won' : 'lost')}` }) : t('shareText', { r: t(r.zone), p: t('pts', { n: r.points }) })) + ' #techgym';
  if (navigator.share) try { await navigator.share({ title: t('title'), text, url: SHARE_URL }); return; } catch (e) { if (e.name === 'AbortError') return; }
  const full = `${text} ${SHARE_URL}`, box = $('toast');
  let ok = true;
  try { await navigator.clipboard.writeText(full); } catch { ok = false; }
  box.textContent = ok ? t('copied') : full; box.hidden = false;
};

(async () => {
  const bar = (v) => { $('bar').style.width = `${v * 100}%`; };
  try {
    let a = 0, b = 0; const both = () => bar(a * 0.45 + b * 0.4);
    await Promise.all([loadHorse('assets/horse.bin', 'assets/knight.bin'), loadWorld((v) => { a = v; both(); }), audio.loadAudio((v) => { b = v; both(); })]);
    setup(); bar(0.9);
    // 当たった瞬間に引っかからないよう、全部の絵を先に一度描いておく
    run = new Run(CFG.foes[0], 7); run.foePoints = 3; run.history = [2];
    hit = { x: OX + SZ, y: 1.86, z: 0, deg: 2 };
    for (let i = CFG.foes.length - 1; i >= 0; i--) { setFoe(i); place(run.meet + 0.1); sideCam(1); renderer.render(scene, cam); riderCam(run.meet + 0.1); renderer.render(scene, cam); }
    const want = +new URLSearchParams(location.search).get('foe'); if (want >= 1 && want <= CFG.foes.length) setFoe(want - 1);
    bar(1); $('load').hidden = true; toTitle(); requestAnimationFrame(frame);
  } catch (e) { console.error(e); $('load').textContent = t('error'); }
})();

// 確認用（?test）：好きな瞬間を1枚だけ描く
if (new URLSearchParams(location.search).has('test')) window.__joust = {
  get state() { return state; }, get run() { return run; }, CFG, press, info: () => renderer.info.render,
  get match() { return match; },
  still(kind, dt = 0, tip = 1.86, broke = true, who = 0, foePoints = 0) {
    setFoe(who);
    state = 'still'; screen(null); clock = 3; me.root.visible = flag.visible = true;
    const deg = Math.asin((tip - CFG.lance.gripY) / CFG.lance.length) * 180 / Math.PI;
    run = new Run(CFG.foes[who], 7); run.foePoints = foePoints; run.history = [kind === 'far' ? 48 : deg]; hit = broke ? { x: OX + SZ, y: tip, z: -REACH / 2 + SX, deg } : null;
    if (kind === 'title') { me.root.visible = flag.visible = false; titleCam(); } else { place(7 + dt); (kind === 'side' ? sideCam : riderCam)(kind === 'side' ? 1 : 7 + dt); }
    renderer.render(scene, cam);
  },
};
