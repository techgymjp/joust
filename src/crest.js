// 紋章作り：模様・印・色の組み合わせと、その描き方。見た目だけで、強さには関わらない。
// 十字・王冠・ゆり・獅子・鷲・三日月は、実在の紋章や標章に近いので入れない。
export const PATTERNS = ['stripes', 'halves', 'quarters', 'bars', 'bend', 'chevron', 'checks', 'border'];
export const MARKS = ['diamond', 'sun', 'star', 'leaf', 'acorn', 'fish', 'snail', 'horseshoe', 'bell', 'owl'];
export const COLORS = {
  a: ['#124a58', '#9c2417', '#2f5a2c', '#1f3566', '#4b2450', '#1d1b1e', '#a8501c'], // 地の色
  b: ['#d9cba6', '#c98f2c', '#b9bec4', '#86aebd', '#c98a86'],                       // 合わせる色
  ink: ['#b8862b', '#e6dcc0', '#17130f', '#a3281a', '#1f3566'],                     // 印の色
};
const LIST = { pattern: PATTERNS, mark: MARKS, ...COLORS };
export const PARTS = Object.keys(LIST);
export const optionsOf = (part) => LIST[part];
export const DEFAULT = { pattern: 0, mark: 0, a: 0, b: 0, ink: 0 };

// 保存した値がこわれていたり、古かったりしても、必ず使える形にする
export function clean(v) {
  return Object.fromEntries(PARTS.map((k) => [k, Number.isInteger(v?.[k]) && v[k] >= 0 && v[k] < LIST[k].length ? v[k] : DEFAULT[k]]));
}
export const shuffle = (rnd = Math.random) => clean(Object.fromEntries(PARTS.map((k) => [k, Math.floor(rnd() * LIST[k].length)])));

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const light = (h) => { const [r, g, b] = rgb(h); return (r * 0.3 + g * 0.59 + b * 0.11) / 255; };
// 印のふち。どの地の色に置いても形が読めるよう、印と明るさの離れた色にする
export const edgeOf = (ink) => (light(ink) > 0.36 ? '#15110d' : '#efe5c9');
export function apply(livery, crest) {
  const c = clean(crest);
  livery.pattern = PATTERNS[c.pattern]; livery.mark = MARKS[c.mark];
  for (const k of ['a', 'b', 'ink']) livery[k] = COLORS[k][c[k]];
  livery.dark = '#' + rgb(livery.a).map((v) => Math.round(v * 0.45).toString(16).padStart(2, '0')).join('');
  livery.edge = c.ink === 0 && c.a === 0 ? livery.dark : edgeOf(livery.ink);
  return livery;
}

// 地の模様を S 四方に描く。cloth は、くり返して並べる布のとき
export function field(c, S, V, cloth) {
  const box = (x, y, w, h) => c.fillRect(x * S, y * S, w * S, h * S), poly = (...p) => { c.beginPath(); p.forEach(([x, y]) => c.lineTo(x * S, y * S)); c.fill(); };
  c.fillStyle = V.a; box(0, 0, 1, 1); c.fillStyle = V.b;
  const n = cloth ? 1 : 2;
  switch (V.pattern || 'stripes') {
    case 'stripes': for (let i = 0; i < n; i++) box((i + (cloth ? 0.5 : 0)) / n, 0, 0.5 / n, 1); break;
    case 'halves': box(0.5, 0, 0.5, 1); break;
    case 'quarters': box(0.5, 0, 0.5, 0.5); box(0, 0.5, 0.5, 0.5); break;
    case 'bars': for (let i = 0; i < 2; i++) box(0, i / 2 + 0.25, 1, 0.25); break;
    case 'bend': for (let i = -1; i < 2; i++) poly([0, i + 1], [1, i], [1, i + 0.5], [0, i + 1.5]); break;
    case 'chevron': for (let i = -1; i < 3; i++) poly([0, i / 2 + 0.5], [0.5, i / 2 + 0.12], [1, i / 2 + 0.5], [1, i / 2 + 0.75], [0.5, i / 2 + 0.37], [0, i / 2 + 0.75]); break;
    case 'checks': for (let i = 0; i < 4; i++) for (let j = i % 2; j < 4; j += 2) box(j / 4, i / 4, 0.25, 0.25); break;
    case 'border': if (cloth) { box(0, 0, 1, 0.07); box(0, 0.5, 1, 0.07); } else { box(0, 0, 1, 0.17); box(0, 0, 0.15, 1); box(0.85, 0, 0.15, 1); poly([0, 0.45], [0.15, 0.5], [0.5, 0.86], [0.85, 0.5], [1, 0.45], [1, 1], [0, 1]); } break;
  }
}

