-- Fonte : à coller une fois dans Supabase, SQL Editor, puis Run. Peut être relancé sans risque.
create table if not exists public.docs (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (length(id) between 1 and 80),
  t bigint not null,
  d jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists docs_user_updated on public.docs (user_id, updated_at);

-- Chacun ne voit et n'écrit que ses propres lignes.
alter table public.docs enable row level security;
revoke all on public.docs from anon, authenticated;
grant select, insert, update on public.docs to authenticated;
drop policy if exists "lire les siens" on public.docs;
drop policy if exists "ajouter les siens" on public.docs;
drop policy if exists "modifier les siens" on public.docs;
create policy "lire les siens" on public.docs for select to authenticated using ((select auth.uid()) = user_id);
create policy "ajouter les siens" on public.docs for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "modifier les siens" on public.docs for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Une version plus ancienne, envoyée en retard par un appareil hors ligne, n'écrase pas une plus récente.
create or replace function public.docs_touch() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.t < old.t then return null; end if;
  new.updated_at := clock_timestamp();
  return new;
end $$;
drop trigger if exists docs_touch on public.docs;
create trigger docs_touch before insert or update on public.docs for each row execute function public.docs_touch();
