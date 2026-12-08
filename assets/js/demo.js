/* ============================================================
   بيانات المعاينة (تجريبية بالكامل — لا تُحفظ ولا تُرسل لأي سيرفر)
   تُستخدم فقط في وضع العرض التجريبي.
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

  const criteria = [
    { id: 'c1', name: 'الحفظ والتجويد', description: 'دقة الحفظ وجودة التلاوة وأحكام التجويد', max_score: 25, sort_order: 1, is_active: true },
    { id: 'c2', name: 'إدارة الحلقة', description: 'تنظيم الحلقة والسيطرة عليها وتوزيع الوقت', max_score: 20, sort_order: 2, is_active: true },
    { id: 'c3', name: 'الالتزام بالمواعيد', description: 'الحضور والانتظام وعدم التأخر', max_score: 15, sort_order: 3, is_active: true },
    { id: 'c4', name: 'متابعة الطلاب وأولياء الأمور', description: 'تقارير المتابعة والتواصل مع الأهالي', max_score: 20, sort_order: 4, is_active: true },
    { id: 'c5', name: 'مهارات التواصل', description: 'الأسلوب مع الطلاب وفريق العمل', max_score: 10, sort_order: 5, is_active: true },
    { id: 'c6', name: 'التطوير المهني', description: 'الاطلاع والدورات والالتزام بخطة التطوير', max_score: 10, sort_order: 6, is_active: true }
  ];

  const periods = [
    { id: 'p1', name: 'الفترة الأولى — سبتمبر 2026', start_date: '2026-09-01', end_date: '2026-09-30', status: 'closed' },
    { id: 'p2', name: 'الفترة الثانية — أكتوبر ونوفمبر 2026', start_date: '2026-10-01', end_date: '2026-11-30', status: 'open' }
  ];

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
    // الفترة الأولى: تقييم نهائي لكل المعلمين
    evaluations.push(makeEval('p1', t, ti, 'final', 0.9));
    // الفترة الثانية: نهائي لـ6، مسودة لواحد، واثنان بدون تقييم
    if (ti < 6) evaluations.push(makeEval('p2', t, ti, 'final', 1));
    else if (ti === 6) evaluations.push(makeEval('p2', t, ti, 'draft', 1));
  });

  function makeEval(periodId, teacher, ti, status, mult) {
    const scores = criteria.map((c, cj) => ({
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

  return {
    settings: { id: 1, academy_name: 'أكاديمية تحفيظ القرآن (بيانات تجريبية)', passing_score: 70, ranking_method: 'percentage' },
    teachers: teachers,
    criteria: criteria,
    periods: periods,
    evaluations: evaluations
  };
})();
