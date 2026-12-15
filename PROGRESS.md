# 進度紀錄

## 目前狀態
- 12/15：資料前處理進行中；三區範圍、地標、人流熱點已畫好（data/zones.json），尚未開始寫網頁程式

## 交接（下一個對話從這裡開始）
- 開工先讀：AGENTS.md、DATA.md、SPEC.md 第 4、5 節、本檔
- 已完成：
  - data/zones.json：三區（椰林大道／傅園 12 頂點、總圖區 6 頂點、醉月湖周邊 4 頂點，三區皆已勾選熱鬧與安靜確認）、6 個地標、14 個人流熱點（點 9、線 5）
  - data/raw/campus_trees.json：校總區 9,568 筆（喬木 8,426），含樹種、樹圍（tree_layer 舊資料）、避雷、受保護老樹；由 scripts/fetch-wfs.js 產生
  - scripts/zone-preview.html：開發用畫範圍工具（Live Server 開啟；下載的 zones.json 要手動搬到 data/ 覆蓋）
  - scripts/hazards.js：避雷與提醒樹種候選名單（SPEC 第 4 節，尚未核對）
- 下一步（依序）：
  1. 新增 scripts/ 分區統計程式：讀 data/zones.json ＋ data/raw/campus_trees.json，依 SPEC 第 5 節合格標準逐區回報（喬木 150–250、5 項中至少 4 項、三區合計尖刺＋蟲蟻、範圍不重疊、每棵樹只屬一區），並列出各區出現的避雷樹種
  2. 使用者核對三區出現的避雷樹種並附來源；不合格時使用者回預覽頁調整範圍
  3. 步驟 5：只對三區喬木查單棵 API（只帶 co，空格編碼 %20，每秒最多 1 筆，背景執行、逐筆存到 data/raw 可續查）
  4. 用 2024 年樹圍重跑分區統計 → 輸出 data/trees.json（privacy 用熱點距離：<30 m＝1、30–60 m＝2、≥60 m＝3）→ 資料檢查小程式（SPEC 第 11 節）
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
  - [ ] 依 zones.json 做分區統計，對照合格標準（SPEC 第 5 節）
  - [ ] 步驟 5：逐棵查單棵 API（只帶 co，每秒 1 次）並輸出 data/trees.json
- [ ] 統計三區的樹數、避雷樹、老樹，確認區域是否合適
- [ ] 核對三區實際出現的避雷樹種（附來源）
- [x] 標記 10–20 個人流熱點（14 個，在 zone-preview.html 標記）；隱蔽度估算待輸出 trees.json 時計算
- [ ] 資料檢查小程式

### 12/16–12/18
- [ ] F4 地圖、F5 推薦
- [ ] F6 互動畫面、F7 擁抱
- [ ] F8 調息、F9 結束、Supabase 串接
- [ ] F2 說明、F3 臂展、F10 日記
- [ ] F1 開場動畫
- [ ] 12/17 晚上：止損檢查

### 12/19–12/21
- [ ] 測試情境全部跑一次、修正
- [ ] 部署到 GitHub Pages、產生 QR Code
- [ ] 錄 Demo 影片（3 分鐘內）、上傳 YouTube
- [ ] 製作 PDF 簡報（附 prompt 與生成結果截圖）

### 手繪素材（同時進行）
- [ ] 地圖小人、5 個樹圖示（優先）
- [ ] 臂展小人、抱樹循環
- [ ] 開場動畫

## 遇到的問題與解法（簡報反思素材）
- 樹語系統沒有公開下載：透過開發者工具找到 GeoServer WFS 服務，取得座標與樹種
- AI 一度改用舊圖層 ntuga:160316_tree、並用地名推估範圍：之後在 DATA.md 明定指定圖層、禁止圖層與「範圍由使用者畫出」，AGENTS.md 加上「不確定時先問」的規則
- 單棵 API 只帶樹牌編號 co 就能查到 2024 年資料，不必釐清 treeId 與 gid 的對應
- tree_layer 的樹高是舊資料：核對一棵樹後發現不一致，改用單棵查詢 API 補 2024 年數據
- 胸徑不直覺：改用樹圍對照臂展，推算合抱人數
- 熱鬧與安靜難以客觀判斷：改由使用者標記人流熱點（點與線），程式依距離算隱蔽度初判，再由使用者勾選確認
- 預覽頁下載的 zones.json 存在「下載」資料夾，重新整理後讀不到：需手動搬到 data/
