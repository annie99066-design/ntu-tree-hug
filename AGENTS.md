# Free Hug, Tree Hug：AI 工作規則

## 專案
- 單人期末專案，12/21 23:59 交件；手機優先的單頁網頁
- 完整規格在 SPEC.md；資料來源與已驗證事實在 DATA.md；進度在 PROGRESS.md
- 開工先讀 PROGRESS.md；完成一項功能就更新它

## 技術
- HTML + CSS + 原生 JavaScript（ES modules），不用框架、不需建置工具
- 地圖：Leaflet（CDN 載入）
- 後端：Supabase，只存抱樹紀錄與 tag；用 anon key，並以 RLS 限制只能新增與讀取
- 本機儲存：localStorage（臂展、足跡、日記、提醒聲開關、是否看過說明）
- 部署：GitHub Pages

## 資料夾
- index.html
- css/style.css
- js/main.js（畫面切換）、map.js、recommend.js、hug.js、breath.js、end.js（S8 結束）、storage.js、api.js、guide.js（S2 說明、S3 臂展）、paper.js（按鈕手繪感紙片框，自動套到所有 button）
- js/content.js：所有文案、提示語、tag 集中在這裡
- data/trees.json：網頁唯一讀取的資料
- data/raw/：原始資料，不提交、網頁不讀取
- scripts/：資料處理與資料檢查的小程式
- assets/character、assets/trees、assets/intro、assets/guide（S2 姿勢圖 pose-*.png）：手繪素材

## 遇到不確定時
- 動手前，先列出這次要用的資料來源、檔案與步驟，讓使用者確認
- 不要自行更換 SPEC.md 或 DATA.md 指定的資料來源、圖層或套件；需要偏離時，先停下來問
- SPEC.md 或 DATA.md 沒寫清楚的地方，先問，不要猜
- 做資料相關工作前，先讀 DATA.md
- 不要用地名推估座標；Demo 區域範圍與地標一律以 data/zones.json 為準，缺少時請使用者在 zone-preview.html 畫出並下載

## 寫程式規則
- 一次只做一個功能，對應 SPEC.md 的編號（例如 F3）
- 只改需要改的檔案與函式，不重寫整個檔案
- 新增套件前先詢問
- 註解用繁體中文，變數與函式名稱用英文
- 版面以手機直式比例為準；在電腦上維持手機比例、依視窗高度縮放置中
- 演算法分數不能出現在畫面上
- 素材還沒畫好時，用簡單色塊佔位，檔名照 SPEC.md 預留
- 網址加上 ?dev 可跳過開場動畫（只供開發測試，畫面上不顯示）

## 完成一項功能時的檢查（簡短回報即可）
1. 列出這次改了哪些檔案，確認沒有改到無關的檔案
2. 寫出 2–4 個請使用者在手機上測試的重點
3. 提醒使用者：打開網頁按 F12，Console 若有紅字，把該行貼回來
4. 更新 PROGRESS.md，並提醒使用者 commit
- 不要自行安裝瀏覽器測試工具或開瀏覽器測試

## 資料規則
- 對臺大樹語伺服器的請求只在 scripts/ 裡執行，每秒最多 1 次
- 修改 data/trees.json 後，執行資料檢查小程式
- 網頁頁尾標示「資料來源：國立臺灣大學樹語系統」

## 省 token
- 回覆只給修改的片段和一句說明，不貼整個檔案
- 不要讀完整的 trees.json，需要時只看前 3 筆
- 每次只處理目前的任務，不主動延伸其他功能

## 課程規定
- 作業要附 prompt 與生成結果的截圖；完成重要步驟時，提醒使用者截圖

## 工具分工
- Claude Code（主力）：架構、核心功能（F4–F9）、Supabase 串接、資料抓取與整理、最後檢查
- Gemini（輔助）：樣式微調、文案修改、大段錯誤訊息的初步除錯、資料檢查小程式
- 換工具時：先更新 PROGRESS.md，讓另一個工具接得上
- 規格或流程要改時：使用者回到 Claude 對話討論，確定後再更新 SPEC.md

## 對話與模型
- 遇到以下情況，提醒使用者開新對話：完成一項功能、要換模型、要換類型的工作、對話已經很長
- 結束對話前：更新 PROGRESS.md（完成了什麼、下一步、遇到的問題）
- 模型建議：git、文件、文字與小調整用 Sonnet；資料整理、推薦演算法、擁抱與調息流程、Supabase 串接用 Opus
- 同一個 bug 修了兩三輪仍未解決：建議使用者開新對話並改用 Opus
