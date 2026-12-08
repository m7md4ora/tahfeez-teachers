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

    /* أيقونات SVG بدل الإيموجي (تظهر بنفس الشكل على كل الأجهزة) */
    icon(name, cls) {
      const paths = {
        chart: '<path d="M4 19V11M10 19V6M16 19v-5M21 19H3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
        users: '<circle cx="9" cy="8" r="3.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3 19c0-3 2.7-4.6 6-4.6s6 1.6 6 4.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M16.5 5.6a3 3 0 0 1 0 5.4M18 14.6c2 .7 3 2.1 3 4.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
        check: '<path d="M20 6L9 17l-5-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
        gear: '<circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.2 5.2l2.1 2.1M16.7 16.7l2.1 2.1M18.8 5.2l-2.1 2.1M7.3 16.7l-2.1 2.1" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
        search: '<circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M16 16l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
        calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 10h17M8 3v4M16 3v4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
        clipboard: '<rect x="5" y="4" width="14" height="17" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9 4.5h6v2.5H9z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9 11h6M9 15h4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
        alert: '<path d="M12 4l8.5 15H3.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 10v4M12 17h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
        logout: '<path d="M15 5H6.5A2.5 2.5 0 0 0 4 7.5v9A2.5 2.5 0 0 0 6.5 19H15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M12 12h9M18 8.5l3.5 3.5L18 15.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
        trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 5.5H5.5V8a3 3 0 0 0 3 3M16 5.5h2.5V8a3 3 0 0 1-3 3M12 13v4M9 20h6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'
      };
      return '<svg class="ico-svg ' + (cls || '') + '" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">' + (paths[name] || paths.chart) + '</svg>';
    },

    bar(pct) {
      const p = Math.max(0, Math.min(100, Number(pct) || 0));
      const cls = p < 50 ? 'bad' : (p < 70 ? 'low' : '');
      return '<div class="bar ' + cls + '"><i style="width:' + p.toFixed(1) + '%"></i></div>';
    }
  };

  window.UI = UI;
})();
