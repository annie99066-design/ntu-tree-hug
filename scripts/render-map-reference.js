// 描圖用參考圖：直接輸出 PNG（只用 Node 內建模組，不需安裝套件）
// 用法：先執行 node scripts/fetch-osm-reference.js，再執行 node scripts/render-map-reference.js
// 讀取：assets/map-reference/bounds.json、data/raw/osm_reference.json、data/trees.json、data/zones.json
// 輸出：assets/map-reference/map-reference-z18.png（投影與邊界見 bounds.json）
// 地標名稱不畫在圖上（沒有中文字型），像素位置寫進 bounds.json 的 landmarksPx

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.join(__dirname, '..');
const BOUNDS_PATH = path.join(ROOT, 'assets', 'map-reference', 'bounds.json');
const OSM_PATH = path.join(ROOT, 'data', 'raw', 'osm_reference.json');
const TREES_PATH = path.join(ROOT, 'data', 'trees.json');
const ZONES_PATH = path.join(ROOT, 'data', 'zones.json');

// 參考圖樣式（只用於描圖，不是網頁的最終風格）
const COLOR = {
  bg: [255, 255, 255],
  green: [220, 235, 210],
  water: [169, 211, 224],
  waterLine: [127, 184, 204],
  buildingFill: [230, 226, 220],
  buildingLine: [185, 178, 168],
  road: [154, 154, 154],
  zone: [94, 143, 79],
  tree: { none: [79, 154, 69], low: [179, 154, 82], high: [138, 138, 138] },
  landmark: [192, 57, 43],
};
// 道路寬度（px；第 18 級約 0.54 m／px）
const ROAD_WIDTH = {
  trunk: 16, primary: 16, secondary: 12, tertiary: 12,
  residential: 7, unclassified: 7, service: 6, living_street: 6, pedestrian: 6,
  footway: 2.5, path: 2.5, cycleway: 2.5, steps: 2.5, track: 2.5,
};

const B = JSON.parse(fs.readFileSync(BOUNDS_PATH, 'utf8'));
const W = B.width;
const H = B.height;
const img = Buffer.alloc(W * H * 3);

/* ===== 投影：經緯度 → 圖片像素（Web Mercator，與 Leaflet EPSG:3857 相同） ===== */
function toPx(lat, lng) {
  const scale = 256 * 2 ** B.zoom;
  const x = ((lng + 180) / 360) * scale;
  const rad = (lat * Math.PI) / 180;
  const y = ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * scale;
  return [x - B.originPx.x, y - B.originPx.y];
}

/* ===== 基本繪圖 ===== */
function setPx(x, y, c) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  img[i] = c[0]; img[i + 1] = c[1]; img[i + 2] = c[2];
}

// 多邊形填色（掃描線、奇偶規則）
function fillPolygon(pts, c) {
  const ys = pts.map((p) => p[1]);
  const y0 = Math.max(0, Math.floor(Math.min(...ys)));
  const y1 = Math.min(H - 1, Math.ceil(Math.max(...ys)));
  for (let y = y0; y <= y1; y++) {
    const sy = y + 0.5;
    const xs = [];
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[(i + 1) % pts.length];
      if ((ay <= sy && by > sy) || (by <= sy && ay > sy)) {
        xs.push(ax + ((sy - ay) / (by - ay)) * (bx - ax));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const xa = Math.max(0, Math.ceil(xs[k] - 0.5));
      const xb = Math.min(W - 1, Math.floor(xs[k + 1] - 0.5));
      for (let x = xa; x <= xb; x++) setPx(x, y, c);
    }
  }
}

// 粗線段（圓頭）：點到線段距離 ≤ 半寬就上色
function strokeSegment(ax, ay, bx, by, width, c) {
  const r = width / 2;
  const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - r));
  const x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx) + r));
  const y0 = Math.max(0, Math.floor(Math.min(ay, by) - r));
  const y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by) + r));
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5;
      let t = ((px - ax) * dx + (py - ay) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const ex = ax + t * dx - px, ey = ay + t * dy - py;
      if (ex * ex + ey * ey <= r * r) setPx(x, y, c);
    }
  }
}

function strokePolyline(pts, width, c) {
  for (let i = 0; i + 1 < pts.length; i++) strokeSegment(...pts[i], ...pts[i + 1], width, c);
}

