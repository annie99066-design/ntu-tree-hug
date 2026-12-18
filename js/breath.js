// S7 調息（F8）：選時長 → 呼吸引導（背景聲）→ 閉眼、變暗 → 時間到放風鈴 → 交給 F9
import { BREATH_TEXT } from './content.js';
import { setForestDucked } from './forest.js';
import { getSoundOn, setSoundOn, getAmbientOn, setAmbientOn } from './storage.js';

// ===== 可調整的數值 =====
const BREATH_DURATIONS = [1, 3, 5]; // 可選時長（分鐘）
const BREATH_PATTERN = [            // 1 個循環（秒）
  { key: 'inhale', seconds: 4 },
  { key: 'hold', seconds: 7 },
  { key: 'exhale', seconds: 8 },
];
const BREATH_CYCLES = 3;            // 循環次數
const READY_SECONDS = 3;            // 開始前「跟著圓圈呼吸」的準備時間（算在總時長裡）
const CLOSE_EYES_MIN_SECONDS = 20;  // 引導結束後剩下的時間少於這個，就直接時間到
const DIM_MAX = 0.85;               // 閉眼期間畫面最暗（0～1，1＝全黑）
const CIRCLE_SCALE = { small: 0.55, large: 1 }; // 呼吸圓圈縮放：吐氣後／吸氣後
// 背景聲：調息期間輕柔的風吹樹葉聲（高頻的沙沙聲，音量小）
const AMBIENT = {
  volume: 0.12,          // 最大音量（0～1）；想更小聲就調低
  fadeInSeconds: 4,      // 開始時漸強
  fadeOutSeconds: 3,     // 時間到時淡出
  exitFadeSeconds: 1,    // 提前結束、離開畫面時淡出
  minSeconds: 2,         // 起伏：每隔 minSeconds～maxSeconds 滑到新的音量與頻率
  maxSeconds: 5,
  gainMin: 0.3,          // 起伏時的音量比例（乘在 volume 上）
  gainMax: 1,
  freqMin: 1500,         // 帶通濾波中心頻率（Hz）；越高越像沙沙的樹葉，越低越像風聲
  freqMax: 4000,
  q: 0.6,                // 濾波寬窄：越小越寬、越大聲；越大越細
};
// 時間到的風鈴聲：乾淨的高音，和背景聲的雜訊明顯不同
const CHIME = {
  volume: 0.25,          // 最大音量（0～1）；想更小聲就調低
  startVolumeRatio: 0.35, // 這一小段開頭的音量比例（乘在 volume 上），之後慢慢變大聲
  strikes: 3,            // 這一小段敲幾下，敲完就停
  intervalMinSeconds: 0.3, // 兩下之間的間隔（秒），在最短～最長之間隨機
  intervalMaxSeconds: 0.7,
  decaySeconds: 1.8,     // 每個音的餘韻長度；越短越清脆
  fadeOutSeconds: 1,     // 點畫面離開時淡出
  brightenSeconds: 15,   // 時間到後畫面慢慢變亮的時間
  notes: [1318.5, 1568, 1760, 2093, 2349.3], // 音高（Hz）：E6 G6 A6 C7 D7（五聲音階，越高越清脆）
  // 金屬鈴的泛音：倍率不是整數倍才像金屬；gain＝音量比例、decay＝餘韻長度比例（高泛音消失得快）
  partials: [
    { ratio: 1, gain: 1, decay: 1 },
    { ratio: 2.76, gain: 0.45, decay: 0.6 },
    { ratio: 5.4, gain: 0.2, decay: 0.35 },
    { ratio: 8.93, gain: 0.08, decay: 0.2 },
  ],
  shimmerCents: 6,       // 基音多疊一個稍微失準的音（單位：音分），產生輕微的閃爍；0＝關閉
};
// 時間到的鈴聲：使用者自製的鈴聲檔，淡入、淡出；檔案載不到時改用上面的程式風鈴
const CHIME_FILE = {
  src: 'assets/sound/chime.mp3',
  volume: 0.45,          // 最大音量（0～1）；檔案本身很大聲，想更小聲就調低
  fadeInSeconds: 0.8,    // 開頭淡入（從無聲到 volume）
  fadeOutSeconds: 1.2,   // 結尾淡出（在檔案播完前開始）
};
const VIBRATE_PATTERN = [300, 150, 300]; // Android 時間到震動（iPhone 不支援，會略過）
const TICK_MS = 200;

