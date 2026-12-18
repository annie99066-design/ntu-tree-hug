// 畫面切換
import { initMap } from './map.js';
import { loadImages, showLoading, hideLoading } from './loading.js';
import { preloadHugImages } from './hug.js';
import { flushPending } from './api.js';
import { startIntro } from './intro.js';
import { getSeenGuide } from './storage.js';
import './menu.js';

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

// S1 點畫面後：第一次進 S2 說明，之後直接進 S4
function afterIntro() {
  if (!getSeenGuide()) {
    // TODO F2／F3：S2 說明、S3 臂展設定完成後改成進 S2（看過說明由 F2 記下）
    enterMap();
    return;
  }
  enterMap();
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
    startIntro(afterIntro);
  });
}
