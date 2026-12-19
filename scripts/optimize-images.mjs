// 圖片最佳化：assets/ 下所有 PNG → 同資料夾同檔名 .webp（品質 85、保留透明）；原始 PNG 保留當原稿
// 開場逐格圖（assets/intro 的 sit、leaf、leaf-idle）另外裁掉透明邊，位移寫進 js/intro-crop.js
// 執行：npm run images（可重複執行，每次都會重新轉換）
import sharp from 'sharp';
import { readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ASSETS = 'assets';
const QUALITY = 85;
const CROP_RE = /^assets\/intro\/(sit|leaf|leaf-idle)-\d+\.png$/; // 要裁透明邊的檔案
const CROP_OUT = 'js/intro-crop.js';

async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.posix.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else if (/\.png$/i.test(e.name)) out.push(p);
  }
  return out;
}

const mb = (n) => (n / 1048576).toFixed(2) + ' MB';

const files = (await walk(ASSETS)).sort();
let before = 0;
let after = 0;
const crops = {};

for (const png of files) {
  const webp = png.replace(/\.png$/i, '.webp');
  before += (await stat(png)).size;
  let img = sharp(png);
  if (CROP_RE.test(png)) {
    const meta = await sharp(png).metadata();
    // 自己掃 alpha：只要 alpha > 0 的像素都留下，裁掉的邊一定是完全透明
    const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    let minX = info.width, minY = info.height, maxX = -1, maxY = -1;
    for (let yy = 0; yy < info.height; yy++) {
      for (let xx = 0; xx < info.width; xx++) {
        if (data[(yy * info.width + xx) * 4 + 3] === 0) continue;
        if (xx < minX) minX = xx;
        if (xx > maxX) maxX = xx;
        if (yy < minY) minY = yy;
        if (yy > maxY) maxY = yy;
      }
    }
    const x = minX, y = minY, w = maxX - minX + 1, h = maxY - minY + 1;
    img = sharp(png).extract({ left: x, top: y, width: w, height: h });
    crops[path.posix.basename(png, '.png')] = { x, y, w, h, W: meta.width, H: meta.height };
  }
  await img.webp({ quality: QUALITY, alphaQuality: 100, effort: 6 }).toFile(webp);
  after += (await stat(webp)).size;
}

const body = `// 由 scripts/optimize-images.mjs 產生，請勿手改（npm run images 會覆蓋）
// 開場逐格圖裁掉透明邊後的位置：x、y＝裁切左上角在原圖的位置，w、h＝裁切後尺寸，W、H＝原圖尺寸（單位：像素）
export const INTRO_CROP = ${JSON.stringify(crops, null, 2)};
`;
await writeFile(CROP_OUT, body);

console.log(`轉換 ${files.length} 張 PNG → WebP`);
console.log(`PNG 合計  ${mb(before)}`);
console.log(`WebP 合計 ${mb(after)}（${((after / before) * 100).toFixed(1)}%）`);
console.log(`開場裁邊記錄：${Object.keys(crops).length} 張 → ${CROP_OUT}`);
