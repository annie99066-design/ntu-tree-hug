// Puck 彩蛋：2 秒內連點地圖左上角標題 5 下，飄過一句話與一陣光點，約 4 秒後消失（白天夜晚都可以）
import { PUCK_TEXT } from './content.js';

/* ===== 數值設定 ===== */
const TAPS = 5;          // 連點幾下
const WITHIN_MS = 2000;  // 在多久內
const SHOW_MS = 4000;    // 畫面停留多久（同 style.css 的 --puck-ms）
const SPARK_COUNT = 26;  // 光點數量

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
  text.append(line, by);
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
$('map-logo').addEventListener('click', () => {
  const now = Date.now();
  taps = taps.filter((t) => now - t <= WITHIN_MS);
  taps.push(now);
  if (taps.length >= TAPS) {
    taps = [];
    play();
  }
});
