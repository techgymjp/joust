// 1本分の計算。画面にも時計にも依存しないので、同じ操作なら必ず同じ結果になる。
import { CFG } from './config.js';

export const STEP = 1 / 120;
const D2R = Math.PI / 180;
const LEGS = [0, 0.11, 0.42, 0.53]; // 左後・右後・左前・右前の着地
const STRIDE = 2.2 + 0.32 * CFG.run.speed;

export const distance = (t) => {
  const { speed: v, accel: a } = CFG.run;
  return t < a ? (v * t * t) / (2 * a) : v * (t - a / 2);
};
export const speedAt = (t) => CFG.run.speed * Math.min(1, Math.max(0, t / CFG.run.accel));
// 歩様の位相は進んだ距離だけで決まる。脚・蹄の音・槍の揺れはすべてこれを使う
export const strides = (t) => distance(Math.max(0, t)) / STRIDE;
export const bounce = (phase) => {
  const w = phase * Math.PI * 2 - 1.2;
  return (Math.sin(w) + 0.22 * Math.sin(2 * w)) / 1.08;
};

export function judge(d, half) {
  const T = CFG.target, a = Math.abs(d);
  if (a <= T.centerHalf) return 'perfect';
  if (a <= half) return 'shield';
  if (d > 0) {
    if (d <= half + T.chestAbove) return 'chest';
    if (d <= half + T.chestAbove + T.armAbove) return 'arm';
    return 'miss';
  }
  return -d <= half + T.armBelow ? 'arm' : 'fence';
}

export class Run {
  constructor(foe = CFG.foes[0], meet = foe.meet[0] + Math.random() * (foe.meet[1] - foe.meet[0])) {
    this.foe = foe;
    this.meet = meet;
    this.t = 0;
    this.deg = CFG.lance.startDeg;
    this.vel = 0;          // 下向きの角速度
    this.level = 0;        // 槍を寝かせて支えている時間
    this.pressed = false;
    this.everPressed = false;
    this.fence = false;
    this.history = [];     // 再生用の槍の角度（揺れ込み）
    this.result = null;
    this.hooves = 0;
  }
  get tired() {
    const s = CFG.sway;
    return Math.min(1, Math.max(0, (this.level - s.tireAfter) / s.tireTime));
  }
  swayNow() {
    const s = CFG.sway, run = Math.min(1, speedAt(this.t) / CFG.run.speed);
    return bounce(strides(this.t)) * (s.base + (s.tired - s.base) * this.tired) * run;
  }
  // 揺れを除いた先端の高さ
  steadyY() { return CFG.lance.gripY + CFG.lance.length * Math.sin(this.deg * D2R); }
  tipY() {
    return Math.max(CFG.lance.minTipY, this.steadyY() + this.swayNow() * Math.cos(this.deg * D2R));
  }
  viewDeg() {
    if (this.deg > 60) return this.deg + (this.swayNow() * 6) * Math.cos(this.deg * D2R);
    return Math.asin(Math.min(1, (this.tipY() - CFG.lance.gripY) / CFG.lance.length)) / D2R;
  }
  step() {
    if (this.result) return;
    const L = CFG.lance, before = strides(this.t);
    if (this.pressed) this.everPressed = true;
    const goal = this.pressed ? L.downSpeed : 0;
    this.vel += (goal - this.vel) * (1 - Math.exp(-STEP / (this.pressed ? L.downLag : L.overrun)));
    this.deg -= this.vel * STEP; // vel は 0 以上なので、上へは決して戻らない
    const floor = Math.asin((L.minTipY - L.gripY) / L.length) / D2R;
    if (this.deg <= floor) { this.deg = floor; this.vel = 0; this.fence = true; }
    if (this.deg < CFG.sway.levelDeg) this.level += STEP;
    this.t += STEP;
    this.history.push(this.viewDeg());
    const after = strides(this.t);
    this.hooves = 0;
    for (const o of LEGS) if (Math.floor(after - o) > Math.floor(before - o)) this.hooves++;
    if (this.t >= this.meet) this.finish();
  }
  finish() {
    const { shieldY: Y, shieldHalf: half } = this.foe, d = this.tipY() - Y, steady = this.steadyY() - Y;
    const zone = this.tipY() <= CFG.lance.minTipY + 0.002 ? 'fence' : judge(d, half);
    const lowering = this.pressed || this.vel > 5;
    let why;
    if (zone === 'perfect' || zone === 'shield') why = zone;
    else if (!this.everPressed) why = 'none';
    else if (Math.abs(steady) <= half) why = d > 0 ? 'swayHigh' : 'swayLow';
    else if (d > 0) why = lowering ? 'late' : 'high';
    else why = lowering ? 'early' : 'low';
    this.result = { zone, why, d, points: CFG.points[zone], hit: CFG.points[zone] > 0, tipY: this.tipY() };
  }
  degAt(t) {
    const h = this.history;
    return h[Math.max(0, Math.min(h.length - 1, Math.round(t / STEP) - 1))] ?? CFG.lance.startDeg;
  }
}
