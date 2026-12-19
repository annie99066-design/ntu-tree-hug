// F4 地圖樹點：手繪圖示直接畫在 Leaflet 的 canvas 上，不為每棵樹建網頁元素（SPEC 第 9 節）
// 依賴全域的 L（Leaflet 由 index.html 的 CDN 載入）

/* ===== 尺寸與圖片設定（要調整只改這一區） ===== */

// 各縮放層級的顯示寬高（px）；normal 為 null＝一般樹（含避雷、老樹）改畫色點
// 縮放 17（預設）樹縮小一些避免擠成一團；縮放 16（最遠）才改成色點
// 推薦樹：放大時約一般樹的 4 倍，縮小時約 2.5 倍（避免蓋住周圍的樹）
export const ICON_SIZES = {
  16: { normal: null, recommend: 36 },
  17: { normal: 14, recommend: 36 },
  18: { normal: 28, recommend: 112 },
  19: { normal: 38, recommend: 152 },
};

// 一般、低級避雷、高級避雷／不推薦名單的不透明度（樹圖和圓點相同）
const TREE_OPACITY = 0.75;
// 縮放 16 的圓點：直徑與分類顏色
const DOT_DIAMETER = 6;
const DOT_COLORS = { normal: '#B4DEB1', low: '#F0D9A3', high: '#9fb1c1' };
// 縮放 16 的足跡：只畫愛心（從 tree-footprint.png 裁出愛心那一塊），寬度接近其他圓點
const HEART_DOT_WIDTH = 10;
const HEART_CROP = { x: 240, y: 24, w: 176, h: 158 }; // 愛心在 512×512 原圖中的範圍（px）

// 夜晚：一般、低級、高級三種樹圖改成這些顏色（保留原圖明暗與線條）；數值是 style.css :root 的 CSS 變數，?layout 可調
const NIGHT_VARS = { normal: "--night-tree-normal", low: "--night-tree-low", high: "--night-tree-high" };
const NIGHT_OPACITY_VAR = "--night-tree-opacity";
const NIGHT_BRIGHT_PERCENTILE = 0.95; // 原圖亮度第 95 百分位＝換成目標色本身，更亮的地方不再變亮
const NIGHT_TINTED = ["normal", "low", "high"]; // 推薦樹、鬍子、愛心維持原色

const isNight = () => document.documentElement.dataset.theme === "night";
const cssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

// 夜晚顏色與不透明度：讀一次 CSS 變數後快取（clearIconCache 時重讀）
let nightCfg = null;
function nightColor(key) {
  if (!nightCfg) readNightCfg();
  return nightCfg[key];
}
function readNightCfg() {
  const v = parseFloat(cssVar(NIGHT_OPACITY_VAR));
  nightCfg = { opacity: Number.isNaN(v) ? TREE_OPACITY : v };
  Object.entries(NIGHT_VARS).forEach(([k, name]) => { nightCfg[k] = cssVar(name); });
}

// 目前主題下的不透明度（樹圖和圓點相同）
function treeOpacity() {
  if (!isNight()) return TREE_OPACITY;
  if (!nightCfg) readNightCfg();
  return nightCfg.opacity;
}

// 某分類的圓點樣式（圖片沒載到時也用這個）
export function dotStyle(category) {
  const key = DOT_COLORS[category] ? category : "normal";
  return {
    radius: DOT_DIAMETER / 2,
    stroke: false,
    fillColor: isNight() ? (nightColor(key) || DOT_COLORS[key]) : DOT_COLORS[key],
    fillOpacity: treeOpacity(),
  };
}

const IMAGE_DIR = 'assets/trees/';
const IMAGE_EXT = '.webp'; // 圖片格式（由 npm run images 轉出）

// anchor：定位點（樹幹底部）在圖中的比例；size：用 ICON_SIZES 的哪一欄
const TRUNK = [0.49, 0.95];
const ICONS = {
  normal:    { file: 'tree-normal',    anchor: TRUNK,        opacity: TREE_OPACITY, size: 'normal' },
  low:       { file: 'tree-low',       anchor: TRUNK,        opacity: TREE_OPACITY, size: 'normal' },
  high:      { file: 'tree-high',      anchor: TRUNK,        opacity: TREE_OPACITY, size: 'normal' },
  recommend: { file: 'tree-recommend', anchor: [0.43, 0.90], opacity: 1,   size: 'recommend' },
  // 受保護老樹的鬍子：疊在分類樹圖上，同尺寸、同定位點
  beard:     { file: 'tree-protected', anchor: TRUNK,        opacity: 1,   size: 'normal' },
  // 足跡（抱過的樹）的愛心：疊在分類樹圖上，同尺寸、同定位點
  heart:     { file: 'tree-footprint', anchor: TRUNK,        opacity: 1,   size: 'normal' },
};