const params = new URLSearchParams(location.search);
const isDev = params.has('dev');
// 開發用：?dev&breath=10 把總時長改成 10 秒（不受引導長度限制），方便測時間到
const devSeconds = isDev ? Number(params.get('breath')) || 0 : 0;
const $ = (id) => document.getElementById(id);

const GUIDE_SECONDS = READY_SECONDS
  + BREATH_CYCLES * BREATH_PATTERN.reduce((sum, step) => sum + step.seconds, 0);

// phase：null＝不在 S7、'select'＝選時長、'guide'＝呼吸引導、'rest'＝閉眼變暗、'done'＝時間到
let phase = null;
let breathTree = null;
let onBreathDone = null;
let startAt = 0;
let endAt = 0;
let tickTimer = null;
let lastStepId = '';
let wakeLock = null;

// ===== 螢幕常亮（寫法同 hug.js；不支援時不報錯）=====
async function requestWakeLock() {
  try {
    const lock = await navigator.wakeLock?.request('screen');
    if (!lock) return;
    if (!phase) lock.release().catch(() => {});
    else {
      wakeLock?.release().catch(() => {});
      wakeLock = lock;
    }
  } catch {
    // 省電模式、不支援等情況，靜靜略過
  }
}

function releaseWakeLock() {
  wakeLock?.release().catch(() => {});
  wakeLock = null;
}

// ===== 聲音：背景聲（調息期間）與風鈴聲（時間到），都由程式產生 =====
let audioCtx = null;
let noiseBuffer = null;
let ambient = null; // { source, filter, gust, gain }
let gustTimer = null;
let chime = null; // { master }
let chimeTimer = null;
let chimeStopTimer = null;
let chimeCount = 0; // 這一小段已經敲了幾下
let lastChimeNote = -1;
let chimeFileBuffer = null;   // 解碼好的鈴聲檔；null＝還沒載好或載入失敗
let chimeFileLoading = null;

// 必須在使用者點擊時呼叫：iPhone 只允許在點擊時開始播放聲音
export function unlockAudio() {
  try {
    // Safari 16.4 以上：改成播放模式，靜音模式下通常也能出聲（不支援就略過）
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audioCtx ??= new Ctx();
    audioCtx.resume?.().catch(() => {});
    // 先播一段極短的無聲聲音，之後時間到才能自動出聲
    const silent = audioCtx.createBufferSource();
    silent.buffer = audioCtx.createBuffer(1, 1, audioCtx.sampleRate);
    silent.connect(audioCtx.destination);
    silent.start();
    loadChimeFile();
  } catch (err) {
    if (isDev) console.warn('S7：音訊準備失敗', err);
  }
}

// 粉紅雜訊：首尾接起來，循環播放時不會有喀聲；只產生一次，之後重複使用
function makeNoiseBuffer(ctx) {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
  const length = ctx.sampleRate * 6;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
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
  noiseBuffer = buffer;
  return buffer;
}

const randomBetween = (min, max) => min + Math.random() * (max - min);

// ----- 背景聲 -----
// 樹葉沙沙的起伏：音量比例與濾波頻率慢慢滑到新的隨機值，到了再排下一次
function scheduleGust() {
  if (!ambient) return;
  const seconds = randomBetween(AMBIENT.minSeconds, AMBIENT.maxSeconds);
  const now = audioCtx.currentTime;
  const glide = (param, target) => {
    param.cancelScheduledValues(now);
    param.setValueAtTime(param.value, now);
    param.linearRampToValueAtTime(target, now + seconds);
  };
  glide(ambient.gust.gain, randomBetween(AMBIENT.gainMin, AMBIENT.gainMax));
  glide(ambient.filter.frequency, randomBetween(AMBIENT.freqMin, AMBIENT.freqMax));
  gustTimer = setTimeout(scheduleGust, seconds * 1000);
}

