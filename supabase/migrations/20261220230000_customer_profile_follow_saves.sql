-- Müşteri profili, avatar, salon takibi ve kaydedilen paylaşımlar.
-- user_profiles yalnızca görünen ad ve avatar tutar. E-posta ve telefon bu tabloda yoktur.
-- Üretimde bu dosyayı db push ile elle çalıştırmayın; main dalındaki GitHub Action yollar.

-- ---------------------------------------------------------------------------
-- Herkese açık güvenli profil
-- ---------------------------------------------------------------------------

create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  avatar_url text,
  updated_at timestamptz not null default now(),
  constraint user_profiles_display_name_check check (
    display_name is null
    or (
      char_length(btrim(display_name)) between 1 and 80
      and display_name !~ '@'
      and display_name !~ '[0-9]{10,}'
    )
  ),
  constraint user_profiles_avatar_url_check check (
    avatar_url is null
    or avatar_url ~ '^avatars/[0-9a-fA-F-]{36}/[0-9a-fA-F-]{36}\.(webp|jpg|jpeg|png)$'
  )
);

create or replace function public.touch_user_profile_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  new.display_name := public.safe_author_display_name(new.display_name);
  if new.avatar_url is not null
     and split_part(new.avatar_url, '/', 2) is distinct from new.user_id::text then
    raise exception 'Avatar yolu kullanıcı klasörüyle eşleşmiyor' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists user_profiles_touch on public.user_profiles;
create trigger user_profiles_touch
  before insert or update on public.user_profiles
  for each row execute function public.touch_user_profile_updated_at();

insert into public.user_profiles (user_id, display_name)
select c.id, public.safe_author_display_name(c.name)
from public.customers c
on conflict (user_id) do nothing;

create or replace function public.sync_customer_user_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_profiles (user_id, display_name)
  values (new.id, public.safe_author_display_name(new.name))
  on conflict (user_id) do update
    set display_name = excluded.display_name,
        updated_at = now();
  return new;
end;
$$;

drop trigger if exists customers_sync_user_profile on public.customers;
create trigger customers_sync_user_profile
  after insert or update of name on public.customers
  for each row execute function public.sync_customer_user_profile();

alter table public.user_profiles enable row level security;

drop policy if exists user_profiles_select on public.user_profiles;
create policy user_profiles_select on public.user_profiles
  for select to anon, authenticated
  using (true);

drop policy if exists user_profiles_insert on public.user_profiles;
create policy user_profiles_insert on public.user_profiles
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists user_profiles_update on public.user_profiles;
create policy user_profiles_update on public.user_profiles
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists user_profiles_delete on public.user_profiles;
create policy user_profiles_delete on public.user_profiles
  for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.user_profiles from public, anon, authenticated;
grant select on public.user_profiles to anon, authenticated;
grant insert, update, delete on public.user_profiles to authenticated;

-- ---------------------------------------------------------------------------
-- Avatar depolama: salon-media / avatars/<uid>/
-- ---------------------------------------------------------------------------

create or replace function public.avatar_path_writable(object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  folder text;
  owner_id text;
  filename text;
begin
  folder := split_part(coalesce(object_name, ''), '/', 1);
  owner_id := split_part(coalesce(object_name, ''), '/', 2);
  filename := split_part(coalesce(object_name, ''), '/', 3);
  if folder <> 'avatars' then
    return false;
  end if;
  if owner_id !~ '^[0-9a-fA-F-]{36}$' or owner_id::uuid is distinct from (select auth.uid()) then
    return false;
  end if;
  if filename !~ '^[0-9a-fA-F-]{36}\.(webp|jpg|jpeg|png)$' then
    return false;
  end if;
  if split_part(object_name, '/', 4) <> '' then
    return false;
  end if;
  return (select auth.uid()) is not null;
end;
$$;

drop policy if exists salon_media_avatar_insert on storage.objects;
create policy salon_media_avatar_insert
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'salon-media'
  and public.avatar_path_writable(name)
);

