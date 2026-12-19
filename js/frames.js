// Kenney Fantasy UI Borders（CC0）邊框＋按鈕位置：每個按鈕（或一組按鈕）各自選框、框寬、位移、縮放
// 做法：Panel（底色）＋Border（線）兩張圖在 canvas 上依主題染色、疊成一張，轉成 data URL 放進 CSS 變數；
//       依下面 GROUPS 與目前設定產生一段樣式（<style id="frames-style">），用 border-image（9 切片）畫框，
//       位移用獨立的 translate 屬性（不蓋掉按鈕原本的 transform）
// ?layout 的調整視窗可逐一切換、調整、直接拖曳按鈕；選定後把「複製」出來的設定貼回 FRAME_DEFAULTS

/* ===== 設定（要調整只改這一區） ===== */
// frame：'default'＝原樣（按鈕為紙片框、面板為無框）、'009'、'013'、'014'；w＝框寬 px；dx、dy＝位移 px；bw、bh＝按鈕寬、高 px（0＝自動）；fs＝字級 px（0＝自動）
// 只寫有改的欄位即可，例如 hug: { frame: '009', w: 14, dx: -6 }
// 12/19 使用者在 ?layout 選定
export const FRAME_DEFAULTS = {
  gps:       { frame: '014', bw: 108, bh: 54, fs: 11 }, // 這排改用 .locate-row 置中，不用位移
  tap:       { frame: '014', bw: 110, bh: 54, fs: 11 },
  landmark:  { frame: '014', bw: 110, bh: 54, fs: 11 }, // 12/19 第二輪：圖示＋下方小字，加高、字改小
  next:      { frame: '013', dx: -2, bw: 65, bh: 31, fs: 11 },
  hug:       { bw: 122, bh: 53, fs: 19 }, // 12/19 第二輪：位置改由 CSS 置中偏下，dx／dy 清成 0
  diary:     { frame: '009', bh: 66, fs: 21 },
  sounds:    { frame: '009', w: 12, dx: -8 },
  breathYes: { frame: '009', dx: 2, dy: 3 },
  breathOk:  { frame: '009' },
  breathNo:  { frame: '009' }, // 「下次吧」與「好呀」同框
  submit:    { frame: '013', bh: 64, fs: 19 },
  share:     { frame: '009', bh: 60 },
  panel:     { frame: '013', w: 21 },
  hugPanels: { frame: '013', w: 12 }, // 12/19 第二輪新增：S6 上下漂浮面板
  menuActions: { frame: '009', w: 12 }, // 12/19 第二輪新增：選單「重看說明」「修改臂展」
};

const DIR = 'assets/vendor/kenney-fantasy-ui-borders/PNG/Double/'; // Double＝96×96；9 切片寬約三分之一（32）
const FRAME_IDS = ['009', '013', '014'];
export const FRAME_CHOICES = ['default', ...FRAME_IDS];
// 顏色在 style.css 的 --frame-fill（底色）、--frame-line（線）：白天米色底＋深綠線、夜晚藍紫底＋金線

// 群組：label＝調整視窗的名稱；sel＝要套用的選擇器；w＝預設框寬；minH＝有框時的最小高度
// kind：'button'（紙片框按鈕）、'plain'（本來就沒有紙片框的選單按鈕）、'panel'（面板，不能拖曳）
export const GROUPS = {
  gps:       { label: 'GPS 定位（地圖下方）', sel: '#btn-gps', kind: 'button', w: 10, minH: 0 },
  tap:       { label: '點地圖（地圖下方）', sel: '#btn-tap', kind: 'button', w: 10, minH: 0 },
  landmark:  { label: '選地標（地圖下方）', sel: '#btn-landmark', kind: 'button', w: 10, minH: 0 },
  next:      { label: '換一棵（地圖下方）', sel: '#btn-next', kind: 'button', w: 10, minH: 0 },
  hug:       { label: '擁抱（S5）', sel: '#btn-hug', kind: 'button', w: 16, minH: 56 },
  diary:     { label: '抱樹日記（選單）', sel: '#menu-diary', kind: 'button', w: 16, minH: 56 },
  theme:     { label: '外觀三段式（選單）', sel: '.menu-segment button', kind: 'plain', w: 10, minH: 0 },
  sounds:    { label: '聲音三開關（選單）', sel: '.menu-toggle', kind: 'plain', w: 10, minH: 0 },
  breathYes: { label: '開始調息（S6）', sel: '#btn-breath-yes', kind: 'button', w: 16, minH: 56 },
  breathNo:  { label: '「下次吧」（S6 詢問框）', sel: '#btn-breath-no', kind: 'button', w: 16, minH: 56 },
  breathOk:  { label: '調息完成「好」（S7）', sel: '#btn-breath-ok', kind: 'button', w: 16, minH: 56 },
  submit:    { label: '送出（S8）', sel: '#btn-end-submit', kind: 'button', w: 16, minH: 56 },
  share:     { label: '分享、回地圖／關閉', sel: '.share-btn', kind: 'button', w: 16, minH: 56 },
  panel:     { label: '面板（選單、地標清單、提示）', sel: '.menu-panel, .landmark-panel, .tile-error, .night-tip, .tree-info', kind: 'panel', w: 16, minH: 0 },
  menuActions: { label: '重看說明、修改臂展（選單）', sel: '#menu-guide, #menu-armspan', kind: 'plain', w: 12, minH: 0 },
  hugPanels: { label: '上下漂浮面板（S6）', sel: '.hug-top, .hug-bottom', kind: 'panel', w: 12, minH: 0 },
};

