/* ============================================================
   الحسابات المشتركة + شاشات العرض
   ============================================================ */
(function () {
  const U = window.UI;
  const esc = U.esc;
  const I = (n) => U.icon(n);

  /* ---------------- حسابات ---------------- */
  function activeCriteria(data) {
    return (data.criteria || []).filter((c) => c.is_active !== false)
      .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
  }

  /* البنود المطبقة على معلم: العام مفعّل + غير موقوف لهذا المعلم */
  function applicableCriteria(data, teacherId) {
    const globals = activeCriteria(data);
    if (!teacherId) return globals;
    return globals.filter((c) => {
      const ov = (data.teacherCriteria || []).find((x) => x.teacher_id === teacherId && x.criterion_id === c.id);
      return !ov || ov.is_enabled !== false;
    });
  }

  function findEval(data, teacherId, periodId) {
    return (data.evaluations || []).find((e) => e.teacher_id === teacherId && e.period_id === periodId) || null;
  }

  function totalsOf(data, ev) {
    if (!ev) return { total: 0, max: 0, pct: null };
    let total = 0, max = 0;
    (ev.scores || []).forEach((s) => {
      const c = (data.criteria || []).find((x) => x.id === s.criterion_id);
      if (!c) return;
      total += Number(s.score) || 0;
      max += Number(c.max_score) || 0;
    });
    return { total: total, max: max, pct: max > 0 ? (total / max) * 100 : null };
  }

  function scoreOf(data, teacherId, periodId) {
    return totalsOf(data, findEval(data, teacherId, periodId));
  }

  function ranking(data, periodId) {
    const rows = (data.teachers || []).map((t) => {
      const ev = findEval(data, t.id, periodId);
      const tot = totalsOf(data, ev);
      return { teacher: t, ev: ev, total: tot.total, max: tot.max, pct: tot.pct };
    });
    const scored = rows.filter((r) => r.pct !== null)
      .sort((a, b) => b.pct - a.pct || a.teacher.full_name.localeCompare(b.teacher.full_name, 'ar'));
    scored.forEach((r, i) => { r.rank = i + 1; });
    const pending = rows.filter((r) => r.pct === null)
      .sort((a, b) => a.teacher.full_name.localeCompare(b.teacher.full_name, 'ar'));
    return { scored: scored, pending: pending, all: scored.concat(pending) };
  }

  function groupStats(data, periodId) {
    const r = ranking(data, periodId);
    const avg = r.scored.length ? r.scored.reduce((a, x) => a + x.pct, 0) / r.scored.length : null;
    const critAvg = activeCriteria(data).map((c) => {
      let sum = 0, n = 0;
      r.scored.forEach((row) => {
        const s = (row.ev.scores || []).find((x) => x.criterion_id === c.id);
        if (s) { sum += Number(s.score) || 0; n++; }
      });
      return { criterion: c, avgPct: n ? (sum / (n * Number(c.max_score))) * 100 : null, count: n };
    });
    return {
      teachers: (data.teachers || []).length,
      activeTeachers: (data.teachers || []).filter((t) => t.status === 'active').length,
      evaluated: r.scored.length,
      pending: r.pending.length,
      avgPct: avg,
      top: r.scored[0] || null,
      critAvg: critAvg
    };
  }

  function periodOptions(data, selected) {
    return (data.periods || []).map((p) =>
      '<option value="' + esc(p.id) + '"' + (p.id === selected ? ' selected' : '') + '>' +
      esc(p.name) + (p.status === 'open' ? ' — مفتوحة' : '') + '</option>').join('');
  }

  function statusBadge(ev) {
    if (!ev) return '<span class="badge mut">لم يُقيَّم</span>';
    if (ev.status === 'final') return '<span class="badge ok">معتمد</span>';
    return '<span class="badge warn">مسودة</span>';
  }

  function emptyState(icon, title, sub, action) {
    return '<div class="empty"><div class="e-ico">' + I(icon) + '</div>' +
      '<div class="empty-title">' + esc(title) + '</div>' +
      (sub ? '<div class="small muted" style="margin-top:4px">' + esc(sub) + '</div>' : '') +
      (action || '') + '</div>';
  }

  let LAST_TITLE = '';
  function head(title, sub, actions) {
    LAST_TITLE = title;
    return '<div class="page-head"><div><h1 class="page-title">' + esc(title) + '</h1>' +
      (sub ? '<div class="page-sub">' + sub + '</div>' : '') + '</div>' +
      '<div class="page-actions">' + (actions || '') + '</div></div>';
  }

  function kpi(icon, label, value, note, cls) {
    return '<div class="kpi ' + (cls || '') + '"' + (note ? ' title="' + esc(note) + '"' : '') + '>' +
      '<div class="kpi-ico">' + I(icon) + '</div>' +
      '<div class="kpi-label">' + esc(label) + '</div>' +
      '<div class="kpi-value">' + value + '</div></div>';
  }

  function footerNote() {
    return '<div class="footer-note">نظام متابعة جودة المعلمين — نسخة الأساس 0.1</div>';
  }

  function scoreLine(total, max) {
    return U.num(total, 1) + ' من ' + U.num(max, 0);
  }

  /* منصة أعلى 3 معلمين */
  function podium(r) {
    if (!r.scored.length) return '';
    const top = r.scored.slice(0, 3);
    return '<div class="podium-label">' + I('crown') + 'أعلى 3</div>' +
      '<div class="podium">' + top.map((row, i) =>
      '<div class="podium-card p' + (i + 1) + '" data-action="open-teacher" data-id="' + esc(row.teacher.id) + '">' +
      '<div class="podium-head"><div class="podium-avatar">' + esc(U.initials(row.teacher.full_name)) + '</div>' +
      '<span class="podium-medal">' + (i + 1) + '</span></div>' +
      '<div class="podium-body"><div class="podium-name">' + esc(row.teacher.full_name) + '</div>' +
      '<div class="podium-sub">' + esc(row.teacher.branch || row.teacher.job_title || '') + '</div></div>' +
      '<div class="podium-score"><b>' + U.num(row.pct, 1) + '%</b></div>' +
      '</div>').join('') + '</div>';
  }

  /* ---------------- لوحة النتائج ---------------- */
  function dashboard(S) {
    const data = S.data;
    if (!(data.periods || []).length) {
      return head('لوحة النتائج', S.publicRead ? 'لسه مفيش فترة تقييم متسجلة.' : 'ابدأ بإضافة فترة تقييم ثم أضف المعلمين.',
        '<button class="btn" data-action="add-period">+ فترة تقييم</button>') +
        '<div class="card">' + emptyState('calendar', 'لا توجد فترات تقييم بعد',
          'الفترة هي الإطار الزمني الذي تُسجَّل فيه التقييمات.',
          '<div class="mt16"><button class="btn" data-action="add-period">إضافة فترة</button></div>') + '</div>';
    }

    const g = groupStats(data, S.periodId);
    const r = ranking(data, S.periodId);
    const period = (data.periods || []).find((p) => p.id === S.periodId);

    const kpis = '<div class="kpis">' +
      kpi('users', 'المعلمون', U.int(g.teachers), 'منهم ' + U.int(g.activeTeachers) + ' على رأس العمل', 'navy') +
      kpi('clipboard-check', 'تم تقييمهم', U.int(g.evaluated) + ' <small>من ' + U.int(g.teachers) + '</small>',
        g.pending ? U.int(g.pending) + ' في انتظار التقييم' : 'اكتمل تقييم الجميع', '') +
      kpi('gauge', 'متوسط النتيجة', g.avgPct === null ? '—' : U.num(g.avgPct, 1) + ' <small>%</small>',
        g.avgPct === null ? 'لا توجد تقييمات بعد' : 'متوسط المجموعة في هذه الفترة', '') +
      kpi('crown', 'أعلى نتيجة', g.top ? U.num(g.top.pct, 1) + ' <small>%</small>' : '—',
        g.top ? g.top.teacher.full_name + ' · ' + scoreLine(g.top.total, g.top.max) : 'لا توجد نتائج', 'warn') +
      '</div>';

    let rows;
    if (!r.scored.length) {
      rows = emptyState('chart', 'لا توجد تقييمات معتمدة في هذه الفترة',
        'افتح شاشة التقييمات وسجّل درجات المعلمين.', '');
    } else {
      rows = '<div class="list">' + r.scored.map((row) => {
        const rk = row.rank <= 3 ? ' r' + row.rank : '';
        return '<div class="list-row' + (row.rank <= 3 ? ' top' : '') + '" data-action="open-teacher" data-id="' + esc(row.teacher.id) + '">' +
          '<span class="rank' + rk + '">' + row.rank + '</span>' +
          '<div class="avatar">' + esc(U.initials(row.teacher.full_name)) + '</div>' +
          '<div class="list-main"><div class="list-title">' + esc(row.teacher.full_name) + '</div>' +
          '<div class="list-sub">' + esc(row.teacher.job_title || 'معلم') +
          (row.teacher.branch ? ' · ' + esc(row.teacher.branch) : '') + '</div></div>' +
          '<div class="list-end">' +
          '<div class="score-mini"><b>' + U.num(row.pct, 1) + '%</b>' + U.bar(row.pct) + '</div>' +
          statusBadge(row.ev) + '</div></div>';
      }).join('') + '</div>';
    }

    const pendingNote = r.pending.length
      ? '<div class="pending-line"><span class="badge warn" title="' +
        esc(r.pending.map((x) => x.teacher.full_name).join('، ')) + '">' + I('alert') +
        'بدون تقييم ' + U.int(r.pending.length) + '</span></div>' : '';

    const critBars = g.critAvg.length ? g.critAvg.map((x) =>
      '<div class="crit-row"><div class="list-main"><div class="crit-name">' + esc(x.criterion.name) + '</div>' +
      '<div class="crit-meta">الدرجة القصوى ' + U.num(x.criterion.max_score, 0) + '</div></div>' +
      '<div class="bar-cell bar-cell-end">' + U.bar(x.avgPct === null ? 0 : x.avgPct) +
      '<span>' + (x.avgPct === null ? '—' : U.num(x.avgPct, 0) + '%') + '</span></div></div>').join('')
      : emptyState('clipboard', 'لا توجد بنود تقييم', 'أضف بنود التقييم من قسم الإدارة.', '');

    return head('لوحة النتائج', '', '') +
      '<div class="toolbar">' +
      '<div class="period-pick">' + I('calendar') +
      '<select class="select" data-action="pick-period" aria-label="اختيار الفترة">' + periodOptions(data, S.periodId) + '</select></div>' +
      '</div>' +
      kpis + podium(r) + pendingNote +
      '<div class="card mb16"><div class="card-head"><h3>' + I('trophy') + 'الترتيب</h3>' +
      '<span class="spacer"></span><span class="small muted">الأعلى أولًا · ' + U.int(r.scored.length) + '</span></div>' +
      '<div class="card-body tight">' + rows + '</div></div>' +
      '<details class="card crit-card"><summary class="card-head"><h3>' + I('chart') + 'متوسط المجموعة في كل بند</h3>' +
      '<span class="spacer"></span><span class="small muted">' + U.int(g.critAvg.length) + ' بند</span>' + I('chevron') +
      '</summary><div class="card-body tight">' + critBars + '</div></details>' +
      footerNote();
  }

  /* ---------------- المعلمون ---------------- */
  function teachers(S) {
    const data = S.data;
    const q = (S.search || '').trim().toLowerCase();
    const st = S.statusFilter || 'all';
    let list = (data.teachers || []).slice().sort((a, b) => a.full_name.localeCompare(b.full_name, 'ar'));
    if (q) {
      list = list.filter((t) => [t.full_name, t.phone, t.email, t.branch, t.job_title, t.qualification]
        .filter(Boolean).join(' ').toLowerCase().indexOf(q) >= 0);
    }
    if (st !== 'all') list = list.filter((t) => t.status === st);

    const rows = list.length ? '<div class="list">' + list.map((t) => {
      const sc = scoreOf(data, t.id, S.periodId);
      return '<div class="list-row" data-action="open-teacher" data-id="' + esc(t.id) + '">' +
        '<div class="avatar">' + esc(U.initials(t.full_name)) + '</div>' +
        '<div class="list-main"><div class="list-title">' + esc(t.full_name) + '</div>' +
        '<div class="list-sub">' + esc(t.job_title || 'معلم') + (t.branch ? ' · ' + esc(t.branch) : '') +
        (t.phone ? ' · ' + esc(t.phone) : '') + '</div></div>' +
        '<div class="list-end">' +
        (sc.pct === null ? '<span class="badge mut">لم يُقيَّم</span>'
          : '<span class="badge ok">' + U.num(sc.pct, 0) + '%</span>') +
        '<span class="badge status ' + U.statusClass(t.status) + '">' + esc(U.statusLabel(t.status)) + '</span>' +
        '</div></div>';
    }).join('') + '</div>'
      : emptyState('users', q || st !== 'all' ? 'لا نتائج مطابقة' : 'لا يوجد معلمون بعد',
        q || st !== 'all' ? 'جرّب كلمة بحث أخرى أو غيّر الفلتر.' : (S.publicRead ? 'لسه مفيش معلمين متسجلين.' : 'أضف أول معلم من الزر أعلى الصفحة.'),
        q || st !== 'all' ? '' : '<div class="mt16"><button class="btn" data-action="add-teacher">إضافة معلم</button></div>');

    return head('المعلمون', U.int((data.teachers || []).length) + ' معلم مسجّل', '') +
      '<div class="toolbar">' +
      '<div class="search-wrap"><span class="s-ico">' + I('search') + '</span>' +
      '<input class="input" data-action="search" placeholder="ابحث بالاسم أو الهاتف أو الفرع…" value="' + esc(S.search || '') + '"></div>' +
      '<div class="filter-pick">' + I('filter') +
      '<select class="select" data-action="filter-status" aria-label="فلترة بالحالة">' +
      ['all', 'active', 'on_leave', 'inactive'].map((v) =>
        '<option value="' + v + '"' + (st === v ? ' selected' : '') + '>' +
        (v === 'all' ? 'كل الحالات' : U.statusLabel(v)) + '</option>').join('') + '</select></div>' +
      '<span class="spacer"></span>' +
      '<span class="toolbar-note hide-sm">' + U.int(list.length) + ' معروض</span>' +
      '<button class="btn sm" data-action="add-teacher">' + I('plus') + 'إضافة معلم</button>' +
      '</div>' +
      '<div class="card"><div class="card-body tight">' + rows + '</div></div>' + footerNote();
  }

  /* ---------------- ملف المعلم ---------------- */
  function teacherProfile(S, id) {
    const data = S.data;
    const t = (data.teachers || []).find((x) => x.id === id);
    if (!t) {
      return head('المعلم غير موجود', '', '<button class="btn ghost" data-action="go" data-href="#/teachers">رجوع</button>') +
        '<div class="card">' + emptyState('search', 'لم يتم العثور على هذا المعلم', 'ربما تم حذفه.', '') + '</div>';
    }

    const periods = (data.periods || []).slice()
      .sort((a, b) => String(b.start_date || '').localeCompare(String(a.start_date || '')));

    const rows = periods.length ? '<div class="list">' + periods.map((p) => {
      const ev = findEval(data, t.id, p.id);
      const tot = totalsOf(data, ev);
      return '<div class="list-row" data-action="open-eval" data-teacher="' + esc(t.id) + '" data-period="' + esc(p.id) + '">' +
        '<div class="avatar n">' + I('calendar') + '</div>' +
        '<div class="list-main"><div class="list-title">' + esc(p.name) + '</div>' +
        '<div class="list-sub">' + (p.start_date ? U.date(p.start_date) + ' — ' + U.date(p.end_date) : 'بدون تواريخ') + '</div></div>' +
        '<div class="list-end">' +
        (tot.pct === null ? '<span class="small muted">—</span>' :
          '<div class="score-mini"><b>' + U.num(tot.pct, 1) + '%</b>' + U.bar(tot.pct) +
          '<span class="score-of">' + scoreLine(tot.total, tot.max) + '</span></div>') +
        statusBadge(ev) + '</div></div>';
    }).join('') + '</div>'
      : emptyState('calendar', 'لا توجد فترات تقييم', 'أضف فترة من قسم الإدارة.', '');

    const scores = periods.map((p) => ({ p: p, tot: totalsOf(data, findEval(data, t.id, p.id)) }))
      .filter((x) => x.tot.pct !== null);
    const latest = scores[0];
    const best = scores.slice().sort((a, b) => b.tot.pct - a.tot.pct)[0];

    const kpis = '<div class="kpis">' +
      kpi('percent', 'آخر نتيجة', latest ? U.num(latest.tot.pct, 1) + ' <small>%</small>' : '—', latest ? latest.p.name : 'لا يوجد تقييم', '') +
      kpi('star', 'أفضل نتيجة', best ? U.num(best.tot.pct, 1) + ' <small>%</small>' : '—', best ? best.p.name : '—', 'navy') +
      kpi('clipboard', 'عدد التقييمات', U.int(scores.length), 'في كل الفترات', '') +
      kpi('users', 'الحالة', esc(U.statusLabel(t.status)), t.hire_date ? 'منذ ' + U.date(t.hire_date) : '—', 'warn') +
      '</div>';

    const applicable = applicableCriteria(data, t.id).map((c) => c.id);
    const excluded = activeCriteria(data).filter((c) => applicable.indexOf(c.id) < 0);

    const info = [
      ['الهاتف', t.phone], ['البريد الإلكتروني', t.email], ['تاريخ التعيين', t.hire_date ? U.date(t.hire_date) : ''],
      ['المؤهل', t.qualification], ['الفرع', t.branch], ['الرقم القومي', t.national_id]
    ].filter((x) => x[1]).map((x) =>
      '<div class="info-item"><div class="k">' + esc(x[0]) + '</div><div class="v">' + esc(x[1]) + '</div></div>').join('');

    return head(t.full_name, esc(t.job_title || 'معلم') + (t.branch ? ' · ' + esc(t.branch) : ''),
      '<button class="iconbtn" data-action="go" data-href="#/teachers" aria-label="رجوع للمعلمين" title="رجوع">' + I('back') + '</button>' +
      '<button class="btn ghost" data-action="edit-teacher" data-id="' + esc(t.id) + '">' + I('edit') + 'تعديل البيانات</button>' +
      '<button class="btn" data-action="open-eval" data-teacher="' + esc(t.id) + '" data-period="' + esc(S.periodId) + '">' + I('clipboard') + 'تقييم الآن</button>') +
      '<div class="card mb16"><div class="card-body"><div class="profile-head">' +
      '<div class="profile-avatar">' + esc(U.initials(t.full_name)) + '</div>' +
      '<div><div style="font-weight:800;font-size:17px">' + esc(t.full_name) + '</div>' +
      '<div class="row mt8"><span class="badge ' + U.statusClass(t.status) + '">' + esc(U.statusLabel(t.status)) + '</span>' +
      (t.job_title ? '<span class="chip">' + esc(t.job_title) + '</span>' : '') +
      (t.branch ? '<span class="chip">' + esc(t.branch) + '</span>' : '') + '</div></div>' +
      '</div>' + (info ? '<div class="info-grid mt16">' + info + '</div>' : '') +
      (t.notes ? '<div class="alert info mt16" style="margin-bottom:0">' + esc(t.notes) + '</div>' : '') +
      (excluded.length ? '<div class="mt16"><div class="small muted" style="font-weight:700;margin-bottom:6px">بنود موقوفة لهذا المعلم</div>' +
        '<div class="row">' + excluded.map((c) => '<span class="chip">' + esc(c.name) + '</span>').join('') + '</div></div>' : '') +
      '</div></div>' +
      kpis +
      '<div class="card"><div class="card-head"><h3>' + I('calendar') + 'التقييمات حسب الفترة</h3></div>' +
      '<div class="card-body tight">' + rows + '</div></div>' +
      '<div class="card mt16"><div class="card-head"><h3>' + I('trash') + 'حذف المعلم</h3></div><div class="card-body">' +
      '<div class="small muted" style="margin-bottom:10px">حذف المعلم يمسح بياناته وتقييماته من النظام، والخطوة دي مش بترجع.</div>' +
      '<button class="btn danger" data-action="delete-teacher" data-id="' + esc(t.id) + '">' + I('trash') + 'حذف المعلم نهائيًا</button>' +
      '</div></div>' + footerNote();
  }

  /* ---------------- ملف المعلم (لحساب المعلم) ---------------- */
  function myFile(S) {
    const data = S.data;
    const me = (window.Store && Store.me) || {};
    const tid = me.teacher_id || ((data.teachers || [])[0] || {}).id;
    const t = (data.teachers || []).find((x) => x.id === tid);
    if (!t) {
      return head('ملفي', '', '') + '<div class="card">' +
        emptyState('users', 'لا يوجد ملف مرتبط بحسابك',
          'كلّم الإدارة تربط حسابك بملف المعلم بتاعك عشان تشوف تقييماتك.', '') + '</div>';
    }
    const evs = (data.evaluations || []).filter((e) => e.teacher_id === t.id)
      .sort((a, b) => String(b.evaluated_at || '').localeCompare(String(a.evaluated_at || '')));
    const list = evs.map((e) => ({ ev: e, tot: totalsOf(data, e) }));
    const latest = list[0];
    const best = list.slice().sort((a, b) => b.tot.pct - a.tot.pct)[0];

    const kpis = '<div class="kpis">' +
      kpi('gauge', 'آخر نتيجة', latest ? U.num(latest.tot.pct, 1) + ' <small>%</small>' : '—', '') +
      kpi('crown', 'أفضل نتيجة', best ? U.num(best.tot.pct, 1) + ' <small>%</small>' : '—', '', 'navy') +
      kpi('clipboard-check', 'عدد التقييمات', U.int(list.length), '', '') +
      '</div>';

    const rows = list.length ? '<div class="list">' + list.map(({ ev, tot }) => {
      const p = (data.periods || []).find((x) => x.id === ev.period_id) || {};
      return '<div class="list-row" data-action="my-eval" data-id="' + esc(ev.id) + '">' +
        '<div class="list-main"><div class="list-title">' + esc(p.name || 'فترة') + '</div>' +
        '<div class="list-sub">' + esc(ev.evaluated_at ? U.date(ev.evaluated_at) : '') +
        (ev.evaluator_name ? ' · ' + esc(ev.evaluator_name) : '') + '</div></div>' +
        '<div class="list-end"><div class="score-mini"><b>' + U.num(tot.pct, 1) + '%</b>' + U.bar(tot.pct) + '</div>' +
        statusBadge(ev) + '</div></div>';
    }).join('') + '</div>'
      : emptyState('clipboard', 'لا توجد تقييمات لسه', 'لما الإدارة تسجل تقييم، هيظهر هنا.', '');

    return head('ملفي', esc(t.job_title || 'معلم') + (t.branch ? ' · ' + esc(t.branch) : ''), '') +
      '<div class="card mb16"><div class="card-body"><div class="profile-head">' +
      '<div class="profile-avatar">' + esc(U.initials(t.full_name)) + '</div>' +
      '<div><div style="font-weight:700;font-size:17px">' + esc(t.full_name) + '</div>' +
      '<div class="row mt8"><span class="badge ' + U.statusClass(t.status) + '">' + esc(U.statusLabel(t.status)) + '</span>' +
      (t.branch ? '<span class="chip">' + esc(t.branch) + '</span>' : '') + '</div></div>' +
      '</div></div></div>' +
      kpis +
      '<div class="card"><div class="card-head"><h3>' + I('clipboard') + 'تقييماتي</h3></div>' +
      '<div class="card-body tight">' + rows + '</div></div>' + footerNote();
  }

  /* ---------------- شاشة التقييمات ---------------- */
  function evaluations(S) {
    const data = S.data;
    const period = (data.periods || []).find((p) => p.id === S.periodId);
    if (!period) {
      return head('التقييمات', '', '<button class="btn" data-action="add-period">+ فترة تقييم</button>') +
        '<div class="card">' + emptyState('calendar', 'لا توجد فترة تقييم', 'أضف فترة أولًا من قسم الإدارة.', '') + '</div>';
    }
    const crit = activeCriteria(data);
    if (!crit.length) {
      return head('التقييمات', esc(period.name),
        '<select class="select" data-action="pick-period">' + periodOptions(data, S.periodId) + '</select>') +
        '<div class="card">' + emptyState('clipboard', 'لا توجد بنود تقييم مفعّلة', 'بنود التقييم تُدار من قسم الإدارة.',
          '<div class="mt16"><button class="btn" data-action="go" data-href="#/settings">فتح الإعدادات</button></div>') + '</div>';
    }

    const teachers = (data.teachers || []).filter((t) => t.status !== 'inactive')
      .sort((a, b) => a.full_name.localeCompare(b.full_name, 'ar'));
    const done = teachers.filter((t) => findEval(data, t.id, period.id)).length;
    const maxTotal = crit.reduce((a, c) => a + Number(c.max_score || 0), 0);

    const rows = '<div class="list">' + teachers.map((t) => {
      const ev = findEval(data, t.id, period.id);
      const tot = totalsOf(data, ev);
      return '<div class="list-row" data-action="open-eval" data-teacher="' + esc(t.id) + '" data-period="' + esc(period.id) + '">' +
        '<div class="avatar">' + esc(U.initials(t.full_name)) + '</div>' +
        '<div class="list-main"><div class="list-title">' + esc(t.full_name) + '</div>' +
        '<div class="list-sub">' + esc(t.branch || t.job_title || '') + '</div></div>' +
        '<div class="list-end">' +
        (tot.pct === null ? '<span class="small muted">—</span>' :
          '<div class="score-mini"><b>' + U.num(tot.pct, 1) + '%</b>' + U.bar(tot.pct) + '</div>') +
        statusBadge(ev) +
        '<span class="btn sm ' + (ev ? 'ghost' : '') + '">' + (ev ? I('edit') + 'تعديل' : I('plus') + 'تقييم') + '</span>' +
        '</div></div>';
    }).join('') + '</div>';

    return head('التقييمات', esc(period.name) + ' · الدرجة القصوى ' + U.num(maxTotal, 0), '') +
      '<div class="toolbar">' +
      '<div class="period-pick">' + I('calendar') +
      '<select class="select" data-action="pick-period" aria-label="اختيار الفترة">' + periodOptions(data, S.periodId) + '</select></div>' +
      '<span class="spacer"></span>' +
      '<span class="toolbar-note">' + U.int(done) + ' من ' + U.int(teachers.length) + ' تم تقييمهم</span>' +
      '</div>' +
      '<div class="kpis">' +
      kpi('check-circle', 'تم تقييمهم', U.int(done) + ' <small>من ' + U.int(teachers.length) + '</small>', '', '') +
      kpi('alert', 'المتبقي', U.int(teachers.length - done), teachers.length - done ? 'افتح المعلم وسجّل درجاته' : 'اكتمل الجميع', 'warn') +
      kpi('clipboard', 'بنود التقييم', U.int(crit.length), 'مجموع الدرجات ' + U.num(maxTotal, 0), 'navy') +
      kpi('calendar', 'حالة الفترة', esc(U.periodLabel(period.status)), period.end_date ? 'تنتهي ' + U.date(period.end_date) : '', '') +
      '</div>' +
      '<div class="card"><div class="card-head"><h3>' + I('users') + 'قائمة المعلمين</h3></div><div class="card-body tight">' +
      (teachers.length ? rows : emptyState('users', 'لا يوجد معلمون', 'أضف معلمين أولًا.', '')) +
      '</div></div>' + footerNote();
  }

  /* ---------------- نموذج التقييم ---------------- */
  function evaluationForm(S, teacherId, periodId) {
    const data = S.data;
    const t = (data.teachers || []).find((x) => x.id === teacherId);
    const p = (data.periods || []).find((x) => x.id === periodId) || (data.periods || []).find((x) => x.id === S.periodId);
    if (!t || !p) {
      return head('تقييم غير متاح', '', '<button class="btn ghost" data-action="go" data-href="#/evaluations">رجوع</button>') +
        '<div class="card">' + emptyState('alert', 'اختر معلمًا وفترة صحيحة', '', '') + '</div>';
    }
    const ev = findEval(data, t.id, p.id);
    const crit = applicableCriteria(data, t.id);
    const maxTotal = crit.reduce((a, c) => a + Number(c.max_score || 0), 0);
    const scoreMap = {};
    (ev && ev.scores ? ev.scores : []).forEach((s) => { scoreMap[s.criterion_id] = s.score; });

    const rows = crit.map((c) => {
      const v = scoreMap[c.id];
      return '<div class="crit-row"><div class="list-main"><div class="crit-name">' + esc(c.name) + '</div>' +
        (c.description ? '<div class="crit-meta">' + esc(c.description) + '</div>' : '') + '</div>' +
        '<div class="crit-max">من ' + U.num(c.max_score, 0) + '</div>' +
        '<div class="crit-score"><div class="stepper">' +
        '<button type="button" class="step" data-action="step" data-step="-0.5" aria-label="أنقص درجة" tabindex="-1">−</button>' +
        '<input class="input" type="number" inputmode="decimal" step="0.5" min="0" max="' + Number(c.max_score) + '" name="score:' + esc(c.id) + '" data-max="' + Number(c.max_score) + '" ' +
        'value="' + (v === undefined || v === null ? '' : esc(v)) + '" placeholder="—" aria-label="درجة: ' + esc(c.name) + '">' +
        '<button type="button" class="step" data-action="step" data-step="0.5" aria-label="زِد درجة" tabindex="-1">+</button>' +
        '</div></div></div>';
    }).join('');

    return head('تقييم: ' + t.full_name, esc(p.name),
      '<button class="iconbtn" data-action="go" data-href="#/evaluations" aria-label="رجوع للتقييمات" title="رجوع">' + I('back') + '</button>' +
      '<button class="btn ghost" data-action="open-teacher" data-id="' + esc(t.id) + '">' + I('users') + 'ملف المعلم</button>') +
      ((window.Interviews && window.Interviews.teacherCard) ? window.Interviews.teacherCard(S, t) : '') +
      '<form id="eval-form" data-teacher="' + esc(t.id) + '" data-period="' + esc(p.id) + '">' +
      '<div class="card mb16"><div class="card-head"><h3>' + I('clipboard') + 'الدرجات</h3><span class="spacer"></span>' +
      '<span class="small muted">المجموع ' + U.num(maxTotal, 0) + '</span></div>' +
      '<div class="card-body tight">' + (rows || emptyState('clipboard', 'لا توجد بنود مفعّلة', 'أضف بنود التقييم من قسم الإدارة.', '')) +
      '<div class="score-summary" id="eval-summary">' +
      '<span>الإجمالي</span><span class="big" data-total>0</span><span class="muted">من ' + U.num(maxTotal, 0) + '</span>' +
      '<span class="spacer"></span><span>النسبة</span><span class="big" data-pct>0%</span></div></div></div>' +

      '<div class="card mb16"><div class="card-head"><h3>' + I('edit') + 'بيانات التقييم</h3></div><div class="card-body">' +
      '<div class="grid2">' +
      U.field('المُقيِّم', U.input('evaluator_name', ev ? ev.evaluator_name : 'الإدارة')) +
      U.field('تاريخ التقييم', U.input('evaluated_at', ev ? ev.evaluated_at : new Date().toISOString().slice(0, 10), 'type="date"')) +
      '</div>' +
      U.field('حالة التقييم', U.select('status', [
        { value: 'draft', label: 'مسودة (يمكن التعديل)' },
        { value: 'final', label: 'معتمد (نهائي)' }
      ], ev ? ev.status : 'draft')) +
      U.field('ملاحظات', '<textarea class="textarea" name="notes" placeholder="ملاحظات المشرف على أداء المعلم في هذه الفترة">' +
        esc(ev ? ev.notes || '' : '') + '</textarea>') +
      '<div class="form-actions">' +
      '<button class="btn" type="submit" data-save="final">حفظ واعتماد</button>' +
      '<button class="btn ghost" type="submit" data-save="draft">حفظ كمسودة</button>' +
      '</div></div></div></form>' + footerNote();
  }

  /* بطاقة كلمة المرور (تُستخدم داخل الإدارة) */
  function passwordCard() {
    const st = window.Store || {};
    const demo = st.mode === 'demo';
    const me = (st.me && st.me.email) || '';
    const body = demo
      ? '<div class="alert info">' + I('alert') + '<span>تغيير كلمة المرور متاح على النسخة المربوطة بقاعدة البيانات. العرض التجريبي لا يحفظ أي حساب.</span></div>'
      : '<form id="password-form" autocomplete="off">' +
        U.field('كلمة المرور الحالية', '<input class="input" type="password" name="current" autocomplete="current-password" required placeholder="••••••••">') +
        '<div class="grid2">' +
        U.field('كلمة المرور الجديدة', '<input class="input" type="password" name="next" autocomplete="new-password" minlength="8" required placeholder="8 أحرف على الأقل">') +
        U.field('تأكيد كلمة المرور الجديدة', '<input class="input" type="password" name="confirm" autocomplete="new-password" minlength="8" required placeholder="اكتبها مرة تانية">') +
        '</div>' +
        '<div class="small muted" style="margin:-2px 0 12px">8 أحرف على الأقل. بعد التغيير تفضل داخل بنفس الجلسة.</div>' +
        '<div id="password-msg"></div>' +
        '<div class="form-actions"><button class="btn" type="submit">' + I('lock') + 'تغيير كلمة المرور</button></div>' +
        '</form>';
    return '<div class="card mb16"><div class="card-head"><h3>' + I('lock') + 'كلمة المرور</h3>' +
      '<span class="spacer"></span><span class="small muted">' + esc(me) + '</span></div>' +
      '<div class="card-body">' + body + '</div></div>';
  }

  /* ---------------- الإدارة ---------------- */
  function settings(S) {
    const data = S.data;
    const s = data.settings || {};
    const crit = (data.criteria || []).slice().sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
    const periods = (data.periods || []).slice()
      .sort((a, b) => String(b.start_date || '').localeCompare(String(a.start_date || '')));
    const totalMax = crit.filter((c) => c.is_active !== false).reduce((a, c) => a + Number(c.max_score || 0), 0);

    const critRows = crit.map((c) =>
      '<div class="crit-row"><div class="list-main"><div class="crit-name">' + esc(c.name) +
      (c.is_active === false ? ' <span class="badge mut">موقوف</span>' : '') + '</div>' +
      '<div class="crit-meta">' + (c.description ? esc(c.description) + ' · ' : '') +
      'الدرجة القصوى ' + U.num(c.max_score, 0) + ' · الوزن ' +
      (totalMax ? U.num((Number(c.max_score) / totalMax) * 100, 0) : '0') + '%</div></div>' +
      '<div class="crit-actions">' +
      '<button class="iconbtn" data-action="edit-criterion" data-id="' + esc(c.id) + '" aria-label="تعديل البند" title="تعديل">' + I('edit') + '</button>' +
      '<button class="iconbtn danger" data-action="delete-criterion" data-id="' + esc(c.id) + '" aria-label="حذف البند" title="حذف">' + I('trash') + '</button>' +
      '</div></div>').join('');

    const periodRows = periods.map((p) =>
      '<div class="crit-row"><div class="list-main"><div class="crit-name">' + esc(p.name) + '</div>' +
      '<div class="crit-meta">' + (p.start_date ? U.date(p.start_date) + ' — ' + U.date(p.end_date) : 'بدون تواريخ') +
      ' · ' + esc(U.periodLabel(p.status)) + '</div></div>' +
      '<div class="crit-actions">' +
      '<button class="iconbtn" data-action="edit-period" data-id="' + esc(p.id) + '" aria-label="تعديل الفترة" title="تعديل">' + I('edit') + '</button>' +
      '<button class="iconbtn danger" data-action="delete-period" data-id="' + esc(p.id) + '" aria-label="حذف الفترة" title="حذف">' + I('trash') + '</button>' +
      '</div></div>').join('');

    const teachersCard = '<div class="card mb16"><div class="card-head"><h3>' + I('users') + 'المعلمون</h3><span class="spacer"></span>' +
      '<span class="small muted">' + U.int((data.teachers || []).length) + ' معلم مسجل</span></div>' +
      '<div class="card-body">' +
      '<div class="small muted" style="margin-bottom:10px">إضافة معلم جديد، تعديل بياناته أو حذفه، وتحديد بنود التقييم المطبقة عليه من ملفه.</div>' +
      '<div class="row"><button class="btn" data-action="add-teacher">' + I('plus') + 'إضافة معلم</button>' +
      '<button class="btn ghost" data-action="go" data-href="#/teachers">' + I('users') + 'قائمة المعلمين</button></div>' +
      '</div></div>';

    const accounts = (data.accounts || []).slice()
      .sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || '')));
    const accountRows = accounts.map((a) => {
      const roleLabel = a.role === 'admin' ? 'أدمن' : 'معلم';
      return '<div class="crit-row acc-row">' +
        '<div class="avatar">' + esc(U.initials(a.full_name || a.username || '؟')) + '</div>' +
        '<div class="list-main"><div class="crit-name">' + esc(a.full_name || a.username || '') +
        (a.is_active === false ? ' <span class="badge mut">موقوف</span>' : '') + '</div>' +
        '<div class="crit-meta">' + esc(a.username ? '@' + a.username : (a.email || '')) +
        (a.role === 'teacher' && a.teacher_name && a.teacher_name !== a.full_name ? ' · ' + esc(a.teacher_name) : '') + '</div></div>' +
        '<span class="badge ' + (a.role === 'admin' ? 'ok' : 'mut') + '">' + roleLabel + '</span>' +
        '<div class="crit-actions">' +
        '<button class="iconbtn" data-action="set-role" data-id="' + esc(a.id) + '" aria-label="تغيير الصلاحية" title="تغيير الصلاحية">' + I('users') + '</button>' +
        '<button class="iconbtn" data-action="reset-account" data-id="' + esc(a.id) + '" aria-label="كلمة مرور جديدة" title="كلمة مرور جديدة">' + I('lock') + '</button>' +
        '<button class="iconbtn" data-action="toggle-account" data-id="' + esc(a.id) + '" aria-label="تفعيل أو إيقاف" title="' + (a.is_active === false ? 'تفعيل' : 'إيقاف') + '">' + I('alert') + '</button>' +
        '<button class="iconbtn danger" data-action="delete-account" data-id="' + esc(a.id) + '" aria-label="حذف الحساب" title="حذف الحساب">' + I('trash') + '</button>' +
        '</div></div>';
    }).join('');

    const accountsCard = !Store.isAdmin() ? '' :
      '<div class="card mb16"><div class="card-head"><h3>' + I('lock') + 'الحسابات</h3><span class="spacer"></span>' +
      '<span class="small muted">' + U.int(accounts.length) + ' حساب</span>' +
      '<button class="btn sm" data-action="add-account">' + I('plus') + 'حساب جديد</button></div>' +
      '<div class="card-body tight">' +
      '<div class="small muted" style="padding:0 2px 10px">الأدمن بيشوف كل حاجة، المشرف بيعدّل كل البيانات بس مش الحسابات، والمعلم بيدخل على ملفه وتقييماته هو بس.</div>' +
      (accountRows || emptyState('lock', 'لا توجد حسابات بعد', 'أنشئ أول حساب: أدمن أو مشرف أو معلم مربوط بملفه.', '')) +
      '</div></div>';

    const criteriaCard = '<div class="card mb16"><div class="card-head"><h3>' + I('clipboard') + 'بنود التقييم</h3><span class="spacer"></span>' +
      '<span class="small muted">مجموع الدرجات: ' + U.num(totalMax, 0) + '</span>' +
      '<button class="btn sm" data-action="add-criterion">' + I('plus') + 'بند جديد</button></div>' +
      '<div class="card-body tight">' +
      (critRows || emptyState('clipboard', 'لا توجد بنود بعد', 'أضف أول بند تقييم: الاسم + الدرجة القصوى.', '')) +
      '</div></div>';

    const periodsCard = '<div class="card mb16"><div class="card-head"><h3>' + I('calendar') + 'فترات التقييم</h3><span class="spacer"></span>' +
      '<button class="btn sm" data-action="add-period">' + I('plus') + 'فترة جديدة</button></div>' +
      '<div class="card-body tight">' +
      (periodRows || emptyState('calendar', 'لا توجد فترات', 'الفترة هي الإطار الزمني للتقييم.', '')) +
      '</div></div>';

    const evaluationsCard = '<div class="card mb16"><div class="card-head"><h3>' + I('check') + 'التقييمات</h3></div><div class="card-body">' +
      '<div class="small muted" style="margin-bottom:10px">من شاشة التقييمات تفتح أي تقييم محفوظ وتعدّل درجاته أو ملاحظاته أو تعتمده نهائيًا.</div>' +
      '<div class="row"><button class="btn ghost" data-action="go" data-href="#/evaluations">' + I('check') + 'فتح شاشة التقييمات</button></div>' +
      '</div></div>';

    const generalCard = '<div class="card mb16"><div class="card-head"><h3>' + I('settings') + 'الإعدادات العامة</h3></div><div class="card-body">' +
      '<form id="settings-form">' +
      '<div class="grid2">' +
      U.field('اسم الأكاديمية', U.input('academy_name', s.academy_name || '', 'placeholder="اكتب اسم الأكاديمية"')) +
      U.field('درجة النجاح (%)', U.input('passing_score', s.passing_score === undefined ? 70 : s.passing_score, 'type="number" min="0" max="100" step="1"')) +
      '</div>' +
      U.field('طريقة الترتيب', U.select('ranking_method', [
        { value: 'percentage', label: 'بالنسبة المئوية (الأدق عند اختلاف الأوزان)' },
        { value: 'total', label: 'بالدرجة الخام' }
      ], s.ranking_method || 'percentage')) +
      '<div class="form-actions"><button class="btn" type="submit">حفظ الإعدادات</button></div>' +
      '</form></div></div>';

    return head('الإدارة', 'كل حاجة هنا قابلة للتعديل بدون كود: المعلمون، بنود التقييم وأوزانها، الفترات، والإعدادات العامة', '') +
      teachersCard + accountsCard + (window.Interviews ? window.Interviews.settingsCards(S) : '') +
      criteriaCard + periodsCard + evaluationsCard + generalCard + passwordCard() + footerNote();
  }

  window.Views = {
    totalsOf: totalsOf,
    myFile: myFile,
    dashboard: dashboard,
    teachers: teachers,
    teacherProfile: teacherProfile,
    evaluations: evaluations,
    evaluationForm: evaluationForm,
    settings: settings,
    lastTitle: () => LAST_TITLE,
    helpers: { activeCriteria: activeCriteria, applicableCriteria: applicableCriteria, findEval: findEval, totalsOf: totalsOf, ranking: ranking, groupStats: groupStats }
  };
})();
