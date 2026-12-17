// 後端（Supabase）存取集中在這裡
// 直接用 fetch 呼叫 REST API（PostgREST），不載入 Supabase 套件
// publishable key 只放在 apikey header；它不是 JWT，不放進 Authorization
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { getPending, removePending } from './storage.js';

const TIMEOUT_MS = 5000; // 超過就當作連不上
const TABLE_URL = `${SUPABASE_URL.replace(/\/+$/, '')}/rest/v1/hug_logs`;
const isDev = new URLSearchParams(location.search).has('dev');

// URL 或 key 還沒填：當作連不上，不報錯
const isConfigured = () => Boolean(SUPABASE_URL && SUPABASE_KEY);

async function request(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      ...options,
      headers: { apikey: SUPABASE_KEY, ...options.headers },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Supabase ${res.status}`);
    return res;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 新增擁抱紀錄（可一次多筆）
 * @param {{tree_id:string, tags:string[], created_at?:string}[]} rows
 * @returns {Promise<boolean>} false＝沒送成功
 */
export async function addHugLogs(rows) {
  if (!isConfigured() || rows.length === 0) return false;
  try {
    await request(TABLE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(rows),
    });
    return true;
  } catch (err) {
    if (isDev) console.warn('Supabase 新增失敗，先存本機', err);
    return false;
  }
}

// 補送本機佇列；skipKey＝S8 還開著的那一筆（tags 還沒選好，先不送）
let flushing = false;
export async function flushPending(skipKey = null) {
  if (flushing || !isConfigured()) return;
  const items = getPending().filter((item) => item.key !== skipKey);
  if (items.length === 0) return;
  flushing = true;
  try {
    const rows = items.map(({ tree_id, tags, created_at }) => ({ tree_id, tags, created_at }));
    if (await addHugLogs(rows)) {
      removePending(items.map((item) => item.key));
      if (isDev) console.log('Supabase：已送出', rows.length, '筆');
    }
  } finally {
    flushing = false;
  }
}

/**
 * 某棵樹的抱過次數與熱門 tag
 * @param {string} treeId 樹牌編號
 * @returns {Promise<{count:number, topTags:string[]}|null>} null＝拿不到資料，畫面隱藏這兩行（SPEC 第 8 節）
 */
export async function getHugStats(treeId) {
  if (!isConfigured()) return null;
  try {
    const url = `${TABLE_URL}?select=tags&tree_id=eq.${encodeURIComponent(treeId)}`;
    const rows = await (await request(url)).json();
    // 數每個 tag 出現幾次，取前 3 名
    const counts = new Map();
    rows.forEach((row) => (row.tags ?? []).forEach((tag) => counts.set(tag, (counts.get(tag) ?? 0) + 1)));
    const topTags = [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([tag]) => tag);
    return { count: rows.length, topTags };
  } catch (err) {
    if (isDev) console.warn('Supabase 讀取失敗，隱藏次數與 tag', err);
    return null;
  }
}
