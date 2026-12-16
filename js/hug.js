// S5 互動畫面（F6）；S6 擁抱（F7）之後也放這裡
import { TREE_TEXT, REMIND_TEXT } from './content.js';
import { getHugStats } from './api.js';

/* ===== 樹種對應樹形（SPEC 第 9 節）；名單以外都是闊葉 ===== */
const SHAPE_SPECIES = {
  banyan: ['正榕', '垂榕', '大葉雀榕', '印度橡膠樹', '闊葉榕', '圓果榕', '島榕'],
  conifer: ['龍柏', '羅漢松', '肯氏南洋杉', '小葉南洋杉', '側柏', '木麻黃', '臺灣肖楠', '濕地松'],
  palm: ['蒲葵', '薩里巴斯蒲葵', '臺灣海棗', '岩海棗', '叢立孔雀椰子', '旅人蕉', '大王椰子', '亞歷山大椰子', '公主椰子'],
};
const IMAGE_DIR = 'assets/trees/';
const IMAGE_EXT = '.png'; // 之後轉成 WebP 時改這裡

const isDev = new URLSearchParams(location.search).has('dev');
const $ = (id) => document.getElementById(id);
let currentTree = null;

function shapeOf(name) {
  return Object.keys(SHAPE_SPECIES).find((k) => SHAPE_SPECIES[k].includes(name)) ?? 'broadleaf';
}

// 合抱人數＝樹圍 ÷ 臂展，無條件進位；缺樹圍時回傳 null
function peopleNeeded(girthCm, armSpanCm) {
  return girthCm > 0 ? Math.ceil(girthCm / armSpanCm) : null;
}

// 棕櫚類不分粗細；其他依合抱人數分細／粗，缺樹圍用細
function imageFor(tree, people) {
  const shape = shapeOf(tree.name_zh);
  const size = shape === 'palm' ? '' : (people ?? 1) >= 2 ? '-thick' : '-thin';
  return `${IMAGE_DIR}tree-${shape}${size}${IMAGE_EXT}`;
}

function setText(id, text) {
  const el = $(id);
  el.textContent = text ?? '';
  el.hidden = !text;
}

// 沒有資料的欄位整行不加
function fillList(rows) {
  const list = $('tree-facts');
  list.replaceChildren();
  rows.filter(([, value]) => value).forEach(([label, value]) => {
    const row = document.createElement('div');
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = label;
    dd.textContent = value;
    row.append(dt, dd);
    list.append(row);
  });
}

function fillNotes(tree) {
  const high = tree.hazard === 'high';
  const notes = [];
  if (high) {
    notes.push(TREE_TEXT.highReason[tree.hazard_type]);
  } else {
    if (tree.hazard === 'low') notes.push(TREE_TEXT.lowTip[tree.hazard_type]);
    if (tree.remind) notes.push(REMIND_TEXT[tree.name_zh]);
    // 高級避雷樹不顯示老樹提醒（「輕柔碰觸」會和「不要觸摸」矛盾）
    if (tree.protected) notes.push(TREE_TEXT.protected);
    if (tree.recommendable === false) notes.push(TREE_TEXT.unreachable);
  }

  const box = $('tree-notes');
  box.replaceChildren();
  if (high) {
    const title = document.createElement('h3');
    title.textContent = TREE_TEXT.highTitle;
    box.append(title);
  }
  notes.filter(Boolean).forEach((text) => {
    const p = document.createElement('p');
    p.textContent = text;
    box.append(p);
  });
  box.hidden = !box.hasChildNodes();
  box.classList.toggle('high', high);
}

async function fillStats(tree) {
  setText('tree-hug-count', '');
  $('tree-tags').replaceChildren();
  $('tree-tags').hidden = true;

  const stats = await getHugStats(tree.id).catch(() => null);
  // 等待期間已經換了一棵樹就不填
  if (!stats || currentTree !== tree) return;
  setText('tree-hug-count', TREE_TEXT.hugCount(stats.count));
  stats.topTags.slice(0, 3).forEach((tag) => {
    const li = document.createElement('li');
    li.textContent = tag;
    $('tree-tags').append(li);
  });
  $('tree-tags').hidden = stats.topTags.length === 0;
}

/**
 * 進入 S5。S5 是蓋在地圖上面，地圖本身不隱藏，返回時位置、推薦、縮放都保留
 * @param {Object} tree trees.json 的一筆
 * @param {{distanceM:number|null, armSpan:number}} info distanceM 為 null＝還沒設定位置
 */
export function openTreeScreen(tree, { distanceM, armSpan }) {
  currentTree = tree;
  const canHug = tree.hazard !== 'high' && tree.recommendable !== false;
  const people = peopleNeeded(tree.girth_cm, armSpan);

  const img = $('tree-image');
  img.src = imageFor(tree, people);
  img.alt = tree.name_zh;
  img.classList.toggle('gray', tree.hazard === 'high');
  if (isDev) console.log('S5：', tree.id, tree.name_zh, img.getAttribute('src'));

  $('btn-hug').hidden = !canHug;
  setText('tree-name-zh', tree.name_zh);
  setText('tree-name-en', tree.name_en);
  setText('tree-name-sci', tree.name_sci);
  fillList([
    [TREE_TEXT.labels.height, tree.height_m && TREE_TEXT.height(tree.height_m)],
    [TREE_TEXT.labels.girth, tree.girth_cm && TREE_TEXT.girth(Math.round(tree.girth_cm))],
    // 可以抱、且樹圍大於臂展才顯示合抱人數
    [TREE_TEXT.labels.people, canHug && people > 1 && TREE_TEXT.people(people)],
    [TREE_TEXT.labels.distance, distanceM != null && TREE_TEXT.distance(distanceM)],
  ]);
  fillNotes(tree);
  // 不能抱的樹沒有抱過次數與 tag
  if (canHug) fillStats(tree);
  else {
    setText('tree-hug-count', '');
    $('tree-tags').hidden = true;
  }

  $('s5').hidden = false;
  $('tree-info').scrollTop = 0;
  // 多一筆瀏覽紀錄，手機的返回手勢會回到地圖而不是離開網頁
  if (history.state?.screen !== 'tree') history.pushState({ screen: 'tree' }, '');
}

// F7：擁抱（尚未實作）
function startHug(tree) {}

$('btn-back').textContent = TREE_TEXT.back;
$('btn-hug').textContent = TREE_TEXT.hug;
$('btn-hug').addEventListener('click', () => startHug(currentTree));
$('btn-back').addEventListener('click', () => {
  // 先關畫面，避免連點兩次時多退一頁
  if ($('s5').hidden) return;
  $('s5').hidden = true;
  if (history.state?.screen === 'tree') history.back();
});
window.addEventListener('popstate', () => { $('s5').hidden = true; });