// 虛線：每 dash px 畫、gap px 空
function strokeDashed(pts, width, c, dash, gap) {
  let phase = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    let s = 0;
    while (s < len) {
      const period = dash + gap;
      const inPeriod = phase % period;
      const step = Math.min(len - s, inPeriod < dash ? dash - inPeriod : period - inPeriod);
      if (inPeriod < dash) {
        const t0 = s / len, t1 = (s + step) / len;
        strokeSegment(ax + (bx - ax) * t0, ay + (by - ay) * t0, ax + (bx - ax) * t1, ay + (by - ay) * t1, width, c);
      }
      s += step;
      phase += step;
    }
  }
}

function fillCircle(cx, cy, r, c) {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) setPx(x, y, c);
    }
  }
}

/* ===== PNG 編碼（RGB、無濾波） ===== */
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePng() {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; // 8 bit、RGB
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) {
    raw[y * (W * 3 + 1)] = 0;
    img.copy(raw, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/* ===== 讀資料、依序畫圖層 ===== */
const osm = JSON.parse(fs.readFileSync(OSM_PATH, 'utf8'));
const trees = JSON.parse(fs.readFileSync(TREES_PATH, 'utf8'));
const zones = JSON.parse(fs.readFileSync(ZONES_PATH, 'utf8'));

// 每個 OSM 元素拆成 { kind, tags, pts, closed }；relation 取各成員的幾何
const feats = [];
osm.elements.forEach((el) => {
  const t = el.tags || {};
  let kind;
  if (t.building) kind = 'building';
  else if (t.natural === 'water' || t.waterway) kind = 'water';
  else if (t.highway) kind = 'road';
  else kind = 'green';
  const geoms = [el.geometry, ...(el.members || []).map((m) => m.geometry)].filter(Boolean);
  geoms.forEach((g) => {
    const a = g[0], b = g[g.length - 1];
    feats.push({
      kind, tags: t,
      pts: g.map((p) => toPx(p.lat, p.lon)),
      closed: g.length > 3 && a.lat === b.lat && a.lon === b.lon,
    });
  });
});

img.fill(255);
feats.filter((f) => f.kind === 'green' && f.closed).forEach((f) => fillPolygon(f.pts, COLOR.green));
feats.filter((f) => f.kind === 'water').forEach((f) => {
  if (f.closed) fillPolygon(f.pts, COLOR.water);
  else strokePolyline(f.pts, 4, COLOR.waterLine);
});
feats.filter((f) => f.kind === 'building' && f.closed).forEach((f) => {
  fillPolygon(f.pts, COLOR.buildingFill);
  strokePolyline(f.pts, 1.5, COLOR.buildingLine);
});
feats.filter((f) => f.kind === 'road').forEach((f) => {
  const w = ROAD_WIDTH[f.tags.highway];
  if (w) strokePolyline(f.pts, w, COLOR.road);
});
zones.zones.forEach((z) => {
  const pts = z.polygon.map(([lat, lng]) => toPx(lat, lng));
  strokeDashed([...pts, pts[0]], 3, COLOR.zone, 12, 8);
});
trees.forEach((t) => {
  const [x, y] = toPx(t.lat, t.lng);
  fillCircle(x, y, 4, COLOR.tree[t.hazard] || COLOR.tree.none);
});
const landmarksPx = zones.landmarks.map((lm) => {
  const [x, y] = toPx(lm.lat, lm.lng);
  fillCircle(x, y, 9, COLOR.landmark);
  fillCircle(x, y, 4, COLOR.bg);
  return { name: lm.name, x: Math.round(x), y: Math.round(y) };
});

const outName = `map-reference-z${B.zoom}.png`;
const outPath = path.join(path.dirname(BOUNDS_PATH), outName);
fs.writeFileSync(outPath, encodePng());

// 地標像素位置與圖例寫回 bounds.json
B.image = outName;
B.landmarksPx = landmarksPx;
B.legend = '綠＝綠地、藍＝水域、米色＝建築、灰＝道路、綠虛線＝三區範圍、小圓點＝樹（綠一般／黃褐低級避雷／灰高級避雷）、紅圈＝地標';
fs.writeFileSync(BOUNDS_PATH, JSON.stringify(B, null, 2));

const size = fs.statSync(outPath).size;
console.log(`已輸出 ${path.relative(ROOT, outPath)}：${W} × ${H} px，${(size / 1024 / 1024).toFixed(2)} MB`);
