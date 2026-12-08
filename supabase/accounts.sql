-- ============================================================
-- الحسابات والصلاحيات: أدمن / معلم
-- ملف إضافي (لا يمسح أي بيانات موجودة)
-- ============================================================

-- 1) جدول الحسابات
create table if not exists public.user_profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  full_name  text not null default '',
  username   text,
  role       text not null default 'teacher' check (role in ('admin','teacher')),
  teacher_id uuid references public.teachers(id) on delete set null,
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.user_profiles enable row level security;
create index if not exists user_profiles_teacher_idx on public.user_profiles(teacher_id);
create unique index if not exists user_profiles_username_key on public.user_profiles(lower(username));

-- 2) دوال مساعدة
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.user_profiles p
                 where p.id = auth.uid() and p.role = 'admin' and p.is_active);
$$;

create or replace function public.my_teacher_id() returns uuid
language sql stable security definer set search_path = public, pg_temp as $$
  select p.teacher_id from public.user_profiles p
   where p.id = auth.uid() and p.is_active and p.role = 'teacher';
$$;

grant execute on function public.is_admin() to authenticated;
grant execute on function public.my_teacher_id() to authenticated;

-- 3) بروفايل الأدمن الحالي (لازم قبل تفعيل السياسات)
insert into public.user_profiles (id, full_name, role)
values ('dee2338b-59e1-46bb-9c9a-10991d0b682f', 'إدارة الأكاديمية', 'admin')
on conflict (id) do update set role = 'admin', is_active = true;

-- 4) سياسات القراءة والكتابة
drop policy if exists settings_admin on public.settings;
drop policy if exists settings_read on public.settings;
drop policy if exists settings_write on public.settings;
create policy settings_read on public.settings for select to authenticated using (true);
create policy settings_write on public.settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists periods_admin on public.periods;
drop policy if exists periods_read on public.periods;
drop policy if exists periods_write on public.periods;
create policy periods_read on public.periods for select to authenticated using (true);
create policy periods_write on public.periods for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists criteria_admin on public.criteria;
drop policy if exists criteria_read on public.criteria;
drop policy if exists criteria_write on public.criteria;
create policy criteria_read on public.criteria for select to authenticated using (true);
create policy criteria_write on public.criteria for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists teachers_admin on public.teachers;
drop policy if exists teachers_read on public.teachers;
drop policy if exists teachers_write on public.teachers;
create policy teachers_read on public.teachers for select to authenticated
  using (public.is_admin() or id = public.my_teacher_id());
create policy teachers_write on public.teachers for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists teacher_criteria_admin on public.teacher_criteria;
drop policy if exists teacher_criteria_read on public.teacher_criteria;
drop policy if exists teacher_criteria_write on public.teacher_criteria;
create policy teacher_criteria_read on public.teacher_criteria for select to authenticated
  using (public.is_admin() or teacher_id = public.my_teacher_id());
create policy teacher_criteria_write on public.teacher_criteria for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists evaluations_admin on public.evaluations;
drop policy if exists evaluations_read on public.evaluations;
drop policy if exists evaluations_write on public.evaluations;
create policy evaluations_read on public.evaluations for select to authenticated
  using (public.is_admin() or teacher_id = public.my_teacher_id());
create policy evaluations_write on public.evaluations for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists scores_admin on public.evaluation_scores;
drop policy if exists scores_read on public.evaluation_scores;
drop policy if exists scores_write on public.evaluation_scores;
create policy scores_read on public.evaluation_scores for select to authenticated
  using (public.is_admin() or exists (
    select 1 from public.evaluations e
    where e.id = evaluation_id and e.teacher_id = public.my_teacher_id()));
create policy scores_write on public.evaluation_scores for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists profiles_read on public.user_profiles;
drop policy if exists profiles_write on public.user_profiles;
create policy profiles_read on public.user_profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy profiles_write on public.user_profiles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.user_profiles to authenticated;

-- 5) العروض تحترم صلاحيات المستخدم
alter view public.v_evaluation_totals set (security_invoker = true);
alter view public.v_period_ranking set (security_invoker = true);

-- 6) دوال إدارة الحسابات (للأدمن فقط)
create or replace function public.admin_list_accounts()
returns table (id uuid, full_name text, username text, role text,
               teacher_id uuid, teacher_name text, email text,
               is_active boolean, created_at timestamptz)
