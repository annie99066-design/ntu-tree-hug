// 白天地圖雲朵（統一美編 B）：視差移動＋原地輕晃；夜晚不顯示（style.css 的 [data-theme="night"] .clouds）
// 做法比照螢火蟲：拖動地圖時雲朵跟著動，但速度只有地圖的 parallax 倍；超出邊界從另一側繞回；縮放時不跟著縮放

/* ===== 數值設定（要調整只改這一區） ===== */
const CLOUD = {
  parallax: 0.3,        // 雲朵移動速度＝地圖拖動量的幾倍
  edgePx: 40,           // 超出畫面邊界多少 px 才繞到另一側
  swayX: [10, 14],      // 原地輕晃：x 振幅（px，每朵在範圍內隨機）
  swayY: [4, 5],        // y 振幅（px）
  swayPeriod: [16, 25], // 晃動週期（秒）
  shadowSway: 1.3,      // 影子晃動幅度是雲的幾倍
  shadowOffset: [-24, 40], // 影子往左下偏移（px）
  thickness: 6,         // 雲底部厚度（往下 px）
  bodyColor: '#f8f7f1',
  thicknessColor: '#d6dacb',
  shadowColor: '#3d6b2f',
  shadowOpacity: 0.45,
};

// 三朵雲的形狀：circles ＝ [cx, cy, r]，base ＝ 底部多邊形（雲底較平）；座標在各自的 viewBox 內
// start ＝ 起始位置（占畫面寬高的比例，分散在邊緣）
const SHAPES = [
  {
    w: 170, h: 84, start: [0.08, 0.2],
    circles: [[40, 52, 22], [70, 38, 28], [102, 44, 24], [128, 54, 18], [56, 60, 16]],
    base: '22,72 148,72 142,58 30,58',
  },
  {
    w: 130, h: 70, start: [0.78, 0.46],
    circles: [[32, 44, 18], [58, 30, 24], [88, 38, 20], [108, 48, 14]],
    base: '18,62 118,62 112,48 24,48',
  },
  {
    w: 200, h: 92, start: [0.3, 0.74],
    circles: [[36, 58, 20], [66, 42, 28], [100, 34, 26], [134, 46, 26], [164, 58, 18], [90, 60, 20]],
    base: '18,78 182,78 176,60 24,60',
  },
];

const SVG_NS = 'http://www.w3.org/2000/svg';
const rand = (range) => range[0] + Math.random() * (range[1] - range[0]);

// 一層雲形（色彩與位移不同，形狀相同）
function shapeSvg(shape, fill, dy) {
  const circles = shape.circles.map(([cx, cy, r]) => `<circle cx="${cx}" cy="${cy + dy}" r="${r}"/>`).join('');
  const base = shape.base.split(' ').map((p) => {
    const [x, y] = p.split(',');
    return `${x},${Number(y) + dy}`;
  }).join(' ');
  return `<svg xmlns="${SVG_NS}" width="${shape.w}" height="${shape.h + CLOUD.thickness}" viewBox="0 0 ${shape.w} ${shape.h + CLOUD.thickness}" fill="${fill}">${circles}<polygon points="${base}"/></svg>`;
}

// 外層（程式擺位置）→ 影子與雲身各一層晃動
function buildCloud(shape) {
  const el = document.createElement('div');
  el.className = 'cloud';
  el.style.width = `${shape.w}px`;
  el.style.height = `${shape.h}px`;
  const sx = rand(CLOUD.swayX);
  const sy = rand(CLOUD.swayY);
  const period = rand(CLOUD.swayPeriod);
  const delay = -Math.random() * period;
  const sway = (k) => `--sx:${(sx * k).toFixed(1)}px;--sy:${(sy * k).toFixed(1)}px;animation-duration:${period.toFixed(1)}s;animation-delay:${delay.toFixed(1)}s`;
  const [ox, oy] = CLOUD.shadowOffset;
  el.innerHTML = `<div class="cloud-sway cloud-shadow" style="${sway(CLOUD.shadowSway)};left:${ox}px;top:${oy}px;opacity:${CLOUD.shadowOpacity}">`
    + `${shapeSvg(shape, CLOUD.shadowColor, CLOUD.thickness)}</div>`
    + `<div class="cloud-sway" style="${sway(1)}">${shapeSvg(shape, CLOUD.thicknessColor, CLOUD.thickness)}`
    + `<span class="cloud-top">${shapeSvg(shape, CLOUD.bodyColor, 0)}</span></div>`;
  return el;
}

// map：Leaflet 地圖；container：放雲朵的 #clouds
export function initClouds(map, container) {
  const clouds = SHAPES.map((shape) => {
    const el = buildCloud(shape);
    container.append(el);
    return { el, shape, x: 0, y: 0 };
  });

  const size = () => map.getSize();
  const place = () => {
    const m = CLOUD.edgePx;
    const { x: W, y: H } = size();
    clouds.forEach((c) => {
      const w = W + m * 2 + c.shape.w;
      const h = H + m * 2 + c.shape.h;
      c.x = ((((c.x + m + c.shape.w) % w) + w) % w) - m - c.shape.w;
      c.y = ((((c.y + m + c.shape.h) % h) + h) % h) - m - c.shape.h;
      c.el.style.transform = `translate3d(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px, 0)`;
    });
  };
  const start = () => {
    const { x: W, y: H } = size();
    clouds.forEach((c) => {
      c.x = W * c.shape.start[0] - c.shape.w / 2;
      c.y = H * c.shape.start[1] - c.shape.h / 2;
    });
    place();
  };

  // 以地圖中心的移動量換算：只在非縮放時累計，縮放結束重新取基準（所以縮放不影響雲朵）
  let lastCenter = null;
  let zooming = false;
  const rebase = () => { lastCenter = map.project(map.getCenter()); };
  map.on('zoomstart', () => { zooming = true; });
  map.on('zoomend', () => { zooming = false; rebase(); place(); });
  map.on('move', () => {
    if (zooming || !lastCenter) return;
    const cur = map.project(map.getCenter());
    // 地圖內容往右移（中心往左）→ 雲朵也往右，但只有 parallax 倍
    const dx = (lastCenter.x - cur.x) * CLOUD.parallax;
    const dy = (lastCenter.y - cur.y) * CLOUD.parallax;
    lastCenter = cur;
    if (!dx && !dy) return;
    clouds.forEach((c) => { c.x += dx; c.y += dy; });
    place();
  });
  map.on('resize', place);

  rebase();
  start();
}
