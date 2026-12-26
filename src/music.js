// BGM「馬場の踊り」。中世の踊り（エスタンピー）風の自作曲。笛・リュート・太鼓・持続音を合成する。
// 8分音符6つで1小節、D のドリア旋法。[音, 長さ(8分)]、0 は休み
const A = [[74, 2], [76, 1], [77, 2], [76, 1], [74, 2], [72, 1], [69, 3], [72, 2], [74, 1], [76, 1], [74, 1], [72, 1], [74, 5], [0, 1]];
const A2 = [[74, 2], [76, 1], [77, 2], [79, 1], [81, 2], [79, 1], [77, 3], [76, 1], [77, 1], [76, 1], [74, 2], [72, 1], [74, 5], [0, 1]];
const B = [[81, 3], [81, 2], [79, 1], [77, 1], [79, 1], [81, 1], [79, 3], [77, 2], [76, 1], [77, 2], [79, 1], [76, 5], [0, 1]];
const B2 = [[81, 2], [83, 1], [84, 2], [83, 1], [81, 1], [79, 1], [77, 1], [79, 3], [77, 1], [76, 1], [74, 1], [72, 2], [76, 1], [74, 5], [0, 1]];
const TUNE = [A, A2, B, B2];
const CHORDS = [ // 小節ごとの低音と和音
  [50, 57, 62], [50, 57, 62], [48, 55, 64], [50, 57, 62], [50, 57, 62], [53, 57, 65], [48, 55, 64], [50, 57, 62],
  [53, 60, 65], [48, 55, 64], [53, 60, 65], [45, 57, 64], [53, 60, 65], [48, 55, 64], [48, 55, 64], [50, 57, 62]];
const EIGHTH = 0.205, BARS = CHORDS.length;
export const MUSIC_LENGTH = EIGHTH * 6 * BARS * 2; // 2周目は太鼓と笛を重ねる
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

export async function renderMusic(rate, progress) {
  const n = Math.round(MUSIC_LENGTH * rate), out = new Float32Array(n);
  // 終わりからはみ出た響きは頭へ回すので、つなぎ目が切れない
  const put = (t, len, f) => { const s = Math.round(t * rate), m = Math.floor(len * rate); for (let i = 0; i < m; i++) out[(s + i) % n] += f(i / rate, i); };
  const flute = (t, note, len, g) => {
    const f = hz(note), d = len * 0.94; let ph = 0, br = 0;
    put(t, d + 0.09, (x) => {
      const vib = Math.min(1, Math.max(0, x - 0.18) * 5) * 0.004 * Math.sin(x * 33);
      ph += 2 * Math.PI * f * (1 + vib - 0.012 * Math.exp(-x * 60)) / rate; br += ((Math.random() * 2 - 1) - br) * 0.35;
      const e = Math.min(1, x / 0.028) * (x > d ? Math.max(0, 1 - (x - d) / 0.09) : 1) * (0.86 + 0.14 * Math.exp(-x * 7));
      return e * g * (Math.sin(ph) + 0.16 * Math.sin(2 * ph) + 0.09 * Math.sin(3 * ph) + br * (0.05 + 0.3 * Math.exp(-x * 45)));
    });
  };
  const pluck = (t, note, g) => {
    const N = Math.round(rate / hz(note)), b = new Float32Array(N); let lp = 0, k = 0;
    for (let i = 0; i < N; i++) { lp += ((Math.random() * 2 - 1) - lp) * 0.5; b[i] = lp; }
    put(t, 1.1, (x) => { const v = b[k], w = b[(k + 1) % N]; b[k] = (v + w) * 0.4975; k = (k + 1) % N; return v * g * Math.min(1, (1.1 - x) * 6); });
  };
  const drum = (t, g, low) => { let l = 0; put(t, low ? 0.32 : 0.12, (x) => { l += ((Math.random() * 2 - 1) - l) * (low ? 0.12 : 0.5); return g * (Math.sin(2 * Math.PI * ((low ? 78 : 190) * x + 1.4 * (1 - Math.exp(-x * 35)))) * Math.exp(-x * (low ? 13 : 38)) + l * Math.exp(-x * 60) * 0.8); }); };
  const jingle = (t, g) => { let p = 0; put(t, 0.14, (x) => { const r = Math.random() * 2 - 1, h = r - p; p = r; return h * g * Math.exp(-x * 32); }); };
  const rest = () => new Promise((r) => setTimeout(r));
  for (let lap = 0; lap < 2; lap++) {
    const off = lap * BARS * 6 * EIGHTH; let t = off;
    for (const part of TUNE) {
      for (const [note, l] of part) { if (note) { flute(t, note, l * EIGHTH, 0.15); if (lap) flute(t + 0.008, note - 12, l * EIGHTH, 0.055); } t += l * EIGHTH; }
      await rest();
    }
    for (let b = 0; b < BARS; b++) {
      const [x, y, z] = CHORDS[b], s = off + b * 6 * EIGHTH;
      [[0, x, 0.34], [1, y, 0.16], [2, z, 0.16], [3, x + 12, 0.24], [4, y, 0.15], [5, z, 0.16]].forEach(([k, note, g]) => pluck(s + k * EIGHTH, note, g));
      drum(s, 0.3, true); drum(s + 3 * EIGHTH, 0.17, true); drum(s + 5 * EIGHTH, 0.09, false);
      if (lap) { drum(s + 2 * EIGHTH, 0.1, false); for (const k of [0, 3, 4]) jingle(s + k * EIGHTH, 0.045); }
      if (b % 4 === 3) { progress((lap * BARS + b + 1) / BARS / 2); await rest(); }
    }
  }
  // 持続音（ハーディガーディ風）。周の長さで割り切れる高さにして、つなぎ目をなくす
  for (const [note, g] of [[38, 0.028], [50, 0.02], [57, 0.013]]) {
    const cyc = Math.round(hz(note) * MUSIC_LENGTH); let y = 0;
    for (let i = 0; i < n; i++) { const p = (i / n * cyc) % 1; y += ((p * 2 - 1) - y) * 0.16; out[i] += y * g * (0.85 + 0.15 * Math.sin(2 * Math.PI * i / n * BARS * 4)); }
    await rest();
  }
  let peak = 0; for (const v of out) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < n; i++) out[i] *= 0.8 / peak;
  return out;
}
