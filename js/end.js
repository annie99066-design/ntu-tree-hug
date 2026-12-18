// S8 結束（F9）：選 tag、寫短語、送出後回到 S4
import { END_TEXT, HUG_TAGS, SHARE_TEXT, tagLabel } from './content.js';
import { createSharePanel } from './card.js';
import { addFootprint, addDiary, getDiary, addPending, setPendingTags } from './storage.js';
import { flushPending } from './api.js';
import { markFootprint } from './map.js';

const NOTE_MAX = 30;
const isDev = new URLSearchParams(location.search).has('dev');
const $ = (id) => document.getElementById(id);

let endTree = null;
let pendingKey = null; // 這次擁抱在本機佇列的那一筆
let endDepth = 0;      // S8 這一筆瀏覽紀錄離地圖那一筆有幾步
let previewing = false; // 已送出，正在看圖卡預覽（F11）

// 圖卡預覽與分享面板；「回地圖」＝離開 S8
const sharePanel = createSharePanel({
  closeLabel: SHARE_TEXT.backToMap,
  onClose: () => finishEnd(endDepth),
});
// 第一次送出日記時的小提示（F2），放在圖卡預覽上方
const firstDiaryMsg = document.createElement('p');
firstDiaryMsg.className = 'diary-msg end-first-diary';
firstDiaryMsg.textContent = END_TEXT.firstDiary;
firstDiaryMsg.hidden = true;
$('end-preview').append(firstDiaryMsg, sharePanel.el);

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
  if (!tree || endTree || previewing) return;
  endTree = tree;
  addFootprint(tree.id);
  markFootprint(tree.id);
  pendingKey = addPending(tree.id);
  resetForm();
  $('end-form').hidden = false;
  $('end-preview').hidden = true;
  replayCheck();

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

// 送出：補上 tags、寫日記、補送佇列；回傳這次的紀錄（給圖卡用）
function saveEnd() {
  const tree = endTree;
  const key = pendingKey;
  endTree = null;
  pendingKey = null;

  const tags = selectedTags();
  setPendingTags(key, tags);
  const entry = {
    date: today(),
    treeId: tree.id,
    name: tree.name_zh,
    zone: tree.zone ?? '',
    note: $('end-note').value.trim().slice(0, NOTE_MAX),
    tags,
  };
  // 日記原本是空的＝第一篇，預覽時顯示一次提示
  firstDiaryMsg.hidden = getDiary().length > 0;
  addDiary(entry);
  // 不等網路；失敗的留在佇列，下次開啟網頁再補送
  flushPending();
  if (isDev) console.log('S8：送出', tree.id, tags);
  return entry;
}

// 離開 S8 回到地圖；stepsBack：還要退幾步才回到地圖那一筆
function finishEnd(stepsBack) {
  previewing = false;
  $('s8').hidden = true;
  if (stepsBack > 0) history.go(-stepsBack);
}

// 按「送出」：存好之後顯示圖卡預覽，不直接回地圖
function submitAndPreview() {
  if (!endTree) return;
  const entry = saveEnd();
  previewing = true;
  $('end-form').hidden = true;
  $('end-preview').hidden = false;
  $('s8').scrollTop = 0;
  sharePanel.show(entry);
}

// ===== 初始化文案與事件 =====
// 標題：☐ 先出現，勾勾由左到右畫出來（和開場的今日事項呼應）；每次進 S8 重播
$('end-title').innerHTML = '<span class="end-check"><span class="end-tick"></span></span><span class="end-title-text"></span>';
$('end-title').querySelector('.end-title-text').textContent = END_TEXT.title.replace(/^☑\s*/, '');

function replayCheck() {
  const el = $('end-title').querySelector('.end-check');
  el.classList.remove('draw');
  void el.offsetWidth; // 強制重算，動畫才會重播
  el.classList.add('draw');
}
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

$('btn-end-submit').addEventListener('click', submitAndPreview);

window.addEventListener('popstate', () => {
  // 還在 S8 那一筆＝剛由 S6／S7 的返回手勢轉進來，不是在 S8 按返回
  if (history.state?.screen === 'end') return;
  // 返回手勢已退一步，剩下的再退
  if (endTree) {
    saveEnd(); // 填寫中按返回＝送出並直接回地圖
    finishEnd(endDepth - 1);
  } else if (previewing) {
    finishEnd(endDepth - 1); // 預覽中按返回＝回地圖
  }
});
