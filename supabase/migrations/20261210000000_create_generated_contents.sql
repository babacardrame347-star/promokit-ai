create table if not exists public.generated_contents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('ad', 'social', 'product', 'video')),
  title text not null,
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists generated_contents_user_created_at_idx
  on public.generated_contents (user_id, created_at desc);

alter table public.generated_contents enable row level security;

create policy "Users can read their own generated content"
  on public.generated_contents for select
  using (auth.uid() = user_id);

create policy "Users can create their own generated content"
  on public.generated_contents for insert
  with check (auth.uid() = user_id);

create policy "Users can delete their own generated content"
  on public.generated_contents for delete
  using (auth.uid() = user_id);

create table if not exists public.generation_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  month_start date not null,
  used_count integer not null check (used_count between 0 and 10),
  primary key (user_id, month_start)
);

alter table public.generation_usage enable row level security;
revoke all on public.generation_usage from anon, authenticated;

create or replace function public.reserve_generation()
returns table (allowed boolean, used_count integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  current_month date := date_trunc('month', now())::date;
  reserved_count integer;
begin
  if caller_id is null then
    raise exception 'Authentication required';
  end if;

  insert into public.generation_usage as usage (user_id, month_start, used_count)
  values (caller_id, current_month, 1)
  on conflict (user_id, month_start)
  do update set used_count = usage.used_count + 1
  where usage.used_count < 10
  returning usage.used_count into reserved_count;

  if reserved_count is null then
    return query select false, 10;
    return;
  end if;

  return query select true, reserved_count;
end;
$$;

revoke all on function public.reserve_generation() from public, anon;
grant execute on function public.reserve_generation() to authenticated;
