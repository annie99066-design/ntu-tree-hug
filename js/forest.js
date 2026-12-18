// F12 全站背景音：程式產生的森林環境音（輕柔風聲＋偶爾一兩聲鳥叫），不用音檔
// 預設開；開場第一次點擊後才開始（瀏覽器不允許自動播放）；擁抱時保留；進 S7 調息淡出、離開調息淡入
// 和提醒鈴、調息風聲分開（storage.js 的 getForestOn）
import { getForestOn } from './storage.js';

/* ===== 數值設定（要調整只改這一區） ===== */
const FOREST = {
  volume: 0.22,          // 整體音量（0–1，小聲）
  fadeInSeconds: 3,      // 開始、重新開啟、離開調息後的淡入
  fadeOutSeconds: 1.5,   // 關閉、進調息時的淡出
  wind: {
    gain: 0.9,           // 風聲相對音量
    q: 0.6,              // 帶通濾波的 Q（越小越寬、越像風）
    freqMin: 220,        // 風聲濾波中心頻率範圍（Hz）；低頻比較像風
    freqMax: 700,
    gustMin: 0.35,       // 起伏：音量比例範圍
    gustMax: 1,
    gustSecondsMin: 4,   // 每次起伏花幾秒滑到新值
    gustSecondsMax: 9,
  },
  bird: {
    gain: 0.35,          // 鳥叫相對音量（比風聲小）
    gapMin: 9,           // 兩次鳥叫的間隔（秒），偶爾才叫
    gapMax: 24,
    chirpsMin: 2,        // 一次叫幾聲
    chirpsMax: 4,
    freqMin: 2400,       // 起始音高範圍（Hz）
    freqMax: 3600,
    chirpSeconds: 0.09,  // 每聲長度
    chirpGap: 0.13,      // 每聲間隔
  },
};

let ctx = null;
let master = null;
let started = false;     // 已經在使用者點擊後建立音訊
let ducked = false;      // 調息中：讓給調息風聲與鈴聲
let windFilter = null;
let windGust = null;
let gustTimer = null;
let birdTimer = null;
let suspendTimer = null;

const rand = (a, b) => a + Math.random() * (b - a);
const wantLevel = () => (getForestOn() && !ducked && !document.hidden ? FOREST.volume : 0);

// 粉紅雜訊（首尾接起來可循環）
function makeNoise(c) {
  const length = c.sampleRate * 8;
  const buffer = c.createBuffer(1, length, c.sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
  }
  const drift = data[length - 1] - data[0];
  for (let i = 0; i < length; i++) data[i] -= drift * (i / length);
  return buffer;
}

// 風的起伏：音量比例與濾波頻率慢慢滑到新的隨機值
function scheduleGust() {
  const w = FOREST.wind;
  const seconds = rand(w.gustSecondsMin, w.gustSecondsMax);
  const now = ctx.currentTime;
  const glide = (param, target) => {
    param.cancelScheduledValues(now);
    param.setValueAtTime(param.value, now);
    param.linearRampToValueAtTime(target, now + seconds);
  };
  glide(windGust.gain, rand(w.gustMin, w.gustMax));
  glide(windFilter.frequency, rand(w.freqMin, w.freqMax));
  gustTimer = setTimeout(scheduleGust, seconds * 1000);
}

// 一聲鳥叫：短短的上滑正弦波；一次叫 2–4 聲
function chirp(when) {
  const b = FOREST.bird;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  const f0 = rand(b.freqMin, b.freqMax);
  osc.type = 'sine';
  osc.frequency.setValueAtTime(f0, when);
  osc.frequency.exponentialRampToValueAtTime(f0 * rand(1.2, 1.5), when + b.chirpSeconds);
  env.gain.setValueAtTime(0, when);
  env.gain.linearRampToValueAtTime(b.gain, when + 0.015);
  env.gain.exponentialRampToValueAtTime(0.001, when + b.chirpSeconds);
  osc.connect(env).connect(master);
  osc.start(when);
  osc.stop(when + b.chirpSeconds + 0.05);
}

function scheduleBird() {
  const b = FOREST.bird;
  birdTimer = setTimeout(() => {
    // 安靜時（關閉、調息中）不叫，但繼續排下一次
    if (ctx && wantLevel() > 0) {
      const n = Math.round(rand(b.chirpsMin, b.chirpsMax));
      const t0 = ctx.currentTime + 0.05;
      for (let i = 0; i < n; i++) chirp(t0 + i * b.chirpGap);
    }
    scheduleBird();
  }, rand(b.gapMin, b.gapMax) * 1000);
}

function build() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return false;
  ctx = new Ctx();
  master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);

  const source = ctx.createBufferSource();
  source.buffer = makeNoise(ctx);
  source.loop = true;
  windFilter = ctx.createBiquadFilter();
  windFilter.type = 'bandpass';
  windFilter.Q.value = FOREST.wind.q;
  windFilter.frequency.value = rand(FOREST.wind.freqMin, FOREST.wind.freqMax);
  windGust = ctx.createGain();
  windGust.gain.value = rand(FOREST.wind.gustMin, FOREST.wind.gustMax);
  const windGain = ctx.createGain();
  windGain.gain.value = FOREST.wind.gain;
  source.connect(windFilter).connect(windGust).connect(windGain).connect(master);
  source.start();
  scheduleGust();
  scheduleBird();
  return true;
}

// 依目前設定把音量滑到目標；完全靜音一陣子後暫停音訊省電
function applyLevel() {
  if (!started || !ctx) return;
  const target = wantLevel();
  clearTimeout(suspendTimer);
  const seconds = target > 0 ? FOREST.fadeInSeconds : FOREST.fadeOutSeconds;
  if (target > 0) ctx.resume?.().catch(() => {});
  const now = ctx.currentTime;
  master.gain.cancelScheduledValues(now);
  master.gain.setValueAtTime(master.gain.value, now);
  master.gain.linearRampToValueAtTime(target, now + seconds);
  if (target === 0) {
    suspendTimer = setTimeout(() => {
      if (wantLevel() === 0) ctx.suspend?.().catch(() => {});
    }, (seconds + 0.5) * 1000);
  }
}

// 第一次使用者點擊時呼叫（在點擊事件裡才能出聲，iPhone 尤其嚴格）
function start() {
  if (started) return;
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    if (!build()) return;
    started = true;
    ctx.resume?.().catch(() => {});
    applyLevel();
  } catch (err) {
    console.warn('森林背景音啟動失敗', err);
  }
}

// 調息（S7）開始與結束：淡出／淡入
export function setForestDucked(on) {
  ducked = on;
  applyLevel();
}

// 選單開關改變後呼叫
export function refreshForest() {
  if (!started) start(); // 在選單按下開關本身就是使用者點擊
  applyLevel();
}

// 開場第一次點畫面（任何地方）後開始；沒開啟（設定關閉）時只建立、不出聲
export function initForest() {
  const first = () => {
    document.removeEventListener('pointerdown', first, true);
    document.removeEventListener('touchend', first, true);
    start();
  };
  document.addEventListener('pointerdown', first, true);
  document.addEventListener('touchend', first, true);
  // 切到別的 App 或分頁時靜音，回來再淡入
  document.addEventListener('visibilitychange', applyLevel);
}
