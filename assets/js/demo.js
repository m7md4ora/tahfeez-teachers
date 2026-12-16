/* ============================================================
   بيانات المعاينة (تجريبية بالكامل — لا تُحفظ ولا تُرسل لأي سيرفر)
   تُستخدم فقط في وضع العرض التجريبي.
   البنود هنا نفس بنود النظام الحقيقية (seed_criteria.sql) بنفس الترتيب.
   ============================================================ */
window.DEMO = (function () {
  const teachers = [
    { id: 't1', full_name: 'عبد الرحمن محمد سعيد', phone: '0100 000 0001', email: 'demo1@example.com', status: 'active', job_title: 'معلم حلقة', branch: 'فرع المعادي', qualification: 'إجازة في القرآن الكريم', hire_date: '2023-02-12', national_id: '', notes: 'مسؤول حلقة التحفيظ المستوى الثالث.' },
    { id: 't2', full_name: 'مصطفى كامل عبد الله', phone: '0100 000 0002', email: 'demo2@example.com', status: 'active', job_title: 'معلم حلقة', branch: 'فرع المعادي', qualification: 'ليسانس أصول الدين', hire_date: '2022-09-01', national_id: '', notes: '' },
    { id: 't3', full_name: 'أحمد سيد حسن', phone: '0100 000 0003', email: 'demo3@example.com', status: 'active', job_title: 'معلم حلقة', branch: 'فرع مدينة نصر', qualification: 'بكالوريوس تجارة', hire_date: '2024-01-15', national_id: '', notes: 'متميز في التجويد.' },
    { id: 't4', full_name: 'محمود إبراهيم عوض', phone: '0100 000 0004', email: 'demo4@example.com', status: 'active', job_title: 'معلم حلقة', branch: 'فرع مدينة نصر', qualification: 'إجازة في القرآن الكريم', hire_date: '2021-06-20', national_id: '', notes: '' },
    { id: 't5', full_name: 'يوسف علي الشريف', phone: '0100 000 0005', email: 'demo5@example.com', status: 'active', job_title: 'مشرف حلقات', branch: 'فرع المعادي', qualification: 'ماجستير مناهج', hire_date: '2020-10-05', national_id: '', notes: '' },
    { id: 't6', full_name: 'خالد أنور مصطفى', phone: '0100 000 0006', email: 'demo6@example.com', status: 'active', job_title: 'معلم حلقة', branch: 'فرع الشيخ زايد', qualification: 'بكالوريوس علوم', hire_date: '2024-08-01', national_id: '', notes: 'جديد — يحتاج متابعة في إدارة الحلقة.' },
    { id: 't7', full_name: 'طارق عبد الحميد', phone: '0100 000 0007', email: 'demo7@example.com', status: 'active', job_title: 'معلم حلقة', branch: 'فرع الشيخ زايد', qualification: 'ليسانس شريعة', hire_date: '2023-11-11', national_id: '', notes: '' },
    { id: 't8', full_name: 'إسلام رجب فتحي', phone: '0100 000 0008', email: 'demo8@example.com', status: 'on_leave', job_title: 'معلم حلقة', branch: 'فرع المعادي', qualification: 'إجازة في القرآن الكريم', hire_date: '2022-03-03', national_id: '', notes: 'في إجازة حتى نهاية نوفمبر.' },
    { id: 't9', full_name: 'عمر هشام الديب', phone: '0100 000 0009', email: 'demo9@example.com', status: 'inactive', job_title: 'معلم حلقة', branch: 'فرع مدينة نصر', qualification: 'بكالوريوس آداب', hire_date: '2019-09-09', national_id: '', notes: 'متوقف عن العمل.' }
  ];

  const NAMES = [
    'الالتزام بميعاد الحصة',
    'المظهر العام للمعلم',
    'قوة النت والصوت',
    'أسلوب واداء المعلم في الحصة',
    'قدرته على تبسيط المعلومات وايصالها بسلاسة للطالب',
    'مدى استيعاب الطالب معاه جوه الحصة',
    'هل المعلم بيتبع أساليب معينة تخلي الطالب يفضل مركز معاه، ولا الطالب بيفقد تركيزه في الحصة، والمعلم بيخسر اهتمام الطالب',
    'مدى تقدم الطالب معاه بشكل عام (دا على المدى البعيد)',
    'هل سن المعلم مؤثر في حالة تعامله مع أطفال',
    'هل المعلمة اللي معاها أولاد صغيرين (ولادها) بيأثروا عليها في الحصة',
    'أسلوب المعلم على الجروب مع الطالب: مدى تقبله للغياب أو تأخر الطلبة، مدى تقبله لتغيير المواعيد',
    'مدى التزام المعلم برفع تقارير بعد الحصة'
  ];

  const criteria = NAMES.map((name, i) => ({
    id: 'c' + (i + 1), name: name, description: null,
    max_score: 10, sort_order: i + 1, is_active: true
  }));

  // بنود موقوفة لبعض المعلمين (البند 9 و10 و11 مش مناسبين لكل معلم)
  const teacherCriteria = [
    { teacher_id: 't1', criterion_id: 'c10', is_enabled: false },
    { teacher_id: 't2', criterion_id: 'c10', is_enabled: false },
    { teacher_id: 't7', criterion_id: 'c9', is_enabled: false },
    { teacher_id: 't7', criterion_id: 'c11', is_enabled: false }
  ];

  const periods = [
    { id: 'p1', name: 'الفترة الأولى — سبتمبر 2026', start_date: '2026-09-01', end_date: '2026-09-30', status: 'closed' },
    { id: 'p2', name: 'الفترة الثانية — أكتوبر ونوفمبر 2026', start_date: '2026-10-01', end_date: '2026-11-30', status: 'open' }
  ];

  function applicableFor(teacherId) {
    return criteria.filter((c) => !teacherCriteria.some((o) => o.teacher_id === teacherId && o.criterion_id === c.id && o.is_enabled === false));
  }

  function frac(i, j) {
    const x = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453;
    return x - Math.floor(x);
  }
  function scoreFor(ti, cj, max, base) {
    const v = max * (base + 0.34 * frac(ti + 1, cj + 3));
    return Math.max(0, Math.min(max, Math.round(v * 2) / 2));
  }

  const evaluations = [];
  const bases = [0.70, 0.62, 0.78, 0.66, 0.80, 0.55, 0.72, 0.60, 0.50];
  const notes = [
    'أداء ثابت، يحتاج رفع عدد الطلاب المتابَعين أسبوعيًا.',
    'تحسن واضح مقارنة بالفترة السابقة.',
    '',
    'يحتاج متابعة في تسليم تقارير الأهالي.',
    'أداء متميز ومؤثر في فريق العمل.',
    'معلم جديد — يحتاج خطة تدريب.',
    'التزام جيد، ويحتاج تحسين إدارة الوقت.',
    'إجازة خلال جزء من الفترة.',
    ''
  ];

  teachers.forEach((t, ti) => {
    evaluations.push(makeEval('p1', t, ti, 'final', 0.9));
    if (ti < 6) evaluations.push(makeEval('p2', t, ti, 'final', 1));
    else if (ti === 6) evaluations.push(makeEval('p2', t, ti, 'draft', 1));
  });

  function makeEval(periodId, teacher, ti, status, mult) {
    const scores = applicableFor(teacher.id).map((c, cj) => ({
      criterion_id: c.id,
      score: scoreFor(ti, cj, c.max_score, Math.min(0.95, bases[ti] * mult))
    }));
    return {
      id: 'e-' + periodId + '-' + teacher.id,
      teacher_id: teacher.id,
      period_id: periodId,
      evaluator_name: 'الإدارة',
      evaluated_at: periodId === 'p1' ? '2026-09-29' : '2026-11-26',
      notes: notes[ti] || '',
      status: status,
      scores: scores
    };
  }

  const accounts = [
    { id: 'acc1', full_name: 'إدارة الأكاديمية', username: 'admin', role: 'admin', teacher_id: null, teacher_name: null, email: 'admin@tahfeez.local', is_active: true, created_at: '2026-11-01T09:00:00Z' },
    { id: 'acc2', full_name: 'أحمد سيد حسن', username: 'ahmed', role: 'teacher', teacher_id: 't3', teacher_name: 'أحمد سيد حسن', email: 'ahmed@tahfeez.local', is_active: true, created_at: '2026-11-20T10:15:00Z' },
    { id: 'acc3', full_name: 'يوسف علي الشريف', username: 'youssef', role: 'teacher', teacher_id: 't5', teacher_name: 'يوسف علي الشريف', email: 'youssef@tahfeez.local', is_active: false, created_at: '2026-11-25T12:30:00Z' }
  ];

  return {
    accounts: accounts,
    settings: { id: 1, academy_name: 'أكاديمية تحفيظ القرآن (بيانات تجريبية)', passing_score: 70, ranking_method: 'percentage' },
    teachers: teachers,
    criteria: criteria,
    teacherCriteria: teacherCriteria,
    periods: periods,
    evaluations: evaluations
  };
})();

