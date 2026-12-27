// 言語ごとの文言（tools/store/texts/）から、Google Play に登録する形を作る
import fs from 'node:fs';
const dir = new URL('./texts/', import.meta.url), out = new URL('../../docs/store/', import.meta.url), L = {}, N = {};
for (const f of fs.readdirSync(dir).sort()) {
  const c = f.replace('.json', ''), t = JSON.parse(fs.readFileSync(new URL(f, dir)));
  for (const [k, max] of [['title', 30], ['short', 80], ['full', 4000], ['notes', 500]]) if (!t[k] || [...t[k]].length > max) throw new Error(`${c} ${k}: ${t[k]?.length}`);
  L[c] = { title: t.title, short: t.short, full: t.full }; N[c] = t.notes;
}
fs.writeFileSync(new URL('listings/listings.json', out), JSON.stringify(L, null, 1) + '\n'); fs.writeFileSync(new URL('release-notes.json', out), JSON.stringify(N, null, 1) + '\n');
console.log(Object.keys(L).length, '言語');
