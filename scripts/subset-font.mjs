// 中文字型子集化：掃網站實際用到的字，從馬路口圓體（SIL OFL 1.1）切出小字型 assets/fonts/maruko-subset.woff2
// 完整字型（約 7 MB）只下載到 scripts/.cache/（不提交），下載來源與 css/style.css 原本的 CDN 相同
// 執行：npm run font（新增文案後重跑即可）
import subsetFont from 'subset-font';
import { readFile, writeFile, mkdir, readdir, stat } from 'node:fs/promises';
import path from 'node:path';

const FONT_URL = 'https://cdn.jsdelivr.net/gh/max32002/maruko-gothic@1.015/webfont/CJK%20JP/MarukoGothicCJKjp-Regular.woff2';
const CACHE = 'scripts/.cache/MarukoGothicCJKjp-Regular.woff2';
const OUT = 'assets/fonts/maruko-subset.woff2';
const SCAN_DIRS = ['js', 'css'];
const SCAN_FILES = ['index.html', 'data/trees.json', 'data/zones.json'];

// 掃描範圍外但可能出現的字：基本 ASCII、常用全形標點、數字
const EXTRA = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('')
  + '，。、；：？！「」『』（）《》〈〉…—～·％＋－＝／０１２３４５６７８９';

async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.posix.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else if (/\.(js|css|html|json)$/.test(e.name)) out.push(p);
  }
  return out;
}

async function getFont() {
  try {
    return await readFile(CACHE);
  } catch {
    console.log('下載完整字型…');
    const res = await fetch(FONT_URL);
    if (!res.ok) throw new Error('字型下載失敗：' + res.status);
    const buf = Buffer.from(await res.arrayBuffer());
    await mkdir(path.dirname(CACHE), { recursive: true });
    await writeFile(CACHE, buf);
    return buf;
  }
}

const files = [...SCAN_FILES];
for (const d of SCAN_DIRS) files.push(...(await walk(d)));
const chars = new Set(EXTRA);
for (const f of files) {
  let text;
  try { text = await readFile(f, 'utf8'); } catch { continue; }
  for (const ch of text) if (ch.codePointAt(0) >= 0x80) chars.add(ch);
}

const full = await getFont();
const out = await subsetFont(full, [...chars].join(''), { targetFormat: 'woff2' });
await mkdir(path.dirname(OUT), { recursive: true });
await writeFile(OUT, out);

const kb = (n) => (n / 1024).toFixed(1) + ' KB';
console.log(`掃描 ${files.length} 個檔案，收集 ${chars.size} 個字`);
console.log(`完整字型 ${kb(full.length)} → 子集 ${kb((await stat(OUT)).size)}（${OUT}）`);
