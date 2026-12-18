// Kenney Fantasy UI Borders（CC0）邊框：按鈕框（panel-009、panel-013）、面板框（panel-014）
// 做法：Panel（底色）＋Border（線）兩張圖在 canvas 上依主題染色、疊成一張，轉成 data URL 放進 CSS 變數，
//       style.css 用 border-image（9 切片）畫在按鈕與面板上；主題切換時重新染色
// 按鈕框 data-btnframe：paper（現在的紙片框，預設）／009／013；面板框 data-panelframe：none（預設）／014
// ?layout 的調整視窗可切換比較；選定後把預設值改在下面的 DEFAULT_*

/* ===== 設定 ===== */
export const DEFAULT_BTN_FRAME = 'paper';
export const DEFAULT_PANEL_FRAME = 'none';
const DIR = 'assets/vendor/kenney-fantasy-ui-borders/PNG/Double/'; // Double＝96×96；9 切片寬約三分之一（32）
const FRAME_IDS = ['009', '013', '014'];
// 顏色在 style.css 的 --frame-fill（底色）、--frame-line（線）：白天米色底＋深綠線、夜晚藍紫底＋金線

const images = {}; // id → { panel, border }
const root = document.documentElement;
const cssVar = (name) => getComputedStyle(root).getPropertyValue(name).trim();

const loadImage = (src) => new Promise((resolve) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => { console.warn('邊框圖載入失敗：', src); resolve(null); };
  img.src = src;
});

// 把白色（調色盤）圖染成指定顏色，保留透明度
function tinted(img, color) {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

// 依目前主題顏色重新產生三張邊框圖
function rebuild() {
  const fill = cssVar('--frame-fill');
  const line = cssVar('--frame-line');
  FRAME_IDS.forEach((id) => {
    const set = images[id];
    if (!set?.panel || !set?.border) return;
    const out = document.createElement('canvas');
    out.width = set.panel.naturalWidth;
    out.height = set.panel.naturalHeight;
    const ctx = out.getContext('2d');
    ctx.drawImage(tinted(set.panel, fill), 0, 0);
    ctx.drawImage(tinted(set.border, line), 0, 0);
    root.style.setProperty(`--frame-img-${id}`, `url("${out.toDataURL('image/png')}")`);
  });
}

// 切換邊框（?layout 用）；也可以由程式呼叫
export function setFrames({ btn, panel }) {
  if (btn) root.dataset.btnframe = btn;
  if (panel) root.dataset.panelframe = panel;
}

export async function initFrames() {
  setFrames({ btn: DEFAULT_BTN_FRAME, panel: DEFAULT_PANEL_FRAME });
  await Promise.all(FRAME_IDS.map(async (id) => {
    const [panel, border] = await Promise.all([
      loadImage(`${DIR}Panel/panel-${id}.png`),
      loadImage(`${DIR}Border/panel-border-${id}.png`),
    ]);
    images[id] = { panel, border };
  }));
  rebuild();
  window.addEventListener('themechange', rebuild);
}