function startAmbient() {
  if (!audioCtx || ambient) return;
  try {
    audioCtx.resume?.().catch(() => {});
    const source = audioCtx.createBufferSource();
    source.buffer = makeNoiseBuffer(audioCtx);
    source.loop = true;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = AMBIENT.q;
    filter.frequency.value = randomBetween(AMBIENT.freqMin, AMBIENT.freqMax);
    const gust = audioCtx.createGain(); // 起伏
    gust.gain.value = randomBetween(AMBIENT.gainMin, AMBIENT.gainMax);
    const gain = audioCtx.createGain(); // 漸強與淡出
    const now = audioCtx.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(AMBIENT.volume, now + AMBIENT.fadeInSeconds);
    source.connect(filter).connect(gust).connect(gain).connect(audioCtx.destination);
    source.start();
    ambient = { source, filter, gust, gain };
    scheduleGust();
  } catch (err) {
    if (isDev) console.warn('S7：背景聲播放失敗', err);
  }
}

function stopAmbient(fadeSeconds) {
  clearTimeout(gustTimer);
  gustTimer = null;
  if (!ambient || !audioCtx) return;
  const { source, gain } = ambient;
  ambient = null;
  try {
    const now = audioCtx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + fadeSeconds);
    source.stop(now + fadeSeconds + 0.05);
  } catch {
    // 已經停掉就略過
  }
}

// ----- 風鈴聲 -----
// 敲一下：金屬鈴的非整數倍泛音，快速起音、各泛音依比例衰減（清脆）；敲滿 CHIME.strikes 下就結束
function strikeChime() {
  if (!chime || !audioCtx) return;
  try {
    const { notes, decaySeconds, partials, shimmerCents } = CHIME;
    let index = Math.floor(Math.random() * notes.length);
    if (index === lastChimeNote) index = (index + 1) % notes.length; // 不連續敲同一個音
    lastChimeNote = index;
    const now = audioCtx.currentTime;
    const addPartial = (freq, level, decay) => {
      const osc = audioCtx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const env = audioCtx.createGain();
      env.gain.setValueAtTime(0, now);
      env.gain.linearRampToValueAtTime(level, now + 0.005);
      env.gain.exponentialRampToValueAtTime(0.001, now + decay);
      osc.connect(env).connect(chime.master);
      osc.start(now);
      osc.stop(now + decay + 0.1);
    };
    partials.forEach(({ ratio, gain, decay }) => addPartial(notes[index] * ratio, gain, decaySeconds * decay));
    if (shimmerCents > 0) addPartial(notes[index] * 2 ** (shimmerCents / 1200), 0.6, decaySeconds * 0.8);
  } catch (err) {
    if (isDev) console.warn('S7：風鈴聲播放失敗', err);
  }
  chimeCount += 1;
  if (chimeCount >= CHIME.strikes) {
    // 最後一下的餘韻播完後收尾
    chimeStopTimer = setTimeout(stopChime, (CHIME.decaySeconds + 0.5) * 1000);
    return;
  }
  chimeTimer = setTimeout(strikeChime, randomBetween(CHIME.intervalMinSeconds, CHIME.intervalMaxSeconds) * 1000);
}

// 先把鈴聲檔載好並解碼，時間到才不會延遲；失敗就留 null，時間到改用程式風鈴
function loadChimeFile() {
  if (!audioCtx || chimeFileBuffer || chimeFileLoading) return;
  chimeFileLoading = fetch(CHIME_FILE.src)
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.arrayBuffer();
    })
    // 舊版 Safari 的 decodeAudioData 只支援 callback 寫法
    .then((data) => new Promise((resolve, reject) => audioCtx.decodeAudioData(data, resolve, reject)))
    .then((buffer) => { chimeFileBuffer = buffer; })
    .catch((err) => {
      if (isDev) console.warn('S7：鈴聲檔載入失敗，改用程式風鈴', err);
    })
    .finally(() => { chimeFileLoading = null; });
}