/* بيانات الانترفيو للعرض التجريبي */
(function () {
  if (!window.DEMO) return;
  /* قايمة المواد اللي سؤال «المادة» بيختار منها */
  window.DEMO.subjects = [
    { id: 'sj1', name: 'رياضيات', sort_order: 10, is_active: true },
    { id: 'sj2', name: 'لغة عربية', sort_order: 20, is_active: true },
    { id: 'sj3', name: 'لغة إنجليزية', sort_order: 30, is_active: true },
    { id: 'sj4', name: 'علوم', sort_order: 40, is_active: true },
    { id: 'sj5', name: 'دراسات اجتماعية', sort_order: 50, is_active: true }
  ];

  window.DEMO.interviewQuestions = [
    /* تاب معلمين القرآن */
    { id: 'iq1', track: 'quran', text: 'السن', kind: 'text', sort_order: 10, is_active: true },
    { id: 'iq2', track: 'quran', text: 'خريج إيه؟', kind: 'text', sort_order: 20, is_active: true },
    { id: 'iq3', track: 'quran', text: 'معاك لاب أو تابلت؟', kind: 'yes_no', sort_order: 30, is_active: true },
    { id: 'iq4', track: 'quran', text: 'معاك إجازة؟', kind: 'yes_no', sort_order: 40, is_active: true },
    { id: 'iq5', track: 'quran', text: 'النقاب؟', kind: 'yes_no', sort_order: 50, is_active: true },
    { id: 'iq6', track: 'quran', text: 'اشتغلت أونلاين قبل كده؟', kind: 'yes_no', sort_order: 60, is_active: true },
    { id: 'iq7', track: 'quran', text: 'سعر الساعة المناسب ليك كام؟', kind: 'text', sort_order: 70, is_active: true },
    /* تاب معلمين المواد */
    { id: 'is1', track: 'subjects', text: 'المادة اللي بتدرّسها إيه؟', kind: 'subject', sort_order: 10, is_active: true },
    { id: 'is2', track: 'subjects', text: 'مؤهلك الدراسي', kind: 'text', sort_order: 20, is_active: true },
    { id: 'is3', track: 'subjects', text: 'سنين خبرتك في تدريس المادة', kind: 'text', sort_order: 30, is_active: true },
    { id: 'is4', track: 'subjects', text: 'درّست في مجموعة صغيرة أو أونلاين قبل كده؟', kind: 'yes_no', sort_order: 40, is_active: true },
    { id: 'is5', track: 'subjects', text: 'تقدر تجهّز خطة درس أسبوعية قبل كل حصة؟', kind: 'yes_no', sort_order: 50, is_active: true },
    { id: 'is6', track: 'subjects', text: 'عندك خطة واضحة للطالب الضعيف؟', kind: 'yes_no', sort_order: 60, is_active: true },
    { id: 'is7', track: 'subjects', text: 'بتسيطر على فصل مشاغب إزاي من غير عصبية؟', kind: 'text', sort_order: 70, is_active: true },
    { id: 'is8', track: 'subjects', text: 'سعر الحصة المناسب ليك كام؟', kind: 'text', sort_order: 80, is_active: true }
  ];

  window.DEMO.interviewCandidates = [
    { id: 'ic1', track: 'quran', full_name: 'محمود سيد عبد الله', phone: '0100 000 0003', status: 'accepted', interviewed_at: '2026-12-07', token: 'tok-1', applied_at: '2026-12-07T18:20:00Z', notes: 'خبرة سنتين في حلقة تحفيظ' },
    { id: 'ic2', track: 'quran', full_name: 'ياسمين مصطفى كامل', phone: '01198765432', status: 'accepted', interviewed_at: '2026-12-08', token: 'tok-2', applied_at: null, notes: '' },
    { id: 'ic3', track: 'quran', full_name: 'أحمد جمال الدين', phone: '01234567890', status: 'pending', interviewed_at: '2026-12-08', token: 'tok-3', applied_at: null, notes: 'محتاج نتأكد من مواعيده' },
    { id: 'ic4', track: 'quran', full_name: 'هبة الله رمضان', phone: '01555667788', status: 'rejected', interviewed_at: '2026-12-06', token: 'tok-4', applied_at: '2026-12-06T20:00:00Z', notes: 'مش متاح تحضر أكتر من يوم' },
    { id: 'ic5', track: 'subjects', full_name: 'سارة عبد الرحمن فهمي', phone: '01098765432', status: 'accepted', interviewed_at: '2026-12-09', token: 'tok-5', applied_at: '2026-12-09T17:05:00Z', notes: '٤ سنين خبرة في تدريس الرياضيات' },
    { id: 'ic6', track: 'subjects', full_name: 'كريم مصطفى السيد', phone: '01288776655', status: 'pending', interviewed_at: '2026-12-10', token: 'tok-6', applied_at: null, notes: 'لغة عربية — محتاج نتأكد من مواعيده' }
  ];
  window.DEMO.interviewAnswers = [
    { candidate_id: 'ic1', question_id: 'iq1', value_bool: null, value_text: '24' },
    { candidate_id: 'ic1', question_id: 'iq2', value_bool: null, value_text: 'كلية تربية' },
    { candidate_id: 'ic1', question_id: 'iq3', value_bool: true, value_text: null },
    { candidate_id: 'ic1', question_id: 'iq4', value_bool: false, value_text: null },
    { candidate_id: 'ic1', question_id: 'iq5', value_bool: false, value_text: null },
    { candidate_id: 'ic1', question_id: 'iq6', value_bool: true, value_text: null },
    { candidate_id: 'ic1', question_id: 'iq7', value_bool: null, value_text: '80 جنيه' },
    { candidate_id: 'ic3', question_id: 'iq1', value_bool: null, value_text: '27' },
    { candidate_id: 'ic3', question_id: 'iq2', value_bool: null, value_text: 'آداب' },
    { candidate_id: 'ic3', question_id: 'iq3', value_bool: true, value_text: null },
    { candidate_id: 'ic3', question_id: 'iq4', value_bool: true, value_text: null },
    { candidate_id: 'ic5', question_id: 'is1', value_bool: null, value_text: 'رياضيات' },
    { candidate_id: 'ic5', question_id: 'is2', value_bool: null, value_text: 'بكالوريوس علوم' },
    { candidate_id: 'ic5', question_id: 'is3', value_bool: null, value_text: '4 سنين' },
    { candidate_id: 'ic5', question_id: 'is4', value_bool: true, value_text: null },
    { candidate_id: 'ic5', question_id: 'is5', value_bool: true, value_text: null },
    { candidate_id: 'ic5', question_id: 'is6', value_bool: true, value_text: null },
    { candidate_id: 'ic5', question_id: 'is7', value_bool: null, value_text: 'أقسم الفصل لمجموعات وأخلي لكل مجموعة مسؤول' },
    { candidate_id: 'ic5', question_id: 'is8', value_bool: null, value_text: '100 جنيه' }
  ];
})();
