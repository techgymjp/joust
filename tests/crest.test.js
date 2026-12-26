import test from 'node:test';
import assert from 'node:assert/strict';
import { COLORS, DEFAULT, MARKS, PARTS, PATTERNS, apply, clean, edgeOf, optionsOf, shuffle } from '../src/crest.js';

test('こわれた保存値でも、必ず使える紋章になる', () => {
  for (const v of [null, undefined, 'x', {}, { pattern: 99, mark: -1, a: 1.5, b: '2', ink: NaN }]) assert.deepEqual(clean(v), DEFAULT);
  assert.deepEqual(clean({ pattern: 3, mark: 5, a: 2, b: 1, ink: 4, extra: 1 }), { pattern: 3, mark: 5, a: 2, b: 1, ink: 4 });
});
test('おまかせは、どの項目も選べる範囲に収まる', () => {
  for (const r of [0, 0.5, 0.999999]) { const v = shuffle(() => r); for (const k of PARTS) assert.ok(optionsOf(k)[v[k]] !== undefined); }
});
test('印のふちは、印の色と必ず見分けられる', () => {
  const l = (h) => [1, 3, 5].reduce((s, i, k) => s + parseInt(h.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0);
  for (const c of COLORS.ink) assert.ok(Math.abs(l(c) - l(edgeOf(c))) > 60, c);
});
test('初めの紋章は、これまでの見た目の色のまま。使わないと決めた印は無い', () => {
  const V = apply({}, DEFAULT); assert.deepEqual([V.a, V.b, V.ink, V.pattern, V.mark], ['#124a58', '#d9cba6', '#b8862b', PATTERNS[0], MARKS[0]]);
  for (const n of ['cross', 'crown', 'lily', 'lion', 'eagle', 'moon']) assert.ok(!MARKS.includes(n));
});
