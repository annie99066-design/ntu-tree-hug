// F11 分享圖卡：用 canvas 畫 1080×1350 PNG，並提供「預覽＋分享」面板（S8 與抱樹日記共用）
import { END_TEXT, SHARE_TEXT, SITE_URL, tagLabel } from './content.js';
import { getTree } from './map.js';
import { getArmSpan } from './storage.js';
import { peopleNeeded, imageFor, catImageFor } from './tree-shape.js';

/* ===== 圖卡版面數值（統一美編時只改這裡；座標單位是圖卡像素，文字一律置中） ===== */
// 12/19 第二輪：上半是樹形圖（S5 那張，闊葉疊貓咪），下半由下往上排文字；外圍 013 框＋紙紋；固定白天配色
export const CARD_STYLE = {
  width: 1080,
  height: 1350,
  fontFamily: '"MarukoGothicCJKjp", "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif',
  bg: '#f4f1e0',           // 白天米色底（同 style.css 的 --frame-fill）
  frame: {
    id: '013',             // Kenney 框編號（assets/vendor/kenney-fantasy-ui-borders/PNG/Double/）
    fill: '#f4f1e0',
    line: '#34502c',
    inset: 20,             // 框離圖卡邊緣
    width: 44,             // 框寬（9 切片的邊）
  },
  paper: { tile: 360, opacity: 0.3 }, // 紙紋（multiply）：圖磚邊長（圖卡像素）、不透明度
  tree: { top: 84, minH: 380, maxH: 1100, gapBelow: 20 }, // 樹形圖區：上緣、最小／最大高度（最大值設很大＝文字以外的空間都給樹）、離文字的距離
  textBottom: 1215,        // 文字區下緣（網址在它下面）
  title:    { size: 54, weight: 'normal', color: '#2f4a2a', lineHeight: 64 },   // ☑ 今日成就：一個擁抱
  subtitle: { size: 30, weight: 'normal', color: '#4d6747', lineHeight: 40 }, // Achievement unlocked: one hug
  treeName: { size: 96, weight: 'normal', color: '#2f4a2a', maxWidth: 860, lineHeight: 112, gapAbove: 14 },
  zone:     { size: 40, weight: 'normal', color: '#2f4a2a', lineHeight: 52 },
  date:     { size: 34, weight: 'normal', color: '#4d6747', lineHeight: 44 },
  tags: {
    gapAbove: 22,
    size: 30,
    weight: 'normal',
    padX: 24,              // 膠囊左右內距
    height: 56,
    gapX: 14,
    gapY: 14,
    maxWidth: 860,         // 一排最寬
    bg: '#2f4a2a',
    color: '#f4f1e0',
  },
  note: {
    gapAbove: 24,
    size: 38,
    weight: 'normal',
    color: '#2f4a2a',
    maxWidth: 820,
    lineHeight: 50,
    maxLines: 2,
  },
  url: { y: 1258, size: 28, weight: 'normal', color: '#4d6747' },
};

const S = CARD_STYLE;
const FRAME_DIR = 'assets/vendor/kenney-fantasy-ui-borders/PNG/Double/';
const PAPER_SRC = 'assets/texture/paper.jpg';
const TICK_SRC = 'assets/vendor/comigo-icons/SVG_Black/Tick_02.svg'; // 打勾（和 S8 標題同一個）

function setFont(ctx, spec) {
  ctx.font = `${spec.weight} ${spec.size}px ${S.fontFamily}`;
}

// 圓角矩形（舊版 iOS 沒有 ctx.roundRect，自己畫）
function roundedRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

// 逐字換行（中文沒有空白）；超過行數時最後一行加「…」
function wrapText(ctx, text, maxWidth, maxLines) {
  const lines = [];
  let line = '';
  for (const ch of [...text]) {
    if (ch === '\n') { lines.push(line); line = ''; continue; }
    if (line && ctx.measureText(line + ch).width > maxWidth) {
      lines.push(line);
      line = ch;
    } else {
      line += ch;
    }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    let last = lines[maxLines - 1];
    while (last && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
    lines[maxLines - 1] = `${last}…`;
  }
  return lines;
}

// 'YYYY-MM-DD' → 'YYYY/M/D'
function cardDate(date) {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(date ?? '');
  return m ? `${m[1]}/${Number(m[2])}/${Number(m[3])}` : String(date ?? '');
}

// 排 tag：回傳每一排的 [{ text, w }]
function layoutTags(ctx, tags) {
  setFont(ctx, S.tags);
  const rows = [];
  let row = [];
  let rowW = 0;
  tags.forEach((tag) => {
    const text = tagLabel(tag);
    const w = ctx.measureText(text).width + S.tags.padX * 2;
    const need = row.length ? rowW + S.tags.gapX + w : w;
    if (row.length && need > S.tags.maxWidth) {
      rows.push({ items: row, w: rowW });
      row = [];
      rowW = 0;
    }
    rowW = row.length ? rowW + S.tags.gapX + w : w;
    row.push({ text, w });
  });
  if (row.length) rows.push({ items: row, w: rowW });
  return rows;
}

/* ===== 圖片（載入一次後快取；載不到就略過，不讓圖卡畫不出來） ===== */
const imageCache = new Map();
function loadImg(src) {
  if (!imageCache.has(src)) {
    imageCache.set(src, new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => { console.warn('圖卡圖片載入失敗：', src); resolve(null); };
      img.src = src;
    }));
  }
  return imageCache.get(src);
}