// 播鈴聲檔一次：音量從 0 淡入到 volume，結尾前淡出到 0，播完就停
function playChimeFile() {
  const { volume, fadeInSeconds, fadeOutSeconds } = CHIME_FILE;
  const now = audioCtx.currentTime;
  const duration = chimeFileBuffer.duration;
  const fadeIn = Math.min(fadeInSeconds, duration / 2);
  const fadeOut = Math.min(fadeOutSeconds, duration - fadeIn);
  const source = audioCtx.createBufferSource();
  source.buffer = chimeFileBuffer;
  const master = audioCtx.createGain();
  master.gain.setValueAtTime(0, now);
  master.gain.linearRampToValueAtTime(volume, now + fadeIn);
  master.gain.setValueAtTime(volume, now + duration - fadeOut);
  master.gain.linearRampToValueAtTime(0, now + duration);
  source.connect(master).connect(audioCtx.destination);
  source.start(now);
  source.stop(now + duration + 0.05);
  chime = { master, source };
  source.onended = () => { if (chime?.source === source) chime = null; };
}

function playChime() {
  if (!audioCtx || chime) return;
  if (chimeFileBuffer) {
    try {
      audioCtx.resume?.().catch(() => {});
      playChimeFile();
      return;
    } catch (err) {
      if (isDev) console.warn('S7：鈴聲檔播放失敗，改用程式風鈴', err);
      chime = null;
    }
  }
  try {
    audioCtx.resume?.().catch(() => {});
    const master = audioCtx.createGain(); // 由小聲慢慢變大聲
    const now = audioCtx.currentTime;
    // 這一小段的音量從 startVolumeRatio 慢慢變大到 volume（時間約為敲擊總長）
    const phraseSeconds = CHIME.strikes * (CHIME.intervalMinSeconds + CHIME.intervalMaxSeconds) / 2;
    master.gain.setValueAtTime(CHIME.volume * CHIME.startVolumeRatio, now);
    master.gain.linearRampToValueAtTime(CHIME.volume, now + phraseSeconds);
    master.connect(audioCtx.destination);
    chime = { master };
    chimeCount = 0;
    lastChimeNote = -1;
    strikeChime();
  } catch (err) {
    if (isDev) console.warn('S7：風鈴聲播放失敗', err);
  }
}

function stopChime() {
  clearTimeout(chimeTimer);
  clearTimeout(chimeStopTimer);
  chimeTimer = chimeStopTimer = null;
  if (!chime || !audioCtx) return;
  const { master, source } = chime;
  chime = null;
  try {
    const now = audioCtx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(0, now + CHIME.fadeOutSeconds);
    source?.stop(now + CHIME.fadeOutSeconds + 0.05); // 鈴聲檔：淡出後停止
  } catch {
    // 已經停掉就略過
  }
}

// 離開 S7 後把音訊模式改回預設，不影響其他聲音
function resetAudioSession() {
  const fade = Math.max(CHIME.fadeOutSeconds, AMBIENT.exitFadeSeconds);
  setTimeout(() => {
    if (!phase && navigator.audioSession) navigator.audioSession.type = 'auto';
  }, (fade + 0.2) * 1000);
}

// ===== 呼吸引導 =====
// 依開始後經過的秒數，算出現在在哪一步；超過引導時間回傳 null
function guideStepAt(t) {
  if (t < READY_SECONDS) return { key: 'ready', cycle: -1, remain: READY_SECONDS - t };
  let rest = t - READY_SECONDS;
  for (let cycle = 0; cycle < BREATH_CYCLES; cycle++) {
    for (const step of BREATH_PATTERN) {
      if (rest < step.seconds) return { key: step.key, cycle, remain: step.seconds - rest };
      rest -= step.seconds;
    }
  }
  return null;
}

// 圓圈與光暈一起變化：size＝'small'／'large'；seconds＝變化時間；stepKey 決定光暈亮度（CSS 的 data-step）
function setOrb(size, seconds, stepKey) {
  const orb = $('breath-orb');
  orb.style.setProperty('--breath-dur', `${seconds}s`);
  orb.style.setProperty('--breath-scale', String(CIRCLE_SCALE[size]));
  orb.dataset.step = stepKey;
}

