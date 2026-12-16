-- ============================================================
-- قسم الانترفيو: تابان — معلمين القرآن / معلمين المواد
-- ملف إضافي (لا يمسح أي بيانات موجودة، وقابل للرجوع)
-- الرجوع: alter table public.interview_questions drop column track;
--         alter table public.interview_candidates drop column track;
--         ثم إعادة تشغيل الدالتين من interviews.sql
-- ============================================================

-- 1) عمود التاب على الأسئلة والمرشحين
--    الأسئلة والمرشحين الحاليين بيتحولوا تلقائيًا لتاب «معلمين القرآن»
alter table public.interview_questions add column if not exists track text not null default 'quran'
  check (track in ('quran','subjects'));
alter table public.interview_candidates add column if not exists track text not null default 'quran'
  check (track in ('quran','subjects'));

create index if not exists interview_candidates_track_idx on public.interview_candidates(track);
create index if not exists interview_questions_track_idx on public.interview_questions(track, sort_order);

-- 2) نوع سؤال جديد: اختيار من قايمة المواد
alter table public.interview_questions drop constraint if exists interview_questions_kind_check;
alter table public.interview_questions add constraint interview_questions_kind_check
  check (kind in ('yes_no','text','subject'));

-- 3) قايمة المواد (بتتعدل من الإدارة: إضافة/تعديل/حذف/ترتيب)
create table if not exists public.subjects (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  sort_order integer not null default 0,
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index if not exists subjects_name_uniq on public.subjects (lower(name));

alter table public.subjects enable row level security;

drop policy if exists subjects_read on public.subjects;
create policy subjects_read on public.subjects for select to authenticated using (true);

drop policy if exists subjects_write on public.subjects;
create policy subjects_write on public.subjects for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

grant select, insert, update, delete on public.subjects to authenticated;

-- مواد افتراضية (بتتضاف بس لو القايمة فاضية — يقدر يعدلها أو يحذفها)
insert into public.subjects (name, sort_order)
select v.name, v.sort_order
from (values
  ('رياضيات', 10), ('لغة عربية', 20), ('لغة إنجليزية', 30),
  ('علوم', 40), ('دراسات اجتماعية', 50)
) as v(name, sort_order)
where not exists (select 1 from public.subjects);

-- 4) الأسئلة الافتراضية لتاب «معلمين المواد» (بتتضاف بس لو التاب فاضية)
insert into public.interview_questions (text, kind, sort_order, track)
select v.text, v.kind, v.sort_order, 'subjects'
from (values
  ('المادة اللي بتدرّسها إيه؟', 'subject', 10),
  ('مؤهلك الدراسي', 'text', 20),
  ('سنين خبرتك في تدريس المادة', 'text', 30),
  ('درّست في مجموعة صغيرة أو أونلاين قبل كده؟', 'yes_no', 40),
  ('تقدر تجهّز خطة درس أسبوعية قبل كل حصة؟', 'yes_no', 50),
  ('عندك خطة واضحة للطالب الضعيف؟', 'yes_no', 60),
  ('بتسيطر على فصل مشاغب إزاي من غير عصبية؟', 'text', 70),
  ('سعر الحصة المناسب ليك كام؟', 'text', 80)
) as v(text, kind, sort_order)
where not exists (select 1 from public.interview_questions where track = 'subjects');

-- 5) الأسئلة الافتراضية لتاب «معلمين القرآن» (لو التاب فاضية — عادة موجودة من interviews.sql)
insert into public.interview_questions (text, kind, sort_order, track)
select v.text, v.kind, v.sort_order, 'quran'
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
where not exists (select 1 from public.interview_questions where track = 'quran');

-- 6) الفورم العام: يرجع أسئلة تاب المرشح بس + قايمة المواد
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
    'track', c.track,
    'welcome', (select interview_welcome from public.settings where id = 1),
    'subjects', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'sort_order', s.sort_order)
             order by s.sort_order, s.name)
      from public.subjects s where s.is_active), '[]'::jsonb),
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object('id', q.id, 'text', q.text, 'kind', q.kind) order by q.sort_order, q.created_at)
      from public.interview_questions q where q.is_active and q.track = c.track), '[]'::jsonb)
  );
end $$;

-- 7) الفورم العام: ما يقبلش إجابة على سؤال من تاب تاني
create or replace function public.interview_public_submit(p_token uuid, p_answers jsonb)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare c public.interview_candidates;
begin
  select * into c from public.interview_candidates where token = p_token;
  if not found then raise exception 'NOT_FOUND'; end if;
  insert into public.interview_answers (candidate_id, question_id, value_bool, value_text)
  select c.id,
         (a->>'question_id')::uuid,
         case when jsonb_typeof(a->'value_bool') = 'boolean' then (a->>'value_bool')::boolean else null end,
         nullif(a->>'value_text', '')
    from jsonb_array_elements(coalesce(p_answers, '[]'::jsonb)) a
   where exists (select 1 from public.interview_questions q
                  where q.id = (a->>'question_id')::uuid and q.is_active and q.track = c.track)
  on conflict (candidate_id, question_id)
  do update set value_bool = excluded.value_bool, value_text = excluded.value_text;

  update public.interview_candidates set applied_at = now() where id = c.id;
end $$;

revoke all on function public.interview_public_get(uuid) from public;
revoke all on function public.interview_public_submit(uuid, jsonb) from public;
grant execute on function public.interview_public_get(uuid) to anon, authenticated;
grant execute on function public.interview_public_submit(uuid, jsonb) to anon, authenticated;