drop policy if exists salon_media_avatar_update on storage.objects;
create policy salon_media_avatar_update
on storage.objects
for update
to authenticated
using (bucket_id = 'salon-media' and public.avatar_path_writable(name))
with check (bucket_id = 'salon-media' and public.avatar_path_writable(name));

drop policy if exists salon_media_avatar_delete on storage.objects;
create policy salon_media_avatar_delete
on storage.objects
for delete
to authenticated
using (bucket_id = 'salon-media' and public.avatar_path_writable(name));

-- ---------------------------------------------------------------------------
-- Müşteri adı ve telefonu (telefon herkese açık tabloda durmaz)
-- ---------------------------------------------------------------------------

create or replace function public.update_customer_profile(p_name text, p_phone text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_name text;
  v_phone text;
begin
  if v_uid is null then
    raise exception 'Giriş yapın' using errcode = '42501';
  end if;
  if not exists (select 1 from public.customers c where c.id = v_uid) then
    raise exception 'Bu hesap müşteri hesabı değil' using errcode = '42501';
  end if;

  v_name := nullif(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), '');
  if v_name is null or char_length(v_name) < 2 or char_length(v_name) > 80 then
    raise exception 'Ad soyad en az 2 harf olmalı.' using errcode = '22023';
  end if;
  if v_name ~ '@' or v_name ~ '[0-9]{10,}' then
    raise exception 'Ad soyad geçersiz.' using errcode = '22023';
  end if;

  v_phone := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  if v_phone ~ '^90[0-9]{10}$' then
    v_phone := '0' || substr(v_phone, 3);
  elsif v_phone ~ '^5[0-9]{9}$' then
    v_phone := '0' || v_phone;
  end if;
  if v_phone !~ '^05[0-9]{9}$' then
    raise exception 'Cep telefonunu 05xx xxx xx xx biçiminde girin.' using errcode = '22023';
  end if;

  update public.customers
  set name = v_name,
      phone = v_phone
  where id = v_uid;

  insert into public.user_profiles (user_id, display_name)
  values (v_uid, public.safe_author_display_name(v_name))
  on conflict (user_id) do update
    set display_name = excluded.display_name,
        updated_at = now();

  return jsonb_build_object('name', v_name, 'phone', v_phone);
exception
  when unique_violation then
    raise exception 'Bu telefon başka bir hesapta kayıtlı.' using errcode = '23505';
end;
$$;

-- ---------------------------------------------------------------------------
-- Salon takibi
-- ---------------------------------------------------------------------------

alter table public.salons
  add column if not exists followers_count integer not null default 0;

alter table public.salons drop constraint if exists salons_followers_count_check;
alter table public.salons
  add constraint salons_followers_count_check check (followers_count >= 0);

update public.salons set followers_count = 0 where followers_count is distinct from 0;

create table if not exists public.salon_follows (
  user_id uuid not null references auth.users (id) on delete cascade,
  salon_id uuid not null references public.salons (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, salon_id)
);

create index if not exists salon_follows_salon_created_idx
  on public.salon_follows (salon_id, created_at desc);

create or replace function public.sync_salon_followers_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    update public.salons
    set followers_count = followers_count + 1
    where id = new.salon_id;
    return new;
  end if;
  update public.salons
  set followers_count = greatest(followers_count - 1, 0)
  where id = old.salon_id;
  return old;
end;
$$;

drop trigger if exists salon_follows_count_ins on public.salon_follows;
create trigger salon_follows_count_ins
  after insert on public.salon_follows
  for each row execute function public.sync_salon_followers_count();

drop trigger if exists salon_follows_count_del on public.salon_follows;
create trigger salon_follows_count_del
  after delete on public.salon_follows
  for each row execute function public.sync_salon_followers_count();

alter table public.salon_follows enable row level security;

drop policy if exists salon_follows_select on public.salon_follows;
create policy salon_follows_select on public.salon_follows
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_salon_owner(salon_id)
  );

