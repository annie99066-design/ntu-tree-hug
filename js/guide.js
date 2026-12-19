// F2 說明（S2 第 2–4 頁、「紀錄放哪？」面板）與 F3 臂展設定（S3）
// 打開方式：
//   開場之後（每次都有）：main.js 呼叫 startGuideFlow()
//     第一次：S2 → S3 →（交回 main.js）回到 S1 今日事項；全程不能跳過
//     第二次以後：S2 →（交回 main.js）回到 S1 今日事項；S2 右上角有 skip
//   從選單：menu.js 先 pushState（guide／armspan），再呼叫 openGuideFromMenu()／openArmSpanFromMenu()；
//           返回手勢回選單（瀏覽紀錄由 popstate 處理）
import { GUIDE_TEXT, RECORDS_TEXT, ARMSPAN_TEXT } from './content.js';
import { ARM_SPAN, getArmSpan, setArmSpan } from './storage.js';
import { refreshRecommendation } from './map.js';
import { guideIconSrc } from './tree-icons.js';

// ===== 可調整的數值 =====
const PAGE_FADE_MS = 700;    // 每頁淡入時間；淡入完成後才接受點擊
const SCREEN_FADE_MS = 500;  // 畫面之間淡入淡出（S1 ↔ S2、S3 → S1）
const ME_HUE_RANGE = 15;     // 臂展小人顏色變化幅度（度）：130 cm 偏暖、200 cm 偏綠

const $ = (id) => document.getElementById(id);
const pages = [...document.querySelectorAll('#s2 .guide-page')];

let guideMode = null;     // 'first'（第一次）｜'again'（第二次以後，可 skip）｜'menu'｜null（S2 沒打開）
let armMode = null;       // 'first'｜'menu'｜null（S3 沒打開）
let pageIndex = 0;
let maxSeen = 0;          // 看過的最後一頁（小圓點只能點看過的頁）
let canTap = false;
let roomHooks = null;     // 開場之後的流程：{ beforeLeave, afterLeave }
let leaving = false;      // 正在回到房間（避免 skip 與點畫面重複觸發）

/* ===== 畫面淡入淡出 ===== */
function fadeOut(el) {
  el.style.transition = `opacity ${SCREEN_FADE_MS}ms ease`;
  el.style.opacity = '0';
  return new Promise((resolve) => setTimeout(() => {
    el.hidden = true;
    el.style.opacity = '';
    resolve();
  }, SCREEN_FADE_MS));
}

function fadeIn(el) {
  el.style.transition = 'none';
  el.style.opacity = '0';
  el.hidden = false;
  void el.offsetWidth; // 先套用 opacity 0 再開始淡入
  el.style.transition = `opacity ${SCREEN_FADE_MS}ms ease`;
  el.style.opacity = '1';
  return new Promise((resolve) => setTimeout(resolve, SCREEN_FADE_MS));
}

/* ===== S2 第 2–4 頁 ===== */
// 頁數小圓點：目前頁實心；看過的頁可以點，還沒看過的不能點
const dots = pages.map((_, n) => {
  const dot = document.createElement('button');
  dot.type = 'button';
  dot.className = 'guide-dot no-paper';
  dot.setAttribute('aria-label', GUIDE_TEXT.dotLabel(n + 1));
  dot.addEventListener('click', () => {
    if (n <= maxSeen && n !== pageIndex) showPage(n);
  });
  $('guide-dots').append(dot);
  return dot;
});

function updateDots() {
  dots.forEach((dot, n) => {
    dot.classList.toggle('current', n === pageIndex);
    dot.disabled = n > maxSeen;
  });
}

function showPage(i) {
  pageIndex = i;
  maxSeen = Math.max(maxSeen, i);
  updateDots();
  canTap = false;
  pages.forEach((page, n) => {
    page.classList.toggle('show', n === i);
  });
  const last = i === pages.length - 1;
  // 從選單重看：最後一頁改成「返回」按鈕，不再點一下換頁
  const menuLast = guideMode === 'menu' && last;
  $('guide-back').hidden = !menuLast;
  $('guide-tap').hidden = menuLast;
  // skip 只在第二次以後；第一次與選單重看都沒有
  $('guide-skip').hidden = guideMode !== 'again';
  setTimeout(() => { canTap = true; }, PAGE_FADE_MS);
}

