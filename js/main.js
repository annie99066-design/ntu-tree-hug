// 畫面切換
import { initTheme } from './theme.js'; // 最先載入：先套用白天／夜晚
import { initMap } from './map.js';
import { loadImages, showLoading, hideLoading } from './loading.js';
import { preloadHugImages } from './hug.js';
import { flushPending } from './api.js';
import { startIntro, prepareIntroIdle, fadeInIntroTodo } from './intro.js';
import { getSeenGuide, setSeenGuide } from './storage.js';
import { startGuideFlow } from './guide.js';
import { initPaperButtons } from './paper.js';
import './menu.js';
import './puck.js';
import { initForest } from './forest.js';
import { initIcons } from './icons.js';
import { initFrames } from './frames.js';

initTheme();
initForest(); // 森林背景音：第一次點擊後才開始

// 開發用：?layout 時加開「夜晚與紙紋」調整視窗（地圖畫面用）
if (new URLSearchParams(location.search).has('layout')) {
  import('./dev-layout.js')
    .then((mod) => mod.initNightPanel())
    .catch((err) => console.error('夜晚調整視窗載入失敗', err));
}

// 所有按鈕套用手繪感紙片框（之後新增的按鈕也會自動套用）
initPaperButtons();

// 圖示（data-icon）與 Kenney 邊框（?layout 可切換比較）
initIcons();
initFrames();

// 網址加上 ?dev 可跳過開場動畫（只供開發測試）
const isDev = new URLSearchParams(location.search).has('dev');

// 開場要用的圖（SPEC F1）：全部載完才開始播放開場
const pad = (n) => String(n).padStart(2, '0');
const INTRO_IMAGES = [
  'assets/intro/room.webp',
  ...[1, 2, 3].map((n) => `assets/intro/sit-${pad(n)}.webp`),
  ...Array.from({ length: 12 }, (_, i) => `assets/intro/leaf-${pad(i + 1)}.webp`),
  ...[1, 2, 3].map((n) => `assets/intro/leaf-idle-${pad(n)}.webp`),
];

function showScreen(id) {
  document.querySelectorAll('.screen').forEach((el) => {
    el.hidden = el.id !== id;
  });
}

// 進入 S4：畫面顯示後才建立地圖，Leaflet 才能算對尺寸
function enterMap() {
  showScreen('s4');
  // 地圖建立後，在背景預先載入擁抱畫面的圖
  Promise.resolve(initMap()).finally(preloadHugImages);
  // 上次沒送成功（或在 S8 直接關掉網頁）的擁抱紀錄，這次補送
  flushPending();
}

// 開場之後（F2）：
//   第一次：S1 字幕 → S2 第 2–4 頁 → S3 臂展 → 淡回 S1 停留循環、今日事項 → S4（全程不能跳過）
//   第二次以後：S1 字幕 → S2 第 2–4 頁（可 skip）→ 淡回 S1 停留循環、今日事項 → S4
// 走到 S4 才記「看過說明」；第一次中途關掉網頁，下次重新走完整流程
function startStoryFlow(firstTime) {
  startGuideFlow({
    withArmSpan: firstTime, // 第二次以後不經過 S3（臂展從選單改）
    // S2／S3 還蓋著：S1 接著播停留循環（不重播飄落、不停第 1 格），在底下顯示
    beforeLeave: () => {
      prepareIntroIdle();
      document.getElementById('s1').hidden = false;
    },
    // 上面那層淡出完成，房間已露出：淡入今日事項，點一下進 S4（今日事項不能跳過）
    afterLeave: () => {
      fadeInIntroTodo(() => {
        setSeenGuide();
        enterMap();
      });
    },
  });
}

if (isDev) {
  hideLoading();
  enterMap();
} else {
  // 載入畫面一開始就顯示（index.html 沒有 hidden），開場的圖載完才進 S1
  showLoading();
  loadImages(INTRO_IMAGES).then(() => {
    hideLoading();
    showScreen('s1');
    // 開場每次都完整播放；點第 1 句字幕後進 S2
    const firstTime = !getSeenGuide();
    startIntro(() => startStoryFlow(firstTime));
  });
}
