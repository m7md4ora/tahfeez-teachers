-- ============================================================
--  نظام متابعة جودة المعلمين — مخطط قاعدة البيانات
--  Supabase / PostgreSQL
--  يُنفَّذ مرة واحدة من SQL Editor في مشروع Supabase الجديد.
--  لا يحتوي على أي بيانات تجريبية: القاعدة تبدأ فارغة.
-- ============================================================

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- 1) الإعدادات العامة (صف واحد فقط)
-- ------------------------------------------------------------
create table if not exists public.settings (
  id             int primary key default 1,
  academy_name   text not null default 'أكاديمية تحفيظ القرآن',
  passing_score  numeric not null default 70,
  ranking_method text not null default 'percentage'
                 check (ranking_method in ('percentage','total')),
  updated_at     timestamptz not null default now(),
  constraint settings_single_row check (id = 1)
);

-- ------------------------------------------------------------
-- 2) المعلمون
-- ------------------------------------------------------------
create table if not exists public.teachers (
  id            uuid primary key default gen_random_uuid(),
  full_name     text not null,
  phone         text,
  email         text,
  national_id   text,
  job_title     text,
  branch        text,
  qualification text,
  hire_date     date,
  status        text not null default 'active'
                check (status in ('active','on_leave','inactive')),
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists teachers_name_idx on public.teachers (lower(full_name));

-- ------------------------------------------------------------
-- 3) فترات التقييم
-- ------------------------------------------------------------
create table if not exists public.periods (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  start_date date,
  end_date   date,
  status     text not null default 'open'
             check (status in ('planned','open','closed')),
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 4) بنود التقييم (تُدار من شاشة الإعدادات — ليست ثابتة في الكود)
--    max_score = الدرجة القصوى للبند، والوزن النسبي = الدرجة / مجموع الدرجات
-- ------------------------------------------------------------
create table if not exists public.criteria (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  description text,
  max_score   numeric not null default 10 check (max_score > 0),
  sort_order  int not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 5) التقييمات (تقييم واحد لكل معلم في كل فترة)
-- ------------------------------------------------------------
create table if not exists public.evaluations (
  id             uuid primary key default gen_random_uuid(),
  teacher_id     uuid not null references public.teachers(id) on delete cascade,
  period_id      uuid not null references public.periods(id) on delete cascade,
  evaluator_name text,
  evaluated_at   date not null default current_date,
  notes          text,
  status         text not null default 'draft' check (status in ('draft','final')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (teacher_id, period_id)
);
create index if not exists evaluations_period_idx on public.evaluations (period_id);

-- ------------------------------------------------------------
-- 6) درجات بنود التقييم
-- ------------------------------------------------------------
create table if not exists public.evaluation_scores (
  evaluation_id uuid not null references public.evaluations(id) on delete cascade,
  criterion_id  uuid not null references public.criteria(id) on delete restrict,
  score         numeric not null default 0,
  primary key (evaluation_id, criterion_id)
);


-- ------------------------------------------------------------
-- 7) البنود المطبقة على معلم بعينه
--    غياب الصف = البند مطبَّق حسب الإعداد العام (criteria.is_active)
--    صف بـ is_enabled = false = البند موقوف لهذا المعلم فقط
-- ------------------------------------------------------------
create table if not exists public.teacher_criteria (
  teacher_id   uuid not null references public.teachers(id) on delete cascade,
  criterion_id uuid not null references public.criteria(id) on delete cascade,
  is_enabled   boolean not null default true,
  primary key (teacher_id, criterion_id)
);

-- ------------------------------------------------------------
-- updated_at تلقائي
-- ------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists teachers_touch on public.teachers;
create trigger teachers_touch before update on public.teachers
  for each row execute function public.touch_updated_at();

drop trigger if exists criteria_touch on public.criteria;
create trigger criteria_touch before update on public.criteria
  for each row execute function public.touch_updated_at();

drop trigger if exists evaluations_touch on public.evaluations;
create trigger evaluations_touch before update on public.evaluations
  for each row execute function public.touch_updated_at();

drop trigger if exists settings_touch on public.settings;
create trigger settings_touch before update on public.settings
  for each row execute function public.touch_updated_at();

-- ------------------------------------------------------------
-- عروض جاهزة للقراءة (المجموع والنسبة لكل تقييم)
-- ------------------------------------------------------------
create or replace view public.v_evaluation_totals
with (security_invoker = true) as
select
  e.id            as evaluation_id,
  e.teacher_id,
  e.period_id,
  e.status,
  e.evaluated_at,
  coalesce(sum(s.score), 0)                as total_score,
  coalesce(sum(c.max_score), 0)            as max_score,
  case when coalesce(sum(c.max_score), 0) > 0
       then round(coalesce(sum(s.score), 0) / sum(c.max_score) * 100, 2)
       else null end                       as percent
from public.evaluations e
left join public.evaluation_scores s on s.evaluation_id = e.id
left join public.criteria c on c.id = s.criterion_id
group by e.id, e.teacher_id, e.period_id, e.status, e.evaluated_at;

-- ترتيب المعلمين داخل كل فترة
create or replace view public.v_period_ranking
with (security_invoker = true) as
select
  t.id as teacher_id,
  t.full_name,
  t.branch,
  v.period_id,
  v.total_score,
  v.max_score,
  v.percent,
  rank() over (partition by v.period_id order by v.percent desc) as rank
from public.v_evaluation_totals v
join public.teachers t on t.id = v.teacher_id
where v.percent is not null;

-- ------------------------------------------------------------
-- أمان الصفوف (RLS): الوصول للمستخدمين المسجلين فقط
-- التسجيل العام (signup) يجب أن يكون مغلقًا من إعدادات Auth
-- ------------------------------------------------------------
alter table public.settings          enable row level security;
alter table public.teachers          enable row level security;
alter table public.periods           enable row level security;
alter table public.criteria          enable row level security;
alter table public.evaluations       enable row level security;
alter table public.evaluation_scores enable row level security;
alter table public.teacher_criteria  enable row level security;

drop policy if exists settings_admin on public.settings;
create policy settings_admin on public.settings
  for all to authenticated using (true) with check (true);

drop policy if exists teachers_admin on public.teachers;
create policy teachers_admin on public.teachers
  for all to authenticated using (true) with check (true);

drop policy if exists periods_admin on public.periods;
create policy periods_admin on public.periods
  for all to authenticated using (true) with check (true);

drop policy if exists criteria_admin on public.criteria;
create policy criteria_admin on public.criteria
  for all to authenticated using (true) with check (true);

drop policy if exists evaluations_admin on public.evaluations;
create policy evaluations_admin on public.evaluations
  for all to authenticated using (true) with check (true);

drop policy if exists teacher_criteria_admin on public.teacher_criteria;
create policy teacher_criteria_admin on public.teacher_criteria
  for all to authenticated using (true) with check (true);

drop policy if exists scores_admin on public.evaluation_scores;
create policy scores_admin on public.evaluation_scores
  for all to authenticated using (true) with check (true);

-- الصلاحيات
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on
  public.settings, public.teachers, public.periods,
  public.criteria, public.evaluations, public.evaluation_scores, public.teacher_criteria
  to authenticated;
grant select on public.v_evaluation_totals, public.v_period_ranking to authenticated;

-- ------------------------------------------------------------
-- الصف الوحيد للإعدادات
-- ------------------------------------------------------------
insert into public.settings (id) values (1)
on conflict (id) do nothing;
