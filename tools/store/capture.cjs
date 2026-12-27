// ストア用の画面を、実際のゲームを動かして撮る（文字は後から compose.cjs が載せる）
// 使い方：node tools/store/capture.cjs <書き出し先> ja,en,…（先に python3 -m http.server 8123）
const { chromium } = require('playwright'), fs = require('fs');
const [,, out, langs] = process.argv, W = 432, H = 664, D = 2.5;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const l of langs.split(',')) try {
    const c = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 0.3, locale: 'en-US' });
    await c.addInitScript(() => { localStorage.setItem('joust.crest', '{"pattern":5,"mark":1,"a":1,"b":0,"ink":0}'); localStorage.setItem('joust.ring', '24'); });
    const p = await c.newPage(); p.setDefaultTimeout(60000); p.on('pageerror', (e) => console.log(l, 'ERR', e.message));
    await p.route((u) => u.hostname !== 'localhost', (r) => { console.log(l, '外部通信', r.request().url()); r.abort(); });
    const d = await c.newCDPSession(p), scale = async (s) => { await d.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: s, mobile: false }); await p.evaluate((s) => __joust.sharp(s), s); };
    const shot = async (n) => { const r = await d.send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(`${out}/${l}-${n}.png`, Buffer.from(r.data, 'base64')); };
    const css = (s) => p.addStyleTag({ content: s });
    await p.goto(`http://localhost:8123/?test&foe=3&lang=${l}`); await p.waitForSelector('#title:not([hidden])');
    await css('#call,#hint,#flash{display:none!important}');
    // 紋章作りと相手選び（止まった画面）
    await p.click('#crest-open'); await p.click('[data-tab=mark]'); await scale(D); await p.waitForTimeout(2500); await shot(5);
    await p.click('#c-done'); await p.click('#start'); await p.waitForTimeout(1800); await shot(3); await scale(0.3);
    // 1本走る：少し低すぎる所で止める
    await p.click('#go'); await p.evaluate(() => new Promise((k) => { const J = __joust, L = J.CFG.lance, r = J.run, st = r.step.bind(r); r.step = () => { r.pressed = r.t > r.meet - 2.6 && r.deg - r.vel * L.overrun > 2.2; r.setGuard(r.aim.side); st(); }; k(); }));
    await p.waitForSelector('#result:not([hidden])', { timeout: 90000 }); await scale(D); await p.waitForTimeout(2500); await shot(6);
    // 走っている所と、槍が砕けた瞬間（相手は同じ赤い羽根の騎士）
    await p.evaluate(() => { document.getElementById('result').hidden = true; __joust.still('rider', -0.75, 1.9, false, 2, -1, -1, 0); }); await css('#stop{visibility:visible}'); await p.waitForTimeout(800); await shot(1);
    await p.evaluate(() => __joust.still('side', 0.12, 1.86, true, 0, 1, 1, 0)); await css('#hud,#stop,#dash{display:none!important}'); await p.waitForTimeout(800); await shot(2);
    // 輪とり
    await scale(0.3); await p.goto(`http://localhost:8123/?test&lang=${l}&r`); await p.waitForSelector('#title:not([hidden])'); await css('#call,#hint,#pause{display:none!important}');
    await p.evaluate(() => { const J = __joust, L = J.CFG.lance; let last; setInterval(() => { const r = J.run; if (!r?.ring || r === last) return; last = r; const st = r.step.bind(r); r.step = () => { const o = r.next; if (o) { r.setGuard(o.side); r.pressed = r.t > 1 && r.deg - r.vel * L.overrun > o.deg; } else r.pressed = false; st(); }; }, 3); });
    await p.click('#ring'); await p.click('#go');
    await p.evaluate(() => new Promise((k) => { const f = () => { const r = __joust.run, g = __joust.game; if (g?.score >= 2 && r.next && r.next.at - r.dist(r.t) < 9) { dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' })); k(); } else setTimeout(f, 4); }; f(); }));
    await scale(D); await p.evaluate((s) => __joust.shoot(s), D);
    const url = await p.evaluate(() => { const c = document.querySelector('canvas'); __joust.shoot(2.5); return c.toDataURL('image/png'); });
    await p.evaluate((u) => { const i = new Image(); i.src = u; i.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:0'; document.querySelector('canvas').after(i); return i.decode(); }, url); await shot(4);
    console.log(l, '6枚'); await c.close();
  } catch (e) { console.log(l, 'FAIL', e.message.slice(0, 200)); }
  await b.close();
})();
