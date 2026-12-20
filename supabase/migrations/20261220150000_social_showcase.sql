-- Sosyal vitrin: salon gönderileri, 24 saatlik hikayeler, beğeni ve mağaza UGC güvenliği.
-- Keşfet akışı, randevu alabilen (deneme veya aktif) ve askıda olmayan salonları gösterir.
-- Engellenen salonlar user_blocked_salons ile satır düzeyinde gizlenir.
-- Üretimde bu dosyayı db push ile elle çalıştırmayın; main dalındaki GitHub Action yollar.

-- ---------------------------------------------------------------------------
-- Tablolar
-- ---------------------------------------------------------------------------

create table if not exists public.salon_posts (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id) on delete cascade,
  author_user_id uuid not null references auth.users (id) on delete cascade,
  staff_id uuid references public.staff (id) on delete set null,
  service_id uuid references public.services (id) on delete set null,
  media_url text not null,
  media_type text not null default 'image',
  caption text,
  likes_count integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.salon_posts drop constraint if exists salon_posts_media_type_check;
alter table public.salon_posts
  add constraint salon_posts_media_type_check check (media_type in ('image', 'video'));

alter table public.salon_posts drop constraint if exists salon_posts_likes_count_check;
alter table public.salon_posts
  add constraint salon_posts_likes_count_check check (likes_count >= 0);

alter table public.salon_posts drop constraint if exists salon_posts_media_url_check;
alter table public.salon_posts
  add constraint salon_posts_media_url_check check (
    char_length(media_url) between 8 and 500
    and media_url ~ '^[0-9a-fA-F-]{36}/posts/[0-9a-fA-F-]{36}\.(webp|jpg|jpeg|png)$'
  );

alter table public.salon_posts drop constraint if exists salon_posts_caption_check;
alter table public.salon_posts
  add constraint salon_posts_caption_check check (caption is null or char_length(caption) <= 500);

create index if not exists salon_posts_salon_created_idx
  on public.salon_posts (salon_id, created_at desc);
create index if not exists salon_posts_created_idx
  on public.salon_posts (created_at desc);

create table if not exists public.salon_post_likes (
  post_id uuid not null references public.salon_posts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create index if not exists salon_post_likes_user_idx
  on public.salon_post_likes (user_id, created_at desc);

create table if not exists public.salon_stories (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id) on delete cascade,
  author_user_id uuid not null references auth.users (id) on delete cascade,
  media_url text not null,
  media_type text not null default 'image',
  caption text,
  expires_at timestamptz not null default (now() + interval '24 hours'),
  created_at timestamptz not null default now()
);

alter table public.salon_stories drop constraint if exists salon_stories_media_type_check;
alter table public.salon_stories
  add constraint salon_stories_media_type_check check (media_type in ('image', 'video'));

alter table public.salon_stories drop constraint if exists salon_stories_media_url_check;
alter table public.salon_stories
  add constraint salon_stories_media_url_check check (
    char_length(media_url) between 8 and 500
    and media_url ~ '^[0-9a-fA-F-]{36}/stories/[0-9a-fA-F-]{36}\.(webp|jpg|jpeg|png)$'
  );

alter table public.salon_stories drop constraint if exists salon_stories_caption_check;
alter table public.salon_stories
  add constraint salon_stories_caption_check check (caption is null or char_length(caption) <= 160);

create index if not exists salon_stories_salon_expires_idx
  on public.salon_stories (salon_id, expires_at desc);

create table if not exists public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_user_id uuid not null references auth.users (id) on delete cascade,
  target_type text not null,
  target_id uuid not null,
  salon_id uuid references public.salons (id) on delete set null,
  reason text not null,
  details text,
  status text not null default 'open',
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users (id) on delete set null
);

alter table public.content_reports drop constraint if exists content_reports_target_type_check;
alter table public.content_reports
  add constraint content_reports_target_type_check check (target_type in ('post', 'story', 'salon'));

