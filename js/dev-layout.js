import { fitPhrase } from './hug.js';
import { GROUPS, FRAME_CHOICES, getGroupState, setGroup, groupOf, exportChanges } from './frames.js';

// 開發用：版面調整視窗（網址加 ?layout 才會載入，正式畫面不出現）
// 「拖曳模式」開啟時，直接在 S6 畫面上拖動元素；也可以用滑桿微調；顏色、透明度、圓角也在這裡調
// 調好後按「複製」，把數值貼回 css/style.css 的 .hug-screen；重新整理後會回到 style.css 的設定

/* ===== 可調整的項目 =====
 * drag：在畫面上拖哪個元素、拖哪個方向會改這個數值
 *   per(screen)：拖 1 個單位要移動幾 px（單位是 px 時為 1）
 *   sign：-1＝往上拖數值變大
 * autoAtMin：滑桿拉到最小值＝auto
 * type: 'color'：顏色選擇器；{ group } 是分組標題
 */
const CONTROLS = [
  { group: '位置與大小' },
  // 整組動畫（樹＋小人）；拖曳時要先按「拖：整組動畫」
  { name: '--hug-stage-x', label: '整組動畫左右', min: -200, max: 200, step: 1, unit: 'px',
    drag: { target: '.hug-stage', axis: 'x', per: () => 1 } },
  { name: '--hug-stage-y', label: '整組動畫上下', min: -300, max: 300, step: 1, unit: 'px',
    drag: { target: '.hug-stage', axis: 'y', per: () => 1 } },
  { name: '--hug-stage-scale', label: '整組動畫縮放', min: 0.5, max: 1.5, step: 0.01, unit: '' },
  { name: '--hug-person-x', label: '小人左右', min: -40, max: 40, step: 0.5, unit: '%',
    drag: { target: '#hug-person', axis: 'x', per: (s) => s.querySelector('#hug-person').offsetWidth / 100 } },
  { name: '--hug-person-y', label: '小人上下', min: -40, max: 40, step: 0.5, unit: '%',
    drag: { target: '#hug-person', axis: 'y', per: (s) => s.querySelector('#hug-person').offsetHeight / 100 } },
  { name: '--hug-person-scale', label: '小人縮放', min: 0.5, max: 1.5, step: 0.01, unit: '' },
  { name: '--hug-phrase-x', label: '短句左右', min: -200, max: 200, step: 1, unit: 'px',
    drag: { target: '#hug-phrase', axis: 'x', per: () => 1 } },
  { name: '--hug-phrase-top', label: '短句離頂部', min: 0, max: 95, step: 0.5, unit: '%',
    drag: { target: '#hug-phrase', axis: 'y', per: (s) => s.querySelector('.hug-phrase-box').clientHeight / 100 } },
  { name: '--hug-phrase-size', label: '短句字級', min: 16, max: 56, step: 1, unit: 'px' },
  { name: '--hug-phrase-rotate', label: '短句傾斜', min: -30, max: 30, step: 0.5, unit: 'deg' },
  { name: '--hug-phrase-gap', label: '短句與結束鈕最小距離', min: 0, max: 60, step: 1, unit: 'px' },
  { name: '--hug-end-x', label: '結束鈕左右', min: -200, max: 200, step: 1, unit: 'px',
    drag: { target: '#btn-hug-end', axis: 'x', per: () => 1 } },
  { name: '--hug-end-y', label: '結束鈕上下', min: -200, max: 200, step: 1, unit: 'px',
    drag: { target: '#btn-hug-end', axis: 'y', per: () => 1 } },
  { name: '--hug-ask-top', label: '詢問框離頂部', min: 0, max: 85, step: 0.5, unit: '%',
    drag: { target: '#hug-ask', axis: 'y', per: (s) => s.clientHeight / 100 } },
  { name: '--hug-top-h', label: '上方色塊高度', min: 30, max: 160, step: 1, unit: 'px',
    drag: { target: '#dev-handle-top', axis: 'y', per: () => 1 } },
  { name: '--hug-bottom-h', label: '下方色塊高度', min: 60, max: 500, step: 1, unit: 'px', autoAtMin: true,
    drag: { target: '#dev-handle-bottom', axis: 'y', per: () => 1, sign: -1 } },
  { name: '--hug-middle-pad', label: '動畫區上下留白', min: 0, max: 60, step: 1, unit: 'px' },
  { name: '--hug-stage-reserve', label: '動畫區底部預留', min: 0, max: 400, step: 2, unit: 'px' },

  { group: '背景與上方色塊' },
  color('--hug-bg', '動畫區背景'),
  color('--hug-top-bg', '上方色塊'),
  alpha('--hug-top-alpha', '上方色塊透明度'),
  radius('--hug-top-radius', '上方色塊圓角'),
  color('--hug-top-line-color', '上方裝飾線顏色'),
  alpha('--hug-top-line-alpha', '上方裝飾線透明度'),
  { name: '--hug-top-line-w', label: '上方裝飾線粗細', min: 0, max: 8, step: 0.5, unit: 'px' },
  color('--hug-title-color', '樹名文字'),
  color('--hug-back-color', '返回鍵'),

  { group: '下方色塊' },
  color('--hug-bottom-bg', '下方色塊'),
  alpha('--hug-bottom-alpha', '下方色塊透明度'),
  radius('--hug-bottom-radius', '下方色塊圓角'),
  color('--hug-text-color', '下方文字'),
  color('--hug-notes-bg', '小提醒底色'),
  alpha('--hug-notes-alpha', '小提醒透明度'),
  radius('--hug-notes-radius', '小提醒圓角'),

  { group: '結束按鈕與短句' },
  color('--hug-end-bg', '結束鈕底色'),
  alpha('--hug-end-alpha', '結束鈕透明度'),
  color('--hug-end-color', '結束鈕文字'),
  radius('--hug-end-radius', '結束鈕圓角'),
  color('--hug-phrase-color', '短句顏色'),
  { name: '--hug-phrase-opacity', label: '短句透明度', min: 0.1, max: 1, step: 0.05, unit: '' },

  { group: '詢問框' },
  color('--hug-ask-bg', '詢問框底色'),
  alpha('--hug-ask-alpha', '詢問框透明度'),
  radius('--hug-ask-radius', '詢問框圓角'),
  color('--hug-ask-color', '詢問框文字'),
  color('--hug-ask-btn-bg', '「好呀」按鈕底色'),
  radius('--hug-ask-btn-radius', '選項按鈕圓角'),
];
// 只算真正的項目（不含分組標題）
const ITEMS = CONTROLS.filter((c) => c.name);

