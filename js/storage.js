// localStorage 讀寫集中在這裡

const KEYS = {
  footprints: 'hug_footprints', // 抱過的樹 id 清單
  armSpan: 'hug_armspan',        // 臂展（cm）
  sound: 'hug_sound',            // 提醒聲開關：'0'＝關，其他＝開
  ambient: 'hug_ambient',        // 背景聲開關（F8 調息期間）：'0'＝關，其他＝開
  forest: 'hug_forest',          // 森林背景音開關（F12，全站）：'0'＝關，其他＝開
  diary: 'hug_diary',           // 抱樹日記
  pending: 'hug_pending',        // 尚未送到 Supabase 的擁抱紀錄
  seenGuide: 'hug_seen_guide',   // 是否看過 S2 說明：'1'＝看過（第一次流程走到 S4 時才寫入）
  theme: 'hug_theme',            // 外觀：'auto'（預設，依手機時間）／'day'／'night'
};

// 外觀設定（theme.js 使用）
export function getThemeMode() {
  const v = localStorage.getItem(KEYS.theme);
  return v === 'day' || v === 'night' ? v : 'auto';
}

export function setThemeMode(mode) {
  localStorage.setItem(KEYS.theme, mode);
}

// 是否看過 S2 說明（F1 結束後決定進 S2 或 S4）
export function getSeenGuide() {
  return localStorage.getItem(KEYS.seenGuide) === '1';
}

// 第一次流程（S1 → S2 → S3 → 今日事項）走到 S4 時才記；中途關掉網頁下次重新走
export function setSeenGuide() {
  localStorage.setItem(KEYS.seenGuide, '1');
}

// 提醒聲開關：預設開（F8 選時長畫面、之後選單共用）
export function getSoundOn() {
  return localStorage.getItem(KEYS.sound) !== '0';
}

export function setSoundOn(on) {
  localStorage.setItem(KEYS.sound, on ? '1' : '0');
}

// 背景聲開關：預設開，和提醒聲分開（F8 調息畫面、選單共用）
export function getAmbientOn() {
  return localStorage.getItem(KEYS.ambient) !== '0';
}

export function setAmbientOn(on) {
  localStorage.setItem(KEYS.ambient, on ? '1' : '0');
}

// 臂展範圍與預設值（SPEC F3）
export const ARM_SPAN = { min: 130, max: 200, default: 160 };

// 限制在範圍內；不是數字時回傳 null
export function normalizeArmSpan(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.min(ARM_SPAN.max, Math.max(ARM_SPAN.min, Math.round(n)));
}

// 讀取臂展；沒有設定或資料壞掉時用預設 160 cm
export function getArmSpan() {
  return normalizeArmSpan(localStorage.getItem(KEYS.armSpan)) ?? ARM_SPAN.default;
}

// 儲存臂展（F3 設定畫面也用這個）
export function setArmSpan(value) {
  const n = normalizeArmSpan(value);
  if (n !== null) localStorage.setItem(KEYS.armSpan, String(n));
  return n;
}

// 森林背景音（F12）：預設開
export function getForestOn() {
  return localStorage.getItem(KEYS.forest) !== '0';
}

export function setForestOn(on) {
  localStorage.setItem(KEYS.forest, on ? '1' : '0');
}

// 讀取足跡清單（抱過的樹 id）；資料壞掉時回傳空陣列
export function getFootprints() {
  try {
    const list = JSON.parse(localStorage.getItem(KEYS.footprints) || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

// 新增足跡（F9）；已經在清單裡就不重複加
export function addFootprint(treeId) {
  const list = getFootprints();
  if (!list.includes(treeId)) {
    list.push(treeId);
    localStorage.setItem(KEYS.footprints, JSON.stringify(list));
  }
}

// 讀取 JSON 陣列；資料壞掉時回傳空陣列
function readList(key) {
  try {
    const list = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/* ===== 抱樹日記（F9 寫入、F10 讀取）；只存在這台裝置 ===== */
// 一筆：{ date: 'YYYY-MM-DD'（本地日期）, treeId, name, zone, note, tags }；tags 為 F11 新增，舊紀錄沒有
export function getDiary() {
  return readList(KEYS.diary);
}

export function addDiary(entry) {
  const list = getDiary();
  list.push(entry);
  localStorage.setItem(KEYS.diary, JSON.stringify(list));
}

/* ===== 尚未送到 Supabase 的擁抱紀錄（SPEC 第 8 節）===== */
// 一筆：{ key, tree_id, tags, created_at }；key 只在本機用來辨認
export function getPending() {
  return readList(KEYS.pending);
}

function savePending(list) {
  localStorage.setItem(KEYS.pending, JSON.stringify(list));
}

// 進 S8 時先放一筆（tags 為空），回傳 key
export function addPending(treeId) {
  const key = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const list = getPending();
  list.push({ key, tree_id: treeId, tags: [], created_at: new Date().toISOString() });
  savePending(list);
  return key;
}

// S8 送出時補上勾選的 tags
export function setPendingTags(key, tags) {
  savePending(getPending().map((item) => (item.key === key ? { ...item, tags } : item)));
}

// 送出成功後移除
export function removePending(keys) {
  savePending(getPending().filter((item) => !keys.includes(item.key)));
}
