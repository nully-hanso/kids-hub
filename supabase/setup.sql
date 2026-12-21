-- 틈틈의 세계: 가족 열쇠(로그인) 하나 + 프로필 여럿
-- Supabase SQL Editor에 통째로 붙여 넣고 Run. 여러 번 실행해도 괜찮아요.
-- 잠금 원칙: 로그인한 가족 계정은 자기 가족의 프로필·진도·기록만 읽고 쓴다. 로그인 안 한 사람은 아무것도 못 본다.

-- 1. 프로필: 아이·부모 한 사람씩
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  family uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 20),
  kind text not null default 'child' check (kind in ('child', 'parent')),
  daily_minutes int check (daily_minutes is null or daily_minutes between 0 and 600), -- null = 제한 없음(부모)
  picture text,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists profiles_family on public.profiles (family);

-- 2. 앱별 진도: 프로필마다, 앱마다 한 덩어리(각 앱의 localStorage 값)
create table if not exists public.app_state (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  app text not null check (app ~ '^[a-z0-9-]{2,30}$'),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (profile_id, app)
);

-- 3. 놀이 기록: 언제 무엇을 몇 분. 하루 40분·쉬기·추천을 여기서 계산
create table if not exists public.play_log (
  id bigint generated always as identity primary key,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  app text not null check (app ~ '^[a-z0-9-]{2,30}$'),
  kind text not null default 'play' check (kind in ('play', 'rest', 'story')),
  started_at timestamptz not null,
  ended_at timestamptz,
  device text check (device is null or char_length(device) <= 40)
);
create index if not exists play_log_profile_time on public.play_log (profile_id, started_at desc);
-- 같은 기록을 두 번 보내도(응답을 못 받아 다시 보낼 때) 한 줄만. 이미 겹친 줄은 끝 시각이 가장 늦은 것(같으면 나중 것) 하나만 남기고 지운 뒤 잠금
delete from public.play_log a using public.play_log b
  where a.profile_id = b.profile_id and a.device = b.device and a.started_at = b.started_at
    and (coalesce(a.ended_at, a.started_at), a.id) < (coalesce(b.ended_at, b.started_at), b.id);
create unique index if not exists play_log_once on public.play_log (profile_id, device, started_at);

-- 내 가족 프로필인가
create or replace function public.is_my_profile(pid uuid)
returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.profiles where id = pid and family = auth.uid()) $$;

-- 잠금 켜기
alter table public.profiles  enable row level security;
alter table public.app_state enable row level security;
alter table public.play_log  enable row level security;

drop policy if exists "profiles: my family" on public.profiles;
create policy "profiles: my family" on public.profiles
  for all to authenticated using (family = auth.uid()) with check (family = auth.uid());

drop policy if exists "app_state: my family" on public.app_state;
create policy "app_state: my family" on public.app_state
  for all to authenticated using (public.is_my_profile(profile_id)) with check (public.is_my_profile(profile_id));

drop policy if exists "play_log: my family" on public.play_log;
create policy "play_log: my family" on public.play_log
  for all to authenticated using (public.is_my_profile(profile_id)) with check (public.is_my_profile(profile_id));

-- 앱에서 쓰려면 표를 열어 줘야 함(로그인한 사람만). 로그인 안 한 사람(anon)에게는 닫음
revoke all on public.profiles, public.app_state, public.play_log from anon;
grant select, insert, update, delete on public.profiles, public.app_state, public.play_log to authenticated;
grant execute on function public.is_my_profile(uuid) to authenticated;
revoke execute on function public.is_my_profile(uuid) from anon, public;

-- 진도를 고칠 때마다 시간 자동 기록
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
drop trigger if exists app_state_touch on public.app_state;
create trigger app_state_touch before update on public.app_state
  for each row execute function public.touch_updated_at();

-- 4. 누름 세기: 아이가 어떤 단추를 누르는지. 날짜·사람·기기·앱·화면·단추 이름별 횟수만(위치·시각·입력한 글자는 없음)
--    기기마다 그날 누적 횟수를 덮어써요(같은 줄을 다시 보내도 늘지 않음)
create table if not exists public.tap_count (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  device text not null check (char_length(device) <= 40),
  day date not null,
  app text not null check (app ~ '^[a-z0-9-]{2,30}$'),
  screen text not null default '' check (char_length(screen) <= 40),
  label text not null check (char_length(label) between 1 and 40),
  n int not null check (n between 0 and 100000),
  updated_at timestamptz not null default now(),
  primary key (profile_id, device, day, app, screen, label)
);
create index if not exists tap_count_day on public.tap_count (profile_id, day desc);
alter table public.tap_count enable row level security;
drop policy if exists "tap_count: my family" on public.tap_count;
create policy "tap_count: my family" on public.tap_count
  for all to authenticated using (public.is_my_profile(profile_id)) with check (public.is_my_profile(profile_id));
revoke all on public.tap_count from anon;
grant select, insert, update, delete on public.tap_count to authenticated;
drop trigger if exists tap_count_touch on public.tap_count;
create trigger tap_count_touch before update on public.tap_count
  for each row execute function public.touch_updated_at();

-- 5. 마지막 이야기 켜고 끄기(아이마다, 기본 켬). 끄면 놀이 시간이 끝날 때 이야기 없이 '오늘은 여기까지'
alter table public.profiles add column if not exists story boolean not null default true;
