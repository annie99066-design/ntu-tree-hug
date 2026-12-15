// 畫面切換
import { initMap } from './map.js';

// 網址加上 ?dev 可跳過開場動畫（只供開發測試）
const isDev = new URLSearchParams(location.search).has('dev');

// 開場動畫佔位畫面停留時間（F1 完成後改成動畫結束時切換）
const INTRO_PLACEHOLDER_MS = 1500;

function showScreen(id) {
  document.querySelectorAll('.screen').forEach((el) => {
    el.hidden = el.id !== id;
  });
}

// 進入 S4：畫面顯示後才建立地圖，Leaflet 才能算對尺寸
function enterMap() {
  showScreen('s4');
  initMap();
}

// TODO F2／F3：第一次進入時，S1 之後先進 S2 說明、S3 臂展設定
if (isDev) {
  enterMap();
} else {
  showScreen('s1');
  setTimeout(enterMap, INTRO_PLACEHOLDER_MS);
}
