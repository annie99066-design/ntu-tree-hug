// 一次性：從全校快取在本機篩出校總區（不送請求）
// tree_with_index：只留 campusTaipeiMain；tree_layer：只留 campusTaipeiMain 且排除 map_source = felling
import { readFile, writeFile } from 'node:fs/promises';

const RAW = new URL('../data/raw/', import.meta.url);
const read = async f => JSON.parse((await readFile(new URL(f, RAW), 'utf8')).replace(/^﻿/, ''));

const index = await read('wfs_tree_with_index.json');
const layer = await read('wfs_tree_layer.json');

const isMain = f => f.properties.campus === 'campusTaipeiMain';
const indexMain = index.features.filter(isMain);
const layerMainAll = layer.features.filter(isMain);
const layerMain = layerMainAll.filter(f => f.properties.map_source !== 'felling');

// 座標順序檢查：第一個數字應約 121.5（經度）
const badOrder = [...indexMain, ...layerMain].filter(f => {
  const c = f.geometry?.coordinates;
  return !c || c[0] < 120 || c[0] > 123 || c[1] < 24 || c[1] > 26;
});

// 只在 tree_layer 留下 felling 紀錄的 co（可能已伐除）
const liveCo = new Set(layerMain.map(f => (f.properties.co ?? '').trim()));
const fellingCo = new Set(layerMainAll.filter(f => f.properties.map_source === 'felling')
  .map(f => (f.properties.co ?? '').trim()).filter(co => co && !liveCo.has(co)));
const suspect = indexMain.filter(f => fellingCo.has((f.properties.co ?? '').trim()));

await writeFile(new URL('campus_tree_with_index.json', RAW), JSON.stringify({ ...index, features: indexMain }));
await writeFile(new URL('campus_tree_layer.json', RAW), JSON.stringify({ ...layer, features: layerMain }));

console.log(`tree_with_index：${index.features.length} → 校總區 ${indexMain.length}`);
console.log(`tree_layer：${layer.features.length} → 校總區 ${layerMainAll.length} → 排除 felling ${layerMainAll.length - layerMain.length} 筆後 ${layerMain.length}`);
console.log(`座標順序異常：${badOrder.length} 筆；第 1 筆座標：${indexMain[0].geometry.coordinates}`);
console.log(`tree_with_index 中，co 在 tree_layer 只剩 felling 紀錄的樹：${suspect.length} 棵`);
