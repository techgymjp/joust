// 広告（Google AdMob）。Android アプリのときだけ動き、Web 版では何もしない。
// 本番の ID は、ビルド時に ADMOB_MODE=production を付けた時だけ使う（scripts/build-web.js）
import * as audio from './audio.js';

const TEST = { banner: 'ca-app-pub-3940256099942544/9214589741', inter: 'ca-app-pub-3940256099942544/1033173712', reward: 'ca-app-pub-3940256099942544/5224354917' };
// AdMob で作った広告ユニットの ID をここへ入れる。空の種類は、本番では出さない
const PRODUCTION = { banner: 'ca-app-pub-6411535997477460/8676203264', inter: 'ca-app-pub-6411535997477460/3423876588', reward: 'ca-app-pub-6411535997477460/1456188797' };
const RETRY_MS = 20000, WAIT_MS = 8000;

const cap = globalThis.Capacitor;
export const native = !!cap?.isNativePlatform?.();
export const plugin = (name) => (native ? cap.Plugins?.[name] ?? null : null);
const AdMob = plugin('AdMob'), testing = globalThis.AD_MODE !== 'production', ids = testing ? TEST : PRODUCTION;

let ready = false, privacy = false, showing = false, changed = () => {};
const slots = {
  inter: { loaded: false, pending: null, done: null, load: () => AdMob.prepareInterstitial({ adId: ids.inter, isTesting: testing }), show: () => AdMob.showInterstitial() },
  reward: { loaded: false, pending: null, done: null, load: () => AdMob.prepareRewardVideoAd({ adId: ids.reward, isTesting: testing }), show: () => AdMob.showRewardVideoAd() },
};
function prepare(kind) { // 先読み。失敗したら少し待って、もう一度
  const s = slots[kind]; if (!ready || !ids[kind]) return Promise.resolve(false);
  if (s.loaded) return Promise.resolve(true);
  return (s.pending ||= s.load().then(() => { s.loaded = true; changed(); return true; }, () => { setTimeout(() => prepare(kind), RETRY_MS); return false; }).finally(() => { s.pending = null; }));
}
function finish(kind, ok) {
  const s = slots[kind], f = s.done; s.done = null; if (!f) return;
  showing = false; audio.hold(false); prepare(kind); f(ok);
}
// 広告を出し、閉じたら true（リワードは最後まで見た時だけ true）。全画面広告は、読み込めていなければ待たせずに進む
async function show(kind) {
  if (!AdMob || showing || !ids[kind]) return false;
  showing = true;
  const ok = slots[kind].loaded || await Promise.race([prepare(kind), new Promise((r) => setTimeout(() => r(false), ready && kind === 'reward' ? WAIT_MS : 0))]);
  if (!ok) { showing = false; return false; }
  slots[kind].loaded = false; audio.hold(true);
  return new Promise((r) => { slots[kind].done = r; slots[kind].show().catch(() => finish(kind, false)); });
}
export const interstitial = () => show('inter');
export const reward = () => show('reward');
export const canReward = () => slots.reward.loaded;
export const needsPrivacy = () => privacy;
export const privacyOptions = () => AdMob?.showPrivacyOptionsForm().catch(() => {});

// バナー：画面の下中央。出した高さのぶん、画面の部品を上へずらす（CSS の --ad）
let want = false, made = false, shown = false, height = 0, queue = Promise.resolve();
const space = () => document.documentElement.style.setProperty('--ad', `${shown ? height : 0}px`);
export function banner(on) {
  want = on; if (!AdMob || !ready || !ids.banner) return;
  queue = queue.then(async () => {
    if (want === shown) return;
    if (!want) await AdMob.hideBanner(); else if (made) await AdMob.resumeBanner();
    else { await AdMob.showBanner({ adId: ids.banner, adSize: 'ADAPTIVE_BANNER', position: 'BOTTOM_CENTER', margin: 0, isTesting: testing }); made = true; }
    shown = !shown; space();
  }).catch(() => {});
}

export async function init(onChange) {
  changed = onChange; if (!AdMob) return;
  try { await AdMob.initialize({ initializeForTesting: testing }); } catch { return; }
  try { // EU などで必要な同意の確認。確認そのものが失敗しても、広告は止めない
    let c = await AdMob.requestConsentInfo();
    if (c.status === 'REQUIRED' && c.isConsentFormAvailable) c = await AdMob.showConsentForm();
    ready = c.canRequestAds !== false; privacy = c.privacyOptionsRequirementStatus === 'REQUIRED';
  } catch { ready = true; }
  let seen = false; const on = (e, f) => AdMob.addListener(e, f);
  on('bannerAdSizeChanged', (i) => { height = i?.height || 0; space(); }); on('bannerAdFailedToLoad', () => { height = 0; space(); });
  on('interstitialAdDismissed', () => finish('inter', true)); on('interstitialAdFailedToShow', () => finish('inter', false));
  on('onRewardedVideoAdShowed', () => { seen = false; }); on('onRewardedVideoAdReward', () => { seen = true; });
  on('onRewardedVideoAdDismissed', () => finish('reward', seen)); on('onRewardedVideoAdFailedToShow', () => finish('reward', false));
  prepare('inter'); prepare('reward'); banner(want); changed();
}
