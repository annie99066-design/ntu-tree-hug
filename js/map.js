// F4 地圖（S4）：樹點、區域、地標、定位、圖磚失敗提示
import { MAP_TEXT, DATA_SOURCE, MAP_ATTRIBUTION, NIGHT_TEXT } from './content.js';
import { getFootprints, getArmSpan, setArmSpan, normalizeArmSpan } from './storage.js';
import { recommendTree, nextTree, getRanking, distanceM } from './recommend.js';
import { openTreeScreen } from './hug.js';
import { CARTO_API_KEY } from './config.js';
import { TreeMarker, loadTreeIcons, iconSize, dotStyle, clearIconCache, HIT_BOX, RECOMMEND_ICON } from './tree-icons.js';
import { isNight } from './theme.js';
import { initClouds } from './clouds.js';

/* ===== 風格設定（之後換手繪風格時只改這一區） ===== */

// 底圖設定：目前用 CARTO Voyager 無文字版（備案）；之後可能換成手繪插畫疊圖（L.imageOverlay）
// url 為 null 時不載入圖磚，只顯示 #map 的淡綠底色
// className 對應 style.css 的調色濾鏡；版權標示文字在 content.js 的 MAP_ATTRIBUTION
// 白天 voyager_nolabels、夜晚 dark_nolabels（同一把 key）；切換主題時換圖磚
const tileUrl = (style) => `https://{s}.basemaps.cartocdn.com/rastertiles/${style}/{z}/{x}/{y}{r}.png`
  + (CARTO_API_KEY ? `?key=${CARTO_API_KEY}` : '');
const BASEMAP = {
  url: { day: tileUrl('voyager_nolabels'), night: tileUrl('dark_nolabels') },
  options: {
    subdomains: 'abcd',
    maxZoom: 19,
    maxNativeZoom: 18,
    keepBuffer: 4, // 畫面外多留幾圈圖磚（預設 2），快速拖動時較少空白；可調 4–6，越大越吃記憶體與流量
    className: 'basemap-tint',
  },
};

// 樹圖示的尺寸、定位點、不透明度、分類圓點顏色在 tree-icons.js；這裡只有足跡圓點
// 足跡圓點（愛心圖沒載到時才用）：粉色，取愛心的顏色
const FOOTPRINT_STYLE = { radius: 6, stroke: true, fillColor: '#de8eaa', fillOpacity: 0.9, color: '#b8668a', weight: 1.5, opacity: 1 };

// 推薦樹：DOM 圖示（L.marker），和「我」的小人相同做法；大小照 tree-icons.js 的 ICON_SIZES.recommend
// 距離文字放在同一個圖示裡、定位點（樹幹底部）正下方，位移量跟著推薦圖示大小（樣式在 style.css 的 .recommend-*）
const distanceOffset = (size) => Math.round(2 + size * 0.02);

// 區域外框樣式
const ZONE_STYLE = { color: '#6f9a63', weight: 1.5, opacity: 0.5, fillColor: '#b9d4a8', fillOpacity: 0.12, dashArray: '4 4' };

// 「我」的手繪小人：2 格抖動（動畫在 style.css）；定位點在兩腳之間（圖寬 52%、圖高 77%）
const ME_SIZE = 48;
const ME_ICON = {
  className: 'me-marker',
  html: '<img src="assets/character/me-01.webp" alt=""><img src="assets/character/me-02.webp" alt="">',
  iconSize: [ME_SIZE, ME_SIZE],
  iconAnchor: [Math.round(ME_SIZE * 0.52), Math.round(ME_SIZE * 0.77)],
};

// 夜晚螢火蟲：滿版分散在地圖畫面上，跟著地圖拖動與縮放；移出邊界的從另一側繞回（顏色、大小、光暈在 style.css 的 --firefly-*）
const FIREFLY = {
  minCount: 15,       // 數量依畫面面積換算，限制在 minCount～maxCount
  maxCount: 20,
  perArea: 17 / (390 * 844), // 密度：約手機畫面 390×844 有 17 顆
  periodS: 3.2,       // 閃爍週期（秒）
  periodJitter: 0.25, // 每顆週期 ±25%，各自錯開
  fadeMs: 800,        // 新的淡入、多出來的淡出
  driftX: 4,          // 相對所在位置：左右漂移 ±px
  driftY: 6,          // 往上漂移 0 ～ px
  edgePx: 12,         // 超出畫面邊界多少 px 才繞到另一側
  zoomAnimMs: 250,    // 和 Leaflet 縮放動畫時間相同（點兩下、按鈕縮放）
};
// 推薦樹微光（--glow-*）、安全提醒
const NIGHT_TIP_MS = 4000;  // 安全提醒顯示多久（不含淡入淡出）
const NIGHT_TINT_PANE_Z = 250; // 疊色圖層：在底圖（200）之上、樹（400）之下

