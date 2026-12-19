# 進度紀錄

## 目前狀態
- 12/15：資料前處理完成（data/trees.json 880 棵、檢查小程式）
- 12/15：F4 地圖程式完成（底圖用 CARTO 備案；樹點、定位、地標、失敗提示可測）
- 12/16：F5 推薦程式完成（待使用者手機測試）
- 12/16：F7 擁抱程式完成（待使用者手機測試）
- 12/16：F8 調息程式完成（待使用者手機測試）
- 12/17：F9 結束（S8）與 Supabase 串接程式完成（待使用者填 config.js、執行 SQL、手機測試）
- 12/17：F10 抱樹日記（S9）與最小版選單程式完成（待手機測試）
- 12/17：F11 分享圖卡完成（電腦下載、手機分享皆測試通過）
- 12/17：F8 調整聲音完成（背景聲＋時間到風鈴，待手機測試）
- 12/18：F8 時間到改播自製鈴聲 assets/sound/chime.mp3（淡入淡出，待手機測試）
- 12/18：F1 開場動畫完成（待手機測試）
- 12/18：F2 說明（S2）、F3 臂展（S3）、選單「重看說明」「修改臂展」、按鈕紙片框完成（待手機測試）
  - 第一次：S1 字幕 → S2 第 2–4 頁 → S3 → 淡回 S1 今日事項 → S4；走到 S4 才寫 hug_seen_guide
  - 測第一次流程：Console 執行 localStorage.removeItem('hug_seen_guide') 後重新整理（不要加 ?dev）
  - 按鈕紙片框：js/paper.js 自動套到所有 button（clip-path 剪底色＋::after 遮罩畫邊線）；不要套用的加 class="no-paper"（之後 5 顆手繪圖示按鈕用）
  - 姿勢圖未放：assets/guide/pose-arms.png、pose-back.png、pose-palm.png、pose-look.png（512×512），放進去就會顯示
  - 中文手寫字型：使用者決定先不處理，之後美編再調（霞鶩文楷、芫荽都源自 Klee One，看起來像楷書；粉圓未選）
- 12/18：F1、F2 修正（待手機測試）
  - 修正 S3 → 今日事項閃回：原因是 S3 先淡出（露出底色）、S1 才淡入，且淡入時第 1 句字幕還在、動畫停在舊格；改為先在 S3 底下準備好 S1（prepareIntroIdle：停留循環、清字幕），S3 淡出直接露出房間，再 fadeInIntroTodo
  - S2 頁數小圓點（看過的頁可點）；開場先停 sit-01 約 1 秒（intro.js START_HOLD_MS）；skip 改到 S2（見下一行）；關於頁每段前加空心小圓
  - skip 搬家：開場動畫每次完整播放、結尾一律第 1 句字幕 → S2；第一次 S2 → S3 → 今日事項（不能跳過），第二次以後 S2 → 今日事項（不經 S3，S2 右上角 skip）；回到房間共用 guide.js 的 returnToRoom()；「紀錄放哪？」移到左上角

- 12/18：統一美編 A：白天／夜晚主題系統（待手機測試）
  - 新增 js/theme.js：18:00–06:00 為夜晚（NIGHT_START_HOUR／NIGHT_END_HOUR）；設定 hug_theme＝auto／day／night（storage.js getThemeMode）；每分鐘與切回網頁時檢查；切換時 #theme-veil 淡入 0.4 秒 → 換色、換圖磚 → 淡出；發出 themechange 事件
  - 開發用：?theme=night／?theme=day 強制（不儲存）
  - 選單新增「外觀：自動／白天／夜晚」（點一下輪換，content.js MENU_TEXT.theme）
  - 配色：style.css 最上面 :root（白天）與 [data-theme="night"]（夜晚）；各畫面 --menu-*、--end-*、--breath-*、--note-* 改接共用變數；按鈕紙片框邊線改用 --paper-line-color（預設 --btn-border）；主要按鈕（擁抱、送出、分享、好呀、時間到確定）用 --btn-primary-*
  - S6：只做夜晚版（[data-theme="night"] .hug-screen）；白天上下色塊留給統一美編 B。注意：?layout 的 S6 視窗會把載入當下的數值寫在元素上，開著它時切換主題 S6 不會跟著換
  - 夜晚地圖（map.js）：圖磚 voyager_nolabels ↔ dark_nolabels（setUrl）；疊色是自訂 pane nightTint（z 250，夾在底圖與樹之間，pane 本身做 color 混合）；暗角 .map-vignette；推薦樹微光＝推薦樹上疊一張同圖的 DOM marker，CSS drop-shadow 來回
  - 夜晚樹圖示（tree-icons.js）：一般／低級／高級在 canvas 依原圖亮度換成 --night-tree-*（亮度第 95 百分位＝目標色，線條維持深色）；推薦樹、鬍子、愛心維持原色；用 file:// 開啟會讀不到像素而退回原圖（用 Live Server）
  - 夜間安全提醒：夜晚第一次看到地圖淡入、4 秒後淡出（map.js NIGHT_TIP_MS），每次開網頁一次
  - S5／S6 的樹：夜晚套 --night-img-filter；筆記本夜晚深色紙 #26204f
  - 12/18 使用者決定：開場動畫與載入畫面夜晚也維持原圖（不套濾鏡、疊色，底色維持 #3C3C3C）
  - 紙紋：.paper-texture 疊在 #app 最上層（multiply，--paper-opacity-day／-night）
  - ?layout：地圖畫面多一個「夜晚與紙紋（S4）」視窗：夜晚樹三色、樹不透明度、疊色不透明度、暗角強度、紙紋白天／夜晚不透明度；「切換白天／夜晚」只在本次測試；按「複製」把 :root 數值貼回 style.css
  - 分享圖卡 PNG 維持白天配色（使用者同意）
  - 12/19 底圖 keepBuffer 由預設 2 改為 4（map.js 的 BASEMAP.options），快速拖動時較少空白；updateWhenIdle 維持預設（手機停下才載入）
  - 12/18 螢火蟲第 3 版（待手機測試；取代「綁在樹附近」）：滿版 #fireflies（z 950，地圖上、控制列下），數量依畫面面積 15–20 顆；每顆記經緯度，拖動與雙指縮放時每一格換算螢幕位置（translate3d），超出邊界從另一側繞回；點兩下／按鈕縮放時依 zoomanim 算目標位置、0.25 秒滑過去；縮小結束時中間多的淡出、邊緣補新的；數值在 map.js 最上面的 FIREFLY

