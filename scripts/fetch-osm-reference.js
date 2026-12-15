// 描圖用參考圖：計算邊界，並從 OpenStreetMap（Overpass API）抓道路、水域、建築、綠地
// 用法：node scripts/fetch-osm-reference.js
// 輸出：
//   assets/map-reference/bounds.json：經緯度邊界與像素尺寸（之後 L.imageOverlay 對齊用）
//   data/raw/osm_reference.json：OSM 原始資料（不提交；只給 scripts/map-reference.html 讀）
// 只送 1 次請求

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const ZONES_PATH = path.join(ROOT, 'data', 'zones.json');
const BOUNDS_PATH = path.join(ROOT, 'assets', 'map-reference', 'bounds.json');
const OSM_PATH = path.join(ROOT, 'data', 'raw', 'osm_reference.json');

// 與 js/map.js 的 MAP_LIMITS.boundsPad 相同：三區外框再往外加 30%
const BOUNDS_PAD = 0.3;
// 以 Web Mercator 第 18 級的解析度決定圖片像素（約 0.54 m／px）
const ZOOM = 18;
// 主伺服器忙碌時依序改用備用伺服器（每台只試 1 次）
const OVERPASS_URLS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];

// 經緯度 → Web Mercator 全球像素座標（與 Leaflet 的 EPSG:3857 相同）
function project(lat, lng, zoom) {
  const scale = 256 * 2 ** zoom;
  const x = ((lng + 180) / 360) * scale;
  const rad = (lat * Math.PI) / 180;
  const y = ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * scale;
  return { x, y };
}

// 與 Leaflet L.latLngBounds(points).pad(ratio) 相同的算法
function computeBounds(zones) {
  const pts = zones.flatMap((z) => z.polygon);
  let south = Math.min(...pts.map((p) => p[0]));
  let north = Math.max(...pts.map((p) => p[0]));
  let west = Math.min(...pts.map((p) => p[1]));
  let east = Math.max(...pts.map((p) => p[1]));
  const dLat = (north - south) * BOUNDS_PAD;
  const dLng = (east - west) * BOUNDS_PAD;
  south -= dLat; north += dLat; west -= dLng; east += dLng;

  const nw = project(north, west, ZOOM);
  const se = project(south, east, ZOOM);
  return {
    projection: 'EPSG:3857 (Web Mercator)',
    zoom: ZOOM,
    south, west, north, east,
    leafletBounds: [[south, west], [north, east]],
    width: Math.round(se.x - nw.x),
    height: Math.round(se.y - nw.y),
    originPx: { x: nw.x, y: nw.y },
    note: '圖片左上角 = (north, west)，右下角 = (south, east)；L.imageOverlay(圖片, leafletBounds) 即可對齊',
  };
}

async function main() {
  const { zones } = JSON.parse(fs.readFileSync(ZONES_PATH, 'utf8'));
  const bounds = computeBounds(zones);
  fs.mkdirSync(path.dirname(BOUNDS_PATH), { recursive: true });
  fs.writeFileSync(BOUNDS_PATH, JSON.stringify(bounds, null, 2));
  console.log(`邊界已存：${path.relative(ROOT, BOUNDS_PATH)}（${bounds.width} × ${bounds.height} px）`);

  if (fs.existsSync(OSM_PATH) && !process.argv.includes('--refresh')) {
    console.log('OSM 資料已存在，跳過請求（要重抓請加 --refresh）');
    return;
  }

  const bbox = `${bounds.south},${bounds.west},${bounds.north},${bounds.east}`;
  const query = `[out:json][timeout:60];
(
  way["highway"](${bbox});
  way["building"](${bbox});
  way["natural"="water"](${bbox});
  relation["natural"="water"](${bbox});
  way["waterway"](${bbox});
  way["leisure"~"^(park|garden|pitch)$"](${bbox});
  way["landuse"~"^(grass|forest)$"](${bbox});
);
out geom;`;

  let data = null;
  for (const url of OVERPASS_URLS) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'campus-map-student-project' },
        body: 'data=' + encodeURIComponent(query),
      });
      if (res.ok) { data = await res.json(); break; }
      console.warn(`${url} 失敗：${res.status}，2 秒後改用下一台`);
    } catch (err) {
      console.warn(`${url} 連線失敗：${err.message}，2 秒後改用下一台`);
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  if (!data) {
    console.error('所有 Overpass 伺服器都失敗，請稍後再試');
    process.exit(1);
  }
  fs.writeFileSync(OSM_PATH, JSON.stringify(data));
  const counts = {};
  data.elements.forEach((el) => {
    const t = el.tags || {};
    const kind = t.highway ? 'highway' : t.building ? 'building' : (t.natural || t.waterway) ? 'water' : 'green';
    counts[kind] = (counts[kind] || 0) + 1;
  });
  console.log(`OSM 資料已存：${path.relative(ROOT, OSM_PATH)}`, counts);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
