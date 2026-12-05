-- 0.26.0 · Durum bitişi düzeltmesi.
-- Metin gönderilip bitiş anı geçmişse durum aktif kalmamalı; bu sürüm
-- upsert_player içindeki status_until dalını netleştirir.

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