// 把白色（調色盤）圖染成指定顏色，保留透明度
function tinted(img, color) {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

// 013 框：Panel（底色）＋Border（線）染色疊成一張，再用 9 切片畫到指定大小
async function drawFrame(ctx) {
  const f = S.frame;
  const [panel, border] = await Promise.all([
    loadImg(`${FRAME_DIR}Panel/panel-${f.id}.webp`),
    loadImg(`${FRAME_DIR}Border/panel-border-${f.id}.webp`),
  ]);
  if (!panel || !border) return;
  const src = document.createElement('canvas');
  src.width = panel.naturalWidth;
  src.height = panel.naturalHeight;
  const sctx = src.getContext('2d');
  sctx.drawImage(tinted(panel, f.fill), 0, 0);
  sctx.drawImage(tinted(border, f.line), 0, 0);

  const slice = src.width / 3; // 與 frames.js 相同：9 切片寬約三分之一
  const x = f.inset;
  const y = f.inset;
  const w = S.width - f.inset * 2;
  const h = S.height - f.inset * 2;
  const b = f.width;
  const sx = [0, slice, src.width - slice];
  const sw = [slice, src.width - slice * 2, slice];
  const dx = [x, x + b, x + w - b];
  const dw = [b, w - b * 2, b];
  const dy = [y, y + b, y + h - b];
  const dh = [b, h - b * 2, b];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      ctx.drawImage(src, sx[c], sx[r], sw[c], sw[r], dx[c], dy[r], dw[c], dh[r]);
    }
  }
}

// 紙紋：整張圖卡鋪上去（multiply）
async function drawPaper(ctx) {
  const img = await loadImg(PAPER_SRC);
  if (!img) return;
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = S.paper.opacity;
  const t = S.paper.tile;
  for (let y = 0; y < S.height; y += t) {
    for (let x = 0; x < S.width; x += t) ctx.drawImage(img, x, y, t, t);
  }
  ctx.restore();
}

// 這筆紀錄的樹形圖（S5 那張）與貓咪疊圖；找不到這棵樹就回傳空陣列
async function treeLayers(entry) {
  const tree = getTree(entry.treeId);
  if (!tree) return [];
  const people = peopleNeeded(tree.girth_cm, getArmSpan());
  const paths = [imageFor(tree, people), catImageFor(tree, people)].filter(Boolean);
  const imgs = await Promise.all(paths.map(loadImg));
  return imgs.filter(Boolean);
}

// 樹與貓咪圖「看得見的部分」的範圍（原圖像素；各層聯集）：原圖四周有透明邊，裁掉後才能把樹放到最大
function visibleBounds(layers) {
  const base = layers[0];
  const W = base.naturalWidth;
  const H = base.naturalHeight;
  try {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });
    let minX = W, minY = H, maxX = -1, maxY = -1;
    layers.forEach((img) => {
      g.clearRect(0, 0, W, H);
      g.drawImage(img, 0, 0, W, H);
      const px = g.getImageData(0, 0, W, H).data;
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          if (px[(y * W + x) * 4 + 3] <= 8) continue; // 幾乎全透明的當作空白
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    });
    if (maxX >= 0) return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
  } catch { /* 讀不到像素（例如 file:// 開啟）就用整張圖 */ }
  return { x: 0, y: 0, w: W, h: H };
}