/* ===== 數值設定 ===== */
const MAP_LIMITS = {
  boundsPad: 0.3,  // 可移動範圍：三區外框再往外加 30%
  minZoom: 16,
  maxZoom: 19,
  initZoom: 17,
};
const FOCUS_ZOOM = 18;           // 從日記跳到某棵樹時至少放大到這一級（不超過 maxZoom）
const TOO_FAR_M = 1000;          // GPS 離最近的樹超過此距離，提示改用地標或點地圖
const GPS_TIMEOUT_MS = 10000;
const TILE_ERROR_LIMIT = 4;      // 累積幾張圖磚失敗才顯示提示
const TILE_FIRST_LOAD_MS = 10000; // 這段時間內一張圖磚都沒載入，也顯示提示

/* ===== 狀態 ===== */
let map;
let trees = [];
const markerById = new Map();
let footprints = new Set();
let recommendedId = null;
let userLatLng = null;
let userMarker = null;
let tapMode = false;
let recommendMarker = null; // 推薦樹的 DOM 圖示（含距離文字；夜晚微光由 CSS 加在圖上）
let shownTree = null;
let recommendDistance = null; // 公尺（已取整）；null＝不顯示距離
let baseLayer = null;
let tintBox = null;      // 夜晚疊色方塊（跟著畫面，不跟著地圖移動）
let nightTipShown = false; // 每次開啟網頁只出現一次
let fireflies = [];        // 目前畫面上的螢火蟲 { ll: 經緯度, el: 元素 }
let fireflyZoomFrom = null; // 縮放開始時的畫面範圍（縮小後用來補邊緣）
let fireflyAnimating = false;
let northToSouth = [];     // 樹依緯度由北到南排序（疊放順序用）

const $ = (id) => document.getElementById(id);

// ?dev：可用 ?dev&arm=180 暫時改臂展（不儲存）；Console 印出推薦前 5 名
const params = new URLSearchParams(location.search);
const isDev = params.has('dev');
let armSpanOverride = isDev ? normalizeArmSpan(params.get('arm')) : null;

function currentArmSpan() {
  return armSpanOverride ?? getArmSpan();
}

// ?dev：Console 輸入 devSetArmSpan(180) 會儲存臂展並立刻重新推薦（模擬 F3）
if (isDev) {
  window.devSetArmSpan = (cm) => {
    armSpanOverride = null;
    const saved = setArmSpan(cm);
    console.log('臂展已設為', saved, 'cm');
    refreshRecommendation();
  };
}

export async function initMap() {
  if (map) return;
  fillTexts();

  // 樹點用 Canvas 繪製；tolerance 加大手機點擊範圍
  map = L.map('map', {
    preferCanvas: true,
    renderer: L.canvas({ padding: 0.5, tolerance: 8 }),
    zoomControl: false,
    attributionControl: false, // 版權標示改放在頁尾
    minZoom: MAP_LIMITS.minZoom,
    maxZoom: MAP_LIMITS.maxZoom,
    maxBoundsViscosity: 1.0, // 拖到邊界時不能再拉出去
  });

  const [treeData, zoneData] = await Promise.all([
    fetch('data/trees.json').then((r) => r.json()),
    fetch('data/zones.json').then((r) => r.json()),
  ]);
  trees = treeData;
  footprints = new Set(getFootprints());

  await loadTreeIcons();

  setupBounds(zoneData.zones);
  addBasemap();
  addZones(zoneData.zones);
  addTrees();
  addLandmarks(zoneData.landmarks);
  setupControls(zoneData.landmarks);

  map.on('click', onMapClick);
  map.on('zoomend', placeRecommend);
  setupNight();
  initClouds(map, $('clouds'), zoneData.zones); // 白天雲朵與影子（夜晚由 CSS 隱藏）
  startGps();
}

