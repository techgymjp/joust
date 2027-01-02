# 馬上槍試合

槍は、一度下ろしたら戻せない。馬で駆けながら重い槍を下ろし、すれ違う一瞬に相手の盾へ合わせる3Dゲームです。同時に、相手の槍の傾きから狙いを読み、自分の盾を寄せて受け流します。

## 遊びの中身

- 操作は指1本。押すと槍が下り、左右にすべらせると盾が動く。1本に1回だけ「突撃」（当てれば1点増えるが、速くなり、揺れも増える）
- 勝ち抜き：5人。進み具合は端末に残る
- 今日の相手：1日1回の3本勝負。日付で決まり、全員が同じ相手・同じ条件
- 槍3種類、試合場3つ（草原・夕暮れの海辺・雨の城）
- 輪とり：相手なし。1走に輪が5つ。突撃した後の輪は2点。3回外すと終わり。最高点は端末に残る
- 紋章作り：模様8・印10・色を選び、盾・馬着・槍・羽根に付ける。端末に残る。強さは変わらない
- シェアは、槍が砕けた瞬間を横から撮った1枚つき

- 遊ぶ：https://techgymjp.github.io/joust/
- Android 版：https://play.google.com/store/apps/details?id=jp.techgym.joust （Web 版の遊び方の画面にもリンクがある）
- 公開：GitHub Pages（公開元は `main` ブランチの `/`）。ビルドは不要
- 20言語（`src/lang.js`）。端末の言語で自動的に選び、遊び方の画面で変更。`?lang=ko` でも指定できる
- 相手を選んで試す：`?foe=1`（見習い騎士）`?foe=2`（太っちょ男爵）`?foe=3`（赤い羽根の騎士）`?foe=4`（老騎士）`?foe=5`（黒い騎士）

## 調整する場所

下りる速さ、余分に下がる量、揺れ、点数、画質と、相手ごとの盾の高さ・大きさ・馬の速さ・取る点、槍、盾、突撃は `src/config.js` にまとめてあります。

## 中身

| ファイル | 役目 |
|---|---|
| `src/sim.js` | 1本分の計算と判定。揺れ・脚・蹄の音は同じ歩様の位相を使い、運の要素はない（変わるのは、すれ違うまでの時間だけ） |
| `src/ring.js` | 輪とりの計算と点数 |
| `src/ads.js` | 広告。アプリのときだけ動く |
| `src/crest.js` | 紋章の選択肢（模様・印・色）と描き方 |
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

## Android 版

[Capacitor](https://capacitorjs.com/) で、ゲームのファイルをアプリに入れています。電波がなくても遊べます。アプリ ID は `jp.techgym.joust`（Google Play に一度出すと変えられません）。

`main` に push すると、GitHub Actions が動作確認用の APK を作って Release に載せます。Android 端末で次の QR コードか URL を開くと入れられます（途中で「提供元不明のアプリ」を許可）。

https://github.com/techgymjp/joust/releases/tag/android-latest

<img src="docs/apk-qr.png" alt="APK ダウンロード用 QR コード" width="180">

### 広告（Google AdMob）

Web 版には出ません。

| 広告 | 出るとき |
|---|---|
| バナー | タイトル・遊び方・一時停止・結果の画面の下中央。走っている間は出さない |
| 全画面 | 出陣、輪とりの「もう一度挑む」、一時停止から続ける、タイトルへ戻る、のとき毎回。1本ごとの合間には出さない |
| リワード | 0点だった1本（輪とりは最後の1走）を同じ条件でやり直す。1試合5回まで。「今日の相手」では使えない。回数は結果とシェア文に出る |

- 動作確認用の APK は、いつも Google のテスト広告。自分で押しても問題ない
- 本番の広告は、Google Play 用（.aab）だけに入る。本番の広告を自分で押すとアカウント停止の対象になる
- 広告ユニット ID は `src/ads.js` の `PRODUCTION`、アプリ ID は `android/app/src/main/res/values/strings.xml` の `admob_app_id`。登録済み。ユニット ID を空にした種類は、本番では出ない

### Google Play に出すまで

1. AdMob でアプリと広告ユニット3つを作り、上の2か所に ID を入れる。「プライバシーとメッセージ」の GDPR メッセージの対象に、このアプリを加える
2. アップロード鍵を自分の PC で作る。鍵とパスワードは、リポジトリにもチャットにも載せない

```bash
keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
```

3. リポジトリの Settings → Secrets and variables → Actions に4つ登録する：`ANDROID_KEYSTORE_BASE64`（upload.jks を base64 にした文字列）、`ANDROID_KEYSTORE_PASSWORD`、`ANDROID_KEY_ALIAS`（`upload`）、`ANDROID_KEY_PASSWORD`
4. Actions の「Android build」を実行し、Artifacts の `joust-release-aab` を Play Console に上げる
5. ストアの文面と画像は `docs/store/` にある（20言語）。登録と申請は [play-publisher](https://github.com/techgymjp/play-publisher) から行う

ストアの文言は `tools/store/texts/` を直して `node tools/store/listings.mjs`。画面を撮り直すときは、`python3 -m http.server 8123` を動かして次を実行する（Playwright が必要）。

```bash
node tools/store/capture.cjs /tmp/shots ja,en
```

```bash
node tools/store/compose.cjs /tmp/shots tools/store/texts ja-JP,en-US
```

版の番号は `package.json` の `version` と、ビルドの通し番号。

## 守ること

- 歩調に合わせて押す加速、当たる前のスローを入れない
- 血、死、顔や馬への攻撃を描かない
- 実在の紋章、十字の紋章、王家や騎士団の名前を使わない
- 題名を「Joust」単独にしない（商標は未確認）

## 手元で動かす

```bash
python3 -m http.server 8000
```

```bash
npm test
```

## ライセンス

`LICENSE` を見てください。three.js・Capacitor・広告プラグインは、それぞれのライセンスに従います。