drop policy if exists salon_follows_insert on public.salon_follows;
create policy salon_follows_insert on public.salon_follows
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and coalesce(public.salon_is_bookable(salon_id), false)
  );

drop policy if exists salon_follows_delete on public.salon_follows;
create policy salon_follows_delete on public.salon_follows
  for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.salon_follows from public, anon, authenticated;
grant select, insert, delete on public.salon_follows to authenticated;

-- ---------------------------------------------------------------------------
-- Kaydedilen paylaşımlar
-- ---------------------------------------------------------------------------

create table if not exists public.salon_post_saves (
  user_id uuid not null references auth.users (id) on delete cascade,
  post_id uuid not null references public.salon_posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create index if not exists salon_post_saves_user_created_idx
  on public.salon_post_saves (user_id, created_at desc);
create index if not exists salon_post_saves_post_idx
  on public.salon_post_saves (post_id);

alter table public.salon_post_saves enable row level security;

drop policy if exists salon_post_saves_select on public.salon_post_saves;
create policy salon_post_saves_select on public.salon_post_saves
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists salon_post_saves_insert on public.salon_post_saves;
create policy salon_post_saves_insert on public.salon_post_saves
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists salon_post_saves_delete on public.salon_post_saves;
create policy salon_post_saves_delete on public.salon_post_saves
  for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.salon_post_saves from public, anon, authenticated;
grant select, insert, delete on public.salon_post_saves to authenticated;

-- ---------------------------------------------------------------------------
-- Beğenenler: avatar
-- ---------------------------------------------------------------------------

drop function if exists public.list_post_likers(uuid);

create function public.list_post_likers(p_post_id uuid)
returns table (
  user_id uuid,
  display_name text,
  is_salon_owner boolean,
  salon_name text,
  liked_at timestamptz,
  avatar_url text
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
      else coalesce(
        public.safe_author_display_name(up.display_name),
        public.safe_author_display_name(c.name),
        'Müşteri'
      )
    end as display_name,
    owned.id is not null as is_salon_owner,
    case
      when owned.id is not null then coalesce(public.safe_author_display_name(owned.name), 'Salon')
      else null
    end as salon_name,
    l.created_at as liked_at,
    case
      when owned.id is not null then owned.logo_path
      else up.avatar_url
    end as avatar_url
  from public.salon_post_likes l
  left join public.customers c on c.id = l.user_id
  left join public.user_profiles up on up.user_id = l.user_id
  left join lateral (
    select s.id, s.name, s.logo_path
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
-- Hesap silinince avatar dosyaları
-- ---------------------------------------------------------------------------

create or replace function public.delete_customer_account()
returns void
language plpgsql
security definer
set search_path = public, auth, storage
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Giriş yapın' using errcode = '28000';
  end if;
  if not exists (select 1 from public.customers where id = v_uid) then
    raise exception 'Bu hesap müşteri hesabı değil' using errcode = '42501';
  end if;
  delete from storage.objects
  where bucket_id = 'salon-media'
    and name like ('avatars/' || v_uid::text || '/%');
  update public.appointments
  set customer_id = null,
      customer_name = 'Silinmiş müşteri',
      customer_phone = null
  where customer_id = v_uid;
  delete from public.customers where id = v_uid;
  delete from auth.users where id = v_uid;
end;
$$;

revoke all on function public.touch_user_profile_updated_at() from public, anon, authenticated;
revoke all on function public.sync_customer_user_profile() from public, anon, authenticated;
revoke all on function public.avatar_path_writable(text) from public, anon;
revoke all on function public.update_customer_profile(text, text) from public, anon;
revoke all on function public.sync_salon_followers_count() from public, anon, authenticated;
revoke all on function public.list_post_likers(uuid) from public, anon;
revoke all on function public.delete_customer_account() from public, anon;

grant execute on function public.avatar_path_writable(text) to authenticated;
grant execute on function public.update_customer_profile(text, text) to authenticated;
grant execute on function public.list_post_likers(uuid) to authenticated;
grant execute on function public.delete_customer_account() to authenticated;
