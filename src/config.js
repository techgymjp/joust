// 調整する数値はすべてここ。長さは m、時間は秒、角度は度。
export const CFG = {
  run: {
    meetMin: 6.7, meetMax: 7.4, // すれ違うまでの時間。1本ごとに少し変わる
    speed: 9.5,                 // 馬の速さ (m/s)
    accel: 1.8,                 // 最高速になるまで
  },
  lance: {
    length: 3.9,     // 握りから先端まで
    gripY: 1.97,     // 握りの高さ
    startDeg: 90,    // 真上
    downSpeed: 34,   // 下りる速さ (度/秒)
    downLag: 0.16,   // 押してから速さが乗るまで
    overrun: 0.10,   // 離した後の余分。大きいほど余分に下がる
    minTipY: 1.34,   // これより下は柵に当たって止まる
  },
  sway: {
    base: 0.07,      // 槍先の上下の揺れ（片側）
    tired: 0.30,     // 腕が疲れきった時の揺れ
    tireAfter: 0.8,  // 槍が寝てから疲れ始めるまで
    tireTime: 2.4,   // 疲れ始めてから疲れきるまで
    levelDeg: 30,    // この角度より寝ると「重さを支えている」とみなす
  },
  // 相手の盾の中心からの高さで判定する
  target: {
    shieldY: 1.86,
    centerHalf: 0.09, // 「見事！」
    shieldHalf: 0.27, // 盾 3点
    chestAbove: 0.12, // 盾のすぐ上 2点
    armAbove: 0.11,   // さらに上（肩当て）1点
    armBelow: 0.13,   // 盾のすぐ下（手綱の腕）1点
  },
  points: { perfect: 3, shield: 3, chest: 2, arm: 1, miss: 0, fence: 0 },
  replay: { before: 0.2, after: 0.13, missAfter: 0, rate: 0.16 },
  // 弱い端末向け。タッチ端末は light を使う
  quality: {
    light: { pixelRatio: 1.5, minPixelRatio: 0.8, crowd: 150, splinters: 30, dust: 24, tufts: 500, shadow: 768, aniso: 4, antialias: true },
    full: { pixelRatio: 2, minPixelRatio: 1, crowd: 300, splinters: 80, dust: 48, tufts: 3000, shadow: 2048, aniso: 8, antialias: true },
  },
};
