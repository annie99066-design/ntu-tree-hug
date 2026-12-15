// 分區統計：讀 data/zones.json ＋ data/raw/campus_trees.json，依 SPEC 第 5 節合格標準逐區回報
// 用法：node scripts/zone-stats.js（只讀本機檔案，不送請求；樹圍為 tree_layer 舊資料）
//       node scripts/zone-stats.js --source=trees（樹圍、受保護老樹改用 data/trees.json 的 2024 年數據）
// 判定方式與 scripts/zone-preview.html 相同，兩邊數字應一致
import { readFile } from 'node:fs/promises';
import { HAZARD_SPECIES, REMIND_ONLY } from './hazards.js';

// ===== 門檻（SPEC 第 5 節） =====
const ARBOR_MIN = 150, ARBOR_MAX = 500;   // 每區喬木數
const DIVERSITY_MIN = 4;                  // 5 項中至少符合幾項
const GIRTH_LOW = 80, GIRTH_HIGH = 190;   // 樹圍級距 <80、80–190、>190 cm
const PRIVACY_NEAR = 30, PRIVACY_FAR = 60;  // 隱蔽度：<30 m＝1、30–60 m＝2、≥60 m＝3
const PRIVACY_MIN_TREES = 5;              // 隱蔽度 1 與 3 的可推薦樹各至少幾棵
const UNMATCHED_NAMES = ['citrus sp.', '胭脂樹', '台灣欒樹'];  // 對不上 species.json 而排除的名稱

const DATA = new URL('../data/', import.meta.url);
const clean = s => (s ?? '').toString().trim();
const readJson = async f => JSON.parse((await readFile(new URL(f, DATA), 'utf8')).replace(/^﻿/, ''));

const zonesFile = await readJson('zones.json');
const trees = (await readJson('raw/campus_trees.json')).filter(t => t.isTree);
const USE_TREES_JSON = process.argv.includes('--source=trees');
if (USE_TREES_JSON) {
  // 以 trees.json 覆蓋樹圍與受保護老樹（避雷分級兩邊相同）
  const latest = new Map((await readJson('trees.json')).map(t => [t.id, t]));
  for (const t of trees) {
    const n = latest.get(t.co);
    if (n) { t.girth = n.girth_cm; t.protected = n.protected; }
  }
}
const species = (await readJson('raw/species.json')).rows;
const rawIndex = await readJson('raw/campus_tree_with_index.json');

// ===== 幾何（與 zone-preview.html 相同） =====
// 射線法判斷點是否在多邊形內；座標皆為 [lat, lng]
function inside([lat, lng], poly) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ai, oi] = poly[i], [aj, oj] = poly[j];
    if ((oi > lng) !== (oj > lng) && lat < ((aj - ai) * (lng - oi)) / (oj - oi) + ai) hit = !hit;
  }
  return hit;
}
function cross(a, b, c, d) {
  const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
}
function overlaps(p, q) {
  if (p.some(v => inside(v, q)) || q.some(v => inside(v, p))) return true;
  for (let i = 0; i < p.length; i++) {
    for (let j = 0; j < q.length; j++) {
      if (cross(p[i], p[(i + 1) % p.length], q[j], q[(j + 1) % q.length])) return true;
    }
  }
  return false;
}

// 經緯度換算公尺（平面近似）與點到線段距離
const M_PER_LAT = 110574;
const M_PER_LNG = 111320 * Math.cos(25.017 * Math.PI / 180);
const toXY = ([lat, lng]) => [lng * M_PER_LNG, lat * M_PER_LAT];
function segmentDist(p, a, b) {
  const [px, py] = toXY(p), [ax, ay] = toXY(a), [bx, by] = toXY(b);
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const k = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
  return Math.hypot(px - (ax + k * dx), py - (ay + k * dy));
}

// 熱點轉線段（點視為長度 0 的線段）
const segs = [];
for (const h of zonesFile.hotspots) {
  if (h.type === 'point') segs.push([[h.lat, h.lng], [h.lat, h.lng]]);
  else for (let i = 0; i < h.line.length - 1; i++) segs.push([h.line[i], h.line[i + 1]]);
}
for (const t of trees) {
  t.hotspotDist = Math.min(...segs.map(([a, b]) => segmentDist([t.lat, t.lng], a, b)));
  t.privacy = t.hotspotDist < PRIVACY_NEAR ? 1 : t.hotspotDist < PRIVACY_FAR ? 2 : 3;
}

