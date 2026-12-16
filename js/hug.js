// S5 互動畫面（F6）；S6 擁抱（F7）
import { TREE_TEXT, REMIND_TEXT, HUG_TEXT, DATA_SOURCE } from './content.js';
import { getHugStats } from './api.js';
import { openBreath } from './breath.js';
import { loadImages, areLoaded, showLoading, hideLoading } from './loading.js';

/* ===== S6 擁抱動畫速度（每秒幾格，可微調）===== */
const HUG_SPEED = {
  treeFps: 2,   // 樹 tree-hug-01～02 循環
  introFps: 6,  // 小人 hug-01～05 播一次
  loopFps: 4,   // 小人 hug-06～08 循環到按「結束」
};
const HUG_FRAMES = {
  tree: ['tree-hug-01', 'tree-hug-02'].map((n) => `assets/trees/${n}.png`),
  intro: ['01', '02', '03', '04', '05'].map((n) => `assets/character/hug-${n}.png`),
  loop: ['06', '07', '08'].map((n) => `assets/character/hug-${n}.png`),
};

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
let currentPeople = null; // S5 算好的合抱人數，S6 沿用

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

// 沒有資料的欄位整行不加；listId：S5 用 tree-facts、S6 用 hug-facts
function fillList(rows, listId = 'tree-facts') {
  const list = $(listId);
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

// 抱樹小提醒：低級避雷、只提醒樹種、受保護老樹（S5、S6 共用）
function careNotes(tree) {
  const notes = [];
  if (tree.hazard === 'low') notes.push(TREE_TEXT.lowTip[tree.hazard_type]);
  if (tree.remind) notes.push(REMIND_TEXT[tree.name_zh]);
  if (tree.protected) notes.push(TREE_TEXT.protected);
  return notes.filter(Boolean);
}

// 樹高、樹圍、合抱（S5、S6 共用；合抱只在可以抱、且樹圍大於臂展時顯示）
function factRows(tree, people, canHug) {
  return [
    [TREE_TEXT.labels.height, tree.height_m && TREE_TEXT.height(tree.height_m)],
    [TREE_TEXT.labels.girth, tree.girth_cm && TREE_TEXT.girth(Math.round(tree.girth_cm))],
    [TREE_TEXT.labels.people, canHug && people > 1 && TREE_TEXT.people(people)],
  ];
}

function fillNotes(tree) {
  const high = tree.hazard === 'high';
  const notes = [];
  if (high) {
    notes.push(TREE_TEXT.highReason[tree.hazard_type]);
  } else {
    // 高級避雷樹不顯示老樹提醒（「輕柔碰觸」會和「不要觸摸」矛盾）
    notes.push(...careNotes(tree));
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
    ...factRows(tree, people, canHug),
    [TREE_TEXT.labels.distance, distanceM != null && TREE_TEXT.distance(distanceM)],
  ]);
  currentPeople = people;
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

/* ===== S6 擁抱（F7）===== */
// hugPhase：null＝不在 S6、'hugging'＝擁抱中、'asking'＝已按結束、詢問是否調息
let hugPhase = null;
let hugTree = null;
let treeTimer = null;
let personTimer = null;
let wakeLock = null;
let hugToken = 0; // 每次進入 S6 加 1；圖載完時用來確認還是同一次擁抱

// 擁抱動畫的所有格（所有樹共用）
const HUG_IMAGES = [...HUG_FRAMES.tree, ...HUG_FRAMES.intro, ...HUG_FRAMES.loop];

// 進入 S4 後由 main.js 呼叫：在背景預先載入，第一輪播放才不會閃
export function preloadHugImages() {
  loadImages(HUG_IMAGES);
}

// 樹與小人分開計時
function playHugAnimation() {
  stopHugAnimation();
  let treeIndex = 0;
  $('hug-tree').src = HUG_FRAMES.tree[0];
  treeTimer = setInterval(() => {
    treeIndex = (treeIndex + 1) % HUG_FRAMES.tree.length;
    $('hug-tree').src = HUG_FRAMES.tree[treeIndex];
  }, 1000 / HUG_SPEED.treeFps);

  // 小人：01～05 播一次，接著 06～08 循環
  let step = 0;
  const showNext = () => {
    const intro = step < HUG_FRAMES.intro.length;
    $('hug-person').src = intro
      ? HUG_FRAMES.intro[step]
      : HUG_FRAMES.loop[(step - HUG_FRAMES.intro.length) % HUG_FRAMES.loop.length];
    step += 1;
    personTimer = setTimeout(showNext, 1000 / (intro ? HUG_SPEED.introFps : HUG_SPEED.loopFps));
  };
  showNext();
}

function stopHugAnimation() {
  clearInterval(treeTimer);
  clearTimeout(personTimer);
  treeTimer = personTimer = null;
}

// 螢幕常亮：不支援或被拒絕時不報錯，擁抱照常進行
async function requestWakeLock() {
  try {
    const lock = await navigator.wakeLock?.request('screen');
    if (!lock) return;
    // 等待期間已經離開擁抱，就馬上放掉
    if (hugPhase !== 'hugging') lock.release().catch(() => {});
    else wakeLock = lock;
  } catch {
    // 省電模式、不支援等情況，靜靜略過
  }
}

function releaseWakeLock() {
  wakeLock?.release().catch(() => {});
  wakeLock = null;
}

// 切到別的 App 時瀏覽器會自動放掉常亮，回來時重新申請
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && hugPhase === 'hugging') requestWakeLock();
});