- 12/19：統一美編 B（待手機測試；分 A／B／C／D 四次 commit）
  - A 地圖：新增 js/clouds.js（白天雲朵 3 朵，視差 CLOUD.parallax 0.3，出界繞回，縮放不跟著縮；數值在檔案最上面；影子用一般半透明深綠，因為雲層有自己的堆疊層，multiply 混不到底圖）；樹圖示縮放：縮放 17 縮小到 14 px（ICON_SIZES）、縮放 16 才改色點、推薦樹 36／36／112／152（縮小約 2.5 倍、放大約 4 倍）；疊放依緯度，推薦樹換了會整批重排（map.js sortTreeLayers），「我」是 DOM 圖層本來就在最上；按鈕文字改成「GPS 定位／點地圖／選地標」；.basemap-tint 濾鏡改成 --day-tile-*，?layout 視窗（現在叫「地圖調整（S4）」）可調，按「複製」貼回
  - B：S6 白天上下色塊照數值清單；S8 標題 ☐ 加勾勾擦出動畫（end.js replayCheck，勾勾用 CoMiGo Tick_02 當遮罩由左往右擦；分享圖卡仍用文字 ☑）；地圖左上角標題 Free Hug, Tree Hug（Gochi Hand）＋Puck 彩蛋（js/puck.js，2 秒內連點 5 下；數值在檔案最上面）；提示列往下讓出標題
  - C：js/forest.js（F12 森林背景音，程式產生；storage.js getForestOn／setForestOn；breath.js 的 openBreath／closeBreath 呼叫 setForestDucked）
  - D：選單改版（index.html／menu.js／style.css 最下面）：抱樹日記大按鈕、外觀三段式（theme.js setThemeModeSetting）、聲音三開關（提醒鈴／調息風聲／森林背景音，關＝變暗＋斜線）、底部連結列、右上角 × ；調息畫面開關文字改「調息風聲」
  - D 圖示：js/icons.js，元素加 data-icon="Hand" 就畫 CoMiGo SVG（遮罩、跟文字色）。已換：擁抱、換一棵、獨處模式、GPS 定位、選地標、選單、抱樹日記、外觀、三個聲音開關、關閉、skip、紀錄放哪？、分享。手繪檔優先：把圖放進 assets/icons/名稱.png（名稱同 SPEC 對應表，如 Hand.png），再把名稱加進 icons.js 的 HAND_DRAWN（不逐一探測，避免 Console 出現 404 紅字）
  - D 邊框：js/frames.js 把 Kenney Panel＋Border（Double）依主題染色疊成一張，style.css 用 border-image（9 切片 32）畫在大層級按鈕（擁抱、送出、分享、調息開始、確定、抱樹日記）與面板（選單、地標清單、失敗提示、夜間提醒）。?layout 視窗可切換「按鈕框：紙片／009／013」「面板框：無／014」與框寬；預設仍是紙片／無，選定後改 frames.js 的 DEFAULT_BTN_FRAME、DEFAULT_PANEL_FRAME（複製內容最後一行會標出目前選的框）
  - 12/19 補做（待手機測試）：S2 第 3 頁四種抱法改用 CoMiGo 圖示（Hand／Pillow／Skill_16／Eye_Open，guide.js 用 data-icon 畫、跟主題換色）；之後有手繪姿勢圖，放進 assets/guide/pose-*.png 並把 content.js GUIDE_TEXT.poses 的 hand 改成 true；S3 臂展小人本來就用 assets/character/me-01.png，不用改

- 12/19：邊框改成逐按鈕設定、按鈕位置可調、白天底圖改疊色預覽（待手機測試）
  - js/frames.js 重寫：GROUPS 列出 13 個群組（GPS／點地圖／選地標／換一棵、擁抱、抱樹日記、外觀三段式、聲音三開關、開始調息、調息完成、送出、分享、面板）；每組各自選框（原樣／009／013／014）、框寬、左右上下位移、縮放，依設定產生 <style id="frames-style">（位移用獨立的 translate／scale）。選定後把 ?layout「複製」出來的 FRAME_DEFAULTS 貼回 frames.js 最上面
  - ?layout 視窗：「邊框與按鈕位置」選群組＋滑桿；「拖曳按鈕」開啟後可直接拖地圖下方按鈕列、S5 擁抱鈕等（拖曳時不會觸發按鈕功能）；面板群組不能拖
  - 白天底圖：預設改成「輕微濾鏡＋疊色」（--day-tint-*，混合模式 soft-light，可選 color／multiply／overlay）；?layout 可切回舊濾鏡（html[data-daytile="filter"]）；調好後貼回 style.css :root
  - 換底圖（CARTO light_nolabels）不需要另外申請：同一把 key、同一組網域限制即可（夜晚的 dark_nolabels 已經這樣在用）

- 12/19：中文字型改用馬路口圓體 JP（CDN，font-display: swap）
- 12/19：邊框與按鈕位置定案：使用者 ?layout 選定的 FRAME_DEFAULTS 已寫回 js/frames.js（地圖下方三顆 014、換一棵 013、擁抱只調位置大小、日記／聲音／調息／分享 009、送出與面板 013）；白天底圖與夜晚數值和 style.css 現值相同，不用改（待手機測試）
  - 修正：GPS 那排在較窄手機「選地標」出畫 → 拿掉三顆的 dx／dy，.locate-row 改 justify-content: center
  - 巡檢提出、使用者決定都不處理：JP 字型缺部分繁體字會混用系統字型（TC 版 8.4 MB 可換）；有框按鈕在框圖載入前是透明的；擁抱鈕位移 -132／-112 在不同尺寸手機可能跑位；白天兩種深綠（#2f4a2a／#34502c）、兩種米色（#f4f0de／#f4f1e0）
- 12/19：第二輪修改 指令 1 地圖（S4）完成（待手機測試；6 次 commit，依據 private/第二輪修改計畫.md）
  - 雲朵：js/clouds.js 重寫（數值在檔案最上面 CLOUD、CLOUDS）。花椰菜形、一張 SVG 共用漸層（上白下 #cfd0dc，接縫已除）、內部模糊淡陰影；4 朵寬 160–380 px，定位點＝zones.json 三區外框的比例位置（CLOUDS[].at）；雲身在 #clouds（1.25 倍視差），影子在 Leaflet 圖層 cloudShadow（z 240，pane 本身 multiply .35，1.0 倍貼地、往下約 75 px）；雲與影子一起隨縮放 0.7–1.4 倍、縮放 17→19 透明度 1→.5；夜晚兩者都隱藏
  - 標題：--map-logo-size 28px；和選單按鈕共用 --menu-btn-top／--menu-btn-h（48px）垂直置中；提示列移到兩者下方
  - 推薦樹：改 DOM 圖示（map.js placeRecommend，一個 L.marker 含樹圖、點擊範圍 .recommend-hit＝tree-icons.js 的 HIT_BOX、距離文字）；canvas 上推薦中的樹 look.icon='none'（不畫、不接點擊）；大小照 ICON_SIZES.recommend；夜晚微光改成 CSS 直接加在這張圖上（拿掉 glowMarker、distanceMarker）
  - 獨處模式：#btn-solitude（aria-pressed，開＝--btn-primary 填色、關＝透明淡色）；狀態不儲存
  - 下方按鈕：GPS／點地圖（Pointer）／選地標＝圖示＋下方 11px 字，FRAME_DEFAULTS 三顆改 bh 54、fs 11；換一棵、獨處模式、右上選單只留圖示（aria-label）；--menu-btn-w 改 48px
  - Puck：標題 touch-action: manipulation，puck.js 在 touchend 計次並 preventDefault（擋雙擊放大），電腦照舊 click
  - 注意：換一棵 bh 31 有 013 框，圖示 20px 可能貼到框線；若太擠用 ?layout 把 next 高度調到約 40
  - 下一步：第二輪修改計畫「指令 2」
