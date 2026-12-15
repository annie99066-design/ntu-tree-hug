// 整理校總區樹木資料 → data/raw/campus_trees.json（給 zone-preview.html 的特色樹分布圖）
// 用法：node fetch-wfs.js            讀 data/raw 的校總區檔案（不送請求）
//       node fetch-wfs.js --refresh  用 WFS 1.0.0 重抓校總區（2 次請求，間隔 1 秒以上）
// 不查單棵 API；分區統計等 data/zones.json 建立後再做
import { readFile, writeFile } from 'node:fs/promises';
import { HAZARD_SPECIES, REMIND_ONLY } from './hazards.js';

const RAW = new URL('../data/raw/', import.meta.url);
const WFS = 'https://map.ntu.edu.tw/geontutree/ntutree_workspace/wfs?service=WFS&version=1.0.0'
  + '&request=GetFeature&outputFormat=application/json&srsName=EPSG:4326'
  + "&CQL_FILTER=" + encodeURIComponent("campus='campusTaipeiMain'") + '&typeName=ntutree_workspace:';

// 受保護老樹門檻（SPEC 第 4 節）；舊資料只有樹圍，以樹圍判斷
const PROTECTED_GIRTH = 250;

const sleep = ms => new Promise(r => setTimeout(r, ms));
const clean = s => (s ?? '').toString().trim();
const readJson = async f => JSON.parse((await readFile(new URL(f, RAW), 'utf8')).replace(/^﻿/, ''));

// 重抓：只抓校總區；tree_layer 另在本機排除伐除紀錄（map_source = felling）
async function refresh() {
  for (const name of ['tree_with_index', 'tree_layer']) {
    const res = await fetch(WFS + name);
    if (!res.ok) throw new Error(`${name} 下載失敗：${res.status}`);
    const geo = await res.json();
    if (name === 'tree_layer') geo.features = geo.features.filter(f => f.properties.map_source !== 'felling');
    await writeFile(new URL(`campus_${name}.json`, RAW), JSON.stringify(geo));
    await sleep(1100);
  }
}
if (process.argv.includes('--refresh')) await refresh();

const index = await readJson('campus_tree_with_index.json');
const layer = await readJson('campus_tree_layer.json');
const species = (await readJson('species.json')).rows;

// 樹種對照：tree_db_id 可能是數字 id，也可能直接是中文樹名
const byId = new Map(species.map(s => [String(s.id), s]));
const byName = new Map(species.map(s => [clean(s.chineseTreeName), s]));

// tree_layer 的樹圍（舊資料），以 co 對應
const girthByCo = new Map();
for (const f of layer.features) {
  const girth = parseFloat(f.properties.tree_perimeter);
  if (girth > 0) girthByCo.set(clean(f.properties.co), girth);
}

const unmatched = {};
let emptyDbId = 0;
let badOrder = 0;
const trees = [];
for (const f of index.features) {
  const p = f.properties;
  const [lng, lat] = f.geometry.coordinates;
  if (lng < 120 || lng > 123 || lat < 24 || lat > 26) { badOrder++; continue; }

  const key = clean(p.tree_db_id);
  if (!key) { emptyDbId++; continue; }  // 無法判斷樹種與生長型，排除
  const sp = byId.get(key) ?? byName.get(key);
  if (!sp) { unmatched[key] = (unmatched[key] ?? 0) + 1; continue; }

  const co = clean(p.co);
  const name = clean(sp.chineseTreeName);
  const girth = girthByCo.get(co) ?? null;
  const hazard = HAZARD_SPECIES[name];
  trees.push({
    co, lat, lng, name,
    isTree: clean(sp.growthFrom) === '喬木',
    girth,
    hazard: hazard ? hazard.level : 'none',
    hazardType: hazard ? hazard.type : '',
    remind: REMIND_ONLY.includes(name),
    protected: Boolean(clean(p.tree_protection_co)) || (girth ?? 0) >= PROTECTED_GIRTH,
    unlabeled: co.startsWith('new_'),  // 未掛牌編號
  });
}

await writeFile(new URL('campus_trees.json', RAW), JSON.stringify(trees));

const arbor = trees.filter(t => t.isTree);
console.log(`校總區 ${index.features.length} 筆 → 對到樹種 ${trees.length}，其中喬木 ${arbor.length}`);
console.log(`喬木：缺樹圍 ${arbor.filter(t => !t.girth).length}、未掛牌 ${arbor.filter(t => t.unlabeled).length}`);
console.log(`排除：tree_db_id 空值 ${emptyDbId}、座標異常 ${badOrder}`);
console.log('對不上 species.json 的名稱：', Object.keys(unmatched).length ? unmatched : '無');