// 上方「樹名｜區域」、下方抱樹小提醒與樹木數據、隨機英文短句
function fillHugInfo(tree) {
  $('hug-title').textContent = tree.zone ? HUG_TEXT.title(tree.name_zh, tree.zone) : tree.name_zh;

  const box = $('hug-notes');
  box.replaceChildren();
  careNotes(tree).forEach((text) => {
    const p = document.createElement('p');
    p.textContent = text;
    box.append(p);
  });
  box.hidden = !box.hasChildNodes();

  // 能進到 S6 的樹都可以抱
  fillList(factRows(tree, currentPeople, true), 'hug-facts');
  $('hug-facts').hidden = !$('hug-facts').hasChildNodes();

  // 短句：每次進入隨機 1 句，重新觸發淡入
  const phrase = $('hug-phrase');
  phrase.textContent = HUG_TEXT.phrases[Math.floor(Math.random() * HUG_TEXT.phrases.length)];
  phrase.classList.remove('show');
  void phrase.offsetWidth;
  phrase.classList.add('show');
}

// 短句會碰到「結束」按鈕時往上推（下方色塊內容多時按鈕較高）；沒碰到就留在設定的位置
export function fitPhrase() {
  const phrase = $('hug-phrase');
  const end = $('btn-hug-end');
  if ($('s6').hidden || end.hidden) return;
  phrase.style.setProperty('--hug-phrase-lift', '0px');
  const gap = parseFloat(getComputedStyle($('s6')).getPropertyValue('--hug-phrase-gap')) || 0;
  const overlap = phrase.getBoundingClientRect().bottom - (end.getBoundingClientRect().top - gap);
  if (overlap > 0) phrase.style.setProperty('--hug-phrase-lift', `${-overlap}px`);
}

// 版面算好、手寫字體載入後各算一次；轉向或視窗改變時重算
function scheduleFitPhrase() {
  requestAnimationFrame(fitPhrase);
  document.fonts?.ready.then(fitPhrase);
}
window.addEventListener('resize', fitPhrase);

function startHug(tree) {
  if (!tree || hugPhase) return;
  hugTree = tree;
  hugPhase = 'hugging';
  fillHugInfo(tree);
  $('hug-ask').hidden = true;
  $('btn-hug-end').hidden = false;
  $('s6').hidden = false;
  scheduleFitPhrase();
  requestWakeLock();
  // 圖還沒載完：先蓋上載入畫面，載完才播放（期間返回手勢＝取消）
  if (areLoaded(HUG_IMAGES)) playHugAnimation();
  else {
    const token = ++hugToken;
    showLoading();
    loadImages(HUG_IMAGES).then(() => {
      if (token !== hugToken || hugPhase !== 'hugging') return;
      hideLoading();
      playHugAnimation();
    });
  }
  // 多一筆瀏覽紀錄：返回手勢＝取消擁抱、回到 S5
  history.pushState({ screen: 'hug' }, '');
  if (isDev) console.log('S6：開始擁抱', tree.id, tree.name_zh);
}