/* ===== 地圖範圍限制在三區附近 ===== */
function setupBounds(zones) {
  const allPoints = zones.flatMap((z) => z.polygon);
  const zoneBounds = L.latLngBounds(allPoints);
  map.setMaxBounds(zoneBounds.pad(MAP_LIMITS.boundsPad));
  map.setView(zoneBounds.getCenter(), MAP_LIMITS.initZoom);
}

/* ===== 底圖與圖磚失敗提示 ===== */
function addBasemap() {
  if (!BASEMAP.url) return;
  const layer = L.tileLayer(BASEMAP.url[isNight() ? 'night' : 'day'], BASEMAP.options).addTo(map);
  baseLayer = layer;

  let errorCount = 0;
  let loadedCount = 0;
  layer.on('tileerror', () => {
    errorCount += 1;
    if (errorCount >= TILE_ERROR_LIMIT) showTileError();
  });
  layer.on('tileload', () => { loadedCount += 1; });
  setTimeout(() => {
    if (loadedCount === 0) showTileError();
  }, TILE_FIRST_LOAD_MS);
}

function showTileError() {
  $('tile-error').hidden = false;
}

/* ===== 區域外框 ===== */
function addZones(zones) {
  zones.forEach((z) => {
    L.polygon(z.polygon, { ...ZONE_STYLE, interactive: false }).addTo(map);
  });
}

/* ===== 樹點 ===== */
// 一棵樹要畫成什麼：look 是樹圖，circle 是畫成圓點時的樣式（足跡、縮放 16）
function lookForTree(tree) {
  const category = tree.recommendable === false || tree.hazard === 'high' ? 'high'
    : tree.hazard === 'low' ? 'low' : 'normal';
  const footprint = footprints.has(tree.id);
  // 推薦中的樹不畫在 canvas（改用 DOM 圖示 recommendMarker）；其他樹用分類樹圖，老樹疊鬍子、抱過的疊愛心
  const icon = tree.id === recommendedId ? 'none' : category;
  const overlay = icon !== 'none';

  return {
    look: { icon, beard: Boolean(tree.protected) && overlay, heart: footprint && overlay },
    circle: footprint ? FOOTPRINT_STYLE : dotStyle(category),
  };
}

function addTrees() {
  // 疊放順序依緯度：由北往南畫，越南邊的樹越在上層；推薦樹與「我」是 DOM 圖層，本來就在樹上面
  northToSouth = [...trees].sort((a, b) => b.lat - a.lat);
  northToSouth.forEach((tree) => {
    const { look, circle } = lookForTree(tree);
    const marker = new TreeMarker([tree.lat, tree.lng], {
      ...circle,
      look,
      bubblingMouseEvents: false, // 點樹時不觸發「點地圖選位置」
    }).addTo(map);
    marker.on('click', () => onTreeSelected(tree));
    markerById.set(tree.id, marker);
  });
}

// 推薦樹換了：整批依緯度重排（推薦樹是 DOM 圖示，不用另外放到最上面）
function sortTreeLayers() {
  northToSouth.forEach((t) => markerById.get(t.id)?.bringToFront());
}

function refreshTreeStyle(id) {
  const marker = markerById.get(id);
  const tree = trees.find((t) => t.id === id);
  if (!marker || !tree) return;
  const { look, circle } = lookForTree(tree);
  marker.setLook(look, circle);
}

// 抱過的樹留下足跡（F9 的 S8 呼叫）
export function markFootprint(id) {
  footprints.add(id);
  refreshTreeStyle(id);
}

// 醒目顯示推薦的樹，正下方顯示距離（畫面上只醒目顯示這一棵；樹名留到 F6）
// distanceM 為 null 時不顯示距離；options.zoom 為 true 時放大到 FOCUS_ZOOM（日記跳轉用），否則只平移
export function highlightRecommended(tree, distanceM, options = {}) {
  const prevId = recommendedId;
  recommendedId = tree ? tree.id : null;
  if (prevId) refreshTreeStyle(prevId);
  shownTree = tree || null;
  recommendDistance = tree && distanceM != null ? roundDistance(distanceM) : null;
  if (tree) refreshTreeStyle(tree.id);
  sortTreeLayers();
  placeRecommend();
  if (!tree) return;
  if (options.zoom) {
    map.setView([tree.lat, tree.lng], Math.min(MAP_LIMITS.maxZoom, Math.max(map.getZoom(), FOCUS_ZOOM)));
  } else {
    map.panTo([tree.lat, tree.lng]);
  }
}

