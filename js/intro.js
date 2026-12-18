// F1 開場動畫（S1）：房間、小人坐姿循環、葉子飄落後停留循環，最後淡入文字
// 第二次以後：淡入待辦清單「今日事項」，點一下進 S4
// 第一次：淡入第 1 句字幕，點一下進 S2；S3 之後用 showIntroTodo() 回到停留循環、淡入今日事項
import { INTRO_TEXT } from './content.js';
import { unlockAudio } from './breath.js';

// ===== 可調整的數值 =====
const SIT_FPS = 4;          // 小人坐姿每秒幾格（3 格循環）
const LEAF_FPS = 12;        // 葉子飄落每秒幾格（12 格播一次）
const LEAF_IDLE_FPS = 4;    // 葉子停在頭上的循環每秒幾格（3 格循環）
const LEAF_OFFSET = { x: 0, y: 0 }; // 葉子整組位移（單位：圖寬／圖高的 %）
const HOLD_MS = 2000;       // 葉子停留循環播多久後淡入文字
const TEXT_FADE_MS = 1200;  // 文字淡入時間；淡入完成後才接受點擊

const pad = (n) => String(n).padStart(2, '0');
const ROOM = 'assets/intro/room.png';
const SIT_FRAMES = [1, 2, 3].map((n) => `assets/intro/sit-${pad(n)}.png`);
const LEAF_FRAMES = Array.from({ length: 12 }, (_, i) => `assets/intro/leaf-${pad(i + 1)}.png`);
const IDLE_FRAMES = [1, 2, 3].map((n) => `assets/intro/leaf-idle-${pad(n)}.png`);

const $ = (id) => document.getElementById(id);

// 每一格都先放一張 img 疊在一起，播放時只切換哪一張顯示（避免 iPhone 換 src 時閃爍）
function makeLayer(parent, srcList) {
  return srcList.map((src) => {
    const img = document.createElement('img');
    img.src = src;
    img.alt = '';
    img.style.visibility = 'hidden';
    parent.appendChild(img);
    return img;
  });
}

// 開播前每張圖都 decode，失敗也不卡住
function decodeAll(imgs) {
  return Promise.all(imgs.map((img) => (img.decode ? img.decode().catch(() => {}) : null)));
}

// 播放狀態（S3 之後回到 S1 時接著播）
let rafId = 0;
let frameFn = null;

function pause() {
  cancelAnimationFrame(rafId);
  rafId = 0;
}

function resume() {
  if (!rafId && frameFn) rafId = requestAnimationFrame(frameFn);
}

// 淡入一個文字區塊，淡入完成後才接受點擊；點一下呼叫 onTap（只觸發一次）
function fadeInText(box, onTap) {
  box.style.transition = `opacity ${TEXT_FADE_MS}ms ease`;
  box.classList.add('show');
  let canTap = false;
  setTimeout(() => { canTap = true; }, TEXT_FADE_MS);
  function handler() {
    if (!canTap) return;
    $('s1').removeEventListener('click', handler);
    onTap();
  }
  $('s1').addEventListener('click', handler);
}

// 待辦清單：點一下就停住動畫、進下一個畫面；這一下同時解鎖音訊
function showTodo(onDone) {
  fadeInText($('intro-text'), () => {
    pause();
    unlockAudio();
    onDone();
  });
}

// 第一次流程最後（S3 之後）：回到 S1 的停留循環，淡入今日事項
export function showIntroTodo(onDone) {
  const caption = $('intro-caption');
  caption.style.transition = 'none'; // 字幕直接消失，不跟今日事項疊在一起淡出
  caption.classList.remove('show');
  resume();
  showTodo(onDone);
}

// options.firstTime：true 時出第 1 句字幕，點一下呼叫 options.onCaption（動畫先停住，S1 不關閉）
export function startIntro(onDone, options = {}) {
  const room = $('intro-room');
  const sitLayer = $('intro-sit');
  const leafLayer = $('intro-leaf');

  room.src = ROOM;
  const sitImgs = makeLayer(sitLayer, SIT_FRAMES);
  const leafImgs = makeLayer(leafLayer, [...LEAF_FRAMES, ...IDLE_FRAMES]);
  leafLayer.style.transform = `translate(${LEAF_OFFSET.x}%, ${LEAF_OFFSET.y}%)`;

  $('intro-todo').textContent = INTRO_TEXT.todo;
  $('intro-todo-en').textContent = INTRO_TEXT.todoEn;
  $('intro-hint').textContent = INTRO_TEXT.hint;
  $('intro-caption-zh').textContent = INTRO_TEXT.caption;
  $('intro-caption-en').textContent = INTRO_TEXT.captionEn;
  $('intro-caption-hint').textContent = INTRO_TEXT.hint;

  const leafFallMs = (LEAF_FRAMES.length / LEAF_FPS) * 1000;
  const textAt = leafFallMs + HOLD_MS;
  let startTime = null;
  let textShown = false;
  let shownSit = null;
  let shownLeaf = null;

  function show(prev, next) {
    if (prev === next) return next;
    next.style.visibility = 'visible';
    if (prev) prev.style.visibility = 'hidden';
    return next;
  }

  // 依經過時間算出每一層該顯示第幾格，坐姿與葉子不會越播越不同步
  function frame(now) {
    startTime ??= now;
    const t = now - startTime;

    const sitIndex = Math.floor((t / 1000) * SIT_FPS) % SIT_FRAMES.length;
    shownSit = show(shownSit, sitImgs[sitIndex]);

    let leafIndex = Math.floor((t / 1000) * LEAF_FPS);
    if (leafIndex >= LEAF_FRAMES.length) {
      const idle = Math.floor(((t - leafFallMs) / 1000) * LEAF_IDLE_FPS) % IDLE_FRAMES.length;
      leafIndex = LEAF_FRAMES.length + idle;
    }
    shownLeaf = show(shownLeaf, leafImgs[leafIndex]);

    // 文字出現前點畫面不反應
    if (!textShown && t >= textAt) {
      textShown = true;
      if (options.firstTime) {
        fadeInText($('intro-caption'), () => {
          pause();
          unlockAudio(); // 這一下解鎖音訊（之後提醒聲才放得出來）
          options.onCaption?.();
        });
      } else {
        showTodo(onDone);
      }
    }
    rafId = requestAnimationFrame(frame);
  }
  frameFn = frame;

  decodeAll([room, ...sitImgs, ...leafImgs]).then(resume);
}