function stopHug() {
  stopHugAnimation();
  releaseWakeLock();
}

// 按「結束」＝完成一次擁抱（足跡、Supabase、日記之後由 F9 記錄）
function completeHug() {
  if (hugPhase !== 'hugging') return;
  stopHug();
  hugPhase = 'asking';
  $('btn-hug-end').hidden = true;
  $('hug-ask').hidden = false;
  if (isDev) console.log('S6：完成擁抱，詢問是否調息');
}

// 擁抱中用返回手勢＝取消，不算抱過：不留足跡、不寫 Supabase、不記日記
function cancelHug() {
  hugToken += 1; // 載入中取消：載完也不播放
  hideLoading();
  stopHug();
  hugPhase = null;
  hugTree = null;
  $('s6').hidden = true;
  if (isDev) console.log('S6：取消擁抱（不算抱過）');
}

// 詢問的選擇：'breath'＝好呀，一起呼吸；'skip'＝下次吧（含詢問時的返回手勢）
function answerBreath(choice) {
  if (hugPhase !== 'asking') return;
  const tree = hugTree;
  hugPhase = null;
  hugTree = null;
  if (isDev) console.log('S6：選擇', choice);

  $('s6').hidden = true;
  $('s5').hidden = true;
  // 調息：S7 沿用這一筆瀏覽紀錄，離開時由 breath.js 退回地圖
  if (choice === 'breath') {
    startBreath(tree);
    return;
  }

  // TODO F9：之後改成進入 S8；目前暫時回到地圖
  const depth = { hug: 2, tree: 1 }[history.state?.screen] ?? 0;
  if (depth) history.go(-depth);
  finishHug(tree);
}

// F8：調息；結束後（含中途結束）交給 finishHug
function startBreath(tree) {
  openBreath(tree, finishHug);
}

// F9：結束與記錄（尚未實作）；只有完成擁抱的樹才會傳到這裡
function finishHug(tree) {}

$('btn-hug-back').textContent = HUG_TEXT.back;
$('btn-hug-back').setAttribute('aria-label', HUG_TEXT.backLabel);
$('hug-data-source').textContent = DATA_SOURCE;
// 返回鍵＝返回手勢：擁抱中取消、詢問中視同「下次吧」（由 popstate 處理）
$('btn-hug-back').addEventListener('click', () => {
  if (hugPhase && history.state?.screen === 'hug') history.back();
});
$('btn-hug-end').textContent = HUG_TEXT.end;
$('hug-ask-text').textContent = HUG_TEXT.ask;
$('btn-breath-yes').textContent = HUG_TEXT.yes;
$('btn-breath-no').textContent = HUG_TEXT.no;
$('btn-hug-end').addEventListener('click', completeHug);
$('btn-breath-yes').addEventListener('click', () => answerBreath('breath'));
$('btn-breath-no').addEventListener('click', () => answerBreath('skip'));

// 開發用版面調整視窗：網址加 ?layout（或 ?dev&layout）
if (new URLSearchParams(location.search).has('layout')) {
  import('./dev-layout.js')
    .then((m) => { m.initLayoutPanel($('s6')); console.log('版面調整視窗已載入'); })
    .catch((err) => console.error('版面調整視窗載入失敗', err));
}

$('btn-back').textContent = TREE_TEXT.back;
$('btn-hug').textContent = TREE_TEXT.hug;
$('btn-hug').addEventListener('click', () => startHug(currentTree));
$('btn-back').addEventListener('click', () => {
  // 先關畫面，避免連點兩次時多退一頁
  if ($('s5').hidden) return;
  $('s5').hidden = true;
  if (history.state?.screen === 'tree') history.back();
});
window.addEventListener('popstate', () => {
  // 回到 S5 那一筆：擁抱中＝取消；詢問中＝視同「下次吧」
  if (hugPhase === 'hugging') cancelHug();
  else if (hugPhase === 'asking') answerBreath('skip');
  if (history.state?.screen !== 'tree') $('s5').hidden = true;
});
