// 撮った画面に各言語のひとことを載せ、ストアの大きさにそろえる
// 使い方：node tools/store/compose.cjs <撮った画面の場所> <文言の場所>
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const [,, raw, texts, only] = process.argv, ROOT = path.join(__dirname, '../../docs/store/play');
const CODE = { 'ja-JP': 'ja', 'en-US': 'en', 'es-ES': 'es', 'pt-BR': 'pt', 'de-DE': 'de', 'fr-FR': 'fr', 'it-IT': 'it', 'ko-KR': 'ko', 'zh-TW': 'zh-TW', id: 'id', 'ru-RU': 'ru', vi: 'vi', 'tr-TR': 'tr', th: 'th', ar: 'ar', 'hi-IN': 'hi', 'bn-BD': 'bn', ur: 'ur', sw: 'sw', 'ta-IN': 'ta' };
const NAMES = ['charge', 'shatter', 'opponent', 'ring', 'crest', 'result'];
const FONT = '"Hiragino Mincho ProN","Noto Serif JP","Noto Serif CJK JP",Georgia,"Noto Serif",serif';
const data = (f) => `data:image/png;base64,${fs.readFileSync(f).toString('base64')}`, esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1080, height: 1920 } }), icon = data(path.join(ROOT, 'icon-512.png')), bg = data(path.join(ROOT, '../feature-base.png'));
  // 枠からはみ出さない一番大きい文字にする
  const fit = () => p.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode())); const o = []; for (const e of document.querySelectorAll('[data-max]')) { let s = +e.dataset.max; const box = e.parentElement; for (; s > 20; s -= 2) { e.style.fontSize = s + 'px'; if (e.scrollWidth <= box.clientWidth && e.offsetHeight <= +e.dataset.h) break; } o.push(s); } return o; });
  for (const [code, l] of Object.entries(CODE)) {
    if (only && !only.split(',').includes(code)) continue;
    const f = path.join(texts, code + '.json'); if (!fs.existsSync(f)) { console.log(code, '文言なし'); continue; }
    const T = JSON.parse(fs.readFileSync(f)), dir = ['ar', 'ur'].includes(l) ? 'rtl' : 'ltr', out = path.join(ROOT, code, 'screenshots'), sizes = []; fs.mkdirSync(out, { recursive: true });
    await p.setViewportSize({ width: 1080, height: 1920 });
    for (let i = 0; i < 6; i++) {
      await p.setContent(`<html lang="${l}" dir="${dir}"><body style="margin:0;background:#16343a;font-family:${FONT.replace(/"/g, "'")}"><div style="height:254px;border-bottom:6px solid #e6b23c;margin:0 50px;border:0;display:grid;place-items:center;text-align:center;overflow:hidden"><div data-max="84" data-h="225" style="color:#fff9ea;font-weight:800;line-height:1.28;white-space:pre">${esc(T.caps[i])}</div></div><div style="height:6px;background:#e6b23c"></div><img src="${data(`${raw}/${l}-${i + 1}.png`)}" style="display:block;width:1080px;height:1660px"></body></html>`);
      sizes.push(...await fit()); await p.screenshot({ path: `${out}/${i + 1}-${NAMES[i]}.jpg`, type: 'jpeg', quality: 85 });
    }
    await p.setViewportSize({ width: 1024, height: 500 });
    await p.setContent(`<html lang="${l}" dir="${dir}"><body style="margin:0;font-family:${FONT.replace(/"/g, "'")};background:url(${bg}) center/cover"><div style="position:absolute;inset:0;background:linear-gradient(#0c1f2300 30%,#0c1f23e6 74%)"></div><div style="position:absolute;left:90px;right:90px;bottom:34px;display:flex;gap:26px;align-items:center"><img src="${icon}" style="width:138px;height:138px;border-radius:28px;border:3px solid #e6b23c"><div style="flex:1;min-width:0;color:#fff9ea;text-shadow:0 2px 6px #000"><div data-max="60" data-h="80" style="font-weight:800;line-height:1.3;white-space:nowrap;width:max-content">${esc(T.title)}</div><div data-max="34" data-h="54" style="font-weight:700;line-height:1.4;white-space:nowrap;width:max-content;color:#ffd77a">${esc(T.tag)}</div></div></div></body></html>`);
    sizes.push(...await fit()); await p.screenshot({ path: path.join(ROOT, code, 'feature-graphic.png') });
    console.log(code, sizes.join(' '));
  }
  await b.close();
})();
