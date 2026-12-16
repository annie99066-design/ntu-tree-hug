// 所有文案、提示語、tag 集中在這裡

export const DATA_SOURCE = '資料來源：國立臺灣大學樹語系統';

// 底圖版權標示（換底圖時一起改）
export const MAP_ATTRIBUTION =
  '底圖：© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'
  + ' © <a href="https://carto.com/attributions" target="_blank" rel="noopener">CARTO</a>';

export const MAP_TEXT = {
  btnGps: '用 GPS 定位',
  btnTap: '點地圖選位置',
  btnLandmark: '從地標選',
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