- 12/19：第二輪修改 指令 2 其他畫面完成（待手機測試；7 次 commit，依據 private/第二輪修改計畫.md）
  - S5：擁抱鈕改 left 50%／bottom 16%（style.css .btn-hug）；FRAME_DEFAULTS.hug 的 dx／dy 已清掉（使用者同意）；下方 .tree-info 加進 panel 群組（013）；S5 的 tree-notes 全部保留
  - S6：.hug-top／.hug-bottom 改 absolute 漂浮、frames.js 新群組 hugPanels（013、w 12）；.hug-middle 改滿版加上下 padding，.hug-stage 寬度改 min(100cqw, 100cqh×1080/1987)（contain），--hug-stage-scale 1、位移 0；--hug-bottom-h 128px（固定，內容在面板內捲動）、--hug-float-gap 10px；hug-notes 已從 index.html 與 hug.js 移除（S5 已顯示）。注意：結束鈕 top -12px 對應 013 框寬 12
  - 新增 js/tree-shape.js（樹種→樹形、合抱人數、imageFor、catImageFor，從 hug.js 抽出）；map.js 新增 getTree(id)
  - 分享圖卡（card.js 重寫）：drawCard 改 async；樹形圖置中在上半（高度隨文字區變動，minH 380／maxH 660），文字由下往上量好再由上往下畫；013 框用 canvas 9 切片畫、紙紋 multiply；數值在 CARD_STYLE。用 tree 的 id 查 getTree，找不到樹（極少）就只畫文字；合抱人數用目前臂展
  - Puck：puck.js 加 FAIRY_SVG；手繪檔放 assets/icons/fairy.png 後把 FAIRY_DRAWN 改 true
  - 選單：#menu-guide／#menu-armspan 在 .menu-actions，frames.js 新群組 menuActions（009）；「關於」單獨一行小字
  - S2：拿掉「紀錄放哪？」圖示；新增 data-page="trees" 一頁（content.js GUIDE_TEXT.mapTrees）；樹圖用 img 疊放，夜晚套 --night-img-filter
  - 圖示：返回（S5、S6、日記、關於、S2 返回）改 Arrow_Left_01 只留圖示（aria-label）；S8 送出 Seal；擁抱／調息「結束」Tick_01＋文字；分享 PaperPlane 原本就有
  - 沒有開瀏覽器測試（依 AGENTS.md）；請在手機看 S6 版面與圖卡，數值不對再用 ?layout 或 CARD_STYLE 調
- 12/19：S6 補充（待手機測試）：.hug-middle 改 align-items: center（動畫在上下面板之間置中、contain 放到最大）；--hug-stage-reserve 改成「下方面板高度＋離邊緣＋safe area」＝撐到下方面板上緣（使用者選 B：結束鈕可蓋到樹根／小人的腳）；--hug-bg 改 var(--map-bg)（白天 #e8f0df、夜晚 #1f1a42，夜晚不再另設漸層）；紙紋本來就在最上層（.paper-texture z 9000），不用改
  - 注意：--map-bg 是圖磚載入前的底色，和 S4 實際看到的圖磚＋疊色可能略有差；若擁抱動畫 PNG 本身有不透明背景，邊界會看得出來

## 交接（下一個對話從這裡開始）
- 開工先讀：AGENTS.md、DATA.md、SPEC.md 第 4、5 節、本檔
- 已完成：
  - data/zones.json：三區（椰林大道／傅園 12 頂點、總圖區 6 頂點、醉月湖周邊 4 頂點，三區皆已勾選熱鬧與安靜確認）、6 個地標、14 個人流熱點（點 9、線 5）
  - data/raw/campus_trees.json：校總區 9,568 筆（喬木 8,426），含樹種、樹圍（tree_layer 舊資料）、避雷、受保護老樹；由 scripts/fetch-wfs.js 產生
  - scripts/zone-preview.html：開發用畫範圍工具（Live Server 開啟；下載的 zones.json 要手動搬到 data/ 覆蓋）
  - scripts/hazards.js：避雷與提醒樹種，已依 SPEC 第 4 節「確定名單」更新（只含三區出現的樹種）；改名單後要執行 node scripts/fetch-wfs.js（不加 --refresh，只讀本機）重產 campus_trees.json
  - scripts/zone-stats.js：分區統計（node scripts/zone-stats.js），結果摘要見下方「分區統計結果」；第 2 次統計三區皆合格
- 下一步（依序）：
  1. ~~步驟 5：查單棵 API~~（12/15 完成，結果見 12/15 待辦；原文在 data/raw/registration/）
  2. ~~輸出 data/trees.json、資料檢查小程式、用 2024 年樹圍重跑分區統計~~（12/15 完成，見下方「分區統計結果（第 3 次）」）
  3. 待使用者決定：第 4 項在椰林、醉月湖仍不符（三區仍合格）；check-trees.js 列出的極端值與 3 棵舊樹圍是否處理
  4. ~~F4 地圖~~（12/15 程式完成）
  5. 使用者用 assets/map-reference/map-reference-z18.png 試描估時間；12/17 止損檢查後決定是否換手繪疊圖
  6. ~~F5 推薦~~（12/16 程式完成，待手機測試）
  7. ~~F6 互動畫面~~（12/16 完成並測試）；下一個：F7 擁抱（新對話；hug.js 的 startHug）
  8. 地圖換手繪圖示（12/16 程式完成，待手機測試拖曳是否順暢；規格以 SPEC 第 9 節為準）
     - 尺寸、定位點、不透明度、點擊範圍在 js/tree-icons.js 最上面；足跡與抱過的老樹畫黃色圓點
     - 若手機會卡：先向使用者說明改法（首選：縮遠時畫小圓點，放大才畫樹圖）
     - commit SPEC.md 與新增 PNG：character 10、intro 19、trees 7（含鬍子 tree-protected.png）；完成後需 push，GitHub Pages 才會更新
     - 新增 js/tree-icons.js（canvas 繪製）、改 js/map.js 與 css/style.css（「我」的小人）
     - 樹點大小隨縮放分級（取代原本固定 20 px 的想法）；縮放 16 改用圓點；樹圖不透明度 75%
     - 受保護老樹改為「分類樹圖＋鬍子」（取代原本維持圓點的想法）；足跡仍用黃色圓點
     - WebP 不轉
     - 12/17 完成（待手機測試）：抱過的樹改為「分類樹圖＋愛心 tree-footprint.png」取代黃色圓點（縮放 16 只畫小愛心，寬度調 js/tree-icons.js 的 HEART_DOT_WIDTH；圖片沒載到時用粉色圓點；推薦中的樹維持推薦圖示；老樹依序畫樹圖、鬍子、愛心）
  9. F7 擁抱（12/16 程式完成，待手機測試）
  10. F8 調息（12/16 程式完成，待手機測試）
  11. F9 結束與 Supabase（12/17 程式完成，待手機測試）；下一個：F10 抱樹日記（新對話；storage.js 的 getDiary）
     - 使用者要做：把 scripts/supabase.sql 貼到 Supabase SQL Editor 執行；在 js/config.js 填 SUPABASE_URL 與 publishable key（沒填＝當作連不上，不報錯）
     - 呼叫方式：fetch 直接打 REST API（不用 Supabase 套件）；publishable key 只放 apikey header，不放 Authorization
     - 流程：S6「下次吧」或 S7 離開 → S8（js/end.js）。進 S8 當下記足跡、本機佇列先放一筆（tags 空）；送出或返回手勢＝送出：補上 tags、寫日記、補送佇列，回 S4
     - 佇列 localStorage key：hug_pending；日記：hug_diary（date、treeId、name、zone、note）
     - 開啟網頁進地圖時（main.js）補送佇列；送出逾時但伺服器其實已寫入時，補送可能重複算一次（SPEC 不做防灌票，先接受）
     - S8 佔用 S5／S6／S7 那一筆瀏覽紀錄（state.screen='end'），送出後才退回地圖；breath.js 的 closeBreath 不再自己退
     - tag 存的時候不含 #，顯示時加（content.js 的 tagLabel）
