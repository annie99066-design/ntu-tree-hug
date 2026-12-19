// 白天地圖雲朵（第二輪修改：對照 Deskland 參考圖）
// 雲朵綁在地圖上「三區外圍」的固定經緯度；俯視時雲比地面更靠近鏡頭，所以雲移得比地圖多（parallax 倍），
// 影子貼著地面（1.0 倍，放在 Leaflet 自己的圖層 cloudShadow，夾在底圖與樹之間，multiply 才混得到底圖）
// 雲與影子：大小、透明度一起隨縮放改變；夜晚都不顯示（style.css 的 [data-theme="night"]）；都不擋點擊

/* ===== 數值設定（要調整只改這一區） ===== */
const CLOUD = {
  parallax: 1.25,          // 雲相對畫面中心的移動量＝地圖的幾倍（影子固定 1.0 倍）
  baseZoom: 17,            // 這個縮放層級＝1 倍大小
  scaleRange: [0.7, 1.4],  // 隨縮放變大變小的上下限
  fadeZoom: [17, 19],      // 從這級開始變淡，到這級最淡
  minOpacity: 0.5,         // 最淡時的透明度（雲與影子一起乘上）
  swayX: [20, 30],         // 原地晃動：x 振幅（px，每朵在範圍內隨機）
  swayY: [8, 14],          // y 振幅（px）
  swayPeriod: [12, 20],    // 晃動週期（秒）
  shadowSway: 1.4,         // 影子晃動幅度是雲的幾倍
  shadowOffset: [-18, 75], // 影子相對雲往左下偏移（px，1 倍大小時；跟著縮放）
  shadowColor: '#2f5a26',
  shadowOpacity: 0.35,     // multiply
  topColor: '#ffffff',     // 雲身上方
  bottomColor: '#cfd0dc',  // 雲身下方（淡灰紫）
  shadeColor: '#aeb0c4',   // 雲身內部幾團淡陰影
  shadeOpacity: 0.35,
  heightRatio: 0.56,       // 雲高＝寬 × 這個比例
  zoomAnimMs: 250,         // 和 Leaflet 縮放動畫時間相同（點兩下、按鈕縮放）
  shadowPaneZ: 240,        // 影子圖層：底圖（200）之上、夜晚／白天疊色（250）與樹（400）之下
};

// 4 朵雲：w＝寬（px，1 倍時）；at＝在三區外框（zones.json 所有多邊形的外框）中的位置比例
//   [x, y]：x 0＝最西、1＝最東；y 0＝最北、1＝最南；小於 0 或大於 1＝在外框外面
// seed＝形狀亂數種子（換數字就換形狀）
const CLOUDS = [
  { w: 380, at: [0.02, 0.08], seed: 11 },
  { w: 220, at: [0.98, 0.28], seed: 23 },
  { w: 300, at: [0.88, 0.96], seed: 37 },
  { w: 160, at: [0.06, 0.78], seed: 41 },
];