alter table public.content_reports drop constraint if exists content_reports_status_check;
alter table public.content_reports
  add constraint content_reports_status_check check (status in ('open', 'reviewed', 'removed', 'dismissed'));

alter table public.content_reports drop constraint if exists content_reports_reason_check;
alter table public.content_reports
  add constraint content_reports_reason_check check (char_length(btrim(reason)) between 2 and 80);

alter table public.content_reports drop constraint if exists content_reports_details_check;
alter table public.content_reports
  add constraint content_reports_details_check check (details is null or char_length(details) <= 500);

create index if not exists content_reports_status_created_idx
  on public.content_reports (status, created_at desc);
create index if not exists content_reports_reporter_idx
  on public.content_reports (reporter_user_id, created_at desc);

create table if not exists public.user_blocked_salons (
  user_id uuid not null references auth.users (id) on delete cascade,
  salon_id uuid not null references public.salons (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, salon_id)
);

-- ---------------------------------------------------------------------------
-- Yardımcılar
-- ---------------------------------------------------------------------------

create or replace function public.is_salon_member(p_salon_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_salon_owner(p_salon_id)
      or exists (
        select 1
        from public.staff st
        where st.salon_id = p_salon_id
          and st.user_id = auth.uid()
          and st.active = true
      );
$$;

create or replace function public.salon_hidden_from_viewer(p_salon_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_blocked_salons b
    where b.user_id = auth.uid()
      and b.salon_id = p_salon_id
  );
$$;

create or replace function public.salon_showcase_visible(p_salon_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_salon_owner(p_salon_id)
      or public.is_platform_admin()
      or (
        coalesce(public.salon_is_bookable(p_salon_id), false)
        and not public.salon_hidden_from_viewer(p_salon_id)
      );
$$;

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
  if kind not in ('posts', 'stories') then
    return false;
  end if;
  if filename !~ '^[0-9a-fA-F-]{36}\.(webp|jpg|jpeg|png)$' then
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
    raise exception 'Görsel yolu salon klasörüyle eşleşmiyor' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists salon_posts_guard_tags on public.salon_posts;
create trigger salon_posts_guard_tags
  before insert or update on public.salon_posts
  for each row execute function public.guard_salon_post_tags();

create or replace function public.guard_salon_story_path()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if split_part(new.media_url, '/', 1) <> new.salon_id::text then
    raise exception 'Görsel yolu salon klasörüyle eşleşmiyor' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists salon_stories_guard_path on public.salon_stories;
create trigger salon_stories_guard_path
  before insert or update on public.salon_stories
  for each row execute function public.guard_salon_story_path();

create or replace function public.sync_salon_post_likes_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    update public.salon_posts
    set likes_count = likes_count + 1
    where id = new.post_id;
    return new;
  end if;
  update public.salon_posts
  set likes_count = greatest(likes_count - 1, 0)
  where id = old.post_id;
  return old;
end;
$$;

drop trigger if exists salon_post_likes_count_ins on public.salon_post_likes;
create trigger salon_post_likes_count_ins
  after insert on public.salon_post_likes
  for each row execute function public.sync_salon_post_likes_count();

drop trigger if exists salon_post_likes_count_del on public.salon_post_likes;
create trigger salon_post_likes_count_del
  after delete on public.salon_post_likes
  for each row execute function public.sync_salon_post_likes_count();

create or replace function public.prepare_content_report()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_salon uuid;
begin
  new.reason := btrim(new.reason);
  new.details := nullif(btrim(coalesce(new.details, '')), '');
  if new.target_type = 'post' then
    select salon_id into v_salon from public.salon_posts where id = new.target_id;
  elsif new.target_type = 'story' then
    select salon_id into v_salon from public.salon_stories where id = new.target_id;
  elsif new.target_type = 'salon' then
    select id into v_salon from public.salons where id = new.target_id;
  end if;
  if v_salon is null then
    raise exception 'Bildirilecek içerik bulunamadı' using errcode = 'P0002';
  end if;
  new.salon_id := v_salon;
  new.status := 'open';
  new.resolved_at := null;
  new.resolved_by := null;
  return new;
end;
$$;

drop trigger if exists content_reports_prepare on public.content_reports;
create trigger content_reports_prepare
  before insert on public.content_reports
  for each row execute function public.prepare_content_report();

-- ---------------------------------------------------------------------------
-- Depolama: salon-media 10 MB, gönderi ve hikaye yolları
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'salon-media',
  'salon-media',
  true,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists salon_media_showcase_insert on storage.objects;
create policy salon_media_showcase_insert
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'salon-media'
  and public.salon_showcase_path_writable(name)
);

drop policy if exists salon_media_showcase_update on storage.objects;
create policy salon_media_showcase_update
on storage.objects
for update
to authenticated
using (bucket_id = 'salon-media' and public.salon_showcase_path_writable(name))
with check (bucket_id = 'salon-media' and public.salon_showcase_path_writable(name));

drop policy if exists salon_media_showcase_delete on storage.objects;
create policy salon_media_showcase_delete
on storage.objects
for delete
to authenticated
using (bucket_id = 'salon-media' and public.salon_showcase_path_writable(name));

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.salon_posts enable row level security;
alter table public.salon_post_likes enable row level security;
alter table public.salon_stories enable row level security;
alter table public.content_reports enable row level security;
alter table public.user_blocked_salons enable row level security;

drop policy if exists salon_posts_select on public.salon_posts;
create policy salon_posts_select on public.salon_posts
  for select to authenticated
  using (public.salon_showcase_visible(salon_id));

drop policy if exists salon_posts_insert on public.salon_posts;
create policy salon_posts_insert on public.salon_posts
  for insert to authenticated
  with check (
    author_user_id = (select auth.uid())
    and (public.is_salon_owner(salon_id) or public.is_platform_admin())
  );

drop policy if exists salon_posts_update on public.salon_posts;
create policy salon_posts_update on public.salon_posts
  for update to authenticated
  using (public.is_salon_owner(salon_id) or public.is_platform_admin())
  with check (public.is_salon_owner(salon_id) or public.is_platform_admin());

drop policy if exists salon_posts_delete on public.salon_posts;
create policy salon_posts_delete on public.salon_posts
  for delete to authenticated
  using (public.is_salon_owner(salon_id) or public.is_platform_admin());

drop policy if exists salon_post_likes_select on public.salon_post_likes;
create policy salon_post_likes_select on public.salon_post_likes
  for select to authenticated
  using (
    exists (
      select 1
      from public.salon_posts p
      where p.id = post_id
        and public.salon_showcase_visible(p.salon_id)
    )
  );

drop policy if exists salon_post_likes_insert on public.salon_post_likes;
create policy salon_post_likes_insert on public.salon_post_likes
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1
      from public.salon_posts p
      where p.id = post_id
        and public.salon_showcase_visible(p.salon_id)
    )
  );

