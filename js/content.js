// 所有文案、提示語、tag 集中在這裡

export const DATA_SOURCE = '資料來源：國立臺灣大學樹語系統';

// 載入畫面（開場前、擁抱圖還沒載完時）
export const LOADING_TEXT = '載入中…';

// S1 開場動畫結尾的待辦清單（F1）
export const INTRO_TEXT = {
  todo: '☐ 今日事項：一個抱抱',
  todoEn: "Today's to-do: one hug, be silly",
  hint: '點一下繼續 · tap to continue',
  // 第一次：葉子停留後先出第 1 句字幕（F1），點一下進 S2
  caption: '一片葉子輕輕落在你頭上——\n或許，祂在等待一個抱抱？',
  captionEn: 'A leaf landed on you.\nPerhaps someone is waiting for a hug?',
};

// S2 第一次進入的說明（F2，待辦筆記本風格）；第 2–4 頁
export const GUIDE_TEXT = {
  tapHint: '點一下 · tap',
  dotLabel: (n) => `第 ${n} 頁`, // 小圓點的無障礙名稱（畫面上不顯示）
  back: '返回',           // 從選單重看時，最後一頁的按鈕
  skip: 'skip',           // 第二次以後 S2 右上角（第一次與選單重看沒有）
  recordsBtn: '紀錄放哪？',
  page2: '期末有點瘋？跟人 free hug 要勇氣，但 tree hug，只要你走過去。',
  page2En: 'Free hugs take courage. Tree hugs just take a walk.',
  page3Title: 'a tree hug？',
  // 四種抱法：目前用 CoMiGo 圖示（依主題染色）；之後有手繪檔，放進 assets/guide/ 並把 hand 改成 true 就改用手繪
  poses: [
    { icon: 'Hand', src: 'assets/guide/pose-arms.webp', hand: false, label: '張開雙臂' },
    { icon: 'Pillow', src: 'assets/guide/pose-back.webp', hand: false, label: '背靠著坐' },
    { icon: 'Skill_16', src: 'assets/guide/pose-palm.webp', hand: false, label: '手掌貼著樹皮' },
    { icon: 'Eye_Open', src: 'assets/guide/pose-look.webp', hand: false, label: '站在樹旁欣賞' },
  ],
  page3Foot: '輕輕的，不搖、不爬就好。',
  // 「地圖上的樹」頁（Puck 頁前面）：icons＝疊在一起的樹圖（assets/trees/ 檔名，不含 .png）；一般樹加上鬍子／愛心疊圖
  mapTreesTitle: 'the trees~', // 英文標題，用 .guide-en 的 Gochi Hand（中文字 Gochi Hand 沒有，會退回系統字型）
  mapTrees: [
    { icons: ['tree-recommend'], text: '貓耳朵的樹，是為你挑的' },
    { icons: ['tree-normal'], text: '一般的樹，可以抱' },
    { icons: ['tree-low'], text: '有點小麻煩的樹（尖刺、蟲蟻），點開看提醒' },
    { icons: ['tree-high'], text: '打叉叉的樹不能碰' },
    { icons: ['tree-normal', 'tree-protected'], text: '長鬍子的老樹，輕輕碰就好' },
    { icons: ['tree-normal', 'tree-footprint'], text: '有愛心的樹，是你抱過的' },
  ],
  page4Quote: 'Lord, what fools these mortals be!',
  page4Source: '——Puck《仲夏夜之夢》',
  page4: '今天，就當個傻傻的凡人吧。',
};

// 紀錄放在哪（F2）：S2「紀錄放哪？」面板與「關於」頁共用
export const RECORDS_TEXT = {
  title: '紀錄放哪？',
  close: '關閉',
  lines: [
    '足跡與抱樹日記只存在這支手機的這個瀏覽器；請用一般模式開啟，無痕模式關掉分頁就會消失。',
    '換瀏覽器或裝置、清除瀏覽器資料都會看不到；從 LINE 裡打開的紀錄和 Safari／Chrome 不互通。',
    'iPhone 建議「加入主畫面」，避免 Safari 太久沒開時自動清除資料。',
    '抱過次數與 tag 是匿名送到後端，大家都看得到；短語只存在自己的手機。',
  ],
};

