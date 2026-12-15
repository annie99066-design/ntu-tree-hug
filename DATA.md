# 資料來源與已驗證事實

做任何資料相關工作前，先讀這份文件。標示「已驗證」的內容是使用者實際測試過的結果；「未驗證」的內容使用前要先測試。

## 1. 來源
- 臺大樹語系統：https://map.ntu.edu.tw/ntutree/
- 後端為 GeoServer，提供 WMS／WFS 服務

## 2. WFS 端點（已驗證）
- 端點：https://map.ntu.edu.tw/geontutree/ntutree_workspace/wfs
- 參數：service=WFS&version=1.0.0&request=GetFeature&outputFormat=application/json&srsName=EPSG:4326
- 原生座標系為 EPSG:3826（TWD97）；加 srsName=EPSG:4326 會直接回傳經緯度
- 可用 maxFeatures 限制筆數、propertyName 限制欄位、CQL_FILTER 篩選、BBOX 框選範圍
- 一律使用 version=1.0.0（已驗證座標順序為「經度, 緯度」）。新程式不要改用 1.1.0：搭配 EPSG:4326 時座標順序可能變成「緯度, 經度」（Claude Code 實測：先前用 1.1.0 抓的 JSON 快取順序是正確的「經度, 緯度」，可以沿用；但為了一致，新的請求統一用 1.0.0）。需要分頁時，改用 1.0.0 加 BBOX 分區塊抓取
- 檢查方法：座標第一個數字約 121.5（經度）、第二個約 25.0（緯度）
- 列出所有圖層：request=GetCapabilities；查欄位：request=DescribeFeatureType&typeName=圖層名稱

## 3. 指定使用的圖層

### ntutree_workspace:tree_with_index（主要來源，已驗證）
- 全部約 15,578 筆（含校外與其他校區）
- 已驗證的欄位：gid、tree_db_id、co（樹牌編號，例如「M 41-60_0077」，含空格）、campus、tree_color、tree_protection_co、tree_hundred_co、season_spring／summer／autumn／winter、common
- 中英文名、學名欄位常為 null，名稱一律改用 tree_db_id 對照 species.json
- tree_db_id 可能為 null；co 可能是「new_xxxxxx」這類未掛牌編號，兩者都要另外處理
- tree_db_id 不一定是數字 id（Claude Code 實測）：有時直接是中文樹名（例如「楓香」），也出現過「citrus sp.」與空值。對照 species.json 時，要同時比對 id 與中文名（去除前後空白），對不上的要列出來
- campus：校總區為 campusTaipeiMain；網站本身會排除 campusHsinchu、campusOutsideDorm

### ntutree_workspace:tree_layer（只借用樹圍做初步統計，已驗證）
- 欄位：co、tree_db_id、tree_height、tree_perimeter（樹圍，cm）、tree_health、tree_photo、tree_protection_co 等
- 樹高、樹圍都是舊資料，不是 2024 年普查數據
- 共 20,283 筆（全部校區），含 map_source = felling 的伐除紀錄；使用時必須排除 felling，避免把已砍掉的樹放進地圖（Claude Code 實測）
- latitude、longitude 欄位為 0，不能用；座標請取 the_geom，或改用 tree_with_index
- 核對例子：M 41-60_0077（白千層）
  - tree_layer：樹高 9.8 m、樹圍 248 cm
  - 樹語頁面（2024-11-06 普查）：樹高 18.4 m、胸徑 81.2 cm（樹圍約 255 cm）
  - 結論：樹圍可做初步參考，樹高不可用

### 其他圖層（存在，但內容未驗證）
- tree_protection_view（樹木保護）、tree_with_chinese、tree_with_gid、tree_with_co、tree_with_mobile、tree_felling_view（伐除）、tree_question_view、tree_question_feedback_view

## 4. 禁止使用
- ntuga:160316_tree：舊資料，名稱有亂碼，沒有 tree_db_id

## 5. 單棵查詢 API（部分驗證）
- 樹語網頁點一棵樹時會發出 get?treeId=…&co=…
- 只帶 co 即可查詢（Claude Code 實測）：get?co=E%200-0_0017 回傳 200，結果正確，不需要 treeId。co 中的空格要編碼為 %20
- 已驗證的回傳結構：
  - tree：gid、theGeom（TWD97 座標，例如 POINT (304173.63 2767661.86)）
  - treeDb：id、chineseTreeName、englishTreeName 等
  - treeRegistration：treeHeight 等最新調查數據
  - treeRegistrationOriginal：原始登記資料
- 已解決：改用 co 查詢，不需要釐清 treeId 與 gid 的對應關係
- 每秒最多 1 筆請求；只查篩選後三區的喬木

