// 載入畫面與圖片預先載入（開場、擁抱共用）
import { LOADING_TEXT } from './content.js';
import { applyCrop } from './crop.js';

// ===== 可調整的數值 =====
// 載入畫面暫時沿用開場的房間背景與葉子停留循環（不放小人）
const LOADING_ROOM = 'assets/intro/room.webp';
const LOADING_FRAMES = [1, 2, 3].map((n) => `assets/intro/leaf-idle-0${n}.webp`);
const LOADING_FPS = 4;
const SHOW_DELAY_MS = 1000;   // 載入畫面停留超過這麼久，才出現葉子與文字（很快載完就不閃一下）
const LOAD_TIMEOUT_MS = 20000; // 最多等這麼久；網路很慢時不讓使用者卡在載入畫面

const $ = (id) => document.getElementById(id);
const pending = new Map(); // src → 載入中的 Promise
const loaded = new Set();  // 已載入並解碼的 src
const keep = [];           // 留住 Image 物件，解碼後的圖才不會被丟掉
let frameTimer = null;
let delayTimer = null;

// 載入並解碼一張圖；失敗也算完成（不卡住），下次再呼叫會重試
export function loadImage(src) {
  if (loaded.has(src)) return Promise.resolve(true);
  if (!pending.has(src)) {
    const promise = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const decoded = img.decode ? img.decode().catch(() => {}) : Promise.resolve();
        decoded.then(() => {
          loaded.add(src);
          keep.push(img);
          pending.delete(src);
          resolve(true);
        });
      };
      img.onerror = () => {
        pending.delete(src);
        console.warn('圖片載入失敗', src);
        resolve(false);
      };
      img.src = src;
    });
    pending.set(src, promise);
  }
  return pending.get(src);
}

// 全部載完（或超過 LOAD_TIMEOUT_MS）才 resolve
export function loadImages(list) {
  const all = Promise.all(list.map(loadImage));
  const timeout = new Promise((resolve) => setTimeout(resolve, LOAD_TIMEOUT_MS));
  return Promise.race([all, timeout]);
}

export function areLoaded(list) {
  return list.every((src) => loaded.has(src));
}

// 換葉子那一格（裁掉透明邊的圖放回原位）
function setLeaf(src) {
  const leaf = $('loading-leaf');
  leaf.src = src;
  applyCrop(leaf, src);
}

// 顯示載入畫面：房間與葉子圖載好前，先只有背景色與「載入中…」
export function showLoading() {
  const box = $('loading');
  box.hidden = false;
  if (frameTimer) return;
  box.classList.add('loading-wait'); // 先只有房間背景，葉子與文字隱藏
  delayTimer = setTimeout(() => box.classList.remove('loading-wait'), SHOW_DELAY_MS);
  [LOADING_ROOM, ...LOADING_FRAMES].forEach(loadImage);
  let index = 0;
  setLeaf(LOADING_FRAMES[0]);
  frameTimer = setInterval(() => {
    index = (index + 1) % LOADING_FRAMES.length;
    setLeaf(LOADING_FRAMES[index]);
  }, 1000 / LOADING_FPS);
}

export function hideLoading() {
  $('loading').hidden = true;
  clearInterval(frameTimer);
  frameTimer = null;
  clearTimeout(delayTimer);
}

$('loading-room').src = LOADING_ROOM;
$('loading-text').textContent = LOADING_TEXT;