// S3 臂展設定（F3）
export const ARMSPAN_TEXT = {
  title: '你的臂展有多長？',
  titleEn: 'How wide is your hug?',
  desc: '張開雙臂，兩手指尖的距離大約等於身高。不確定的話，就填身高。我們會幫你挑一棵抱得剛剛好的樹。',
  value: (cm) => `${cm} cm`,
  go: '出發去抱樹！', // 第一次
  done: '完成',       // 從選單打開
};

// 底圖版權標示（換底圖時一起改）
export const MAP_ATTRIBUTION =
  '底圖：© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'
  + ' © <a href="https://carto.com/attributions" target="_blank" rel="noopener">CARTO</a>';

export const MAP_TEXT = {
  btnGps: 'GPS 定位',
  btnTap: '點地圖',
  btnLandmark: '選地標',
  landmarkClose: '取消',
  solitude: '獨處模式',
  btnNext: '換一棵',
  distance: (m) => `${m} m`,       // 推薦樹正下方的距離文字
  needLocation: '請先設定位置',

  locating: '正在取得你的位置…',
  gpsFailed: 'GPS 沒辦法使用，請在地圖上點一下你的位置',
  gpsUnsupported: '這個瀏覽器不支援定位，請在地圖上點一下你的位置',
  tapPrompt: '請在地圖上點一下你的位置',
  tooFar: '你目前離抱樹區域有點遠，可以從地標選，或在地圖上點一下你想出發的位置',

  tileError: '地圖載入失敗，請檢查網路後重新整理',
  tileReload: '重新整理',
};

/* ===== S5 互動畫面（F6） ===== */

export const TREE_TEXT = {
  back: '返回地圖', // 只當 aria-label（畫面上是 Arrow_Left_01 圖示）
  hug: '擁抱',
  labels: {
    height: '樹高',
    girth: '樹圍',
    people: '合抱',
    distance: '距離',
  },
  height: (m) => `${m} m`,
  girth: (cm) => `${cm} cm`,
  people: (n) => `約 ${n} 人`,
  distance: (m) => `約 ${m} m`,
  // 1 的時候單數，其他用複數
  hugCount: (n) => (n === 1 ? '1 hug received' : `${n} hugs received`),

  highTitle: '只可遠觀焉',
  // 高級避雷的原因：依 trees.json 的 hazard_type
  highReason: {
    '乳汁': '汁液可能造成皮膚過敏。請不要觸摸，或拾取落下的花果~',
    '落果': '小心落果或剝落的大型枝葉！請別在樹下停留~',
  },
  // 低級避雷提示：依 hazard_type
  lowTip: {
    '尖刺': '請注意樹身上的尖刺。建議用手掌輕貼或輕輕背靠樹幹，在樹下發個呆~',
    '蟲蟻': '請先看看樹幹上有沒有螞蟻或椿象的蹤跡，歡迎不介意親近小昆蟲的朋友！',
  },
  protected: '這是一棵老爺爺輩的大樹，需要我們小心愛護~ 靠近時請輕柔碰觸，並注意別踩根部與攀爬；有圍欄時，請保持距離欣賞。',
  unreachable: '若您沒有凝冰渡海的能力，這棵樹只能供遙望。',
};

// 只提醒樹種的提醒：依中文名
const BIG_FRUIT = '果實又大又硬，逗留在此處之前先抬頭看一下。';
const PETIOLE_SPINE = '年輕植株的葉柄可能有刺，靠近時請留意~';
export const REMIND_TEXT = {
  '芒果': '果皮和果梗可能引起過敏，請勿觸碰撿拾落果。',
  '十字葉蒲瓜樹': BIG_FRUIT,
  '掌葉蘋婆': BIG_FRUIT,
  '第倫桃': BIG_FRUIT,
  '大葉桃花心木': BIG_FRUIT,
  '蒲葵': PETIOLE_SPINE,
  '薩里巴斯蒲葵': PETIOLE_SPINE,
  '柚子': '枝條可能有刺，觸摸前請看一下~',
  '肯氏南洋杉': '枝條上的葉子又尖又硬，請小心~',
  '叢立孔雀椰子': '果實可能會刺激皮膚，請勿觸碰落果。',
};

// S6 擁抱（F7）
export const HUG_TEXT = {
  back: '<',
  backLabel: '取消擁抱，返回',  // 給螢幕閱讀器
  title: (name, zone) => `${name}｜${zone}`,
  // 每次進入擁抱畫面隨機選 1 句
  phrases: [
    'Listen to the leaves.',
    "The tree's saying hi.",
    'A sweet nap for us.',
    'Tree hugger certified.',
  ],
  end: '結束',
  ask: '你願不願意與樹木一起開始呼吸練習？',
  yes: '好呀，一起呼吸',
  no: '下次吧',
};

