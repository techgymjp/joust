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
    base: 0.115,     // 槍先の上下の揺れ（片側）
    tired: 0.50,     // 腕が疲れきった時の揺れ
    tireAfter: 1.25, // 槍が寝てから疲れ始めるまで
    tireTime: 0.9,   // 疲れ始めてから疲れきるまで
    levelDeg: 30,    // この角度より寝ると「重さを支えている」とみなす
  },
  // 相手の盾の中心からの高さで判定する
  target: {
    centerHalf: 0.05, // 「見事！」（盾の大きさは相手ごと）
    chestAbove: 0.08, // 盾のすぐ上 2点
    armAbove: 0.07,   // さらに上（肩当て）1点
    armBelow: 0.09,   // 盾のすぐ下（手綱の腕）1点
  },
  // 突撃：1本に1回だけ。当てれば bonus 点増えるが、時間が縮み、揺れも増える
  dash: { speed: 1.55, ramp: 0.45, sway: 1.9, bonus: 1, latest: 2.2 }, // latest 秒前を過ぎると使えない
  // 盾：指を左右にすべらせて寄せる。相手の槍が傾いた側へ合わせると、受け流せる
  guard: { time: 0.16, slide: 26, feint: 1.0 }, // time 1つ隣へ動かす時間 / slide 必要な指の動き(px) / feint だます相手が本当の狙いに変える時（秒前）
  // 相手。上から順に手ごわくなる
  //   shieldY 盾の中心の高さ / shieldHalf 盾の上下の幅の半分（3点） / speed 相手の馬の速さ（自分の馬の何倍か）
  //   meet すれ違うまでの時間（1本ごとにこの間で変わる） / bulk 体の太さ
  //   venue 試合場（meadow 草原 / sea 夕暮れの海辺 / rain 雨の城） / sway 揺れの倍率
  //   shift 直前に盾を下げる（すれ違う start 秒前から time 秒かけて by m。plan は何本目に動かすか）
  //   tell 槍を傾けて狙いを見せる時（秒前） / feint 途中で狙いを変える割合
  //   scores 相手の点 [盾が合わなかった時, 受け流した時] を3本分
  foes: [
    { id: 'squire', shieldY: 1.86, shieldHalf: 0.135, speed: 1, meet: [6.7, 7.4], bulk: 1, venue: 'meadow', tell: 2.6, feint: 0, scores: [[4, 2], [5, 3], [4, 2]] },
    { id: 'baron', shieldY: 1.66, shieldHalf: 0.13, speed: 0.9, meet: [6.7, 7.4], bulk: 1.25, venue: 'meadow', tell: 2.2, feint: 0, scores: [[5, 3], [4, 2], [4, 3]] },
    { id: 'red', shieldY: 1.86, shieldHalf: 0.13, speed: 1.5, meet: [4.9, 5.6], bulk: 1, venue: 'sea', tell: 1.8, feint: 0, scores: [[6, 3], [5, 2], [6, 3]] },
    { id: 'elder', shieldY: 1.94, shieldHalf: 0.13, speed: 1, meet: [6.5, 7.2], bulk: 1, venue: 'sea', tell: 2.2, feint: 0.5, shift: { by: -0.2, start: 1.45, time: 0.35, plan: [1, 0, 1, 1, 0] }, scores: [[5, 3], [4, 2], [5, 3]] },
    { id: 'black', shieldY: 1.86, shieldHalf: 0.13, speed: 1.2, meet: [6.0, 6.8], bulk: 1.08, venue: 'rain', tell: 1.7, feint: 0.6, sway: 1.1, scores: [[5, 3], [5, 2], [5, 3]] },
  ],
  // 槍。down 下りる速さ、overrun 余分に下がる量、sway 揺れ（どれも上の基準の何倍か） / width 太さ
  //   shieldOnly 盾に当てないと折れない（胸や腕では0点） / bonus 折れた時の追加点
  lances: [
    { id: 'thin', down: 1, overrun: 0.6, sway: 0.75, width: 0.8, shieldOnly: true, bonus: 0 },
    { id: 'mid', down: 1, overrun: 1, sway: 1, width: 1, shieldOnly: false, bonus: 0 },
    { id: 'thick', down: 1.05, overrun: 1.35, sway: 1, width: 1.3, shieldOnly: true, bonus: 1 },
  ],
  // 輪とり。[最初, いちばん難しい時] の順。hardest 走目でいちばん難しくなる
  //   count 1走の輪の数 / lives 何回外したら終わりか / first 最初の輪までの秒 / gap 輪と輪の間の秒 / rest 最後の輪の後
  //   dashSway 突撃した時の揺れの倍率（輪が2点になる代わり） / half 輪の半径 / top, low 最初と最後の輪に合う槍の角度 / yaw, yawStep 槍の横向きの角度と、左右1つ分
  ring: { count: 5, lives: 3, first: 4.3, gap: [1.45, 0.95], rest: 0.75, half: [0.19, 0.12], hardest: 7, top: 20, low: -3.5, yaw: 27, yawStep: 5.5, dashSway: 2.8, sway: { base: [0.06, 0.1], tireAfter: 99 } },
  bouts: 3, // 何本勝負か
  points: { perfect: 3, shield: 3, chest: 2, arm: 1, miss: 0, fence: 0 },
  replay: { before: 0.2, after: 0.13, missAfter: 0, rate: 0.16 },
  // 弱い端末向け。タッチ端末は light を使う
  quality: {
    light: { pixelRatio: 1.5, minPixelRatio: 0.8, crowd: 150, splinters: 30, dust: 24, rain: 260, tufts: 500, shadow: 768, aniso: 4, antialias: true },
    full: { pixelRatio: 2, minPixelRatio: 1, crowd: 300, splinters: 80, dust: 48, rain: 700, tufts: 3000, shadow: 2048, aniso: 8, antialias: true },
  },
};
