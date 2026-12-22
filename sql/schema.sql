-- Supabase 초기 구성 초안. 현재 API와 DB 모듈이 사용하는 세 테이블을 기록한다.
-- 적용 전 기존 item.id가 text 또는 varchar인지와 권한 정책을 확인한다.
begin;

create table if not exists public.aichat(
    id uuid primary key,
    user_id text,
    question text,
    answer text,
    model text,
    created_at timestamptz default now()
);

-- board와 item의 id는 기존 Python 코드가 날짜 기반 문자열로 생성한다.
create table if not exists public.board(
    id text primary key,
    title text not null,
    content text not null,
    created_at timestamptz default now()
);

create table if not exists public.item(
    id text primary key,
    name text not null,
    price integer not null check (price >= 0),
    rate double precision not null check (rate >= 0),
    created_at timestamptz default now(),
    updated_at timestamptz default now()
);

-- updated_at 기본값은 등록 시에만 적용된다. 수정 시 갱신 방식은 적용 전에 확인한다.
create table if not exists public.category(
    id uuid primary key default gen_random_uuid(),
    name text not null unique check (btrim(name) <> '')
);

alter table public.item
    add column if not exists category_id uuid references public.category(id),
    add column if not exists description text,
    add column if not exists image_url text;

create table if not exists public.item_option(
    id uuid primary key default gen_random_uuid(),
    item_id text not null references public.item(id) on delete cascade,
    color text not null check (btrim(color) <> ''),
    size text not null check (btrim(size) <> ''),
    stock integer not null default 0 check (stock >= 0),
    unique (item_id, color, size)
);

-- 상품 분류와 옵션은 공개 조회만 허용한다. 쓰기는 권한이 있는 서버에서 처리한다.
alter table public.category enable row level security;
alter table public.item_option enable row level security;
grant select on public.category, public.item_option to anon, authenticated;
drop policy if exists catalog_read on public.category;
create policy catalog_read on public.category for select to anon, authenticated using (true);
drop policy if exists options_read on public.item_option;
create policy options_read on public.item_option for select to anon, authenticated using (true);
commit;