drop policy if exists salon_post_likes_delete on public.salon_post_likes;
create policy salon_post_likes_delete on public.salon_post_likes
  for delete to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists salon_stories_select on public.salon_stories;
create policy salon_stories_select on public.salon_stories
  for select to authenticated
  using (
    public.is_salon_owner(salon_id)
    or public.is_platform_admin()
    or (
      expires_at > now()
      and public.salon_showcase_visible(salon_id)
    )
  );

drop policy if exists salon_stories_insert on public.salon_stories;
create policy salon_stories_insert on public.salon_stories
  for insert to authenticated
  with check (
    author_user_id = (select auth.uid())
    and (public.is_salon_owner(salon_id) or public.is_platform_admin())
  );

drop policy if exists salon_stories_update on public.salon_stories;
create policy salon_stories_update on public.salon_stories
  for update to authenticated
  using (public.is_salon_owner(salon_id) or public.is_platform_admin())
  with check (public.is_salon_owner(salon_id) or public.is_platform_admin());

drop policy if exists salon_stories_delete on public.salon_stories;
create policy salon_stories_delete on public.salon_stories
  for delete to authenticated
  using (public.is_salon_owner(salon_id) or public.is_platform_admin());

drop policy if exists content_reports_insert on public.content_reports;
create policy content_reports_insert on public.content_reports
  for insert to authenticated
  with check (reporter_user_id = (select auth.uid()));