- 待做（F11 分享圖卡，12/19）：圖卡上的樹形要疊貓咪圖，闊葉（粗）疊 assets/trees/tree-broadleaf-thick-cat.png、闊葉（細）疊 tree-broadleaf-thin-cat.png（1080×1440，和樹形同座標，直接疊）；棕櫚疊 tree-palm-cat.png（不分粗細）；針葉疊 tree-conifer-cat.png（粗細共用，沒有 thin／thick）；榕樹類尚無貓咪圖，不疊。S5 資訊畫面不疊，詳見 SPEC 樹形一節
- 網站名稱（12/19）：index.html 的 title 由「臺大抱樹地圖」改為專案名稱「Free Hug, Tree Hug」
- 網站圖標（12/19）：使用者提供貓耳樹圖，裁成只留貓頭的圓形（apple-touch-icon 為方形），已放 assets/favicon/（favicon.ico、favicon-32.png、icon-192.png、apple-touch-icon.png 180、icon-512.png）並在 index.html 加 link；push 後 GitHub Pages 才會更新，瀏覽器可能需強制重新整理才看到新圖標
- 提醒：F1–F10 完成後、跑測試情境之前，提醒使用者做「統一美編」（見 12/19–12/21 待辦；含地圖底圖顏色用 ?layout 在 iPhone 上調）
- 待決定：
  - 對不上 species.json 的 3 筆（citrus sp.、胭脂樹、台灣欒樹）目前排除；台灣欒樹可能可對應「臺灣欒樹」
  - 預覽頁可加「自動暫存（localStorage）」與「載入 zones.json」按鈕（使用者尚未決定）
- 模型建議：資料整理與 API 批次查詢用 Opus

## 待辦
### 12/14
- [x] 確定架構，建立 AGENTS.md、SPEC.md、PROGRESS.md 與資料夾
- [x] 建立 GitHub repository
- [x] 安裝 VS Code、Claude Code（另裝 Git、Node.js、Live Server）
- [x] 申請 Supabase 帳號並建立專案
- [x] 取得單棵查詢 API 的完整網址
  - 網址：https://map.ntu.edu.tw/ntutree/permitAll/treeRegistration/get?treeId=18704&co=M%2041-60_0512
  - 回傳欄位：treeRegistrationOriginal.treeHeight＝樹高(m)、treePath＝胸徑(cm，已用網頁核對 38.9)、treePerimeter 為空（樹圍要自己算）、investigationTime＝調查日期（2024-11）
  - treeDb 內有 chineseTreeName、englishTreeName、scientificTreeName，可能不需另抓 species.json
  - 注意：請求的 treeId（18704）與回傳的 treeId（5461）不同，以 co（樹牌編號）對應較可靠
- [x] 測試：用 node 程式（scripts/test-api.js）直接呼叫，回 200 且資料正確，沒有被擋；12/15 可用程式抓資料
- 備註：Node.js 安裝後要重開 VS Code，終端機才找得到 node

### 12/15
- [ ] 抓三區的樹，補上 2024 年數據，輸出 data/trees.json（進行中）
  - [x] 校總區資料：scripts/filter-campus.js 從全校快取在本機篩出 campusTaipeiMain（tree_layer 另排除 felling 4,533 筆），存成 data/raw/campus_tree_with_index.json、campus_tree_layer.json（各 9,607 筆），全校快取已刪除
  - [x] scripts/fetch-wfs.js：讀校總區檔案 → 對照 species.json → data/raw/campus_trees.json（喬木 8,426；--refresh 才用 WFS 1.0.0 重抓）
  - 對不上 species.json 的名稱：citrus sp.、胭脂樹、台灣欒樹（各 1 棵，目前排除）；tree_db_id 空值 36 筆排除
  - [x] scripts/zone-preview.html：特色樹分布圖（Canvas、圖層開關、點樹看資訊）＋ Leaflet-Geoman 畫範圍與地標、重疊警告、即時統計、下載 zones.json
  - [x] 預覽頁加上人流熱點（圓點＝門口／廣場／餐廳，線＝熱鬧道路）、隱蔽度圖層（<30 m＝1、30–60 m＝2、≥60 m＝3）、第 5 項初判（隱蔽度 1、3 的可推薦樹各 ≥5 棵）與「已確認」勾選；SPEC 第 5 節、DATA.md 第 7 節已同步
  - [x] 使用者畫出三區、6 個地標、14 個人流熱點，勾選確認後存到 data/zones.json
  - [x] 依 zones.json 做分區統計，對照合格標準（SPEC 第 5 節）：scripts/zone-stats.js；第 1 次醉月湖周邊超過 250 棵，SPEC 上限改為 500 後第 2 次三區皆合格
  - [ ] 步驟 5：逐棵查單棵 API（只帶 co，每秒 1 次）並輸出 data/trees.json
    - [x] scripts/fetch-registration.js：三區喬木 880 棵（皆有樹牌）；原文整份存到 data/raw/registration/{co}.json，失敗記在 data/raw/registration-errors.json；已存過的跳過可續查；401／403／429／503 或連續失敗 5 筆立刻停止
    - [x] 試抓 3 棵（白千層 M 41-60_0077、樟樹 N 0-0_0262、蒲葵 M 0-0_1176）：treeRegistration 與 treeRegistrationOriginal 的樹高、胸徑（treePath）、調查時間完全相同；白千層 18.4 m／81.2 cm，與樹語網頁一致
    - [x] 背景跑完全部：880 棵全部成功、失敗 0、沒有觸發停止條件；兩組欄位 880 棵全部相同 → 以 treeRegistration 為準
      - 調查日期：2024 年 869 棵、2012 年 11 棵（M 0-0_0019、M 0-0_0094、N 0-0_0019、N 0-0_0032、N 0-0_0042、N 0-0_0171、N 11-20_0098、N 11-20_0237、N 11-20_0508、N 21-40_0164、W 11-20_0077）
      - 缺胸徑 3 棵：N 0-0_0027 龍柏、N 0-0_0047 印度橡膠樹、N 0-0_0201 桂花；缺樹高 1 棵：M 0-0_0060 第倫桃
      - 非數字胸徑 1 棵：W 11-20_0077 山櫻花「18.14(分枝點)」（2012 年資料）
      - 胸徑範圍 1.5–287 cm；registration/ 另有試抓的白千層 M 41-60_0077（不在三區）
    - 決定：查不到或缺胸徑的，這一步只記錄，輸出 trees.json 時再決定處理方式
    - 注意：回傳含調查人姓名等欄位，不要放進 trees.json
  - [x] scripts/build-trees.js → data/trees.json（880 棵；處理方式見 DATA.md 第 9 節）
- [x] 資料檢查小程式：scripts/check-trees.js（錯誤 0；極端值、2012 年資料、舊樹圍等以 ⚠️ 列出，不刪除）
  - 英文名／學名為空 18 筆（species.json 本身沒有：公主椰子、圓果榕、岩海棗、薩里巴斯蒲葵）
  - 學名：species.json 與單棵 API treeDb 完全一致，沒有發現要修正的拼字
- [x] scripts/zone-stats.js 加 --source=trees（用 trees.json 的樹圍與老樹判定）
- [x] 統計三區的樹數、避雷樹、老樹，確認區域是否合適（舊樹圍；2024 數據補上後再跑一次）
- [x] 核對三區實際出現的避雷樹種（附來源）：確定名單見 SPEC 第 4 節
- [x] 標記 10–20 個人流熱點（14 個，在 zone-preview.html 標記）；隱蔽度估算待輸出 trees.json 時計算

