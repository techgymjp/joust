// アプリ（Android）と Web 版に使うファイルを www/ にまとめる。アプリ用は --app を付ける。
// GitHub Pages は main の / をそのまま公開しているので、これを使わない
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..'), out = path.join(root, 'www'), app = process.argv.includes('--app');
fs.rmSync(out, { recursive: true, force: true });
for (const f of ['index.html', 'style.css', 'src', 'assets', 'vendor']) fs.cpSync(path.join(root, f), path.join(out, f), { recursive: true });

const mode = process.env.ADMOB_MODE === 'production' ? 'production' : 'test'; // 本番の広告は、Google Play 用だけ
const version = process.env.VERSION_CODE ? `v${process.env.VERSION_NAME || JSON.parse(fs.readFileSync(path.join(root, 'package.json'))).version} (build ${process.env.VERSION_CODE})` : 'dev';
const edit = (f, fn) => { const p = path.join(out, f), a = fs.readFileSync(p, 'utf8'), b = fn(a); if (a === b) throw new Error(`${f}: 書き換える所がない`); fs.writeFileSync(p, b); };
edit('index.html', (s) => s.replace('<head>', `<head>\n<script>window.AD_MODE = '${mode}'; window.APP_VERSION = '${version}';</script>`));
if (app) { // 画面に出ない確認用の仕組みは、アプリに入れない
  edit('src/main.js', (s) => s.replace(/\/\/ @web-only-start[\s\S]*?\/\/ @web-only-end\n?/, ''));
  edit('src/main.js', (s) => s.split('\n').filter((l) => !l.includes('@web-only')).join('\n'));
  fs.rmSync(path.join(out, 'assets/og.jpg'), { force: true });
}
console.log(`www/ を作成（${app ? 'アプリ' : 'Web'}、広告 ${mode}、${version}）`);