// 用 treeId 找得到這棵樹嗎（日記跳轉前先確認）
export function hasTree(id) {
  return trees.some((t) => t.id === id);
}

// 依 treeId 取得 trees.json 的一筆（分享圖卡要畫樹形圖）；找不到回傳 undefined
export function getTree(id) {
  return trees.find((t) => t.id === id);
}

// 地圖移到這棵樹並放大，顯示推薦圖標；有目前位置才顯示距離（F10 日記點一筆時呼叫）
export function focusTree(id) {
  const tree = trees.find((t) => t.id === id);
  if (!tree) return false;
  const dist = userLatLng ? distanceM(userLatLng, tree) : null;
  highlightRecommended(tree, dist, { zoom: true });
  return true;
}

// 推薦樹的 DOM 圖示：樹圖＋點擊範圍（只有樹本身，HIT_BOX）＋距離文字；縮放結束時依 ICON_SIZES 換尺寸
function placeRecommend() {
  if (!shownTree) {
    recommendMarker?.remove();
    recommendMarker = null;
    return;
  }
  const size = iconSize(map.getZoom(), 'recommend');
  const ax = Math.round(size * RECOMMEND_ICON.anchor[0]);
  const ay = Math.round(size * RECOMMEND_ICON.anchor[1]);
  const pct = (v) => `${(v * 100).toFixed(1)}%`;
  const hit = `left:${pct(HIT_BOX.left)};width:${pct(HIT_BOX.right - HIT_BOX.left)};top:${pct(HIT_BOX.top)};height:${pct(HIT_BOX.bottom - HIT_BOX.top)}`;
  const distance = recommendDistance == null ? ''
    : `<span class="recommend-distance" style="left:${ax}px;top:${ay + distanceOffset(size)}px">${MAP_TEXT.distance(recommendDistance)}</span>`;
  const icon = L.divIcon({
    className: 'recommend-marker',
    html: `<img src="${RECOMMEND_ICON.src}" alt=""><span class="recommend-hit" style="${hit}"></span>${distance}`,
    iconSize: [size, size],
    iconAnchor: [ax, ay],
  });
  const latlng = [shownTree.lat, shownTree.lng];
  if (!recommendMarker) {
    recommendMarker = L.marker(latlng, { icon, keyboard: false, bubblingMouseEvents: false }).addTo(map);
    recommendMarker.on('click', () => { if (shownTree) onTreeSelected(shownTree); });
  } else {
    recommendMarker.setLatLng(latlng);
    recommendMarker.setIcon(icon);
  }
}

// 距離四捨五入到 10 m，最少顯示 10 m
function roundDistance(m) {
  return Math.max(10, Math.round(m / 10) * 10);
}

/* ===== 夜晚：底圖疊色、推薦樹微光、螢火蟲、安全提醒 ===== */
function setupNight() {
  // 疊色圖層：圖層本身做 color 混合，才會和底圖混色；不蓋到樹與「我」
  const pane = map.createPane('nightTint');
  pane.style.zIndex = NIGHT_TINT_PANE_Z;
  pane.classList.add('night-tint-pane');
  tintBox = L.DomUtil.create('div', '', pane);
  map.on('move zoomend viewreset resize', placeTint);
  placeTint();

  // 螢火蟲：拖動與雙指縮放時每一格更新位置；點兩下／按鈕縮放用動畫滑到目標位置
  map.on('move zoom resize', placeFireflies);
  map.on('zoomstart', () => { fireflyZoomFrom = map.getBounds(); });
  map.on('zoomanim', animateFireflies);
  map.on('zoomend', onFireflyZoomEnd);
  resetFireflies();
  $('night-tip-text').textContent = NIGHT_TEXT.tip;
  $('night-tip-en').textContent = NIGHT_TEXT.tipEn;
  showNightTip();

  window.addEventListener('themechange', onThemeChange);
  // ?layout 調整夜晚樹顏色時：重畫樹
  window.addEventListener('nightsettingschange', refreshAllTrees);
}

// 疊色方塊蓋住整個畫面（往外多留半個畫面，拖曳時不露邊）
function placeTint() {
  if (!tintBox) return;
  const size = map.getSize();
  const topLeft = map.containerPointToLayerPoint([-size.x / 2, -size.y / 2]);
  L.DomUtil.setPosition(tintBox, topLeft);
  tintBox.style.width = `${size.x * 2}px`;
  tintBox.style.height = `${size.y * 2}px`;
}

