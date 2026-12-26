import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../src/match.js';
import { CFG } from '../src/config.js';

test('3本の合計で勝敗が決まる', () => {
  const m = new Match(0, 0); // 相手は 2,0,3
  m.add(3); m.add(0); assert.ok(!m.over); m.add(3);
  assert.deepEqual([m.me, m.them, m.over, m.won, m.tied], [6, 5, true, true, false]);
});
test('同点なら、差がつくまで続く', () => {
  const m = new Match(0, 0); m.add(3); m.add(0); m.add(2);
  assert.ok(m.tied && !m.over); m.add(1); assert.ok(m.tied && !m.over); m.add(0);
  assert.ok(m.over && !m.won); assert.equal(m.bout, 5);
});
test('後の相手ほど点が高く、盾が小さい', () => {
  const sum = (a) => a.reduce((x, y) => x + y, 0), avg = CFG.foes.map((f) => sum(f.scores.map(sum)) / f.scores.length);
  assert.ok(avg[0] < avg[1] && avg[1] < avg[2]);
  for (const f of CFG.foes) for (const s of f.scores) { assert.equal(s.length, CFG.bouts); assert.ok(sum(s) < 9); }
  assert.ok(CFG.foes[0].shieldHalf > CFG.foes[1].shieldHalf && CFG.foes[1].shieldHalf > CFG.foes[2].shieldHalf);
});
