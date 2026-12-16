/* ============================================================
   طبقة الوصول للبيانات
   وضعان: live (Supabase) و demo (بيانات محلية للمعاينة فقط)
   ============================================================ */
(function () {
  const CFG = window.APP_CONFIG || {};
  const clone = (x) => JSON.parse(JSON.stringify(x));

  function err(message) {
    const e = new Error(message);
    e.friendly = true;
    return e;
  }

  const ACCOUNT_ERRORS = {
    NOT_ALLOWED: 'مش مسموح لك بالإجراء ده.',
    BAD_USERNAME: 'اسم المستخدم لازم 3 حروف على الأقل وبحروف إنجليزية صغيرة وأرقام أو . _ - بس.',
    WEAK_PASSWORD: 'كلمة المرور لازم 8 حروف على الأقل.',
    BAD_ROLE: 'الصلاحية غير معروفة.',
    TEACHER_REQUIRED: 'اختر ملف المعلم المرتبط بالحساب.',
    USERNAME_TAKEN: 'اسم المستخدم محجوز، جرّب اسم تاني.',
    NOT_FOUND: 'الحساب غير موجود.',
    SELF_LOCK: 'مش ممكن توقف حسابك انت.',
    SELF_DELETE: 'مش ممكن تحذف حسابك انت.',
    LAST_ADMIN: 'لازم يفضل أدمن واحد على الأقل.'
  };

  function accountError(error) {
    const raw = String((error && error.message) || '').trim();
    for (const k in ACCOUNT_ERRORS) {
      if (raw.indexOf(k) >= 0) return ACCOUNT_ERRORS[k];
    }
    return 'تعذّر تنفيذ العملية — ' + raw;
  }

  const SESSION_MSG = 'انتهت الجلسة — سجّل دخول تاني.';

  /* أخطاء انتهاء/بطلان التوكن */
  function isAuthError(error) {
    if (!error) return false;
    const code = String(error.code || '');
    const msg = String(error.message || '').toLowerCase();
    if (code === '401' || code === 'PGRST301' || code === 'PGRST303') return true;
    if (msg.indexOf('jwt') >= 0) return true;
    if (msg.indexOf('expired') >= 0) return true;
    if (msg.indexOf('invalid claim') >= 0) return true;
    if (msg.indexOf('refresh token') >= 0) return true;
    return false;
  }

  function wrap(error, fallback) {
    if (!error) return;
    if (isAuthError(error)) throw err(SESSION_MSG);
    const msg = (error.message || '').trim();
    throw err(fallback + (msg ? ' — ' + msg : ''));
  }

  const Store = {
    mode: 'live',
    sb: null,
    me: null,
    _demo: null,

    /* ---------------- live mode ---------------- */
    isConfigured() {
      return !!(CFG.supabaseUrl && CFG.supabaseAnonKey &&
        CFG.supabaseUrl.indexOf('http') === 0 &&
        CFG.supabaseAnonKey.length > 40);
    },

    connect() {
      if (!this.isConfigured()) throw err('لم يتم ربط قاعدة البيانات بعد (إعدادات الاتصال ناقصة).');
      if (!window.supabase) throw err('مكتبة الاتصال بقاعدة البيانات لم تُحمَّل.');
      const self = this;
      const baseFetch = window.fetch.bind(window);
      let refreshing = null;
      let deadNotified = false;

      /* تجديد الجلسة مرة واحدة بس مهما اتبعتت طلبات كتير في نفس اللحظة */
      const refreshOnce = () => {
        if (!refreshing) {
          refreshing = (async () => {
            try {
              const r = await self.sb.auth.refreshSession();
              return !r.error && !!(r.data && r.data.session);
            } catch (e) { return false; }
          })().then((ok) => { refreshing = null; return ok; });
        }
        return refreshing;
      };

      const notifyDead = () => {
        if (deadNotified) return;
        deadNotified = true;
        try { window.dispatchEvent(new CustomEvent('app:session-expired')); } catch (e) {}
        setTimeout(() => { deadNotified = false; }, 10000);
      };

      this.sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, {
        auth: { persistSession: true, autoRefreshToken: true },
        global: {
          /* أي طلب بيرجع 401: نجدّد التوكن ونعيد الطلب مرة واحدة،
             ولو التجديد فشل بنبلّغ التطبيق إن الجلسة انتهت (رسالة واحدة). */
          fetch: async (input, init) => {
            const url = typeof input === 'string' ? input : ((input && input.url) || '');
            const isTokenCall = url.indexOf('/auth/v1/token') >= 0;
            const retryable = (typeof Request !== 'undefined' && input instanceof Request) ? input.clone() : null;
            let res = await baseFetch(input, init);
            if (res.status === 401 && !isTokenCall) {
              const ok = await refreshOnce();
              if (ok) res = await baseFetch(retryable || input, init);
              if (res.status === 401) notifyDead();
            }
            return res;
          }
        }
      });
      return this.sb;
    },

    async session() {
      if (!this.sb) return null;
      const { data } = await this.sb.auth.getSession();
      const s = data && data.session;
      this.me = s && s.user ? { email: s.user.email, id: s.user.id } : null;
      return s;
    },

    async signIn(identifier, password) {
      const raw = String(identifier || '').trim();
      const email = raw.indexOf('@') >= 0 ? raw : raw.toLowerCase() + '@tahfeez.local';
      const { data, error } = await this.sb.auth.signInWithPassword({ email: email, password: password });
      if (error) {
        const m = (error.message || '').toLowerCase();
        if (m.indexOf('invalid') >= 0) throw err('اسم المستخدم أو كلمة المرور غير صحيحة.');
        if (m.indexOf('email not confirmed') >= 0) throw err('الحساب لم يتم تأكيده بعد.');
        throw err('تعذّر تسجيل الدخول: ' + error.message);
      }
      this.me = { email: data.user.email, id: data.user.id };
      await this.loadProfile();
      return this.me;
    },

    async loadProfile() {
      if (this.mode === 'demo') {
        this.me = Object.assign({}, this.me, { role: 'admin', full_name: 'عرض تجريبي' });
        return this.me;
      }
      const uid = this.me && this.me.id;
      if (!uid || !this.sb) return this.me;
      const { data, error } = await this.sb.from('user_profiles')
        .select('full_name, username, role, teacher_id, is_active').eq('id', uid).maybeSingle();
      if (error) throw err('تعذّر تحميل صلاحيات الحساب: ' + error.message);
      if (!data) throw err('الحساب ده مش متفعّل. كلّم الإدارة تعملك حساب.');
      if (data.is_active === false) throw err('الحساب موقوف. كلّم الإدارة.');
      this.me = Object.assign({}, this.me, data);
      return this.me;
    },

    isAdmin() {
      if (this.mode === 'demo') return !this.me || this.me.role === 'admin';
      return !!(this.me && this.me.role === 'admin');
    },

    role() {
      return (this.me && this.me.role) || (this.mode === 'demo' ? 'admin' : null);
    },

    async changePassword(current, next) {
      if (this.mode === 'demo') throw err('تغيير كلمة المرور متاح على النسخة المربوطة بقاعدة البيانات.');
      if (!this.sb) throw err('لا يوجد اتصال بقاعدة البيانات.');
      const email = (this.me && this.me.email) || '';
      const re = await this.sb.auth.signInWithPassword({ email: email, password: current });
      if (re.error) {
        const m = (re.error.message || '').toLowerCase();
        if (m.indexOf('invalid') >= 0) throw err('كلمة المرور الحالية غير صحيحة.');
        throw err('تعذّر التحقق من كلمة المرور الحالية: ' + re.error.message);
      }
      const up = await this.sb.auth.updateUser({ password: next });
      if (up.error) throw err('تعذّر تغيير كلمة المرور: ' + up.error.message);
      return true;
    },

    async updatePassword(next) {
      if (!this.sb) throw err('لا يوجد اتصال بقاعدة البيانات.');
      const up = await this.sb.auth.updateUser({ password: next });
      if (up.error) throw err('تعذّر تعيين كلمة المرور: ' + up.error.message);
      return true;
    },

    async resetPassword(email) {
      if (this.mode === 'demo') throw err('استعادة كلمة المرور متاحة على النسخة المربوطة بقاعدة البيانات.');
      if (!this.sb) throw err('لا يوجد اتصال بقاعدة البيانات.');
      const redirectTo = location.origin + location.pathname;
      const r = await this.sb.auth.resetPasswordForEmail(email, { redirectTo: redirectTo });
      if (r.error) throw err('تعذّر إرسال لينك الاستعادة: ' + r.error.message);
      return true;
    },

    async signOut() {
      if (this.mode === 'demo') { this._demo = null; return; }
      if (this.sb) await this.sb.auth.signOut();
      this.me = null;
    },

    /* ---------------- demo mode ---------------- */
    startDemo() {
      this.mode = 'demo';
      this.me = { email: 'عرض تجريبي', id: 'demo', role: 'admin', full_name: 'عرض تجريبي', teacher_id: 't3' };
      this._demo = clone(window.DEMO);
      return this._demo;
    },

    /* ---------------- reads ---------------- */
    /* قراءة عامة (بدون تسجيل دخول): كل بيانات النظام ما عدا الحسابات */
    async loadPublic() {
      const sb = this.sb;
      if (!sb) throw err('لا يوجد اتصال بقاعدة البيانات.');
      const [st, te, cr, pe, ev, tc, iq, ic, ia, su] = await Promise.all([
        sb.from('settings').select('*').eq('id', 1).maybeSingle(),
        sb.from('teachers').select('*').order('full_name'),
        sb.from('criteria').select('*').order('sort_order'),
        sb.from('periods').select('*').order('start_date', { ascending: false }),
        sb.from('evaluations').select('*, evaluation_scores(criterion_id, score)'),
        sb.from('teacher_criteria').select('*'),
        sb.from('interview_questions').select('*').order('sort_order'),
        sb.from('interview_candidates').select('*').order('created_at', { ascending: false }),
        sb.from('interview_answers').select('*'),
        sb.from('subjects').select('*').order('sort_order')
      ]);
      wrap(st.error, 'تعذّر تحميل الإعدادات');
      wrap(te.error, 'تعذّر تحميل بيانات المعلمين');
      wrap(cr.error, 'تعذّر تحميل بنود التقييم');
      wrap(pe.error, 'تعذّر تحميل الفترات');
      wrap(ev.error, 'تعذّر تحميل التقييمات');
      wrap(tc.error, 'تعذّر تحميل بنود المعلمين');
      wrap(iq.error, 'تعذّر تحميل أسئلة الانترفيو');
      wrap(ic.error, 'تعذّر تحميل المرشحين');
      wrap(ia.error, 'تعذّر تحميل إجابات الانترفيو');
      wrap(su.error, 'تعذّر تحميل قايمة المواد');
      return {
        accounts: [],
        settings: st.data || { id: 1, academy_name: '', passing_score: 70, ranking_method: 'percentage' },
        teachers: te.data || [],
        criteria: cr.data || [],
        periods: pe.data || [],
        teacherCriteria: tc.data || [],
        evaluations: ev.data || [],
        interviewQuestions: iq.data || [],
        interviewCandidates: ic.data || [],
        interviewAnswers: ia.data || [],
        subjects: su.data || []
      };
    },

    async load() {
      if (this.mode === 'demo') return clone(this._demo);

      const sb = this.sb;
      const [st, te, cr, pe, ev, tc, iq, ic, ia, su] = await Promise.all([
        sb.from('settings').select('*').eq('id', 1).maybeSingle(),
        sb.from('teachers').select('*').order('full_name'),
        sb.from('criteria').select('*').order('sort_order'),
        sb.from('periods').select('*').order('start_date', { ascending: false }),
        sb.from('evaluations').select('*, evaluation_scores(criterion_id, score)'),
        sb.from('teacher_criteria').select('*'),
        sb.from('interview_questions').select('*').order('sort_order'),
        sb.from('interview_candidates').select('*').order('created_at', { ascending: false }),
        sb.from('interview_answers').select('*'),
        sb.from('subjects').select('*').order('sort_order')
      ]);
      wrap(st.error, 'تعذّر تحميل الإعدادات');
      wrap(te.error, 'تعذّر تحميل بيانات المعلمين');
      wrap(cr.error, 'تعذّر تحميل بنود التقييم');
      wrap(pe.error, 'تعذّر تحميل الفترات');
      wrap(ev.error, 'تعذّر تحميل التقييمات');
      wrap(tc.error, 'تعذّر تحميل بنود المعلمين');
      wrap(iq.error, 'تعذّر تحميل أسئلة الانترفيو');
      wrap(ic.error, 'تعذّر تحميل المرشحين');
      wrap(ia.error, 'تعذّر تحميل إجابات الانترفيو');
      wrap(su.error, 'تعذّر تحميل قايمة المواد');

      const accounts = this.isAdmin() ? await this.listAccounts() : [];

      return {
        accounts: accounts,
        settings: st.data || { id: 1, academy_name: '', passing_score: 70, ranking_method: 'percentage' },
        teachers: te.data || [],
        criteria: cr.data || [],
        periods: pe.data || [],
        teacherCriteria: tc.data || [],
        interviewQuestions: iq.data || [],
        interviewCandidates: ic.data || [],
        interviewAnswers: ia.data || [],
        subjects: su.data || [],
        evaluations: (ev.data || []).map((e) => ({
          id: e.id,
          teacher_id: e.teacher_id,
          period_id: e.period_id,
          evaluator_name: e.evaluator_name,
          evaluated_at: e.evaluated_at,
          notes: e.notes,
          status: e.status,
          scores: (e.evaluation_scores || []).map((s) => ({ criterion_id: s.criterion_id, score: Number(s.score) }))
        }))
      };
    },

    /* ---------------- الحسابات ---------------- */
    async listAccounts() {
      if (this.mode === 'demo') return clone((this._demo && this._demo.accounts) || []);
      const { data, error } = await this.sb.rpc('admin_list_accounts');
      wrap(error, 'تعذّر تحميل الحسابات');
      return data || [];
    },

    async createAccount(payload) {
      if (this.mode === 'demo') {
        const t = (this._demo.teachers || []).find((x) => x.id === payload.teacher_id);
        const acc = {
          id: 'acc-' + Date.now(), full_name: payload.full_name, username: payload.username,
          role: payload.role, teacher_id: payload.teacher_id || null,
          teacher_name: t ? t.full_name : null,
          email: payload.username + '@tahfeez.local', is_active: true,
          created_at: new Date().toISOString()
        };
        this._demo.accounts = (this._demo.accounts || []).concat([acc]);
        return acc.id;
      }
      const { data, error } = await this.sb.rpc('admin_create_account', {
        p_full_name: payload.full_name, p_username: payload.username,
        p_password: payload.password, p_role: payload.role,
        p_teacher_id: payload.teacher_id || null
      });
      if (error) throw err(accountError(error));
      return data;
    },

    async setAccountPassword(id, password) {
      if (this.mode === 'demo') return true;
      const { error } = await this.sb.rpc('admin_set_password', { p_id: id, p_password: password });
      if (error) throw err(accountError(error));
      return true;
    },

    async setAccountActive(id, active) {
      if (this.mode === 'demo') {
        const acc = (this._demo.accounts || []).find((x) => x.id === id);
        if (acc) acc.is_active = active;
        return true;
      }
      const { error } = await this.sb.rpc('admin_set_active', { p_id: id, p_active: active });
      if (error) throw err(accountError(error));
      return true;
    },

    async setAccountRole(id, role, teacherId) {
      if (this.mode === 'demo') {
        const acc = (this._demo.accounts || []).find((x) => x.id === id);
        if (acc) {
          acc.role = role;
          acc.teacher_id = role === 'teacher' ? (teacherId || null) : null;
          const t = (this._demo.teachers || []).find((x) => x.id === acc.teacher_id);
          acc.teacher_name = t ? t.full_name : null;
        }
        return true;
      }
      const { error } = await this.sb.rpc('admin_set_role', {
        p_id: id, p_role: role, p_teacher_id: role === 'teacher' ? (teacherId || null) : null
      });
      if (error) throw err(accountError(error));
      return true;
    },

    async deleteAccount(id) {
      if (this.mode === 'demo') {
        this._demo.accounts = (this._demo.accounts || []).filter((x) => x.id !== id);
        return true;
      }
      const { error } = await this.sb.rpc('admin_delete_account', { p_id: id });
      if (error) throw err(accountError(error));
      return true;
    },

    /* ---------------- writes ---------------- */
    async saveSettings(patch) {
      if (this.mode === 'demo') { Object.assign(this._demo.settings, patch); return; }
      const { error } = await this.sb.from('settings').update(patch).eq('id', 1);
      wrap(error, 'تعذّر حفظ الإعدادات');
    },

    async saveTeacher(t) {
      const payload = {
        full_name: t.full_name, phone: t.phone || null, email: t.email || null,
        status: t.status || 'active', job_title: t.job_title || null, branch: t.branch || null,
        qualification: t.qualification || null, hire_date: t.hire_date || null,
        national_id: t.national_id || null, notes: t.notes || null
      };
      if (this.mode === 'demo') {
        if (t.id) {
          const row = this._demo.teachers.find((x) => x.id === t.id);
          Object.assign(row, payload);
        } else {
          payload.id = 'td' + Date.now();
          this._demo.teachers.push(payload);
        }
        return;
      }
      if (t.id) {
        const { error } = await this.sb.from('teachers').update(payload).eq('id', t.id);
        wrap(error, 'تعذّر حفظ بيانات المعلم');
      } else {
        const { error } = await this.sb.from('teachers').insert(payload);
        wrap(error, 'تعذّر إضافة المعلم');
      }
    },

    /* ---------------- الانترفيو ---------------- */
    async saveInterviewQuestion(q) {
      const payload = {
        text: q.text, kind: q.kind || 'yes_no',
        sort_order: Number(q.sort_order) || 0, is_active: q.is_active !== false,
        track: q.track || 'quran'
      };
      if (this.mode === 'demo') {
        if (q.id) {
          const row = (this._demo.interviewQuestions || []).find((x) => x.id === q.id);
          if (row) Object.assign(row, payload);
        } else {
          payload.id = 'iq' + Date.now();
          (this._demo.interviewQuestions = this._demo.interviewQuestions || []).push(payload);
        }
        return;
      }
      if (q.id) {
        const { error } = await this.sb.from('interview_questions').update(payload).eq('id', q.id);
        wrap(error, 'تعذّر حفظ السؤال');
      } else {
        const { error } = await this.sb.from('interview_questions').insert(payload);
        wrap(error, 'تعذّر إضافة السؤال');
      }
    },

    async deleteInterviewQuestion(id) {
      if (this.mode === 'demo') {
        this._demo.interviewQuestions = (this._demo.interviewQuestions || []).filter((x) => x.id !== id);
        this._demo.interviewAnswers = (this._demo.interviewAnswers || []).filter((a) => a.question_id !== id);
        return;
      }
      const { error } = await this.sb.from('interview_questions').delete().eq('id', id);
      wrap(error, 'تعذّر حذف السؤال');
    },

    /* ---------------- قايمة المواد ---------------- */
    async saveSubject(sj) {
      const payload = {
        name: String(sj.name || '').trim(),
        sort_order: Number(sj.sort_order) || 0,
        is_active: sj.is_active !== false
      };
      const fail = (error, msg) => {
        if (error && (error.code === '23505' || /duplicate|unique/i.test(error.message || ''))) {
          throw err('المادة دي موجودة بالفعل');
        }
        wrap(error, msg);
      };
      if (this.mode === 'demo') {
        this._demo.subjects = this._demo.subjects || [];
        if (sj.id) {
          const row = this._demo.subjects.find((x) => x.id === sj.id);
          if (row) Object.assign(row, payload);
        } else {
          payload.id = 'sj' + Date.now();
          this._demo.subjects.push(payload);
        }
        return;
      }
      if (sj.id) {
        const { error } = await this.sb.from('subjects').update(payload).eq('id', sj.id);
        fail(error, 'تعذّر حفظ المادة');
      } else {
        const { error } = await this.sb.from('subjects').insert(payload);
        fail(error, 'تعذّر إضافة المادة');
      }
    },

    async deleteSubject(id) {
      if (this.mode === 'demo') {
        this._demo.subjects = (this._demo.subjects || []).filter((x) => x.id !== id);
        return;
      }
      const { error } = await this.sb.from('subjects').delete().eq('id', id);
      wrap(error, 'تعذّر حذف المادة');
    },

    async saveCandidate(c) {
      const payload = {
        full_name: c.full_name, phone: c.phone,
        interviewed_at: c.interviewed_at || null,
        status: c.status || 'pending', notes: c.notes || null,
        track: c.track || 'quran'
      };
      if (this.mode === 'demo') {
        let id = c.id;
        if (id) {
          const row = (this._demo.interviewCandidates || []).find((x) => x.id === id);
          if (row) Object.assign(row, payload);
        } else {
          id = 'ic' + Date.now();
          (this._demo.interviewCandidates = this._demo.interviewCandidates || []).push(
            Object.assign({ id: id, token: 'demo-token', created_at: new Date().toISOString() }, payload));
        }
        this._demo.interviewAnswers = (this._demo.interviewAnswers || []).filter((a) => a.candidate_id !== id)
          .concat((c.answers || []).map((a) => ({
            candidate_id: id, question_id: a.question_id,
            value_bool: typeof a.value_bool === 'boolean' ? a.value_bool : null,
            value_text: a.value_text || null
          })));
        return id;
      }
      let id = c.id;
      if (id) {
        const { error } = await this.sb.from('interview_candidates').update(payload).eq('id', id);
        wrap(error, 'تعذّر حفظ المرشح');
      } else {
        const ins = await this.sb.from('interview_candidates').insert(payload).select('id').single();
        wrap(ins.error, 'تعذّر إضافة المرشح');
        id = ins.data && ins.data.id;
      }
      const del = await this.sb.from('interview_answers').delete().eq('candidate_id', id);
      wrap(del.error, 'تعذّر حفظ الإجابات');
      const rows = (c.answers || []).map((a) => ({
        candidate_id: id, question_id: a.question_id,
        value_bool: typeof a.value_bool === 'boolean' ? a.value_bool : null,
        value_text: a.value_text || null
      }));
      if (rows.length) {
        const ins2 = await this.sb.from('interview_answers').insert(rows);
        wrap(ins2.error, 'تعذّر حفظ الإجابات');
      }
      return id;
    },

    async deleteCandidate(id) {
      if (this.mode === 'demo') {
        this._demo.interviewCandidates = (this._demo.interviewCandidates || []).filter((x) => x.id !== id);
        this._demo.interviewAnswers = (this._demo.interviewAnswers || []).filter((a) => a.candidate_id !== id);
        return;
      }
      const { error } = await this.sb.from('interview_candidates').delete().eq('id', id);
      wrap(error, 'تعذّر حذف المرشح');
    },

    async publicInterviewGet(token) {
      const r = await this.sb.rpc('interview_public_get', { p_token: token });
      if (r.error) throw err('اللينك مش صحيح أو انتهى.');
      return Object.assign({ token: token }, r.data || {});
    },

    async publicInterviewSubmit(token, answers) {
      const r = await this.sb.rpc('interview_public_submit', { p_token: token, p_answers: answers });
      if (r.error) throw err('تعذّر إرسال الإجابات: ' + r.error.message);
      return true;
    },

    async deleteTeacher(id) {
      if (this.mode === 'demo') {
        this._demo.teachers = this._demo.teachers.filter((x) => x.id !== id);
        this._demo.evaluations = this._demo.evaluations.filter((e) => e.teacher_id !== id);
        return;
      }
      const { error } = await this.sb.from('teachers').delete().eq('id', id);
      wrap(error, 'تعذّر حذف المعلم');
    },

    /* البنود المطبقة على معلم: rows = [{criterion_id, is_enabled}] */
    async saveTeacherCriteria(teacherId, rows) {
      if (this.mode === 'demo') {
        const keep = (this._demo.teacherCriteria || []).filter((x) => x.teacher_id !== teacherId);
        this._demo.teacherCriteria = keep.concat(rows
          .filter((r) => r.is_enabled === false)
          .map((r) => ({ teacher_id: teacherId, criterion_id: r.criterion_id, is_enabled: false })));
        return;
      }
      const del = await this.sb.from('teacher_criteria').delete().eq('teacher_id', teacherId);
      wrap(del.error, 'تعذّر حفظ بنود المعلم');
      const off = rows.filter((r) => r.is_enabled === false)
        .map((r) => ({ teacher_id: teacherId, criterion_id: r.criterion_id, is_enabled: false }));
      if (off.length) {
        const ins = await this.sb.from('teacher_criteria').insert(off);
        wrap(ins.error, 'تعذّر حفظ بنود المعلم');
      }
    },

    async saveCriterion(c) {
      const payload = {
        name: c.name, description: c.description || null,
        max_score: Number(c.max_score) || 10, sort_order: Number(c.sort_order) || 0,
        is_active: c.is_active !== false
      };
      if (this.mode === 'demo') {
        if (c.id) Object.assign(this._demo.criteria.find((x) => x.id === c.id), payload);
        else { payload.id = 'cd' + Date.now(); this._demo.criteria.push(payload); }
        return;
      }
      if (c.id) {
        const { error } = await this.sb.from('criteria').update(payload).eq('id', c.id);
        wrap(error, 'تعذّر حفظ البند');
      } else {
        const { error } = await this.sb.from('criteria').insert(payload);
        wrap(error, 'تعذّر إضافة البند');
      }
    },

    async deleteCriterion(id) {
      if (this.mode === 'demo') {
        this._demo.criteria = this._demo.criteria.filter((x) => x.id !== id);
        this._demo.evaluations.forEach((e) => { e.scores = e.scores.filter((s) => s.criterion_id !== id); });
        return;
      }
      const { error } = await this.sb.from('criteria').delete().eq('id', id);
      if (error && (error.code === '23503' || (error.message || '').indexOf('foreign key') >= 0)) {
        throw err('البند مستخدم في تقييمات موجودة، لا يمكن حذفه. أوقفه بدل الحذف.');
      }
      wrap(error, 'تعذّر حذف البند');
    },

    async savePeriod(p) {
      const payload = { name: p.name, start_date: p.start_date || null, end_date: p.end_date || null, status: p.status || 'open' };
      if (this.mode === 'demo') {
        if (p.id) Object.assign(this._demo.periods.find((x) => x.id === p.id), payload);
        else { payload.id = 'pd' + Date.now(); this._demo.periods.push(payload); }
        return;
      }
      if (p.id) {
        const { error } = await this.sb.from('periods').update(payload).eq('id', p.id);
        wrap(error, 'تعذّر حفظ الفترة');
      } else {
        const { error } = await this.sb.from('periods').insert(payload);
        wrap(error, 'تعذّر إضافة الفترة');
      }
    },

    async deletePeriod(id) {
      if (this.mode === 'demo') {
        this._demo.periods = this._demo.periods.filter((x) => x.id !== id);
        this._demo.evaluations = this._demo.evaluations.filter((e) => e.period_id !== id);
        return;
      }
      const { error } = await this.sb.from('periods').delete().eq('id', id);
      if (error && (error.code === '23503' || (error.message || '').indexOf('foreign key') >= 0)) {
        throw err('الفترة عليها تقييمات، لا يمكن حذفها.');
      }
      wrap(error, 'تعذّر حذف الفترة');
    },

    async saveEvaluation(ev) {
      if (this.mode === 'demo') {
        const found = this._demo.evaluations.find((x) => x.teacher_id === ev.teacher_id && x.period_id === ev.period_id);
        const payload = {
          teacher_id: ev.teacher_id, period_id: ev.period_id, evaluator_name: ev.evaluator_name || null,
          evaluated_at: ev.evaluated_at, notes: ev.notes || null, status: ev.status || 'draft',
          scores: ev.scores
        };
        if (found) Object.assign(found, payload);
        else { payload.id = 'ed' + Date.now(); this._demo.evaluations.push(payload); }
        return;
      }
      const sb = this.sb;
      const { data, error } = await sb.from('evaluations').upsert({
        teacher_id: ev.teacher_id, period_id: ev.period_id, evaluator_name: ev.evaluator_name || null,
        evaluated_at: ev.evaluated_at, notes: ev.notes || null, status: ev.status || 'draft'
      }, { onConflict: 'teacher_id,period_id' }).select('id').single();
      wrap(error, 'تعذّر حفظ التقييم');

      const del = await sb.from('evaluation_scores').delete().eq('evaluation_id', data.id);
      wrap(del.error, 'تعذّر تحديث درجات التقييم');

      const rows = (ev.scores || []).map((s) => ({
        evaluation_id: data.id, criterion_id: s.criterion_id, score: Number(s.score) || 0
      }));
      if (rows.length) {
        const ins = await sb.from('evaluation_scores').insert(rows);
        wrap(ins.error, 'تعذّر حفظ الدرجات');
      }
    }
  };

  Store.SESSION_MSG = SESSION_MSG;
  Store.isAuthError = isAuthError;
  window.Store = Store;
})();
