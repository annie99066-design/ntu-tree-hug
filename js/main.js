// 畫面切換
import { initMap } from './map.js';
import { loadImages, showLoading, hideLoading } from './loading.js';
import { preloadHugImages } from './hug.js';
import { flushPending } from './api.js';
import { startIntro, prepareIntroIdle, fadeInIntroTodo } from './intro.js';
import { getSeenGuide, setSeenGuide } from './storage.js';
import { startGuideFlow } from './guide.js';
import { initPaperButtons } from './paper.js';
import './menu.js';

// 所有按鈕套用手繪感紙片框（之後新增的按鈕也會自動套用）
initPaperButtons();

// 網址加上 ?dev 可跳過開場動畫（只供開發測試）
const isDev = new URLSearchParams(location.search).has('dev');

// 開場要用的圖（SPEC F1）：全部載完才開始播放開場
const pad = (n) => String(n).padStart(2, '0');
const INTRO_IMAGES = [
  'assets/intro/room.png',
  ...[1, 2, 3].map((n) => `assets/intro/sit-${pad(n)}.png`),
  ...Array.from({ length: 12 }, (_, i) => `assets/intro/leaf-${pad(i + 1)}.png`),
  ...[1, 2, 3].map((n) => `assets/intro/leaf-idle-${pad(n)}.png`),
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

// 第一次（F2）：S1 字幕 → S2 第 2–4 頁 → S3 臂展 → 淡回 S1 停留循環、今日事項 → S4
// 走到 S4 才記「看過說明」；中途關掉網頁，下次重新走完整流程
function startFirstFlow() {
  startGuideFlow({
    // S3 還蓋著：S1 接著播停留循環（不重播飄落、不停第 1 格），在 S3 底下顯示
    beforeLeave: () => {
      prepareIntroIdle();
      document.getElementById('s1').hidden = false;
    },
    // S3 淡出完成，房間已露出：淡入今日事項，點一下進 S4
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
    // 第二次以後：動畫 → 今日事項 → S4
    const firstTime = !getSeenGuide();
    startIntro(enterMap, { firstTime, onCaption: startFirstFlow });
  });
}