const images = {}; // id → { panel, border }
const root = document.documentElement;
const cssVar = (name) => getComputedStyle(root).getPropertyValue(name).trim();

// 目前設定：每個群組 { frame, w, dx, dy, bw, bh, fs }
const state = {};
Object.entries(GROUPS).forEach(([name, g]) => {
  state[name] = { frame: 'default', w: g.w, dx: 0, dy: 0, bw: 0, bh: 0, fs: 0, ...(FRAME_DEFAULTS[name] || {}) };
});

export const getGroupState = (name) => ({ ...state[name] });

// 只列出和預設不同的群組（「複製」用）
export function exportChanges() {
  const out = {};
  Object.entries(state).forEach(([name, st]) => {
    const base = { frame: 'default', w: GROUPS[name].w, dx: 0, dy: 0, bw: 0, bh: 0, fs: 0 };
    const diff = {};
    Object.keys(base).forEach((k) => { if (st[k] !== base[k]) diff[k] = st[k]; });
    if (Object.keys(diff).length) out[name] = diff;
  });
  return out;
}

const prefix = (sel) => sel.split(',').map((s) => `html ${s.trim()}`);

function groupCss(name) {
  const g = GROUPS[name];
  const st = state[name];
  const S = prefix(g.sel).join(',\n');
  const css = [];
  if (st.frame !== 'default') {
    const border = `border: ${st.w}px solid transparent !important;\n  border-image: var(--frame-img-${st.frame}) 32 fill / ${st.w}px / 0 stretch !important;\n  border-radius: 0 !important;\n  background: transparent !important;`;
    if (g.kind === 'panel') {
      css.push(`${S} {\n  ${border}\n  box-shadow: none !important;\n}`);
    } else {
      css.push(`${S} {\n  ${border}\n  clip-path: none !important;\n  color: var(--btn-text) !important;\n  min-height: ${g.minH}px;\n  padding: 4px 12px !important;\n  white-space: nowrap;\n}`);
      // 紙片框的邊線關掉（選單的按鈕本來就沒有）
      if (g.kind === 'button') css.push(`${prefix(g.sel).map((s) => `${s}::after`).join(',\n')} { display: none; }`);
    }
    if (name === 'theme') {
      css.push('html .menu-segment { border: none; overflow: visible; gap: 6px; }\nhtml .menu-segment button + button { border-left: none; }\n'
        + 'html .menu-segment button { opacity: 0.6; }\nhtml .menu-segment button[aria-checked="true"] { opacity: 1; font-weight: 700; text-decoration: underline; }');
    }
    if (name === 'sounds') css.push('html .menu-toggle[aria-pressed="true"] { font-weight: 700; }');
  }
  // 寬、高、字級：0＝維持原本（自動）；設了高就不再用最小高度；設了寬就不再被排版拉伸
  if (g.kind !== 'panel' && (st.bw || st.bh || st.fs)) {
    const size = [];
    if (st.bw) size.push(`width: ${st.bw}px !important;\n  min-width: 0 !important;\n  flex: none !important;`);
    if (st.bh) size.push(`height: ${st.bh}px !important;\n  min-height: 0 !important;`);
    if (st.fs) size.push(`font-size: ${st.fs}px !important;`);
    css.push(`${S} {\n  ${size.join('\n  ')}\n}`);
  }
  if (g.kind !== 'panel' && (st.dx || st.dy)) {
    css.push(`${S} {\n  translate: ${st.dx}px ${st.dy}px;\n}`);
    css.push(`${prefix(g.sel).map((x) => `${x}:active`).join(',\n')} { translate: ${st.dx}px ${st.dy + 1}px; }`);
  }
  return css.join('\n');
}

function applyStyles() {
  let el = document.getElementById('frames-style');
  if (!el) {
    el = document.createElement('style');
    el.id = 'frames-style';
    document.head.append(el);
  }
  el.textContent = Object.keys(GROUPS).map(groupCss).join('\n');
}

// 改某個群組的設定（?layout 用）
export function setGroup(name, patch) {
  if (!state[name]) return;
  Object.assign(state[name], patch);
  applyStyles();
}

// 哪個群組的按鈕被按到（拖曳用；面板不能拖）
export function groupOf(target) {
  return Object.keys(GROUPS).find((n) => GROUPS[n].kind !== 'panel' && target.closest?.(GROUPS[n].sel)) || null;
}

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

export async function initFrames() {
  applyStyles(); // 先套位移（框的圖載好前不會出現框）
  await Promise.all(FRAME_IDS.map(async (id) => {
    const [panel, border] = await Promise.all([
      loadImage(`${DIR}Panel/panel-${id}.webp`),
      loadImage(`${DIR}Border/panel-border-${id}.webp`),
    ]);
    images[id] = { panel, border };
  }));
  rebuild();
  window.addEventListener('themechange', rebuild);
}
