import test from 'node:test';
import assert from 'node:assert/strict';
import { Run, distance, judge, bounce, strides } from '../src/sim.js';
import { CFG } from '../src/config.js';

const SQ = CFG.foes[0];
function play(from, to, meet = 7, foe = SQ, lance = CFG.lances[1], bout = 0) {
  const r = new Run(foe, meet, lance, bout);
  while (!r.result) { r.pressed = r.t >= from && r.t < to; r.step(); }
  return r;
}
// 揺れなしで盾の中心に止まる、離す時刻
const stopFor = (from, foe = SQ) => { // from から押し続けて離す時刻
  let best = 0, bd = 9;
  for (let h = 2; h < 3.2; h += 0.002) {
    const r = new Run(foe, 9); r.pressed = true;
    while (r.t < 6) { r.pressed = r.t >= 1 && r.t < 1 + h; r.step(); }
    const d = Math.abs(r.steadyY() - foe.shieldY);
    if (d < bd) { bd = d; best = h; }
  }
  return from + best;
};

test('槍は上へ戻らない。離しても少し余分に下がる', () => {
  const r = new Run(SQ, 7); let prev = r.deg, atRelease;
  while (!r.result) {
    r.pressed = r.t > 1 && r.t < 2; if (r.t < 2) atRelease = r.deg;
    r.step(); assert.ok(r.deg <= prev); prev = r.deg;
  }
  const extra = atRelease - r.deg;
  assert.ok(extra > 4 && extra < 8, `余分 ${extra}`);
});
test('理由が操作と合う', () => {
  assert.equal(play(99, 99).result.why, 'none');
  assert.equal(play(5.5, 99).result.why, 'late');
  assert.equal(play(3, 4).result.why, 'high');
  assert.equal(play(4.0, 99).result.why, 'early');
  assert.equal(play(1, 3.95).result.why, 'low');
});
test('ちょうどよく始めて止めれば、どの相手・どの間合いでも盾に当たる', () => {
  for (const f of CFG.foes.filter((f) => !f.shift && !f.sway)) { const hold = stopFor(0, f); for (let m = f.meet[0]; m <= f.meet[1]; m += 0.05) assert.equal(play(m - 2.95, m - 2.95 + hold, m, f).result.points, 3, `${f.id} ${m}`); }
});
test('早く下ろしすぎると疲れて、揺れで外すことが多い', () => {
  for (const f of CFG.foes) { const hold = stopFor(0, f); let miss = 0, n = 0; for (let m = f.meet[0]; m <= f.meet[1]; m += 0.02) { n++; if (play(m - 4.2, m - 4.2 + hold, m, f).result.points < 3) miss++; } assert.ok(miss / n > 0.4 && miss / n < 0.95, `${f.id} ${miss}/${n}`); }
});
test('同じ操作なら同じ結果', () => {
  assert.equal(play(3.9, 6.6).result.d, play(3.9, 6.6).result.d);
});
test('判定の境目と揺れの幅', () => {
  assert.deepEqual([0, 0.2, 0.3, 0.4, 0.6, -0.3, -0.5].map((d) => judge(d, 0.27)), ['perfect', 'shield', 'chest', 'arm', 'miss', 'arm', 'fence']);
  for (let i = 0; i < 100; i++) assert.ok(Math.abs(bounce(i / 100)) <= 1.02);
  assert.ok(strides(7) > 8);
});
test('盾を相手の狙いに合わせると受け流せる。間に合わなければ受け損ねる', () => {
  const run = (at, g) => { const r = new Run(SQ, 7); r.aim = { side: 1, tell: 2.6, fake: 0 }; r.points = [4, 2]; while (!r.result) { if (r.t >= at) r.setGuard(g); r.step(); } return r; };
  assert.equal(run(5, 1).foePoints, 2); assert.equal(run(5, 0).foePoints, 4); assert.equal(run(6.95, 1).foePoints, 4);
  const r = run(5, 1); assert.deepEqual([r.foeAimAt(4), r.foeAimAt(5), r.foeAimAt(6.5)], [null, 0, 1]);
});
test('突撃は1本に1回で、早くすれ違い、揺れが増え、当てれば1点増える', () => {
  const r = new Run(SQ, 7); while (r.t < 3) r.step(); assert.ok(r.dash()); assert.ok(!r.dash());
  assert.ok(r.meet < 6.6 && r.meet > 5); while (!r.result) r.step();
  assert.ok(Math.abs(r.dist(r.meet) + distance(r.meet) - r.total) < 0.01);
  const late = new Run(SQ, 7); while (late.t < 5.2) late.step(); assert.ok(!late.dash());
});
test('太い槍は1点多く、盾以外では折れない', () => {
  const f = SQ, hold = 2.45, res = (l, k) => play(7 - 2.95, 7 - 2.95 + hold + k, 7, f, l).result;
  for (let k = -0.5; k < 0.4; k += 0.01) { const r = res(CFG.lances[2], k); assert.ok(r.points === 0 || r.points === 4, `${r.zone} ${r.points}`); if (r.zone === 'unbroken') assert.equal(r.points, 0); }
});
