// 選單、S9 抱樹日記、關於（F10）
// 瀏覽紀錄：選單 {screen:'menu'}、日記 {screen:'diary'}、關於 {screen:'about'}；返回手勢逐層關閉
import { MENU_TEXT, SHARE_TEXT } from './content.js';
import { createSharePanel } from './card.js';
import { getDiary, getSoundOn, setSoundOn } from './storage.js';

const $ = (id) => document.getElementById(id);
const MENU_SCREENS = ['menu', 'diary', 'about', 'share'];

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
}

function openScreen(name) {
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

function updateSoundLabel() {
  $('menu-sound').textContent = getSoundOn() ? MENU_TEXT.soundOn : MENU_TEXT.soundOff;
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
      const name = document.createElement('span');
      name.className = 'diary-tree';
      name.textContent = entry.name ?? '';
      item.append(name);
      if (entry.zone) {
        const zone = document.createElement('span');
        zone.className = 'diary-zone';
        zone.textContent = entry.zone;
        item.append(zone);
      }
      if (entry.note) {
        const phrase = document.createElement('p');
        phrase.className = 'diary-phrase';
        phrase.textContent = entry.note; // 用 textContent，不當 HTML
        item.append(phrase);
      }
      const share = document.createElement('button');
      share.type = 'button';
      share.className = 'diary-share';
      share.textContent = SHARE_TEXT.share;
      share.addEventListener('click', () => openShare(entry));
      item.append(share);
      list.append(item);
    });
  });
}

// ===== 初始化文案與事件 =====
$('btn-menu').textContent = MENU_TEXT.button;
$('menu-title').textContent = MENU_TEXT.title;
$('menu-diary').textContent = MENU_TEXT.diary;
$('menu-about').textContent = MENU_TEXT.about;
$('menu-close').textContent = MENU_TEXT.close;
$('diary-back').textContent = MENU_TEXT.back;
$('diary-title').textContent = MENU_TEXT.diaryTitle;
$('diary-note').textContent = MENU_TEXT.diaryNote;
$('about-back').textContent = MENU_TEXT.back;
$('about-title').textContent = MENU_TEXT.aboutTitle;
MENU_TEXT.aboutLines.forEach((line) => {
  const p = document.createElement('p');
  p.textContent = line;
  $('about-lines').append(p);
});
updateSoundLabel();

$('btn-menu').addEventListener('click', () => openScreen('menu'));
$('menu-diary').addEventListener('click', () => openScreen('diary'));
$('menu-about').addEventListener('click', () => openScreen('about'));
$('menu-sound').addEventListener('click', () => {
  setSoundOn(!getSoundOn());
  updateSoundLabel();
});
[ 'menu-close', 'diary-back', 'about-back' ].forEach((id) => {
  $(id).addEventListener('click', () => history.back());
});

window.addEventListener('popstate', syncScreens);

// 重新整理後瀏覽紀錄可能還留著選單狀態，清掉避免回到空白畫面
if (MENU_SCREENS.includes(history.state?.screen)) history.replaceState(null, '');