function onGuideTap(e) {
  if (!canTap || e.target.closest('button')) return;
  if (pageIndex < pages.length - 1) {
    showPage(pageIndex + 1);
  } else if (guideMode === 'first') {
    canTap = false;
    guideMode = null;
    goArmSpan();
  } else if (guideMode === 'again') {
    canTap = false;
    returnToRoom($('s2'));
  }
}

// 第一次：S2 第 4 頁之後進 S3
async function goArmSpan() {
  await fadeOut($('s2'));
  armMode = 'first';
  initArmSpan();
  await fadeIn($('s3'));
}

// 回到房間（S3 結束、第二次以後 S2 走完或按 skip 共用）：
// 上面那層（S2／S3，z-index 較高、不透明）還完整蓋著時，先呼叫 beforeLeave 在底下準備好 S1，
// 再淡出上面那層，直接露出正在播停留循環的房間；淡出完成後呼叫 afterLeave（淡入今日事項）
async function returnToRoom(el) {
  if (leaving || !roomHooks) return;
  leaving = true;
  guideMode = null;
  armMode = null;
  roomHooks.beforeLeave?.();
  await fadeOut(el);
  leaving = false;
  roomHooks.afterLeave?.();
}

// 開場點字幕後呼叫：S1 淡出 → S2 淡入
// hooks.withArmSpan：true＝第一次（S2 → S3，不能跳過）；false＝第二次以後（S2 → 房間，可 skip）
// hooks.beforeLeave／afterLeave：見 returnToRoom()
export async function startGuideFlow(hooks) {
  roomHooks = hooks;
  guideMode = hooks.withArmSpan ? 'first' : 'again';
  await fadeOut($('s1'));
  maxSeen = 0;
  showPage(0);
  fadeIn($('s2'));
}

// 從選單「重看說明」：menu.js 已 pushState({screen:'guide'})
export function openGuideFromMenu() {
  guideMode = 'menu';
  $('s2').hidden = false;
  maxSeen = 0; // 每次重看都從第 2 頁開始重新記
  showPage(0);
}

/* ===== 「紀錄放哪？」面板 ===== */
function openRecords() {
  history.pushState({ screen: 'records' }, '');
  $('records').hidden = false;
}

/* ===== S3 臂展 ===== */
function updateArmPreview() {
  const cm = Number($('armspan-range').value);
  $('armspan-value').textContent = ARMSPAN_TEXT.value(cm);
  // 小人隨數值等比縮放（160 cm＝原尺寸），顏色輕微變化
  const ratio = cm / ARM_SPAN.default;
  const mid = (ARM_SPAN.min + ARM_SPAN.max) / 2;
  const hue = ((cm - mid) / ((ARM_SPAN.max - ARM_SPAN.min) / 2)) * ME_HUE_RANGE;
  const me = $('armspan-me');
  me.style.transform = `scale(${ratio.toFixed(3)})`;
  me.style.filter = `hue-rotate(${hue.toFixed(1)}deg)`;
}

function initArmSpan() {
  const range = $('armspan-range');
  range.value = String(getArmSpan());
  $('armspan-ok').textContent = armMode === 'menu' ? ARMSPAN_TEXT.done : ARMSPAN_TEXT.go;
  updateArmPreview();
}

// 從選單「修改臂展」：menu.js 已 pushState({screen:'armspan'})
export function openArmSpanFromMenu() {
  armMode = 'menu';
  initArmSpan();
  $('s3').hidden = false;
}

// 存檔；從選單打開時，存完立刻重新推薦
function saveArmSpan() {
  setArmSpan($('armspan-range').value);
  if (armMode === 'menu') refreshRecommendation();
}

async function onArmOk() {
  if (armMode === 'menu') {
    history.back(); // popstate 時存檔並關閉
    return;
  }
  if (armMode !== 'first') return;
  saveArmSpan();
  returnToRoom($('s3'));
}

/* ===== 返回手勢 ===== */
function onPopState() {
  const screen = history.state?.screen;
  $('records').hidden = screen !== 'records';
  // 從選單打開的 S2／S3：離開對應的瀏覽紀錄就關閉
  if (guideMode === 'menu' && screen !== 'guide' && screen !== 'records') {
    guideMode = null;
    $('s2').hidden = true;
  }
  if (armMode === 'menu' && screen !== 'armspan') {
    saveArmSpan();
    armMode = null;
    $('s3').hidden = true;
  }
}

