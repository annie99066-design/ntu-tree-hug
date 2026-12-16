// 資料檢查：data/trees.json（SPEC 第 11 節）
// 用法：node scripts/check-trees.js（只讀本機檔案，不修改、不刪除任何資料）
// 修改 trees.json 後都要執行一次
import { readFile, access } from 'node:fs/promises';

// ===== 合理範圍（只用來列出可疑值，不自動刪除） =====
const DBH_MIN = 5, DBH_MAX = 150;      // 胸徑 cm
const HEIGHT_MIN = 2, HEIGHT_MAX = 35; // 樹高 m
const GIRTH_MIN = 10, GIRTH_MAX = 500; // 樹圍 cm

const REQUIRED = ['id', 'zone', 'name_zh', 'name_en', 'name_sci', 'lat', 'lng', 'height_m', 'dbh_cm',
  'girth_cm', 'hazard', 'hazard_type', 'note', 'protected', 'privacy', 'survey_year', 'girth_source', 'measure_note',
  'remind', 'recommendable', 'not_recommended_reason'];
const HAZARD_TYPES = { none: [''], low: ['尖刺', '蟲蟻'], high: ['乳汁', '落果'] };

const DATA = new URL('../data/', import.meta.url);
const readJson = async f => JSON.parse((await readFile(new URL(f, DATA), 'utf8')).replace(/^﻿/, ''));
const trees = await readJson('trees.json');
const zones = (await readJson('zones.json')).zones;

function inside([lat, lng], poly) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ai, oi] = poly[i], [aj, oj] = poly[j];
    if ((oi > lng) !== (oj > lng) && lat < ((aj - ai) * (lng - oi)) / (oj - oi) + ai) hit = !hit;
  }
  return hit;
}

let errors = 0;
const label = t => `${t.id} ${t.name_zh}（${t.zone}）`;
function report(title, list, fmt = label, isError = true) {
  if (isError) errors += list.length;
  console.log(`${list.length ? (isError ? '❌' : '⚠️') : '✅'} ${title}：${list.length} 筆`);
  list.forEach(t => console.log(`    ${fmt(t)}`));
}

console.log(`===== 檢查 data/trees.json（${trees.length} 筆）=====\n`);

// 1. 欄位齊全（null 只允許出現在 height_m、dbh_cm、girth_cm，另外列出）
report('缺欄位', trees.filter(t => REQUIRED.some(k => !(k in t))),
  t => `${label(t)} 缺 ${REQUIRED.filter(k => !(k in t)).join('、')}`);
report('必填欄位為空（id、zone、name_zh、lat、lng）',
  trees.filter(t => ['id', 'zone', 'name_zh', 'lat', 'lng'].some(k => t[k] == null || t[k] === '')));
report('英文名或學名為空', trees.filter(t => !t.name_en || !t.name_sci), label, false);
const ids = trees.map(t => t.id);
report('id 重複', [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))].map(id => ({ id })), t => t.id);

// 2. 座標在 zones.json 範圍內，且與 zone 欄位一致
report('座標順序異常（lat 應約 25、lng 應約 121.5）',
  trees.filter(t => !(t.lat > 24.9 && t.lat < 25.1 && t.lng > 121.4 && t.lng < 121.6)));
report('座標不在所屬區域範圍內', trees.filter(t => {
  const z = zones.find(z => z.name === t.zone);
  return !z || !inside([t.lat, t.lng], z.polygon);
}));
report('同時落在兩區', trees.filter(t => zones.filter(z => inside([t.lat, t.lng], z.polygon)).length > 1));

// 3. 分類欄位
report('hazard 不是 none／low／high，或 hazard_type 不符', trees.filter(t =>
  !(t.hazard in HAZARD_TYPES) || !HAZARD_TYPES[t.hazard].includes(t.hazard_type)),
  t => `${label(t)} hazard=${t.hazard} hazard_type=${t.hazard_type}`);
report('privacy 不是 1–3', trees.filter(t => ![1, 2, 3].includes(t.privacy)));
report('protected 不是 true／false', trees.filter(t => typeof t.protected !== 'boolean'));
report('girth_source 與樹圍不符（registration 要有樹圍、missing 要為 null）', trees.filter(t =>
  !((t.girth_source === 'registration' && t.girth_cm > 0) || (t.girth_source === 'missing' && t.girth_cm === null))),
  t => `${label(t)} girth_source=${t.girth_source} girth_cm=${t.girth_cm}`);

