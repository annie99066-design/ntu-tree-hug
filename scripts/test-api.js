// 測試：不從瀏覽器送出時，樹語單棵查詢 API 是否可用（只送 1 次請求）
const url = 'https://map.ntu.edu.tw/ntutree/permitAll/treeRegistration/get?treeId=18704&co=M%2041-60_0512';

try {
  const res = await fetch(url);
  console.log('狀態碼：', res.status);
  const text = await res.text();
  if (!res.ok) {
    console.log('失敗，回傳內容前 200 字：', text.slice(0, 200));
  } else {
    const data = JSON.parse(text);
    const r = data.treeRegistrationOriginal;
    console.log('樹牌編號：', r.co);
    console.log('樹高(m)：', r.treeHeight);
    console.log('胸徑(cm)：', r.treePath);
    console.log('調查時間：', r.investigationTime);
    console.log('中文名：', data.treeDb?.chineseTreeName);
  }
} catch (err) {
  console.log('連線錯誤：', err.message);
}
