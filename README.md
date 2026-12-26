# 馬上槍試合

槍は、一度下ろしたら戻せない。馬で駆けながら重い槍を下ろし、すれ違う一瞬に相手の盾へ合わせる3Dゲームです。同時に、相手の槍の傾きから狙いを読み、自分の盾を寄せて受け流します。

## 遊びの中身

- 操作は指1本。押すと槍が下り、左右にすべらせると盾が動く。1本に1回だけ「突撃」（当てれば1点増えるが、速くなり、揺れも増える）
- 勝ち抜き：5人。進み具合は端末に残る
- 今日の相手：1日1回の3本勝負。日付で決まり、全員が同じ相手・同じ条件
- 槍3種類、試合場3つ（草原・夕暮れの海辺・雨の城）
- シェアは、槍が砕けた瞬間を横から撮った1枚つき

- 遊ぶ：https://techgymjp.github.io/joust/
- 公開：GitHub Pages（公開元は `main` ブランチの `/`）。ビルドは不要
- 20言語（`src/lang.js`）。端末の言語で自動的に選び、遊び方の画面で変更。`?lang=ko` でも指定できる
- 相手を選んで試す：`?foe=1`（見習い騎士）`?foe=2`（太っちょ男爵）`?foe=3`（赤い羽根の騎士）`?foe=4`（老騎士）`?foe=5`（黒い騎士）

## 調整する場所

下りる速さ、余分に下がる量、揺れ、点数、画質と、相手ごとの盾の高さ・大きさ・馬の速さ・取る点、槍、盾、突撃は `src/config.js` にまとめてあります。

## 中身

| ファイル | 役目 |
|---|---|
| `src/sim.js` | 1本分の計算と判定。揺れ・脚・蹄の音は同じ歩様の位相を使い、運の要素はない（変わるのは、すれ違うまでの時間だけ） |
| `src/match.js` | 3本勝負の合計と勝敗。同点なら差がつくまで続ける |
| `src/main.js` | 進行、カメラ、再生、画面 |
| `src/knight.js` / `src/world.js` | 騎士と馬 / 試合場 |
| `src/music.js` | BGM（自作曲をその場で合成） |
| `src/audio.js` | 音の合成。始まる前にすべて作り終える |
| `assets/horse.bin` | 自社の流鏑馬の馬モデルを軽く焼いたもの（馬具・よろい・試合場は新規） |
| `assets/knight.bin` | よろい・鞍・馬着・たてがみ。`tools/build_knight.py` で作る |
| `assets/*.webp` `assets/world.bin` | 空・森・天幕・観客席・観客・地面。光と影は計算済み。`tools/build_world.py` で描き、`tools/pack_world.py` でまとめる |

### 絵を作り直すとき

Blender を Python から使います（`pip install bpy numpy scipy pillow numba`）。ゲームを動かすだけなら不要です。よその素材は使っていません。

```bash
python tools/build_knight.py
```

```bash
python tools/build_world.py /tmp/world
```

雨の城は、城を近くに置いてもう一度描きます（書き出し先は、上の名前に `r` を付けた所）。

```bash
CASTLE=near python tools/build_world.py /tmp/worldr
```

```bash
python tools/pack_world.py /tmp/world
```

## 守ること

- 歩調に合わせて押す加速、当たる前のスローを入れない
- 血、死、顔や馬への攻撃を描かない
- 実在の紋章、十字の紋章、王家や騎士団の名前を使わない
- 題名を「Joust」単独にしない（商標は未確認）
- 輪とり、紋章作り、アプリ化はまだ作っていない

## 手元で動かす

```bash
python3 -m http.server 8000
```

```bash
npm test
```
