// F5 推薦演算法：候選與計分見 SPEC 第 3 節
// 這個檔案不碰畫面與 Leaflet，只做計算（Node 也能直接執行測試）

/* ===== 數值與權重（調整推薦結果只改這一區） ===== */

// 尺寸適配：r = 樹圍 ÷ 臂展，落在理想範圍內為 1 分
const SIZE_IDEAL_MIN = 0.60;
const SIZE_IDEAL_MAX = 0.95;
// 偏離理想範圍時，r 再差多少會降到 0 分（偏粗扣得比偏細慢）
const SIZE_FALLOFF_LOW = 0.4;  // 偏細：r 從 0.60 降到 0.20 時為 0 分
const SIZE_FALLOFF_HIGH = 0.6; // 偏粗：r 從 0.95 升到 1.55 時為 0 分

// 距離：0 m 為 1 分，直線距離達到此值為 0 分（不硬性排除更遠的樹）
const DISTANCE_ZERO_M = 400;

// 隱蔽度等級 1–3 對應的分數
const PRIVACY_SCORE = { 1: 0, 2: 0.5, 3: 1 };

// 「只提醒」樹種（SPEC 第 4 節，trees.json 的 remind）從總分扣掉的分數
const REMIND_PENALTY = 0.1;

// 權重：一般與獨處模式
const WEIGHTS = {
  normal:   { size: 0.5,  distance: 0.5,  privacy: 0 },
  solitude: { size: 0.35, distance: 0.35, privacy: 0.3 },
};

/* ===== 狀態：同一次開啟網頁期間的推薦紀錄 ===== */
let ranking = [];          // 目前條件下的排序結果
const shownIds = new Set(); // 已推薦過的樹 id

/* ===== 計分 ===== */

// 候選：排除高級與低級避雷、受保護老樹、缺少樹圍、列入不推薦名單（data/not-recommended.json）的樹
function isCandidate(tree) {
  return tree.hazard === 'none' && !tree.protected && tree.girth_cm > 0 && tree.recommendable !== false;
}

function sizeScore(girthCm, armSpanCm) {
  const r = girthCm / armSpanCm;
  if (r < SIZE_IDEAL_MIN) return Math.max(0, 1 - (SIZE_IDEAL_MIN - r) / SIZE_FALLOFF_LOW);
  if (r > SIZE_IDEAL_MAX) return Math.max(0, 1 - (r - SIZE_IDEAL_MAX) / SIZE_FALLOFF_HIGH);
  return 1;
}

function distanceScore(distanceM) {
  return Math.max(0, 1 - distanceM / DISTANCE_ZERO_M);
}

// 兩點直線距離（公尺，haversine）
export function distanceM(a, b) {
  const R = 6371000;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * 依目前條件把候選樹排序（分數高到低）；分數只供 Console 檢查，不放到畫面上
 * @param {Array} trees 全部樹
 * @param {{lat:number,lng:number}} userLatLng 使用者位置
 * @param {{solitude:boolean, armSpan:number}} options
 * @returns {Array<{tree:Object, distanceM:number, size:number, distance:number, privacy:number, penalty:number, score:number}>}
 */
export function rankTrees(trees, userLatLng, options) {
  const w = options.solitude ? WEIGHTS.solitude : WEIGHTS.normal;
  return trees
    .filter(isCandidate)
    .map((tree) => {
      const d = distanceM(userLatLng, tree);
      const size = sizeScore(tree.girth_cm, options.armSpan);
      const distance = distanceScore(d);
      const privacy = PRIVACY_SCORE[tree.privacy] ?? 0;
      const penalty = tree.remind ? REMIND_PENALTY : 0;
      const score = w.size * size + w.distance * distance + w.privacy * privacy - penalty;
      return { tree, distanceM: d, size, distance, privacy, penalty, score };
    })
    .sort((a, b) => b.score - a.score || a.distanceM - b.distanceM);
}

// 從排序中取第一個還沒推薦過的；全部推薦過一輪後清空紀錄，從第一名重新開始
function pickNext() {
  if (ranking.length === 0) return null;
  let item = ranking.find((it) => !shownIds.has(it.tree.id));
  if (!item) {
    shownIds.clear();
    item = ranking[0];
  }
  shownIds.add(item.tree.id);
  return { tree: item.tree, distanceM: item.distanceM };
}

/**
 * 推薦一棵樹（換位置、切換獨處模式、改臂展時呼叫，會重新排序）
 * @returns {{tree:Object, distanceM:number}|null}
 */
export function recommendTree(trees, userLatLng, options) {
  ranking = rankTrees(trees, userLatLng, options);
  return pickNext();
}

/**
 * 換一棵：依排序給下一名，同一次使用中不重複
 * @returns {{tree:Object, distanceM:number}|null} 還沒推薦過（沒有位置）時回傳 null
 */
export function nextTree() {
  return pickNext();
}

// 目前排序（只供 ?dev 在 Console 檢查）
export function getRanking() {
  return ranking;
}
