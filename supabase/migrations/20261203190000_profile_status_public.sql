-- 0.26.0 · Kısa durum ve herkese açık profil.
-- Durum 7 gün görünür; süresi geçen durum ne arkadaş listesinde ne public profilde döner.
-- Public profil cihaz kimliği ve hesap anahtarı içermez.

alter table public.players add column if not exists status_text text not null default '';
alter table public.players add column if not exists status_emoji text not null default '';
alter table public.players add column if not exists status_until timestamptz;

drop function if exists public.upsert_player(text, text, text, integer, integer, integer, integer, integer, text, text, text, text, jsonb);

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
  p_career jsonb default null,
  p_status_text text default null,
  p_status_emoji text default null,
  p_status_until timestamptz default null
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
  v_status_text text;
  v_status_emoji text;
  v_status_until timestamptz;
begin
  if p_device is null or length(trim(p_device)) < 6 or length(p_device) > 80 then
    return json_build_object('ok', false, 'code', 'invalid_device', 'message', 'Cihaz kimliği geçersiz.');
  end if;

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
  v_status_text := left(coalesce(p_status_text, ''), 60);
  v_status_emoji := left(coalesce(p_status_emoji, ''), 8);
  v_status_until := case
    when p_status_until is null then null
    when p_status_until > now() + interval '30 days' then now() + interval '7 days'
    when p_status_until <= now() then null
    else p_status_until
  end;

  insert into players (
    device_id, display_name, avatar, level, streak, total, weekly, xp,
    delete_token, bio, backdrop, badge_id, career, joined_at, updated_at,
    status_text, status_emoji, status_until
  ) values (
    p_device, v_name, left(coalesce(p_avatar, '🎁'), 8), greatest(1, p_level), greatest(0, p_streak),
    greatest(0, p_total), greatest(0, p_weekly), greatest(0, p_xp),
    nullif(trim(p_token), ''), coalesce(left(p_bio, 160), ''), coalesce(v_backdrop, 'safak'), v_badge, v_career, now(), now(),
    v_status_text, v_status_emoji,
    case
      when v_status_text = '' then null
      when p_status_until is null then now() + interval '7 days'
      else v_status_until
    end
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
    status_text = case when p_status_text is null then players.status_text else v_status_text end,
    status_emoji = case when p_status_text is null then players.status_emoji when v_status_text = '' then '' else v_status_emoji end,
    status_until = case
      when p_status_text is null then players.status_until
      when v_status_text = '' then null
      when p_status_until is null then coalesce(players.status_until, now() + interval '7 days')
      else v_status_until
    end,
    updated_at = now();

  return json_build_object('ok', true);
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
    'status_text', case when pl.status_until > now() then pl.status_text else '' end,
    'status_emoji', case when pl.status_until > now() then pl.status_emoji else '' end,
    'status_until', case when pl.status_until > now() then pl.status_until else null end,
    'created_at', f.created_at
  ) order by f.created_at desc), '[]'::json)
  into v_items
  from friendships f
  join players pl on pl.device_id = case when f.requester = p_device then f.addressee else f.requester end
  where p_device in (f.requester, f.addressee);
  return json_build_object('ok', true, 'items', v_items);
end;
$function$;

create or replace function public.profile_by_username(p_username text)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_username text;
  v_profile json;
begin
  v_username := lower(trim(both '@' from coalesce(p_username, '')));
  if v_username !~ '^[a-z0-9_]{3,20}$' then
    return json_build_object('ok', false, 'message', 'Bu kullanıcı adı geçerli değil.');
  end if;

  select json_build_object(
    'username', pl.username,
    'display_name', pl.display_name,
    'avatar', pl.avatar,
    'level', pl.level,
    'streak', pl.streak,
    'total', pl.total,
    'weekly', pl.weekly,
    'xp', pl.xp,
    'bio', coalesce(pl.bio, ''),
    'backdrop', coalesce(pl.backdrop, 'safak'),
    'badge_id', pl.badge_id,
    'career', coalesce(pl.career, '{}'::jsonb),
    'joined_at', pl.joined_at,
    'status_text', case when pl.status_until > now() then pl.status_text else '' end,
    'status_emoji', case when pl.status_until > now() then pl.status_emoji else '' end,
    'status_until', case when pl.status_until > now() then pl.status_until else null end
  )
  into v_profile
  from players pl
  where lower(pl.username) = v_username
  limit 1;

  if v_profile is null then
    return json_build_object('ok', false, 'code', 'not_found', 'message', 'Bu adla bir profil bulunamadı.');
  end if;
  return json_build_object('ok', true, 'profile', v_profile);
end;
$function$;

grant execute on function public.upsert_player(text, text, text, integer, integer, integer, integer, integer, text, text, text, text, jsonb, text, text, timestamptz) to anon, authenticated, service_role;
grant execute on function public.list_friends(text) to anon, authenticated, service_role;
grant execute on function public.profile_by_username(text) to anon, authenticated, service_role;

notify pgrst, 'reload schema';
