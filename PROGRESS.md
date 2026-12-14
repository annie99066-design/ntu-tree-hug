# 進度紀錄

## 目前狀態
- 架構與規格完成（12/14），尚未開始寫程式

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
- [ ] 抓三區的樹，補上 2024 年數據，輸出 data/trees.json
- [ ] 統計三區的樹數、避雷樹、老樹，確認區域是否合適
- [ ] 核對三區實際出現的避雷樹種（附來源）
- [ ] 標記 10–20 個人流熱點，估算隱蔽度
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
- tree_layer 的樹高是舊資料：核對一棵樹後發現不一致，改用單棵查詢 API 補 2024 年數據
- 胸徑不直覺：改用樹圍對照臂展，推算合抱人數