function showStep(step) {
  $('breath-count').textContent = String(Math.ceil(step.remain));
  const id = `${step.cycle}-${step.key}`;
  if (id === lastStepId) return;
  lastStepId = id;

  $('breath-phase-label').textContent = step.key === 'ready' ? BREATH_TEXT.ready : BREATH_TEXT.phases[step.key];
  // 圓圈與光暈用這一步剩下的時間變化（切回網頁時也會接得上）
  const large = step.key === 'inhale' || step.key === 'hold';
  setOrb(large ? 'large' : 'small', step.remain, step.key);
  [...$('breath-dots').children].forEach((dot, i) => dot.classList.toggle('on', i <= step.cycle));
}

// 引導結束：浮現「可以閉上眼睛了」，畫面在剩下的時間裡慢慢變暗
function enterRest(now) {
  phase = 'rest';
  setOrb('small', 3, 'rest');
  $('breath-guide').classList.add('resting');
  $('breath-close-eyes').classList.add('show');
  const dim = $('breath-dim');
  dim.style.transitionDuration = `${(endAt - now) / 1000}s`;
  dim.style.opacity = String(DIM_MAX);
  if (isDev) console.log('S7：引導結束，開始變暗');
}

function tick() {
  if (phase !== 'guide' && phase !== 'rest') return;
  const now = Date.now();
  if (now >= endAt) {
    timeUp();
    return;
  }
  const step = guideStepAt((now - startAt) / 1000);
  if (step) showStep(step);
  else if (phase === 'guide') enterRest(now);
}

// 時間到：背景聲淡出；提醒聲開著就播風鈴並漸強、畫面慢慢變亮；之後點畫面任何地方離開
function timeUp() {
  phase = 'done';
  clearInterval(tickTimer);
  tickTimer = null;
  stopAmbient(AMBIENT.fadeOutSeconds);
  $('btn-breath-end').hidden = true;
  $('btn-breath-ambient').hidden = true;
  $('breath-guide').hidden = true;
  $('breath-done').hidden = false;
  const dim = $('breath-dim');
  dim.style.transitionDuration = `${CHIME.brightenSeconds}s`;
  dim.style.opacity = '0';
  if (getSoundOn()) {
    playChime();
    navigator.vibrate?.(VIBRATE_PATTERN);
  }
  if (isDev) console.log('S7：時間到，提醒聲', getSoundOn() ? '開' : '關');
}

// 點時長按鈕＝開始（這一下也用來準備音訊）
function beginGuide(minutes) {
  if (phase !== 'select') return;
  if (getSoundOn() || getAmbientOn()) unlockAudio();
  phase = 'guide';
  if (getAmbientOn()) startAmbient();

  // 時長短於或接近引導時間：引導結束後直接時間到
  let total = Math.max(minutes * 60, GUIDE_SECONDS);
  if (total - GUIDE_SECONDS < CLOSE_EYES_MIN_SECONDS) total = GUIDE_SECONDS;
  if (devSeconds > 0) total = devSeconds;
  startAt = Date.now();
  endAt = startAt + total * 1000;
  lastStepId = '';

  // 圓圈與光暈先回到小的大小，不播動畫
  setOrb('small', 0, 'ready');
  $('breath-select').hidden = true;
  $('breath-guide').hidden = false;
  void $('breath-orb').offsetWidth;

  tick();
  tickTimer = setInterval(tick, TICK_MS);
  if (isDev) console.log('S7：開始調息', minutes, '分鐘，總秒數', total);
}

// 回到初始畫面（選時長）
function resetScreen() {
  $('breath-select').hidden = false;
  $('breath-guide').hidden = true;
  $('breath-guide').classList.remove('resting');
  $('breath-close-eyes').classList.remove('show');
  $('breath-done').hidden = true;
  $('btn-breath-end').hidden = false;
  $('btn-breath-ambient').hidden = false;
  updateAmbientButton();
  const dim = $('breath-dim');
  dim.style.transitionDuration = '0s';
  dim.style.opacity = '0';
  $('breath-sound').checked = getSoundOn();
}

