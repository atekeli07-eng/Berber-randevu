-- Müşteri sosyal paylaşımı: fotoğraf, kısa video (Reel) ve 24 saatlik hikaye.
-- Müşteri, randevu alınabilen salonu ve isteğe bağlı berber/hizmeti etiketler.
-- Medya customer/<auth.uid()>/... altında durur. E-posta ve telefon gösterilmez.
-- Üretimde bu dosyayı db push ile elle çalıştırmayın; main dalındaki GitHub Action yollar.

-- ---------------------------------------------------------------------------
-- Kolonlar
-- ---------------------------------------------------------------------------

alter table public.salon_posts
  add column if not exists author_role text not null default 'salon';
alter table public.salon_posts
  add column if not exists author_display_name text;

alter table public.salon_stories
  add column if not exists author_role text not null default 'salon';
alter table public.salon_stories
  add column if not exists author_display_name text;
alter table public.salon_stories
  add column if not exists staff_id uuid references public.staff (id) on delete set null;
alter table public.salon_stories
  add column if not exists service_id uuid references public.services (id) on delete set null;

alter table public.salon_posts drop constraint if exists salon_posts_author_role_check;
alter table public.salon_posts
  add constraint salon_posts_author_role_check check (author_role in ('salon', 'customer'));

alter table public.salon_stories drop constraint if exists salon_stories_author_role_check;
alter table public.salon_stories
  add constraint salon_stories_author_role_check check (author_role in ('salon', 'customer'));

alter table public.salon_posts drop constraint if exists salon_posts_author_display_name_check;
alter table public.salon_posts
  add constraint salon_posts_author_display_name_check check (
    author_display_name is null
    or (
      char_length(btrim(author_display_name)) between 1 and 80
      and author_display_name !~ '@'
      and author_display_name !~ '[0-9]{10,}'
    )
  );

alter table public.salon_stories drop constraint if exists salon_stories_author_display_name_check;
alter table public.salon_stories
  add constraint salon_stories_author_display_name_check check (
    author_display_name is null
    or (
      char_length(btrim(author_display_name)) between 1 and 80
      and author_display_name !~ '@'
      and author_display_name !~ '[0-9]{10,}'
    )
  );

create index if not exists salon_posts_author_user_idx
  on public.salon_posts (author_user_id, created_at desc);
create index if not exists salon_posts_salon_author_role_idx
  on public.salon_posts (salon_id, author_role, created_at desc);
create index if not exists salon_stories_author_user_idx
  on public.salon_stories (author_user_id, created_at desc);
create index if not exists salon_stories_salon_author_role_idx
  on public.salon_stories (salon_id, author_role, expires_at desc);

-- ---------------------------------------------------------------------------
-- Medya yolu: salon klasörü veya customer/<uid>/
-- ---------------------------------------------------------------------------

alter table public.salon_posts drop constraint if exists salon_posts_media_url_check;
alter table public.salon_posts
  add constraint salon_posts_media_url_check check (
    char_length(media_url) between 8 and 500
    and (
      (
        media_type = 'image'
        and (
          media_url ~ '^[0-9a-fA-F-]{36}/posts/[0-9a-fA-F-]{36}\.(webp|jpg|jpeg|png)$'
          or media_url ~ '^customer/[0-9a-fA-F-]{36}/posts/[0-9a-fA-F-]{36}\.(webp|jpg|jpeg|png)$'
        )
      )
      or (
        media_type = 'video'
        and (
          media_url ~ '^[0-9a-fA-F-]{36}/reels/[0-9a-fA-F-]{36}\.(mp4|mov)$'
          or media_url ~ '^customer/[0-9a-fA-F-]{36}/reels/[0-9a-fA-F-]{36}\.(mp4|mov)$'
        )
      )
    )
  );

alter table public.salon_posts drop constraint if exists salon_posts_thumbnail_url_check;
alter table public.salon_posts
  add constraint salon_posts_thumbnail_url_check check (
    thumbnail_url is null
    or (
      char_length(thumbnail_url) between 8 and 500
      and (
        thumbnail_url ~ '^[0-9a-fA-F-]{36}/reels/[0-9a-fA-F-]{36}\.(webp|jpg|jpeg|png)$'
        or thumbnail_url ~ '^customer/[0-9a-fA-F-]{36}/reels/[0-9a-fA-F-]{36}\.(webp|jpg|jpeg|png)$'
      )
    )
  );

