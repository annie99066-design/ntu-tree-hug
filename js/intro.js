// F1 開場動畫（S1）：房間、小人坐姿循環、葉子飄落後停留循環，最後淡入文字
// 第二次以後：淡入待辦清單「今日事項」，點一下進 S4
// 第一次：淡入第 1 句字幕，點一下進 S2；S3 之後用 prepareIntroIdle()＋fadeInIntroTodo() 回到停留循環、淡入今日事項
// 第二次以後右上角有 skip：同樣用 prepareIntroIdle()＋fadeInIntroTodo()
import { INTRO_TEXT } from './content.js';
import { unlockAudio } from './breath.js';

// ===== 可調整的數值 =====
const START_HOLD_MS = 1000; // 開頭先停在房間＋坐姿第 1 格多久，再開始坐姿循環與葉子飄落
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
let forceIdle = false;  // true：直接播停留循環（不重播飄落、不停在第 1 格），也不再自動出文字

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

// 文字直接消失（不淡出）
function hideTextNow(box) {
  box.style.transition = 'none';
  box.classList.remove('show');
}

// 步驟一：把 S1 準備成「房間＋坐姿循環＋葉子停在頭上」，清掉字幕與 skip（不改 S1 的 hidden，由呼叫端決定）
export function prepareIntroIdle() {
  forceIdle = true;
  hideTextNow($('intro-caption'));
  hideTextNow($('intro-text'));
  $('intro-skip').hidden = true;
  resume();
}

// 步驟二：淡入今日事項；淡入完成後點一下呼叫 onDone（S4）
export function fadeInIntroTodo(onDone) {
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

  // 第二次以後才有 skip：跳到停留循環、淡入今日事項（今日事項不跳過）；這一下解鎖音訊
  const skip = $('intro-skip');
  skip.textContent = INTRO_TEXT.skip;
  skip.hidden = !!options.firstTime;
  skip.addEventListener('click', (e) => {
    e.stopPropagation(); // 不算成點畫面
    unlockAudio();
    prepareIntroIdle();
    fadeInIntroTodo(onDone);
  }, { once: true });

  const leafFallMs = (LEAF_FRAMES.length / LEAF_FPS) * 1000;
  const textAt = START_HOLD_MS + leafFallMs + HOLD_MS;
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

    const idleIndex = () => LEAF_FRAMES.length
      + (Math.floor((t / 1000) * LEAF_IDLE_FPS) % IDLE_FRAMES.length);

    if (forceIdle) {
      // 停留循環：坐姿循環＋葉子停在頭上
      shownSit = show(shownSit, sitImgs[Math.floor((t / 1000) * SIT_FPS) % SIT_FRAMES.length]);
      shownLeaf = show(shownLeaf, leafImgs[idleIndex()]);
    } else if (t < START_HOLD_MS) {
      // 開頭：只有房間＋坐姿第 1 格，葉子還沒出現
      shownSit = show(shownSit, sitImgs[0]);
    } else {
      const a = t - START_HOLD_MS;
      shownSit = show(shownSit, sitImgs[Math.floor((a / 1000) * SIT_FPS) % SIT_FRAMES.length]);
      let leafIndex = Math.floor((a / 1000) * LEAF_FPS);
      if (leafIndex >= LEAF_FRAMES.length) {
        const idle = Math.floor(((a - leafFallMs) / 1000) * LEAF_IDLE_FPS) % IDLE_FRAMES.length;
        leafIndex = LEAF_FRAMES.length + idle;
      }
      shownLeaf = show(shownLeaf, leafImgs[leafIndex]);
    }

    // 文字出現前點畫面不反應；skip 或回到停留循環後不再自動出文字
    if (!textShown && !forceIdle && t >= textAt) {
      textShown = true;
      if (options.firstTime) {
        fadeInText($('intro-caption'), () => {
          pause();
          unlockAudio(); // 這一下解鎖音訊（之後提醒聲才放得出來）
          options.onCaption?.();
        });
      } else {
        $('intro-skip').hidden = true;
        showTodo(onDone);
      }
    }
    rafId = requestAnimationFrame(frame);
  }
  frameFn = frame;

  decodeAll([room, ...sitImgs, ...leafImgs]).then(resume);
}