const rand = (a, b) => a + Math.random() * (b - a);

// 目前畫面該有幾顆（依面積）
function fireflyTarget() {
  const size = map.getSize();
  return Math.max(FIREFLY.minCount, Math.min(FIREFLY.maxCount, Math.round(size.x * size.y * FIREFLY.perArea)));
}

// 一顆螢火蟲：外層由程式擺位置（translate3d），中層淡入淡出，內層閃爍與漂移
function addFirefly(point) {
  const period = FIREFLY.periodS * rand(1 - FIREFLY.periodJitter, 1 + FIREFLY.periodJitter);
  const el = document.createElement('div');
  el.className = 'firefly';
  el.innerHTML = `<span class="firefly-fade" style="transition-duration:${FIREFLY.fadeMs}ms"><span class="firefly-dot" style="${[
    `--dx:${rand(-FIREFLY.driftX, FIREFLY.driftX).toFixed(1)}px`,
    `--dy:${(-rand(0, FIREFLY.driftY)).toFixed(1)}px`,
    `animation-duration:${period.toFixed(2)}s`,
    `animation-delay:${(-rand(0, period * 2)).toFixed(2)}s`,
  ].join(';')}"></span></span>`;
  el.style.transform = `translate3d(${point.x}px, ${point.y}px, 0)`;
  $('fireflies').append(el);
  // 下一格再加 show，淡入才有效果
  requestAnimationFrame(() => requestAnimationFrame(() => el.firstChild.classList.add('show')));
  fireflies.push({ ll: map.containerPointToLatLng(point), el });
}

function fadeOutFirefly(f) {
  f.el.firstChild.classList.remove('show');
  setTimeout(() => f.el.remove(), FIREFLY.fadeMs);
}

// 清掉全部，夜晚時重新撒滿整個畫面
function resetFireflies() {
  fireflies.forEach((f) => f.el.remove());
  fireflies = [];
  if (!map || !isNight()) return;
  const size = map.getSize();
  const n = fireflyTarget();
  for (let i = 0; i < n; i++) addFirefly(L.point(rand(0, size.x), rand(0, size.y)));
}

// 依經緯度擺到畫面上；超出邊界的從另一側繞回（改它的經緯度）
function placeFireflies() {
  if (fireflyAnimating || fireflies.length === 0) return;
  const size = map.getSize();
  const m = FIREFLY.edgePx;
  const w = size.x + m * 2;
  const h = size.y + m * 2;
  fireflies.forEach((f) => {
    const p = map.latLngToContainerPoint(f.ll);
    const x = ((((p.x + m) % w) + w) % w) - m;
    const y = ((((p.y + m) % h) + h) % h) - m;
    if (x !== p.x || y !== p.y) f.ll = map.containerPointToLatLng([x, y]);
    f.el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  });
}

// 點兩下／按鈕縮放：算出縮放後的位置，用同樣時間滑過去（以縮放中心散開或聚攏）
function animateFireflies(e) {
  if (fireflies.length === 0) return;
  fireflyAnimating = true;
  const half = map.getSize().divideBy(2);
  const center = map.project(e.center, e.zoom);
  $('fireflies').style.setProperty('--firefly-zoom-ms', `${FIREFLY.zoomAnimMs}ms`);
  $('fireflies').classList.add('zooming');
  fireflies.forEach((f) => {
    const p = map.project(f.ll, e.zoom).subtract(center).add(half);
    f.el.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
  });
}