## 6. 樹種清單：data/raw/species.json（已驗證）
- 來自 listAll API，共 475 種；編碼為 UTF-8（含 BOM），讀取時用 utf-8-sig
- 結構：{ success, totalCount, rows: [...] }
- rows 欄位：id、chineseTreeName、englishTreeName、scientificTreeName、growthFrom（喬木、灌木等）、season* 等
- id 對應 tree_with_index 的 tree_db_id（已驗證：tree_db_id「100」= 梅）
- 中文名可能有前後空白，比對前要先去除
- id 1 為「未設定」
- 資料疑點：id 490 中文名「山茶」，學名卻是 Toxicodendron succedaneum（野漆樹）

## 7. 地標與 Demo 區域座標
- 以 data/zones.json 為準（由使用者在 zone-preview.html 畫出並下載；尚未建立）
- 內容：三區範圍（醉月湖周邊、總圖區、椰林大道／傅園）、地標、人流熱點（點或線）
- 需要的地標：醉月湖、總圖、小福、傅鐘、校門、傅園
- 不得以地名推估座標；檔案不存在或缺項目時，請使用者補上
- 座標順序一律為 [lat, lng]（緯度在前，約 25.0；經度在後，約 121.5），與 WFS 回傳的 [lng, lat] 相反
- 格式：
  ```json
  {
    "zones": [
      { "name": "醉月湖周邊", "polygon": [[25.02, 121.53], [25.02, 121.54], ...], "busyQuietConfirmed": false }
    ],
    "landmarks": [{ "name": "醉月湖", "lat": 25.02, "lng": 121.53 }],
    "hotspots": [
      { "name": "小福門口", "type": "point", "lat": 25.01, "lng": 121.54 },
      { "name": "椰林大道", "type": "line", "line": [[25.017, 121.535], [25.017, 121.540]] }
    ]
  }
  ```
- hotspots：人流熱點。點（type: point）用在門口、廣場、餐廳；線（type: line）用在整條都熱鬧的道路，line 為依序的頂點
- busyQuietConfirmed：使用者在 zone-preview.html 勾選「熱鬧與安靜：已確認」的結果（SPEC 第 5 節第 5 項）
- 矩形也存成 4 個頂點的 polygon；zone-preview.html 開啟時若已有 data/zones.json 會自動載入，可繼續修改

## 8. 使用規範
- 只抓三個 Demo 區需要的資料；抓一次存成檔案，之後都讀檔案
- 例外：為了決定範圍，可一次抓校總區資料做分析（特色樹分布圖），只存在 data/raw/，不上傳、不放進網站
- 原始資料放在 data/raw/（不上傳 GitHub）；網站只放 data/trees.json 的三區資料
- 網頁頁尾標示「資料來源：國立臺灣大學樹語系統」

## 9. data/trees.json 的產生與處理方式（12/15 使用者決定）
- 產生：node scripts/build-trees.js（只讀本機：campus_trees.json、registration/、species.json、zones.json）；之後執行 node scripts/check-trees.js
- 樹高與胸徑以單棵 API 的 treeRegistration 為準（treeHeight、treePath）；名稱與學名用 species.json
- 樹圍＝胸徑 × π（取到小數一位）
- 只有 2012 年資料的 11 棵：直接使用，以 survey_year 標示調查年份
- 缺胸徑的 3 棵（N 0-0_0027、N 0-0_0047、N 0-0_0201）：改用 tree_layer 舊樹圍，girth_source 標 tree_layer，dbh_cm 留 null；舊資料也沒有時 girth_cm 為 null（不推薦，仍顯示在地圖）
  - 三棵都有舊樹圍（20.26、61.26、9.44 cm），但數值偏小，可能原本就是胸徑，待使用者判斷
- 山櫻花 W 11-20_0077 胸徑「18.14(分枝點)」：取 18.14，measure_note 標「非標準量測位置」
- 受保護老樹：有 tree_protection_co，或胸徑 ≥ 80 cm，或樹圍 ≥ 250 cm
- 隱蔽度：與 zone-stats.js 相同的熱點距離算法
- note 留空：提醒文字之後由 js/content.js 依樹種提供
- SPEC 第 5 節以外另加的欄位：survey_year（調查年份）、girth_source（registration／tree_layer）、measure_note（量測備註）
- 不放進 trees.json：調查人姓名、照片路徑等單棵 API 的其他欄位
- 極端值（胸徑 < 5 或 > 150 cm、樹高 < 2 或 > 35 m、樹圍 < 10 或 > 500 cm）只由 check-trees.js 列出，不自動刪除