alter table public.salon_stories drop constraint if exists salon_stories_media_url_check;
alter table public.salon_stories
  add constraint salon_stories_media_url_check check (
    char_length(media_url) between 8 and 500
    and (
      (
        media_type = 'image'
        and (
          media_url ~ '^[0-9a-fA-F-]{36}/stories/[0-9a-fA-F-]{36}\.(webp|jpg|jpeg|png)$'
          or media_url ~ '^customer/[0-9a-fA-F-]{36}/stories/[0-9a-fA-F-]{36}\.(webp|jpg|jpeg|png)$'
        )
      )
      or (
        media_type = 'video'
        and (
          media_url ~ '^[0-9a-fA-F-]{36}/(stories|reels)/[0-9a-fA-F-]{36}\.(mp4|mov)$'
          or media_url ~ '^customer/[0-9a-fA-F-]{36}/(stories|reels)/[0-9a-fA-F-]{36}\.(mp4|mov)$'
        )
      )
    )
  );

alter table public.salon_stories drop constraint if exists salon_stories_thumbnail_url_check;
alter table public.salon_stories
  add constraint salon_stories_thumbnail_url_check check (
    thumbnail_url is null
    or (
      char_length(thumbnail_url) between 8 and 500
      and (
        thumbnail_url ~ '^[0-9a-fA-F-]{36}/(stories|reels)/[0-9a-fA-F-]{36}\.(webp|jpg|jpeg|png)$'
        or thumbnail_url ~ '^customer/[0-9a-fA-F-]{36}/(stories|reels)/[0-9a-fA-F-]{36}\.(webp|jpg|jpeg|png)$'
      )
    )
  );

-- ---------------------------------------------------------------------------
-- Yardımcılar
-- ---------------------------------------------------------------------------

create or replace function public.safe_author_display_name(p_name text)
returns text
language plpgsql
immutable
set search_path = public
as $$
declare
  cleaned text;
begin
  cleaned := nullif(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), '');
  if cleaned is null then
    return null;
  end if;
  if cleaned ~ '@' or cleaned ~ '[0-9]{10,}' then
    return 'Müşteri';
  end if;
  return left(cleaned, 80);
end;
$$;

create or replace function public.showcase_media_matches_author(
  p_path text,
  p_salon_id uuid,
  p_author_user_id uuid,
  p_author_role text
)
returns boolean
language sql
immutable
set search_path = public
as $$
  select case
    when p_path is null then true
    when p_author_role = 'customer' then
      split_part(p_path, '/', 1) = 'customer'
      and split_part(p_path, '/', 2) = p_author_user_id::text
    else
      split_part(p_path, '/', 1) = p_salon_id::text
  end;
$$;

