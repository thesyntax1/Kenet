-- 0.25.0 · Hesap profili, canlı fon, rozet vitrini, kariyer ve hesap silme.
-- Supabase projesi: nyoqvjtiautvshovalac. İstemciyle aynı sınırlar: ad 24, bio 160,
-- kullanıcı adı 3–20 (küçük harf, sayı, alt çizgi), 8 ayrılmış ad.

-- Temel tablolar: daha önce panelden oluşturulmuş olsa da yeni bir Supabase
-- projesinde migration sırası kendi kendine yetsin.
create table if not exists public.players (
  device_id text primary key,
  display_name text not null default 'Meraklı Kutu',
  avatar text not null default '🎁',
  level integer not null default 1,
  streak integer not null default 0,
  total integer not null default 0,
  weekly integer not null default 0,
  xp integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.snapshots (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.players add column if not exists username text;
alter table public.players add column if not exists bio text not null default '';
alter table public.players add column if not exists backdrop text not null default 'safak';
alter table public.players add column if not exists badge_id text;
alter table public.players add column if not exists career jsonb not null default '{}'::jsonb;
alter table public.players add column if not exists joined_at timestamptz not null default now();
alter table public.players add column if not exists delete_token text;

create unique index if not exists players_username_lower_key
  on public.players (lower(username))
  where username is not null and username <> '';

drop function if exists public.upsert_player(text, text, text, integer, integer, integer, integer, integer);

create or replace function public.upsert_player(
  p_device text,
  p_name text,
  p_avatar text,
  p_level integer,
  p_streak integer,
  p_total integer,
  p_weekly integer,
  p_xp integer,
  p_token text default null,
  p_bio text default null,
  p_backdrop text default null,
  p_badge text default null,
  p_career jsonb default null
)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_name text;
  v_token text;
  v_backdrop text;
  v_badge text;
  v_career jsonb;
begin
  if p_device is null or length(trim(p_device)) < 6 or length(p_device) > 80 then
    return json_build_object('ok', false, 'code', 'invalid_device', 'message', 'Cihaz kimliği geçersiz.');
  end if;

  -- Eski istemciler anahtar göndermez. Bir kez anahtar yazıldıktan sonra yalnızca
  -- doğru anahtar aynı cihaz kimliğiyle yazabilir.
  select delete_token into v_token from players where device_id = p_device;
  if found and v_token is not null then
    if p_token is null or p_token <> v_token then
      return json_build_object('ok', false, 'code', 'token_mismatch', 'message', 'Bu cihaz için hesap anahtarı doğrulanamadı.');
    end if;
  end if;

  v_name := left(coalesce(nullif(trim(p_name), ''), 'Meraklı Kutu'), 24);
  v_backdrop := case when p_backdrop in ('safak', 'deniz', 'orman', 'gece', 'ates', 'yagmur', 'lavanta', 'sade') then p_backdrop else 'safak' end;
  v_badge := left(nullif(trim(coalesce(p_badge, '')), ''), 40);
  v_career := case when jsonb_typeof(coalesce(p_career, '{}'::jsonb)) = 'object' then coalesce(p_career, '{}'::jsonb) else '{}'::jsonb end;
  if pg_column_size(v_career) > 4000 then
    v_career := '{}'::jsonb;
  end if;

  insert into players (
    device_id, display_name, avatar, level, streak, total, weekly, xp,
    delete_token, bio, backdrop, badge_id, career, joined_at, updated_at
  ) values (
    p_device, v_name, left(coalesce(p_avatar, '🎁'), 8), greatest(1, p_level), greatest(0, p_streak),
    greatest(0, p_total), greatest(0, p_weekly), greatest(0, p_xp),
    nullif(trim(p_token), ''), coalesce(left(p_bio, 160), ''), coalesce(v_backdrop, 'safak'), v_badge, v_career, now(), now()
  )
  on conflict (device_id) do update set
    display_name = excluded.display_name,
    avatar = excluded.avatar,
    level = excluded.level,
    streak = excluded.streak,
    total = excluded.total,
    weekly = excluded.weekly,
    xp = excluded.xp,
    delete_token = coalesce(players.delete_token, excluded.delete_token),
    bio = case when p_bio is null then players.bio else left(p_bio, 160) end,
    backdrop = case when p_backdrop is null then players.backdrop else v_backdrop end,
    badge_id = case when p_badge is null then players.badge_id else v_badge end,
    career = case when p_career is null then players.career else v_career end,
    updated_at = now();

  return json_build_object('ok', true);
end;
$function$;

create or replace function public.claim_username(
  p_device text,
  p_token text,
  p_username text
)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_token text;
  v_username text;
begin
  if p_device is null or length(trim(p_device)) < 6 or length(p_device) > 80 then
    return json_build_object('ok', false, 'message', 'Cihaz kimliği geçersiz.');
  end if;
  select delete_token into v_token from players where device_id = p_device;
  if not found then
    return json_build_object('ok', false, 'message', 'Önce oyuncu kaydını oluştur.');
  end if;
  if v_token is null or p_token is null or v_token <> p_token then
    return json_build_object('ok', false, 'message', 'Bu cihaz için hesap anahtarı doğrulanamadı.');
  end if;

  v_username := lower(trim(both '@' from coalesce(p_username, '')));
  if v_username <> '' and v_username !~ '^[a-z0-9_]{3,20}$' then
    return json_build_object('ok', false, 'message', 'Kullanıcı adı 3–20 karakter olmalı; küçük harf, sayı ve alt çizgi kullan.');
  end if;
  if v_username = any (array['kutucuk', 'admin', 'destek', 'support', 'moderator', 'mod', 'anonim', 'kutu']) then
    return json_build_object('ok', false, 'message', 'Bu kullanıcı adı ayrılmış.');
  end if;

  begin
    update players set username = nullif(v_username, ''), updated_at = now() where device_id = p_device;
  exception when unique_violation then
    return json_build_object('ok', false, 'code', 'username_taken', 'message', 'Bu kullanıcı adı alınmış.');
  end;

  return json_build_object('ok', true, 'username', v_username);
end;
$function$;

create or replace function public.list_friends(p_device text)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_items json;
begin
  select coalesce(json_agg(json_build_object(
    'friendship_id', f.id,
    'status', f.status,
    'direction', case when f.requester = p_device then 'giden' else 'gelen' end,
    'device_id', pl.device_id,
    'display_name', pl.display_name,
    'avatar', pl.avatar,
    'level', pl.level,
    'streak', pl.streak,
    'total', pl.total,
    'weekly', pl.weekly,
    'username', coalesce(pl.username, ''),
    'bio', coalesce(pl.bio, ''),
    'backdrop', coalesce(pl.backdrop, 'safak'),
    'badge_id', pl.badge_id,
    'career', coalesce(pl.career, '{}'::jsonb),
    'joined_at', pl.joined_at,
    'created_at', f.created_at
  ) order by f.created_at desc), '[]'::json)
  into v_items
  from friendships f
  join players pl on pl.device_id = case when f.requester = p_device then f.addressee else f.requester end
  where p_device in (f.requester, f.addressee);
  return json_build_object('ok', true, 'items', v_items);
end;
$function$;

create or replace function public.delete_my_account(p_device text, p_token text)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_token text;
  v_clan uuid;
  v_next text;
begin
  if p_device is null or length(trim(p_device)) < 6 or length(p_device) > 80 then
    return json_build_object('ok', false, 'message', 'Cihaz kimliği geçersiz.');
  end if;
  select delete_token into v_token from players where device_id = p_device;
  if not found then
    return json_build_object('ok', true, 'message', 'Silinecek sosyal hesap yok.');
  end if;
  if v_token is null or p_token is null or v_token <> p_token then
    return json_build_object('ok', false, 'message', 'Hesap anahtarı doğrulanamadı. Güncel uygulamadan tekrar dene.');
  end if;

  -- Kulüp sahibi gidiyorsa önce devret; son üye ise kulübü ve kulüp kayıtlarını temizle.
  select clan_id into v_clan from clan_members where device_id = p_device limit 1;
  if v_clan is not null then
    if exists (select 1 from clans where id = v_clan and owner = p_device) then
      select device_id into v_next
      from clan_members
      where clan_id = v_clan and device_id <> p_device
      order by joined_at asc
      limit 1;
      if v_next is null then
        delete from clan_messages where clan_id = v_clan;
        delete from clan_quest_claims where clan_id = v_clan;
        delete from clan_reward_claims where clan_id = v_clan;
        delete from clans where id = v_clan;
      else
        update clans set owner = v_next where id = v_clan;
      end if;
    end if;
    delete from clan_members where device_id = p_device;
  end if;

  delete from clan_messages where device_id = p_device;
  delete from clan_quest_claims where device_id = p_device;
  delete from clan_reward_claims where device_id = p_device;
  delete from chat_reactions where device_id = p_device;
  delete from chat_reports where device_id = p_device;
  delete from chat_messages where device_id = p_device;
  delete from friend_nudges where from_device = p_device or to_device = p_device;
  delete from friend_duels where from_device = p_device or to_device = p_device;
  delete from friend_boxes where from_device = p_device or to_device = p_device;
  delete from friendships where requester = p_device or addressee = p_device;
  delete from community_steps where device_id = p_device;
  delete from weekly_scores where device_id = p_device;
  delete from task_suggestions where device_id = p_device;
  delete from player_codes where device_id = p_device;
  delete from snapshots where device_id = p_device;
  delete from players where device_id = p_device;

  return json_build_object('ok', true, 'message', 'Hesabın ve sosyal kayıtların silindi.');
exception when others then
  return json_build_object('ok', false, 'message', 'Hesap silinemedi: ' || sqlerrm);
end;
$function$;

grant execute on function public.upsert_player(text, text, text, integer, integer, integer, integer, integer, text, text, text, text, jsonb) to anon, authenticated, service_role;
grant execute on function public.claim_username(text, text, text) to anon, authenticated, service_role;
grant execute on function public.list_friends(text) to anon, authenticated, service_role;
grant execute on function public.delete_my_account(text, text) to anon, authenticated, service_role;

notify pgrst, 'reload schema';