drop policy if exists content_reports_select on public.content_reports;
create policy content_reports_select on public.content_reports
  for select to authenticated
  using (
    reporter_user_id = (select auth.uid())
    or public.is_platform_admin()
  );

drop policy if exists content_reports_update on public.content_reports;
create policy content_reports_update on public.content_reports
  for update to authenticated
  using (public.is_platform_admin())
  with check (public.is_platform_admin());

drop policy if exists user_blocked_salons_select on public.user_blocked_salons;
create policy user_blocked_salons_select on public.user_blocked_salons
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists user_blocked_salons_insert on public.user_blocked_salons;
create policy user_blocked_salons_insert on public.user_blocked_salons
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists user_blocked_salons_delete on public.user_blocked_salons;
create policy user_blocked_salons_delete on public.user_blocked_salons
  for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.salon_posts from anon;
revoke all on public.salon_post_likes from anon;
revoke all on public.salon_stories from anon;
revoke all on public.content_reports from anon;
revoke all on public.user_blocked_salons from anon;

grant select, insert, update, delete on public.salon_posts to authenticated;
grant select, insert, delete on public.salon_post_likes to authenticated;
grant select, insert, update, delete on public.salon_stories to authenticated;
grant select, insert, update on public.content_reports to authenticated;
grant select, insert, delete on public.user_blocked_salons to authenticated;

revoke update on public.salon_post_likes from authenticated;
revoke delete, update on public.content_reports from authenticated;
grant update on public.content_reports to authenticated;
revoke update on public.user_blocked_salons from authenticated;

-- ---------------------------------------------------------------------------
-- Kurucu kuyruğu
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
      select media_url into v_media from public.salon_posts where id = v_report.target_id;
      delete from public.salon_posts where id = v_report.target_id;
    elsif v_report.target_type = 'story' then
      select media_url into v_media from public.salon_stories where id = v_report.target_id;
      delete from public.salon_stories where id = v_report.target_id;
    end if;
    if v_media is not null then
      delete from storage.objects
      where bucket_id = 'salon-media'
        and name = v_media;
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

revoke all on function public.is_salon_member(uuid) from public, anon;
revoke all on function public.salon_hidden_from_viewer(uuid) from public, anon;
revoke all on function public.salon_showcase_visible(uuid) from public, anon;
revoke all on function public.salon_showcase_path_writable(text) from public, anon;
revoke all on function public.guard_salon_post_tags() from public, anon, authenticated;
revoke all on function public.guard_salon_story_path() from public, anon, authenticated;
revoke all on function public.sync_salon_post_likes_count() from public, anon, authenticated;
revoke all on function public.prepare_content_report() from public, anon, authenticated;
revoke all on function public.admin_list_content_reports() from public, anon;
revoke all on function public.admin_resolve_content_report(uuid, text, boolean) from public, anon;

grant execute on function public.is_salon_member(uuid) to authenticated;
grant execute on function public.salon_hidden_from_viewer(uuid) to authenticated;
grant execute on function public.salon_showcase_visible(uuid) to authenticated;
grant execute on function public.salon_showcase_path_writable(text) to authenticated;
grant execute on function public.admin_list_content_reports() to authenticated;
grant execute on function public.admin_resolve_content_report(uuid, text, boolean) to authenticated;
