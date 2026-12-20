-- Kısa video (Reel): salon-media kovasına video/mp4 ve video/quicktime, 35 MB.
-- salon_posts ve salon_stories için geriye dönük uyumlu kapak ve süre kolonları.
-- Üretimde bu dosyayı db push ile elle çalıştırmayın; main dalındaki GitHub Action yollar.

-- ---------------------------------------------------------------------------
-- Depolama
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'salon-media',
  'salon-media',
  true,
  36700160,
  array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------------------
-- Kolonlar
-- ---------------------------------------------------------------------------

alter table public.salon_posts add column if not exists thumbnail_url text;
alter table public.salon_posts add column if not exists duration_seconds integer;

alter table public.salon_stories add column if not exists thumbnail_url text;
alter table public.salon_stories add column if not exists duration_seconds integer;

alter table public.salon_posts drop constraint if exists salon_posts_duration_seconds_check;
alter table public.salon_posts
  add constraint salon_posts_duration_seconds_check check (
    duration_seconds is null or (duration_seconds > 0 and duration_seconds <= 60)
  );

alter table public.salon_stories drop constraint if exists salon_stories_duration_seconds_check;
alter table public.salon_stories
  add constraint salon_stories_duration_seconds_check check (
    duration_seconds is null or (duration_seconds > 0 and duration_seconds <= 60)
  );

alter table public.salon_posts drop constraint if exists salon_posts_media_url_check;
alter table public.salon_posts
  add constraint salon_posts_media_url_check check (
    char_length(media_url) between 8 and 500
    and (
      (
        media_type = 'image'
        and media_url ~ '^[0-9a-fA-F-]{36}/posts/[0-9a-fA-F-]{36}\.(webp|jpg|jpeg|png)$'
      )
      or (
        media_type = 'video'
        and media_url ~ '^[0-9a-fA-F-]{36}/reels/[0-9a-fA-F-]{36}\.(mp4|mov)$'
      )
    )
  );

alter table public.salon_posts drop constraint if exists salon_posts_thumbnail_url_check;
alter table public.salon_posts
  add constraint salon_posts_thumbnail_url_check check (
    thumbnail_url is null
    or (
      char_length(thumbnail_url) between 8 and 500
      and thumbnail_url ~ '^[0-9a-fA-F-]{36}/reels/[0-9a-fA-F-]{36}\.(webp|jpg|jpeg|png)$'
    )
  );

alter table public.salon_stories drop constraint if exists salon_stories_thumbnail_url_check;
alter table public.salon_stories
  add constraint salon_stories_thumbnail_url_check check (
    thumbnail_url is null
    or (
      char_length(thumbnail_url) between 8 and 500
      and thumbnail_url ~ '^[0-9a-fA-F-]{36}/(stories|reels)/[0-9a-fA-F-]{36}\.(webp|jpg|jpeg|png)$'
    )
  );

create index if not exists salon_posts_media_type_created_idx
  on public.salon_posts (media_type, created_at desc);

-- ---------------------------------------------------------------------------
-- Yol ve etiket koruması
-- ---------------------------------------------------------------------------

