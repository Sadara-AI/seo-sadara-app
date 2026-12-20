-- Sadara SEO: plans, drafts, approvals, credit ledger
create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  site_id uuid not null references public.sites(id) on delete cascade,
  status text not null default 'draft',
  brief text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.plan_pages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id uuid not null references public.plans(id) on delete cascade,
  site_id uuid not null references public.sites(id) on delete cascade,
  position int not null default 0,
  keyword text not null default '',
  page_type text not null default 'comparison',
  intent text not null default 'commercial',
  priority int not null default 3,
  reason text not null default '',
  status text not null default 'planned',
  created_at timestamptz not null default now()
);

create table if not exists public.drafts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  site_id uuid not null references public.sites(id) on delete cascade,
  plan_page_id uuid references public.plan_pages(id) on delete set null,
  title text not null default '',
  slug text not null default '',
  h1 text not null default '',
  body_md text not null default '',
  faq jsonb not null default '[]'::jsonb,
  jsonld jsonb not null default '{}'::jsonb,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.approvals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  draft_id uuid not null references public.drafts(id) on delete cascade,
  decision text not null,
  note text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.credit_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  delta int not null,
  reason text not null default '',
  ref_type text,
  ref_id uuid,
  balance_after int not null,
  created_at timestamptz not null default now()
);

create index if not exists plans_user_idx on public.plans(user_id);
create index if not exists plan_pages_plan_idx on public.plan_pages(plan_id);
create index if not exists plan_pages_user_idx on public.plan_pages(user_id);
create index if not exists drafts_user_idx on public.drafts(user_id);
create index if not exists drafts_site_idx on public.drafts(site_id);
create index if not exists approvals_user_idx on public.approvals(user_id);
create index if not exists credit_ledger_user_idx on public.credit_ledger(user_id, created_at desc);

alter table public.plans enable row level security;
alter table public.plan_pages enable row level security;
alter table public.drafts enable row level security;
alter table public.approvals enable row level security;
alter table public.credit_ledger enable row level security;

do $$
declare t text;
begin
  foreach t in array array['plans','plan_pages','drafts','approvals','credit_ledger'] loop
    execute format('drop policy if exists %I_owner_select on public.%I', t, t);
    execute format('drop policy if exists %I_owner_insert on public.%I', t, t);
    execute format('drop policy if exists %I_owner_update on public.%I', t, t);
    execute format('drop policy if exists %I_owner_delete on public.%I', t, t);
    execute format('create policy %I_owner_select on public.%I for select using (user_id = auth.uid() or exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin))', t, t);
    execute format('create policy %I_owner_insert on public.%I for insert with check (user_id = auth.uid())', t, t);
    execute format('create policy %I_owner_update on public.%I for update using (user_id = auth.uid()) with check (user_id = auth.uid())', t, t);
    execute format('create policy %I_owner_delete on public.%I for delete using (user_id = auth.uid())', t, t);
  end loop;
end $$;

create or replace function public.spend_credits(p_amount int, p_reason text, p_ref_type text default null, p_ref_id uuid default null)
returns int language plpgsql security definer set search_path = public as $$
declare v_balance int;
begin
  if p_amount is null or p_amount <= 0 then raise exception 'invalid amount'; end if;
  update public.profiles set credits = credits - p_amount
    where id = auth.uid() and credits >= p_amount
    returning credits into v_balance;
  if v_balance is null then raise exception 'insufficient credits'; end if;
  insert into public.credit_ledger(user_id, delta, reason, ref_type, ref_id, balance_after)
    values (auth.uid(), -p_amount, coalesce(p_reason,''), p_ref_type, p_ref_id, v_balance);
  return v_balance;
end $$;

grant execute on function public.spend_credits(int, text, text, uuid) to authenticated;
