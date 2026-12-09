-- لينك عام لقسم الانترفيو (بدون تسجيل دخول) — قراءة فقط
-- بيسمح للزائر غير المسجل (anon) يقرأ جداول الانترفيو فقط، بدون أي كتابة.
-- لو عايز ترجّع الصفحة تتقفل تاني: شيل السطور اللي تحت (أو اعمل drop للـ policies).

grant select on public.interview_candidates to anon;
grant select on public.interview_questions  to anon;
grant select on public.interview_answers    to anon;

drop policy if exists interview_candidates_public_read on public.interview_candidates;
create policy interview_candidates_public_read on public.interview_candidates for select to anon using (true);

drop policy if exists interview_questions_public_read on public.interview_questions;
create policy interview_questions_public_read on public.interview_questions for select to anon using (true);

drop policy if exists interview_answers_public_read on public.interview_answers;
create policy interview_answers_public_read on public.interview_answers for select to anon using (true);

-- لإرجاع القفل:
-- revoke select on public.interview_candidates, public.interview_questions, public.interview_answers from anon;
-- drop policy if exists interview_candidates_public_read on public.interview_candidates;
-- drop policy if exists interview_questions_public_read on public.interview_questions;
-- drop policy if exists interview_answers_public_read on public.interview_answers;