### 12/16–12/18
- [ ] F4 地圖（程式完成，底圖待選定）
  - 新增 index.html、css/style.css、js/main.js（S1 佔位 1.5 秒 → S4；?dev 跳過）、js/map.js、js/content.js、js/storage.js（只讀足跡）、js/recommend.js（空殼）
  - 風格集中在 map.js 頂端：BASEMAP、TREE_STYLE、ZONE_STYLE、ME_ICON；地標為獨立圖層（文字標籤）
  - 樹點用 Canvas 繪製；受保護老樹＝深色外圈；可移動範圍＝三區外框再往外加 30%
  - 定位：GPS（拒絕或逾時 → 點地圖）、點地圖、地標清單；GPS 離最近的樹 >1 km → 提示改用地標或點地圖
  - 圖磚失敗：累積 4 張失敗，或 10 秒內一張都沒載入，才顯示重新整理提示
  - 預留：onLocationReady／onSolitudeChange／onNextClick（F5）、onTreeSelected（F6，目前只 console.log）
  - 底圖候選：CARTO voyager_nolabels／light_nolabels（需免費 key）、Stadia Alidade Smooth／Stamen Toner Background（需註冊網域或 key）、Esri World Light Gray Base（條款未確認）
  - 底圖決定：先用 CARTO Voyager 無文字版＋CSS 調色（style.css 的 .basemap-tint）；版權標示放頁尾（content.js 的 MAP_ATTRIBUTION），關掉 Leaflet 內建標示
    - 原因：目標是手繪插畫風（淡綠底、白道路、藍綠水域、黑色手繪線），現成圖磚只能調顏色、做不出手繪筆觸；AI 生圖的道路與湖的位置不準，樹點會對不上。手繪疊圖最符合目標但耗時，所以先用備案，12/17 止損檢查後再決定是否手繪
  - 描圖用參考圖：node scripts/fetch-osm-reference.js（算邊界、從 OSM Overpass 抓道路／水域／建築／綠地，只送 1 次請求，主伺服器忙時改用備用伺服器）→ node scripts/render-map-reference.js（只用 Node 內建模組畫 PNG；這台電腦的 python 是 Windows 空殼指令，不能用）
    - 已輸出 assets/map-reference/map-reference-z18.png（0.32 MB，直接提交，不加 .gitignore）；地標名稱沒畫在圖上，像素位置在 bounds.json 的 landmarksPx
    - 已核對：醉月湖樹點貼合湖岸，三區樹點都落在虛線框內
    - assets/map-reference/bounds.json：Web Mercator 第 18 級，2762 × 1861 px；邊界＝三區外框再加 30%（與地圖可移動範圍相同）；之後 L.imageOverlay(圖片, leafletBounds) 對齊
    - OSM 原始資料存在 data/raw/osm_reference.json（3.2 MB，不提交）
  - API key：js/config.js 集中管理，依 location.hostname 自動選用（localhost／127.0.0.1 用本機 key，其他用正式 key；兩把都已在 CARTO 後台限定網址）
  - 使用者測試通過（電腦）：點樹 Console 出現樹名、斷網出現「地圖載入失敗」
- [ ] F5 推薦（12/16 程式完成，待使用者手機測試）
  - js/recommend.js：數值與權重集中在頂端；rankTrees（純計算，Node 可直接測）、recommendTree、nextTree、getRanking
    - 候選：hazard 為 none、非受保護老樹、有樹圍（目前 697 棵）；「只提醒」樹種（蒲葵、柚子、第倫桃等）仍是候選
    - 尺寸：r＝樹圍÷臂展，0.60–0.95 為 1 分；偏細 SIZE_FALLOFF_LOW 0.4（r＝0.20 歸零）、偏粗 SIZE_FALLOFF_HIGH 0.6（r＝1.55 歸零）
    - 距離：1 − 直線距離÷400 m（不硬性排除）；隱蔽度 1／2／3 ＝ 0／0.5／1
    - 權重：一般 尺寸 0.5／距離 0.5；獨處 0.35／0.35／隱蔽 0.3
    - 不重複：同一次開啟網頁期間記錄已推薦的樹；換位置、獨處、臂展會重新排序並跳過已推薦的；697 棵都推薦過後從第一名重新開始
    - 抱過的樹不排除；沒設定位置按「換一棵」顯示「請先設定位置」
  - js/storage.js：getArmSpan（hug_armspan，預設 160，限制 130–200）、setArmSpan、normalizeArmSpan
  - js/map.js：推薦樹沿用 TREE_STYLE.recommended；正下方只顯示距離「N m」（四捨五入到 10 m，RECOMMEND_DISTANCE）；不顯示樹名；refreshRecommendation() 給 F3 改臂展後呼叫
  - 測試用：?dev&arm=180 暫時改臂展（不儲存）；?dev 下 Console 輸入 devSetArmSpan(180) 會儲存並立刻重新推薦；?dev 時 Console 印出前 5 名分數
  - 三地標試算（臂展 160，Node）：傅園 一般→福木 21 m、獨處→竹柏 37 m；醉月湖 兩種模式前 5 名相同（周邊多為隱蔽度 3，畫面上仍會因不重複而換樹）；總圖 一般→小葉欖仁 31 m、獨處→臺灣欒樹 47 m
  - 12/16 調整：只提醒樹種扣分 REMIND_PENALTY 0.1（trees.json 新增 remind，共 142 棵）；Console 分數表加「提醒扣分」與臂展來源
  - 12/16 新增 data/not-recommended.json（鍵「樹牌編號 中文名」、值為原因）：build-trees.js 輸出 recommendable、not_recommended_reason；check-trees.js 檢查編號與名稱、列出被排除的樹
    - 目前 3 筆（醉月湖湖心）：E 21-30_0036 樟樹、E 21-30_0015 楓香（與前者座標完全相同，全部資料唯一一組重複座標）、N 0-0_0156 樟樹
    - 地圖上與高級避雷同色（map.js 的 TREE_STYLE.notRecommended）
  - 只提醒扣分：使用者決定維持 0.1（試算：一般模式前 3 名 0%；獨處＋臂展 190 時約 5% 位置仍會進前 3 名）
  - 臂展測試：使用者確認沒有問題
  - 手繪素材建議補進 SPEC 第 9 節（待使用者決定）：6 個地標圖、受保護老樹外圈疊圖；選做：推薦樹第 2 張晃動圖、換一棵／獨處小圖示
- [x] F6 互動畫面（12/16 完成，使用者測試順利）
  - js/hug.js（S5，蓋在地圖上面，地圖不重建）、js/api.js（getHugStats 先回傳 null，Supabase 串接時改這裡）、文案在 content.js 的 TREE_TEXT、REMIND_TEXT
  - 樹形佔位圖 assets/trees/tree-{broadleaf,banyan,conifer}-{thin,thick}.png、tree-palm.png（scripts/make-tree-placeholders.js，不覆蓋既有檔）；手繪圖用同檔名蓋掉即可，改 WebP 時改 hug.js 的 IMAGE_EXT
  - 高級避雷、不推薦名單：沒有擁抱按鈕（SPEC F6 已更新）；擁抱按鈕接到 hug.js 的空函式 startHug