// S7 調息（F8）
export const BREATH_TEXT = {
  selectTitle: '想和樹一起呼吸多久？',
  minutes: (n) => `${n} 分鐘`,
  soundNote: '提醒鈴需要關閉靜音模式才聽得到',
  soundLabel: '時間到播放提醒鈴',
  ambientOn: '調息風聲：開',
  ambientOff: '調息風聲：關',
  comfortNote: '如果覺得不舒服，就恢復自然呼吸',
  end: '結束',
  endLabel: '提前結束呼吸練習',  // 給螢幕閱讀器
  ready: '跟著圓圈呼吸',
  phases: { inhale: '吸氣', hold: '屏氣', exhale: '吐氣' },
  closeEyes: '可以閉上眼睛了',
  done: '時間到了，慢慢睜開眼睛',
  doneHint: '點一下畫面就可以離開',
  ok: '好',
};

// S8 結束（F9）
export const END_TEXT = {
  title: '☑ 今日成就：一個擁抱', // S8 畫面的 ☑ 由 end.js 改畫成框＋打勾動畫；分享圖卡仍用這個字串,
  subtitle: 'Achievement unlocked: one hug',
  tagsTitle: '這棵樹給你的感覺（可複選）',
  noteLabel: '想留一句話給自己嗎？（只存在這台裝置）',
  notePlaceholder: '可以不填',
  submit: '送出',
  firstDiary: '你的第一篇日記，存在這支手機的這個瀏覽器裡喔。', // 第一次送出日記時顯示一次（F2）
};

// 分享圖卡（F11）；網址寫死 GitHub Pages，避免分享出去的是 localhost
export const SITE_URL = 'https://annie99066-design.github.io/ntu-tree-hug/';
export const SHARE_TEXT = {
  withNote: '放上我的短語',
  share: '分享',
  preparing: '圖卡準備中…',
  backToMap: '回地圖',
  close: '關閉',
  // 網址放在 text 裡（不另傳 url 欄位）
  text: (name) => `我在臺大抱了一棵${name}！\n${SITE_URL}`,
  fileName: (entry) => `hug-${entry.date}.png`,
};

// 選單、抱樹日記（S9）、關於
export const MENU_TEXT = {
  button: '選單',
  title: '選單',
  close: '關閉',
  back: '返回',
  diary: '抱樹日記',
  guide: '重看說明',
  armSpan: '修改臂展',
  about: '關於',
  closeLabel: '關閉',
  themeLabel: '外觀',
  theme: { auto: '自動', day: '白天', night: '夜晚' },
  soundLabel: '聲音',
  chime: '提醒鈴',        // 調息時間到的鈴聲（原「提醒聲」）
  wind: '調息風聲',      // 調息背景聲（原「背景聲」）
  forest: '森林背景音',  // F12 全站背景音
  diaryTitle: '抱樹日記',
  diaryNote: '將日記存在本瀏覽器，無痕模式則不會保留。',
  treeNotFound: '這棵樹被妖精搬走了',
  diaryEmpty: '還沒有紀錄。走到一棵樹旁邊，抱一抱吧。',
  aboutTitle: '關於與資料來源',
  aboutLines: [
    '資料來源：國立臺灣大學樹語系統',
    '© OpenStreetMap contributors © CARTO',
  ],
};

// 預設 tag（SPEC 第 10 節）；存的時候不含 #，顯示時才加
export const HUG_TAGS = [
  '很安靜', '樹皮摸起來很舒服', '有樹的香味', '適合背靠著', '有遮蔭',
  '聽得到鳥叫', '看得到天空', '有點螞蟻', '想再來',
];
export const tagLabel = (tag) => `#${tag}`;

// 地圖左上角標題與 Puck 彩蛋（莎士比亞《仲夏夜之夢》，公有領域）
export const PUCK_TEXT = {
  logo: 'Free Hug, Tree Hug',
  line: 'Lord, what fools these mortals be!',
  by: '—— Puck',
};

// 夜晚進入地圖時的安全提醒（統一美編 A）
export const NIGHT_TEXT = {
  tip: '天黑了，注意腳下，\n挑有路燈的樹抱抱吧。',
  tipEn: 'Mind your step in the dark.',
};
