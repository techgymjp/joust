import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, dailyMatch, rand } from '../src/match.js';
import { CFG } from '../src/config.js';

const bout = (points, foePoints) => ({ result: { points }, foePoints, parried: false });
test('3本の合計で勝敗が決まる', () => {
  const m = new Match(0, 1); m.add(bout(3, 2)); m.add(bout(0, 0)); assert.ok(!m.over); m.add(bout(3, 3));
  assert.deepEqual([m.me, m.them, m.over, m.won, m.tied], [6, 5, true, true, false]);
});
test('同点なら、差がつくまで続く', () => {
  const m = new Match(0, 1); m.add(bout(3, 2)); m.add(bout(0, 1)); m.add(bout(0, 0));
  assert.ok(m.tied && !m.over); m.add(bout(1, 1)); assert.ok(m.tied && !m.over); m.add(bout(0, 2));
  assert.ok(m.over && !m.won); assert.equal(m.bout, 5);
});
test('どの相手にも、完璧に戦えば勝てる。だまし討ちの偽の狙いは、本当の狙いと必ず違う', () => {
  for (const [i, f] of CFG.foes.entries()) {
    assert.equal(f.scores.length, CFG.bouts); assert.ok(f.scores.reduce((a, s) => a + s[1], 0) < CFG.bouts * CFG.points.shield, f.id);
    for (const [bad, ok] of f.scores) assert.ok(bad > ok);
    for (let s = 0; s < 300; s++) { const a = new Match(i, s).next(CFG.lances[1]).aim; assert.ok([-1, 0, 1].includes(a.side)); assert.ok(a.fake === null || ([-1, 0, 1].includes(a.fake) && a.fake !== a.side)); }
  }
});
test('今日の相手は日付だけで決まり、5日で一巡する', () => {
  const a = dailyMatch(20261226), b = dailyMatch(20261226);
  assert.deepEqual([a.index, a.next().meet, a.next().aim], [b.index, b.next().meet, b.next().aim]);
  const seen = new Set(), base = Date.UTC(2026, 0, 1); let k = 0; while ((base / 864e5 + k) % 5) k++;
  for (let i = 0; i < 5; i++) { const d = new Date(base + (k + i) * 864e5); seen.add(dailyMatch(d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate()).index); }
  assert.equal(seen.size, 5);
  for (let i = 0; i < 200; i++) { const r = rand(20260101 + i, 1); assert.ok(r >= 0 && r < 1); }
});
