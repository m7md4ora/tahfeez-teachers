/* ============================================================
   مساعدات الواجهة: تنسيق، تنبيهات، نوافذ
   ============================================================ */
(function () {
  const UI = {
    esc(v) {
      if (v === null || v === undefined) return '';
      return String(v)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    },

    num(v, digits) {
      const n = Number(v);
      if (!isFinite(n)) return '—';
      const d = digits === undefined ? 1 : digits;
      return n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
    },

    int(v) {
      const n = Number(v);
      if (!isFinite(n)) return '—';
      return n.toLocaleString('en-US');
    },

    date(iso) {
      if (!iso) return '—';
      const d = new Date(iso + (String(iso).length === 10 ? 'T00:00:00' : ''));
      if (isNaN(d.getTime())) return '—';
      return d.toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'short', year: 'numeric' });
    },

    initials(name) {
      const first = String(name || '').trim().split(/\s+/).filter(Boolean)[0] || '';
      return first ? first.slice(0, 1) : '؟';
    },

    statusLabel(s) {
      return { active: 'على رأس العمل', on_leave: 'إجازة', inactive: 'متوقف' }[s] || s || '—';
    },

    statusClass(s) {
      return { active: 'ok', on_leave: 'warn', inactive: 'mut' }[s] || 'mut';
    },

    periodLabel(p) {
      return { open: 'مفتوحة', closed: 'مغلقة', planned: 'قادمة' }[p] || p || '—';
    },

    toast(msg, kind) {
      let wrap = document.querySelector('.toast-wrap');
      if (!wrap) {
        wrap = document.createElement('div');
        wrap.className = 'toast-wrap';
        document.body.appendChild(wrap);
      }
      const el = document.createElement('div');
      el.className = 'toast ' + (kind || '');
      el.textContent = msg;
      wrap.appendChild(el);
      setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateY(6px)'; el.style.transition = 'all .25s'; }, 2400);
      setTimeout(() => el.remove(), 2800);
    },

    /* نافذة عامة: تعيد العنصر */
    modal(opts) {
      this.closeModal();
      const back = document.createElement('div');
      back.className = 'modal-back';
      back.innerHTML =
        '<div class="modal" role="dialog" aria-modal="true">' +
        '<div class="modal-head"><h3>' + this.esc(opts.title || '') + '</h3>' +
        '<button class="x" type="button" data-modal-close aria-label="إغلاق">✕</button></div>' +
        '<div class="modal-body">' + (opts.body || '') + '</div>' +
        (opts.footer === false ? '' : '<div class="modal-foot">' + (opts.footer || '') + '</div>') +
        '</div>';
      document.body.appendChild(back);
      document.body.style.overflow = 'hidden';
      /* Enter داخل أي نموذج في النافذة = زر الحفظ، مش إعادة تحميل الصفحة */
      back.addEventListener('submit', (e) => {
        e.preventDefault();
        const btn = back.querySelector('[data-submit],[data-yes]');
        if (btn) btn.click();
      });
      back.addEventListener('click', (e) => {
        if (e.target === back || e.target.closest('[data-modal-close]')) UI.closeModal();
      });
      if (typeof opts.onMount === 'function') opts.onMount(back);
      const first = back.querySelector('input,select,textarea');
      if (first && window.innerWidth > 900) setTimeout(() => first.focus(), 60);
      return back;
    },

    closeModal() {
      const el = document.querySelector('.modal-back');
      if (el) el.remove();
      document.body.style.overflow = '';
    },

    confirm(message, opts) {
      opts = opts || {};
      return new Promise((resolve) => {
        const back = this.modal({
          title: opts.title || 'تأكيد',
          body: '<p style="font-size:14px;line-height:1.8">' + this.esc(message) + '</p>',
          footer: '<button class="btn danger" type="button" data-yes>' + this.esc(opts.yes || 'تأكيد') + '</button>' +
            '<button class="btn ghost" type="button" data-modal-close>إلغاء</button>'
        });
        back.querySelector('[data-yes]').addEventListener('click', () => { UI.closeModal(); resolve(true); });
        back.addEventListener('click', (e) => {
          if (e.target === back || e.target.closest('[data-modal-close]')) resolve(false);
        });
      });
    },

    field(label, inner, hint) {
      return '<div class="field"><label>' + this.esc(label) + '</label>' + inner +
        (hint ? '<span class="hint">' + this.esc(hint) + '</span>' : '') + '</div>';
    },

    input(name, value, attrs) {
      return '<input class="input" name="' + name + '" value="' + this.esc(value || '') + '" ' + (attrs || '') + '>';
    },

    select(name, options, value) {
      return '<select class="select" name="' + name + '">' + options.map((o) =>
        '<option value="' + this.esc(o.value) + '"' + (String(o.value) === String(value) ? ' selected' : '') + '>' +
        this.esc(o.label) + '</option>').join('') + '</select>';
    },

    /* أيقونات SVG موحّدة (خط 1.7 · مقاس 18 افتراضيًا) */
    icon(name, cls) {
      const P = {
        chart: '<path d="M4 19V10M10 19V5M16 19v-6M21 19H3" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
        users: '<circle cx="9" cy="8" r="3.2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M3.2 19c0-3 2.6-4.6 5.8-4.6s5.8 1.6 5.8 4.6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M16.6 5.6a3 3 0 0 1 0 5.2M18.2 14.7c1.8.7 2.6 2 2.6 4.3" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
        clipboard: '<rect x="5" y="4.5" width="14" height="16.5" rx="2.4" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M9.2 4.5h5.6v2.4H9.2z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8.8 11.5h6.4M8.8 15.2h4.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
        check: '<path d="M20 6.5L9.2 17.3l-5-5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
        'check-circle': '<circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8.4 12.2l2.6 2.6 4.7-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
        settings: '<circle cx="12" cy="12" r="3.1" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.56 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 0 1 0-4h.1A1.7 1.7 0 0 0 4.66 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34H9a1.7 1.7 0 0 0 1.03-1.56V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1.03 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9a1.7 1.7 0 0 0 1.56 1.03H21a2 2 0 0 1 0 4h-.1A1.7 1.7 0 0 0 19.4 15z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
        search: '<circle cx="11" cy="11" r="6.6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M15.9 15.9L20.5 20.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
        calendar: '<rect x="3.6" y="5.2" width="16.8" height="15" rx="2.6" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M3.6 10h16.8M8.4 3.4v3.6M15.6 3.4v3.6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
        alert: '<path d="M12 4.2l8.4 14.8H3.6z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 10v4M12 17h.01" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
        logout: '<path d="M14.6 5H6.8A2.8 2.8 0 0 0 4 7.8v8.4A2.8 2.8 0 0 0 6.8 19h7.8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M17.5 12H10M14.6 8.6l3.4 3.4-3.4 3.4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
        'clipboard-check': '<rect x="5" y="4.5" width="14" height="16.5" rx="2.4" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M9.2 4.5h5.6v2.4H9.2z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8.6 13.4l2.6 2.6 4.3-4.8" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
        gauge: '<path d="M3.7 16.6a8.4 8.4 0 1 1 16.6 0" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M12 16.6l3.9-5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><circle cx="12" cy="16.6" r="1.5" fill="currentColor"/>',
        crown: '<path d="M4.2 18.2h15.6M4.8 8.1l3.5 3.3L12 5.6l3.7 5.8 3.5-3.3-1.3 8.6H6.1z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
        trophy: '<path d="M8 4.5h8v4.6a4 4 0 0 1-8 0z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M8 5.6H5.4v2.2a3 3 0 0 0 2.8 3M16 5.6h2.6v2.2a3 3 0 0 1-2.8 3M12 13.2v3.6M9 19.5h6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
        plus: '<path d="M12 5.2v13.6M5.2 12h13.6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
        edit: '<path d="M12.5 20H21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M16.6 3.6a2.1 2.1 0 0 1 3 3L7.4 18.8l-4 1 1-4z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',
        trash: '<path d="M3.5 6.5h17M8.5 6.5V4.2h7v2.3M6.2 6.5l.9 13.3h9.8l.9-13.3" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
        x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
        chevron: '<path d="M6.5 9.5l5.5 5.5 5.5-5.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
        back: '<path d="M4.5 12h15M13.5 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
        lock: '<rect x="4.5" y="10.5" width="15" height="9.5" rx="2.4" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
        mail: '<rect x="3.4" y="5.4" width="17.2" height="13.2" rx="2.4" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M3.8 7l8.2 5.6L20.2 7" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
        filter: '<path d="M3.6 5.5h16.8l-6.6 7.7v5.6l-3.6-1.9v-3.7z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',
        percent: '<path d="M19 5L5 19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="7.4" cy="7.4" r="2.4" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="16.6" cy="16.6" r="2.4" fill="none" stroke="currentColor" stroke-width="1.7"/>',
        star: '<path d="M12 4.4l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4L4.2 10l5.4-.8z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
        book: '<path d="M4.5 5.4A2.4 2.4 0 0 1 6.9 3H19.5v15.4H6.9a2.4 2.4 0 0 0-2.4 2.4z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M8.4 7.6h7.4M8.4 11h5.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
        info: '<circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 11v5.2M12 7.9h.01" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
        clock: '<circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 7.6V12l3.2 1.9" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
        list: '<path d="M8.5 6.5h12M8.5 12h12M8.5 17.5h12" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="4" cy="6.5" r="1.1" fill="currentColor"/><circle cx="4" cy="12" r="1.1" fill="currentColor"/><circle cx="4" cy="17.5" r="1.1" fill="currentColor"/>',
        save: '<path d="M5.5 4.5h9.4L19.5 9v10.5h-14z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M8.5 4.5v4.2h6.2V4.5M8.5 19.5v-4.2h7v4.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
        refresh: '<path d="M20 12a8 8 0 1 1-2.6-5.9" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M20 4.5V10h-5.4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
        medal: '<circle cx="12" cy="14.5" r="5.4" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 12.2l1 2 2.2.3-1.6 1.5.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.5 2.2-.3z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path d="M8.6 9.2L6.2 3.6h11.6l-2.4 5.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
        'trend-up': '<path d="M4 16.5l5.4-5.4 3.2 3.2 6.6-6.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M15 7.7h5.2v5.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
      };
      return '<svg class="ico-svg ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (P[name] || P.chart) + '</svg>';
    },

    bar(pct) {
      const p = Math.max(0, Math.min(100, Number(pct) || 0));
      const cls = p < 50 ? 'bad' : (p < 70 ? 'low' : '');
      return '<div class="bar ' + cls + '"><i style="width:' + p.toFixed(1) + '%"></i></div>';
    }
  };

  window.UI = UI;
})();
