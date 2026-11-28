-- Convites para jogar dominó (etapa 1). Aditivo: não altera nem apaga dados existentes.

create table public.domino_invites (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  constraint domino_invites_distinct_users check (sender_id <> recipient_id)
);

create index domino_invites_recipient_idx on public.domino_invites (recipient_id, status, created_at desc);
create index domino_invites_sender_idx on public.domino_invites (sender_id, created_at desc);
-- no máximo um convite pendente por remetente (evita spam)
create unique index domino_invites_one_pending_per_sender
on public.domino_invites (sender_id) where status = 'pending';

alter table public.domino_invites enable row level security;
revoke all on public.domino_invites from public, anon;
grant select, insert on public.domino_invites to authenticated;
grant update (status, responded_at) on public.domino_invites to authenticated;

create policy domino_invites_select_participants
on public.domino_invites for select to authenticated
using ((select public.is_active_user()) and (sender_id = (select auth.uid()) or recipient_id = (select auth.uid())));

create policy domino_invites_insert_sender
on public.domino_invites for insert to authenticated
with check (
  sender_id = (select auth.uid())
  and recipient_id <> (select auth.uid())
  and (select public.is_active_user())
  and (select public.is_active_profile(recipient_id))
);

create policy domino_invites_reply_recipient
on public.domino_invites for update to authenticated
using (recipient_id = (select auth.uid()) and status = 'pending' and expires_at > now() and (select public.is_active_user()))
with check (recipient_id = (select auth.uid()) and status in ('accepted', 'declined') and (select public.is_active_user()));

create policy domino_invites_cancel_sender
on public.domino_invites for update to authenticated
using (sender_id = (select auth.uid()) and status = 'pending' and (select public.is_active_user()))
with check (sender_id = (select auth.uid()) and status = 'cancelled' and (select public.is_active_user()));

-- Lista os meus convites ainda válidos (enviados ou recebidos), com os nomes.
create or replace function public.list_my_domino_invites()
returns table(
  id uuid, sender_id uuid, recipient_id uuid,
  sender_name text, recipient_name text,
  status text, expires_at timestamptz, created_at timestamptz, responded_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, i.sender_id, i.recipient_id,
         coalesce(s.nome, 'Colega'), coalesce(r.nome, 'Colega'),
         i.status, i.expires_at, i.created_at, i.responded_at
  from public.domino_invites i
  left join public.profiles s on s.id = i.sender_id
  left join public.profiles r on r.id = i.recipient_id
  where (i.sender_id = (select auth.uid()) or i.recipient_id = (select auth.uid()))
    and i.expires_at > now() - interval '1 hour'
    and (select public.is_active_user())
  order by i.created_at desc
  limit 20;
$$;
revoke all on function public.list_my_domino_invites() from public, anon, authenticated;
grant execute on function public.list_my_domino_invites() to authenticated;

-- Realtime: o convite chega ao vivo (as regras de acesso acima continuam valendo).
alter publication supabase_realtime add table public.domino_invites;