- [ ] F7 擁抱（12/16 程式完成，待使用者手機測試）
  - js/hug.js：速度 HUG_SPEED、格檔名 HUG_FRAMES 在檔案最上面；樹與小人分開計時；Screen Wake Lock 不支援時略過，切回網頁時重新申請
  - 流程：hugPhase＝hugging → 按「結束」＝完成（asking，顯示詢問）；擁抱中返回手勢＝取消（不算抱過，不呼叫 F8／F9）；詢問中返回手勢＝視同「下次吧」
  - 兩個選項：startBreath(tree)（F8）、finishHug(tree)（F9）目前是空函式；暫時關掉 S6、S5 回到地圖（answerBreath 裡的 TODO，F8／F9 時改掉）
  - 足跡、Supabase、日記只在完成擁抱後由 F9 記錄
  - 版面數值是 css/style.css 的 .hug-screen CSS 變數；開發用調整視窗 js/dev-layout.js（網址 ?layout 或 ?dev&layout，可拖曳、複製數值貼回 style.css）
  - 文案在 content.js 的 HUG_TEXT
  - 12/16 版面改為三段式（SPEC F7 已更新）：上方色塊（「<」返回鍵＝返回手勢、樹名｜區域）、中間樹與小人等比縮放完整顯示＋隨機英文短句（Gochi Hand，淡入）、下方色塊（抱樹小提醒、樹高／樹圍／合抱、資料來源）；「結束」按鈕跨在下方色塊交界
    - hug.js 抽出 careNotes、factRows，S5、S6 共用
    - 調整視窗項目改為：小人位移／縮放、動畫區留白、短句位置／字級、詢問框位置（整組寬度、離底部、結束按鈕位置拿掉）；改版後小人對齊可能要重調
    - 樹種介紹不放：species.json 只有 htmlEditor（介紹 HTML，三區只有大王椰子有內容）、link（三區 45 種有外部網址，來源 11 個網站）、seasonSpring～Winter（on／off，三區 14 種有標）
  - 12/16 版面調整視窗改為可拖曳（js/dev-layout.js，網址 ?layout）：按「拖曳模式」後直接拖小人、短句、結束按鈕、詢問框（「顯示詢問框」只切換顯示）、上下色塊邊緣（改高度）；縮放與字級用滑桿；拖曳模式下點結束不會觸發；按「複製」把 .hug-screen 數值貼回 style.css
    - style.css 新增變數：--hug-top-h、--hug-bottom-h（auto＝依內容，最高 60%）、--hug-phrase-x、--hug-end-x、--hug-end-y
    - 整組動畫（樹＋小人）可拖曳與縮放：--hug-stage-x、--hug-stage-y、--hug-stage-scale；小人圖整片蓋在樹上，所以用「拖：小人／拖：整組動畫」切換
    - 12/16 使用者調好的 S6 數值（位置、顏色）已寫回 style.css；新增短句傾斜 --hug-phrase-rotate（使用者設為 -7deg）
    - 修正：有小提醒時下方色塊變高、動畫被壓小，調好的位置失效 → 下方色塊改為疊在動畫上（absolute），動畫區固定預留底部 --hug-stage-reserve（150px），每棵樹的動畫大小一致；內容多時色塊往上蓋住樹的下半部
    - 修正：細長的手機左右露白邊 → .hug-stage 寬度至少為「畫面寬 ÷ 縮放」，左右一定蓋滿（SPEC F7 改為「左右填滿，上方可被蓋住」）；短句改放在 .hug-phrase-box（底部扣掉預留區），不再被下方色塊蓋住
    - 12/16 新顏色寫回；上方色塊下緣加白色裝飾線（--hug-top-line-color／alpha／w，用 ::after）；短句會碰到結束按鈕時自動往上推（hug.js 的 fitPhrase，算出 --hug-phrase-lift；進入畫面、字體載入、視窗改變時重算；最小距離 --hug-phrase-gap）
    - 也能調顏色、透明度、圓角（分組：背景與上方色塊、下方色塊、結束按鈕與短句、詢問框）；透明度用 color-mix（iOS 16.2 以上）；結束鈕圓角由 999px 改為 30px（外觀相同）
  - 12/16 推薦樹改為貓耳樹（tree-recommend.png），定位點仍為 0.43、0.90，程式不用改；淺綠白點樹改名 tree-recommend-2.png 備用、程式不載入
- [ ] F8 調息（12/16 程式完成，待使用者手機測試）
  - 新增 js/breath.js（S7）：時長、呼吸秒數、準備秒數、變暗程度、音量與漸強／自動停止秒數都在檔案最上面；文案在 content.js 的 BREATH_TEXT；樣式在 style.css 的 .breath-screen（顏色是 CSS 變數）
  - storage.js 新增 getSoundOn／setSoundOn（hug_sound，預設開）；之後選單的提醒聲開關共用
  - 12/17 聲音調整（待手機測試）：調息期間播背景聲（程式產生的風吹樹葉沙沙聲，音量小，預設開）；時間到背景聲淡出，改播一小段風鈴（3 下、金屬鈴泛音、五聲音階高音、音量由小變大，響完就停）並取代原本的風聲白噪音；提醒聲關閉時不播風鈴，背景聲看自己的開關。storage.js 新增 getAmbientOn／setAmbientOn（hug_ambient，預設開）；開關在調息畫面左上角（選時長與引導都在）與選單「背景聲：開／關」，共用同一設定。breath.js 最上面的 AMBIENT（音量、淡入淡出、沙沙聲頻率）、CHIME（音量、起始音量比例、敲幾下 strikes、敲響間隔、餘韻、音高 notes、泛音 partials、閃爍 shimmerCents）可微調；原 NOISE、WIND 已移除
  - 12/18 自製鈴聲（待手機測試）：使用者用 GarageBand 做的鈴聲（約 3.8 秒，已去掉封面圖轉成 mp3、31 KB）放在 assets/sound/chime.mp3。按時長按鈕準備音訊時先載入並解碼；時間到播一次，音量 0 → 淡入 → 結尾前淡出 → 停止；點畫面離開時淡出停止。檔案載不到或解碼失敗時，退回原本的程式風鈴（CHIME）。breath.js 的 CHIME_FILE 可微調 volume（預設 0.45，檔案本身很大聲）、fadeInSeconds（0.8）、fadeOutSeconds（1.2）
  - 流程：選時長畫面（靜音模式提示放最上方、黃底粗體；提醒聲勾選；點時長即開始）→ 準備 3 秒 → 4-7-8 呼吸 3 個循環（圓圈放大縮小、倒數秒數、3 個循環圓點）→ 「可以閉上眼睛了」並在剩下的時間慢慢變暗到 85% → 時間到：畫面 15 秒內變亮、白噪音（棕色雜訊＋低通濾波）15 秒漸強、Android 震動 → 點畫面任何地方淡出並交給 finishHug；2 分鐘沒人按自動停聲
  - 1 分鐘：準備 3 秒＋引導 57 秒＝60 秒，結束後直接時間到；引導後剩不到 20 秒（CLOSE_EYES_MIN_SECONDS）也直接時間到
  - 中途結束：只有右上角「結束」和返回手勢；引導與變暗期間點畫面沒有反應；中途結束也算抱過，一律交給 finishHug
  - 瀏覽紀錄：S6 那一筆改成 {screen:'breath'}（replaceState），離開時退回地圖
  - iPhone：按時長按鈕時準備音訊並播無聲聲音；支援時設 navigator.audioSession.type＝'playback'（靜音模式通常也能出聲，需實測），離開後改回 'auto'
  - 切到別的 App 再回來：依結束時刻補上進度、重新申請常亮、恢復音訊
  - 開發用：?dev&breath=10 把總時長改成 10 秒
  - 12/17 手機測試回饋修正：白噪音太小聲、沒變化 → 改粉紅雜訊（手機喇叭放不出棕色雜訊的低頻）＋帶通濾波；音量上限 0.25 → 0.7；加風的起伏（每 2～5 秒隨機改音量比例 0.4～1、濾波中心 500～1600 Hz，慢慢滑過去）；數值在 breath.js 最上面的 NOISE、WIND
  - 12/16 呼吸圓圈加光暈（淡綠霧狀，直徑為圓圈 1.5 倍；使用者回饋太淺後加深，並柔化圓圈邊緣，兩者融合看不出邊界）：和圓圈同層縮放、同步變化；亮度隨步驟改變（準備／吐氣後 0.55、吸氣後 0.85、屏氣時漸亮到 1）；取代原本屏氣時的白色外光；閉眼期間保留、跟圓圈一起縮小並變淡；數值是 style.css 的 .breath-circle-wrap 變數