// 標題「☐ 今日成就：一個擁抱」：框＋打勾，畫法與比例和 S8 標題一樣（style.css 的 .end-check／.end-tick，以字級 em 計）
function drawTitle(ctx, y, tickImg) {
  const spec = S.title;
  const em = spec.size;
  const gap = em * 0.35;
  const text = END_TEXT.title.replace(/^☑\s*/, '');
  setFont(ctx, spec);
  const textW = ctx.measureText(text).width;
  const x0 = S.width / 2 - (em + gap + textW) / 2; // 框＋間距＋文字整組置中
  const cy = y + spec.lineHeight / 2;
  const boxTop = cy - em / 2;
  const border = Math.max(2, em * (2 / 24)); // S8 標題 24px 配 2px 線
  ctx.strokeStyle = spec.color;
  ctx.lineWidth = border;
  roundedRect(ctx, x0 + border / 2, boxTop + border / 2, em - border, em - border, em * (4 / 24));
  ctx.stroke();
  if (tickImg) {
    // 勾勾（遮罩上色）：位置與大小同 .end-tick，會往框的左上方多出一點
    const tw = Math.round(em * 1.4);
    const th = Math.round(em * 1.33);
    const tint = document.createElement('canvas');
    tint.width = tw;
    tint.height = th;
    const g = tint.getContext('2d');
    g.drawImage(tickImg, 0, 0, tw, th);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = spec.color;
    g.fillRect(0, 0, tw, th);
    ctx.drawImage(tint, x0 - em * 0.05, boxTop - em * 0.45);
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = spec.color;
  ctx.fillText(text, x0 + em + gap, cy);
  ctx.textAlign = 'center';
}

/**
 * 把圖卡畫在 canvas 上
 * entry：{ date, treeId, name, zone, tags, note }；舊紀錄沒有 tags 就不畫 tag 區
 * withNote：true 才畫短語
 */
export async function drawCard(canvas, entry, withNote) {
  const layers = await treeLayers(entry);
  const tickImg = await loadImg(TICK_SRC);
  canvas.width = S.width;
  canvas.height = S.height;
  const ctx = canvas.getContext('2d');
  const cx = S.width / 2;
  ctx.clearRect(0, 0, S.width, S.height);
  ctx.fillStyle = S.bg;
  ctx.fillRect(0, 0, S.width, S.height);
  await drawFrame(ctx);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // 樹名太長時縮小字級以放進 maxWidth
  const name = entry.name ?? '';
  const nameSpec = { ...S.treeName };
  setFont(ctx, nameSpec);
  const nameW = ctx.measureText(name).width;
  if (nameW > nameSpec.maxWidth) nameSpec.size = Math.floor(nameSpec.size * nameSpec.maxWidth / nameW);

  // 先量文字區總高，再由下往上排：樹形圖拿剩下的上半部
  const tags = Array.isArray(entry.tags) ? entry.tags : [];
  const tagRows = tags.length ? layoutTags(ctx, tags) : [];
  const tagsH = tagRows.length ? S.tags.gapAbove + tagRows.length * S.tags.height + (tagRows.length - 1) * S.tags.gapY : 0;
  let noteLines = [];
  const note = withNote ? (entry.note ?? '').trim() : '';
  if (note) {
    setFont(ctx, S.note);
    noteLines = wrapText(ctx, note, S.note.maxWidth, S.note.maxLines);
  }
  const noteH = noteLines.length ? S.note.gapAbove + noteLines.length * S.note.lineHeight : 0;
  const zoneH = entry.zone ? S.zone.lineHeight : 0;
  const textH = S.title.lineHeight + S.subtitle.lineHeight + S.treeName.gapAbove + S.treeName.lineHeight
    + zoneH + S.date.lineHeight + tagsH + noteH;
  const textTop = S.textBottom - textH;

  // 上半：樹形圖置中、等比縮放（contain），底部貼著文字區上方
  const areaTop = S.tree.top;
  const areaH = Math.max(S.tree.minH, Math.min(S.tree.maxH, textTop - S.tree.gapBelow - areaTop));
  if (layers.length) {
    const box = visibleBounds(layers);
    const maxW = S.width - S.frame.inset * 2 - S.frame.width * 2;
    const scale = Math.min(areaH / box.h, maxW / box.w);
    const w = box.w * scale;
    const h = box.h * scale;
    const top = Math.max(areaTop, textTop - S.tree.gapBelow - h);
    // 只畫看得見的範圍；貓咪圖與樹形同座標，用同一個裁切範圍直接疊
    layers.forEach((img) => ctx.drawImage(img, box.x, box.y, box.w, box.h, cx - w / 2, top, w, h));
  }

  // 下半：由上往下排
  let y = textTop;
  const line = (spec, str, lineHeight) => {
    setFont(ctx, spec);
    ctx.fillStyle = spec.color;
    ctx.fillText(str, cx, y + lineHeight / 2);
    y += lineHeight;
  };
  drawTitle(ctx, y, tickImg);
  y += S.title.lineHeight;
  line(S.subtitle, END_TEXT.subtitle, S.subtitle.lineHeight);
  y += S.treeName.gapAbove;
  line(nameSpec, name, S.treeName.lineHeight);
  if (entry.zone) line(S.zone, entry.zone, S.zone.lineHeight);
  line(S.date, cardDate(entry.date), S.date.lineHeight);

  if (tagRows.length) {
    y += S.tags.gapAbove;
    setFont(ctx, S.tags);
    tagRows.forEach((row) => {
      let x = cx - row.w / 2;
      row.items.forEach((item) => {
        ctx.fillStyle = S.tags.bg;
        roundedRect(ctx, x, y, item.w, S.tags.height, S.tags.height / 2);
        ctx.fill();
        ctx.fillStyle = S.tags.color;
        ctx.fillText(item.text, x + item.w / 2, y + S.tags.height / 2);
        x += item.w + S.tags.gapX;
      });
      y += S.tags.height + S.tags.gapY;
    });
    y -= S.tags.gapY;
  }

  if (noteLines.length) {
    y += S.note.gapAbove;
    setFont(ctx, S.note);
    ctx.fillStyle = S.note.color;
    noteLines.forEach((l) => {
      ctx.fillText(l, cx, y + S.note.lineHeight / 2);
      y += S.note.lineHeight;
    });
  }

  setFont(ctx, S.url);
  ctx.fillStyle = S.url.color;
  ctx.fillText(SITE_URL, cx, S.url.y);

  await drawPaper(ctx);
}

function canvasToBlob(canvas) {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

// 下載圖片（不支援分享檔案時的備案）
function downloadFile(file) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/**
 * 預覽＋分享面板（S8、抱樹日記共用）
 * 圖卡與 PNG 檔在顯示時、勾選框切換時就先準備好；按「分享」時直接呼叫 navigator.share（iPhone 要在點擊後立刻呼叫）
 * 回傳 { el, show(entry) }
 */
export function createSharePanel({ closeLabel, onClose }) {
  const el = document.createElement('div');
  el.className = 'share-panel';

  const canvas = document.createElement('canvas');
  canvas.className = 'share-canvas';

  const noteRow = document.createElement('label');
  noteRow.className = 'share-note-row';
  const noteCheck = document.createElement('input');
  noteCheck.type = 'checkbox';
  const noteText = document.createElement('span');
  noteText.textContent = SHARE_TEXT.withNote;
  noteRow.append(noteCheck, noteText);

  const actions = document.createElement('div');
  actions.className = 'share-actions';
  const btnShare = document.createElement('button');
  btnShare.type = 'button';
  btnShare.className = 'share-btn share-btn-main';
  btnShare.dataset.icon = 'PaperPlane';
  const btnClose = document.createElement('button');
  btnClose.type = 'button';
  btnClose.className = 'share-btn';
  btnClose.textContent = closeLabel;
  actions.append(btnShare, btnClose);

  el.append(canvas, noteRow, actions);

  let entry = null;
  let file = null;   // 已準備好的 PNG 檔
  let token = 0;     // 避免舊的繪製結果蓋過新的

  async function render() {
    const mine = ++token;
    file = null;
    btnShare.disabled = true;
    btnShare.textContent = SHARE_TEXT.preparing;
    // 先等字型，再畫圖；之後按分享時就不用再等
    try { await document.fonts.load('40px "MarukoGothicCJKjp"'); await document.fonts.ready; } catch { /* 不支援就直接畫 */ }
    if (mine !== token) return;
    // 畫在暫時的 canvas 上，畫完才換到畫面上，避免預覽閃一下空白
    const work = document.createElement('canvas');
    await drawCard(work, entry, noteCheck.checked);
    if (mine !== token) return;
    canvas.width = work.width;
    canvas.height = work.height;
    canvas.getContext('2d').drawImage(work, 0, 0);
    const blob = await canvasToBlob(canvas);
    if (mine !== token || !blob) return;
    file = new File([blob], SHARE_TEXT.fileName(entry), { type: 'image/png' });
    btnShare.disabled = false;
    btnShare.textContent = SHARE_TEXT.share;
  }

  noteCheck.addEventListener('change', render);

  btnShare.addEventListener('click', () => {
    if (!file) return;
    const current = file;
    // 網址放在 text，不傳 url 欄位（避免 LINE 等 App 只留連結、不留圖片）
    const data = { files: [current], text: SHARE_TEXT.text(entry.name) };
    // 電腦（主要輸入不是觸控）直接下載：Windows 分享視窗接電腦版 LINE 不穩
    const isTouch = window.matchMedia('(pointer: coarse)').matches;
    if (isTouch && navigator.canShare && navigator.canShare(data)) {
      navigator.share(data).catch((err) => {
        if (err?.name !== 'AbortError') downloadFile(current); // 使用者取消不算錯誤
      });
    } else {
      downloadFile(current);
    }
  });

  btnClose.addEventListener('click', onClose);

  return {
    el,
    show(newEntry) {
      entry = newEntry;
      noteCheck.checked = false;
      noteRow.hidden = !(entry.note && entry.note.trim());
      render();
    },
  };
}