// 縮放結束：放大時散出去的繞回來；縮小時原本的聚在中間，邊緣補新的、中間多的淡出，維持平均分布
function onFireflyZoomEnd() {
  fireflyAnimating = false;
  $('fireflies').classList.remove('zooming');
  if (!isNight()) return;
  placeFireflies();
  const from = fireflyZoomFrom;
  fireflyZoomFrom = null;
  const size = map.getSize();
  const target = fireflyTarget();
  if (!from) return;
  // 縮放前的畫面在現在畫面中的位置
  const a = map.latLngToContainerPoint(from.getNorthWest());
  const b = map.latLngToContainerPoint(from.getSouthEast());
  const ratio = Math.min(1, Math.max(0, ((b.x - a.x) * (b.y - a.y)) / (size.x * size.y)));
  if (ratio >= 0.98) return; // 放大或幾乎沒變：繞回就夠了
  const inside = (p) => p.x >= a.x && p.x <= b.x && p.y >= a.y && p.y <= b.y;
  // 中間只留「面積比例 × 目標數」顆
  const keepInside = Math.round(target * ratio);
  const old = fireflies.slice().sort(() => Math.random() - 0.5);
  fireflies = [];
  let kept = 0;
  old.forEach((f) => {
    if (inside(map.latLngToContainerPoint(f.ll)) && kept < keepInside) {
      fireflies.push(f);
      kept += 1;
    } else {
      fadeOutFirefly(f);
    }
  });
  // 邊緣（縮放前畫面以外）補到目標數
  let tries = 0;
  while (fireflies.length < target && tries < 500) {
    tries += 1;
    const p = L.point(rand(0, size.x), rand(0, size.y));
    if (!inside(p)) addFirefly(p);
  }
}

// 夜晚第一次看到地圖時淡入，約 4 秒後淡出；每次開啟網頁只出現一次
function showNightTip() {
  if (nightTipShown || !isNight() || $('s4').hidden) return;
  nightTipShown = true;
  const el = $('night-tip');
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => el.classList.remove('show'), NIGHT_TIP_MS);
}

function refreshAllTrees() {
  clearIconCache();
  trees.forEach((tree) => {
    const marker = markerById.get(tree.id);
    if (!marker) return;
    const { look, circle } = lookForTree(tree);
    marker.setLook(look, circle);
  });
}

function onThemeChange() {
  baseLayer?.setUrl(BASEMAP.url[isNight() ? 'night' : 'day']);
  refreshAllTrees();
  resetFireflies();
  showNightTip();
}

/* ===== 地標（另開一層，先用文字標籤，之後換成手繪圖） ===== */
function addLandmarks(landmarks) {
  const layer = L.layerGroup().addTo(map);
  landmarks.forEach((lm) => {
    L.marker([lm.lat, lm.lng], {
      icon: L.divIcon({ className: 'landmark-label', html: `<span>${lm.name}</span>`, iconSize: [0, 0] }),
      interactive: false,
      keyboard: false,
    }).addTo(layer);
  });
}

/* ===== 文案與按鈕 ===== */
function fillTexts() {
  $('btn-gps').textContent = MAP_TEXT.btnGps;
  $('btn-tap').textContent = MAP_TEXT.btnTap;
  $('btn-landmark').textContent = MAP_TEXT.btnLandmark;
  $('landmark-close-btn').textContent = MAP_TEXT.landmarkClose;
  $('btn-solitude').setAttribute('aria-label', MAP_TEXT.solitude);
  $('btn-next').setAttribute('aria-label', MAP_TEXT.btnNext); // 只有圖示
  $('tile-error-text').textContent = MAP_TEXT.tileError;
  $('tile-reload-btn').textContent = MAP_TEXT.tileReload;
  $('data-source').textContent = DATA_SOURCE;
  $('tree-data-source').textContent = DATA_SOURCE;
  $('map-attribution').innerHTML = MAP_ATTRIBUTION;
}

function setupControls(landmarks) {
  $('btn-gps').addEventListener('click', startGps);
  $('btn-tap').addEventListener('click', () => enterTapMode(MAP_TEXT.tapPrompt));
  $('btn-landmark').addEventListener('click', () => {
    setTapMode(false);
    $('landmark-panel').hidden = false;
  });
  $('landmark-close-btn').addEventListener('click', () => { $('landmark-panel').hidden = true; });
  $('tile-reload-btn').addEventListener('click', () => location.reload());

  const list = $('landmark-list');
  landmarks.forEach((lm) => {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = lm.name;
    btn.addEventListener('click', () => {
      $('landmark-panel').hidden = true;
      setUserLocation(L.latLng(lm.lat, lm.lng));
    });
    li.appendChild(btn);
    list.appendChild(li);
  });

  $('btn-solitude').addEventListener('click', onSolitudeClick);
  $('btn-next').addEventListener('click', onNextClick);
}

/* ===== 定位 ===== */
function showHint(text) {
  const el = $('map-hint');
  el.textContent = text;
  el.hidden = !text;
}

function setTapMode(on) {
  tapMode = on;
  $('btn-tap').classList.toggle('active', on);
}

