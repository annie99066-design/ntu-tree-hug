// Puck 彩蛋：2 秒內連點地圖左上角標題 5 下，飄過一句話與一陣光點，約 4 秒後消失（白天夜晚都可以）
import { PUCK_TEXT } from './content.js';

/* ===== 數值設定 ===== */
const TAPS = 5;          // 連點幾下
const WITHIN_MS = 2000;  // 在多久內
const SHOW_MS = 4000;    // 畫面停留多久（同 style.css 的 --puck-ms）
const SPARK_COUNT = 26;  // 光點數量
const TOUCH_CLICK_MS = 800; // 觸控後多久內的 click 視為同一下（不重複計次）
// 小精靈：預設用下面程式畫的 SVG；有手繪檔 assets/icons/fairy.png 時把這個改成 true（不逐一探測檔案，避免 Console 出現 404 紅字）
const FAIRY_DRAWN = false;
const FAIRY_PNG = 'assets/icons/fairy.webp';

// 程式畫的小精靈：兩對翅膀＋身體剪影＋發光光點（顏色用 currentColor 與 CSS 光暈，白天夜晚都看得到）
const FAIRY_SVG = '<svg viewBox="0 0 64 64" width="56" height="56" aria-hidden="true">'
  + '<g class="puck-wings" fill="currentColor" fill-opacity="0.55" stroke="currentColor" stroke-width="1.2">'
  + '<ellipse cx="20" cy="22" rx="14" ry="8" transform="rotate(-30 20 22)"/>'
  + '<ellipse cx="44" cy="22" rx="14" ry="8" transform="rotate(30 44 22)"/>'
  + '<ellipse cx="22" cy="34" rx="10" ry="5.5" transform="rotate(25 22 34)"/>'
  + '<ellipse cx="42" cy="34" rx="10" ry="5.5" transform="rotate(-25 42 34)"/></g>'
  + '<ellipse cx="32" cy="34" rx="3.2" ry="9" fill="currentColor"/>'
  + '<circle cx="32" cy="22" r="4" fill="currentColor"/>'
  + '<circle class="puck-glow" cx="32" cy="46" r="4.5" fill="#fff3b0"/></svg>';

function makeFairy() {
  const wrap = document.createElement('div');
  wrap.className = 'puck-fairy';
  if (FAIRY_DRAWN) {
    const img = document.createElement('img');
    img.src = FAIRY_PNG;
    img.alt = '';
    wrap.append(img);
  } else {
    wrap.innerHTML = FAIRY_SVG;
  }
  return wrap;
}

const $ = (id) => document.getElementById(id);
let taps = [];
let playing = false;

function play() {
  if (playing) return;
  playing = true;
  const box = $('puck');
  box.style.setProperty('--puck-ms', `${SHOW_MS}ms`);
  const text = document.createElement('div');
  text.className = 'puck-text';
  const line = document.createElement('p');
  line.className = 'puck-line';
  line.textContent = PUCK_TEXT.line;
  const by = document.createElement('p');
  by.className = 'puck-by';
  by.textContent = PUCK_TEXT.by;
  text.append(makeFairy(), line, by);
  box.append(text);
  for (let i = 0; i < SPARK_COUNT; i++) {
    const s = document.createElement('span');
    s.className = 'puck-spark';
    s.style.left = `${Math.random() * 100}%`;
    s.style.top = `${20 + Math.random() * 60}%`;
    s.style.setProperty('--dx', `${(Math.random() - 0.5) * 60}px`);
    s.style.setProperty('--dy', `${-20 - Math.random() * 70}px`);
    s.style.animationDelay = `${Math.random() * 1.2}s`;
    box.append(s);
  }
  setTimeout(() => { box.replaceChildren(); playing = false; }, SHOW_MS + 1300);
}

$('map-logo').textContent = PUCK_TEXT.logo;
// 手機：在 touchend 計次並 preventDefault，擋掉瀏覽器的雙擊放大（也不會再補一次 click）
// 電腦：照舊用 click；觸控後 TOUCH_CLICK_MS 內的 click 不重複計次
let lastTouch = 0;
$('map-logo').addEventListener('touchend', (e) => {
  e.preventDefault();
  lastTouch = Date.now();
  countTap();
}, { passive: false });
$('map-logo').addEventListener('click', () => {
  if (Date.now() - lastTouch < TOUCH_CLICK_MS) return;
  countTap();
});

function countTap() {
  const now = Date.now();
  taps = taps.filter((t) => now - t <= WITHIN_MS);
  taps.push(now);
  if (taps.length >= TAPS) {
    taps = [];
    play();
  }
}
