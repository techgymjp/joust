import test from 'node:test';
import assert from 'node:assert/strict';
import { CFG } from '../src/config.js';
import { RingGame, RingRun, ringYaw } from '../src/ring.js';

// 次の輪の高さで止め、左右も合わせる
function play(r, wrong) {
  while (!r.result) { const o = r.next; if (o) { r.setGuard(wrong ? (o.side + 2) % 3 - 1 : o.side); r.pressed = r.t > 1 && r.deg - r.vel * CFG.lance.overrun > o.deg; } else r.pressed = false; r.step(); }
  return r;
}
test('輪は奥ほど低く、理想の操作ならどの走でも全部取れる', () => {
  for (let level = 0; level < 12; level++) for (let s = 1; s < 25; s++) {
    const r = new RingRun(level, s); r.rings.forEach((o, i) => { if (i) assert.ok(o.deg < r.rings[i - 1].deg && o.y < r.rings[i - 1].y && o.at > r.rings[i - 1].at); });
    assert.equal(play(r).rings.filter((o) => o.got).length, CFG.ring.count, `${level} ${s}`);
  }
});
test('左右が合わないと取れない。3回外すと終わる', () => {
  const g = new RingGame(3), r = play(g.next(), true);
  for (const o of r.rings) { assert.equal(o.why, 'side'); g.add(o); }
  assert.ok(g.over); assert.equal(g.misses, CFG.ring.lives); assert.equal(g.score, 0);
});
test('同じ種なら同じ輪が並ぶ。突撃した後の輪は2点', () => {
  assert.deepEqual(new RingRun(2, 9).rings, new RingRun(2, 9).rings);
  const r = new RingRun(0, 5); while (r.t < 2) r.step(); assert.ok(r.dash()); play(r); assert.ok(r.rings.some((o) => o.points === 2)); assert.ok(r.rings.every((o) => o.points !== 1));
});
test('槍の横向きは、馬の首に当たらない角度だけ', () => { for (const g of [-1, 0, 1]) assert.ok(ringYaw(g) * 180 / Math.PI >= 21.4); });
