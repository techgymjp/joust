// 3本勝負の勘定。合計が同じなら、差がつくまで1本ずつ続ける
import { CFG } from './config.js';
import { Run } from './sim.js';

export class Match {
  // daily を渡すと「今日の相手」：相手の動きは日付だけで決まり、全員同じになる
  constructor(foeIndex = 0, seed = Math.floor(Math.random() * 1e9), daily = null) {
    this.index = foeIndex; this.foe = CFG.foes[foeIndex]; this.seed = seed; this.daily = daily;
    this.mine = []; this.theirs = []; this.parries = [];
  }
  get bout() { return this.mine.length; } // 終えた本数
  // これから走る1本。間合いと相手の狙いは、ここで決まる
  next(lance) {
    const f = this.foe, b = this.bout, r = (k) => rand(this.seed, b * 16 + k), pick = (k) => Math.floor(r(k) * 3) - 1;
    const run = new Run(f, f.meet[0] + (f.meet[1] - f.meet[0]) * r(1), lance, b), side = pick(2);
    const fake = r(3) < f.feint ? (side + 2 + Math.floor(r(4) * 2)) % 3 - 1 : null; // 本当の狙いとは必ず違う側
    run.aim = { side, tell: f.tell, fake }; run.points = f.scores[b % f.scores.length];
    return run;
  }
  add(run) { this.mine.push(run.result.points); this.theirs.push(run.foePoints); this.parries.push(run.parried); }
  get me() { return this.mine.reduce((a, b) => a + b, 0); }
  get them() { return this.theirs.reduce((a, b) => a + b, 0); }
  get over() { return this.bout >= CFG.bouts && this.me !== this.them; }
  get won() { return this.over && this.me > this.them; }
  get tied() { return this.bout >= CFG.bouts && this.me === this.them; }
}

export const today = (d = new Date()) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
// 日付と番号から決まる 0〜1 の値
export function rand(day, k) {
  let h = Math.imul(day ^ (k * 0x9e3779b1), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; h = Math.imul(h, 0x27d4eb2f); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
// 続けて同じ相手にならないよう、相手は5日ごとに並べ替えて一巡させる
export function dailyMatch(day = today()) {
  const n = CFG.foes.length, serial = Math.floor(Date.UTC(Math.floor(day / 10000), Math.floor(day / 100) % 100 - 1, day % 100) / 864e5), week = Math.floor(serial / n);
  const order = [...Array(n).keys()].sort((a, b) => rand(week, a) - rand(week, b));
  return new Match(order[serial % n], day, day);
}
