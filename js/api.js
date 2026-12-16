// 後端（Supabase）存取集中在這裡

/**
 * 某棵樹的抱過次數與熱門 tag
 * @param {string} treeId 樹牌編號
 * @returns {Promise<{count:number, topTags:string[]}|null>} null＝拿不到資料，畫面隱藏這兩行（SPEC 第 8 節）
 */
export async function getHugStats(treeId) {
  // TODO：串接 Supabase 的 hug_logs
  return null;
}
