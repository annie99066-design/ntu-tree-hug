// 選單、S9 抱樹日記、關於（F10）
// 瀏覽紀錄：選單 {screen:'menu'}、日記 {screen:'diary'}、關於 {screen:'about'}；返回手勢逐層關閉
// 重看說明 {screen:'guide'}、修改臂展 {screen:'armspan'}：畫面由 guide.js 開關
import { MENU_TEXT, SHARE_TEXT, RECORDS_TEXT, tagLabel } from './content.js';
import { openGuideFromMenu, openArmSpanFromMenu } from './guide.js';
import { createSharePanel } from './card.js';
import { getDiary, getSoundOn, setSoundOn, getAmbientOn, setAmbientOn, getForestOn, setForestOn } from './storage.js';
import { refreshForest } from './forest.js';
import { hasTree, focusTree } from './map.js';
import { getThemeModeSetting, setThemeModeSetting } from './theme.js';

const $ = (id) => document.getElementById(id);
// guide、armspan 蓋在選單上面，返回後露出選單
const MENU_SCREENS = ['menu', 'diary', 'about', 'share', 'guide', 'armspan'];

// 日記某一筆的圖卡預覽（F11）；「關閉」＝返回手勢，回到日記
const sharePanel = createSharePanel({ closeLabel: SHARE_TEXT.close, onClose: () => history.back() });
$('share').append(sharePanel.el);

// 依目前瀏覽紀錄顯示對應畫面（日記、關於蓋在選單上面，返回後露出選單）
function syncScreens() {
  const screen = history.state?.screen;
  $('menu').hidden = !MENU_SCREENS.includes(screen);
  $('s9').hidden = screen !== 'diary' && screen !== 'share';
  $('share').hidden = screen !== 'share';
  $('about').hidden = screen !== 'about';
  if (screen === 'menu') updateSoundLabel();
  // 已退回地圖（選單、日記都關了）：移到要看的那棵樹
  if (pendingFocusId !== null && !MENU_SCREENS.includes(screen)) {
    const id = pendingFocusId;
    pendingFocusId = null;
    focusTree(id);
  }
}

// 日記頁頂端的短暫提示
function showDiaryMsg(text) {
  const el = $('diary-msg');
  el.textContent = text;
  el.hidden = false;
  clearTimeout(msgTimer);
  msgTimer = setTimeout(() => { el.hidden = true; }, 2500);
}

// 點一筆日記的文字：關閉日記與選單，地圖移到那棵樹
function jumpToTree(entry) {
  if (pendingFocusId !== null || history.state?.screen !== 'diary') return; // 已在跳轉中，避免連點多退頁
  if (!hasTree(entry.treeId)) {
    showDiaryMsg(MENU_TEXT.treeNotFound);
    return;
  }
  pendingFocusId = entry.treeId;
  history.go(-2); // 日記 → 選單 → 地圖
}

// 從日記跳到地圖：history.go(-2) 退回地圖那一筆，popstate 到了再移動地圖
let pendingFocusId = null;
let msgTimer = null;

function openScreen(name) {
  pendingFocusId = null;
  history.pushState({ screen: name }, '');
  if (name === 'diary') renderDiary();
  syncScreens();
}

// 打開某一筆日記的圖卡預覽
function openShare(entry) {
  history.pushState({ screen: 'share' }, '');
  syncScreens();
  sharePanel.show(entry);
}

// 外觀三段式（目前選項填色）與三個聲音開關（關＝變暗＋斜線）
function updateSoundLabel() {
  const mode = getThemeModeSetting();
  $('menu-theme').querySelectorAll('button').forEach((b) => {
    b.setAttribute('aria-checked', String(b.dataset.mode === mode));
  });
  $('menu-sound').setAttribute('aria-pressed', String(getSoundOn()));
  $('menu-ambient').setAttribute('aria-pressed', String(getAmbientOn()));
  $('menu-forest').setAttribute('aria-pressed', String(getForestOn()));
}

// 'YYYY-MM-DD' → 'M/D'；不是今年才加年份
function dateLabel(date) {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(date ?? '');
  if (!m) return String(date ?? '');
  const md = `${Number(m[2])}/${Number(m[3])}`;
  return Number(m[1]) === new Date().getFullYear() ? md : `${m[1]}/${md}`;
}

