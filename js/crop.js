// 開場逐格圖裁掉透明邊後，用 CSS 把它放回原本在整張圖裡的位置（位置與裁切前完全一樣）
// 裁切資料由 scripts/optimize-images.js 產生在 intro-crop.js；不在表裡的圖維持原樣（整張鋪滿）
import { INTRO_CROP } from './intro-crop.js';

export function applyCrop(img, src) {
  const c = INTRO_CROP[src.split('/').pop().replace(/\.\w+$/, '')];
  if (!c) return;
  img.style.left = `${(c.x / c.W) * 100}%`;
  img.style.top = `${(c.y / c.H) * 100}%`;
  img.style.width = `${(c.w / c.W) * 100}%`;
  img.style.height = `${(c.h / c.H) * 100}%`;
}
