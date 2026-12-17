-- Free Hug, Tree Hug：Supabase 資料表（SPEC 第 6 節）
-- 使用方式：貼到 Supabase 後台的 SQL Editor 執行一次
-- 網頁用 publishable key 呼叫，身分是 anon；只允許新增與讀取，不能修改、刪除

create table if not exists public.hug_logs (
  -- 用 identity 而不是 serial：anon 新增時不需要額外的序號權限
  id bigint generated always as identity primary key,
  tree_id text not null check (char_length(tree_id) between 1 and 50),
  tags text[] not null default '{}' check (cardinality(tags) <= 9),
  created_at timestamptz not null default now()
);

-- 依樹查次數與熱門 tag
create index if not exists hug_logs_tree_id_idx on public.hug_logs (tree_id);

-- 開 RLS：沒有 policy 允許的動作一律拒絕
alter table public.hug_logs enable row level security;

drop policy if exists "anyone can insert" on public.hug_logs;
create policy "anyone can insert" on public.hug_logs
  for insert to anon, authenticated
  with check (true);

drop policy if exists "anyone can read" on public.hug_logs;
create policy "anyone can read" on public.hug_logs
  for select to anon, authenticated
  using (true);

-- 資料表權限：只給新增與讀取（沒有 update、delete）
revoke all on public.hug_logs from anon, authenticated;
grant select, insert on public.hug_logs to anon, authenticated;