/* ===== 初始化文案與事件 ===== */
// S2 中文句子：每個全形標點（頓號除外）後面換行；搭配 CSS .guide-lines 的 white-space: pre-line
const breakAfterPunct = (text) => text.replace(/([，。？！；：])(?!$)/g, '$1\n');

$('guide-records-btn').textContent = GUIDE_TEXT.recordsBtn;
$('guide-p2').textContent = breakAfterPunct(GUIDE_TEXT.page2);
$('guide-p2-en').textContent = GUIDE_TEXT.page2En;
$('guide-p3-title').textContent = GUIDE_TEXT.page3Title;
$('guide-p3-foot').textContent = breakAfterPunct(GUIDE_TEXT.page3Foot);
$('guide-p4-quote').textContent = GUIDE_TEXT.page4Quote;
$('guide-p4-source').textContent = GUIDE_TEXT.page4Source;
$('guide-p4').textContent = breakAfterPunct(GUIDE_TEXT.page4);
$('guide-tap').textContent = GUIDE_TEXT.tapHint;
$('guide-back').setAttribute('aria-label', GUIDE_TEXT.back); // 只有圖示（Arrow_Left_01）
$('guide-skip').textContent = GUIDE_TEXT.skip;
pages.forEach((page) => { page.style.transition = `opacity ${PAGE_FADE_MS}ms ease`; });

// 姿勢圖：預設用素材包圖示（js/icons.js 依 data-icon 畫、跟著主題換色）；hand 為 true 時改用手繪檔
GUIDE_TEXT.poses.forEach(({ icon, src, hand, label }) => {
  const fig = document.createElement('figure');
  fig.className = 'guide-pose';
  let pic;
  if (hand) {
    pic = document.createElement('img');
    pic.src = src;
    pic.alt = label;
  } else {
    pic = document.createElement('div');
    pic.className = 'guide-pose-icon';
    pic.dataset.icon = icon;
    pic.setAttribute('role', 'img');
    pic.setAttribute('aria-label', label);
  }
  const cap = document.createElement('figcaption');
  cap.textContent = label;
  fig.append(pic, cap);
  $('guide-poses').append(fig);
});

// 地圖上的樹：每列＝樹圖（可疊鬍子／愛心）＋一句話
$('guide-trees-title').textContent = GUIDE_TEXT.mapTreesTitle;
GUIDE_TEXT.mapTrees.forEach(({ icons, text }) => {
  const li = document.createElement('li');
  const pic = document.createElement('span');
  pic.className = 'guide-tree-pic';
  icons.forEach((name) => {
    const img = document.createElement('img');
    img.dataset.tree = name;
    img.alt = '';
    pic.append(img);
  });
  const label = document.createElement('span');
  label.textContent = text;
  li.append(pic, label);
  $('guide-trees').append(li);
});

// 樹圖依主題換圖：夜晚用和地圖一樣的換色版；主題切換時重新換
async function refreshGuideTrees() {
  const imgs = [...$('guide-trees').querySelectorAll('img[data-tree]')];
  await Promise.all(imgs.map(async (img) => { img.src = await guideIconSrc(img.dataset.tree); }));
}
refreshGuideTrees();
window.addEventListener('themechange', refreshGuideTrees);

$('records-title').textContent = RECORDS_TEXT.title;
$('records-close').textContent = RECORDS_TEXT.close;
RECORDS_TEXT.lines.forEach((line) => {
  const p = document.createElement('p');
  p.textContent = line;
  $('records-lines').append(p);
});

$('armspan-title').textContent = ARMSPAN_TEXT.title;
$('armspan-title-en').textContent = ARMSPAN_TEXT.titleEn;
$('armspan-desc').textContent = ARMSPAN_TEXT.desc;
const range = $('armspan-range');
range.min = String(ARM_SPAN.min);
range.max = String(ARM_SPAN.max);
range.value = String(getArmSpan());
updateArmPreview();

$('s2').addEventListener('click', onGuideTap);
$('guide-records-btn').addEventListener('click', openRecords);
$('guide-skip').addEventListener('click', () => {
  if (guideMode === 'again') returnToRoom($('s2'));
});
$('guide-back').addEventListener('click', () => history.back());
$('records-close').addEventListener('click', () => history.back());
range.addEventListener('input', updateArmPreview);
$('armspan-ok').addEventListener('click', onArmOk);
window.addEventListener('popstate', onPopState);
