// 輪とり：つるした輪を槍で次々に取る。輪は奥ほど低い（槍は二度と上がらないので、少しずつ下ろしていく）
import { CFG } from './config.js';
import { Run, distance } from './sim.js';
import { rand } from './match.js';

const D2R = Math.PI / 180;
// 槍を寄せた側 g（-1 左 / 0 中 / 1 右）での横向きの角度。自分の馬の首に当たらない範囲だけを使う
export const ringYaw = (g) => (CFG.ring.yaw - g * CFG.ring.yawStep) * D2R;
const reach = (deg) => CFG.lance.length * Math.cos(deg * D2R);

export class RingRun extends Run {
  // level は 0 から。進むほど輪が小さく、間が短くなる
  constructor(level = 0, seed = 1) {
    const R = CFG.ring, L = CFG.lance, at = (a) => a[0] + (a[1] - a[0]) * Math.min(1, level / R.hardest), gap = at(R.gap), n = R.count;
    const last = R.first + gap * (n - 1), r = (k) => rand(seed, level * 32 + k);
    super({ ...CFG.foes[0], speed: 0 }, last + R.rest, CFG.lances[1], level);
    this.ring = true; this.dashSway = R.dashSway; this.sway = { ...CFG.sway, ...R.sway, base: at(R.sway.base), tired: at(R.sway.base) };
    // 高さの段は、合わせると必ず top から low まで。1段ずつの大きさだけが変わる
    const w = Array.from({ length: n - 1 }, (_, i) => 0.65 + 0.7 * r(i)), sum = w.reduce((a, b) => a + b, 0); let deg = R.top;
    this.rings = Array.from({ length: n }, (_, i) => {
      if (i) deg -= (w[i - 1] / sum) * (R.top - R.low);
      const side = level === 0 && i < 2 ? 0 : Math.floor(r(10 + i) * 3) - 1;
      return { deg, side, y: L.gripY + L.length * Math.sin(deg * D2R), half: at(R.half), at: distance(R.first + gap * i) + reach(deg), got: null, t: null };
    });
  }
  get next() { return this.rings.find((r) => r.got === null); }
  step() {
    if (this.result) return;
    super.step(); this.passed = null;
    const o = this.next; if (!o || this.dist(this.t) + reach(this.deg) < o.at) return;
    const d = this.tipY() - o.y, side = this.guardAt(this.t) - o.side;
    o.t = this.t; o.d = d; o.got = Math.abs(d) <= o.half && Math.abs(side) < 0.35; o.points = o.got ? (this.dashed ? 2 : 1) : 0;
    o.why = o.got ? null : Math.abs(side) >= 0.35 ? 'side' : d > 0 ? 'high' : 'low';
    this.passed = o;
  }
  finish() { this.result = { points: this.rings.reduce((s, r) => s + (r.points || 0), 0), hit: false, touch: false }; }
}

export class RingGame {
  constructor(seed = Math.floor(Math.random() * 1e9)) { this.seed = seed; this.level = 0; this.score = 0; this.misses = 0; this.why = null; }
  next() { return new RingRun(this.level++, this.seed); }
  add(o) { this.score += o.points; if (!o.got && !this.over) { this.misses++; this.why = o.why; } }
  get over() { return this.misses >= CFG.ring.lives; }
}
