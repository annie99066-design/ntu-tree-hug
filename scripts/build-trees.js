// 輸出 data/trees.json：三區喬木＋單棵 API 的 2024 年樹高與胸徑（SPEC 第 5 節）
// 用法：node scripts/build-trees.js（只讀本機檔案，不送請求）
// 處理方式見 DATA.md 第 9 節；輸出後請執行 node scripts/check-trees.js
import { readFile, writeFile } from 'node:fs/promises';

// ===== 門檻 =====
const PROTECTED_DBH = 80, PROTECTED_GIRTH = 250;  // 受保護老樹（SPEC 第 4 節）
const PRIVACY_NEAR = 30, PRIVACY_FAR = 60;        // 隱蔽度：<30 m＝1、30–60 m＝2、≥60 m＝3

const DATA = new URL('../data/', import.meta.url);
const clean = s => (s ?? '').toString().trim();
const readJson = async f => JSON.parse((await readFile(new URL(f, DATA), 'utf8')).replace(/^﻿/, ''));
const num = s => { const n = parseFloat(clean(s)); return Number.isFinite(n) && n > 0 ? n : null; };
const round1 = n => (n == null ? null : Math.round(n * 10) / 10);

const zonesFile = await readJson('zones.json');
const trees = (await readJson('raw/campus_trees.json')).filter(t => t.isTree);
const species = (await readJson('raw/species.json')).rows;
const rawIndex = await readJson('raw/campus_tree_with_index.json');

// 不推薦名單：鍵為「樹牌編號 中文名」（或只有樹牌編號），值為原因；底線開頭的鍵是說明
const notRecommended = Object.entries(await readJson('not-recommended.json')).filter(([k]) => !k.startsWith('_'));
function notRecommendedReason(id) {
  const hit = notRecommended.find(([k]) => k.trim() === id || k.trim().startsWith(id + ' '));
  return hit ? hit[1] : '';
}

// ===== 幾何（與 zone-stats.js 相同） =====
function inside([lat, lng], poly) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ai, oi] = poly[i], [aj, oj] = poly[j];
    if ((oi > lng) !== (oj > lng) && lat < ((aj - ai) * (lng - oi)) / (oj - oi) + ai) hit = !hit;
  }
  return hit;
}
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
const segs = [];
for (const h of zonesFile.hotspots) {
  if (h.type === 'point') segs.push([[h.lat, h.lng], [h.lat, h.lng]]);
  else for (let i = 0; i < h.line.length - 1; i++) segs.push([h.line[i], h.line[i + 1]]);
}

// ===== 對照表 =====
const byId = new Map(species.map(s => [String(s.id), s]));
const byName = new Map(species.map(s => [clean(s.chineseTreeName), s]));
const propsByCo = new Map(rawIndex.features.map(f => [clean(f.properties.co), f.properties]));

// ===== 逐棵整理 =====
const out = [];
const missing = [];
for (const t of trees) {
  const zone = zonesFile.zones.find(z => inside([t.lat, t.lng], z.polygon));
  if (!zone) continue;

  const p = propsByCo.get(t.co) ?? {};
  const sp = byId.get(clean(p.tree_db_id)) ?? byName.get(clean(p.tree_db_id)) ?? byName.get(t.name);
  let reg;
  try { reg = (await readJson(`raw/registration/${t.co}.json`)).treeRegistration; }
  catch { missing.push(t.co); continue; }

  // 胸徑：非數字（例如「18.14(分枝點)」）取前面的數字並標註
  const dbhRaw = clean(reg?.treePath);
  const dbh = num(dbhRaw);
  const measureNote = dbh && !/^\d+(\.\d+)?$/.test(dbhRaw) ? `非標準量測位置（原始值：${dbhRaw}）` : '';

  // 樹圍＝胸徑 × π；缺胸徑時留 null、標 missing（不推薦，仍顯示在地圖）
  // 不改用 tree_layer 舊樹圍：該 3 棵的舊值疑似把胸徑誤填在樹圍欄（DATA.md 第 9 節）
  let girth = null, girthSource = 'missing';
  if (dbh) { girth = round1(dbh * Math.PI); girthSource = 'registration'; }

  const dist = Math.min(...segs.map(([a, b]) => segmentDist([t.lat, t.lng], a, b)));
  const year = parseInt(clean(reg?.investigationTime).slice(0, 4), 10) || null;

  out.push({
    id: t.co,
    zone: zone.name,
    name_zh: t.name,
    name_en: clean(sp?.englishTreeName),
    name_sci: clean(sp?.scientificTreeName),
    lat: t.lat,
    lng: t.lng,
    height_m: num(reg?.treeHeight),
    dbh_cm: dbh,
    girth_cm: girth,
    hazard: t.hazard,
    hazard_type: t.hazardType,
    note: '',  // 提醒文字之後由 js/content.js 依樹種提供
    protected: Boolean(clean(p.tree_protection_co)) || (dbh ?? 0) >= PROTECTED_DBH || (girth ?? 0) >= PROTECTED_GIRTH,
    privacy: dist < PRIVACY_NEAR ? 1 : dist < PRIVACY_FAR ? 2 : 3,
    survey_year: year,
    girth_source: girthSource,
    measure_note: measureNote,
    remind: Boolean(t.remind),                   // 只提醒樹種（推薦時輕微扣分）
    recommendable: !notRecommendedReason(t.co),  // false＝列入 data/not-recommended.json（仍顯示在地圖）
    not_recommended_reason: notRecommendedReason(t.co),
  });
}

out.sort((a, b) => a.zone.localeCompare(b.zone, 'zh-Hant') || a.id.localeCompare(b.id));
await writeFile(new URL('trees.json', DATA), JSON.stringify(out, null, 1) + '\n');

console.log(`輸出 data/trees.json：${out.length} 棵`);
for (const z of zonesFile.zones) console.log(`  ${z.name}：${out.filter(t => t.zone === z.name).length}`);
console.log(`缺單棵 API 原始檔：${missing.length ? missing.join('、') : '無'}`);
console.log(`缺胸徑（girth_source = missing）：${out.filter(t => t.girth_source === 'missing').map(t => t.id).join('、') || '無'}`);
console.log(`不推薦名單：${out.filter(t => !t.recommendable).map(t => `${t.id} ${t.name_zh}`).join('、') || '無'}（名單共 ${notRecommended.length} 筆，編號核對見 check-trees.js）`);
console.log(`沒有樹圍（不推薦）：${out.filter(t => !t.girth_cm).map(t => t.id).join('、') || '無'}`);