/* ===== 雲形 ===== */
const rand = (range) => range[0] + Math.random() * (range[1] - range[0]);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// 固定種子的亂數（同一個 seed 每次形狀相同）
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 花椰菜形：中間一個橢圓，外圈一圈大小不一的圓，再一圈小圓補細節；沒有平底
function cloudShape(w, h, seed) {
  const r = seeded(seed);
  const cx = w / 2;
  const cy = h / 2;
  const a = w * 0.34;
  const b = h * 0.26;
  const circles = [];
  const ring = (count, spread, rMin, rMax) => {
    const offset = r() * Math.PI * 2;
    for (let i = 0; i < count; i++) {
      const t = offset + (i / count) * Math.PI * 2 + (r() - 0.5) * 0.35;
      const k = spread * (0.92 + r() * 0.12);
      circles.push([cx + Math.cos(t) * a * k, cy + Math.sin(t) * b * k, h * (rMin + r() * (rMax - rMin))]);
    }
  };
  ring(14, 1, 0.14, 0.22);
  ring(11, 1.08, 0.07, 0.11);
  const markup = `<ellipse cx="${cx}" cy="${cy}" rx="${a}" ry="${b}"/>`
    + circles.map(([x, y, rad]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rad.toFixed(1)}"/>`).join('');
  return markup;
}

// 雲身：一張 SVG、所有圓共用同一個漸層（不會有接縫），內部幾團模糊淡陰影
function cloudSvg(w, h, shape, id) {
  const shades = [[0.34, 0.64, 0.15, 0.1], [0.63, 0.67, 0.17, 0.09], [0.5, 0.46, 0.1, 0.07]]
    .map(([x, y, rx, ry]) => `<ellipse cx="${w * x}" cy="${h * y}" rx="${w * rx}" ry="${h * ry}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`
    + '<defs>'
    + `<linearGradient id="${id}-g" gradientUnits="userSpaceOnUse" x1="0" y1="${h * 0.2}" x2="0" y2="${h * 0.88}">`
    + `<stop offset="0" stop-color="${CLOUD.topColor}"/><stop offset="0.45" stop-color="${CLOUD.topColor}"/>`
    + `<stop offset="1" stop-color="${CLOUD.bottomColor}"/></linearGradient>`
    + `<clipPath id="${id}-c">${shape}</clipPath>`
    + `<filter id="${id}-b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${(h * 0.06).toFixed(1)}"/></filter>`
    + '</defs>'
    + `<g fill="url(#${id}-g)">${shape}</g>`
    + `<g clip-path="url(#${id}-c)"><g fill="${CLOUD.shadeColor}" opacity="${CLOUD.shadeOpacity}" filter="url(#${id}-b)">${shades}</g></g>`
    + '</svg>';
}

function shadowSvg(w, h, shape) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="${CLOUD.shadowColor}">${shape}</svg>`;
}

// 外層（程式擺位置、縮放、透明度）→ 內層晃動
function buildEl(className, inner, sway) {
  const el = document.createElement('div');
  el.className = className;
  el.innerHTML = `<div class="cloud-sway" style="${sway}">${inner}</div>`;
  return el;
}

/* ===== 擺位置 ===== */
// map：Leaflet 地圖；container：放雲身的 #clouds（畫面座標）；zones：zones.json 的 zones
export function initClouds(map, container, zones) {
  const box = L.latLngBounds(zones.flatMap((z) => z.polygon));
  const north = box.getNorth();
  const south = box.getSouth();
  const west = box.getWest();
  const east = box.getEast();

  // 影子圖層：pane 本身做 multiply，才會和底圖混色
  const pane = map.createPane('cloudShadow');
  pane.style.zIndex = CLOUD.shadowPaneZ;
  pane.style.pointerEvents = 'none';
  pane.classList.add('cloud-shadow-pane');

  const clouds = CLOUDS.map((c, i) => {
    const w = c.w;
    const h = Math.round(w * CLOUD.heightRatio);
    const shape = cloudShape(w, h, c.seed);
    const sx = rand(CLOUD.swayX);
    const sy = rand(CLOUD.swayY);
    const period = rand(CLOUD.swayPeriod);
    const delay = -Math.random() * period;
    const sway = (k) => `--sx:${(sx * k).toFixed(1)}px;--sy:${(sy * k).toFixed(1)}px;animation-duration:${period.toFixed(1)}s;animation-delay:${delay.toFixed(1)}s`;
    const body = buildEl('cloud', cloudSvg(w, h, shape, `cloud${i}`), sway(1));
    const shadow = buildEl('cloud cloud-shadow', shadowSvg(w, h, shape), sway(CLOUD.shadowSway));
    body.style.width = shadow.style.width = `${w}px`;
    body.style.height = shadow.style.height = `${h}px`;
    container.append(body);
    pane.append(shadow);
    const ll = L.latLng(north - c.at[1] * (north - south), west + c.at[0] * (east - west));
    return { ll, w, h, body, shadow };
  });

  const scaleAt = (zoom) => clamp(2 ** (zoom - CLOUD.baseZoom), CLOUD.scaleRange[0], CLOUD.scaleRange[1]);
  const fadeAt = (zoom) => {
    const [z0, z1] = CLOUD.fadeZoom;
    const k = clamp((zoom - z0) / (z1 - z0), 0, 1);
    return 1 - k * (1 - CLOUD.minOpacity);
  };
  // 以中心點擺放並縮放（transform-origin 在 style.css 設為中心）
  const setEl = (el, x, y, w, h, s, opacity) => {
    el.style.transform = `translate3d(${(x - w / 2).toFixed(1)}px, ${(y - h / 2).toFixed(1)}px, 0) scale(${s.toFixed(3)})`;
    el.style.opacity = opacity.toFixed(3);
  };

  // ground(c)＝雲正下方地面的點（雲身用畫面座標、影子用圖層座標）
  const render = (zoom, groundScreen, groundLayer) => {
    const s = scaleAt(zoom);
    const fade = fadeAt(zoom);
    const half = map.getSize().divideBy(2);
    const [ox, oy] = CLOUD.shadowOffset;
    clouds.forEach((c) => {
      const p = groundScreen(c.ll);
      setEl(c.body, half.x + (p.x - half.x) * CLOUD.parallax, half.y + (p.y - half.y) * CLOUD.parallax, c.w, c.h, s, fade);
      const g = groundLayer(c.ll);
      setEl(c.shadow, g.x + ox * s, g.y + oy * s, c.w, c.h, s, fade * CLOUD.shadowOpacity);
    });
  };

  let animating = false;
  const place = () => {
    if (animating) return;
    render(map.getZoom(), (ll) => map.latLngToContainerPoint(ll), (ll) => map.latLngToLayerPoint(ll));
  };

  // 點兩下／按鈕縮放：算出縮放後的位置，用同樣時間滑過去（和螢火蟲相同做法）
  map.on('zoomanim', (e) => {
    animating = true;
    container.style.setProperty('--cloud-zoom-ms', `${CLOUD.zoomAnimMs}ms`);
    pane.style.setProperty('--cloud-zoom-ms', `${CLOUD.zoomAnimMs}ms`);
    container.classList.add('zooming');
    pane.classList.add('zooming');
    const half = map.getSize().divideBy(2);
    const center = map.project(e.center, e.zoom);
    render(
      e.zoom,
      (ll) => map.project(ll, e.zoom).subtract(center).add(half),
      (ll) => map._latLngToNewLayerPoint(ll, e.zoom, e.center),
    );
  });
  map.on('zoomend', () => {
    animating = false;
    container.classList.remove('zooming');
    pane.classList.remove('zooming');
    place();
  });
  map.on('move zoom viewreset resize', place);

  place();
}
