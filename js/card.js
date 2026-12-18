// F11 分享圖卡：用 canvas 畫 1080×1350 PNG，並提供「預覽＋分享」面板（S8 與抱樹日記共用）
import { END_TEXT, SHARE_TEXT, SITE_URL, tagLabel } from './content.js';

/* ===== 圖卡版面數值（統一美編時只改這裡；座標單位是圖卡像素，文字一律置中） ===== */
export const CARD_STYLE = {
  width: 1080,
  height: 1350,
  fontFamily: '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif',
  bg: '#ebf1e4',
  frameColor: '#7fa36b',   // 外框顏色
  frameInset: 40,          // 外框離邊緣
  frameWidth: 6,
  frameRadius: 36,
  title:    { y: 190, size: 72, weight: 'bold', color: '#536a4d' },   // ☑ 今日成就：一個擁抱
  subtitle: { y: 275, size: 38, weight: 'normal', color: '#6f8768' }, // Achievement unlocked: one hug
  treeName: { y: 470, size: 120, weight: 'bold', color: '#3f5a3a', maxWidth: 900 },
  zone:     { y: 565, size: 46, weight: 'normal', color: '#536a4d' },
  date:     { y: 630, size: 40, weight: 'normal', color: '#6f8768' },
  tags: {
    startY: 700,           // 第一排 tag 的上緣
    size: 36,
    weight: 'normal',
    padX: 26,              // 膠囊左右內距
    height: 68,
    gapX: 16,
    gapY: 18,
    maxWidth: 880,         // 一排最寬
    bg: '#7fa36b',
    color: '#ffffff',
  },
  note: {
    gapAfterTags: 50,      // 離 tag 區下緣（沒有 tag 時離日期）
    size: 46,
    weight: 'normal',
    color: '#3f5a3a',
    maxWidth: 840,
    lineHeight: 62,
    maxLines: 3,
  },
  url: { y: 1275, size: 34, weight: 'normal', color: '#6f8768' },
};

const S = CARD_STYLE;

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

/**
 * 把圖卡畫在 canvas 上（同步）
 * entry：{ date, name, zone, tags, note }；舊紀錄沒有 tags 就不畫 tag 區
 * withNote：true 才畫短語
 */
export function drawCard(canvas, entry, withNote) {
  canvas.width = S.width;
  canvas.height = S.height;
  const ctx = canvas.getContext('2d');
  const cx = S.width / 2;
  ctx.clearRect(0, 0, S.width, S.height);

  ctx.fillStyle = S.bg;
  ctx.fillRect(0, 0, S.width, S.height);
  ctx.strokeStyle = S.frameColor;
  ctx.lineWidth = S.frameWidth;
  roundedRect(ctx, S.frameInset, S.frameInset, S.width - S.frameInset * 2, S.height - S.frameInset * 2, S.frameRadius);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const text = (spec, str, y) => {
    setFont(ctx, spec);
    ctx.fillStyle = spec.color;
    ctx.fillText(str, cx, y);
  };

  text(S.title, END_TEXT.title, S.title.y);
  text(S.subtitle, END_TEXT.subtitle, S.subtitle.y);

  // 樹名太長時縮小字級以放進 maxWidth
  const name = entry.name ?? '';
  const nameSpec = { ...S.treeName };
  setFont(ctx, nameSpec);
  const nameW = ctx.measureText(name).width;
  if (nameW > nameSpec.maxWidth) nameSpec.size = Math.floor(nameSpec.size * nameSpec.maxWidth / nameW);
  text(nameSpec, name, S.treeName.y);

  if (entry.zone) text(S.zone, entry.zone, S.zone.y);
  text(S.date, cardDate(entry.date), S.date.y);

  let bottom = S.date.y + S.date.size / 2; // 目前內容的下緣
  const tags = Array.isArray(entry.tags) ? entry.tags : [];
  if (tags.length) {
    const rows = layoutTags(ctx, tags);
    let y = S.tags.startY;
    setFont(ctx, S.tags);
    rows.forEach((row) => {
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
    bottom = y - S.tags.gapY;
  }

  const note = withNote ? (entry.note ?? '').trim() : '';
  if (note) {
    setFont(ctx, S.note);
    ctx.fillStyle = S.note.color;
    const lines = wrapText(ctx, note, S.note.maxWidth, S.note.maxLines);
    let y = bottom + S.note.gapAfterTags + S.note.lineHeight / 2;
    lines.forEach((line) => {
      ctx.fillText(line, cx, y);
      y += S.note.lineHeight;
    });
  }

  text(S.url, SITE_URL, S.url.y);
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
    // 先等字型，再同步畫圖；之後按分享時就不用再等
    try { await document.fonts.ready; } catch { /* 不支援就直接畫 */ }
    if (mine !== token) return;
    drawCard(canvas, entry, noteCheck.checked);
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
