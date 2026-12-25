// 草原の試合場。動かない物はまとめて、少ない描画回数で出す
import * as THREE from 'three';
import { Batch, mat4, canvasTexture } from './geo.js';

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const PAL = ['#c8402f', '#f3ead2', '#e0a52e', '#2f6f73', '#7a4a86', '#d9773b', '#4e7a3a'];

export function buildWorld(scene, Q) {
  scene.fog = new THREE.Fog('#cfe3ea', 60, 260);
  scene.add(new THREE.HemisphereLight('#e6f3ff', '#7d8a4a', 2.1));
  const sun = new THREE.DirectionalLight('#fff0cf', 2.3); sun.position.set(30, 50, 25); scene.add(sun);

  const sky = canvasTexture(1024, 512, (g, w, h) => {
    const l = g.createLinearGradient(0, 0, 0, h * 0.52);
    l.addColorStop(0, '#2f7fc4'); l.addColorStop(0.65, '#8cc3e4'); l.addColorStop(1, '#dcebea');
    g.fillStyle = l; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      const x = rnd() * w, y = h * (0.2 + rnd() * 0.24), s = 14 + rnd() * 26 * (0.5 - y / h) * 5;
      for (let k = 0; k < 14; k++) {
        const cx = x + (rnd() - 0.5) * s * 4, cy = y - rnd() * s * 0.55, r = s * (0.35 + rnd() * 0.5);
        for (const ox of [-w, 0, w]) { const c = g.createRadialGradient(cx + ox, cy, 0, cx + ox, cy, r); c.addColorStop(0, 'rgba(255,255,255,.55)'); c.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = c; g.fillRect(cx + ox - r, cy - r, r * 2, r * 2); }
      }
    }
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 16), new THREE.MeshBasicMaterial({ map: sky, side: THREE.BackSide, fog: false, depthWrite: false }));
  dome.renderOrder = -1; scene.add(dome);

  const speck = (base, cols, n) => (g, S) => {
    g.fillStyle = base; g.fillRect(0, 0, S, S);
    for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; g.globalAlpha = 0.35; g.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 2, 2 + rnd() * 5); }
    g.globalAlpha = 1;
  };
  const ground = (w, l, tex, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshLambertMaterial({ map: tex })); m.rotation.x = -Math.PI / 2; m.position.y = y; scene.add(m); };
  ground(700, 700, canvasTexture(256, 256, speck('#6f9a3c', ['#86b04a', '#557f2c', '#a3bf5a', '#4b7326'], 2600), [120, 120]), 0);
  ground(5.2, 190, canvasTexture(256, 256, speck('#b08a57', ['#c9a570', '#8e6b3f', '#d8b985', '#7d5c34'], 2200), [2, 60]), 0.012);

  const L = new THREE.MeshLambertMaterial({ vertexColors: true });
  const b = new Batch();
  // 真ん中の柵（布張り）
  const stripe = canvasTexture(256, 64, (g, w, h) => {
    g.fillStyle = '#f3ead2'; g.fillRect(0, 0, w, h); g.fillStyle = '#c8402f'; g.fillRect(0, 0, w / 2, h);
    g.fillStyle = '#e0a52e'; g.fillRect(0, h - 9, w, 9); g.fillRect(0, 0, w, 6);
  }, [34, 1]);
  const tilt = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.02, 136), new THREE.MeshLambertMaterial({ map: stripe }));
  tilt.position.y = 0.6; scene.add(tilt);
  b.box(0.12, 0.08, 136.4, '#7b5330', [0, 1.14, 0]);
  for (let z = -68; z <= 68; z += 4) b.box(0.13, 1.22, 0.13, '#6a4526', [0, 0.6, z]);
  // 外の柵
  for (const s of [-1, 1]) {
    for (const y of [0.45, 0.9]) b.box(0.07, 0.09, 150, '#8c6238', [s * 6.4, y, 0]);
    for (let z = -74; z <= 74; z += 3) b.box(0.13, 1.1, 0.13, '#73502d', [s * 6.4, 0.55, z]);
    // 旗ざお
    for (let z = -66, i = 0; z <= 66; z += 12, i++) {
      const x = s * 6.9, c = PAL[(i * 2 + (s > 0 ? 1 : 0)) % 4];
      b.limb([x, 0, z], [x, 5.4, z], 0.05, 0.035, '#e8ddc0', 6).ball(0.09, '#e0a52e', [x, 5.45, z], [1, 1, 1], [0, 0, 0], 6);
      const f = new THREE.Shape(); f.moveTo(0, 0); f.lineTo(1.5, -0.12); f.lineTo(1.05, -0.45); f.lineTo(1.5, -0.8); f.lineTo(0, -0.95);
      b.add(new THREE.ShapeGeometry(f), c, mat4([x, 5.25, z], [0, 0.5, 0]));
      b.add(new THREE.ShapeGeometry(f), c, mat4([x, 5.25, z], [0, 0.5, 0], [1, 1, -1]));
    }
    // 観客席
    for (let r = 0; r < 3; r++) b.box(1.1, 0.5 + r * 0.5, 56, r % 2 ? '#9a7144' : '#a87d4d', [s * (8.6 + r * 1.1), 0.25 + r * 0.25, 0]);
    // 天幕（円すい屋根のテント）
    for (let i = 0; i < 9; i++) {
      const x = s * (14 + rnd() * 9), z = -72 + i * 18 + rnd() * 6, h = 2.4 + rnd(), R = 1.9 + rnd() * 0.8, c1 = PAL[i % PAL.length], c2 = '#f3ead2';
      for (let k = 0; k < 12; k++) {
        const a0 = k / 12 * Math.PI * 2, w = Math.PI * 2 / 12, c = k % 2 ? c1 : c2;
        b.add(new THREE.CylinderGeometry(R, R * 1.08, h, 1, 1, true, a0, w), c, mat4([x, h / 2, z]));
        b.add(new THREE.CylinderGeometry(0.02, R * 1.16, h * 0.8, 1, 1, true, a0, w), k % 2 ? c2 : c1, mat4([x, h * 1.4, z]));
      }
      b.ball(0.12, '#e0a52e', [x, h * 1.82, z], [1, 1.6, 1], [0, 0, 0], 6);
    }
  }
  // 丘
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = 210 + rnd() * 30; b.ball(1, i % 2 ? '#7fa565' : '#91b27a', [Math.sin(a) * r, -8, Math.cos(a) * r], [48 + rnd() * 30, 20 + rnd() * 18, 40], [0, a, 0], 14); }
  // 木
  for (let i = 0; i < Q.trees; i++) {
    const s = i % 2 ? 1 : -1, x = s * (30 + rnd() * 55), z = (rnd() - 0.5) * 230, h = 4 + rnd() * 4, c = ['#4c7a2f', '#5f8d38', '#3f6b2c'][i % 3];
    b.limb([x, 0, z], [x, h * 0.5, z], 0.35, 0.22, '#5d432a', 6);
    for (let k = 0; k < 3; k++) b.ball(h * 0.33, c, [x + (rnd() - 0.5) * h * 0.4, h * (0.55 + k * 0.16), z + (rnd() - 0.5) * h * 0.4], [1.15, 0.9, 1.1], [0, 0, 0], 8);
  }
  scene.add(b.mesh(L));

  // 観客
  const body = new Batch().add(new THREE.CylinderGeometry(0.13, 0.24, 0.75, 7), '#fff', mat4([0, 0.38, 0])).ball(0.14, '#e8c9a6', [0, 0.92, 0], [1, 1.1, 1], [0, 0, 0], 8).ball(0.15, '#b58a55', [0, 1.0, 0], [1.05, 0.55, 1.05], [0, 0, 0], 8);
  const crowd = new THREE.InstancedMesh(body.build(), L, Q.crowd), col = new THREE.Color();
  const seats = [];
  for (let i = 0; i < Q.crowd; i++) {
    const s = i % 2 ? 1 : -1, r = i % 3, z = (Math.floor(i / 6) + 0.5) / Math.ceil(Q.crowd / 6) * 46 - 23 + (rnd() - 0.5) * 0.7;
    seats.push([s * (8.5 + r * 1.1), 0.5 + r * 0.5, z, rnd() * 6]);
    crowd.setMatrixAt(i, mat4(seats[i].slice(0, 3)));
    crowd.setColorAt(i, col.set(PAL[Math.floor(rnd() * PAL.length)]).lerp(new THREE.Color('#fff'), 0.25));
  }
  crowd.frustumCulled = false; scene.add(crowd);
  if (Q.tufts) {
    const g = new Batch(); for (let k = 0; k < 4; k++) g.add(new THREE.ConeGeometry(0.02, 0.24, 3), '#fff', mat4([Math.cos(k * 1.7) * 0.05, 0.1, Math.sin(k * 1.7) * 0.05], [0.25 * Math.sin(k), 0, 0.25 * Math.cos(k)]));
    const t = new THREE.InstancedMesh(g.build(), L, Q.tufts);
    for (let i = 0; i < Q.tufts; i++) { const s = i % 2 ? 1 : -1; t.setMatrixAt(i, mat4([s * (2.7 + rnd() * 5), 0, (rnd() - 0.5) * 130], [0, rnd() * 6, 0], 0.7 + rnd())); t.setColorAt(i, col.set(['#7fae45', '#5f8f33', '#9cbd57'][i % 3])); }
    t.frustumCulled = false; scene.add(t);
  }
  const m = new THREE.Matrix4();
  // cheer > 0 の間だけ観客が跳ねる
  let still = true;
  return (time, cheer) => {
    if (!cheer && still) return;
    for (let i = 0; i < Q.crowd; i++) { const [x, y, z, o] = seats[i]; m.makeTranslation(x, y + Math.abs(Math.sin(time * 7 + o)) * 0.28 * cheer, z); crowd.setMatrixAt(i, m); }
    crowd.instanceMatrix.needsUpdate = true; still = !cheer;
  };
}
