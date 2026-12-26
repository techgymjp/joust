// 音はすべてその場で合成する。始まる前に全部の波形を作り終える
import { renderMusic } from './music.js';
let ctx, out, buf = {}, wind, bgm, bgmLevel = 0, on = true;
const RATE = 24000;
try { on = localStorage.getItem('joust.sound') !== '0'; } catch { /* 使えない端末 */ }

const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) / d));
function lp(k) { let y = 0; return (x) => (y += (x - y) * k); }
const N = () => Math.random() * 2 - 1;
const RECIPES = {
  hoof: [0.22, () => { const f = lp(0.12); return (t) => Math.sin(2 * Math.PI * (58 * t + 2.2 * (1 - Math.exp(-t * 30)))) * env(t, 0.002, 0.05) + f(N()) * env(t, 0.001, 0.025) * 1.6; }],
  armor: [0.3, () => { const F = [2130, 3170, 4310, 5230]; return (t) => F.reduce((s, f, i) => s + Math.sin(2 * Math.PI * f * t) * env(t - i * 0.02 > 0 ? t - i * 0.02 : 9, 0.001, 0.03), 0) * 0.25; }],
  breath: [0.75, () => { const a = lp(0.25), b = lp(0.05); return (t) => { const n = a(N()); return (n - b(n)) * Math.sin(Math.min(1, t / 0.7) * Math.PI) ** 2; }; }],
  crack: [1.1, () => {
    const a = lp(0.6), b = lp(0.18), snaps = [0, 0.018, 0.035, 0.07, 0.11, 0.17, 0.24, 0.33].map((s, i) => [s, 1 / (1 + i * 0.45)]);
    return (t) => { let s = 0; const n = a(N()); for (const [o, g] of snaps) if (t >= o) s += n * g * Math.exp(-(t - o) / 0.014); return s * 1.5 + b(n) * Math.exp(-t / 0.09) * 1.6 + Math.sin(2 * Math.PI * (70 * t + 3 * (1 - Math.exp(-t * 25)))) * Math.exp(-t / 0.13) * 1.1 + Math.sin(2 * Math.PI * 910 * t) * Math.exp(-t / 0.03) * 0.4; };
  }],
  clank: [0.6, () => (t) => [523, 1187, 1873, 2711].reduce((s, f, i) => s + Math.sin(2 * Math.PI * f * t) * Math.exp(-t / (0.13 - i * 0.02)), 0) * 0.28],
  thunk: [0.35, () => { const f = lp(0.15); return (t) => Math.sin(2 * Math.PI * 140 * t) * Math.exp(-t / 0.06) + f(N()) * Math.exp(-t / 0.03) * 2; }],
  whoosh: [0.6, () => { const a = lp(0.2), b = lp(0.03); return (t) => { const n = a(N()); return (n - b(n)) * Math.sin(Math.min(1, t / 0.55) * Math.PI) ** 2 * 1.4; }; }],
  cheer: [2.6, () => { const a = lp(0.3), b = lp(0.06); return (t) => { const n = a(N()); return (n - b(n)) * Math.min(1, t / 0.25) * Math.min(1, (2.6 - t) / 1.6) * (0.75 + 0.25 * Math.sin(t * 37) * Math.sin(t * 23)) * 1.3; }; }],
  horn: [1.1, () => { let ph = 0; const f = lp(0.35); return (t) => { const hz = t < 0.2 ? 293.7 : t < 0.4 ? 293.7 : 440, k = t < 0.2 ? t : t < 0.4 ? t - 0.2 : t - 0.4; ph += hz / RATE; return f(((ph % 1) * 2 - 1) * Math.min(1, k / 0.02) * (t < 0.4 ? Math.max(0, 1 - k / 0.2) ** 0.4 : Math.max(0, 1 - k / 0.7))) * 0.5; }; }],
  rain: [3, () => { const a = lp(0.5), b = lp(0.08); let d = 0; return (t) => { const n = N(), h = a(n) - b(n); d = Math.random() < 0.004 ? 1 : d * 0.985; return (h * 0.5 + h * d * 1.1) * Math.min(1, t * 6, (3 - t) * 6); }; }],
  wind: [3, () => { const a = lp(0.04); return (t) => a(N()) * 1.6 * Math.min(1, t * 5, (3 - t) * 5) ; }],
};

export async function loadAudio(progress) {
  const AC = window.AudioContext || window.webkitAudioContext;
  const names = Object.keys(RECIPES);
  if (!AC) return progress(1);
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
  out = ctx.createGain(); out.gain.value = on ? 0.9 : 0; out.connect(comp);
  for (let i = 0; i < names.length; i++) {
    const [len, make] = RECIPES[names[i]], b = ctx.createBuffer(1, Math.ceil(len * RATE), RATE), d = b.getChannelData(0), f = make();
    for (let k = 0; k < d.length; k++) d[k] = f(k / RATE);
    buf[names[i]] = b; progress((i + 1) / names.length * 0.5);
    await new Promise((r) => setTimeout(r)); // 画面を固めない
  }
  const m = await renderMusic(RATE, (v) => progress(0.5 + v * 0.5));
  buf.music = ctx.createBuffer(1, m.length, RATE); buf.music.getChannelData(0).set(m);
}
// 一時停止や広告の間は、音をすべて止める
let held = false;
export function hold(v) { held = v; if (ctx) (v ? ctx.suspend() : ctx.resume()).catch(() => {}); }
export function unlock() { if (!held && ctx && ctx.state !== 'running') ctx.resume().then(() => setMusic(bgmLevel)).catch(() => {}); }
// BGM。音量だけを場面で変え、曲は止めずに流し続ける
export function setMusic(v, slow = 0.4) {
  bgmLevel = v;
  if (!ctx || ctx.state !== 'running') return;
  if (!bgm) { const s = ctx.createBufferSource(); s.buffer = buf.music; s.loop = true; bgm = ctx.createGain(); bgm.gain.value = 0; s.connect(bgm); bgm.connect(out); s.start(); }
  bgm.gain.setTargetAtTime(v, ctx.currentTime, slow);
}
export function play(name, gain = 1, rate = 1, pan = 0) {
  if (!ctx || !on || ctx.state !== 'running') return;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[name]; s.playbackRate.value = rate; g.gain.value = gain;
  s.connect(g);
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(out); } else g.connect(out);
  s.start();
}
// 風。すれ違う直前には消して、ひづめだけを残す
export function setWind(v) {
  if (!ctx || ctx.state !== 'running') return;
  if (!wind) { const s = ctx.createBufferSource(); s.buffer = buf.wind; s.loop = true; const g = ctx.createGain(); g.gain.value = 0; s.connect(g); g.connect(out); s.start(); wind = g; }
  wind.gain.setTargetAtTime(v, ctx.currentTime, 0.12);
}
// 雨の音。雨の城でだけ鳴らす
export function setRain(v) {
  if (!ctx || ctx.state !== 'running' || (!wet && !v)) return;
  if (!wet) { const s = ctx.createBufferSource(); s.buffer = buf.rain; s.loop = true; wet = ctx.createGain(); wet.gain.value = 0; s.connect(wet); wet.connect(out); s.start(); }
  wet.gain.setTargetAtTime(v, ctx.currentTime, 0.3);
}
let wet;
export const soundOn = () => on;
export function setSound(v) { on = v; if (out) out.gain.value = v ? 0.9 : 0; try { localStorage.setItem('joust.sound', v ? '1' : '0'); } catch { /* 使えない端末 */ } }
document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (!held) ctx.resume().catch(() => {}); });