// 印。-1〜1 の枠に描く。body は塗る形、cut はふちの色で入れる線や穴
const P = (f) => { const p = new Path2D(); f(p); return p; };
const spikes = (n, r, off = 0) => P((p) => { for (let i = 0; i < n * 2; i++) { const a = (i / n + off) * Math.PI - Math.PI / 2, k = i % 2 ? r : 1; p.lineTo(Math.cos(a) * k, Math.sin(a) * k); } p.closePath(); });
const ring = (x, y, r) => P((p) => p.arc(x, y, r, 0, 7));
const lines = (...l) => P((p) => l.forEach((s) => s.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)))));
const dia = (k) => P((p) => { p.moveTo(0, -k); p.lineTo(0.85 * k, 0); p.lineTo(0, k); p.lineTo(-0.85 * k, 0); p.closePath(); });
const SHAPES = {
  diamond: () => ({ body: dia(1), hole: dia(0.76), top: dia(0.44) }),
  sun: () => ({ body: spikes(12, 0.66), cut: ring(0, 0, 0.44) }),
  star: () => ({ body: spikes(7, 0.52), hole: ring(0, 0, 0.16) }),
  leaf: () => ({ body: P((p) => { p.moveTo(0, -1); p.bezierCurveTo(0.95, -0.55, 0.85, 0.45, 0.06, 0.62); p.lineTo(0.06, 1); p.lineTo(-0.06, 1); p.lineTo(-0.06, 0.62); p.bezierCurveTo(-0.85, 0.45, -0.95, -0.55, 0, -1); }), cut: lines([[0, -0.6], [0, 0.6]], [[0, -0.1], [0.38, -0.36]], [[0, -0.1], [-0.38, -0.36]], [[0, 0.26], [0.42, 0]], [[0, 0.26], [-0.42, 0]]) }),
  acorn: () => ({ body: P((p) => { p.moveTo(-0.09, -1); p.lineTo(0.09, -1); p.lineTo(0.09, -0.72); p.bezierCurveTo(0.55, -0.72, 0.8, -0.45, 0.8, -0.12); p.lineTo(0.62, -0.08); p.bezierCurveTo(0.66, 0.45, 0.3, 0.75, 0, 1); p.bezierCurveTo(-0.3, 0.75, -0.66, 0.45, -0.62, -0.08); p.lineTo(-0.8, -0.12); p.bezierCurveTo(-0.8, -0.45, -0.55, -0.72, -0.09, -0.72); p.closePath(); }), cut: lines([[-0.62, -0.1], [0.62, -0.1]], [[-0.4, -0.52], [-0.18, -0.24]], [[0, -0.55], [0.2, -0.24]], [[0.36, -0.5], [0.5, -0.24]], [[-0.18, -0.52], [-0.42, -0.24]], [[0.2, -0.52], [0, -0.24]]) }),
  fish: () => ({ body: P((p) => { p.moveTo(-1, 0); p.bezierCurveTo(-0.6, -0.62, 0.15, -0.6, 0.5, -0.1); p.lineTo(1, -0.5); p.lineTo(0.86, 0); p.lineTo(1, 0.5); p.lineTo(0.5, 0.1); p.bezierCurveTo(0.15, 0.6, -0.6, 0.62, -1, 0); p.closePath(); }), hole: ring(-0.62, -0.08, 0.08), cut: P((p) => { p.moveTo(-0.38, -0.3); p.quadraticCurveTo(-0.2, 0, -0.38, 0.3); for (const x of [-0.1, 0.16]) { p.moveTo(x, -0.2); p.quadraticCurveTo(x + 0.12, 0, x, 0.2); } }) }),
  snail: () => ({ body: P((p) => { p.moveTo(-1, 0.72); p.lineTo(0.72, 0.72); p.bezierCurveTo(0.98, 0.5, 0.86, 0.1, 0.94, -0.12); p.lineTo(1, -0.5); p.lineTo(0.86, -0.5); p.lineTo(0.78, -0.2); p.lineTo(0.66, -0.52); p.lineTo(0.53, -0.46); p.lineTo(0.62, -0.08); p.bezierCurveTo(0.56, 0.1, 0.62, 0.22, 0.46, 0.3); p.arc(-0.14, -0.06, 0.66, 0.6, 2.4, true); p.closePath(); }), cut: P((p) => { for (let i = 0; i <= 44; i++) { const a = i * 0.3, r = 0.5 * (1 - i / 50); p.lineTo(-0.14 + Math.cos(a + 0.8) * r, -0.06 + Math.sin(a + 0.8) * r); } }) }),
  horseshoe: () => ({ body: P((p) => { p.moveTo(-0.72, 0.95); p.bezierCurveTo(-0.95, 0.1, -0.95, -0.95, 0, -0.95); p.bezierCurveTo(0.95, -0.95, 0.95, 0.1, 0.72, 0.95); p.lineTo(0.34, 0.95); p.bezierCurveTo(0.55, 0.1, 0.5, -0.5, 0, -0.5); p.bezierCurveTo(-0.5, -0.5, -0.55, 0.1, -0.34, 0.95); p.closePath(); }), hole: P((p) => { for (const [x, y] of [[0, -0.73], [0.42, -0.57], [-0.42, -0.57], [0.65, -0.16], [-0.65, -0.16], [0.65, 0.3], [-0.65, 0.3]]) { p.moveTo(x, y); p.arc(x, y, 0.07, 0, 7); } }) }),
  bell: () => ({ body: P((p) => { p.moveTo(-0.14, -0.95); p.lineTo(0.14, -0.95); p.lineTo(0.16, -0.74); p.bezierCurveTo(0.68, -0.6, 0.48, 0.2, 0.86, 0.5); p.lineTo(0.86, 0.66); p.lineTo(0.24, 0.66); p.arc(0, 0.72, 0.24, 0, Math.PI); p.lineTo(-0.86, 0.66); p.lineTo(-0.86, 0.5); p.bezierCurveTo(-0.48, 0.2, -0.68, -0.6, -0.16, -0.74); p.closePath(); }), cut: lines([[-0.62, 0.36], [0.62, 0.36]], [[-0.4, -0.42], [0.4, -0.42]]) }),
  owl: () => ({ body: P((p) => { p.moveTo(-0.62, -0.95); p.quadraticCurveTo(0, -0.62, 0.62, -0.95); p.bezierCurveTo(0.78, -0.4, 0.78, 0.6, 0.3, 0.86); p.lineTo(0.24, 1); p.lineTo(-0.24, 1); p.lineTo(-0.3, 0.86); p.bezierCurveTo(-0.78, 0.6, -0.78, -0.4, -0.62, -0.95); p.closePath(); }), hole: P((p) => { for (const s of [-1, 1]) { p.moveTo(s * 0.28, -0.42); p.arc(s * 0.28, -0.42, 0.2, 0, 7); } p.moveTo(-0.09, -0.24); p.lineTo(0.09, -0.24); p.lineTo(0, -0.02); }), top: P((p) => { for (const s of [-1, 1]) { p.moveTo(s * 0.28, -0.42); p.arc(s * 0.28, -0.42, 0.08, 0, 7); } }), cut: lines([[-0.3, 0.2], [-0.15, 0.32], [0, 0.2], [0.15, 0.32], [0.3, 0.2]], [[-0.3, 0.5], [-0.15, 0.62], [0, 0.5], [0.15, 0.62], [0.3, 0.5]]) }),
};
export function mark(c, x, y, r, V) {
  const s = SHAPES[V.mark || 'diamond'](), ink = V.ink || V.gold, edge = V.edge || V.dark;
  c.save(); c.translate(x, y); c.scale(r, r); c.lineJoin = c.lineCap = 'round';
  c.strokeStyle = c.fillStyle = edge; c.lineWidth = V.mark && V.mark !== 'diamond' ? 0.2 : 0.02; c.stroke(s.body);
  c.fillStyle = ink; c.fill(s.body); c.fillStyle = edge; if (s.hole) c.fill(s.hole);
  c.lineWidth = 0.085; if (s.cut) c.stroke(s.cut);
  c.fillStyle = ink; if (s.top) c.fill(s.top);
  c.restore();
}
// 平らな盾の絵（選ぶボタンとシェア写真用）。高さ h、中心 x,y
export function badge(c, x, y, h, V, withMark = true) {
  const w = h * 0.84;
  const rim = P((p) => { p.moveTo(0, h * 0.04); p.quadraticCurveTo(w / 2, -h * 0.03, w, h * 0.04); p.lineTo(w, h * 0.45); p.quadraticCurveTo(w * 0.96, h * 0.78, w / 2, h); p.quadraticCurveTo(w * 0.04, h * 0.78, 0, h * 0.45); p.closePath(); });
  c.save(); c.translate(x - w / 2, y - h / 2);
  c.save(); c.clip(rim); c.scale(w / h, 1); field(c, h, V); c.restore();
  c.lineWidth = Math.max(1.5, h * 0.035); c.strokeStyle = V.gold; c.stroke(rim); c.restore();
  if (withMark) mark(c, x, y - h * 0.03, h * 0.27, V);
}
