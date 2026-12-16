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

    _lastToast: { msg: '', at: 0 },
    toast(msg, kind) {
      const now = Date.now();
      const key = String(msg || '');
      /* رسالة واحدة لكل عملية: نفس النص خلال 4 ثواني ميتكررش */
      if (key && this._lastToast.msg === key && now - this._lastToast.at < 4000) return;
      this._lastToast = { msg: key, at: now };
      let wrap = document.querySelector('.toast-wrap');
      if (!wrap) {
        wrap = document.createElement('div');
        wrap.className = 'toast-wrap';
        document.body.appendChild(wrap);
      }
      const shown = wrap.querySelectorAll('.toast');
      if (shown.length >= 3) shown[0].remove();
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
      const ICONS = {
        'chart': '<path d="M3 3v16a2 2 0 0 0 2 2h16"/> <path d="M18 17V9"/> <path d="M13 17V5"/> <path d="M8 17v-3"/>',
        'users': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/> <circle cx="9" cy="7" r="4"/> <path d="M22 21v-2a4 4 0 0 0-3-3.87"/> <path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
        'clipboard': '<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/> <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/> <path d="M12 11h4"/> <path d="M12 16h4"/> <path d="M8 11h.01"/> <path d="M8 16h.01"/>',
        'check': '<path d="M20 6 9 17l-5-5"/>',
        'check-circle': '<circle cx="12" cy="12" r="10"/> <path d="m9 12 2 2 4-4"/>',
        'settings': '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/> <circle cx="12" cy="12" r="3"/>',
        'search': '<circle cx="11" cy="11" r="8"/> <path d="m21 21-4.3-4.3"/>',
        'calendar': '<path d="M8 2v4"/> <path d="M16 2v4"/> <rect width="18" height="18" x="3" y="4" rx="2"/> <path d="M3 10h18"/>',
        'alert': '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/> <path d="M12 9v4"/> <path d="M12 17h.01"/>',
        'logout': '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/> <polyline points="16 17 21 12 16 7"/> <line x1="21" x2="9" y1="12" y2="12"/>',
        'clipboard-check': '<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/> <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/> <path d="m9 14 2 2 4-4"/>',
        'gauge': '<path d="m12 14 4-4"/> <path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
        'crown': '<path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z"/> <path d="M5 21h14"/>',
        'trophy': '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/> <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/> <path d="M4 22h16"/> <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/> <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/> <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
        'plus': '<path d="M5 12h14"/> <path d="M12 5v14"/>',
        'edit': '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/> <path d="m15 5 4 4"/>',
        'trash': '<path d="M3 6h18"/> <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/> <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/> <line x1="10" x2="10" y1="11" y2="17"/> <line x1="14" x2="14" y1="11" y2="17"/>',
        'x': '<path d="M18 6 6 18"/> <path d="m6 6 12 12"/>',
        'chevron': '<path d="m15 18-6-6 6-6"/>',
        'up': '<path d="m18 15-6-6-6 6"/>',
        'down': '<path d="m6 9 6 6 6-6"/>',
        'back': '<path d="M5 12h14"/> <path d="m12 5 7 7-7 7"/>',
        'lock': '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/> <path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
        'mail': '<rect width="20" height="16" x="2" y="4" rx="2"/> <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
        'filter': '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
        'percent': '<line x1="19" x2="5" y1="5" y2="19"/> <circle cx="6.5" cy="6.5" r="2.5"/> <circle cx="17.5" cy="17.5" r="2.5"/>',
        'star': '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>',
        'book': '<path d="M12 7v14"/> <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
        'info': '<circle cx="12" cy="12" r="10"/> <path d="M12 16v-4"/> <path d="M12 8h.01"/>',
        'clock': '<circle cx="12" cy="12" r="10"/> <polyline points="12 6 12 12 16 14"/>',
        'list': '<path d="M3 12h.01"/> <path d="M3 18h.01"/> <path d="M3 6h.01"/> <path d="M8 12h13"/> <path d="M8 18h13"/> <path d="M8 6h13"/>',
        'save': '<path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/> <path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7"/> <path d="M7 3v4a1 1 0 0 0 1 1h7"/>',
        'refresh': '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/> <path d="M21 3v5h-5"/>',
        'medal': '<path d="M7.21 15 2.66 7.14a2 2 0 0 1 .13-2.2L4.4 2.8A2 2 0 0 1 6 2h12a2 2 0 0 1 1.6.8l1.6 2.14a2 2 0 0 1 .14 2.2L16.79 15"/> <path d="M11 12 5.12 2.2"/> <path d="m13 12 5.88-9.8"/> <path d="M8 7h8"/> <circle cx="12" cy="17" r="5"/> <path d="M12 18v-2h-.5"/>',
        'trend-up': '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/> <polyline points="16 7 22 7 22 13"/>',
        'user-check': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/> <circle cx="9" cy="7" r="4"/> <polyline points="16 11 18 13 22 9"/>',
        'external': '<path d="M15 3h6v6"/> <path d="M10 14 21 3"/> <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>'
      };
      const BRAND = { whatsapp: '<title>WhatsApp</title><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>' };
      const attrs = 'class="ico-svg ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false"';
      if (BRAND[name]) return '<svg ' + attrs + ' fill="currentColor" stroke="none">' + BRAND[name] + '</svg>';
      return '<svg ' + attrs + ' fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[name] || ICONS.chart) + '</svg>';
    },


    bar(pct) {
      const p = Math.max(0, Math.min(100, Number(pct) || 0));
      const cls = p < 50 ? 'bad' : (p < 70 ? 'low' : '');
      return '<div class="bar ' + cls + '"><i style="width:' + p.toFixed(1) + '%"></i></div>';
    }
  };

  window.UI = UI;
})();
