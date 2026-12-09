-- ============================================================
-- قسم الانترفيو: أسئلة، مرشحون، إجابات، وفورم عام بلينك مؤقت
-- ملف إضافي (لا يمسح أي بيانات موجودة)
-- ============================================================

-- 1) أسئلة الانترفيو (قابلة للتعديل من الإعدادات)
create table if not exists public.interview_questions (
  id         uuid primary key default gen_random_uuid(),
  text       text not null,
  kind       text not null default 'yes_no' check (kind in ('yes_no','text')),
  sort_order integer not null default 0,
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2) المرشحون
create table if not exists public.interview_candidates (
  id             uuid primary key default gen_random_uuid(),
  full_name      text not null,
  phone          text not null,
  status         text not null default 'pending' check (status in ('pending','accepted','rejected')),
  notes          text,
  interviewed_at date not null default current_date,
  token          uuid not null default gen_random_uuid() unique,
  applied_at     timestamptz,
  created_at     timestamptz not null default now()
);
create index if not exists interview_candidates_status_idx on public.interview_candidates(status);
create index if not exists interview_candidates_token_idx on public.interview_candidates(token);

-- 3) الإجابات
create table if not exists public.interview_answers (
  candidate_id uuid not null references public.interview_candidates(id) on delete cascade,
  question_id  uuid not null references public.interview_questions(id) on delete cascade,
  value_bool   boolean,
  value_text   text,
  primary key (candidate_id, question_id)
);

-- 4) نص رسالة الواتساب (قابل للتعديل من الإعدادات)
alter table public.settings add column if not exists interview_welcome text;
update public.settings
   set interview_welcome = coalesce(interview_welcome,
'أهلاً بيك في أكاديمية تحفيظ القرآن 🌿
خطوة بسيطة قبل الانترفيو: املا الفورم ده وبعدها نتواصل معاك.')
 where id = 1;

-- 5) أمان الصفوف: الأدمن بس (الصلاحيات الأوسع بتتضاف مع ملف roles.sql)
alter table public.interview_questions  enable row level security;
alter table public.interview_candidates enable row level security;
alter table public.interview_answers    enable row level security;

drop policy if exists interview_questions_all on public.interview_questions;
create policy interview_questions_all on public.interview_questions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists interview_candidates_all on public.interview_candidates;
create policy interview_candidates_all on public.interview_candidates for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists interview_answers_all on public.interview_answers;
create policy interview_answers_all on public.interview_answers for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.interview_questions  to authenticated;
grant select, insert, update, delete on public.interview_candidates to authenticated;
grant select, insert, update, delete on public.interview_answers    to authenticated;

-- 6) الأسئلة الافتراضية (تتعدل من الإعدادات)
insert into public.interview_questions (text, kind, sort_order)
select v.text, v.kind, v.sort_order
from (values
  ('عندك إجازة أو التزام يمنعك من الحضور في مواعيد الحلقة؟', 'yes_no', 10),
  ('سبق لك التحفيظ أو التدريس في حلقة قرآن؟', 'yes_no', 20),
  ('تقدر تحضر كل أيام الحلقة في الميعاد المحدد؟', 'yes_no', 30),
  ('سكنك قريب من مقر الحلقة؟', 'yes_no', 40),
  ('عندك مؤهل شرعي أو دورة في التجويد؟', 'yes_no', 50),
  ('تقدر تتعامل مع الأطفال بصبر وتحت ضغط؟', 'yes_no', 60),
  ('عندك وسيلة مواصلات ثابتة؟', 'yes_no', 70),
  ('الحالة الاجتماعية', 'text', 80),
  ('السن', 'text', 90),
  ('ساعات الفراغ المتاحة أسبوعيًا', 'text', 100),
  ('خبرة سابقة (اكتبها باختصار)', 'text', 110)
) as v(text, kind, sort_order)
where not exists (select 1 from public.interview_questions);

-- 7) الفورم العام: قراءة الأسئلة بالتوكن
create or replace function public.interview_public_get(p_token uuid)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare c public.interview_candidates;
begin
  select * into c from public.interview_candidates where token = p_token;
  if not found then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object(
    'full_name', c.full_name,
    'applied_at', c.applied_at,
    'welcome', (select interview_welcome from public.settings where id = 1),
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object('id', q.id, 'text', q.text, 'kind', q.kind) order by q.sort_order, q.created_at)
      from public.interview_questions q where q.is_active), '[]'::jsonb)
  );
end $$;

-- 8) الفورم العام: إرسال الإجابات بالتوكن
create or replace function public.interview_public_submit(p_token uuid, p_answers jsonb)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare c_id uuid;
begin
  select id into c_id from public.interview_candidates where token = p_token;
  if c_id is null then raise exception 'NOT_FOUND'; end if;
  insert into public.interview_answers (candidate_id, question_id, value_bool, value_text)
  select c_id,
         (a->>'question_id')::uuid,
         case when jsonb_typeof(a->'value_bool') = 'boolean' then (a->>'value_bool')::boolean else null end,
         nullif(a->>'value_text', '')
    from jsonb_array_elements(coalesce(p_answers, '[]'::jsonb)) a
   where exists (select 1 from public.interview_questions q where q.id = (a->>'question_id')::uuid and q.is_active)
  on conflict (candidate_id, question_id)
  do update set value_bool = excluded.value_bool, value_text = excluded.value_text;

  update public.interview_candidates set applied_at = now() where id = c_id;
end $$;

revoke all on function public.interview_public_get(uuid) from public;
revoke all on function public.interview_public_submit(uuid, jsonb) from public;
grant execute on function public.interview_public_get(uuid) to anon, authenticated;
grant execute on function public.interview_public_submit(uuid, jsonb) to anon, authenticated;