// 中文名 → 學名（同名可能多筆，全部列出）
const sciByName = new Map();
for (const s of species) {
  const n = clean(s.chineseTreeName);
  if (!sciByName.has(n)) sciByName.set(n, new Set());
  if (clean(s.scientificTreeName)) sciByName.get(n).add(clean(s.scientificTreeName));
}
const sciOf = n => [...(sciByName.get(n) ?? [])].join('／') || '（無學名）';

// ===== 分區 =====
const zones = zonesFile.zones;
const mark = ok => (ok ? '✅' : '❌');
const membership = new Map();  // co → 所屬區域名
for (const z of zones) {
  z.trees = trees.filter(t => inside([t.lat, t.lng], z.polygon));
  for (const t of z.trees) membership.set(t.co, [...(membership.get(t.co) ?? []), z.name]);
}

function zoneStats(z) {
  const all = z.trees;
  const rec = all.filter(t => t.hazard === 'none' && !t.protected && t.girth);
  const bins = [all.filter(t => t.girth && t.girth < GIRTH_LOW).length,
    all.filter(t => t.girth >= GIRTH_LOW && t.girth <= GIRTH_HIGH).length,
    all.filter(t => t.girth > GIRTH_HIGH).length];
  const recMid = rec.filter(t => t.girth >= GIRTH_LOW && t.girth <= GIRTH_HIGH).length;
  const privacyCount = [1, 2, 3].map(n => rec.filter(t => t.privacy === n).length);
  const high = all.filter(t => t.hazard === 'high').length;
  const low = all.filter(t => t.hazard === 'low').length;
  const prot = all.filter(t => t.protected).length;
  const checks = [
    [high >= 1, `高級避雷樹 ${high} 棵`],
    [low >= 1, `低級避雷樹 ${low} 棵（尖刺 ${all.filter(t => t.hazardType === '尖刺').length}、蟲蟻 ${all.filter(t => t.hazardType === '蟲蟻').length}）`],
    [prot >= 1, `受保護老樹 ${prot} 棵`],
    [bins.every(n => n > 0) && recMid > rec.length / 2,
      `樹圍 <80／80–190／>190：${bins.join('／')}；可推薦 ${rec.length}，其中 80–190 cm ${recMid}（${rec.length ? Math.round(recMid / rec.length * 100) : 0}%）`],
    [privacyCount[0] >= PRIVACY_MIN_TREES && privacyCount[2] >= PRIVACY_MIN_TREES && z.busyQuietConfirmed === true,
      `可推薦樹隱蔽度 1／2／3：${privacyCount.join('／')}；使用者確認：${z.busyQuietConfirmed ? '是' : '否'}`],
  ];
  return { all, rec, checks, noGirth: all.filter(t => !t.girth).length };
}

console.log(`===== 分區統計（樹圍為${USE_TREES_JSON ? ' data/trees.json 2024 年數據' : ' tree_layer 舊資料'}）=====\n`);
const results = [];
for (const z of zones) {
  const s = zoneStats(z);
  const countOk = s.all.length >= ARBOR_MIN && s.all.length <= ARBOR_MAX;
  const passed = s.checks.filter(c => c[0]).length;
  const ok = countOk && passed >= DIVERSITY_MIN;
  results.push(ok);
  console.log(`【${z.name}】${ok ? '合格' : '不合格'}`);
  console.log(`  ${mark(countOk)} 喬木 ${s.all.length} 棵（標準 ${ARBOR_MIN}–${ARBOR_MAX}）；缺樹圍 ${s.noGirth} 棵`);
  s.checks.forEach(([c, text], i) => console.log(`  ${mark(c)} ${i + 1}. ${text}`));
  console.log(`  ${mark(passed >= DIVERSITY_MIN)} 多樣性符合 ${passed}／5 項（標準至少 ${DIVERSITY_MIN} 項）\n`);
}

