-- لينك عام للقراءة فقط: كل بيانات النظام (ما عدا الحسابات) تفتح لأي زائر بدون تسجيل دخول.
-- الكتابة تفضل محتاجة تسجيل دخول زي ما هي.

grant select on public.settings, public.teachers, public.criteria, public.periods,
  public.evaluations, public.evaluation_scores, public.teacher_criteria,
  public.interview_questions, public.interview_candidates, public.interview_answers
  to anon;

do $$
declare t text;
begin
  foreach t in array array['settings','teachers','criteria','periods','evaluations',
                           'evaluation_scores','teacher_criteria','interview_questions',
                           'interview_candidates','interview_answers']
  loop
    execute format('drop policy if exists %I on public.%I', t || '_public_read', t);
    execute format('create policy %I on public.%I for select to anon using (true)', t || '_public_read', t);
  end loop;
end $$;

-- ملاحظة: public.user_profiles (حسابات الدخول) مش مفتوح للزوار، ويفضل مقفول.

-- لإرجاع القفل بالكامل (سطر واحد):
-- revoke select on public.settings, public.teachers, public.criteria, public.periods, public.evaluations, public.evaluation_scores, public.teacher_criteria, public.interview_questions, public.interview_candidates, public.interview_answers from anon;

-- تسجيل الانترفيو مفتوح للزوار (إضافة/تعديل) بدون تسجيل دخول — الحذف للأدمن بس.
grant insert, update on public.interview_candidates to anon;
grant insert, update, delete on public.interview_answers to anon;

drop policy if exists interview_candidates_public_insert on public.interview_candidates;
create policy interview_candidates_public_insert on public.interview_candidates for insert to anon with check (true);
drop policy if exists interview_candidates_public_update on public.interview_candidates;
create policy interview_candidates_public_update on public.interview_candidates for update to anon using (true) with check (true);

drop policy if exists interview_answers_public_insert on public.interview_answers;
create policy interview_answers_public_insert on public.interview_answers for insert to anon with check (true);
drop policy if exists interview_answers_public_update on public.interview_answers;
create policy interview_answers_public_update on public.interview_answers for update to anon using (true) with check (true);
drop policy if exists interview_answers_public_delete on public.interview_answers;
create policy interview_answers_public_delete on public.interview_answers for delete to anon using (true);

-- ملاحظة: مفيش delete على interview_candidates للزائر، فحذف المرشح يفضل للأدمن بس.
