// 圖示（SPEC 第 9 節）：CoMiGo 圖示（CC0）當遮罩，顏色跟著文字色（白天深綠、夜晚金色，跟著主題自動換）
// 用法：元素加 data-icon="Hand"（檔名不含副檔名），圖示會畫在文字前面；動態新增的元素也會自動套用
// 手繪檔優先：把同用途的手繪圖放進 assets/icons/（透明背景 PNG），再把檔名（不含 .png）加進下面的 HAND_DRAWN
//   （不逐一探測檔案是否存在，避免 Console 出現 404 紅字）

/* ===== 設定 ===== */
const SVG_DIR = 'assets/vendor/comigo-icons/SVG_Black/';
const HAND_DIR = 'assets/icons/';
// 已經有手繪檔的圖示名稱（SPEC 對應表的名稱，如 'Hand'）；手繪檔檔名＝名稱.png，例如 assets/icons/Hand.png
const HAND_DRAWN = [];

// 自訂屬性裡的 url() 會以「用到它的樣式表」（css/）為基準，所以要先換成完整網址，不然會找成 css/assets/...
const fullUrl = (path) => new URL(path, document.baseURI).href;

function applyIcon(el) {
  const name = el.dataset.icon;
  if (!name || el.classList.contains('has-icon')) return;
  el.classList.add('has-icon');
  if (HAND_DRAWN.includes(name)) {
    el.classList.add('icon-hand');
    el.style.setProperty('--icon', `url("${fullUrl(`${HAND_DIR}${name}.webp`)}")`);
  } else {
    el.style.setProperty('--icon', `url("${fullUrl(`${SVG_DIR}${name}.svg`)}")`);
  }
}

function scan(root) {
  if (root.dataset?.icon) applyIcon(root);
  root.querySelectorAll?.('[data-icon]').forEach(applyIcon);
}

export function initIcons() {
  scan(document.body);
  new MutationObserver((records) => {
    records.forEach((rec) => rec.addedNodes.forEach((node) => {
      if (node.nodeType === 1) scan(node);
    }));
  }).observe(document.body, { childList: true, subtree: true });
}