function color(name, label) { return { name, label, type: 'color', unit: '' }; }
function alpha(name, label) { return { name, label, min: 0, max: 100, step: 1, unit: '%' }; }
function radius(name, label) { return { name, label, min: 0, max: 40, step: 1, unit: 'px' }; }

const PANEL_CSS = `
.dev-layout { position: fixed; top: 8px; left: 8px; z-index: 99999; width: 220px;
  font: 12px/1.35 sans-serif; color: #222; background: rgba(255,255,255,0.92);
  border: 1px solid #999; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.25); }
.dev-layout header { display: flex; justify-content: space-between; align-items: center; gap: 4px;
  padding: 6px 8px; background: #ddd; border-radius: 8px 8px 0 0; cursor: move; touch-action: none; }
.dev-layout button { padding: 3px 8px; font-size: 12px; border-radius: 6px; background: #666; color: #fff; }
.dev-layout button.on { background: #d0306a; }
.dev-layout .body { padding: 6px 8px; max-height: 60vh; overflow-y: auto; }
.dev-layout label { display: block; margin: 3px 0; }
.dev-layout label span { float: right; font-family: monospace; }
.dev-layout input[type=range] { width: 100%; margin: 0; }
.dev-layout h4 { margin: 8px 0 2px; padding-top: 4px; border-top: 1px solid #bbb; font-size: 12px; }
.dev-layout input[type=color] { width: 100%; height: 22px; padding: 0; border: none; }
.dev-layout textarea { width: 100%; height: 80px; font: 11px monospace; }
.dev-layout .row-btns { display: flex; flex-wrap: wrap; gap: 4px; margin: 4px 0; }
/* 拖曳模式：可拖的元素加虛線框 */
.dev-drag-on [data-dev-drag] { outline: 2px dashed #d0306a; outline-offset: -2px;
  touch-action: none; cursor: move; pointer-events: auto !important; user-select: none; }
.dev-handle { position: absolute; left: 0; right: 0; height: 16px; z-index: 0; display: none;
  background: repeating-linear-gradient(90deg, rgba(208,48,106,.35) 0 8px, transparent 8px 16px); }
.dev-drag-on .dev-handle { display: block; }
#dev-handle-top { bottom: -8px; }
#dev-handle-bottom { top: -8px; }
`;

