// 小さな形を1つにまとめて描画回数を減らす道具
import * as THREE from 'three';

export const mat4 = (p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) =>
  new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...(typeof s === 'number' ? [s, s, s] : s)));

export class Batch {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(geo, color, m = mat4()) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(m);
    const flip = m.determinant() < 0;
    const P = g.attributes.position.array, N = g.attributes.normal.array, col = new THREE.Color(color);
    for (let i = 0; i < P.length; i += 9) {
      for (const k of flip ? [0, 2, 1] : [0, 1, 2]) {
        this.p.push(P[i + k * 3], P[i + k * 3 + 1], P[i + k * 3 + 2]);
        this.n.push(N[i + k * 3], N[i + k * 3 + 1], N[i + k * 3 + 2]);
        this.c.push(col.r, col.g, col.b);
      }
    }
    return this;
  }
  // a から b へ張る棒
  limb(a, b, ra, rb, color, seg = 10) {
    const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), len = d.length();
    const g = new THREE.CylinderGeometry(rb, ra, len, seg); g.translate(0, len / 2, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    return this.add(g, color, new THREE.Matrix4().compose(A, q, new THREE.Vector3(1, 1, 1)));
  }
  box(w, h, d, color, p, r) { return this.add(new THREE.BoxGeometry(w, h, d), color, mat4(p, r)); }
  ball(r, color, p, s = [1, 1, 1], rot = [0, 0, 0], seg = 14) { return this.add(new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7)), color, mat4(p, rot, s)); }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    return g;
  }
  mesh(material) { return new THREE.Mesh(this.build(), material); }
}

export function canvasTexture(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
