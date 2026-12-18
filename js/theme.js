// 白天／夜晚主題（統一美編 A）
// <html data-theme="day|night">；配色在 style.css 的 :root 與 [data-theme="night"]
// 設定：auto（依手機時間）／day／night，存在 localStorage（storage.js 的 getThemeMode）
// 開發用：網址 ?theme=night 或 ?theme=day 強制切換（不儲存）

import { getThemeMode, setThemeMode } from './storage.js';

/* ===== 數值設定 ===== */
const NIGHT_START_HOUR = 18; // 18:00 起為夜晚
const NIGHT_END_HOUR = 6;    // 到 06:00 為止
const CHECK_INTERVAL_MS = 60 * 1000; // 自動模式每分鐘檢查一次時間
const FADE_MS = 400;         // 切換時的淡入淡出（和 style.css 的 --theme-fade 相同）

const MODES = ['auto', 'day', 'night'];
const forced = new URLSearchParams(location.search).get('theme');
const forcedTheme = forced === 'night' || forced === 'day' ? forced : null;

let current = null;

function isNightTime(date = new Date()) {
  const h = date.getHours();
  return h >= NIGHT_START_HOUR || h < NIGHT_END_HOUR;
}

function resolveTheme() {
  if (forcedTheme) return forcedTheme;
  const mode = getThemeMode();
  if (mode === 'day' || mode === 'night') return mode;
  return isNightTime() ? 'night' : 'day';
}

// 以 <html data-theme> 為準（?layout 的測試切換也會改這裡）
export function getTheme() {
  return document.documentElement.dataset.theme || current;
}

export function isNight() {
  return getTheme() === 'night';
}

// 套用主題；animate＝切換時加短暫淡入淡出（第一次載入不需要）
function applyTheme(animate) {
  const next = resolveTheme();
  if (next === current) return;
  const root = document.documentElement;
  const swap = () => {
    current = next;
    root.dataset.theme = next;
    window.dispatchEvent(new CustomEvent('themechange', { detail: { theme: next } }));
  };
  if (!animate || current === null) {
    swap();
    return;
  }
  // 先蓋上和新主題同色的薄幕，換好再淡出，避免換圖磚時閃空白
  const veil = document.getElementById('theme-veil');
  if (!veil) { swap(); return; }
  veil.style.background = next === 'night' ? 'var(--night-bg)' : 'var(--day-bg)';
  veil.classList.add('show');
  setTimeout(() => {
    swap();
    // 圖磚換網址後需要一點時間載入，再多等一下才淡出
    setTimeout(() => veil.classList.remove('show'), FADE_MS);
  }, FADE_MS);
}

export function getThemeModeSetting() {
  return getThemeMode();
}

// 選單「外觀」三段式：直接設成指定模式（auto／day／night）
export function setThemeModeSetting(mode) {
  if (!MODES.includes(mode)) return;
  setThemeMode(mode);
  applyTheme(true);
}

// 舊版單擊循環：自動 → 白天 → 夜晚 → 自動（目前選單不再使用）
export function cycleThemeMode() {
  const mode = getThemeMode();
  const next = MODES[(MODES.indexOf(mode) + 1) % MODES.length];
  setThemeMode(next);
  applyTheme(true);
  return next;
}

export function initTheme() {
  applyTheme(false);
  setInterval(() => applyTheme(true), CHECK_INTERVAL_MS);
  // 從背景切回來時立刻檢查（例如手機放著過了 18:00）
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) applyTheme(true);
  });
}

// 模組載入時就先套用，避免畫面先以白天顯示再變夜晚
applyTheme(false);
