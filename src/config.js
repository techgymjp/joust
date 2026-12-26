// 調整する数値はすべてここ。長さは m、時間は秒、角度は度。
export const CFG = {
  run: {
    speed: 9.5,                 // 自分の馬の速さ (m/s)
    accel: 1.8,                 // 最高速になるまで
  },
  lance: {
    length: 3.9,     // 握りから先端まで
    gripY: 1.97,     // 握りの高さ
    startDeg: 90,    // 真上
    downSpeed: 38,   // 下りる速さ (度/秒)
    downLag: 0.16,   // 押してから速さが乗るまで
    overrun: 0.17,   // 離した後の余分。大きいほど重く、余分に下がる
    minTipY: 1.34,   // これより下は柵に当たって止まる
  },
  sway: {
    base: 0.12,      // 槍先の上下の揺れ（片側）
    tired: 0.50,     // 腕が疲れきった時の揺れ
    tireAfter: 1.25, // 槍が寝てから疲れ始めるまで
    tireTime: 0.9,   // 疲れ始めてから疲れきるまで
    levelDeg: 30,    // この角度より寝ると「重さを支えている」とみなす
  },
  // 相手の盾の中心からの高さで判定する
  target: {
    centerHalf: 0.06, // 「見事！」（盾の大きさは相手ごと）
    chestAbove: 0.12, // 盾のすぐ上 2点
    armAbove: 0.11,   // さらに上（肩当て）1点
    armBelow: 0.13,   // 盾のすぐ下（手綱の腕）1点
  },
  // 相手。上から順に手ごわくなる
  //   shieldY 盾の中心の高さ / shieldHalf 盾の上下の幅の半分（3点） / speed 相手の馬の速さ（自分の馬の何倍か）
  //   meet すれ違うまでの時間（1本ごとにこの間で変わる） / bulk 体の太さ
  //   scores 相手が取る点の並び（1戦ごとに1つ選ぶ） / extra 同点になった後の点
  foes: [
    { id: 'squire', shieldY: 1.86, shieldHalf: 0.20, speed: 1, meet: [6.7, 7.4], bulk: 1, scores: [[2, 0, 3], [1, 3, 1], [2, 1, 2]], extra: [1, 2] },
    { id: 'baron', shieldY: 1.66, shieldHalf: 0.18, speed: 0.9, meet: [6.7, 7.4], bulk: 1.25, scores: [[3, 0, 3], [2, 3, 1], [1, 3, 2]], extra: [2, 1] },
    { id: 'red', shieldY: 1.86, shieldHalf: 0.16, speed: 1.5, meet: [4.9, 5.6], bulk: 1, scores: [[2, 2, 3], [3, 1, 3], [2, 3, 2]], extra: [2, 3] },
  ],
  bouts: 3, // 何本勝負か
  points: { perfect: 3, shield: 3, chest: 2, arm: 1, miss: 0, fence: 0 },
  replay: { before: 0.2, after: 0.13, missAfter: 0, rate: 0.16 },
  // 弱い端末向け。タッチ端末は light を使う
  quality: {
    light: { pixelRatio: 1.5, minPixelRatio: 0.8, crowd: 150, splinters: 30, dust: 24, tufts: 500, shadow: 768, aniso: 4, antialias: true },
    full: { pixelRatio: 2, minPixelRatio: 1, crowd: 300, splinters: 80, dust: 48, tufts: 3000, shadow: 2048, aniso: 8, antialias: true },
  },
};
