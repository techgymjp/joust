import test from 'node:test';
import assert from 'node:assert/strict';
import { DICT, LANGS, matchLang } from '../src/lang.js';
test('20言語がそろい、差し込み位置も同じ', () => {
  assert.equal(LANGS.length, 20);
  for (const [l] of LANGS) {
    for (const [k, v] of Object.entries(DICT[l])) {
      assert.ok(v, `${l}.${k}`);
      const ph = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
      assert.equal(ph(v), ph(DICT.en[k]), `${l}.${k}`);
    }
  }
  assert.equal(new Set(LANGS.map(([l]) => DICT[l].title)).size, 20);
  assert.equal(matchLang('zh-Hans-CN'), 'zh-TW'); assert.equal(matchLang('pt-BR'), 'pt'); assert.equal(matchLang('xx'), null);
});
