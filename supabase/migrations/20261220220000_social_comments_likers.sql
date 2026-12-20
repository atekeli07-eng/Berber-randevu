-- Gönderi yorumları, yorum sayısı, beğenen listesi ve yorum bildirimi.
-- E-posta ve telefon hiçbir listede dönmez.
-- Üretimde bu dosyayı db push ile elle çalıştırmayın; main dalındaki GitHub Action yollar.

-- ---------------------------------------------------------------------------
-- Kolon ve tablo
-- ---------------------------------------------------------------------------

alter table public.salon_posts
  add column if not exists comments_count integer not null default 0;

alter table public.salon_posts drop constraint if exists salon_posts_comments_count_check;
alter table public.salon_posts
  add constraint salon_posts_comments_count_check check (comments_count >= 0);

create table if not exists public.salon_post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.salon_posts (id) on delete cascade,
  author_user_id uuid not null references auth.users (id) on delete cascade,
  author_role text not null default 'customer' check (author_role in ('salon', 'customer')),
  author_display_name text not null,
  body text not null check (char_length(trim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);

alter table public.salon_post_comments drop constraint if exists salon_post_comments_author_display_name_check;
alter table public.salon_post_comments
  add constraint salon_post_comments_author_display_name_check check (
    char_length(btrim(author_display_name)) between 1 and 80
    and author_display_name !~ '@'
    and author_display_name !~ '[0-9]{10,}'
  );

create index if not exists salon_post_comments_post_created_idx
  on public.salon_post_comments (post_id, created_at asc);
create index if not exists salon_post_comments_author_idx
  on public.salon_post_comments (author_user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Yorum sayısı
-- ---------------------------------------------------------------------------

create or replace function public.sync_salon_post_comments_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    update public.salon_posts
    set comments_count = comments_count + 1
    where id = new.post_id;
    return new;
  end if;
  update public.salon_posts
  set comments_count = greatest(comments_count - 1, 0)
  where id = old.post_id;
  return old;
end;
$$;

drop trigger if exists salon_post_comments_count_ins on public.salon_post_comments;
create trigger salon_post_comments_count_ins
  after insert on public.salon_post_comments
  for each row execute function public.sync_salon_post_comments_count();

drop trigger if exists salon_post_comments_count_del on public.salon_post_comments;
create trigger salon_post_comments_count_del
  after delete on public.salon_post_comments
  for each row execute function public.sync_salon_post_comments_count();

create or replace function public.prepare_salon_post_comment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_salon_name text;
  v_customer_name text;
begin
  if auth.uid() is null then
    raise exception 'Giriş yapın' using errcode = '42501';
  end if;
  new.author_user_id := auth.uid();
  new.body := btrim(coalesce(new.body, ''));
  select s.name into v_salon_name
  from public.salons s
  where s.owner_id = auth.uid()
  order by s.created_at
  limit 1;
  if v_salon_name is not null then
    new.author_role := 'salon';
    new.author_display_name := coalesce(public.safe_author_display_name(v_salon_name), 'Salon');
  else
    new.author_role := 'customer';
    select c.name into v_customer_name
    from public.customers c
    where c.id = auth.uid();
    new.author_display_name := coalesce(public.safe_author_display_name(v_customer_name), 'Müşteri');
  end if;
  return new;
end;
$$;

drop trigger if exists salon_post_comments_prepare on public.salon_post_comments;
create trigger salon_post_comments_prepare
  before insert on public.salon_post_comments
  for each row execute function public.prepare_salon_post_comment();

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
  if not public.showcase_media_matches_author(new.media_url, new.salon_id, new.author_user_id, new.author_role) then
    raise exception 'Medya yolu yazar klasörüyle eşleşmiyor' using errcode = '23514';
  end if;
  if new.thumbnail_url is not null
     and not public.showcase_media_matches_author(new.thumbnail_url, new.salon_id, new.author_user_id, new.author_role)
  then
    raise exception 'Kapak yolu yazar klasörüyle eşleşmiyor' using errcode = '23514';
  end if;
  new.author_display_name := public.safe_author_display_name(new.author_display_name);
  if tg_op = 'INSERT' then
    new.likes_count := 0;
    new.comments_count := 0;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Bildirim: yorum hedefi
-- ---------------------------------------------------------------------------

alter table public.content_reports drop constraint if exists content_reports_target_type_check;
alter table public.content_reports
  add constraint content_reports_target_type_check check (target_type in ('post', 'story', 'salon', 'comment'));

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
  elsif new.target_type = 'comment' then
    select p.salon_id into v_salon
    from public.salon_post_comments c
    join public.salon_posts p on p.id = c.post_id
    where c.id = new.target_id;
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

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.salon_post_comments enable row level security;

drop policy if exists salon_post_comments_select on public.salon_post_comments;
create policy salon_post_comments_select on public.salon_post_comments
  for select to authenticated
  using (
    exists (
      select 1
      from public.salon_posts p
      where p.id = post_id
        and public.salon_showcase_visible(p.salon_id)
    )
  );

drop policy if exists salon_post_comments_insert on public.salon_post_comments;
create policy salon_post_comments_insert on public.salon_post_comments
  for insert to authenticated
  with check (
    author_user_id = (select auth.uid())
    and exists (
      select 1
      from public.salon_posts p
      where p.id = post_id
        and coalesce(public.salon_is_bookable(p.salon_id), false)
        and public.salon_showcase_visible(p.salon_id)
    )
  );

drop policy if exists salon_post_comments_delete on public.salon_post_comments;
create policy salon_post_comments_delete on public.salon_post_comments
  for delete to authenticated
  using (
    author_user_id = (select auth.uid())
    or public.is_platform_admin()
    or exists (
      select 1
      from public.salon_posts p
      where p.id = post_id
        and public.is_salon_owner(p.salon_id)
    )
  );

revoke all on public.salon_post_comments from anon;
grant select, insert, delete on public.salon_post_comments to authenticated;
revoke update on public.salon_post_comments from authenticated;

-- ---------------------------------------------------------------------------
-- Beğenenler: güvenli görünen ad
-- ---------------------------------------------------------------------------

create or replace function public.list_post_likers(p_post_id uuid)
returns table (
  user_id uuid,
  display_name text,
  is_salon_owner boolean,
  salon_name text,
  liked_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_salon uuid;
begin
  if auth.uid() is null then
    raise exception 'Giriş yapın' using errcode = '42501';
  end if;
  select p.salon_id into v_salon
  from public.salon_posts p
  where p.id = p_post_id;
  if v_salon is null or not public.salon_showcase_visible(v_salon) then
    raise exception 'Gönderi bulunamadı' using errcode = 'P0002';
  end if;

  return query
  select
    l.user_id,
    case
      when owned.id is not null then coalesce(public.safe_author_display_name(owned.name), 'Salon')
      else coalesce(public.safe_author_display_name(c.name), 'Müşteri')
    end as display_name,
    owned.id is not null as is_salon_owner,
    case
      when owned.id is not null then coalesce(public.safe_author_display_name(owned.name), 'Salon')
      else null
    end as salon_name,
    l.created_at as liked_at
  from public.salon_post_likes l
  left join public.customers c on c.id = l.user_id
  left join lateral (
    select s.id, s.name
    from public.salons s
    where s.owner_id = l.user_id
      and coalesce(public.salon_is_bookable(s.id), false)
    order by s.created_at
    limit 1
  ) owned on true
  where l.post_id = p_post_id
  order by l.created_at desc;
end;
$$;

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
          when r.target_type = 'comment' then cp.media_url
          else s.logo_path
        end as media_url,
        case
          when r.target_type = 'post' then p.media_type
          when r.target_type = 'story' then st.media_type
          when r.target_type = 'comment' then cp.media_type
          else 'image'
        end as media_type,
        case
          when r.target_type = 'post' then p.thumbnail_url
          when r.target_type = 'story' then st.thumbnail_url
          when r.target_type = 'comment' then cp.thumbnail_url
          else null
        end as thumbnail_url,
        case
          when r.target_type = 'post' then p.duration_seconds
          when r.target_type = 'story' then st.duration_seconds
          when r.target_type = 'comment' then cp.duration_seconds
          else null
        end as duration_seconds,
        case
          when r.target_type = 'post' then p.caption
          when r.target_type = 'story' then st.caption
          when r.target_type = 'comment' then cm.body
          else s.description
        end as target_caption,
        case
          when r.target_type = 'post' then p.author_role
          when r.target_type = 'story' then st.author_role
          when r.target_type = 'comment' then cm.author_role
          else null
        end as author_role,
        case
          when r.target_type = 'post' then p.author_display_name
          when r.target_type = 'story' then st.author_display_name
          when r.target_type = 'comment' then cm.author_display_name
          else null
        end as author_display_name,
        case when r.status = 'open' then 0 else 1 end as open_rank
      from public.content_reports r
      left join public.salons s on s.id = r.salon_id
      left join public.customers c on c.id = r.reporter_user_id
      left join auth.users u on u.id = r.reporter_user_id
      left join public.salon_posts p on r.target_type = 'post' and p.id = r.target_id
      left join public.salon_stories st on r.target_type = 'story' and st.id = r.target_id
      left join public.salon_post_comments cm on r.target_type = 'comment' and cm.id = r.target_id
      left join public.salon_posts cp on r.target_type = 'comment' and cp.id = cm.post_id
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
    elsif v_report.target_type = 'comment' then
      delete from public.salon_post_comments where id = v_report.target_id;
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

revoke all on function public.sync_salon_post_comments_count() from public, anon, authenticated;
revoke all on function public.prepare_salon_post_comment() from public, anon, authenticated;
revoke all on function public.guard_salon_post_tags() from public, anon, authenticated;
revoke all on function public.prepare_content_report() from public, anon, authenticated;
revoke all on function public.list_post_likers(uuid) from public, anon;
revoke all on function public.admin_list_content_reports() from public, anon;
revoke all on function public.admin_resolve_content_report(uuid, text, boolean) from public, anon;

grant execute on function public.list_post_likers(uuid) to authenticated;
grant execute on function public.admin_list_content_reports() to authenticated;
grant execute on function public.admin_resolve_content_report(uuid, text, boolean) to authenticated;
