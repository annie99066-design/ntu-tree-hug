// 樹形（SPEC 第 9 節）：樹種對應樹形、合抱人數、樹形圖路徑；S5（hug.js）與分享圖卡（card.js）共用

// 樹種對應樹形；名單以外都是闊葉
const SHAPE_SPECIES = {
  banyan: ['正榕', '垂榕', '大葉雀榕', '印度橡膠樹', '闊葉榕', '圓果榕', '島榕'],
  conifer: ['龍柏', '羅漢松', '肯氏南洋杉', '小葉南洋杉', '側柏', '木麻黃', '臺灣肖楠', '濕地松'],
  palm: ['蒲葵', '薩里巴斯蒲葵', '臺灣海棗', '岩海棗', '叢立孔雀椰子', '旅人蕉', '大王椰子', '亞歷山大椰子', '公主椰子'],
};
const IMAGE_DIR = 'assets/trees/';
const IMAGE_EXT = '.webp'; // 圖片格式（由 npm run images 轉出）

export function shapeOf(name) {
  return Object.keys(SHAPE_SPECIES).find((k) => SHAPE_SPECIES[k].includes(name)) ?? 'broadleaf';
}

// 合抱人數＝樹圍 ÷ 臂展，無條件進位；缺樹圍時回傳 null
export function peopleNeeded(girthCm, armSpanCm) {
  return girthCm > 0 ? Math.ceil(girthCm / armSpanCm) : null;
}

// 棕櫚類不分粗細；其他依合抱人數分細／粗，缺樹圍用細
export function imageFor(tree, people) {
  const shape = shapeOf(tree.name_zh);
  const size = shape === 'palm' ? '' : (people ?? 1) >= 2 ? '-thick' : '-thin';
  return `${IMAGE_DIR}tree-${shape}${size}${IMAGE_EXT}`;
}

// 分享圖卡疊的貓咪圖（和樹形同座標）：闊葉分粗細、棕櫚與針葉各一張共用、榕樹類尚無（null）
export function catImageFor(tree, people) {
  const shape = shapeOf(tree.name_zh);
  if (shape === 'palm' || shape === 'conifer') return `${IMAGE_DIR}tree-${shape}-cat${IMAGE_EXT}`;
  if (shape !== 'broadleaf') return null;
  return imageFor(tree, people).replace(IMAGE_EXT, `-cat${IMAGE_EXT}`);
}