- [ ] 載入畫面（12/17 程式完成，待手機測試）
  - 新增 js/loading.js：loadImage／loadImages（載入並解碼；單張失敗不卡住；最多等 LOAD_TIMEOUT_MS 20 秒）、areLoaded、showLoading／hideLoading；文案 content.js 的 LOADING_TEXT
  - 畫面：暫時沿用開場房間 room.png＋葉子停留循環 leaf-idle-01～03（每秒 4 格），不放小人；contain 完整顯示、底色 #3C3C3C；之後可換專用素材（改 loading.js 最上面）
  - 開場：載入畫面一開始就顯示，開場 19 張圖（main.js 的 INTRO_IMAGES）全部載完才進 S1；?dev 跳過
  - 擁抱：原本 hug.js 一開網頁就載擁抱圖（會和開場圖搶網路）→ 改為地圖建立後背景預載（preloadHugImages）；進 S6 時還沒載完就蓋上載入畫面，載完才播放；載入中返回手勢＝取消擁抱
  - WebP 轉檔這次不做
- [ ] F9 結束、Supabase 串接
- [ ] F10 抱樹日記與最小版選單（12/17 程式完成，待使用者手機測試）
  - 新增 js/menu.js；文案在 content.js 的 MENU_TEXT；樣式在 style.css 最下方，位置與顏色是 :root 的 --menu-* 變數
  - 選單按鈕在地圖右上角；.map-hint 的 right 已讓出按鈕寬度，不重疊
  - 選單三項：抱樹日記、提醒聲開關（與 F8 共用 getSoundOn）、關於與資料來源；F2、F3 完成後再加「重看說明」「修改臂展」
  - 瀏覽紀錄 {screen:'menu'|'diary'|'about'}：返回手勢逐層關閉；日記與關於關閉後回到選單
  - 12/17 補充（待手機測試）：日記每筆顯示 tags（舊紀錄沒有就不顯示）；點文字區（不含「分享」）→ history.go(-2) 回地圖，menu.js 的 popstate 在已回到地圖時呼叫 map.js 的 focusTree（放大到 FOCUS_ZOOM 18、推薦圖標、有位置才顯示距離）；找不到樹顯示「這棵樹被妖精搬走了」；用 pendingFocusId 防連點多退頁；recommend.js 沒改，「換一棵」照原順序
  - 日記：日期小標題（M/D，非今年加年份）底下依新到舊列樹名、區域、短語；沒短語只顯示樹名與區域；頂部小字與 F2 紀錄提醒一致
- [x] F11 分享這次紀錄（12/17 完成並測試）
  - 新增 js/card.js：CARD_STYLE（版面、字級、顏色、字型）在檔案最上面；drawCard 畫 1080×1350；createSharePanel 是預覽＋分享面板（S8、日記共用）
  - 網址 SITE_URL 與文案 SHARE_TEXT 在 content.js
  - S8：按「送出」先存（日記多存 tags）再顯示預覽（分享／回地圖／「放上我的短語」預設不勾）；填寫中按返回手勢＝送出並直接回地圖；預覽中按返回手勢＝回地圖
  - 日記每筆有「分享」→ #share 預覽（自己的勾選、分享、關閉）；返回手勢回日記；舊紀錄沒有 tags 就不畫
  - iPhone：預覽畫好、勾選切換時就先 toBlob，按分享時立刻 navigator.share；網址放 text、不傳 url 欄位；電腦（pointer: coarse 為否）一律直接下載 PNG（Windows 分享視窗接電腦版 LINE 實測沒反應）；手機不支援分享檔案或非取消的失敗 → 下載 PNG
- [ ] F2 說明、F3 臂展
- [ ] F1 開場動畫（12/18 程式完成，待手機測試）
  - 新增 js/intro.js（startIntro）：速度 SIT_FPS／LEAF_FPS／LEAF_IDLE_FPS、葉子位移 LEAF_OFFSET（圖寬／圖高 %）、停留 HOLD_MS、文字淡入 TEXT_FADE_MS 在檔案最上面
  - 防 iPhone 閃爍：每一格預先放一張 img 疊在一起，只切換 visibility；開播前每張都 decode()；用 requestAnimationFrame 依經過時間算格數
  - 舞台 1559:2732 用 container query（cqw／cqh）做 contain 置中，房間、小人、葉子共用；底色 #3C3C3C
  - 文字在 content.js 的 INTRO_TEXT（提示「點一下繼續 · tap to continue」）；淡入完成才接受點擊；點擊時呼叫 breath.js 的 unlockAudio（已 export）
  - storage.js 新增 hug_seen_guide／getSeenGuide；main.js 的 afterIntro 目前沒看過說明也先進 S4（TODO F2：改成進 S2，F2 完成時寫入看過說明）
- [ ] 12/17 晚上：止損檢查

### 12/19–12/21
- [ ] 統一美編（F1–F10 都完成後、測試情境跑之前；AI 在這時要提醒使用者）
  - 地圖底圖顏色：iPhone 上比電腦刺眼、不和諧。原因推測是 style.css 的 .basemap-tint 濾鏡（hue-rotate 35deg 各瀏覽器算法不同、saturate 1.3 在 iPhone 螢幕更鮮豔），濾鏡數值是在電腦螢幕上調的
  - 使用者決定用做法 B：把 .basemap-tint 的濾鏡數值改成 CSS 變數，加進 ?layout 調整視窗（地圖 S4 也能開），讓使用者直接在 iPhone 上調、複製數值貼回
  - 其他畫面（S5、S6 等）的顏色也以 iPhone 看到的為準一起調
- [x] 已修（12/16，待手機確認）：style.css 加 @media (max-width: 600px)，手機上 #app 填滿寬高、不鎖比例；電腦仍維持 9:19.5 置中。原問題：iPhone Safari 開啟時沒有滿版，左右（與上下）有白邊（12/16 使用者回報，附截圖）
  - 推測原因：#app 固定 aspect-ratio 9 / 19.5、高度 100dvh；Safari 有網址列與工具列，可視範圍比 9:19.5 寬，寬度就不夠填滿
  - 可能改法：手機（觸控或窄螢幕）時 #app 改為填滿寬高、不鎖比例；電腦維持手機比例置中（AGENTS.md 規定）
- [ ] 測試情境全部跑一次、修正
- [ ] 部署到 GitHub Pages、產生 QR Code
  - 12/16 Pages 已啟用（main、root）：https://annie99066-design.github.io/ntu-tree-hug/ ；使用者手機確認順利；QR Code 尚未產生
- [ ] 錄 Demo 影片（3 分鐘內）、上傳 YouTube
- [ ] 製作 PDF 簡報（附 prompt 與生成結果截圖）

### 手繪素材（同時進行）
- [ ] 地圖小人、5 個樹圖示（優先）
- [ ] 臂展小人、抱樹循環
- [ ] 開場動畫

