// F4 地圖樹點：手繪圖示直接畫在 Leaflet 的 canvas 上，不為每棵樹建網頁元素（SPEC 第 9 節）
// 依賴全域的 L（Leaflet 由 index.html 的 CDN 載入）

/* ===== 尺寸與圖片設定（要調整只改這一區） ===== */

// 各縮放層級的顯示寬高（px）；normal 為 null＝一般樹（含避雷、老樹）改畫圓點
export const ICON_SIZES = {
  16: { normal: null, recommend: 48 },
  17: { normal: 18, recommend: 72 },
  18: { normal: 28, recommend: 96 },
  19: { normal: 38, recommend: 112 },
};

// 一般、低級避雷、高級避雷／不推薦名單的不透明度（樹圖和圓點相同）
const TREE_OPACITY = 0.75;
// 縮放 16 的圓點：直徑與分類顏色
const DOT_DIAMETER = 6;
const DOT_COLORS = { normal: '#B4DEB1', low: '#F0D9A3', high: '#9fb1c1' };

// 某分類的圓點樣式（圖片沒載到時也用這個）
export function dotStyle(category) {
  return {
    radius: DOT_DIAMETER / 2,
    stroke: false,
    fillColor: DOT_COLORS[category] ?? DOT_COLORS.normal,
    fillOpacity: TREE_OPACITY,
  };
}

const IMAGE_DIR = 'assets/trees/';
const IMAGE_EXT = '.png'; // 之後轉成 WebP 時改這裡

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

// 點擊範圍（圖寬高的比例）：涵蓋整棵樹，不含左右透明邊
const HIT_BOX = { left: 0.2, right: 0.8, top: 0.02, bottom: 1 };

/* ===== 圖片載入與快取 ===== */
const images = {};
const sprites = new Map(); // 每種圖、每個尺寸只縮一次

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
  const id = `${key}|${size}|${ratio}`;
  let canvas = sprites.get(id);
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = canvas.height = Math.round(size * ratio);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(images[key], 0, 0, canvas.width, canvas.height);
    sprites.set(id, canvas);
  }
  return canvas;
}

/* ===== 樹點圖層 ===== */
// options.look = { icon: 'normal'|'low'|'high'|'recommend', beard: boolean, heart: boolean }
// 縮放 16 或圖片沒載到時，照一般 circleMarker 畫圓點（足跡為黃色圓點）
export const TreeMarker = L.CircleMarker.extend({
  // 圖示在畫布上的左上角與邊長；畫圓點時回傳 null
  _iconRect() {
    const icon = ICONS[this.options.look.icon];
    if (!icon || !images[this.options.look.icon]) return null;
    const size = iconSize(this._map.getZoom(), icon.size);
    if (!size) return null; // 這個縮放層級畫圓點
    return { x: this._point.x - size * icon.anchor[0], y: this._point.y - size * icon.anchor[1], size };
  },

  // Leaflet 用這個範圍決定要重畫哪一塊
  _updateBounds() {
    const r = this._iconRect();
    if (!r) {
      L.CircleMarker.prototype._updateBounds.call(this);
      return;
    }
    this._pxBounds = L.bounds([r.x, r.y], [r.x + r.size, r.y + r.size]);
  },

  _updatePath() {
    const r = this._iconRect();
    if (!r) {
      this._renderer._updateCircle(this);
      return;
    }
    if (!this._renderer._drawing || this._empty()) return;
    const { icon, beard, heart } = this.options.look;
    const ctx = this._renderer._ctx;
    const draw = (key) => {
      ctx.globalAlpha = ICONS[key].opacity;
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
    const r = this._iconRect();
    if (!r) return L.CircleMarker.prototype._containsPoint.call(this, p);
    const t = this._clickTolerance();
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
