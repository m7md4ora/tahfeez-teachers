/* ============================================================
   قسم الانترفيو
   ============================================================ */
(function () {
  const U = window.UI;
  const esc = U.esc;
  const I = (n) => U.icon(n);

  const STATUS = {
    pending: { label: 'تحت التقييم', cls: 'warn' },
    accepted: { label: 'مقبول', cls: 'ok' },
    rejected: { label: 'مرفوض', cls: 'danger' }
  };
  const stLabel = (s) => (STATUS[s] || STATUS.pending).label;
  const stCls = (s) => (STATUS[s] || STATUS.pending).cls;

  function head(title, sub, actions) {
    return '<div class="page-head"><div><h1 class="page-title">' + esc(title) + '</h1>' +
      (sub ? '<div class="page-sub">' + sub + '</div>' : '') + '</div>' +
      '<div class="page-actions">' + (actions || '') + '</div></div>';
  }

  function emptyState(icon, title, sub, action) {
    return '<div class="empty"><div class="e-ico">' + I(icon) + '</div>' +
      '<div class="empty-title">' + esc(title) + '</div>' +
      (sub ? '<div class="small muted" style="margin-top:4px">' + esc(sub) + '</div>' : '') +
      (action || '') + '</div>';
  }

  /* تابان: معلمين القرآن ومعلمين المواد — لكل تاب أسئلته ومرشحوه */
  const TRACKS = { quran: 'معلمين القرآن', subjects: 'معلمين المواد' };
  const TRACK_ORDER = ['quran', 'subjects'];
  const trackOf = (row) => (row && row.track) || 'quran';
  const trackLabel = (t) => TRACKS[t] || TRACKS.quran;
  const trackTitle = (t) => (t === 'subjects' ? 'انترفيو معلمين المواد' : 'انترفيو معلمين القرآن');

  const qsOfTrack = (S, track) => (S.data.interviewQuestions || [])
    .filter((q) => trackOf(q) === track)
    .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
  const activeQs = (S, track) => qsOfTrack(S, track).filter((q) => q.is_active !== false);

  /* قايمة المواد اللي سؤال «المادة» بيختار منها */
  const subjectsOf = (S) => (S.data.subjects || [])
    .filter((x) => x.is_active !== false)
    .sort((a, b) => ((Number(a.sort_order) || 0) - (Number(b.sort_order) || 0)) ||
      String(a.name || '').localeCompare(String(b.name || ''), 'ar'));

  /* حقل المادة: اختيار من القايمة، أو كتابة حرة لو القايمة فاضية */
  function subjectField(qid, list, cur, placeholder) {
    const name = 'q:' + qid;
    if (!list.length) {
      return '<input class="input" type="text" name="' + esc(name) + '" value="' + esc(cur || '') + '" placeholder="' + esc(placeholder || 'اكتب المادة') + '">';
    }
    const opts = list.map((sj) => '<option value="' + esc(sj.name) + '"' +
      (String(cur || '') === String(sj.name) ? ' selected' : '') + '>' + esc(sj.name) + '</option>').join('');
    return '<select class="input" name="' + esc(name) + '"><option value="">اختار المادة</option>' + opts + '</select>';
  }

  const answersOf = (S, cid) => (S.data.interviewAnswers || []).filter((a) => a.candidate_id === cid);
  const candidates = (S) => (S.data.interviewCandidates || []).slice()
    .sort((a, b) => String(b.interviewed_at || '').localeCompare(String(a.interviewed_at || '')));

  /* رقم دولي: 01xxxxxxxxx → 201xxxxxxxxx */
  function intlPhone(p) {
    let d = String(p || '').replace(/[^\d]/g, '');
    if (!d) return '';
    if (d.indexOf('00') === 0) d = d.slice(2);
    if (d.charAt(0) === '0') d = '20' + d.slice(1);
    return d;
  }

  function formUrl(token) {
    return location.origin + location.pathname + '#/apply/' + token;
  }

  function welcomeFor(S, token) {
    const txt = ((S.data.settings || {}).interview_welcome || '').trim();
    return (txt || 'أهلاً بيك 🌿\nاملا الفورم ده وبعدها نتواصل معاك.') + '\n' + formUrl(token);
  }

  function waLink(S, c) {
    return 'https://wa.me/' + intlPhone(c.phone) + '?text=' + encodeURIComponent(welcomeFor(S, c.token));
  }

  /* ---------------- قائمة المرشحين ---------------- */
  function list(S, trackParam) {
    const pub = !!S.publicRead;
    const track = trackParam === 'subjects' ? 'subjects' : 'quran';
    const everyone = candidates(S);
    const all = everyone.filter((c) => trackOf(c) === track);
    const tab = S.ivTab || 'all';
    const counts = {
      all: all.length,
      accepted: all.filter((c) => c.status === 'accepted').length,
      rejected: all.filter((c) => c.status === 'rejected').length,
      pending: all.filter((c) => c.status === 'pending').length
    };
    const rows = (tab === 'all' ? all : all.filter((c) => c.status === tab));
    const totalQs = activeQs(S, track).length;

    const tabs = [
      ['all', 'الكل'], ['accepted', 'مقبول'], ['rejected', 'مرفوض'], ['pending', 'تحت التقييم']
    ].map(([k, label]) =>
      '<button class="iv-tab' + (tab === k ? ' active' : '') + '" data-action="iv-tab" data-tab="' + k + '">' +
      esc(label) + '<span class="iv-count">' + U.int(counts[k]) + '</span></button>').join('');

    const head_ = '<div class="iv-thead">' +
      '<span>الاسم</span><span>التليفون</span><span>النتيجة</span>' +
      '<span>تاريخ الانترفيو</span><span>الفورم</span><span>إجابات</span><span></span></div>';

    const body = rows.length ? '<div class="iv-table">' + head_ + rows.map((c) => {
      const ans = answersOf(S, c.id);
      const done = c.applied_at ? 'أرسل الفورم' : 'لسه مأرسلش';
      const answered = ans.filter((a) => a.value_bool === true || a.value_bool === false ||
        (a.value_text || '').trim() !== '').length;
      const rowTone = { accepted: 'ok', rejected: 'no', pending: 'wait' }[c.status] || 'wait';
      return '<div class="iv-trow ' + rowTone + '">' +
        '<div class="c-name"><button type="button" class="lnk-name" data-action="iv-open" data-id="' + esc(c.id) + '">' + esc(c.full_name) + '</button></div>' +
        '<div class="c-phone">' + esc(c.phone || '—') + '</div>' +
        '<div class="c-status"><span class="badge ' + stCls(c.status) + '">' + stLabel(c.status) + '</span></div>' +
        '<div class="c-meta">' +
        '<span class="c-date">' + (c.interviewed_at ? U.date(c.interviewed_at) : '—') + '</span>' +
        '<span class="c-form">' + done + '</span>' +
        '<span class="c-ans">' + (totalQs ? U.int(answered) + '/' + U.int(totalQs) : '—') + '</span>' +
        '</div>' +
        '<div class="c-act">' +
        '<a class="btn wa' + (c.status === 'accepted' ? '' : ' soft') + '" href="' + waLink(S, c) + '" target="_blank" rel="noopener" aria-label="فتح واتساب" title="فتح واتساب">' +
        I('whatsapp') + '<span>واتساب</span></a>' +
        '<button class="iconbtn" data-action="iv-open" data-id="' + esc(c.id) + '" aria-label="تعديل" title="تعديل">' + I('edit') + '</button>' +
        (pub ? '' : '<button class="iconbtn danger" data-action="iv-del" data-id="' + esc(c.id) + '" aria-label="حذف" title="حذف">' + I('trash') + '</button>') +
        '</div></div>';
    }).join('') + '</div>'
      : emptyState('users', tab === 'all' ? 'مفيش مرشحين لسه' : 'مفيش حد في الحالة دي',
        'ابدأ بإضافة أول مرشح من الزر فوق.', '');

    const canSettings = !pub && (function () {
      const r = (window.Store && Store.role) ? Store.role() : 'admin';
      return r === 'admin' || r === 'supervisor';
    })();

    return head(trackTitle(track), U.int(all.length) + ' مرشح · ' + U.int(counts.accepted) + ' مقبول',
      (canSettings ? '<button class="btn ghost" data-action="iv-q-settings" data-track="' + track + '">' + I('settings') + 'إعدادات الأسئلة</button>' : '') +
      '<button class="btn ghost" data-action="iv-export">' + I('save') + 'تصدير Excel</button>' +
      '<button class="btn" data-action="iv-add" data-track="' + track + '">' + I('plus') + 'مرشح جديد</button>') +
      '<div class="iv-tabs">' + tabs + '</div>' + body +
      '<div class="footer-note">نظام متابعة جودة المعلمين — نسخة الأساس 0.1</div>';
  }

  /* ---------------- فورم الانترفيو ---------------- */
  function form(S, id, trackParam) {
    const c = id ? (S.data.interviewCandidates || []).find((x) => x.id === id) : null;
    if (id && !c) {
      return head('مرشح غير موجود', '', '<button class="btn ghost" data-action="go" data-href="#/interviews/' + (trackParam || 'quran') + '">رجوع</button>') +
        '<div class="card">' + emptyState('alert', 'المرشح مش موجود', '', '') + '</div>';
    }
    const track = c ? trackOf(c) : (trackParam === 'subjects' || trackParam === 'quran' ? trackParam : (S.ivNewTrack || 'quran'));
    const qsList = activeQs(S, track);
    const ans = c ? answersOf(S, c.id) : [];
    const valOf = (qid) => {
      const a = ans.find((x) => x.question_id === qid);
      return a || {};
    };

    const qs = qsList.map((q) => {
      const a = valOf(q.id);
      if (q.kind === 'subject') {
        return '<div class="iv-q"><div class="iv-q-text">' + esc(q.text) + '</div>' +
          subjectField(q.id, subjectsOf(S), a.value_text || '', 'اكتب المادة (لسه مفيش قايمة مواد)') + '</div>';
      }
      if (q.kind === 'text') {
        return '<div class="iv-q"><div class="iv-q-text">' + esc(q.text) + '</div>' +
          '<input class="input" type="text" name="q:' + esc(q.id) + '" value="' + esc(a.value_text || '') + '"></div>';
      }
      const v = (a.value_bool === true) ? 'yes' : (a.value_bool === false ? 'no' : '');
      return '<div class="iv-q"><div class="iv-q-text">' + esc(q.text) + '</div>' +
        '<div class="iv-seg" data-qid="' + esc(q.id) + '">' +
        '<button type="button" class="iv-seg-btn' + (v === 'yes' ? ' on' : '') + '" data-action="iv-yn" data-v="yes">' + I('check') + '<span>نعم</span></button>' +
        '<button type="button" class="iv-seg-btn' + (v === 'no' ? ' on' : '') + '" data-action="iv-yn" data-v="no">' + I('x') + '<span>لا</span></button>' +
        '</div><input type="hidden" name="q:' + esc(q.id) + '" value="' + v + '"></div>';
    }).join('');

    const status = (c && c.status) || 'pending';
    const statusSeg = ['pending', 'accepted', 'rejected'].map((k) =>
      '<button type="button" class="iv-seg-btn' + (status === k ? ' on' : '') + '" data-action="iv-status" data-v="' + k + '">' +
      stLabel(k) + '</button>').join('');

    const linkBox = c
      ? '<div class="card mt16"><div class="card-head"><h3>' + I('mail') + 'فورم التقديم</h3></div><div class="card-body">' +
        '<div class="small muted" style="margin-bottom:8px">ده اللينك اللي بيتبعت للمرشح في رسالة الواتساب. أي حد معاه اللينك يقدر يملا الفورم من غير تسجيل دخول.</div>' +
        '<div class="iv-link">' + esc(formUrl(c.token)) + '</div>' +
        '<div class="row mt8"><a class="btn sm ghost" href="' + formUrl(c.token) + '" target="_blank" rel="noopener">' + I('list') + 'فتح الفورم</a>' +
        (c.applied_at ? '<span class="badge ok">وصلت إجاباته ' + U.date(c.applied_at) + '</span>' : '<span class="badge warn">لسه مأرسلش</span>') +
        '</div></div></div>'
      : '';

    return head(c ? 'تعديل مرشح' : 'مرشح جديد',
      c ? esc(c.full_name) : 'سجّل البيانات وأجب على أسئلة ' + esc(trackLabel(track)),
      '<button class="btn ghost" data-action="go" data-href="#/interviews/' + track + '">' + I('back') + 'رجوع</button>') +
      '<form id="iv-form" data-id="' + esc(c ? c.id : '') + '" autocomplete="off">' +
      '<input type="hidden" name="track" value="' + esc(track) + '">' +
      '<div class="card mb16"><div class="card-body">' +
      '<div class="grid3">' +
      '<div class="field"><label>الاسم *</label><input class="input" name="full_name" required value="' + esc(c ? c.full_name : '') + '" placeholder="اسم المرشح"></div>' +
      '<div class="field"><label>التليفون *</label><input class="input" name="phone" required inputmode="tel" value="' + esc(c ? c.phone : '') + '" placeholder="01xxxxxxxxx"></div>' +
      '<div class="field"><label>تاريخ الانترفيو</label><input class="input" type="date" name="interviewed_at" value="' + esc(c ? (c.interviewed_at || '') : new Date().toISOString().slice(0, 10)) + '"></div>' +
      '</div></div></div>' +
      '<div class="card mb16"><div class="card-head"><h3>' + I('clipboard') + 'أسئلة الانترفيو</h3><span class="spacer"></span>' +
      '<span class="badge mut">' + esc(trackLabel(track)) + '</span>' +
      '<span class="small muted">' + U.int(qsList.length) + ' سؤال</span></div>' +
      '<div class="card-body tight">' + (qs || emptyState('list', 'مفيش أسئلة', 'ضيف الأسئلة من الإدارة.', '')) + '</div></div>' +
      '<div class="card mb16"><div class="card-body"><div class="field"><label>ملاحظات</label>' +
      '<textarea class="input" name="notes" rows="3" placeholder="أي حاجة عايز تفتكرها عن المرشح">' + esc(c && c.notes ? c.notes : '') + '</textarea></div></div></div>' +
      '<div class="card mb16 iv-result"><div class="card-body"><div class="field"><label>النتيجة</label>' +
      '<div class="iv-seg" data-status>' + statusSeg + '</div>' +
      '<input type="hidden" name="status" value="' + status + '">' +
      '<div class="small muted" style="margin-top:8px">اختار النتيجة بعد ما تخلص الأسئلة والملاحظات.</div>' +
      '</div></div></div>' +
      '<div class="row"><button class="btn" type="submit">' + I('save') + 'حفظ</button>' +
      '<button class="btn ghost" type="button" data-action="go" data-href="#/interviews/' + track + '">إلغاء</button></div>' +
      '</form>' + linkBox +
      '<div class="footer-note">نظام متابعة جودة المعلمين — نسخة الأساس 0.1</div>';
  }

  /* ---------------- الفورم العام (بدون تسجيل دخول) ---------------- */
  function publicShell(inner) {
    return '<div class="apply-wrap"><div class="apply-card">' +
      '<div class="apply-brand"><div class="brand-mark">HR</div><div>' +
      '<div class="brand-name">أكاديمية تحفيظ القرآن</div>' +
      '<div class="brand-sub">استمارة التقديم</div></div></div>' + inner + '</div></div>';
  }

  function publicLoading() {
    return publicShell('<div class="small muted">جارٍ التحميل…</div>');
  }

  function publicError(msg) {
    return publicShell('<div class="alert danger">' + I('alert') + '<span>' + esc(msg) + '</span></div>');
  }

  function publicForm(data) {
    if (!data) return publicError('اللينك مش صحيح أو انتهى.');
    const qs = (data.questions || []).map((q) => {
      if (q.kind === 'subject') {
        const list = (data.subjects || []).filter((x) => x.is_active !== false)
          .sort((a, b) => ((Number(a.sort_order) || 0) - (Number(b.sort_order) || 0)));
        return '<div class="iv-q"><div class="iv-q-text">' + esc(q.text) + '</div>' +
          subjectField(q.id, list, '', 'اكتب المادة') + '</div>';
      }
      if (q.kind === 'text') {
        return '<div class="iv-q"><div class="iv-q-text">' + esc(q.text) + '</div>' +
          '<input class="input" type="text" name="q:' + esc(q.id) + '"></div>';
      }
      return '<div class="iv-q"><div class="iv-q-text">' + esc(q.text) + '</div>' +
        '<div class="iv-seg" data-qid="' + esc(q.id) + '">' +
        '<button type="button" class="iv-seg-btn" data-action="iv-yn" data-v="yes">' + I('check') + '<span>نعم</span></button>' +
        '<button type="button" class="iv-seg-btn" data-action="iv-yn" data-v="no">' + I('x') + '<span>لا</span></button>' +
        '</div><input type="hidden" name="q:' + esc(q.id) + '" value=""></div>';
    }).join('');
    return publicShell(
      '<div class="apply-h">أهلاً ' + esc(data.full_name || '') + ' 👋</div>' +
      '<div class="small muted" style="margin-bottom:14px">املا البيانات دي قبل الانترفيو، هتاخد دقيقتين.</div>' +
      '<form id="apply-form" data-token="' + esc(data.token || '') + '" autocomplete="off">' +
      qs +
      '<button class="btn block mt16" type="submit">' + I('check') + 'إرسال</button>' +
      '</form>');
  }

  function publicDone(name) {
    return publicShell('<div class="apply-done">' + I('check') + '</div>' +
      '<div class="apply-h">وصلتنا إجاباتك' + (name ? '، شكراً ' + esc(name) : '') + '</div>' +
      '<div class="small muted">هنتواصل معاك في أقرب وقت. تقدر تقفل الصفحة.</div>');
  }

  /* إجابات الانترفيو داخل شاشة المعلم/التقييم (مطابقة بالتليفون ثم بالاسم) */
  const tail10 = (p) => String(p || '').replace(/[^\d]/g, '').slice(-10);
  function teacherCard(S, t) {
    if (!t) return '';
    const cs = S.data.interviewCandidates || [];
    const tp = tail10(t.phone);
    const nm = String(t.full_name || '').trim();
    const c = cs.find((x) => tp.length >= 9 && tail10(x.phone) === tp) ||
      cs.find((x) => nm && String(x.full_name || '').trim() === nm);
    if (!c) return '';
    const ans = answersOf(S, c.id);
    const rows = (S.data.interviewQuestions || []).slice()
      .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
      .map((q) => {
        const a = ans.find((x) => x.question_id === q.id);
        if (!a) return '';
        const v = (q.kind === 'text' || q.kind === 'subject') ? (a.value_text || '')
          : (a.value_bool === true ? 'نعم' : a.value_bool === false ? 'لا' : '');
        if (!v) return '';
        return '<div class="iv-ans"><span class="iv-ans-q">' + esc(q.text) + '</span><span class="iv-ans-v">' + esc(v) + '</span></div>';
      }).join('');
    return '<div class="card mb16"><div class="card-head"><h3>' + I('clipboard') + 'إجابات الانترفيو</h3><span class="spacer"></span>' +
      '<span class="badge ' + stCls(c.status) + '">' + stLabel(c.status) + '</span></div><div class="card-body">' +
      (c.interviewed_at ? '<div class="small muted" style="margin-bottom:8px">تاريخ الانترفيو: ' + U.date(c.interviewed_at) + '</div>' : '') +
      (rows || '<div class="small muted">لا توجد إجابات مسجلة.</div>') +
      (c.notes ? '<div class="small" style="margin-top:10px"><b>ملاحظات:</b> ' + esc(c.notes) + '</div>' : '') +
      '<div class="row mt8"><button class="btn sm ghost" data-action="iv-open" data-id="' + esc(c.id) + '">فتح سجل الانترفيو</button></div>' +
      '</div></div>';
  }

  /* ---------------- تصدير Excel ---------------- */
  function exportXlsx(S) {
    const all = candidates(S);
    if (!all.length) { U.toast('مفيش مرشحين للتصدير', 'err'); return; }
    const wb = XLSX.utils.book_new();
    let sheets = 0;
    TRACK_ORDER.forEach((track) => {
      const qs = activeQs(S, track);
      const rows = all.filter((c) => trackOf(c) === track);
      if (!rows.length) return;
      const header = ['الاسم', 'التليفون', 'تاريخ الانترفيو', 'النتيجة', 'أرسل الفورم', 'ملاحظات']
        .concat(qs.map((q) => q.text))
        .concat(['واتساب']);
      const aoa = [header];
      rows.forEach((c) => {
        const ans = answersOf(S, c.id);
        const line = [c.full_name, c.phone || '', c.interviewed_at || '', stLabel(c.status),
          c.applied_at ? 'نعم' : 'لا', c.notes || ''];
        qs.forEach((q) => {
          const a = ans.find((x) => x.question_id === q.id) || {};
          line.push((q.kind === 'text' || q.kind === 'subject') ? (a.value_text || '')
            : (a.value_bool === true ? 'نعم' : a.value_bool === false ? 'لا' : ''));
        });
        line.push('');
        aoa.push(line);
      });
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      const waCol = header.length - 1;
      rows.forEach((c, i) => {
        const addr = XLSX.utils.encode_cell({ r: i + 1, c: waCol });
        ws[addr] = { t: 's', v: 'فتح واتساب', l: { Target: waLink(S, c), Tooltip: 'افتح محادثة واتساب' } };
      });
      ws['!cols'] = header.map((h, i) => ({ wch: i === 0 ? 22 : (i === 1 ? 15 : (i === 5 ? 26 : (i === waCol ? 15 : (i < 6 ? 13 : 16)))) }));
      if (!ws['!views']) ws['!views'] = [{ RTL: true }];
      XLSX.utils.book_append_sheet(wb, ws, trackLabel(track).slice(0, 31));
      sheets++;
    });
    if (!sheets) { U.toast('مفيش مرشحين للتصدير', 'err'); return; }
    XLSX.writeFile(wb, 'الانترفيو-' + new Date().toISOString().slice(0, 10) + '.xlsx');
  }

  /* ---------------- الإعدادات ---------------- */
  function settingsCards(S) {
    const track = S.ivQTrack || 'quran';
    const qs = qsOfTrack(S, track);
    const rows = qs.map((q, i) =>
      '<div class="crit-row"><div class="list-main"><div class="crit-name">' + esc(q.text) +
      (q.is_active === false ? ' <span class="badge mut">موقوف</span>' : '') + '</div>' +
      '<div class="crit-meta">' + (q.kind === 'text' ? 'إجابة مكتوبة' : (q.kind === 'subject' ? 'اختيار من قايمة المواد' : 'نعم / لا')) +
      ' · الترتيب ' + U.num(q.sort_order, 0) + '</div></div>' +
      '<div class="crit-actions">' +
      '<button class="iconbtn" data-action="iv-q-up" data-id="' + esc(q.id) + '"' + (i === 0 ? ' disabled' : '') + ' aria-label="تحريك لأعلى" title="تحريك لأعلى">' + I('up') + '</button>' +
      '<button class="iconbtn" data-action="iv-q-down" data-id="' + esc(q.id) + '"' + (i === qs.length - 1 ? ' disabled' : '') + ' aria-label="تحريك لأسفل" title="تحريك لأسفل">' + I('down') + '</button>' +
      '<button class="iconbtn" data-action="iv-q-edit" data-id="' + esc(q.id) + '" aria-label="تعديل" title="تعديل">' + I('edit') + '</button>' +
      '<button class="iconbtn danger" data-action="iv-q-del" data-id="' + esc(q.id) + '" aria-label="حذف" title="حذف">' + I('trash') + '</button>' +
      '</div></div>').join('');

    const qTabs = TRACK_ORDER.map((k) =>
      '<button class="iv-tab' + (track === k ? ' active' : '') + '" data-action="iv-q-track" data-track="' + k + '">' +
      esc(trackLabel(k)) + '<span class="iv-count">' + U.int(qsOfTrack(S, k).length) + '</span></button>').join('');

    const subj = subjectsOf(S);
    const subjRows = subj.map((sj, i) =>
      '<div class="crit-row"><div class="list-main"><div class="crit-name">' + esc(sj.name) + '</div>' +
      '<div class="crit-meta">الترتيب ' + U.num(sj.sort_order, 0) + '</div></div>' +
      '<div class="crit-actions">' +
      '<button class="iconbtn" data-action="subj-up" data-id="' + esc(sj.id) + '"' + (i === 0 ? ' disabled' : '') + ' aria-label="تحريك لأعلى" title="تحريك لأعلى">' + I('up') + '</button>' +
      '<button class="iconbtn" data-action="subj-down" data-id="' + esc(sj.id) + '"' + (i === subj.length - 1 ? ' disabled' : '') + ' aria-label="تحريك لأسفل" title="تحريك لأسفل">' + I('down') + '</button>' +
      '<button class="iconbtn" data-action="subj-edit" data-id="' + esc(sj.id) + '" aria-label="تعديل" title="تعديل">' + I('edit') + '</button>' +
      '<button class="iconbtn danger" data-action="subj-del" data-id="' + esc(sj.id) + '" aria-label="حذف" title="حذف">' + I('trash') + '</button>' +
      '</div></div>').join('');

    const subjectsCard = '<div class="card mb16"><div class="card-head"><h3>' + I('book') + 'قايمة المواد</h3><span class="spacer"></span>' +
      '<span class="small muted">' + U.int(subj.length) + ' مادة</span></div>' +
      '<div class="card-body tight">' + (subjRows || emptyState('list', 'مفيش مواد لسه', 'ضيف أول مادة، وسؤال «المادة» هيبقى اختيار منها.', '')) + '</div>' +
      '<div class="card-body" style="border-top:1px solid #E6ECF3"><div class="row">' +
      '<button class="btn sm" data-action="subj-add">' + I('plus') + 'مادة جديدة</button>' +
      '<span class="small muted">سؤال «المادة» في تاب المواد بيختار من القايمة دي، ولو فاضية بيبقى كتابة حرة.</span></div></div></div>';

    return '<div class="card mb16"><div class="card-head"><h3>' + I('clipboard') + 'أسئلة الانترفيو</h3><span class="spacer"></span>' +
      '<span class="small muted">' + U.int(qs.length) + ' سؤال</span></div>' +
      '<div class="card-body" style="padding-bottom:0"><div class="iv-tabs">' + qTabs + '</div></div>' +
      '<div class="card-body tight">' + (rows || emptyState('list', 'مفيش أسئلة في التاب دي', 'ضيف أول سؤال.', '')) + '</div>' +
      '<div class="card-body" style="border-top:1px solid #E6ECF3"><div class="row">' +
      '<button class="btn sm" data-action="iv-q-add">' + I('plus') + 'سؤال جديد في ' + esc(trackLabel(track)) + '</button>' +
      '<span class="small muted">الترتيب بيتحفظ لوحده مع كل تحريك.</span></div></div></div>' +
      subjectsCard +

      '<div class="card mb16"><div class="card-head"><h3>' + I('mail') + 'رسالة الواتساب</h3></div><div class="card-body">' +
      '<div class="small muted" style="margin-bottom:8px">النص اللي بيتبعت للمرشح المقبول، ولينك الفورم بيتضاف تلقائيًا في آخر الرسالة.</div>' +
      '<form id="iv-welcome-form"><textarea class="input" name="interview_welcome" rows="4">' +
      esc((S.data.settings || {}).interview_welcome || '') + '</textarea>' +
      '<div class="row mt8"><button class="btn sm" type="submit">' + I('save') + 'حفظ الرسالة</button></div></form>' +
      '</div></div>';
  }

  /* ---------------- أحداث ---------------- */
  function onClick(a, el, S) {
    if (a === 'iv-tab') { S.ivTab = el.dataset.tab; window.App.render(); return true; }
    if (a === 'iv-q-track') { S.ivQTrack = el.dataset.track; window.App.render(); return true; }
    if (a === 'iv-add') {
      const tr = el.dataset.track === 'subjects' ? 'subjects' : 'quran';
      S.ivNewTrack = tr;
      S.ivTab = 'all';
      location.hash = '#/interview/new/' + tr;
      return true;
    }
    if (a === 'iv-q-up' || a === 'iv-q-down') {
      const track = S.ivQTrack || 'quran';
      const arr = qsOfTrack(S, track).slice();
      const i = arr.findIndex((q) => q.id === el.dataset.id);
      const j = a === 'iv-q-up' ? i - 1 : i + 1;
      if (i < 0 || j < 0 || j >= arr.length) return true;
      arr.splice(j, 0, arr.splice(i, 1)[0]);
      (async () => {
        try {
          for (let k = 0; k < arr.length; k++) {
            const q = arr[k];
            const order = (k + 1) * 10;
            if (Number(q.sort_order || 0) === order) continue;
            await Store.saveInterviewQuestion({
              id: q.id, text: q.text, kind: q.kind, sort_order: order,
              is_active: q.is_active !== false, track: trackOf(q)
            });
          }
          await window.App.refresh();
          U.toast('تم حفظ الترتيب', 'ok');
        } catch (e) { U.toast(e.message || 'تعذّر حفظ الترتيب', 'err'); }
      })();
      return true;
    }
    if (a === 'iv-open') { location.hash = '#/interview/' + el.dataset.id; return true; }
    if (a === 'iv-export') { exportXlsx(S); return true; }
    if (a === 'iv-yn') {
      const seg = el.closest('.iv-seg');
      const hidden = seg.parentElement.querySelector('input[type="hidden"]');
      const on = el.classList.contains('on');
      seg.querySelectorAll('.iv-seg-btn').forEach((b) => b.classList.remove('on'));
      if (!on) el.classList.add('on');
      if (hidden) hidden.value = on ? '' : el.dataset.v;
      return true;
    }
    if (a === 'iv-status') {
      const seg = el.closest('.iv-seg');
      const hidden = seg.parentElement.querySelector('input[type="hidden"]');
      seg.querySelectorAll('.iv-seg-btn').forEach((b) => b.classList.remove('on'));
      el.classList.add('on');
      if (hidden) hidden.value = el.dataset.v;
      return true;
    }
    if (a === 'iv-del') {
      (async () => {
        const ok = await U.confirm('حذف المرشح وإجاباته؟', { yes: 'حذف' });
        if (!ok) return;
        try { await Store.deleteCandidate(el.dataset.id); U.toast('تم الحذف', 'ok'); await window.App.refresh(); }
        catch (e) { U.toast(e.message || 'تعذّر الحذف', 'err'); }
      })();
      return true;
    }
    if (a === 'iv-q-settings') {
      S.ivQTrack = el.dataset.track === 'subjects' ? 'subjects' : 'quran';
      S.focusQuestions = true;
      location.hash = '#/settings';
      return true;
    }
    if (a === 'subj-up' || a === 'subj-down') {
      const arr = subjectsOf(S).slice();
      const i = arr.findIndex((x) => x.id === el.dataset.id);
      const j = a === 'subj-up' ? i - 1 : i + 1;
      if (i < 0 || j < 0 || j >= arr.length) return true;
      arr.splice(j, 0, arr.splice(i, 1)[0]);
      (async () => {
        try {
          for (let k = 0; k < arr.length; k++) {
            const sj = arr[k];
            const order = (k + 1) * 10;
            if (Number(sj.sort_order || 0) === order) continue;
            await Store.saveSubject({ id: sj.id, name: sj.name, sort_order: order, is_active: sj.is_active !== false });
          }
          await window.App.refresh();
          U.toast('تم حفظ الترتيب', 'ok');
        } catch (e) { U.toast(e.message || 'تعذّر حفظ الترتيب', 'err'); }
      })();
      return true;
    }
    if (a === 'subj-add' || a === 'subj-edit') {
      const sj = a === 'subj-edit' ? subjectsOf(S).find((x) => x.id === el.dataset.id) : null;
      U.modal({
        title: sj ? 'تعديل المادة' : 'مادة جديدة',
        body: '<form id="subj-form" data-id="' + esc(sj ? sj.id : '') + '">' +
          U.field('اسم المادة *', U.input('name', sj ? sj.name : '', 'required placeholder="مثال: رياضيات"')) +
          U.field('الترتيب', U.input('sort_order', sj ? sj.sort_order : (subjectsOf(S).length + 1) * 10, 'type="number" min="0" step="10"')) +
          '<div class="field"><label style="display:flex;gap:8px;align-items:center;font-weight:600">' +
          '<input type="checkbox" name="is_active" ' + (!sj || sj.is_active !== false ? 'checked' : '') + '> المادة مفعّلة</label></div>' +
          '</form>',
        footer: '<button class="btn" type="button" data-submit="subj">حفظ</button>' +
          '<button class="btn ghost" type="button" data-modal-close>إلغاء</button>'
      });
      const back = document.querySelector('.modal-back');
      back.querySelector('[data-submit="subj"]').addEventListener('click', async () => {
        const f = document.getElementById('subj-form');
        const fd = new FormData(f);
        const payload = {
          name: String(fd.get('name') || '').trim(),
          sort_order: Number(fd.get('sort_order') || 0),
          is_active: fd.get('is_active') === 'on',
          id: f.dataset.id || undefined
        };
        if (!payload.name) { U.toast('اكتب اسم المادة', 'err'); return; }
        try { await Store.saveSubject(payload); U.closeModal(); U.toast('تم الحفظ', 'ok'); await window.App.refresh(); }
        catch (e) { U.toast(e.message || 'تعذّر الحفظ', 'err'); }
      });
      return true;
    }
    if (a === 'subj-del') {
      (async () => {
        const ok = await U.confirm('حذف المادة من القايمة؟ الإجابات القديمة مش هتتأثر.', { yes: 'حذف' });
        if (!ok) return;
        try { await Store.deleteSubject(el.dataset.id); U.toast('تم الحذف', 'ok'); await window.App.refresh(); }
        catch (e) { U.toast(e.message || 'تعذّر الحذف', 'err'); }
      })();
      return true;
    }
    if (a === 'iv-q-add' || a === 'iv-q-edit') {
      const q = a === 'iv-q-edit' ? (S.data.interviewQuestions || []).find((x) => x.id === el.dataset.id) : null;
      const qTrack = q ? trackOf(q) : (S.ivQTrack || 'quran');
      U.modal({
        title: q ? 'تعديل السؤال' : 'سؤال جديد — ' + trackLabel(qTrack),
        body: '<form id="iv-q-form" data-id="' + esc(q ? q.id : '') + '">' +
          U.field('نص السؤال *', U.input('text', q ? q.text : '', 'required placeholder="مثال: سكنك قريب من مقر الحلقة؟"')) +
          '<div class="grid2">' +
          U.field('التاب', U.select('track', [
            { value: 'quran', label: 'معلمين القرآن' },
            { value: 'subjects', label: 'معلمين المواد' }
          ], qTrack)) +
          U.field('نوع الإجابة', U.select('kind', [
            { value: 'yes_no', label: 'نعم / لا' },
            { value: 'text', label: 'إجابة مكتوبة' },
            { value: 'subject', label: 'اختيار من قايمة المواد' }
          ], q ? q.kind : 'yes_no')) +
          '</div>' +
          U.field('الترتيب', U.input('sort_order', q ? q.sort_order : (qsOfTrack(S, qTrack).length + 1) * 10, 'type="number" min="0" step="10"')) +
          '<div class="field"><label style="display:flex;gap:8px;align-items:center;font-weight:600">' +
          '<input type="checkbox" name="is_active" ' + (!q || q.is_active !== false ? 'checked' : '') + '> السؤال مفعّل</label></div>' +
          '</form>',
        footer: '<button class="btn" type="button" data-submit="iv-q">حفظ</button>' +
          '<button class="btn ghost" type="button" data-modal-close>إلغاء</button>'
      });
      const back = document.querySelector('.modal-back');
      back.querySelector('[data-submit="iv-q"]').addEventListener('click', async () => {
        const f = document.getElementById('iv-q-form');
        const fd = new FormData(f);
        const payload = {
          text: String(fd.get('text') || '').trim(),
          kind: fd.get('kind'), sort_order: Number(fd.get('sort_order') || 0),
          is_active: fd.get('is_active') === 'on', id: f.dataset.id || undefined,
          track: fd.get('track') || 'quran'
        };
        if (!payload.text) { U.toast('اكتب نص السؤال', 'err'); return; }
        try { await Store.saveInterviewQuestion(payload); U.closeModal(); U.toast('تم الحفظ', 'ok'); await window.App.refresh(); }
        catch (e) { U.toast(e.message || 'تعذّر الحفظ', 'err'); }
      });
      return true;
    }
    if (a === 'iv-q-del') {
      (async () => {
        const ok = await U.confirm('حذف السؤال؟ الإجابات المرتبطة بيه هتتشال.', { yes: 'حذف' });
        if (!ok) return;
        try { await Store.deleteInterviewQuestion(el.dataset.id); U.toast('تم الحذف', 'ok'); await window.App.refresh(); }
        catch (e) { U.toast(e.message || 'تعذّر الحذف', 'err'); }
      })();
      return true;
    }
    return false;
  }

  function onSubmit(form, e) {
    if (form.id === 'iv-form') {
      e.preventDefault();
      const fd = new FormData(form);
      const answers = [];
      fd.forEach((v, k) => {
        if (k.indexOf('q:') !== 0) return;
        const qid = k.slice(2);
        const q = (window.App.state().data.interviewQuestions || []).find((x) => x.id === qid);
        if (!q) return;
        if (q.kind === 'text' || q.kind === 'subject') answers.push({ question_id: qid, value_text: String(v || '') });
        else if (v === 'yes' || v === 'no') answers.push({ question_id: qid, value_bool: v === 'yes' });
      });
      const payload = {
        id: form.dataset.id || undefined,
        full_name: String(fd.get('full_name') || '').trim(),
        phone: String(fd.get('phone') || '').trim(),
        interviewed_at: fd.get('interviewed_at') || null,
        status: fd.get('status') || 'pending',
        track: String(fd.get('track') || 'quran'),
        notes: String(fd.get('notes') || '').trim() || null,
        answers: answers
      };
      if (!payload.full_name) { U.toast('اكتب اسم المرشح', 'err'); return true; }
      if (!payload.phone) { U.toast('اكتب رقم التليفون', 'err'); return true; }
      const submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn && submitBtn.disabled) return true;
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'جارٍ الحفظ…'; }
      (async () => {
        try {
          const id = await Store.saveCandidate(payload);
          U.toast('تم الحفظ', 'ok');
          await window.App.refresh();
          location.hash = payload.id ? ('#/interviews/' + (payload.track || 'quran')) : ('#/interview/' + id);
          if (!payload.id) window.App.render();
        } catch (err) {
          U.toast(err.message || 'تعذّر الحفظ', 'err');
        } finally {
          if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'حفظ'; }
        }
      })();
      return true;
    }

    if (form.id === 'apply-form') {
      e.preventDefault();
      const fd = new FormData(form);
      const answers = [];
      fd.forEach((v, k) => {
        if (k.indexOf('q:') !== 0) return;
        const qid = k.slice(2);
        if (v === 'yes' || v === 'no') answers.push({ question_id: qid, value_bool: v === 'yes' });
        else if (String(v || '').trim()) answers.push({ question_id: qid, value_text: String(v).trim() });
      });
      const btn = form.querySelector('button[type="submit"]');
      if (btn) { btn.disabled = true; btn.textContent = 'جارٍ الإرسال…'; }
      (async () => {
        try {
          await Store.publicInterviewSubmit(form.dataset.token, answers);
          const el = document.getElementById('app');
          const name = (window.App.publicName() || '');
          el.innerHTML = publicDone(name);
        } catch (err) {
          U.toast(err.message || 'تعذّر الإرسال', 'err');
          if (btn) { btn.disabled = false; btn.textContent = 'إرسال'; }
        }
      })();
      return true;
    }

    if (form.id === 'iv-welcome-form') {
      e.preventDefault();
      const val = String((new FormData(form)).get('interview_welcome') || '');
      (async () => {
        try { await Store.saveSettings({ interview_welcome: val }); U.toast('تم حفظ الرسالة', 'ok'); await window.App.refresh(); }
        catch (err) { U.toast(err.message || 'تعذّر الحفظ', 'err'); }
      })();
      return true;
    }
    return false;
  }

  window.Interviews = {
    list: list, form: form, settingsCards: settingsCards,
    publicLoading: publicLoading, publicError: publicError, publicForm: publicForm, publicDone: publicDone,
    teacherCard: teacherCard, onClick: onClick, onSubmit: onSubmit, exportXlsx: exportXlsx,
    stLabel: stLabel, stCls: stCls
  };
})();