function updateAmbientButton() {
  $('btn-breath-ambient').textContent = getAmbientOn() ? BREATH_TEXT.ambientOn : BREATH_TEXT.ambientOff;
}

// 從 S6 進入；onDone(tree) 在離開時呼叫（F9 的 finishHug）
export function openBreath(tree, onDone) {
  if (phase) return;
  breathTree = tree;
  onBreathDone = onDone;
  phase = 'select';
  setForestDucked(true); // 全站森林背景音淡出，讓給調息風聲與鈴聲
  resetScreen();
  $('s7').hidden = false;
  // S6 那一筆瀏覽紀錄改成 S7：返回手勢＝提前結束
  history.replaceState({ screen: 'breath' }, '');
  requestWakeLock();
  if (isDev) console.log('S7：選時長', tree?.id, tree?.name_zh);
}

// 離開 S7：時間到後點畫面、按「結束」、返回手勢都走這裡；擁抱已完成，一律交給 F9
function closeBreath(reason) {
  if (!phase) return;
  const tree = breathTree;
  const done = onBreathDone;
  phase = null;
  breathTree = null;
  onBreathDone = null;
  clearInterval(tickTimer);
  tickTimer = null;
  stopAmbient(AMBIENT.exitFadeSeconds);
  stopChime();
  setForestDucked(false); // 離開調息：森林背景音淡入
  resetAudioSession();
  releaseWakeLock();
  $('s7').hidden = true;
  // 不退瀏覽紀錄：S8 沿用目前這一筆，送出後才退回地圖（見 end.js）
  if (isDev) console.log('S7：離開', reason);
  done?.(tree);
}

// ===== 初始化文案與事件 =====
$('breath-sound-note').textContent = BREATH_TEXT.soundNote;
$('breath-select-title').textContent = BREATH_TEXT.selectTitle;
$('breath-sound-label').textContent = BREATH_TEXT.soundLabel;
$('breath-comfort-note').textContent = BREATH_TEXT.comfortNote;
$('btn-breath-end').textContent = BREATH_TEXT.end;
$('btn-breath-end').setAttribute('aria-label', BREATH_TEXT.endLabel);
$('breath-close-eyes').textContent = BREATH_TEXT.closeEyes;
$('breath-done-text').textContent = BREATH_TEXT.done;
$('breath-done-hint').textContent = BREATH_TEXT.doneHint;
$('btn-breath-ok').textContent = BREATH_TEXT.ok;

BREATH_DURATIONS.forEach((minutes) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = BREATH_TEXT.minutes(minutes);
  btn.addEventListener('click', () => beginGuide(minutes));
  $('breath-durations').append(btn);
});
for (let i = 0; i < BREATH_CYCLES; i++) $('breath-dots').append(document.createElement('span'));

$('breath-sound').addEventListener('change', (e) => setSoundOn(e.target.checked));
$('btn-breath-end').addEventListener('click', () => closeBreath('end'));
// 背景聲開關：選時長、引導、閉眼期間都在；調息中切換會立刻淡入／淡出
$('btn-breath-ambient').addEventListener('click', (e) => {
  e.stopPropagation();
  const on = !getAmbientOn();
  setAmbientOn(on);
  updateAmbientButton();
  if (phase !== 'guide' && phase !== 'rest') return; // 還沒開始：按開始時才會播
  if (on) {
    unlockAudio();
    startAmbient();
  } else {
    stopAmbient(AMBIENT.exitFadeSeconds);
  }
});
// 只有時間到之後，點畫面任何地方（含「好」）才離開；引導與變暗期間點畫面沒有反應
$('s7').addEventListener('click', () => {
  if (phase === 'done') closeBreath('done');
});

window.addEventListener('popstate', () => {
  if (!phase || history.state?.screen === 'breath') return;
  closeBreath('back');
});

// 切到別的 App 再回來：重新申請常亮、恢復音訊，並依結束時刻補上進度
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !phase) return;
  requestWakeLock();
  audioCtx?.resume?.().catch(() => {});
  tick();
});
