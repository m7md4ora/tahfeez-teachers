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

  function wrap(error, fallback) {
    if (!error) return;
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
      this.sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, {
        auth: { persistSession: true, autoRefreshToken: true }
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

    async signIn(email, password) {
      const { data, error } = await this.sb.auth.signInWithPassword({ email: email, password: password });
      if (error) {
        const m = (error.message || '').toLowerCase();
        if (m.indexOf('invalid') >= 0) throw err('البريد أو كلمة المرور غير صحيحة.');
        if (m.indexOf('email not confirmed') >= 0) throw err('الحساب لم يتم تأكيده بعد.');
        throw err('تعذّر تسجيل الدخول: ' + error.message);
      }
      this.me = { email: data.user.email, id: data.user.id };
      return this.me;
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
      this.me = { email: 'عرض تجريبي', id: 'demo' };
      this._demo = clone(window.DEMO);
      return this._demo;
    },

    /* ---------------- reads ---------------- */
    async load() {
      if (this.mode === 'demo') return clone(this._demo);

      const sb = this.sb;
      const [st, te, cr, pe, ev, tc] = await Promise.all([
        sb.from('settings').select('*').eq('id', 1).maybeSingle(),
        sb.from('teachers').select('*').order('full_name'),
        sb.from('criteria').select('*').order('sort_order'),
        sb.from('periods').select('*').order('start_date', { ascending: false }),
        sb.from('evaluations').select('*, evaluation_scores(criterion_id, score)'),
        sb.from('teacher_criteria').select('*')
      ]);
      wrap(st.error, 'تعذّر تحميل الإعدادات');
      wrap(te.error, 'تعذّر تحميل بيانات المعلمين');
      wrap(cr.error, 'تعذّر تحميل بنود التقييم');
      wrap(pe.error, 'تعذّر تحميل الفترات');
      wrap(ev.error, 'تعذّر تحميل التقييمات');
      wrap(tc.error, 'تعذّر تحميل بنود المعلمين');

      return {
        settings: st.data || { id: 1, academy_name: '', passing_score: 70, ranking_method: 'percentage' },
        teachers: te.data || [],
        criteria: cr.data || [],
        periods: pe.data || [],
        teacherCriteria: tc.data || [],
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

  window.Store = Store;
})();
