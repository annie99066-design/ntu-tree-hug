// S8 結束（F9）：選 tag、寫短語、送出後回到 S4
import { END_TEXT, HUG_TAGS, tagLabel } from './content.js';
import { addFootprint, addDiary, addPending, setPendingTags } from './storage.js';
import { flushPending } from './api.js';
import { markFootprint } from './map.js';

const NOTE_MAX = 30;
const isDev = new URLSearchParams(location.search).has('dev');
const $ = (id) => document.getElementById(id);

let endTree = null;
let pendingKey = null; // 這次擁抱在本機佇列的那一筆
let endDepth = 0;      // S8 這一筆瀏覽紀錄離地圖那一筆有幾步

// 本地日期 YYYY-MM-DD
function today() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function selectedTags() {
  return [...$('end-tags').querySelectorAll('button[aria-pressed="true"]')].map((b) => b.dataset.tag);
}

function resetForm() {
  $('end-tags').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', 'false'));
  $('end-note').value = '';
}

/**
 * 進入 S8：只有完成擁抱的樹才會到這裡（S6「下次吧」或 S7 離開後）
 * 進入的當下就記足跡，並先在本機佇列放一筆（tags 為空），直接關掉網頁下次也會補送
 */
export function openEnd(tree) {
  if (!tree || endTree) return;
  endTree = tree;
  addFootprint(tree.id);
  markFootprint(tree.id);
  pendingKey = addPending(tree.id);
  resetForm();

  // 瀏覽紀錄：S5／S6／S7 那一筆改成 S8，返回手勢＝送出
  const screen = history.state?.screen;
  endDepth = { hug: 2, breath: 2, tree: 1 }[screen];
  if (endDepth) {
    history.replaceState({ screen: 'end' }, '');
  } else {
    history.pushState({ screen: 'end' }, '');
    endDepth = 1;
  }

  $('s8').hidden = false;
  $('s8').scrollTop = 0;
  if (isDev) console.log('S8：', tree.id, tree.name_zh);
}

// 送出（按鈕或返回手勢）：補上 tags、寫日記、補送佇列，回到 S4
// stepsBack：還要退幾步才回到地圖那一筆
function submitEnd(stepsBack) {
  if (!endTree) return;
  const tree = endTree;
  const key = pendingKey;
  endTree = null;
  pendingKey = null;

  const tags = selectedTags();
  setPendingTags(key, tags);
  addDiary({
    date: today(),
    treeId: tree.id,
    name: tree.name_zh,
    zone: tree.zone ?? '',
    note: $('end-note').value.trim().slice(0, NOTE_MAX),
  });
  // 不等網路，直接回地圖；失敗的留在佇列，下次開啟網頁再補送
  flushPending();

  $('s8').hidden = true;
  if (stepsBack > 0) history.go(-stepsBack);
  if (isDev) console.log('S8：送出', tree.id, tags);
}

// ===== 初始化文案與事件 =====
$('end-title').textContent = END_TEXT.title;
$('end-subtitle').textContent = END_TEXT.subtitle;
$('end-tags-title').textContent = END_TEXT.tagsTitle;
$('end-note-label').textContent = END_TEXT.noteLabel;
$('end-note').placeholder = END_TEXT.notePlaceholder;
$('btn-end-submit').textContent = END_TEXT.submit;

HUG_TAGS.forEach((tag) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.dataset.tag = tag;
  btn.textContent = tagLabel(tag);
  btn.setAttribute('aria-pressed', 'false');
  btn.addEventListener('click', () => {
    btn.setAttribute('aria-pressed', btn.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
  });
  $('end-tags').append(btn);
});

$('btn-end-submit').addEventListener('click', () => submitEnd(endDepth));

window.addEventListener('popstate', () => {
  // 還在 S8 那一筆＝剛由 S6／S7 的返回手勢轉進來，不是在 S8 按返回
  if (!endTree || history.state?.screen === 'end') return;
  // 返回手勢已退一步，剩下的再退
  submitEnd(endDepth - 1);
});