// 新到舊：陣列是依寫入順序存的，所以倒過來；同一天歸在同一個日期小標題底下
function renderDiary() {
  const list = $('diary-list');
  list.replaceChildren();
  const entries = getDiary().slice().reverse();
  if (entries.length === 0) {
    const p = document.createElement('p');
    p.className = 'diary-empty';
    p.textContent = MENU_TEXT.diaryEmpty;
    list.append(p);
    return;
  }
  const groups = new Map();
  entries.forEach((entry) => {
    if (!groups.has(entry.date)) groups.set(entry.date, []);
    groups.get(entry.date).push(entry);
  });
  groups.forEach((items, date) => {
    const h = document.createElement('h3');
    h.className = 'diary-date';
    h.textContent = dateLabel(date);
    list.append(h);
    items.forEach((entry) => {
      const item = document.createElement('div');
      item.className = 'diary-item';
      // 文字區可點（跳到地圖）；「分享」按鈕在它外面，不會觸發跳轉
      const body = document.createElement('div');
      body.className = 'diary-body';
      body.setAttribute('role', 'button');
      body.tabIndex = 0;
      body.addEventListener('click', () => jumpToTree(entry));
      body.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); jumpToTree(entry); }
      });
      item.append(body);
      const name = document.createElement('span');
      name.className = 'diary-tree';
      name.textContent = entry.name ?? '';
      body.append(name);
      if (entry.zone) {
        const zone = document.createElement('span');
        zone.className = 'diary-zone';
        zone.textContent = entry.zone;
        body.append(zone);
      }
      // 勾選過的 tags（顯示時加 #）；舊紀錄沒有 tags 就不顯示
      if (Array.isArray(entry.tags) && entry.tags.length) {
        const tags = document.createElement('div');
        tags.className = 'diary-tags';
        entry.tags.forEach((tag) => {
          const chip = document.createElement('span');
          chip.textContent = tagLabel(tag);
          tags.append(chip);
        });
        body.append(tags);
      }
      if (entry.note) {
        const phrase = document.createElement('p');
        phrase.className = 'diary-phrase';
        phrase.textContent = entry.note; // 用 textContent，不當 HTML
        body.append(phrase);
      }
      const share = document.createElement('button');
      share.type = 'button';
      share.className = 'diary-share';
      share.textContent = SHARE_TEXT.share;
      share.dataset.icon = 'PaperPlane';
      share.addEventListener('click', () => openShare(entry));
      item.append(share);
      list.append(item);
    });
  });
}

// ===== 初始化文案與事件 =====
$('btn-menu').setAttribute('aria-label', MENU_TEXT.button); // 只有圖示（Book_Closed）
$('menu-title').textContent = MENU_TEXT.title;
$('menu-guide').textContent = MENU_TEXT.guide;
$('menu-armspan').textContent = MENU_TEXT.armSpan;
$('menu-diary').textContent = MENU_TEXT.diary;
$('menu-about').textContent = MENU_TEXT.about;
$('menu-close').setAttribute('aria-label', MENU_TEXT.closeLabel);
$('menu-theme-label').textContent = MENU_TEXT.themeLabel;
$('menu-theme').querySelectorAll('button').forEach((b) => { b.textContent = MENU_TEXT.theme[b.dataset.mode]; });
$('menu-sound-label').textContent = MENU_TEXT.soundLabel;
$('menu-sound').textContent = MENU_TEXT.chime;
$('menu-ambient').textContent = MENU_TEXT.wind;
$('menu-forest').textContent = MENU_TEXT.forest;
$('diary-back').setAttribute('aria-label', MENU_TEXT.back); // 只有圖示（Arrow_Left_01）
$('diary-title').textContent = MENU_TEXT.diaryTitle;
$('diary-note').textContent = MENU_TEXT.diaryNote;
$('about-back').setAttribute('aria-label', MENU_TEXT.back);
$('about-title').textContent = MENU_TEXT.aboutTitle;
// 關於：紀錄放哪（同 S2 面板）＋資料來源
const recordsTitle = document.createElement('h3');
recordsTitle.className = 'about-subtitle';
recordsTitle.textContent = RECORDS_TEXT.title;
$('about-lines').append(recordsTitle);
[...RECORDS_TEXT.lines, ...MENU_TEXT.aboutLines].forEach((line) => {
  const p = document.createElement('p');
  p.textContent = line;
  $('about-lines').append(p);
});
updateSoundLabel();

$('btn-menu').addEventListener('click', () => openScreen('menu'));
$('menu-guide').addEventListener('click', () => {
  openScreen('guide');
  openGuideFromMenu();
});
$('menu-armspan').addEventListener('click', () => {
  openScreen('armspan');
  openArmSpanFromMenu();
});
$('menu-diary').addEventListener('click', () => openScreen('diary'));
$('menu-about').addEventListener('click', () => openScreen('about'));
$('menu-sound').addEventListener('click', () => {
  setSoundOn(!getSoundOn());
  updateSoundLabel();
});
$('menu-ambient').addEventListener('click', () => {
  setAmbientOn(!getAmbientOn());
  updateSoundLabel();
});
$('menu-forest').addEventListener('click', () => {
  setForestOn(!getForestOn());
  refreshForest();
  updateSoundLabel();
});
// 外觀三段式：直接選自動／白天／夜晚（設定存 localStorage，畫面立即更新）
$('menu-theme').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-mode]');
  if (!btn) return;
  setThemeModeSetting(btn.dataset.mode);
  updateSoundLabel();
});
[ 'menu-close', 'diary-back', 'about-back' ].forEach((id) => {
  $(id).addEventListener('click', () => history.back());
});

window.addEventListener('popstate', syncScreens);

// 重新整理後瀏覽紀錄可能還留著選單狀態，清掉避免回到空白畫面
if ([...MENU_SCREENS, 'records'].includes(history.state?.screen)) history.replaceState(null, '');
