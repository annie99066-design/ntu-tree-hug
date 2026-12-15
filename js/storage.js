// localStorage 讀寫集中在這裡

const KEYS = {
  footprints: 'hug_footprints', // 抱過的樹 id 清單
};

// 讀取足跡清單（抱過的樹 id）；資料壞掉時回傳空陣列
export function getFootprints() {
  try {
    const list = JSON.parse(localStorage.getItem(KEYS.footprints) || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

// TODO F9：新增足跡 addFootprint(treeId)
