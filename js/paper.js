// 手繪感紙片框按鈕（SPEC 第 9 節）：程式為每顆按鈕畫隨機抖動的不規則邊框
// 做法：用 clip-path 把按鈕原本的底色剪成抖動形狀（各按鈕原本的顏色、狀態樣式都照用），
//       再疊一層 SVG 畫邊線。形狀以按鈕文字當亂數種子，重新整理後不變。
// 頁面上所有 <button> 自動套用；不想套用的按鈕加 class="no-paper"（例如之後換成手繪圖示的按鈕）

// ===== 可調整的數值 =====
const STEP = 7;          // 沿邊框每幾 px 取一點
const WOBBLE = 1.4;      // 邊框抖動幅度（px）
const INSET = 2.5;       // 形狀往內縮多少，抖動才不會超出按鈕範圍
const MAX_RADIUS = 12;   // 圓角上限（px）
const STROKE_W = 3.4;    // 邊線粗細（clip-path 會剪掉外側一半，看起來約一半粗）
const STROKE_OPACITY = 0.75;

const SVG_NS = 'http://www.w3.org/2000/svg';
const SKIP = '.no-paper, .no-paper button, .dev-layout button, .leaflet-container button';

// 以字串當種子的亂數
function seeded(str) {
  let h = 2166136261;
  for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => {
    h ^= h << 13; h ^= h >>> 17; h ^= h << 5;
    return ((h >>> 0) % 10000) / 10000;
  };
}

// 沿圓角矩形取點（x0,y0 起點，w×h 大小）
function perimeterPoints(x0, y0, w, h, r) {
  const pts = [];
  const seg = (x1, y1, x2, y2) => {
    const n = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / STEP));
    for (let i = 0; i < n; i++) pts.push([x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n]);
  };
  const arc = (cx, cy, a0) => {
    const n = Math.max(2, Math.round(((Math.PI / 2) * r) / STEP));
    for (let i = 0; i < n; i++) {
      const a = a0 + ((Math.PI / 2) * i) / n;
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  };
  const x1 = x0 + w;
  const y1 = y0 + h;
  seg(x0 + r, y0, x1 - r, y0); arc(x1 - r, y0 + r, -Math.PI / 2);
  seg(x1, y0 + r, x1, y1 - r); arc(x1 - r, y1 - r, 0);
  seg(x1 - r, y1, x0 + r, y1); arc(x0 + r, y1 - r, Math.PI / 2);
  seg(x0, y1 - r, x0, y0 + r); arc(x0 + r, y0 + r, Math.PI);
  return pts;
}

// 平滑抖動：少數控制點給亂數，中間內插；沿「離中心的方向」推進推出
function wobble(pts, rand, amp, cx, cy) {
  const k = 6;
  const ctrl = Array.from({ length: Math.ceil(pts.length / k) + 1 }, () => (rand() - 0.5) * 2 * amp);
  ctrl[ctrl.length - 1] = ctrl[0];
  return pts.map(([x, y], i) => {
    const t = i / k;
    const j = Math.floor(t);
    const f = t - j;
    const s = f * f * (3 - 2 * f);
    const d = ctrl[j] * (1 - s) + (ctrl[j + 1] ?? ctrl[0]) * s;
    const dx = x - cx;
    const dy = y - cy;
    const len = Math.hypot(dx, dy) || 1;
    return [x + (dx / len) * d, y + (dy / len) * d];
  });
}

const toPath = (pts) => 'M' + pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L');

function draw(btn) {
  const w = btn.offsetWidth;
  const h = btn.offsetHeight;
  if (!w || !h) return; // 還沒顯示，等 ResizeObserver 再畫
  btn.dataset.paperSeed ??= btn.id || btn.textContent.trim() || String(Math.random());
  const rand = seeded(`${btn.dataset.paperSeed}|${w}x${h}`);
  const pad = INSET + WOBBLE;
  const r = Math.min(MAX_RADIUS, (h - pad * 2) / 2.5);
  const pts = perimeterPoints(pad, pad, w - pad * 2, h - pad * 2, r);
  const shape = wobble(pts, rand, WOBBLE, w / 2, h / 2);
  const d = `${toPath(shape)}Z`;

  // 底色剪成抖動形狀
  btn.style.clipPath = `path('${d}')`;

  // 邊線：主線＋一條淡淡的第二筆（像鉛筆描兩次）。畫成 SVG 當 ::after 的遮罩，
  // 底下填 currentColor，所以線條顏色跟著按鈕文字顏色；程式改 textContent 也不會被清掉
  const second = toPath(wobble(pts, rand, WOBBLE * 1.3, w / 2, h / 2).map(([x, y]) => [x + 0.6, y + 0.6]));
  const svg = `<svg xmlns="${SVG_NS}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">`
    + `<path d="${d}" fill="none" stroke="#000" stroke-opacity="${STROKE_OPACITY}" stroke-width="${STROKE_W}" stroke-linejoin="round"/>`
    + `<path d="${second}" fill="none" stroke="#000" stroke-opacity="${(STROKE_OPACITY * 0.4).toFixed(2)}" stroke-width="1" stroke-linecap="round"/>`
    + '</svg>';
  btn.style.setProperty('--paper-line', `url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
}

const resizeObserver = new ResizeObserver((entries) => entries.forEach((e) => draw(e.target)));

// 套用到一顆按鈕
export function paperize(btn) {
  if (btn.classList.contains('paper-btn') || btn.matches(SKIP)) return;
  btn.classList.add('paper-btn');
  // ::after 的邊線以按鈕為定位基準
  if (getComputedStyle(btn).position === 'static') btn.style.position = 'relative';
  resizeObserver.observe(btn);
  draw(btn);
}

// 套用到某個範圍內所有按鈕
function paperizeAll(root) {
  if (root.matches?.('button')) paperize(root);
  root.querySelectorAll?.('button').forEach(paperize);
}

// 頁面上現有與之後新增的按鈕都自動套用
export function initPaperButtons() {
  paperizeAll(document.body);
  new MutationObserver((records) => {
    records.forEach((rec) => rec.addedNodes.forEach((node) => {
      if (node.nodeType === 1) paperizeAll(node);
    }));
  }).observe(document.body, { childList: true, subtree: true });
}
