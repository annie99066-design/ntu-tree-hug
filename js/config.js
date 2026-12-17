// 環境設定：API key 集中在這裡，依網址自動選用
// CARTO key 已在 CARTO 後台設定網址限制，放在前端是公開的，只能在限定網址使用

const CARTO_KEYS = {
  production: 'cb1_5qki_1_2df2f84c1aa402c407448334', // 只限 annie99066-design.github.io
  local: 'cb1_5qki_2_29a49d8444948b11c6b14b33',      // 只限 localhost、127.0.0.1
};

const LOCAL_HOSTS = ['localhost', '127.0.0.1'];

export const IS_LOCAL = LOCAL_HOSTS.includes(location.hostname);

export const CARTO_API_KEY = IS_LOCAL ? CARTO_KEYS.local : CARTO_KEYS.production;

// Supabase：用 publishable key（sb_publishable_ 開頭，可公開；權限由 RLS 限制）
// 不要放 secret／service_role key
// 兩個都還沒填時，網頁當作連不上：隱藏次數與 tag，紀錄先存本機
export const SUPABASE_URL = 'https://dkihlnvjvjkzzmetgwuu.supabase.co';  // 例：https://xxxx.supabase.co
export const SUPABASE_KEY = 'sb_publishable_ljf5czzrCeNvmHMIzFZPJw_2-g038n7';  // 例：sb_publishable_xxxx