## 分區統計結果（12/15 第 3 次，樹圍為 2024 胸徑 × π；node scripts/zone-stats.js --source=trees）
- 結論：三區皆合格；缺樹圍 0 棵
- 第 4 項「80–190 cm 可推薦樹 >50%」：符合與否仍與第 2 次相同（椰林、醉月湖不符，總圖符合），但數字變化大
  - 椰林大道／傅園：87／175（50%）→ 65／181（36%），變差；<80 cm 由 99 增為 128
  - 總圖區：84／162（52%）→ 110／174（63%），變好
  - 醉月湖周邊：114／337（34%）→ 172／344（50%，剛好一半，未過半），大幅改善
- 受保護老樹增加（胸徑 ≥ 80 cm）：椰林 6 → 10、總圖 8 → 15、醉月湖 4 → 37
- 可推薦樹隱蔽度 1／2／3：椰林 84／84／13、總圖 72／36／66、醉月湖 56／94／194
- 檢查結果極端值（未刪除）：胸徑最小 M 0-0_1235 樟樹 1.5 cm、最大 M 0-0_0057 闊葉榕 287 cm；胸徑 <5 cm 10 棵、>150 cm 6 棵；樹高 <2 m 4 棵

## 分區統計結果（12/15 第 2 次，樹圍為 tree_layer 舊資料）
- 條件變更：每區上限 250 → 500（SPEC 第 5 節）；避雷名單改用 SPEC 第 4 節確定名單
- 結論：三區皆合格
- 椰林大道／傅園：合格。喬木 232；5 項符合 4 項
  - 第 4 項仍不符：80–190 cm 可推薦樹 87／175（49.7%），比第 1 次的 88／176（50.0%）略低
- 總圖區：合格。喬木 197；5 項全符合（數字與第 1 次相同；80–190 cm 84／162，52%）
- 醉月湖周邊：合格。喬木 451（上限改為 500 後符合）；5 項符合 4 項
  - 第 4 項仍不符：80–190 cm 可推薦樹 114／337（33.8%），第 1 次為 121／355（34.1%）
  - 區內仍無尖刺類（三區合計有，符合）
- 三區整體：範圍不重疊、每棵樹只屬一區、尖刺 24、蟲蟻 79，皆符合；三區喬木合計 880
- 跟第 1 次相比的變化：
  - 醉月湖周邊：喬木數由 ❌ 變 ✅，整區由不合格變合格；高級避雷 18 → 36（新增銀樺 4、公主椰子 14）；可推薦 355 → 337；可推薦樹隱蔽度 1／2／3：54／96／205 → 54／91／192
  - 椰林大道／傅園：低級避雷 29 → 30（圓果榕列蟲蟻）；高級仍 18（十字葉蒲瓜樹降為只提醒、公主椰子升為高級，一出一進）；可推薦 176 → 175；隱蔽度 80／83／13 → 80／82／13
  - 三區合計蟲蟻 78 → 79
  - 第 4 項「80–190 cm 可推薦樹 >50%」：三區的符合與否都沒有改變（椰林、醉月湖仍不符，總圖符合）
- 三區出現的避雷與提醒樹種（依確定名單）：
  - 高級｜乳汁：黑板樹 13、烏桕 4、銀樺 4、緬梔 4、海檬果 1
  - 高級｜落果：公主椰子 15、大王椰子 11、亞歷山大椰子 5
  - 低級｜尖刺：臺灣海棗 19、雞冠刺桐 4、岩海棗 1
  - 低級｜蟲蟻：正榕 47、大葉雀榕 9、印度橡膠樹 9、垂榕 9、闊葉榕 2、島榕 1、荔枝 1、圓果榕 1
  - 只提醒：蒲葵 100、肯氏南洋杉 19、大葉桃花心木 8、柚子 5、掌葉蘋婆 3、芒果 2、第倫桃 2、十字葉蒲瓜樹 1、叢立孔雀椰子 1、薩里巴斯蒲葵 1

## 分區統計結果（12/15 第 1 次，樹圍為 tree_layer 舊資料；已被第 2 次取代，保留作紀錄）
- 椰林大道／傅園：合格。喬木 232；5 項符合 4 項（第 4 項不符：80–190 cm 可推薦樹 88／176，剛好 50%，未過半）
- 總圖區：合格。喬木 197；5 項全符合
- 醉月湖周邊：不合格。喬木 451（超過 250）；5 項符合 4 項（第 4 項不符：80–190 cm 只佔可推薦樹 34%）；區內無尖刺類
- 三區整體：範圍不重疊、每棵樹只屬一區、尖刺 24 棵、蟲蟻 78 棵，皆符合；三區喬木合計 880
- 疑點：「山茶」（id 490）不在三區；對不上 species.json 的 3 筆都不在三區
- 三區出現的避雷樹種（待使用者核對並附來源）：
  - 高級｜乳汁：黑板樹 13、烏桕 4、緬梔 4、海檬果 1
  - 高級｜落果：大王椰子 11、亞歷山大椰子 5、十字葉蒲瓜樹 1
  - 低級｜尖刺：臺灣海棗 19、雞冠刺桐 4、岩海棗 1
  - 低級｜蟲蟻：正榕 47、大葉雀榕 9、印度橡膠樹 9、垂榕 9、闊葉榕 2、島榕 1、荔枝 1
  - 只提醒：芒果 2
- 三區共 94 種喬木，完整清單用 node scripts/zone-stats.js 查看；可能遺漏、待使用者判斷是否加入名單：圓果榕、蒲葵、薩里巴斯蒲葵、柚子、肯氏南洋杉、叢立孔雀椰子、銀樺、掌葉蘋婆、第倫桃、大葉桃花心木、公主椰子；另「臘腸樹」與「阿勃勒」名稱需確認是否指同一種

## 遇到的問題與解法（簡報反思素材）
- 樹語系統沒有公開下載：透過開發者工具找到 GeoServer WFS 服務，取得座標與樹種
- AI 一度改用舊圖層 ntuga:160316_tree、並用地名推估範圍：之後在 DATA.md 明定指定圖層、禁止圖層與「範圍由使用者畫出」，AGENTS.md 加上「不確定時先問」的規則
- 單棵 API 只帶樹牌編號 co 就能查到 2024 年資料，不必釐清 treeId 與 gid 的對應
- tree_layer 的樹高是舊資料：核對一棵樹後發現不一致，改用單棵查詢 API 補 2024 年數據
- 胸徑不直覺：改用樹圍對照臂展，推算合抱人數
- 熱鬧與安靜難以客觀判斷：改由使用者標記人流熱點（點與線），程式依距離算隱蔽度初判，再由使用者勾選確認
- 預覽頁下載的 zones.json 存在「下載」資料夾，重新整理後讀不到：需手動搬到 data/
- 12/19 S4 獨處按鈕下方加「solo」說明文字（.solitude-wrap／.solitude-label，在按鈕外、不被框包住；文字寫在 index.html）
- 12/19 上線前最佳化：圖片全改讀 .webp（原始 PNG 保留當原稿）；開場逐格圖裁掉透明邊（位移在 js/intro-crop.js，由 js/crop.js 放回原位）；中文字型改用子集（assets/fonts/maruko-subset.woff2，載入失敗退回系統字型）。換素材或新增文案後重跑：`npm install`（第一次）、`npm run images`（約 2.5 分鐘）、`npm run font`；兩者一起 `npm run optimize`。圖卡下載檔名仍是 .png。assets/guide/ 目前沒有圖，畫好後重跑 npm run images