report('remind／recommendable 不是 true／false',
  trees.filter(t => typeof t.remind !== 'boolean' || typeof t.recommendable !== 'boolean'));
report('recommendable 與 not_recommended_reason 不一致', trees.filter(t => t.recommendable === !!t.not_recommended_reason));

// 3b. 不推薦名單 data/not-recommended.json：編號要存在、名稱要對得上
const notRec = Object.entries(await readJson('not-recommended.json')).filter(([k]) => !k.startsWith('_'));
const notRecRows = notRec.map(([key, reason]) => {
  const k = key.trim();
  const tree = trees.find(t => k === t.id || k.startsWith(t.id + ' '));
  const name = tree ? k.slice(tree.id.length).trim() : '';
  return { key: k, reason, tree, name };
});
report('不推薦名單的編號不存在', notRecRows.filter(r => !r.tree), r => `「${r.key}」`);
report('不推薦名單的名稱對不上', notRecRows.filter(r => r.tree && r.name && r.name !== r.tree.name_zh),
  r => `「${r.key}」實際為 ${r.tree.name_zh}`);
report('不推薦名單有，但 trees.json 沒有標記（請重跑 build-trees.js）',
  notRecRows.filter(r => r.tree && r.tree.recommendable), r => label(r.tree));
report('被排除的樹（不推薦，仍顯示在地圖）', trees.filter(t => !t.recommendable),
  t => `${label(t)}：${t.not_recommended_reason}`, false);

// 4. 數值合理範圍
const val = t => `${label(t)} 胸徑 ${t.dbh_cm ?? '—'} cm、樹圍 ${t.girth_cm ?? '—'} cm、樹高 ${t.height_m ?? '—'} m（${t.survey_year}）`;
report('樹圍與胸徑 × π 對不上', trees.filter(t =>
  t.girth_source === 'registration' && Math.abs(t.dbh_cm * Math.PI - t.girth_cm) > 0.1), val);
report(`胸徑極端值（< ${DBH_MIN} 或 > ${DBH_MAX} cm）`, trees.filter(t =>
  t.dbh_cm != null && (t.dbh_cm < DBH_MIN || t.dbh_cm > DBH_MAX)).sort((a, b) => a.dbh_cm - b.dbh_cm), val, false);
report(`樹圍極端值（< ${GIRTH_MIN} 或 > ${GIRTH_MAX} cm）`, trees.filter(t =>
  t.girth_cm != null && (t.girth_cm < GIRTH_MIN || t.girth_cm > GIRTH_MAX)).sort((a, b) => a.girth_cm - b.girth_cm), val, false);
report(`樹高極端值（< ${HEIGHT_MIN} 或 > ${HEIGHT_MAX} m）`, trees.filter(t =>
  t.height_m != null && (t.height_m < HEIGHT_MIN || t.height_m > HEIGHT_MAX)).sort((a, b) => a.height_m - b.height_m), val, false);

// 5. 資料來源標註（不是錯誤，列出備查）
console.log('\n----- 資料來源標註 -----');
report('沒有樹圍（不推薦，仍顯示在地圖）', trees.filter(t => t.girth_cm == null), val, false);
report('缺樹高', trees.filter(t => t.height_m == null), val, false);
report('非標準量測位置', trees.filter(t => t.measure_note), t => `${label(t)} ${t.measure_note}`, false);
report('調查年份不是 2024', trees.filter(t => t.survey_year !== 2024), val, false);

// 6. 學名比對：species.json（trees.json 採用）vs 單棵 API 的 treeDb（需要本機 data/raw/registration/）
console.log('\n----- 學名比對（species.json vs 單棵 API treeDb）-----');
try {
  await access(new URL('raw/registration/', DATA));
  const diff = new Map();
  for (const t of trees) {
    const db = (await readJson(`raw/registration/${t.id}.json`)).treeDb ?? {};
    const sci = (db.scientificTreeName ?? '').trim();
    if (sci !== t.name_sci) diff.set(t.name_zh, `${t.name_sci || '（空）'} ↔ ${sci || '（空）'}`);
  }
  report('學名不一致的樹種', [...diff].map(([n, d]) => ({ n, d })), r => `${r.n}：${r.d}`, false);
} catch {
  console.log('（本機沒有 data/raw/registration/，略過）');
}

console.log(`\n結論：${errors ? `有 ${errors} 筆錯誤（❌），請修正` : '沒有錯誤；⚠️ 為可疑值或備查，請人工判斷'}`);
process.exitCode = errors ? 1 : 0;
