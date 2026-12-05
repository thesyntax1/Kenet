-- 0.29.0 · Gerçek hesaplar ve hesaba bağlı veri.
-- Supabase Auth kullanıcısı ile cihaz vitrini (players) ve tam durum yedeği
-- (snapshots) tek bir user_id üzerinden bağlanır. RLS her satırı yalnızca
-- sahibine açar; anon rolü snapshots tablosunu okuyamaz.

create table if not exists public.snapshots (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.snapshots add column if not exists device_id text;
alter table public.snapshots add column if not exists schema_version integer not null default 1;
alter table public.snapshots add column if not exists created_at timestamptz not null default now();

alter table public.snapshots enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'snapshots' and policyname = 'snapshots_own'
  ) then
    create policy snapshots_own on public.snapshots
      for all to authenticated
      using (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;
end $$;

revoke all on table public.snapshots from anon;
grant select, insert, update, delete on table public.snapshots to authenticated;

create index if not exists snapshots_updated_at_idx on public.snapshots (updated_at desc);

-- Oyuncu vitrini hesaba bağlanır; cihaz kimliği yalnızca yerel/anonim yedek olarak kalır.
alter table public.players add column if not exists user_id uuid references auth.users (id) on delete cascade;
create unique index if not exists players_user_id_key on public.players (user_id) where user_id is not null;

create or replace function public.link_player_to_account(p_device text, p_token text)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_token text;
begin
  if v_uid is null then
    return json_build_object('ok', false, 'message', 'Önce hesabına giriş yap.');
  end if;
  if p_device is null or length(trim(p_device)) < 6 or length(trim(p_device)) > 80 then
    return json_build_object('ok', false, 'message', 'Cihaz kimliği geçersiz.');
  end if;
  select delete_token into v_token from public.players where device_id = p_device;
  if not found then
    return json_build_object('ok', false, 'message', 'Önce oyuncu kaydını oluştur.');
  end if;
  if v_token is null or p_token is null or v_token <> p_token then
    return json_build_object('ok', false, 'message', 'Cihaz anahtarı doğrulanamadı.');
  end if;
  begin
    update public.players set user_id = v_uid, updated_at = now() where device_id = p_device;
  exception when unique_violation then
    return json_build_object('ok', false, 'message', 'Bu oyuncu vitrini başka bir hesaba bağlı.');
  end;
  return json_build_object('ok', true);
end;
$function$;

-- Hesap silme: yalnızca giriş yapmış kullanıcı kendi auth kaydını silebilir.
create or replace function public.delete_my_cloud_account()
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_device text;
  v_clan uuid;
  v_next text;
begin
  if v_uid is null then
    return json_build_object('ok', false, 'message', 'Oturum bulunamadı.');
  end if;

  select device_id into v_device from public.players where user_id = v_uid limit 1;
  if v_device is not null then
    -- Kulüp sahibiyse kulüp en eski üyeye devredilir; tek kişiyse kulüp silinir.
    for v_clan in select id from public.clans where owner = v_device loop
      select device_id into v_next
        from public.clan_members
        where clan_id = v_clan and device_id <> v_device
        order by joined_at asc
        limit 1;
      if v_next is null then
        delete from public.clans where id = v_clan;
      else
        update public.clans set owner = v_next where id = v_clan;
      end if;
    end loop;

    -- Oyuncu satırı silinmeden önce cihaza bağlı sosyal izleri temizle.
    delete from public.clan_messages where device_id = v_device;
    delete from public.clan_quest_claims where device_id = v_device;
    delete from public.clan_reward_claims where device_id = v_device;
    delete from public.chat_reactions where device_id = v_device;
    delete from public.chat_reports where device_id = v_device;
    delete from public.chat_messages where device_id = v_device;
    delete from public.friend_nudges where from_device = v_device or to_device = v_device;
    delete from public.friend_duels where from_device = v_device or to_device = v_device;
    delete from public.friend_boxes where from_device = v_device or to_device = v_device;
    delete from public.friendships where requester = v_device or addressee = v_device;
    delete from public.community_steps where device_id = v_device;
    delete from public.weekly_scores where device_id = v_device;
    delete from public.task_suggestions where device_id = v_device;
    delete from public.player_codes where device_id = v_device;
    delete from public.snapshots where device_id = v_device;
  end if;

  delete from public.snapshots where user_id = v_uid;
  delete from public.players where user_id = v_uid;
  delete from auth.users where id = v_uid;
  return json_build_object('ok', true);
exception when foreign_key_violation then
  return json_build_object('ok', false, 'message', 'Bağlı sosyal kayıtlar temizlenemedi. Tekrar dene.');
end;
$function$;


grant execute on function public.link_player_to_account(text, text) to authenticated;
grant execute on function public.delete_my_cloud_account() to authenticated;

notify pgrst, 'reload schema';
