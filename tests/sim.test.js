import test from 'node:test';
import assert from 'node:assert/strict';
import { Run, judge, bounce, strides } from '../src/sim.js';
import { CFG } from '../src/config.js';

function play(from, to, meet = 7) {
  const r = new Run(meet);
  while (!r.result) { r.pressed = r.t >= from && r.t < to; r.step(); }
  return r;
}
// 揺れなしで盾の中心に止まる、離す時刻
const stopFor = (from) => {
  let best = 0, bd = 9;
  for (let h = 2; h < 3.2; h += 0.01) {
    const r = new Run(9); r.pressed = true;
    while (r.t < 6) { r.pressed = r.t >= 1 && r.t < 1 + h; r.step(); }
    const d = Math.abs(r.steadyY() - CFG.target.shieldY);
    if (d < bd) { bd = d; best = h; }
  }
  return from + best;
};

test('槍は上へ戻らない。離しても少し余分に下がる', () => {
  const r = new Run(7); let prev = r.deg, atRelease;
  while (!r.result) {
    r.pressed = r.t > 1 && r.t < 2; if (r.t < 2) atRelease = r.deg;
    r.step(); assert.ok(r.deg <= prev); prev = r.deg;
  }
  const extra = atRelease - r.deg;
  assert.ok(extra > 1 && extra < 6, `余分 ${extra}`);
});
test('理由が操作と合う', () => {
  assert.equal(play(99, 99).result.why, 'none');
  assert.equal(play(5.5, 99).result.why, 'late');
  assert.equal(play(3, 4).result.why, 'high');
  assert.equal(play(4.0, 99).result.why, 'early');
  assert.equal(play(1, 3.95).result.why, 'low');
});
test('ちょうどよく始めて止めれば、どの間合いでも盾に当たる', () => {
  for (let m = CFG.run.meetMin; m <= CFG.run.meetMax; m += 0.05) {
    const start = m - 3.2;
    assert.equal(play(start, stopFor(start), m).result.points, 3);
  }
});
test('早く下ろしすぎると疲れて、揺れで外すことがある', () => {
  let miss = 0, n = 0;
  for (let m = CFG.run.meetMin; m <= CFG.run.meetMax; m += 0.02) { n++; if (play(0.3, stopFor(0.3), m).result.points < 3) miss++; }
  assert.ok(miss > 0 && miss < n / 2, `${miss}/${n}`);
});
test('同じ操作なら同じ結果', () => {
  assert.equal(play(3.9, 6.6).result.d, play(3.9, 6.6).result.d);
});
test('判定の境目と揺れの幅', () => {
  assert.deepEqual([0, 0.2, 0.3, 0.45, 0.6, -0.35, -0.5].map(judge), ['perfect', 'shield', 'chest', 'arm', 'miss', 'arm', 'fence']);
  for (let i = 0; i < 100; i++) assert.ok(Math.abs(bounce(i / 100)) <= 1.02);
  assert.ok(strides(7) > 8);
});