/**
 * @param {HTMLElement} screen S6；數值寫在這個元素的 style 上
 */
// 視窗樣式只放一次（S6 與夜晚兩個視窗共用）
function injectPanelCss() {
  if (document.getElementById('dev-layout-css')) return;
  const style = document.createElement('style');
  style.id = 'dev-layout-css';
  style.textContent = PANEL_CSS;
  document.head.append(style);
}

export function initLayoutPanel(screen) {
  injectPanelCss();

  // 上下色塊的高度把手
  const addHandle = (id, parentSel) => {
    const h = document.createElement('div');
    h.id = id;
    h.className = 'dev-handle';
    screen.querySelector(parentSel).append(h);
  };
  addHandle('dev-handle-top', '.hug-top');
  addHandle('dev-handle-bottom', '.hug-bottom');
  screen.querySelectorAll('img').forEach((img) => { img.draggable = false; });

  const panel = document.createElement('div');
  panel.className = 'dev-layout';
  panel.innerHTML = `
    <header><b>版面調整（S6）</b><button type="button" data-act="fold">收合</button></header>
    <div class="body">
      <div class="row-btns">
        <button type="button" data-act="drag">拖曳模式：關</button>
        <button type="button" data-act="who">拖：小人</button>
        <button type="button" data-act="ask">顯示詢問框</button>
      </div>
      <div class="sliders"></div>
      <div class="row-btns">
        <button type="button" data-act="copy">複製</button>
        <button type="button" data-act="reset">重設</button>
      </div>
      <textarea readonly></textarea>
    </div>`;
  document.body.append(panel);

  const body = panel.querySelector('.body');
  const output = panel.querySelector('textarea');
  const sliders = panel.querySelector('.sliders');

  // 預設值讀 style.css 的設定（auto 記為 null）
  const computed = getComputedStyle(screen);
  const defaults = {};
  ITEMS.forEach((c) => {
    const raw = computed.getPropertyValue(c.name).trim();
    if (c.type === 'color') { defaults[c.name] = raw || '#000000'; return; }
    const v = parseFloat(raw);
    defaults[c.name] = Number.isNaN(v) ? null : v;
  });

  const values = {};
  const inputs = {};
  const labels = {};

  // 寫入一個數值：更新畫面、滑桿與輸出
  function setValue(c, v) {
    if (c.type === 'color') {
      values[c.name] = v;
      screen.style.setProperty(c.name, v);
      inputs[c.name].value = v;
      labels[c.name].textContent = v;
      updateOutput();
      return;
    }
    if (v != null) {
      v = Math.min(c.max, Math.max(c.min, Math.round(v / c.step) * c.step));
      v = Number(v.toFixed(3));
      if (c.autoAtMin && v <= c.min) v = null;
    }
    values[c.name] = v;
    const css = v == null ? 'auto' : v + c.unit;
    screen.style.setProperty(c.name, css);
    inputs[c.name].value = v ?? c.min;
    labels[c.name].textContent = css;
    updateOutput();
    fitPhrase(); // 版面改變後重算短句是否碰到結束按鈕
  }

  CONTROLS.forEach((c) => {
    if (c.group) {
      const h = document.createElement('h4');
      h.textContent = c.group;
      sliders.append(h);
      return;
    }
    const label = document.createElement('label');
    const value = document.createElement('span');
    const input = document.createElement('input');
    if (c.type === 'color') input.type = 'color';
    else Object.assign(input, { type: 'range', min: c.min, max: c.max, step: c.step });
    label.append(c.label, value, input);
    sliders.append(label);
    inputs[c.name] = input;
    labels[c.name] = value;
    input.addEventListener('input', () => setValue(c, c.type === 'color' ? input.value : Number(input.value)));
  });

  function updateOutput() {
    const lines = ITEMS.map((c) => {
      const v = values[c.name];
      return `  ${c.name}: ${v == null ? 'auto' : v + c.unit};`;
    });
    output.value = `.hug-screen {\n${lines.join('\n')}\n}`;
  }

  ITEMS.forEach((c) => setValue(c, defaults[c.name]));

  /* ===== 拖曳模式 ===== */
  let dragOn = false;
  let dragStage = false; // false＝拖小人、true＝拖整組動畫
  const dragTargets = [...new Set(ITEMS.filter((c) => c.drag).map((c) => c.drag.target))];

  function setDragMode(on) {
    dragOn = on;
    screen.classList.toggle('dev-drag-on', on);
    dragTargets.forEach((sel) => {
      const el = screen.querySelector(sel);
      // 小人整片蓋在樹上，所以小人與整組動畫一次只能拖其中一個
      const skip = sel === (dragStage ? '#hug-person' : '.hug-stage');
      if (el) el.toggleAttribute('data-dev-drag', on && !skip);
    });
    const btn = panel.querySelector('[data-act="drag"]');
    btn.textContent = `拖曳模式：${on ? '開' : '關'}`;
    btn.classList.toggle('on', on);
  }

  screen.addEventListener('pointerdown', (e) => {
    if (!dragOn) return;
    const el = e.target.closest('[data-dev-drag]');
    if (!el) return;
    const sel = dragTargets.find((s) => screen.querySelector(s) === el);
    const active = ITEMS.filter((c) => c.drag?.target === sel);
    e.preventDefault();
    el.setPointerCapture(e.pointerId);

    const startX = e.clientX;
    const startY = e.clientY;
    const start = active.map((c) => {
      // auto 的高度從目前實際高度開始拖
      let v = values[c.name];
      if (v == null) v = screen.querySelector('.hug-bottom').offsetHeight;
      return { c, v, per: c.drag.per(screen) || 1 };
    });

    const move = (ev) => {
      start.forEach(({ c, v, per }) => {
        const d = c.drag.axis === 'x' ? ev.clientX - startX : ev.clientY - startY;
        setValue(c, v + ((c.drag.sign ?? 1) * d) / per);
      });
    };
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  });

  // 拖曳模式下，點可拖元素不觸發原本的功能（例如「結束」）
  screen.addEventListener('click', (e) => {
    if (dragOn && e.target.closest('[data-dev-drag]')) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);

  /* ===== 按鈕 ===== */
  panel.addEventListener('click', (e) => {
    const act = e.target.dataset?.act;
    if (act === 'fold') {
      body.hidden = !body.hidden;
      e.target.textContent = body.hidden ? '展開' : '收合';
    } else if (act === 'drag') {
      setDragMode(!dragOn);
    } else if (act === 'who') {
      dragStage = !dragStage;
      e.target.textContent = dragStage ? '拖：整組動畫' : '拖：小人';
      setDragMode(dragOn);
    } else if (act === 'ask') {
      // 只切換顯示，方便調位置；不會改變擁抱流程
      const ask = screen.querySelector('#hug-ask');
      ask.hidden = !ask.hidden;
      e.target.textContent = ask.hidden ? '顯示詢問框' : '隱藏詢問框';
    } else if (act === 'reset') {
      ITEMS.forEach((c) => setValue(c, defaults[c.name]));
    } else if (act === 'copy') {
      output.select();
      // 剪貼簿不能用時（例如非 https），改成手動複製反白的文字
      navigator.clipboard?.writeText(output.value).catch(() => {});
      console.log(output.value);
    }
  });

  // 拖曳標題列移動視窗
  const header = panel.querySelector('header');
  header.addEventListener('pointerdown', (e) => {
    if (e.target.tagName === 'BUTTON') return;
    const startX = e.clientX - panel.offsetLeft;
    const startY = e.clientY - panel.offsetTop;
    header.setPointerCapture(e.pointerId);
    const move = (ev) => {
      panel.style.left = `${ev.clientX - startX}px`;
      panel.style.top = `${ev.clientY - startY}px`;
    };
    const up = () => {
      header.removeEventListener('pointermove', move);
      header.removeEventListener('pointerup', up);
    };
    header.addEventListener('pointermove', move);
    header.addEventListener('pointerup', up);
  });
}

/* ===== 夜晚與紙紋調整視窗（地圖畫面 S4 顯示） =====
 * 改的是 <html> 上的 CSS 變數（style.css 的 :root）；調好後按「複製」貼回 :root
 * 夜晚樹顏色改了會通知 map.js 重畫樹（nightsettingschange 事件）
 */
const NIGHT_CONTROLS = [
  { group: '白天底圖：疊色（預設）' },
  color('--day-tint-color', '疊色顏色'),
  { name: '--day-tint-opacity', label: '疊色不透明度', min: 0, max: 1, step: 0.01, unit: '' },
  { name: '--day-tint-saturate', label: '飽和度 saturate', min: 0, max: 1.5, step: 0.01, unit: '' },
  { name: '--day-tint-brightness', label: '亮度 brightness', min: 0.7, max: 1.3, step: 0.01, unit: '' },
  { name: '--day-tint-contrast', label: '對比 contrast', min: 0.6, max: 1.4, step: 0.01, unit: '' },
  { group: '白天底圖：舊濾鏡（要按上方「濾鏡」才有效）' },
  { name: '--day-tile-sepia', label: '褐色 sepia', min: 0, max: 1, step: 0.01, unit: '' },
  { name: '--day-tile-hue', label: '色相 hue-rotate', min: -90, max: 90, step: 1, unit: 'deg' },
  { name: '--day-tile-saturate', label: '飽和度 saturate', min: 0, max: 2, step: 0.01, unit: '' },
  { name: '--day-tile-brightness', label: '亮度 brightness', min: 0.7, max: 1.3, step: 0.01, unit: '' },
  { name: '--day-tile-contrast', label: '對比 contrast', min: 0.6, max: 1.4, step: 0.01, unit: '' },
  { group: '夜晚樹圖示' },
  color('--night-tree-normal', '一般'),
  color('--night-tree-low', '低級避雷'),
  color('--night-tree-high', '高級避雷、不推薦'),
  { name: '--night-tree-opacity', label: '樹圖層不透明度', min: 0.2, max: 1, step: 0.01, unit: '', trees: true },
  { group: '夜晚底圖' },
  { name: '--night-tint-opacity', label: '疊色不透明度', min: 0, max: 1, step: 0.01, unit: '' },
  { name: '--night-vignette-alpha', label: '暗角強度', min: 0, max: 1, step: 0.01, unit: '' },
  { group: '紙紋' },
  { name: '--paper-opacity-day', label: '白天不透明度', min: 0, max: 1, step: 0.01, unit: '' },
  { name: '--paper-opacity-night', label: '夜晚不透明度', min: 0, max: 1, step: 0.01, unit: '' },
];

export function initNightPanel() {
  injectPanelCss();
  const root = document.documentElement;
  const items = NIGHT_CONTROLS.filter((c) => c.name);
  const panel = document.createElement('div');
  panel.className = 'dev-layout';
  panel.style.top = 'auto';
  panel.style.bottom = '150px';
  panel.innerHTML = `
    <header><b>地圖調整（S4）</b><button type="button" data-act="fold">收合</button></header>
    <div class="body">
      <div class="row-btns">
        <button type="button" data-act="theme">切換白天／夜晚</button>
      </div>
      <h4>白天底圖調色方式</h4>
      <div class="row-btns">
        <button type="button" data-daytile="tint">疊色</button>
        <button type="button" data-daytile="filter">濾鏡</button>
      </div>
      <h4>疊色混合模式</h4>
      <div class="row-btns">
        <button type="button" data-blend="soft-light">soft-light</button>
        <button type="button" data-blend="color">color</button>
        <button type="button" data-blend="multiply">multiply</button>
        <button type="button" data-blend="overlay">overlay</button>
      </div>
      <h4>邊框與按鈕位置</h4>
      <select id="frame-group"></select>
      <div class="row-btns" id="frame-choices"></div>
      <div class="frame-sliders">
        <label>框寬<span id="fv-w"></span><input type="range" id="f-w" min="4" max="30" step="1"></label>
        <label>左右位移<span id="fv-dx"></span><input type="range" id="f-dx" min="-150" max="150" step="1"></label>
        <label>上下位移<span id="fv-dy"></span><input type="range" id="f-dy" min="-150" max="150" step="1"></label>
        <label>按鈕寬（0＝自動）<span id="fv-bw"></span><input type="range" id="f-bw" min="0" max="320" step="1"></label>
        <label>按鈕高（0＝自動）<span id="fv-bh"></span><input type="range" id="f-bh" min="0" max="140" step="1"></label>
        <label>字級（0＝自動）<span id="fv-fs"></span><input type="range" id="f-fs" min="0" max="36" step="1"></label>
      </div>
      <div class="row-btns"><button type="button" data-act="drag">拖曳按鈕：關</button></div>
      <div class="sliders"></div>
      <div class="row-btns">
        <button type="button" data-act="copy">複製</button>
        <button type="button" data-act="reset">重設</button>
      </div>
      <textarea readonly></textarea>
    </div>`;
  document.body.append(panel);
  const body = panel.querySelector('.body');
  const sliders = panel.querySelector('.sliders');
  const output = panel.querySelector('textarea');

  const computed = getComputedStyle(root);
  const defaults = {};
  items.forEach((c) => {
    const raw = computed.getPropertyValue(c.name).trim();
    defaults[c.name] = c.type === 'color' ? raw : parseFloat(raw);
  });
  const values = {};
  const inputs = {};
  const labels = {};
  let redrawTimer = null;

  // 樹的顏色與不透明度改了：稍等一下再重畫（拖滑桿時不要每一格都重畫）
  const notifyTrees = () => {
    clearTimeout(redrawTimer);
    redrawTimer = setTimeout(() => window.dispatchEvent(new Event('nightsettingschange')), 120);
  };

  // 複製的內容：:root 數值＋底圖調色方式與混合模式＋各按鈕的邊框／位置（FRAME_DEFAULTS 貼回 js/frames.js）
  function updateOutput() {
    const blend = getComputedStyle(root).getPropertyValue('--day-tint-blend').trim();
    output.value = `:root {\n${items.map((it) => `  ${it.name}: ${values[it.name]}${it.unit};`).join('\n')}\n  --day-tint-blend: ${blend};\n}\n/* 白天底圖：${root.dataset.daytile || 'tint'} */\nFRAME_DEFAULTS = ${JSON.stringify(exportChanges())}`;
  }

  function setValue(c, v) {
    if (c.type !== 'color') v = Number(Math.min(c.max, Math.max(c.min, v)).toFixed(3));
    values[c.name] = v;
    root.style.setProperty(c.name, v + c.unit);
    inputs[c.name].value = v;
    labels[c.name].textContent = v + c.unit;
    if (c.type === 'color' || c.trees) notifyTrees();
    updateOutput();
  }

  NIGHT_CONTROLS.forEach((c) => {
    if (c.group) {
      const h = document.createElement('h4');
      h.textContent = c.group;
      sliders.append(h);
      return;
    }
    const label = document.createElement('label');
    const value = document.createElement('span');
    const input = document.createElement('input');
    if (c.type === 'color') input.type = 'color';
    else Object.assign(input, { type: 'range', min: c.min, max: c.max, step: c.step });
    label.append(c.label, value, input);
    sliders.append(label);
    inputs[c.name] = input;
    labels[c.name] = value;
    input.addEventListener('input', () => setValue(c, c.type === 'color' ? input.value : Number(input.value)));
  });
  items.forEach((c) => setValue(c, defaults[c.name]));
  // ----- 邊框與按鈕位置 -----
  const groupSelect = panel.querySelector('#frame-group');
  const choicesBox = panel.querySelector('#frame-choices');
  const fInputs = { w: panel.querySelector('#f-w'), dx: panel.querySelector('#f-dx'), dy: panel.querySelector('#f-dy'), bw: panel.querySelector('#f-bw'), bh: panel.querySelector('#f-bh'), fs: panel.querySelector('#f-fs') };
  let current = Object.keys(GROUPS)[0];
  Object.entries(GROUPS).forEach(([name, g]) => groupSelect.append(new Option(g.label, name)));
  FRAME_CHOICES.forEach((id) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.gframe = id;
    b.textContent = id === 'default' ? '原樣' : id;
    choicesBox.append(b);
  });
  // 把目前群組的設定顯示在按鈕與滑桿上
  function refreshGroup() {
    const st = getGroupState(current);
    groupSelect.value = current;
    choicesBox.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.gframe === st.frame));
    Object.entries(fInputs).forEach(([k, input]) => {
      input.value = st[k];
      panel.querySelector('#fv-' + k).textContent = st[k];
    });
    panel.querySelectorAll('[data-daytile]').forEach((b) => b.classList.toggle('on', (root.dataset.daytile || 'tint') === b.dataset.daytile));
    const blend = getComputedStyle(root).getPropertyValue('--day-tint-blend').trim();
    panel.querySelectorAll('[data-blend]').forEach((b) => b.classList.toggle('on', blend === b.dataset.blend));
    updateOutput();
  }
  groupSelect.addEventListener('change', () => { current = groupSelect.value; refreshGroup(); });
  Object.entries(fInputs).forEach(([k, input]) => {
    input.addEventListener('input', () => { setGroup(current, { [k]: Number(input.value) }); refreshGroup(); });
  });
  refreshGroup();

  // 拖曳模式：直接用手指（或滑鼠）拖按鈕，拖到的按鈕所屬群組會被選取；拖曳時不會觸發按鈕原本的功能
  let dragOn = false;
  let drag = null;
  const outsidePanel = (e) => !panel.contains(e.target);
  document.addEventListener('pointerdown', (e) => {
    if (!dragOn || !outsidePanel(e)) return;
    const g = groupOf(e.target);
    if (!g) return;
    e.preventDefault();
    e.stopPropagation();
    current = g;
    const st = getGroupState(g);
    drag = { g, x: e.clientX, y: e.clientY, dx: st.dx, dy: st.dy };
    refreshGroup();
  }, true);
  document.addEventListener('pointermove', (e) => {
    if (!drag) return;
    e.preventDefault();
    setGroup(drag.g, { dx: Math.round(drag.dx + e.clientX - drag.x), dy: Math.round(drag.dy + e.clientY - drag.y) });
    refreshGroup();
  }, true);
  const endDrag = () => { drag = null; };
  document.addEventListener('pointerup', endDrag, true);
  document.addEventListener('pointercancel', endDrag, true);
  document.addEventListener('click', (e) => {
    if (dragOn && outsidePanel(e) && groupOf(e.target)) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  panel.addEventListener('click', (e) => {
    const ds = e.target.dataset || {};
    if (ds.gframe) { setGroup(current, { frame: ds.gframe }); refreshGroup(); return; }
    if (ds.daytile) { root.dataset.daytile = ds.daytile; refreshGroup(); return; }
    if (ds.blend) { root.style.setProperty('--day-tint-blend', ds.blend); refreshGroup(); return; }
    if (e.target.dataset?.act === 'drag') {
      dragOn = !dragOn;
      root.classList.toggle('drag-on', dragOn);
      e.target.textContent = dragOn ? '拖曳按鈕：開' : '拖曳按鈕：關';
      e.target.classList.toggle('on', dragOn);
      return;
    }
    const act = e.target.dataset?.act;
    if (act === 'fold') {
      body.hidden = !body.hidden;
      e.target.textContent = body.hidden ? '展開' : '收合';
    } else if (act === 'theme') {
      // 只在這次測試切換，不存設定、不淡入淡出
      root.dataset.theme = root.dataset.theme === 'night' ? 'day' : 'night';
      window.dispatchEvent(new CustomEvent('themechange', { detail: { theme: root.dataset.theme } }));
    } else if (act === 'reset') {
      items.forEach((c) => setValue(c, defaults[c.name]));
    } else if (act === 'copy') {
      output.select();
      navigator.clipboard?.writeText(output.value).catch(() => {});
      console.log(output.value);
    }
  });

  // 只在地圖畫面顯示
  const s4 = document.getElementById('s4');
  const sync = () => { panel.hidden = s4.hidden; };
  new MutationObserver(sync).observe(s4, { attributes: true, attributeFilter: ['hidden'] });
  sync();
}