// 點擊範圍（圖寬高的比例）：涵蓋整棵樹，不含左右透明邊（推薦樹的 DOM 圖示也用這個範圍）
export const HIT_BOX = { left: 0.2, right: 0.8, top: 0.02, bottom: 1 };
// 推薦樹圖示改由 map.js 用 DOM 圖示（L.marker）顯示，定位點與檔案從這裡取
export const RECOMMEND_ICON = { src: IMAGE_DIR + ICONS.recommend.file + IMAGE_EXT, anchor: ICONS.recommend.anchor };

/* ===== 圖片載入與快取 ===== */
const images = {};
const sprites = new Map(); // 每種圖、每個尺寸只縮一次
const nightImages = new Map(); // 夜晚換色後的原尺寸圖（key|顏色）

// 主題或夜晚顏色改變後呼叫：清掉縮圖快取（下次畫時重新產生）
export function clearIconCache() {
  sprites.clear();
  nightCfg = null;
}

function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// 夜晚版：依原圖每一點的亮度換成目標色（亮處＝目標色、深色線條維持深色），透明度照原圖
function nightImage(key) {
  const color = nightColor(key);
  const rgb = hexToRgb(color);
  if (!rgb) return images[key];
  const id = key + "|" + color;
  if (nightImages.has(id)) return nightImages.get(id);
  const src = images[key];
  const canvas = document.createElement("canvas");
  canvas.width = src.naturalWidth;
  canvas.height = src.naturalHeight;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(src, 0, 0);
  try {
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const px = data.data;
    // 先找出不透明部分的亮度分布，取第 95 百分位當「最亮」
    const hist = new Uint32Array(256);
    let count = 0;
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] < 16) continue;
      hist[Math.round(0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2])] += 1;
      count += 1;
    }
    let bright = 255;
    for (let l = 0, acc = 0; l < 256; l++) {
      acc += hist[l];
      if (acc >= count * NIGHT_BRIGHT_PERCENTILE) { bright = Math.max(1, l); break; }
    }
    for (let i = 0; i < px.length; i += 4) {
      const k = Math.min(1, (0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]) / bright);
      px[i] = rgb[0] * k;
      px[i + 1] = rgb[1] * k;
      px[i + 2] = rgb[2] * k;
    }
    ctx.putImageData(data, 0, 0);
  } catch (err) {
    // 用 file:// 直接開啟時讀不到像素：改用原圖
    console.warn("夜晚樹圖示換色失敗，改用原圖：", err.message);
    return src;
  }
  nightImages.set(id, canvas);
  return canvas;
}

// 目前主題要畫的圖
function sourceImage(key) {
  return isNight() && NIGHT_TINTED.includes(key) ? nightImage(key) : images[key];
}

// 說明頁「地圖上的樹」用：回傳目前主題該顯示的圖網址；夜晚時一般／低級／高級樹用和地圖一樣的換色版（其他維持原圖）
// file＝assets/trees/ 檔名（不含副檔名，例如 'tree-normal'）
export async function guideIconSrc(file) {
  const url = IMAGE_DIR + file + IMAGE_EXT;
  const key = Object.keys(ICONS).find((k) => ICONS[k].file === file);
  if (!isNight() || !NIGHT_TINTED.includes(key)) return url;
  if (!images[key]) {
    await new Promise((resolve) => {
      const img = new Image();
      img.onload = () => { images[key] = img; resolve(); };
      img.onerror = resolve;
      img.src = url;
    });
  }
  if (!images[key]) return url;
  const canvas = nightImage(key);
  return canvas.toDataURL ? canvas.toDataURL() : url;
}

// 載入全部圖示；載入失敗的那一種會改用圓點
export function loadTreeIcons() {
  return Promise.all(Object.entries(ICONS).map(([key, icon]) => new Promise((resolve) => {
    const img = new Image();
    img.onload = () => { images[key] = img; resolve(); };
    img.onerror = () => { console.warn('樹圖示載入失敗：', img.src); resolve(); };
    img.src = IMAGE_DIR + icon.file + IMAGE_EXT;
  })));
}

export function iconSize(zoom, column) {
  const z = Math.min(19, Math.max(16, Math.round(zoom)));
  return ICON_SIZES[z][column];
}

function sprite(key, size) {
  const ratio = window.devicePixelRatio || 1;
  const night = isNight() && NIGHT_TINTED.includes(key);
  const id = `${key}|${size}|${ratio}|${night ? nightColor(key) : "day"}`;
  let canvas = sprites.get(id);
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = canvas.height = Math.round(size * ratio);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sourceImage(key), 0, 0, canvas.width, canvas.height);
    sprites.set(id, canvas);
  }
  return canvas;
}