create or replace function public.salon_showcase_path_writable(object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  folder text;
  kind text;
  filename text;
begin
  folder := split_part(coalesce(object_name, ''), '/', 1);
  kind := split_part(coalesce(object_name, ''), '/', 2);
  filename := split_part(coalesce(object_name, ''), '/', 3);
  if folder !~ '^[0-9a-fA-F-]{36}$' then
    return false;
  end if;
  if kind in ('posts', 'stories') then
    if filename !~ '^[0-9a-fA-F-]{36}\.(webp|jpg|jpeg|png)$' then
      return false;
    end if;
  elsif kind = 'reels' then
    if filename !~ '^[0-9a-fA-F-]{36}\.(mp4|mov|webp|jpg|jpeg|png)$' then
      return false;
    end if;
  else
    return false;
  end if;
  if split_part(object_name, '/', 4) <> '' then
    return false;
  end if;
  return public.is_salon_member(folder::uuid) or public.is_platform_admin();
end;
$$;

create or replace function public.guard_salon_post_tags()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.staff_id is not null and not exists (
    select 1 from public.staff st where st.id = new.staff_id and st.salon_id = new.salon_id
  ) then
    raise exception 'Etiketlenen çalışan bu salona ait değil' using errcode = '23514';
  end if;
  if new.service_id is not null and not exists (
    select 1 from public.services sv where sv.id = new.service_id and sv.salon_id = new.salon_id
  ) then
    raise exception 'Etiketlenen hizmet bu salona ait değil' using errcode = '23514';
  end if;
  if split_part(new.media_url, '/', 1) <> new.salon_id::text then
    raise exception 'Medya yolu salon klasörüyle eşleşmiyor' using errcode = '23514';
  end if;
  if new.thumbnail_url is not null and split_part(new.thumbnail_url, '/', 1) <> new.salon_id::text then
    raise exception 'Kapak yolu salon klasörüyle eşleşmiyor' using errcode = '23514';
  end if;
  return new;
end;
$$;

create or replace function public.guard_salon_story_path()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if split_part(new.media_url, '/', 1) <> new.salon_id::text then
    raise exception 'Medya yolu salon klasörüyle eşleşmiyor' using errcode = '23514';
  end if;
  if new.thumbnail_url is not null and split_part(new.thumbnail_url, '/', 1) <> new.salon_id::text then
    raise exception 'Kapak yolu salon klasörüyle eşleşmiyor' using errcode = '23514';
  end if;
  return new;
end;
$$;

-- Mevcut RLS politikaları tablo düzeyindedir; yeni kolonlar aynı satır kurallarıyla okunur ve yazılır.
-- salon_posts_select / insert / update / delete ve salon_stories_* değişmez.

-- ---------------------------------------------------------------------------
-- Kurucu kuyruğu: video, kapak ve süre
-- ---------------------------------------------------------------------------

create or replace function public.admin_list_content_reports()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is null
     or not exists (
       select 1
       from public.platform_admins
       where user_id = auth.uid()
     )
  then
    raise exception 'Bu işlem yalnızca kurucuya açıktır' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.open_rank, x.created_at desc)
    from (
      select
        r.id,
        r.reporter_user_id,
        r.target_type,
        r.target_id,
        r.salon_id,
        r.reason,
        r.details,
        r.status,
        r.created_at,
        r.resolved_at,
        r.resolved_by,
        s.name as salon_name,
        s.slug as salon_slug,
        coalesce(c.name, u.email, 'Kullanıcı') as reporter_label,
        c.phone as reporter_phone,
        case
          when r.target_type = 'post' then p.media_url
          when r.target_type = 'story' then st.media_url
          else s.logo_path
        end as media_url,
        case
          when r.target_type = 'post' then p.media_type
          when r.target_type = 'story' then st.media_type
          else 'image'
        end as media_type,
        case
          when r.target_type = 'post' then p.thumbnail_url
          when r.target_type = 'story' then st.thumbnail_url
          else null
        end as thumbnail_url,
        case
          when r.target_type = 'post' then p.duration_seconds
          when r.target_type = 'story' then st.duration_seconds
          else null
        end as duration_seconds,
        case
          when r.target_type = 'post' then p.caption
          when r.target_type = 'story' then st.caption
          else s.description
        end as target_caption,
        case when r.status = 'open' then 0 else 1 end as open_rank
      from public.content_reports r
      left join public.salons s on s.id = r.salon_id
      left join public.customers c on c.id = r.reporter_user_id
      left join auth.users u on u.id = r.reporter_user_id
      left join public.salon_posts p on r.target_type = 'post' and p.id = r.target_id
      left join public.salon_stories st on r.target_type = 'story' and st.id = r.target_id
    ) x
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_resolve_content_report(
  p_report_id uuid,
  p_action text,
  p_delete_target boolean default false
)
returns void
language plpgsql
security definer
set search_path = public, storage
as $$
declare
  v_report public.content_reports%rowtype;
  v_media text;
  v_thumb text;
  v_action text := lower(btrim(coalesce(p_action, '')));
begin
  if auth.uid() is null
     or not exists (
       select 1
       from public.platform_admins
       where user_id = auth.uid()
     )
  then
    raise exception 'Bu işlem yalnızca kurucuya açıktır' using errcode = '42501';
  end if;

  if v_action not in ('removed', 'dismissed', 'reviewed') then
    raise exception 'Geçersiz moderasyon işlemi' using errcode = '22023';
  end if;

  select * into v_report from public.content_reports where id = p_report_id;
  if not found then
    raise exception 'Bildirim bulunamadı' using errcode = 'P0002';
  end if;

  if v_action = 'removed' or coalesce(p_delete_target, false) then
    if v_report.target_type = 'post' then
      select media_url, thumbnail_url into v_media, v_thumb from public.salon_posts where id = v_report.target_id;
      delete from public.salon_posts where id = v_report.target_id;
    elsif v_report.target_type = 'story' then
      select media_url, thumbnail_url into v_media, v_thumb from public.salon_stories where id = v_report.target_id;
      delete from public.salon_stories where id = v_report.target_id;
    end if;
    if v_media is not null then
      delete from storage.objects
      where bucket_id = 'salon-media'
        and name = v_media;
    end if;
    if v_thumb is not null then
      delete from storage.objects
      where bucket_id = 'salon-media'
        and name = v_thumb;
    end if;
    v_action := 'removed';
  end if;

  update public.content_reports
  set status = v_action,
      resolved_at = now(),
      resolved_by = auth.uid()
  where id = p_report_id;
end;
$$;

revoke all on function public.salon_showcase_path_writable(text) from public, anon;
revoke all on function public.guard_salon_post_tags() from public, anon, authenticated;
revoke all on function public.guard_salon_story_path() from public, anon, authenticated;
revoke all on function public.admin_list_content_reports() from public, anon;
revoke all on function public.admin_resolve_content_report(uuid, text, boolean) from public, anon;

grant execute on function public.salon_showcase_path_writable(text) to authenticated;
grant execute on function public.admin_list_content_reports() to authenticated;
grant execute on function public.admin_resolve_content_report(uuid, text, boolean) to authenticated;