language plpgsql stable security definer set search_path = public, auth, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'NOT_ALLOWED'; end if;
  return query
    select p.id, p.full_name, p.username, p.role, p.teacher_id, t.full_name,
           u.email::text, p.is_active, p.created_at
      from public.user_profiles p
      left join public.teachers t on t.id = p.teacher_id
      left join auth.users u on u.id = p.id
     order by p.created_at;
end $$;

create or replace function public.admin_create_account(
  p_full_name text, p_username text, p_password text,
  p_role text, p_teacher_id uuid default null)
returns uuid
language plpgsql security definer set search_path = public, auth, extensions, pg_temp as $$
declare v_email text; v_id uuid; v_user text;
begin
  if not public.is_admin() then raise exception 'NOT_ALLOWED'; end if;
  v_user := lower(trim(coalesce(p_username, '')));
  if v_user !~ '^[a-z0-9._-]{3,32}$' then raise exception 'BAD_USERNAME'; end if;
  if length(coalesce(p_password, '')) < 8 then raise exception 'WEAK_PASSWORD'; end if;
  if coalesce(p_role, '') not in ('admin', 'teacher') then raise exception 'BAD_ROLE'; end if;
  if p_role = 'teacher' and p_teacher_id is null then raise exception 'TEACHER_REQUIRED'; end if;
  v_email := v_user || '@tahfeez.local';
  if exists (select 1 from auth.users u where lower(u.email) = v_email) then
    raise exception 'USERNAME_TAKEN';
  end if;
  v_id := gen_random_uuid();
  -- GoTrue rejects sign-in with "Database error querying schema" when the
  -- token columns are NULL, so they are set to empty strings here.
  insert into auth.users
    (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
     created_at, updated_at, raw_app_meta_data, raw_user_meta_data,
     confirmation_token, recovery_token, email_change, email_change_token_new,
     email_change_token_current, phone_change, phone_change_token,
     reauthentication_token, email_change_confirm_status, is_sso_user, is_anonymous)
  values
    (v_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     v_email, crypt(p_password, gen_salt('bf')), now(), now(), now(),
     jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
     jsonb_build_object('full_name', p_full_name, 'username', v_user),
     '', '', '', '', '', '', '', '', 0, false, false);
  insert into auth.identities
    (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values
    (gen_random_uuid(), v_id::text, v_id,
     jsonb_build_object('sub', v_id::text, 'email', v_email), 'email', now(), now(), now());
  insert into public.user_profiles (id, full_name, username, role, teacher_id)
  values (v_id, coalesce(nullif(trim(p_full_name), ''), v_user), v_user, p_role,
          case when p_role = 'teacher' then p_teacher_id else null end);
  return v_id;
end $$;

create or replace function public.admin_set_password(p_id uuid, p_password text)
returns void
language plpgsql security definer set search_path = public, auth, extensions, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'NOT_ALLOWED'; end if;
  if length(coalesce(p_password, '')) < 8 then raise exception 'WEAK_PASSWORD'; end if;
  update auth.users
     set encrypted_password = crypt(p_password, gen_salt('bf')),
         updated_at = now()
   where id = p_id;
  if not found then raise exception 'NOT_FOUND'; end if;
end $$;

create or replace function public.admin_set_active(p_id uuid, p_active boolean)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'NOT_ALLOWED'; end if;
  if p_id = auth.uid() then raise exception 'SELF_LOCK'; end if;
  update public.user_profiles set is_active = p_active where id = p_id;
  if not found then raise exception 'NOT_FOUND'; end if;
end $$;

create or replace function public.admin_delete_account(p_id uuid)
returns void
language plpgsql security definer set search_path = public, auth, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'NOT_ALLOWED'; end if;
  if p_id = auth.uid() then raise exception 'SELF_DELETE'; end if;
  if exists (select 1 from public.user_profiles where id = p_id and role = 'admin')
     and (select count(*) from public.user_profiles where role = 'admin' and is_active) <= 1 then
    raise exception 'LAST_ADMIN';
  end if;
  delete from auth.users where id = p_id;
end $$;

revoke all on function public.admin_list_accounts() from public;
revoke all on function public.admin_create_account(text, text, text, text, uuid) from public;
revoke all on function public.admin_set_password(uuid, text) from public;
revoke all on function public.admin_set_active(uuid, boolean) from public;
revoke all on function public.admin_delete_account(uuid) from public;
grant execute on function public.admin_list_accounts() to authenticated;
grant execute on function public.admin_create_account(text, text, text, text, uuid) to authenticated;
grant execute on function public.admin_set_password(uuid, text) to authenticated;
grant execute on function public.admin_set_active(uuid, boolean) to authenticated;
grant execute on function public.admin_delete_account(uuid) to authenticated;