function enterTapMode(hint) {
  $('landmark-panel').hidden = true;
  setTapMode(true);
  showHint(hint);
}

function startGps() {
  setTapMode(false);
  if (!('geolocation' in navigator)) {
    enterTapMode(MAP_TEXT.gpsUnsupported);
    return;
  }
  showHint(MAP_TEXT.locating);
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const latlng = L.latLng(pos.coords.latitude, pos.coords.longitude);
      if (distanceToNearestTree(latlng) > TOO_FAR_M) {
        enterTapMode(MAP_TEXT.tooFar);
        return;
      }
      setUserLocation(latlng);
    },
    (err) => {
      // 拒絕定位（code 1）、逾時或無法取得位置：都改成點地圖選位置
      console.warn('GPS 失敗：', err.code, err.message);
      enterTapMode(MAP_TEXT.gpsFailed);
    },
    { enableHighAccuracy: true, timeout: GPS_TIMEOUT_MS, maximumAge: 30000 },
  );
}

function distanceToNearestTree(latlng) {
  let min = Infinity;
  for (const t of trees) {
    const d = latlng.distanceTo([t.lat, t.lng]);
    if (d < min) min = d;
  }
  return min;
}

function onMapClick(e) {
  if (!tapMode) return;
  setTapMode(false);
  setUserLocation(e.latlng);
}

function setUserLocation(latlng) {
  userLatLng = latlng;
  showHint('');
  if (userMarker) {
    userMarker.setLatLng(latlng);
  } else {
    userMarker = L.marker(latlng, { icon: L.divIcon(ME_ICON), interactive: false, keyboard: false }).addTo(map);
  }
  map.panTo(latlng);
  onLocationReady(latlng);
}

/* ===== F5 推薦 ===== */

// 位置設定好之後：自動推薦一棵
function onLocationReady(latlng) {
  const options = { solitude: isSolitude(), armSpan: currentArmSpan() };
  const result = recommendTree(trees, latlng, options);
  if (isDev) logRanking(options);
  if (result) highlightRecommended(result.tree, result.distanceM);
}

// 切換獨處模式、修改臂展：重新排序後推薦（F3 修改臂展後也呼叫這個）
export function refreshRecommendation() {
  if (userLatLng) onLocationReady(userLatLng);
}

// 獨處模式按鈕：開關狀態記在 aria-pressed（開＝填色亮起、關＝淡色，樣式在 style.css 的 .solitude-btn）
function isSolitude() {
  return $('btn-solitude').getAttribute('aria-pressed') === 'true';
}

function onSolitudeClick() {
  $('btn-solitude').setAttribute('aria-pressed', String(!isSolitude()));
  refreshRecommendation();
}

// 換一棵：依序給下一名；還沒設定位置時提示
function onNextClick() {
  if (!userLatLng) {
    showHint(MAP_TEXT.needLocation);
    return;
  }
  const result = nextTree();
  if (isDev && result) console.log('換一棵：', result.tree.id, result.tree.name_zh, Math.round(result.distanceM), 'm');
  if (result) highlightRecommended(result.tree, result.distanceM);
}

// ?dev：Console 印出前 5 名與分數（分數不放到畫面上）
function logRanking(options) {
  // 臂展來源：網址 arm 參數 > localStorage（hug_armspan）> 預設 160
  const source = armSpanOverride != null ? '網址 arm 參數'
    : localStorage.getItem('hug_armspan') != null ? 'localStorage' : '預設值';
  console.log(`推薦條件：臂展 ${options.armSpan} cm（來源：${source}）、獨處模式 ${options.solitude ? '開' : '關'}`);
  console.table(getRanking().slice(0, 5).map((it) => ({
    id: it.tree.id,
    樹種: it.tree.name_zh,
    樹圍cm: it.tree.girth_cm,
    距離m: Math.round(it.distanceM),
    隱蔽度: it.tree.privacy,
    尺寸分: it.size.toFixed(2),
    距離分: it.distance.toFixed(2),
    提醒扣分: it.penalty ? -it.penalty : '',
    總分: it.score.toFixed(3),
  })));
}

// 點樹：進入 S5 互動畫面（F6）；距離和地圖上一樣取到 10 m
function onTreeSelected(tree) {
  const meters = userLatLng ? roundDistance(distanceM(userLatLng, tree)) : null;
  openTreeScreen(tree, { distanceM: meters, armSpan: currentArmSpan() });
}
