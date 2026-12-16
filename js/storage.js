// localStorage 讀寫集中在這裡

const KEYS = {
  footprints: 'hug_footprints', // 抱過的樹 id 清單
  armSpan: 'hug_armspan',        // 臂展（cm）
  sound: 'hug_sound',            // 提醒聲開關：'0'＝關，其他＝開
};

// 提醒聲開關：預設開（F8 選時長畫面、之後選單共用）
export function getSoundOn() {
  return localStorage.getItem(KEYS.sound) !== '0';
}

export function setSoundOn(on) {
  localStorage.setItem(KEYS.sound, on ? '1' : '0');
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

// 讀取足跡清單（抱過的樹 id）；資料壞掉時回傳空陣列
export function getFootprints() {
  try {
    const list = JSON.parse(localStorage.getItem(KEYS.footprints) || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

// TODO F9：新增足跡 addFootprint(treeId)