// 縮放 16 的小愛心（只縮一次）
let heartDot = null;
function heartDotSprite() {
  const ratio = window.devicePixelRatio || 1;
  if (!heartDot || heartDot.ratio !== ratio) {
    const w = HEART_DOT_WIDTH;
    const h = Math.round(w * HEART_CROP.h / HEART_CROP.w);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    const c = HEART_CROP;
    ctx.drawImage(images.heart, c.x, c.y, c.w, c.h, 0, 0, canvas.width, canvas.height);
    heartDot = { canvas, w, h, ratio };
  }
  return heartDot;
}

/* ===== 樹點圖層 ===== */
// options.look = { icon: 'normal'|'low'|'high'|'recommend'|'none', beard: boolean, heart: boolean }
// icon 'none'：不畫在 canvas、也不接受點擊（推薦中的樹改用 DOM 圖示，避免縮放時殘留舊大小）
// 縮放 16 或圖片沒載到時，照一般 circleMarker 畫圓點；縮放 16 的足跡只畫小愛心（愛心圖沒載到時為粉色圓點）
export const TreeMarker = L.CircleMarker.extend({
  _isHidden() {
    return this.options.look.icon === 'none';
  },

  // 圖示在畫布上的左上角與邊長；畫圓點時回傳 null
  // heartOnly：縮放 16 的足跡，只畫小愛心（中心對準樹的位置）
  _iconRect() {
    const { look } = this.options;
    const icon = ICONS[look.icon];
    const size = icon && iconSize(this._map.getZoom(), icon.size);
    if (!size) {
      // 這個縮放層級畫圓點；足跡改畫小愛心（愛心圖沒載到就照舊畫圓點）
      if (!look.heart || !images.heart) return null;
      const { w, h } = heartDotSprite();
      return { x: this._point.x - w / 2, y: this._point.y - h / 2, w, h, heartOnly: true };
    }
    if (!images[look.icon]) return null;
    return { x: this._point.x - size * icon.anchor[0], y: this._point.y - size * icon.anchor[1], w: size, h: size, size };
  },

  // Leaflet 用這個範圍決定要重畫哪一塊
  _updateBounds() {
    if (this._isHidden()) {
      this._pxBounds = L.bounds(this._point, this._point);
      return;
    }
    const r = this._iconRect();
    if (!r) {
      L.CircleMarker.prototype._updateBounds.call(this);
      return;
    }
    this._pxBounds = L.bounds([r.x, r.y], [r.x + r.w, r.y + r.h]);
  },

  _updatePath() {
    if (this._isHidden()) return;
    const r = this._iconRect();
    if (!r) {
      this._renderer._updateCircle(this);
      return;
    }
    if (!this._renderer._drawing || this._empty()) return;
    const { icon, beard, heart } = this.options.look;
    const ctx = this._renderer._ctx;
    if (r.heartOnly) {
      ctx.globalAlpha = 1; // Leaflet 畫圓點後不會把不透明度設回來
      ctx.drawImage(heartDotSprite().canvas, r.x, r.y, r.w, r.h);
      return;
    }
    const draw = (key) => {
      ctx.globalAlpha = ICONS[key].opacity === TREE_OPACITY ? treeOpacity() : ICONS[key].opacity;
      ctx.drawImage(sprite(key, r.size), r.x, r.y, r.size, r.size);
    };
    ctx.save();
    draw(icon);
    // 依序畫：樹圖、鬍子、愛心
    if (beard && images.beard) draw('beard');
    if (heart && images.heart) draw('heart');
    ctx.restore();
  },

  _containsPoint(p) {
    if (this._isHidden()) return false;
    const r = this._iconRect();
    if (!r) return L.CircleMarker.prototype._containsPoint.call(this, p);
    const t = this._clickTolerance();
    if (r.heartOnly) {
      return p.x >= r.x - t && p.x <= r.x + r.w + t && p.y >= r.y - t && p.y <= r.y + r.h + t;
    }
    return p.x >= r.x + r.size * HIT_BOX.left - t && p.x <= r.x + r.size * HIT_BOX.right + t
      && p.y >= r.y + r.size * HIT_BOX.top - t && p.y <= r.y + r.size * HIT_BOX.bottom + t;
  },

  // 換樣式：舊範圍與新範圍都要重畫（推薦圖示比較大，只畫新的會留下殘影）
  setLook(look, circleStyle) {
    if (this._renderer && this._map) this._renderer._extendRedrawBounds(this);
    L.setOptions(this, { ...circleStyle, look });
    this._radius = circleStyle.radius;
    if (this._map) {
      this._updateBounds();
      this.redraw();
    }
  },
});
