// 步驟 5：對三區喬木逐棵查單棵 API，補 2024 年樹高與胸徑
// 用法：
//   試抓指定樹：node scripts/fetch-registration.js --co "M 41-60_0077" --co "N 0-0_0262"
//   全部三區：  node scripts/fetch-registration.js
//   補查失敗：  node scripts/fetch-registration.js --retry-errors
// 規則：每秒最多 1 筆、一次一筆；已存過的跳過（可續查）；
//       收到 401／403／429／503 或連續失敗 5 筆就立刻停止
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';

const API = 'https://map.ntu.edu.tw/ntutree/permitAll/treeRegistration/get?co=';
const MIN_INTERVAL_MS = 1100;          // 每筆間隔（留一點餘裕，確保每秒最多 1 筆）
const MAX_CONSECUTIVE_FAIL = 5;
const STOP_STATUS = [401, 403, 429, 503];

const DATA = new URL('../data/', import.meta.url);
const OUT_DIR = new URL('raw/registration/', DATA);
const ERR_FILE = new URL('raw/registration-errors.json', DATA);
const readJson = async u => JSON.parse((await readFile(u, 'utf8')).replace(/^﻿/, ''));
const fileOf = co => new URL(encodeURIComponent(co) + '.json', OUT_DIR);
const exists = u => access(u).then(() => true, () => false);
const sleep = ms => new Promise(r => setTimeout(r, ms));

// 射線法判斷點是否在多邊形內；座標皆為 [lat, lng]（與 zone-stats.js 相同）
function inside([lat, lng], poly) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ai, oi] = poly[i], [aj, oj] = poly[j];
    if ((oi > lng) !== (oj > lng) && lat < ((aj - ai) * (lng - oi)) / (oj - oi) + ai) hit = !hit;
  }
  return hit;
}

// ===== 參數 =====
const args = process.argv.slice(2);
const trialCos = args.flatMap((a, i) => (a === '--co' ? [args[i + 1]] : []));
const retryErrors = args.includes('--retry-errors');
const trial = trialCos.length > 0;

// ===== 查詢清單 =====
const errors = (await exists(ERR_FILE)) ? await readJson(ERR_FILE) : {};
let targets;
if (trial) {
  targets = trialCos;
} else {
  const zones = (await readJson(new URL('zones.json', DATA))).zones;
  const trees = (await readJson(new URL('raw/campus_trees.json', DATA))).filter(t => t.isTree);
  targets = trees.filter(t => zones.some(z => inside([t.lat, t.lng], z.polygon))).map(t => t.co);
}
await mkdir(OUT_DIR, { recursive: true });

const todo = [];
for (const co of targets) {
  if (!trial && (await exists(fileOf(co)))) continue;          // 已存過
  if (!trial && !retryErrors && errors[co]) continue;           // 失敗的最後再補查
  todo.push(co);
}
console.log(`目標 ${targets.length} 棵，這次要查 ${todo.length} 棵（約 ${Math.ceil(todo.length * MIN_INTERVAL_MS / 60000)} 分鐘）`);

// ===== 逐筆查詢 =====
let ok = 0, fail = 0, consecutive = 0, stopReason = '';
const saveErrors = () => writeFile(ERR_FILE, JSON.stringify(errors, null, 2), 'utf8');

for (const [i, co] of todo.entries()) {
  const started = Date.now();
  let reason = '';
  try {
    const res = await fetch(API + encodeURIComponent(co));
    const text = await res.text();
    if (STOP_STATUS.includes(res.status)) {
      stopReason = `收到 ${res.status}（${co}）`;
      reason = `HTTP ${res.status}`;
    } else if (!res.ok) {
      reason = `HTTP ${res.status}：${text.slice(0, 100)}`;
    } else {
      const data = JSON.parse(text);
      if (!data.treeRegistration && !data.treeRegistrationOriginal) {
        reason = `查不到資料：${text.slice(0, 100)}`;
      } else {
        await writeFile(fileOf(co), text, 'utf8');   // 原文整份保存，不改動
        if (trial) printTrial(co, data);
      }
    }
  } catch (err) {
    reason = `錯誤：${err.message}`;
  }

  if (reason) {
    fail++; consecutive++;
    errors[co] = { reason, time: new Date().toISOString() };
    await saveErrors();
    console.log(`✗ ${co}：${reason}`);
  } else {
    ok++; consecutive = 0;
    if (errors[co]) { delete errors[co]; await saveErrors(); }
  }
  if (!stopReason && consecutive >= MAX_CONSECUTIVE_FAIL) stopReason = `連續失敗 ${consecutive} 筆`;
  if (stopReason) break;
  if ((i + 1) % 50 === 0) console.log(`進度 ${i + 1}/${todo.length}（成功 ${ok}、失敗 ${fail}）`);

  const wait = MIN_INTERVAL_MS - (Date.now() - started);
  if (wait > 0 && i < todo.length - 1) await sleep(wait);
}

console.log(`\n完成：成功 ${ok}、失敗 ${fail}`);
if (stopReason) {
  console.log(`⚠ 已停止：${stopReason}。請先確認原因再重跑`);
  process.exitCode = 1;
}

// 試抓時：把 treeRegistration 與 treeRegistrationOriginal 的欄位並排列出
function printTrial(co, data) {
  const a = data.treeRegistration ?? {}, b = data.treeRegistrationOriginal ?? {};
  console.log(`\n=== ${co}｜${data.treeDb?.chineseTreeName ?? '（無名稱）'} ===`);
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])];
  const show = v => (v === null || v === undefined ? '—' : typeof v === 'object' ? JSON.stringify(v).slice(0, 40) : String(v).slice(0, 40));
  const rows = keys.map(k => ({ 欄位: k, treeRegistration: show(a[k]), treeRegistrationOriginal: show(b[k]) }));
  console.table(rows);
}
