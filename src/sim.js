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

// 相手の盾の高さ。老騎士は、すれ違う直前に下げることがある
export function shieldAt(foe, bout, left) {
  const s = foe.shift;
  if (!s || !s.plan[bout % s.plan.length]) return foe.shieldY;
  const k = Math.min(1, Math.max(0, (s.start - left) / s.time));
  return foe.shieldY + s.by * k * k * (3 - 2 * k);
}

// 突撃で余分に進む距離。u は突撃してからの時間
const surge = (u) => { const D = CFG.dash, v = CFG.run.speed * (D.speed - 1); return u <= 0 ? 0 : u < D.ramp ? (v * u * u) / (2 * D.ramp) : v * (u - D.ramp / 2); };

export class Run {
  constructor(foe = CFG.foes[0], meet = foe.meet[0] + Math.random() * (foe.meet[1] - foe.meet[0]), lance = CFG.lances[1], bout = 0) {
    this.foe = foe; this.lance = lance; this.bout = bout;
    this.meet = meet;
    this.t = 0;
    this.total = distance(meet) * (1 + foe.speed); // 2頭の間の距離
    this.half = distance(meet);
    this.dashAt = Infinity;
    this.sway = CFG.sway; this.dashSway = CFG.dash.sway;
    this.guard = 0;        // 盾を寄せた側 -1 左 / 0 中 / 1 右
    this.guardLog = [[0, 0]];
    this.aim = null;       // 相手の狙い { side, tell, fake }
    this.points = [3, 1];  // 相手の点 [受け損ねた時, 受け流した時]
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
  // 自分の馬が進んだ距離と歩様。突撃すると、足も揺れも速くなる
  dist(t) { return distance(Math.max(0, t)) + surge(t - this.dashAt); }
  strides(t) { return strides(t) + surge(t - this.dashAt) / STRIDE; }
  speed(t) { const D = CFG.dash, u = t - this.dashAt; return speedAt(t) + CFG.run.speed * (D.speed - 1) * Math.min(1, Math.max(0, u / D.ramp)); }
  get dashed() { return this.dashAt < Infinity; }
  // 突撃：1本に1回。早いうちだけ使える
  get canDash() { return !this.dashed && !this.result && this.t > CFG.run.accel && this.meet - this.t > CFG.dash.latest; }
  dash() {
    if (!this.canDash) return false;
    this.dashAt = this.t;
    let a = this.t, b = this.meet; // すれ違う時刻を求め直す
    for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (this.dist(m) + this.foe.speed * distance(m) >= this.total) b = m; else a = m; }
    this.meet = b; return true;
  }
  setGuard(g) { if (g !== this.guard && !this.result) { this.guard = g; this.guardLog.push([this.t, g]); } }
  // その時刻に盾がある位置（動かすのに少し時間がかかる）
  guardAt(t) {
    let x = 0, at = 0, to = 0;
    const move = (now) => { const d = to - x, step = (now - at) / CFG.guard.time; return x + Math.sign(d) * Math.min(Math.abs(d), step); };
    for (const [w, g] of this.guardLog) { if (w > t) break; x = move(w); at = w; to = g; }
    return move(t);
  }
  // その時刻に相手の槍が傾いている側。null はまだ構えていない
  foeAimAt(t) {
    const a = this.aim, left = this.meet - t;
    if (!a || left > a.tell) return null;
    return a.fake !== null && left > CFG.guard.feint ? a.fake : a.side;
  }
  get parried() { return !!this.aim && Math.abs(this.guardAt(this.meet) - this.aim.side) < 0.35; }
  get foePoints() { return this.points[this.parried ? 1 : 0]; }
  get tired() {
    const s = this.sway;
    return Math.min(1, Math.max(0, (this.level - s.tireAfter) / s.tireTime));
  }
  swayNow() {
    const s = this.sway, run = Math.min(1, speedAt(this.t) / CFG.run.speed);
    return bounce(this.strides(this.t)) * (s.base + (s.tired - s.base) * this.tired) * run * (this.foe.sway || 1) * this.lance.sway * (this.dashed ? this.dashSway : 1);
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
    const L = CFG.lance, before = this.strides(this.t);
    if (this.pressed) this.everPressed = true;
    const goal = this.pressed ? L.downSpeed * this.lance.down : 0;
    this.vel += (goal - this.vel) * (1 - Math.exp(-STEP / (this.pressed ? L.downLag : L.overrun * this.lance.overrun)));
    this.deg -= this.vel * STEP; // vel は 0 以上なので、上へは決して戻らない
    const floor = Math.asin((L.minTipY - L.gripY) / L.length) / D2R;
    if (this.deg <= floor) { this.deg = floor; this.vel = 0; this.fence = true; }
    if (this.deg < CFG.sway.levelDeg) this.level += STEP;
    this.t += STEP;
    this.history.push(this.viewDeg());
    const after = this.strides(this.t);
    this.hooves = 0;
    for (const o of LEGS) if (Math.floor(after - o) > Math.floor(before - o)) this.hooves++;
    if (this.t >= this.meet) this.finish();
  }
  finish() {
    const half = this.foe.shieldHalf, Y = shieldAt(this.foe, this.bout, 0), d = this.tipY() - Y, steady = this.steadyY() - Y;
    const zone = this.tipY() <= CFG.lance.minTipY + 0.002 ? 'fence' : judge(d, half);
    const lowering = this.pressed || this.vel > 5;
    let why;
    if (zone === 'perfect' || zone === 'shield') why = zone;
    else if (!this.everPressed) why = 'none';
    else if (Math.abs(steady) <= half) why = d > 0 ? 'swayHigh' : 'swayLow';
    else if (d > 0) why = lowering ? 'late' : 'high';
    else why = lowering ? 'early' : 'low';
    const touch = CFG.points[zone] > 0, broke = touch && (!this.lance.shieldOnly || Math.abs(d) <= half);
    this.result = { zone: touch && !broke ? 'unbroken' : zone, why: touch && !broke ? 'unbroken' : why, d, points: broke ? CFG.points[zone] + this.lance.bonus + (this.dashed ? CFG.dash.bonus : 0) : 0, hit: broke, touch, tipY: this.tipY() };
  }
  degAt(t) {
    const h = this.history;
    return h[Math.max(0, Math.min(h.length - 1, Math.round(t / STEP) - 1))] ?? CFG.lance.startDeg;
  }
}
