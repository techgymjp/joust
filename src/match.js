// 3本勝負の勘定。合計が同じなら、差がつくまで1本ずつ続ける
import { CFG } from './config.js';

export class Match {
  constructor(foeIndex = 0, pick = Math.random()) {
    this.index = foeIndex; this.foe = CFG.foes[foeIndex];
    this.plan = this.foe.scores[Math.floor(pick * this.foe.scores.length)];
    this.mine = []; this.theirs = [];
  }
  get bout() { return this.mine.length; } // 終えた本数
  // これから走る1本で相手が取る点
  get foePoints() { const i = this.bout, n = this.plan.length; return i < n ? this.plan[i] : this.foe.extra[(i - n) % this.foe.extra.length]; }
  add(points) { const f = this.foePoints; this.mine.push(points); this.theirs.push(f); }
  get me() { return this.mine.reduce((a, b) => a + b, 0); }
  get them() { return this.theirs.reduce((a, b) => a + b, 0); }
  get over() { return this.bout >= CFG.bouts && this.me !== this.them; }
  get won() { return this.over && this.me > this.them; }
  get tied() { return this.bout >= CFG.bouts && this.me === this.them; }
}