// ===== 三區整體 =====
console.log('===== 三區整體 =====');
const overlapPairs = [];
for (let i = 0; i < zones.length; i++) {
  for (let j = i + 1; j < zones.length; j++) {
    if (overlaps(zones[i].polygon, zones[j].polygon)) overlapPairs.push(`${zones[i].name} × ${zones[j].name}`);
  }
}
console.log(`  ${mark(!overlapPairs.length)} 範圍不重疊${overlapPairs.length ? '：重疊 ' + overlapPairs.join('、') : ''}`);
const multi = [...membership].filter(([, names]) => names.length > 1);
console.log(`  ${mark(!multi.length)} 每棵樹只屬一區${multi.length ? '：重複 ' + multi.map(([co, n]) => `${co}（${n.join('、')}）`).join('、') : ''}`);
const inZones = zones.flatMap(z => z.trees);
const spiny = inZones.filter(t => t.hazardType === '尖刺').length;
const insect = inZones.filter(t => t.hazardType === '蟲蟻').length;
console.log(`  ${mark(spiny >= 1)} 三區合計尖刺類 ${spiny} 棵（必要）`);
console.log(`  ${mark(insect >= 1)} 三區合計蟲蟻類 ${insect} 棵`);
console.log(`  三區喬木合計 ${inZones.length} 棵\n`);

// ===== 樹種清單 =====
const header = `中文名｜學名｜${zones.map(z => z.name).join('｜')}｜合計`;
function speciesRows(filter) {
  const names = [...new Set(inZones.filter(filter).map(t => t.name))];
  return names.map(n => {
    const counts = zones.map(z => z.trees.filter(t => t.name === n).length);
    return { n, counts, total: counts.reduce((a, b) => a + b, 0) };
  }).sort((a, b) => b.total - a.total || a.n.localeCompare(b.n, 'zh-Hant'));
}
const printRows = rows => rows.forEach(r => console.log(`  ${r.n}｜${sciOf(r.n)}｜${r.counts.join('｜')}｜${r.total}`));

console.log('===== 三區實際出現的避雷與提醒樹種 =====');
const groups = [['高級｜乳汁', t => t.hazard === 'high' && t.hazardType === '乳汁'],
  ['高級｜落果', t => t.hazard === 'high' && t.hazardType === '落果'],
  ['低級｜尖刺', t => t.hazard === 'low' && t.hazardType === '尖刺'],
  ['低級｜蟲蟻', t => t.hazard === 'low' && t.hazardType === '蟲蟻'],
  ['只提醒', t => REMIND_ONLY.includes(t.name)]];
for (const [label, f] of groups) {
  const rows = speciesRows(f);
  console.log(`【${label}】${rows.length ? '' : '（三區沒有）'}`);
  if (rows.length) { console.log('  ' + header); printRows(rows); }
}
const listed = new Set([...Object.keys(HAZARD_SPECIES), ...REMIND_ONLY]);
const absent = [...listed].filter(n => !inZones.some(t => t.name === n));
console.log(`\n候選名單中三區沒有出現的（不用核對）：${absent.join('、')}\n`);

console.log('===== 三區所有喬木樹種（檢查候選名單是否遺漏）=====');
const allRows = speciesRows(() => true);
console.log(`共 ${allRows.length} 種；標記：★ 已在避雷／提醒名單`);
console.log('  ' + header);
allRows.forEach(r => console.log(`  ${listed.has(r.n) ? '★' : ' '}${r.n}｜${sciOf(r.n)}｜${r.counts.join('｜')}｜${r.total}`));

// ===== 疑點 =====
console.log('\n===== 疑點檢查 =====');
const camellia = inZones.filter(t => t.name === '山茶');
console.log(`  「山茶」（species id 490 學名為野漆樹）：${camellia.length ? camellia.map(t => `${t.co}（${membership.get(t.co)}）`).join('、') : '三區沒有'}`);
const unmatched = rawIndex.features.filter(f => UNMATCHED_NAMES.includes(clean(f.properties.tree_db_id)));
for (const f of unmatched) {
  const [lng, lat] = f.geometry.coordinates;
  const zone = zones.find(z => inside([lat, lng], z.polygon));
  console.log(`  排除的「${clean(f.properties.tree_db_id)}」${clean(f.properties.co)}：${zone ? '在 ' + zone.name : '不在三區'}`);
}

console.log(`\n結論：${results.every(Boolean) && !overlapPairs.length && !multi.length && spiny >= 1 ? '三區皆合格' : '有不合格項目，見上方 ❌'}`);
