-- ============================================================
-- صلاحية «مشرف»: كل حاجة ما عدا إدارة الحسابات
-- المشرف يقدر يضيف/يعدل/يحذف أي بيانات (معلمين، بنود، فترات، تقييمات،
-- أسئلة انترفيو، مرشحين، إجابات)، ومايقدرش يمس user_profiles خالص،
-- ولا ينشئ حساب ولا يغير صلاحية ولا كلمة مرور ولا يوقف/يحذف حساب.
-- ============================================================

-- 1) السماح بالصلاحية الجديدة
alter table public.user_profiles drop constraint if exists user_profiles_role_check;
alter table public.user_profiles
  add constraint user_profiles_role_check check (role in ('admin', 'teacher', 'supervisor'));

-- 2) دالة: أدمن أو مشرف (مفعّل)
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.user_profiles p
                 where p.id = auth.uid() and p.role in ('admin', 'supervisor') and p.is_active);
$$;
grant execute on function public.is_staff() to authenticated;

-- 3) بيانات النظام: الكتابة للأدمن والمشرف
drop policy if exists settings_write on public.settings;
create policy settings_write on public.settings for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists periods_write on public.periods;
create policy periods_write on public.periods for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists criteria_write on public.criteria;
create policy criteria_write on public.criteria for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists teachers_read on public.teachers;
create policy teachers_read on public.teachers for select to authenticated
  using (public.is_staff() or id = public.my_teacher_id());
drop policy if exists teachers_write on public.teachers;
create policy teachers_write on public.teachers for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists teacher_criteria_read on public.teacher_criteria;
create policy teacher_criteria_read on public.teacher_criteria for select to authenticated
  using (public.is_staff() or teacher_id = public.my_teacher_id());
drop policy if exists teacher_criteria_write on public.teacher_criteria;
create policy teacher_criteria_write on public.teacher_criteria for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists evaluations_read on public.evaluations;
create policy evaluations_read on public.evaluations for select to authenticated
  using (public.is_staff() or teacher_id = public.my_teacher_id());
drop policy if exists evaluations_write on public.evaluations;
create policy evaluations_write on public.evaluations for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists scores_read on public.evaluation_scores;
create policy scores_read on public.evaluation_scores for select to authenticated
  using (public.is_staff() or exists (
    select 1 from public.evaluations e
    where e.id = evaluation_id and e.teacher_id = public.my_teacher_id()));
drop policy if exists scores_write on public.evaluation_scores;
create policy scores_write on public.evaluation_scores for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- 4) الانترفيو: للأدمن والمشرف
drop policy if exists interview_questions_all on public.interview_questions;
create policy interview_questions_all on public.interview_questions for all to authenticated
  using (public.is_staff()) with check (public.is_staff());
drop policy if exists interview_candidates_all on public.interview_candidates;
create policy interview_candidates_all on public.interview_candidates for all to authenticated
  using (public.is_staff()) with check (public.is_staff());
drop policy if exists interview_answers_all on public.interview_answers;
create policy interview_answers_all on public.interview_answers for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- 5) الحسابات: الأدمن بس (مفيش تغيير — للتوضيح)
-- profiles_read:  (id = auth.uid() or public.is_admin())
-- profiles_write: using / with check (public.is_admin())

-- 6) دوال إدارة الحسابات تقبل الصلاحية الجديدة في الإنشاء والتغيير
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
  if coalesce(p_role, '') not in ('admin', 'supervisor', 'teacher') then raise exception 'BAD_ROLE'; end if;
  if p_role = 'teacher' and p_teacher_id is null then raise exception 'TEACHER_REQUIRED'; end if;
  v_email := v_user || '@tahfeez.local';
  if exists (select 1 from auth.users u where lower(u.email) = v_email) then
    raise exception 'USERNAME_TAKEN';
  end if;
  v_id := gen_random_uuid();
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

create or replace function public.admin_set_role(p_id uuid, p_role text, p_teacher_id uuid default null)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'NOT_ALLOWED'; end if;
  if coalesce(p_role, '') not in ('admin', 'supervisor', 'teacher') then raise exception 'BAD_ROLE'; end if;
  if p_role = 'teacher' and p_teacher_id is null then raise exception 'TEACHER_REQUIRED'; end if;
  if p_id = auth.uid() and p_role <> 'admin'
     and (select count(*) from public.user_profiles where role = 'admin' and is_active) <= 1 then
    raise exception 'LAST_ADMIN';
  end if;
  if p_id <> auth.uid()
     and (select role from public.user_profiles where id = p_id) = 'admin'
     and p_role <> 'admin'
     and (select count(*) from public.user_profiles where role = 'admin' and is_active) <= 1 then
    raise exception 'LAST_ADMIN';
  end if;
  update public.user_profiles
     set role = p_role,
         teacher_id = case when p_role = 'teacher' then p_teacher_id else null end
   where id = p_id;
  if not found then raise exception 'NOT_FOUND'; end if;
end $$;

revoke all on function public.admin_create_account(text, text, text, text, uuid) from public;
revoke all on function public.admin_set_role(uuid, text, uuid) from public;
grant execute on function public.admin_create_account(text, text, text, text, uuid) to authenticated;
grant execute on function public.admin_set_role(uuid, text, uuid) to authenticated;
