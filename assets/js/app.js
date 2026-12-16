/* ============================================================
   التطبيق: التوجيه، الهيكل، الأحداث
   ============================================================ */
(function () {
  const U = window.UI;
  const V = window.Views;
  const Store = window.Store;
  const esc = U.esc;

  const S = {
    data: null,
    periodId: null,
    route: { name: 'dashboard', params: {} },
    recovery: false,
    search: '',
    statusFilter: 'all',
    publicRead: false,
    focusSearch: false,
    booting: true
  };

  const NAV = [
    { key: 'dashboard', label: 'لوحة النتائج', icon: 'chart', href: '#/dashboard', group: 'التقييم' },
    { key: 'teachers', label: 'المعلمون', icon: 'users', href: '#/teachers' },
    { key: 'evaluations', label: 'التقييمات', icon: 'clipboard-check', href: '#/evaluations' },
    { key: 'iv-quran', label: 'انترفيو معلمين القرآن', short: 'انترفيو القرآن', icon: 'book', href: '#/interviews/quran', group: 'الانترفيو' },
    { key: 'iv-subjects', label: 'انترفيو معلمين المواد', short: 'انترفيو المواد', icon: 'clipboard', href: '#/interviews/subjects' },
    { key: 'settings', label: 'الإدارة', icon: 'settings', href: '#/settings', group: 'الإدارة', roles: ['admin', 'supervisor'] }
  ];

  const MY_NAV = [
    { key: 'me', label: 'ملفي', icon: 'users', href: '#/me' }
  ];

  function isTeacher() {
    return Store.mode !== 'demo' && !!(Store.me && Store.me.role === 'teacher');
  }

  function navList() {
    if (S.publicRead) return NAV;
    if (isTeacher()) return MY_NAV;
    const r = (Store.role ? Store.role() : 'admin');
    return NAV.filter((n) => (n.roles || ['admin', 'supervisor', 'viewer']).indexOf(r) >= 0);
  }

  /* ---------------- العرض العام (بدون تسجيل دخول) ---------------- */
  const WRITE_ACTIONS = [
    'add-period', 'edit-period', 'delete-period',
    'add-teacher', 'edit-teacher', 'delete-teacher',
    'add-criterion', 'edit-criterion', 'delete-criterion',
    'add-account', 'delete-account', 'toggle-account', 'reset-account',
    'iv-del', 'iv-q-add', 'iv-q-edit', 'iv-q-del', 'iv-q-up', 'iv-q-down',
    'subj-add', 'subj-edit', 'subj-del', 'subj-up', 'subj-down',
    'logout'
  ];
  const READONLY_MSG = 'العرض العام للقراءة فقط — سجّل الدخول عشان تعدّل.';

  /* يشيل من الصفحة أي زر بيكتب أو بيعدّل، ويسيب القراءة والتنقل */
  function stripWrites(html) {
    try {
      const doc = new DOMParser().parseFromString('<div id="pr-root">' + html + '</div>', 'text/html');
      const root = doc.getElementById('pr-root');
      root.querySelectorAll('[data-action]').forEach((el) => {
        if (WRITE_ACTIONS.indexOf(el.dataset.action) >= 0) el.remove();
      });
      root.querySelectorAll('button[type="submit"]').forEach((el) => {
        const f = el.closest('form');
        if (f && f.id === 'iv-form') return;
        el.remove();
      });
      return root.innerHTML;
    } catch (e) { return html; }
  }

  /* قفل الكتابة في طبقة البيانات كمان (حماية إضافية) */
  function lockWrites() {
    [
      'changePassword', 'updatePassword', 'resetPassword', 'signOut',
      'createAccount', 'setAccountPassword', 'setAccountActive', 'deleteAccount',
      'saveSettings', 'saveTeacher', 'deleteTeacher', 'saveTeacherCriteria',
      'saveCriterion', 'deleteCriterion', 'savePeriod', 'deletePeriod',
      'saveEvaluation', 'saveInterviewQuestion', 'deleteInterviewQuestion',
      'saveSubject', 'deleteSubject',
      'deleteCandidate'
    ].forEach((k) => {
      if (typeof Store[k] === 'function') {
        Store[k] = async function () {
          const e = new Error(READONLY_MSG);
          e.friendly = true;
          throw e;
        };
      }
    });
  }

  /* ---------------- التوجيه ---------------- */
  function parseHash() {
    const raw = (location.hash || '').replace(/^#\/?/, '');
    const p = raw.split('/').filter(Boolean);
    if (!p.length) return { name: 'dashboard', params: {} };
    if (p[0] === 'teachers') return { name: 'teachers', params: {} };
    if (p[0] === 'teacher') return { name: 'teacher', params: { id: p[1] } };
    if (p[0] === 'evaluations') return { name: 'evaluations', params: {} };
    if (p[0] === 'evaluation') return { name: 'evaluation', params: { teacherId: p[1], periodId: p[2] } };
    if (p[0] === 'settings') return { name: 'settings', params: {} };
    if (p[0] === 'interviews') return { name: 'interviews', params: { track: p[1] === 'subjects' ? 'subjects' : 'quran' } };
    if (p[0] === 'interview') return {
      name: 'interview',
      params: {
        id: (p[1] && p[1] !== 'new') ? p[1] : null,
        track: p[2] === 'subjects' ? 'subjects' : (p[2] === 'quran' ? 'quran' : null)
      }
    };
    if (p[0] === 'apply') return { name: 'apply', params: { token: p[1] || '' } };
    if (p[0] === 'me') return { name: 'me', params: {} };
    return { name: 'dashboard', params: {} };
  }

  function activeKey() {
    const n = S.route.name;
    if (n === 'teacher') return 'teachers';
    if (n === 'evaluation') return 'evaluations';
    if (n === 'interviews') return S.route.params.track === 'subjects' ? 'iv-subjects' : 'iv-quran';
    if (n === 'interview') {
      let t = S.route.params.track;
      if (!t && S.data && S.route.params.id) {
        const c = (S.data.interviewCandidates || []).find((x) => x.id === S.route.params.id);
        t = c && c.track;
      }
      return t === 'subjects' ? 'iv-subjects' : 'iv-quran';
    }
    return n;
  }

  function go(href) {
    if (location.hash === href) { render(); return; }
    location.hash = href;
  }

  /* ---------------- البيانات ---------------- */
  async function loadData() {
    S.data = await Store.load();
    const periods = S.data.periods || [];
    const stillThere = periods.some((p) => p.id === S.periodId);
    if (!stillThere) {
      const open = periods.filter((p) => p.status === 'open')
        .sort((a, b) => String(b.start_date || '').localeCompare(String(a.start_date || '')));
      const sorted = periods.slice().sort((a, b) => String(b.start_date || '').localeCompare(String(a.start_date || '')));
      S.periodId = (open[0] || sorted[0] || {}).id || null;
    }
  }

  async function refresh() {
    try {
      await loadData();
      render();
    } catch (e) {
      U.toast(e.friendly ? e.message : 'تعذّر تحديث البيانات', 'err');
    }
  }

  /* ---------------- الهيكل ---------------- */
  function navItems(cls) {
    let lastGroup = '';
    return navList().map((n) => {
      let pre = '';
      if (cls === 'nav-item' && n.group && n.group !== lastGroup) {
        pre = '<div class="nav-section">' + n.group + '</div>';
        lastGroup = n.group;
      }
      return pre + '<button class="' + cls + (activeKey() === n.key ? ' active' : '') + '" data-action="go" data-href="' + n.href + '">' +
        '<span class="ico">' + U.icon(n.icon) + '</span><span>' + (cls === 'bn' && n.short ? n.short : n.label) + '</span></button>';
    }).join('');
  }

  function shell(content) {
    const academy = (S.data && S.data.settings && S.data.settings.academy_name) || 'أكاديمية تحفيظ القرآن';
    const demo = Store.mode === 'demo';
    const pub = S.publicRead;
    const me = (Store.me && Store.me.email) || '';
    const current = navList().find((n) => n.key === activeKey()) || navList()[0];
    const pageTitle = (window.Views && Views.lastTitle && Views.lastTitle()) || current.label;

    return (demo ? '<div class="demo-strip">وضع العرض التجريبي — البيانات المعروضة تجريبية ولا تُحفظ ولا تُرسل لقاعدة البيانات</div>' : '') +
      (pub ? '<div class="demo-strip">عرض عام — كل الصفحات للقراءة فقط، وتسجيل الانترفيو مفتوح لأي حد بدون تسجيل دخول</div>' : '') +
      '<div class="shell">' +
      '<aside class="sidebar">' +
      '<div class="brand"><div class="brand-mark">HR</div><div><div class="brand-name">متابعة جودة المعلمين</div>' +
      '<div class="brand-sub">' + esc(academy) + '</div></div></div>' +
      '<div class="nav-label">القائمة</div>' +
      navItems('nav-item') +
      '<div class="sidebar-foot">' +
      '<div class="sidebar-user"><b>' + esc(demo ? 'عرض تجريبي' : (pub ? 'عرض عام' : me)) + '</b></div>' +
      (pub ? '' : '<button class="nav-item" data-action="logout"><span class="ico">' + U.icon('logout') + '</span><span>' + (demo ? 'خروج من العرض' : 'تسجيل الخروج') + '</span></button>') +
      '<div class="mt8">نسخة الأساس 0.1</div>' +
      '</div></aside>' +
      '<div class="main">' +
      '<div class="topbar"><div><div class="topbar-title">' + esc(pageTitle) + '</div>' +
      '<div class="topbar-sub">' + esc(academy) + '</div></div>' +
      (pub ? '' : '<button class="iconbtn tall" data-action="logout" aria-label="تسجيل الخروج" title="تسجيل الخروج">' + U.icon('logout') + '<span>خروج</span></button>') + '</div>' +
      '<div class="content" id="content">' + content + '</div>' +
      '</div></div>' +
      '<nav class="bottomnav">' + navItems('bn') + '</nav>';
  }

  /* ---------------- شاشة الدخول ---------------- */
  function renderAuth(message) {
    const configured = Store.isConfigured();
    document.getElementById('app').className = '';
    document.getElementById('app').innerHTML =
      '<div class="auth">' +
      '<div class="auth-side">' +
      '<div class="auth-brand"><div class="brand-mark">HR</div><div><div class="brand-name" style="color:#fff">متابعة جودة المعلمين</div>' +
      '<div class="brand-sub">أكاديمية تحفيظ القرآن</div></div></div>' +
      '<div><div class="auth-h">قيّم أداء معلميك بميزان واضح</div>' +
      '<div class="auth-p">بنود التقييم وأوزانها تُدار من قسم الإدارة، والنتائج والترتيب يتحدثان تلقائيًا لكل فترة.</div>' +
      '<div class="auth-points">' +
      '<div class="auth-point">' + U.icon('users', 's16') + '<span>ملف كامل لكل معلم وبياناته</span></div>' +
      '<div class="auth-point">' + U.icon('clipboard', 's16') + '<span>بنود وأوزان قابلة للتعديل بدون كود</span></div>' +
      '<div class="auth-point">' + U.icon('trophy', 's16') + '<span>داشبورد بالنتيجة الكلية وترتيب المعلمين</span></div>' +
      '</div></div>' +
      '<div class="small" style="color:#7E97AF">نسخة الأساس 0.1</div>' +
      '</div>' +
      '<div class="auth-form"><div class="auth-card">' +
      '<h2>تسجيل الدخول</h2><div class="sub">للمشرفين فقط</div>' +
      (message ? '<div class="alert danger">' + esc(message) + '</div>' : '') +
      (!configured ? '<div class="alert warn"><b>قاعدة البيانات غير مربوطة بعد.</b><br>أضف رابط المشروع والمفتاح العام في <code>assets/js/config.js</code>، أو استخدم العرض التجريبي بالأسفل.</div>' : '') +
      '<form id="login-form">' +
      '<div class="field"><label>اسم المستخدم أو الإيميل</label><input class="input" name="email" type="text" autocomplete="username" placeholder="ahmed أو name@example.com" required></div>' +
      '<div class="field"><label>كلمة المرور</label><input class="input" name="password" type="password" autocomplete="current-password" placeholder="••••••••" required></div>' +
      '<div class="row" style="justify-content:flex-end;margin:-2px 0 12px">' +
      '<button class="linkbtn" type="button" data-action="forgot">نسيت كلمة المرور؟</button></div>' +
      '<button class="btn block" type="submit">' + U.icon('lock') + 'دخول</button>' +
      '</form>' +
      '<div class="auth-sep">أو</div>' +
      '<button class="btn ghost block" data-action="demo">' + U.icon('chart') + 'عرض تجريبي ببيانات وهمية</button>' +
      '<div class="small muted mt16">العرض التجريبي يعمل بدون قاعدة بيانات، ولا يُحفظ فيه أي شيء.</div>' +
      '</div></div></div>';
  }

  function renderRecovery(message) {
    document.getElementById('app').className = '';
    document.getElementById('app').innerHTML =
      '<div class="auth">' +
      '<div class="auth-side">' +
      '<div class="auth-brand"><div class="brand-mark">HR</div><div><div class="brand-name" style="color:#fff">متابعة جودة المعلمين</div>' +
      '<div class="brand-sub">أكاديمية تحفيظ القرآن</div></div></div>' +
      '<div><div class="auth-h">اختار كلمة مرور جديدة</div>' +
      '<div class="auth-p">اكتب كلمة المرور الجديدة مرتين، وهتدخل على حسابك على طول.</div></div>' +
      '<div class="small" style="color:#7E97AF">نسخة الأساس 0.1</div>' +
      '</div>' +
      '<div class="auth-form"><div class="auth-card">' +
      '<h2>كلمة مرور جديدة</h2><div class="sub">لينك الاستعادة صالح لمرة واحدة</div>' +
      (message ? '<div class="alert danger">' + esc(message) + '</div>' : '') +
      '<form id="recovery-form" autocomplete="off">' +
      '<div class="field"><label>كلمة المرور الجديدة</label><input class="input" name="next" type="password" autocomplete="new-password" minlength="8" required placeholder="8 أحرف على الأقل"></div>' +
      '<div class="field"><label>تأكيد كلمة المرور</label><input class="input" name="confirm" type="password" autocomplete="new-password" minlength="8" required placeholder="اكتبها مرة تانية"></div>' +
      '<div id="recovery-msg"></div>' +
      '<button class="btn block" type="submit">' + U.icon('check') + 'تعيين كلمة المرور</button>' +
      '</form>' +
      '</div></div></div>';
  }

  function renderFatal(msg) {
    document.getElementById('app').className = '';
    document.getElementById('app').innerHTML =
      '<div class="boot-wrap"><div class="boot" style="max-width:420px">' +
      '<div class="boot-logo" style="background:#FDECEC;color:#D64545">!</div>' +
      '<div style="font-weight:800;margin-bottom:6px">تعذّر تحميل النظام</div>' +
      '<div class="small muted">' + esc(msg) + '</div>' +
      '<button class="btn ghost mt16" data-action="reload">إعادة المحاولة</button>' +
      '</div></div>';
  }

  /* ---------------- العرض ---------------- */
  function contentFor() {
    const r = S.route;
    if (r.name === 'teachers') return V.teachers(S);
    if (r.name === 'teacher') return V.teacherProfile(S, r.params.id);
    if (r.name === 'evaluations') return V.evaluations(S);
    if (r.name === 'evaluation') return V.evaluationForm(S, r.params.teacherId, r.params.periodId || S.periodId);
    if (r.name === 'interviews') return window.Interviews.list(S, r.params.track);
    if (r.name === 'interview') return window.Interviews.form(S, r.params.id, r.params.track);
    if (r.name === 'settings') return V.settings(S);
    if (r.name === 'me') return V.myFile(S);
    return V.dashboard(S);
  }

  function render() {
    if (S.booting) return;
    if (S.recovery) { renderRecovery(); return; }
    if (!S.data) { renderAuth(); return; }
    S.route = parseHash();
    if (S.route.name === 'apply') { renderPublic(S.route.params.token); return; }
    if (isTeacher() && S.route.name !== 'me') S.route = { name: 'me', params: {} };
    if (!isTeacher() && S.route.name === 'me' && Store.mode !== 'demo') S.route = { name: 'dashboard', params: {} };
    document.getElementById('app').className = '';
    document.getElementById('app').innerHTML = shell(S.publicRead ? stripWrites(contentFor()) : contentFor());
    if (S.focusSearch) {
      const el = document.querySelector('[data-action="search"]');
      if (el) { el.focus(); el.selectionStart = el.selectionEnd = el.value.length; }
      S.focusSearch = false;
    }
    if (S.focusQuestions) {
      const q = document.querySelector('[data-action="iv-q-add"]');
      if (q && q.closest('.card')) {
        const card = q.closest('.card');
        card.style.scrollMarginTop = '88px';
        card.scrollIntoView({ block: 'start' });
      }
      S.focusQuestions = false;
    }
    if (S.route.name === 'evaluation') updateEvalSummary();
  }

  function updateEvalSummary() {
    const form = document.getElementById('eval-form');
    if (!form) return;
    let total = 0, max = 0;
    form.querySelectorAll('input[data-max]').forEach((inp) => {
      const m = Number(inp.dataset.max) || 0;
      max += m;
      let v = Number(inp.value);
      if (!isFinite(v) || v < 0) v = 0;
      if (v > m) v = m;
      total += v;
    });
    const pct = max > 0 ? (total / max) * 100 : 0;
    const tEl = form.querySelector('[data-total]');
    const pEl = form.querySelector('[data-pct]');
    if (tEl) tEl.textContent = U.num(total, 1);
    if (pEl) pEl.textContent = U.num(pct, 1) + '%';
  }

  /* ---------------- النوافذ ---------------- */

  function accountModal() {
    const teachers = (S.data.teachers || []).slice()
      .sort((a, b) => a.full_name.localeCompare(b.full_name, 'ar'));
    U.modal({
      title: 'حساب جديد',
      body: '<form id="account-form" autocomplete="off">' +
        U.field('الاسم الكامل *', U.input('full_name', '', 'required placeholder="مثال: أحمد سيد حسن"')) +
        '<div class="grid2">' +
        U.field('اسم المستخدم *', U.input('username', '', 'required placeholder="ahmed" autocomplete="off"'),
          'حروف إنجليزية صغيرة وأرقام و . _ - (3 على الأقل)') +
        U.field('كلمة المرور *', '<input class="input" type="password" name="password" minlength="8" required autocomplete="new-password" placeholder="8 أحرف على الأقل">') +
        '</div>' +
        U.field('الصلاحية', U.select('role', [
          { value: 'teacher', label: 'معلم — يشوف ملفه وتقييماته بس' },
          { value: 'supervisor', label: 'مشرف — يعدّل كل البيانات ما عدا الحسابات' },
          { value: 'admin', label: 'أدمن — صلاحية كاملة' }
        ], 'teacher')) +
        (teachers.length
          ? U.field('ملف المعلم المرتبط', U.select('teacher_id',
              [{ value: '', label: '— اختر المعلم —' }].concat(teachers.map((t) => ({
                value: t.id, label: t.full_name + (t.branch ? ' · ' + t.branch : '')
              }))), ''), 'المعلم هيتفتح على ملفه وتقييماته هو بس')
          : '<div class="alert info">' + U.icon('info') + '<span>مفيش معلمين مسجلين لسه. ضيف المعلم الأول من كارت المعلمين، وبعدين اربطه بالحساب.</span></div>') +
        '</form>',
      footer: '<button class="btn" type="button" data-submit="account">إنشاء الحساب</button>' +
        '<button class="btn ghost" type="button" data-modal-close>إلغاء</button>'
    });
    const back = document.querySelector('.modal-back');
    const roleSel = back.querySelector('[name="role"]');
    const teacherSel = back.querySelector('[name="teacher_id"]');
    if (roleSel && teacherSel) {
      roleSel.addEventListener('change', () => {
        const f = teacherSel.closest('.field');
        if (f) f.style.display = roleSel.value === 'teacher' ? '' : 'none';
      });
    }
    back.querySelector('[data-submit="account"]').addEventListener('click', async () => {
      const form = document.getElementById('account-form');
      const p = Object.fromEntries(new FormData(form).entries());
      const btn = back.querySelector('[data-submit="account"]');
      btn.disabled = true;
      try {
        await Store.createAccount({
          full_name: String(p.full_name || '').trim(),
          username: String(p.username || '').trim().toLowerCase(),
          password: String(p.password || ''),
          role: p.role,
          teacher_id: p.role === 'teacher' ? (p.teacher_id || null) : null
        });
        U.closeModal();
        U.toast('تم إنشاء الحساب', 'ok');
        await refresh();
      } catch (err) {
        U.toast(err.message || 'تعذّر إنشاء الحساب', 'err');
        btn.disabled = false;
      }
    });
  }

  function accountPasswordModal(acc) {
    U.modal({
      title: 'كلمة مرور جديدة — ' + acc.full_name,
      body: '<form id="account-pw-form" autocomplete="off">' +
        U.field('كلمة المرور الجديدة', '<input class="input" type="password" name="password" minlength="8" required autocomplete="new-password" placeholder="8 أحرف على الأقل">') +
        '<div class="small muted">الحساب هيفضل زي ما هو، كلمة المرور بس اللي هتتغير.</div></form>',
      footer: '<button class="btn" type="button" data-submit="account-pw">حفظ</button>' +
        '<button class="btn ghost" type="button" data-modal-close>إلغاء</button>'
    });
    const back = document.querySelector('.modal-back');
    back.querySelector('[data-submit="account-pw"]').addEventListener('click', async () => {
      const val = String((document.querySelector('#account-pw-form [name="password"]') || {}).value || '');
      const btn = back.querySelector('[data-submit="account-pw"]');
      btn.disabled = true;
      try {
        await Store.setAccountPassword(acc.id, val);
        U.closeModal();
        U.toast('تم تغيير كلمة المرور', 'ok');
      } catch (err) {
        U.toast(err.message || 'تعذّر التغيير', 'err');
        btn.disabled = false;
      }
    });
  }

  function accountRoleModal(acc) {
    const teachers = (S.data.teachers || []).slice()
      .sort((a, b) => a.full_name.localeCompare(b.full_name, 'ar'));
    const isAdminRole = acc.role === 'admin';
    U.modal({
      title: 'صلاحية الحساب — ' + (acc.full_name || acc.username || ''),
      body: '<form id="account-role-form" autocomplete="off">' +
        U.field('الصلاحية', U.select('role', [
          { value: 'teacher', label: 'معلم — يشوف ملفه وتقييماته بس' },
          { value: 'supervisor', label: 'مشرف — يعدّل كل البيانات ما عدا الحسابات' },
          { value: 'admin', label: 'أدمن — صلاحية كاملة' }
        ], isAdminRole ? 'admin' : (acc.role === 'supervisor' ? 'supervisor' : 'teacher'))) +
        (teachers.length
          ? U.field('ملف المعلم المرتبط', U.select('teacher_id',
              [{ value: '', label: '— اختر المعلم —' }].concat(teachers.map((t) => ({
                value: t.id, label: t.full_name + (t.branch ? ' · ' + t.branch : '')
              }))), acc.teacher_id || ''), 'المعلم هيتفتح على ملفه وتقييماته هو بس')
          : '<div class="alert info">' + U.icon('info') + '<span>مفيش معلمين مسجلين لسه، فمش ممكن تختار صلاحية معلم.</span></div>') +
        '<div class="small muted">التغيير بيسري على طول، والحساب بيشوفه من أول تحديث للصفحة عنده.</div></form>',
      footer: '<button class="btn" type="button" data-submit="account-role">حفظ</button>' +
        '<button class="btn ghost" type="button" data-modal-close>إلغاء</button>'
    });
    const back = document.querySelector('.modal-back');
    const roleSel = back.querySelector('[name="role"]');
    const teacherSel = back.querySelector('[name="teacher_id"]');
    if (roleSel && teacherSel) {
      const sync = () => {
        const f = teacherSel.closest('.field');
        if (f) f.style.display = roleSel.value === 'teacher' ? '' : 'none';
      };
      sync();
      roleSel.addEventListener('change', sync);
    }
    back.querySelector('[data-submit="account-role"]').addEventListener('click', async () => {
      const p = Object.fromEntries(new FormData(document.getElementById('account-role-form')).entries());
      const btn = back.querySelector('[data-submit="account-role"]');
      btn.disabled = true;
      try {
        await Store.setAccountRole(acc.id, p.role, p.role === 'teacher' ? (p.teacher_id || null) : null);
        U.closeModal();
        U.toast('تم تغيير الصلاحية', 'ok');
        await refresh();
      } catch (err) {
        U.toast(err.message || 'تعذّر التغيير', 'err');
        btn.disabled = false;
      }
    });
  }

  function myEvalModal(evId) {
    const data = S.data;
    const ev = (data.evaluations || []).find((x) => x.id === evId);
    if (!ev) return;
    const p = (data.periods || []).find((x) => x.id === ev.period_id) || {};
    const crit = (data.criteria || []).slice().sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
    const byId = {};
    (ev.scores || []).forEach((s) => { byId[s.criterion_id] = Number(s.score); });
    const tot = (window.Views && Views.totalsOf) ? Views.totalsOf(data, ev) : { total: 0, max: 0, pct: 0 };
    const rows = crit.filter((c) => byId[c.id] !== undefined).map((c) =>
      '<div class="crit-row"><div class="list-main"><div class="crit-name">' + esc(c.name) + '</div></div>' +
      '<div class="crit-score"><b>' + U.num(byId[c.id], 1) + '</b> <span class="muted">من ' + U.num(c.max_score, 0) + '</span></div></div>'
    ).join('');
    U.modal({
      title: p.name || 'تقييم',
      body: '<div class="score-summary" style="margin:0 0 10px"><span>الإجمالي</span>' +
        '<span class="big">' + U.num(tot.total, 1) + '</span><span class="muted">من ' + U.num(tot.max, 0) + '</span>' +
        '<span class="spacer"></span><span>النسبة</span><span class="big">' + U.num(tot.pct, 1) + '%</span></div>' +
        (rows || '<div class="small muted">لا توجد درجات مسجلة.</div>') +
        (ev.notes ? '<div class="alert info" style="margin-top:10px">' + esc(ev.notes) + '</div>' : '') +
        '<div class="small muted" style="margin-top:8px">' +
        (ev.evaluated_at ? 'تاريخ التقييم: ' + U.date(ev.evaluated_at) : '') +
        (ev.evaluator_name ? ' · المُقيِّم: ' + esc(ev.evaluator_name) : '') + '</div>',
      footer: '<button class="btn ghost" type="button" data-modal-close>إغلاق</button>'
    });
  }
  function teacherModal(t) {
    const isEdit = !!(t && t.id);
    const d = t || { status: 'active' };
    U.modal({
      title: isEdit ? 'تعديل بيانات المعلم' : 'إضافة معلم جديد',
      body:
        '<form id="teacher-form">' +
        U.field('الاسم الكامل *', U.input('full_name', d.full_name, 'required placeholder="مثال: عبد الرحمن محمد"')) +
        '<div class="grid2">' +
        U.field('الهاتف', U.input('phone', d.phone, 'inputmode="tel" placeholder="01xxxxxxxxx"')) +
        U.field('البريد الإلكتروني', U.input('email', d.email, 'type="email" placeholder="name@example.com"')) +
        '</div>' +
        '<div class="grid2">' +
        U.field('المسمى الوظيفي', U.input('job_title', d.job_title || 'معلم حلقة')) +
        U.field('الفرع', U.input('branch', d.branch)) +
        '</div>' +
        '<div class="grid2">' +
        U.field('المؤهل', U.input('qualification', d.qualification)) +
        U.field('تاريخ التعيين', U.input('hire_date', d.hire_date, 'type="date"')) +
        '</div>' +
        '<div class="grid2">' +
        U.field('الحالة', U.select('status', [
          { value: 'active', label: 'على رأس العمل' },
          { value: 'on_leave', label: 'إجازة' },
          { value: 'inactive', label: 'متوقف' }
        ], d.status)) +
        U.field('الرقم القومي (اختياري)', U.input('national_id', d.national_id)) +
        '</div>' +
        U.field('ملاحظات', '<textarea class="textarea" name="notes">' + esc(d.notes || '') + '</textarea>') +
        (isEdit ? criteriaPicker(d.id) : '') +
        '</form>',
      footer: '<button class="btn" type="button" data-submit="teacher">' + (isEdit ? 'حفظ التعديلات' : 'إضافة') + '</button>' +
        '<button class="btn ghost" type="button" data-modal-close>إلغاء</button>'
    });
    const back = document.querySelector('.modal-back');
    const saveBtn = back.querySelector('[data-submit="teacher"]');
    saveBtn.addEventListener('click', async () => {
      if (saveBtn.disabled) return;
      const form = document.getElementById('teacher-form');
      const payload = Object.fromEntries(new FormData(form).entries());
      if (!String(payload.full_name || '').trim()) { U.toast('الاسم مطلوب', 'err'); return; }
      payload.id = isEdit ? t.id : undefined;
      const picks = [...form.querySelectorAll('input[name^="crit:"]')]
        .map((i) => ({ criterion_id: i.name.slice(5), is_enabled: i.checked }));
      const label = saveBtn.textContent;
      saveBtn.disabled = true;
      saveBtn.textContent = 'جارٍ الحفظ…';
      try {
        await Store.saveTeacher(payload);
        if (isEdit && picks.length) await Store.saveTeacherCriteria(t.id, picks);
        U.closeModal();
        U.toast(isEdit ? 'تم حفظ التعديلات' : 'تمت إضافة المعلم', 'ok');
        await refresh();
      } catch (e) {
        U.toast(e.message || 'تعذّر الحفظ', 'err');
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = label;
      }
    });
  }

  function criteriaPicker(teacherId) {
    const crit = (S.data.criteria || []).slice().sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
    if (!crit.length) return '';
    const rows = crit.map((c) => {
      const ov = (S.data.teacherCriteria || []).find((x) => x.teacher_id === teacherId && x.criterion_id === c.id);
      const checked = !(ov && ov.is_enabled === false);
      return '<label class="pick"><input type="checkbox" name="crit:' + esc(c.id) + '"' + (checked ? ' checked' : '') + '>' +
        '<span>' + esc(c.name) + '</span></label>';
    }).join('');
    return '<div class="field"><label>بنود التقييم المطبقة على المعلم</label>' +
      '<div class="crit-picks">' + rows + '</div>' +
      '<span class="hint">أي بند غير مُعلَّم لن يظهر في تقييم هذا المعلم ولن يُحسب في نتيجته.</span></div>';
  }

  function criterionModal(c) {
    const isEdit = !!(c && c.id);
    const d = c || { max_score: 10, is_active: true };
    const nextOrder = ((S.data.criteria || []).reduce((a, x) => Math.max(a, Number(x.sort_order) || 0), 0) + 1);
    U.modal({
      title: isEdit ? 'تعديل بند التقييم' : 'بند تقييم جديد',
      body:
        '<form id="criterion-form">' +
        U.field('اسم البند *', U.input('name', d.name, 'required placeholder="مثال: الحفظ والتجويد"')) +
        U.field('وصف مختصر', U.input('description', d.description, 'placeholder="اختياري"')) +
        '<div class="grid2">' +
        U.field('الدرجة القصوى *', U.input('max_score', d.max_score, 'type="number" min="1" step="1" required'),
          'الوزن النسبي يُحسب تلقائيًا من مجموع درجات البنود') +
        U.field('الترتيب', U.input('sort_order', d.sort_order || nextOrder, 'type="number" min="0" step="1"')) +
        '</div>' +
        '<div class="field"><label style="display:flex;gap:8px;align-items:center;font-weight:600">' +
        '<input type="checkbox" name="is_active" ' + (d.is_active === false ? '' : 'checked') + '> البند مفعّل في التقييمات الجديدة</label></div>' +
        '</form>',
      footer: '<button class="btn" type="button" data-submit="criterion">' + (isEdit ? 'حفظ' : 'إضافة') + '</button>' +
        '<button class="btn ghost" type="button" data-modal-close>إلغاء</button>'
    });
    document.querySelector('[data-submit="criterion"]').addEventListener('click', async () => {
      const form = document.getElementById('criterion-form');
      const fd = new FormData(form);
      const payload = {
        name: fd.get('name'), description: fd.get('description'),
        max_score: fd.get('max_score'), sort_order: fd.get('sort_order'),
        is_active: fd.get('is_active') === 'on', id: isEdit ? c.id : undefined
      };
      if (!String(payload.name || '').trim()) { U.toast('اسم البند مطلوب', 'err'); return; }
      if (!(Number(payload.max_score) > 0)) { U.toast('الدرجة القصوى يجب أن تكون أكبر من صفر', 'err'); return; }
      try {
        await Store.saveCriterion(payload);
        U.closeModal(); U.toast('تم الحفظ', 'ok'); await refresh();
      } catch (e) { U.toast(e.message || 'تعذّر الحفظ', 'err'); }
    });
  }

  function periodModal(p) {
    const isEdit = !!(p && p.id);
    const d = p || { status: 'open' };
    U.modal({
      title: isEdit ? 'تعديل الفترة' : 'فترة تقييم جديدة',
      body:
        '<form id="period-form">' +
        U.field('اسم الفترة *', U.input('name', d.name, 'required placeholder="مثال: الفترة الأولى — سبتمبر 2026"')) +
        '<div class="grid2">' +
        U.field('من تاريخ', U.input('start_date', d.start_date, 'type="date"')) +
        U.field('إلى تاريخ', U.input('end_date', d.end_date, 'type="date"')) +
        '</div>' +
        U.field('حالة الفترة', U.select('status', [
          { value: 'open', label: 'مفتوحة (التقييم جارٍ)' },
          { value: 'closed', label: 'مغلقة' },
          { value: 'planned', label: 'قادمة' }
        ], d.status)) +
        '</form>',
      footer: '<button class="btn" type="button" data-submit="period">' + (isEdit ? 'حفظ' : 'إضافة') + '</button>' +
        '<button class="btn ghost" type="button" data-modal-close>إلغاء</button>'
    });
    document.querySelector('[data-submit="period"]').addEventListener('click', async () => {
      const fd = new FormData(document.getElementById('period-form'));
      const payload = Object.fromEntries(fd.entries());
      if (!String(payload.name || '').trim()) { U.toast('اسم الفترة مطلوب', 'err'); return; }
      payload.id = isEdit ? p.id : undefined;
      try {
        await Store.savePeriod(payload);
        U.closeModal(); U.toast('تم الحفظ', 'ok'); await refresh();
      } catch (e) { U.toast(e.message || 'تعذّر الحفظ', 'err'); }
    });
  }

  /* ---------------- الأحداث ---------------- */
  document.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const a = el.dataset.action;
    if (S.publicRead && WRITE_ACTIONS.indexOf(a) >= 0) {
      e.preventDefault();
      U.toast(READONLY_MSG, 'err');
      return;
    }
    const id = el.dataset.id;

    if (window.Interviews && window.Interviews.onClick(a, el, S)) return;

    if (a === 'go') { e.preventDefault(); go(el.dataset.href); return; }
    if (a === 'reload') { location.reload(); return; }

    if (a === 'demo') {
      Store.startDemo();
      try { await loadData(); S.booting = false; go('#/dashboard'); render(); }
      catch (err) { renderFatal(err.message); }
      return;
    }

    if (a === 'forgot') {
      const emailEl = document.querySelector('#login-form input[name="email"]');
      const pre = (emailEl && emailEl.value ? emailEl.value : '').trim();
      U.modal({
        title: 'استعادة كلمة المرور',
        body: '<form id="forgot-form">' +
          U.field('البريد الإلكتروني', U.input('email', pre, 'type="email" required placeholder="name@example.com"')) +
          '<div class="small muted">هنبعت لينك لإعادة تعيين كلمة المرور على الإيميل ده لو مسجل عندنا.</div></form>',
        footer: '<button class="btn" type="submit" form="forgot-form">إرسال اللينك</button>' +
          '<button class="btn ghost" type="button" data-modal-close>إلغاء</button>'
      });
      return;
    }

    if (a === 'logout') {
      await Store.signOut();
      S.data = null; S.search = ''; S.statusFilter = 'all';
      renderAuth();
      return;
    }

    if (!S.data) return;

    if (a === 'step') {
      const box = el.closest('.stepper');
      const inp = box && box.querySelector('input');
      if (!inp) return;
      const max = Number(inp.dataset.max) || 0;
      const step = Number(el.dataset.step) || 0;
      let v = Number(inp.value);
      if (!isFinite(v) || inp.value === '') v = 0;
      v = Math.min(max, Math.max(0, Math.round((v + step) * 10) / 10));
      inp.value = v;
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }

    if (a === 'open-teacher') { go('#/teacher/' + id); return; }
    if (a === 'add-teacher') { teacherModal(null); return; }
    if (a === 'edit-teacher') {
      const t = (S.data.teachers || []).find((x) => x.id === id);
      teacherModal(t); return;
    }
    if (a === 'delete-teacher') {
      const t = (S.data.teachers || []).find((x) => x.id === id);
      if (!t) return;
      const ok = await U.confirm('حذف "' + t.full_name + '" وكل تقييماته؟ لا يمكن الرجوع بعد الحذف.', { yes: 'حذف نهائي' });
      if (!ok) return;
      try { await Store.deleteTeacher(id); U.toast('تم الحذف', 'ok'); go('#/teachers'); await refresh(); }
      catch (err) { U.toast(err.message || 'تعذّر الحذف', 'err'); }
      return;
    }
    if (a === 'open-eval') {
      go('#/evaluation/' + el.dataset.teacher + '/' + (el.dataset.period || S.periodId));
      return;
    }
    if (a === 'add-criterion') { criterionModal(null); return; }
    if (a === 'edit-criterion') {
      criterionModal((S.data.criteria || []).find((x) => x.id === id)); return;
    }
    if (a === 'delete-criterion') {
      const c = (S.data.criteria || []).find((x) => x.id === id);
      if (!c) return;
      const ok = await U.confirm('حذف البند "' + c.name + '"؟ لو البند مستخدم في تقييمات، الأفضل إيقافه بدل حذفه.', { yes: 'حذف البند' });
      if (!ok) return;
      try { await Store.deleteCriterion(id); U.toast('تم الحذف', 'ok'); await refresh(); }
      catch (err) { U.toast(err.message || 'تعذّر الحذف', 'err'); }
      return;
    }
    if (a === 'add-period') { periodModal(null); return; }
    if (a === 'edit-period') { periodModal((S.data.periods || []).find((x) => x.id === id)); return; }
    if (a === 'delete-period') {
      const p = (S.data.periods || []).find((x) => x.id === id);
      if (!p) return;
      const ok = await U.confirm('حذف الفترة "' + p.name + '" وكل تقييماتها؟', { yes: 'حذف الفترة' });
      if (!ok) return;
      try { await Store.deletePeriod(id); U.toast('تم الحذف', 'ok'); if (S.periodId === id) S.periodId = null; await refresh(); }
      catch (err) { U.toast(err.message || 'تعذّر الحذف', 'err'); }
      return;
    }
    if (a === 'add-account' || a === 'set-role' || a === 'reset-account' || a === 'toggle-account' || a === 'delete-account') {
      if (!Store.isAdmin()) { U.toast('إدارة الحسابات للأدمن بس.', 'err'); return; }
    }
    if (a === 'add-account') { accountModal(); return; }
    if (a === 'set-role') {
      const acc = (S.data.accounts || []).find((x) => x.id === id);
      if (acc) accountRoleModal(acc);
      return;
    }
    if (a === 'reset-account') {
      const acc = (S.data.accounts || []).find((x) => x.id === id);
      if (acc) accountPasswordModal(acc);
      return;
    }
    if (a === 'toggle-account') {
      const acc = (S.data.accounts || []).find((x) => x.id === id);
      if (!acc) return;
      const next = acc.is_active === false;
      const ok = await U.confirm((next ? 'تفعيل' : 'إيقاف') + ' حساب "' + acc.full_name + '"؟', { yes: next ? 'تفعيل' : 'إيقاف' });
      if (!ok) return;
      try { await Store.setAccountActive(id, next); U.toast(next ? 'تم التفعيل' : 'تم الإيقاف', 'ok'); await refresh(); }
      catch (err) { U.toast(err.message || 'تعذّر التغيير', 'err'); }
      return;
    }
    if (a === 'delete-account') {
      const acc = (S.data.accounts || []).find((x) => x.id === id);
      if (!acc) return;
      const ok = await U.confirm('حذف حساب "' + acc.full_name + '" نهائيًا؟', { yes: 'حذف الحساب' });
      if (!ok) return;
      try { await Store.deleteAccount(id); U.toast('تم حذف الحساب', 'ok'); await refresh(); }
      catch (err) { U.toast(err.message || 'تعذّر الحذف', 'err'); }
      return;
    }
    if (a === 'my-eval') { myEvalModal(id); return; }
  });

  document.addEventListener('change', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    if (el.dataset.action === 'pick-period') {
      S.periodId = el.value;
      render();
    }
    if (el.dataset.action === 'filter-status') {
      S.statusFilter = el.value;
      render();
    }
  });

  document.addEventListener('input', (e) => {
    const el = e.target.closest('[data-action="search"]');
    if (el) {
      S.search = el.value;
      S.focusSearch = true;
      render();
      return;
    }
    if (e.target.closest('#eval-form')) updateEvalSummary();
  });

  document.addEventListener('submit', async (e) => {
    const form = e.target;
    if (S.publicRead && form.id !== 'iv-form') {
      e.preventDefault();
      U.toast(READONLY_MSG, 'err');
      return;
    }
    if (window.Interviews && window.Interviews.onSubmit(form, e)) return;

    if (form.id === 'login-form') {
      e.preventDefault();
      const fd = new FormData(form);
      const btn = form.querySelector('button[type="submit"]');
      btn.disabled = true; btn.textContent = 'جارٍ الدخول…';
      try {
        await Store.signIn(fd.get('email'), fd.get('password'));
        await loadData();
        S.booting = false;
        go(isTeacher() ? '#/me' : '#/dashboard');
        render();
      } catch (err) {
        renderAuth(err.friendly ? err.message : (err.message || 'تعذّر تسجيل الدخول'));
      }
      return;
    }

    if (form.id === 'eval-form') {
      e.preventDefault();
      const teacherId = form.dataset.teacher;
      const periodId = form.dataset.period;
      const fd = new FormData(form);
      const scores = [];
      let anyFilled = false;
      form.querySelectorAll('input[data-max]').forEach((inp) => {
        const name = inp.name.replace('score:', '');
        const raw = inp.value.trim();
        if (raw === '') return;
        const max = Number(inp.dataset.max) || 0;
        let v = Number(raw);
        if (!isFinite(v)) v = 0;
        v = Math.max(0, Math.min(max, v));
        scores.push({ criterion_id: name, score: v });
        anyFilled = true;
      });
      if (!anyFilled) { U.toast('سجّل درجة بند واحد على الأقل', 'err'); return; }
      const status = (e.submitter && e.submitter.dataset.save) === 'draft' ? 'draft' : 'final';
      try {
        await Store.saveEvaluation({
          teacher_id: teacherId, period_id: periodId,
          evaluator_name: fd.get('evaluator_name'), evaluated_at: fd.get('evaluated_at'),
          notes: fd.get('notes'), status: status, scores: scores
        });
        U.toast(status === 'final' ? 'تم حفظ واعتماد التقييم' : 'تم حفظ المسودة', 'ok');
        await refresh();
        go('#/teacher/' + teacherId);
      } catch (err) { U.toast(err.message || 'تعذّر حفظ التقييم', 'err'); }
      return;
    }

    if (form.id === 'forgot-form') {
      e.preventDefault();
      const fd = new FormData(form);
      const email = String(fd.get('email') || '').trim();
      const btn = form.querySelector('button[type="submit"]');
      if (btn) btn.disabled = true;
      try {
        await Store.resetPassword(email);
        U.closeModal();
        U.toast('لو الإيميل مسجل عندنا، لينك الاستعادة في الطريق', 'ok');
      } catch (err) {
        U.toast(err.message || 'تعذّر إرسال اللينك', 'err');
        if (btn) btn.disabled = false;
      }
      return;
    }

    if (form.id === 'password-form') {
      e.preventDefault();
      const fd = new FormData(form);
      const current = String(fd.get('current') || '');
      const next = String(fd.get('next') || '');
      const confirm = String(fd.get('confirm') || '');
      const box = document.getElementById('password-msg');
      const show = (text, cls) => {
        if (box) box.innerHTML = '<div class="alert ' + cls + '">' + U.icon(cls === 'ok' ? 'check-circle' : 'alert') + '<span>' + esc(text) + '</span></div>';
      };
      if (next.length < 8) { show('كلمة المرور الجديدة لازم 8 أحرف على الأقل.', 'warn'); return; }
      if (next !== confirm) { show('التأكيد مش مطابق لكلمة المرور الجديدة.', 'warn'); return; }
      if (next === current) { show('اختار كلمة مرور مختلفة عن الحالية.', 'warn'); return; }
      const btn = form.querySelector('button[type="submit"]');
      if (btn) btn.disabled = true;
      try {
        await Store.changePassword(current, next);
        form.reset();
        show('تم تغيير كلمة المرور، وإنت لسه داخل بالجلسة الحالية.', 'ok');
        U.toast('تم تغيير كلمة المرور', 'ok');
      } catch (err) {
        show(err.message || 'تعذّر تغيير كلمة المرور', 'danger');
      } finally {
        if (btn) btn.disabled = false;
      }
      return;
    }

    if (form.id === 'recovery-form') {
      e.preventDefault();
      const fd = new FormData(form);
      const next = String(fd.get('next') || '');
      const confirm = String(fd.get('confirm') || '');
      const box = document.getElementById('recovery-msg');
      const show = (text, cls) => {
        if (box) box.innerHTML = '<div class="alert ' + cls + '">' + U.icon(cls === 'ok' ? 'check-circle' : 'alert') + '<span>' + esc(text) + '</span></div>';
      };
      if (next.length < 8) { show('كلمة المرور لازم 8 أحرف على الأقل.', 'warn'); return; }
      if (next !== confirm) { show('التأكيد مش مطابق.', 'warn'); return; }
      const btn = form.querySelector('button[type="submit"]');
      if (btn) btn.disabled = true;
      try {
        await Store.updatePassword(next);
        S.recovery = false;
        U.toast('تم تعيين كلمة المرور، أهلاً بيك', 'ok');
        await refresh();
      } catch (err) {
        show(err.message || 'تعذّر تعيين كلمة المرور', 'danger');
        if (btn) btn.disabled = false;
      }
      return;
    }

    if (form.id === 'settings-form') {
      e.preventDefault();
      const fd = new FormData(form);
      try {
        await Store.saveSettings({
          academy_name: fd.get('academy_name'),
          passing_score: Number(fd.get('passing_score')) || 0,
          ranking_method: fd.get('ranking_method')
        });
        U.toast('تم حفظ الإعدادات', 'ok');
        await refresh();
      } catch (err) { U.toast(err.message || 'تعذّر الحفظ', 'err'); }
      return;
    }
  });

  /* ---------------- الإقلاع ---------------- */
  let booted = false;
  let PUBLIC_NAME = '';
  function renderPublic(token) {
    const host = document.getElementById('app');
    host.className = '';
    host.innerHTML = window.Interviews.publicLoading();
    (async () => {
      try {
        const data = await Store.publicInterviewGet(token);
        PUBLIC_NAME = data.full_name || '';
        host.innerHTML = window.Interviews.publicForm(data);
      } catch (e) {
        host.innerHTML = window.Interviews.publicError(e.message || 'اللينك مش صحيح أو انتهى.');
      }
    })();
  }

  async function boot() {
    if (booted) return;
    booted = true;
    try {
      const pubMatch = (location.hash || '').match(/^#\/apply\/([0-9a-fA-F-]{36})/);
      if (pubMatch && Store.isConfigured() && window.supabase) {
        Store.connect();
        renderPublic(pubMatch[1]);
        return;
      }
      const params = new URLSearchParams(location.search || '');
      if (params.get('demo') === '1') {
        Store.startDemo();
        const demoRole = params.get('role');
        if (demoRole === 'supervisor' || demoRole === 'admin') Store.me.role = demoRole;
        await loadData();
        S.booting = false;
        S.route = parseHash();
        render();
        return;
      }
      if (Store.isConfigured() && window.supabase) {
        Store.connect();
        const recoveryLink = /type=recovery/.test(location.hash || '') || /type=recovery/.test(location.search || '');
        Store.sb.auth.onAuthStateChange((event) => {
          if (event === 'PASSWORD_RECOVERY') {
            S.recovery = true;
            S.data = null;
            S.booting = false;
            renderRecovery();
          }
        });
        const sess = await Store.session();
        if (sess && recoveryLink) {
          S.recovery = true;
          S.booting = false;
          renderRecovery();
          return;
        }
        if (sess) {
          try {
            await Store.loadProfile();
          } catch (pErr) {
            await Store.signOut();
            S.booting = false;
            renderAuth(pErr.friendly ? pErr.message : (pErr.message || 'تعذّر تحميل صلاحيات الحساب'));
            return;
          }
          await loadData();
          S.booting = false;
          S.route = parseHash();
          render();
          return;
        }
        /* العرض العام اتقفل: كل الصفحات بقت محتاجة تسجيل دخول تاني.
           (لو احتاجنا نرجّعه يومًا: الكود القديم موجود في الريبو عند commit bb072b3) */
      }
      S.booting = false;
      renderAuth();
    } catch (err) {
      S.booting = false;
      renderFatal(err.message || 'خطأ غير متوقع');
    }
  }

  window.App = {
    render: render,
    refresh: refresh,
    state: function () { return S; },
    publicName: function () { return PUBLIC_NAME; }
  };
  window.addEventListener('hashchange', () => { if (!S.booting && S.data) render(); });

  /* الجلسة انتهت والتجديد فشل: رسالة واحدة + رجوع لشاشة الدخول */
  let sessionExpiredHandled = false;
  window.addEventListener('app:session-expired', () => {
    if (sessionExpiredHandled) return;
    sessionExpiredHandled = true;
    U.toast(Store.SESSION_MSG || 'انتهت الجلسة — سجّل دخول تاني.', 'err');
    setTimeout(async () => {
      try { await Store.signOut(); } catch (e) {}
      S.data = null;
      S.search = '';
      S.statusFilter = 'all';
      S.booting = false;
      U.closeModal();
      renderAuth(Store.SESSION_MSG || 'انتهت الجلسة — سجّل دخول تاني.');
      sessionExpiredHandled = false;
    }, 1200);
  });

  document.addEventListener('DOMContentLoaded', boot);
  if (document.readyState !== 'loading') boot();
})();