create or replace function public.customer_showcase_path_writable(object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  folder text;
  owner_id text;
  kind text;
  filename text;
begin
  folder := split_part(coalesce(object_name, ''), '/', 1);
  owner_id := split_part(coalesce(object_name, ''), '/', 2);
  kind := split_part(coalesce(object_name, ''), '/', 3);
  filename := split_part(coalesce(object_name, ''), '/', 4);
  if folder <> 'customer' then
    return false;
  end if;
  if owner_id !~ '^[0-9a-fA-F-]{36}$' or owner_id::uuid is distinct from (select auth.uid()) then
    return false;
  end if;
  if kind in ('posts', 'stories') then
    if filename !~ '^[0-9a-fA-F-]{36}\.(webp|jpg|jpeg|png|mp4|mov)$' then
      return false;
    end if;
  elsif kind = 'reels' then
    if filename !~ '^[0-9a-fA-F-]{36}\.(mp4|mov|webp|jpg|jpeg|png)$' then
      return false;
    end if;
  else
    return false;
  end if;
  if split_part(object_name, '/', 5) <> '' then
    return false;
  end if;
  return exists (select 1 from public.customers c where c.id = (select auth.uid()));
end;
$$;

create or replace function public.customer_showcase_path_deletable(object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if public.customer_showcase_path_writable(object_name) then
    return true;
  end if;
  if split_part(coalesce(object_name, ''), '/', 1) <> 'customer' then
    return false;
  end if;
  if public.is_platform_admin() then
    return true;
  end if;
  return exists (
    select 1
    from public.salon_posts p
    where (p.media_url = object_name or p.thumbnail_url = object_name)
      and public.is_salon_owner(p.salon_id)
  ) or exists (
    select 1
    from public.salon_stories s
    where (s.media_url = object_name or s.thumbnail_url = object_name)
      and public.is_salon_owner(s.salon_id)
  );
end;
$$;

create or replace function public.customer_can_tag_salon(
  p_salon_id uuid,
  p_staff_id uuid,
  p_service_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.salon_is_bookable(p_salon_id), false)
    and exists (select 1 from public.customers c where c.id = (select auth.uid()))
    and (
      p_staff_id is null
      or exists (
        select 1
        from public.staff st
        where st.id = p_staff_id
          and st.salon_id = p_salon_id
          and st.active = true
      )
    )
    and (
      p_service_id is null
      or exists (
        select 1
        from public.services sv
        where sv.id = p_service_id
          and sv.salon_id = p_salon_id
          and sv.active = true
      )
    );
$$;

-- ---------------------------------------------------------------------------
-- Tetikleyiciler
-- ---------------------------------------------------------------------------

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
  if tg_op = 'INSERT' and new.author_role = 'customer' then
    new.likes_count := 0;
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
  if tg_op = 'INSERT' and new.author_role = 'customer' then
    new.expires_at := now() + interval '24 hours';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Depolama: müşteri klasörü
-- ---------------------------------------------------------------------------

drop policy if exists salon_media_customer_insert on storage.objects;
create policy salon_media_customer_insert
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'salon-media'
  and public.customer_showcase_path_writable(name)
);

drop policy if exists salon_media_customer_update on storage.objects;
create policy salon_media_customer_update
on storage.objects
for update
to authenticated
using (bucket_id = 'salon-media' and public.customer_showcase_path_writable(name))
with check (bucket_id = 'salon-media' and public.customer_showcase_path_writable(name));

drop policy if exists salon_media_customer_delete on storage.objects;
create policy salon_media_customer_delete
on storage.objects
for delete
to authenticated
using (bucket_id = 'salon-media' and public.customer_showcase_path_deletable(name));

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

drop policy if exists salon_posts_select on public.salon_posts;
create policy salon_posts_select on public.salon_posts
  for select to authenticated
  using (
    public.salon_showcase_visible(salon_id)
    or author_user_id = (select auth.uid())
  );

drop policy if exists salon_posts_insert on public.salon_posts;
create policy salon_posts_insert on public.salon_posts
  for insert to authenticated
  with check (
    author_user_id = (select auth.uid())
    and (
      (
        author_role = 'salon'
        and (public.is_salon_owner(salon_id) or public.is_platform_admin())
      )
      or (
        author_role = 'customer'
        and public.customer_can_tag_salon(salon_id, staff_id, service_id)
      )
    )
  );

drop policy if exists salon_posts_delete on public.salon_posts;
create policy salon_posts_delete on public.salon_posts
  for delete to authenticated
  using (
    author_user_id = (select auth.uid())
    or public.is_salon_owner(salon_id)
    or public.is_platform_admin()
  );

drop policy if exists salon_stories_select on public.salon_stories;
create policy salon_stories_select on public.salon_stories
  for select to authenticated
  using (
    public.is_salon_owner(salon_id)
    or public.is_platform_admin()
    or author_user_id = (select auth.uid())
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
    and (
      (
        author_role = 'salon'
        and (public.is_salon_owner(salon_id) or public.is_platform_admin())
      )
      or (
        author_role = 'customer'
        and public.customer_can_tag_salon(salon_id, staff_id, service_id)
      )
    )
  );

drop policy if exists salon_stories_delete on public.salon_stories;
create policy salon_stories_delete on public.salon_stories
  for delete to authenticated
  using (
    author_user_id = (select auth.uid())
    or public.is_salon_owner(salon_id)
    or public.is_platform_admin()
  );

-- ---------------------------------------------------------------------------
-- Kurucu kuyruğu: salon / müşteri ayrımı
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
        case
          when r.target_type = 'post' then p.author_role
          when r.target_type = 'story' then st.author_role
          else null
        end as author_role,
        case
          when r.target_type = 'post' then p.author_display_name
          when r.target_type = 'story' then st.author_display_name
          else null
        end as author_display_name,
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

revoke all on function public.safe_author_display_name(text) from public, anon;
revoke all on function public.showcase_media_matches_author(text, uuid, uuid, text) from public, anon;
revoke all on function public.customer_showcase_path_writable(text) from public, anon;
revoke all on function public.customer_showcase_path_deletable(text) from public, anon;
revoke all on function public.customer_can_tag_salon(uuid, uuid, uuid) from public, anon;
revoke all on function public.guard_salon_post_tags() from public, anon, authenticated;
revoke all on function public.guard_salon_story_path() from public, anon, authenticated;
revoke all on function public.admin_list_content_reports() from public, anon;

grant execute on function public.safe_author_display_name(text) to authenticated;
grant execute on function public.showcase_media_matches_author(text, uuid, uuid, text) to authenticated;
grant execute on function public.customer_showcase_path_writable(text) to authenticated;
grant execute on function public.customer_showcase_path_deletable(text) to authenticated;
grant execute on function public.customer_can_tag_salon(uuid, uuid, uuid) to authenticated;
grant execute on function public.admin_list_content_reports() to authenticated;
