# 馬上槍試合（試作・段階2）

槍は、一度下ろしたら戻せない。馬で駆けながら重い槍を下ろし、すれ違う一瞬に相手の盾へ合わせる3Dゲームです。

- 遊ぶ：https://techgymjp.github.io/joust/
- 公開：GitHub Pages（公開元は `main` ブランチの `/`）。ビルドは不要
- 20言語（`src/lang.js`）。端末の言語で自動的に選び、遊び方の画面で変更。`?lang=ko` でも指定できる
- 相手を選んで試す：`?foe=1`（見習い騎士）`?foe=2`（太っちょ男爵）`?foe=3`（赤い羽根の騎士）

## 調整する場所

下りる速さ、余分に下がる量、揺れ、点数、画質と、相手ごとの盾の高さ・大きさ・馬の速さ・取る点は `src/config.js` にまとめてあります。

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

```bash
python tools/pack_world.py /tmp/world
```

## 守ること

- 歩調に合わせて押す加速、当たる前のスローを入れない
- 血、死、顔や馬への攻撃を描かない
- 実在の紋章、十字の紋章、王家や騎士団の名前を使わない
- 題名を「Joust」単独にしない（商標は未確認）
- 段階3以降は、段階2の判断が出るまで作らない

## 手元で動かす

```bash
python3 -m http.server 8000
```

```bash
npm test
```
