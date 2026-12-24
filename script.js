/* ==========================================================
   SkillForge Academy — script.js
   Vanilla JavaScript, shared by every page.

   This file only ADDS behaviour on top of the HTML + CSS site.
   Everything that worked without JavaScript (the :target modals,
   radio-button tabs, the theme checkbox) still works the same way;
   JavaScript makes the rest of the buttons and forms do something.

   Loaded in <head> (not deferred) so the saved theme is applied
   before the page paints; everything else waits for DOMContentLoaded.

   Contents
     1.  Storage helpers (localStorage, namespaced)
     2.  Small DOM helpers
     3.  Theme (remember dark / light mode across pages)
     4.  Toast notifications
     5.  Form validation (inline error + success messages)
     6.  Modals (Esc to close, focus, add vs. edit mode)
     7.  Live search filtering
     8.  Delete buttons
     9.  Modal forms: users, students, courses, content, contact
     10. Teacher: student "View" details and "Report" download
     11. Login form
     12. Settings & profile forms (validate + save + restore)
     13. Avatar upload preview
     14. Settings page buttons: backup + export
     15. Logs export to CSV
     16. Remember the last open tab
     17. Animated progress bars and stat counters
     18. Start-up
   ========================================================== */

(function () {
  'use strict';

  /* ---------- 1. Storage helpers ---------- */

  // All keys are prefixed so we never clash with other sites on localhost.
  const PREFIX = 'skillforge:';

  const store = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem(PREFIX + key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (err) {
        return fallback; // storage disabled or corrupted value
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(PREFIX + key, JSON.stringify(value));
        return true;
      } catch (err) {
        return false; // e.g. quota exceeded (large avatar image)
      }
    }
  };

  // A short id for the current page, e.g. "admin/settings.html",
  // so the same form on two different pages is saved separately.
  const PAGE = location.pathname.split('/').slice(-2).join('/');

  /* ---------- 2. Small DOM helpers ---------- */

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  // Escape user input before putting it into HTML (prevents XSS).
  function esc(text) {
    const div = document.createElement('div');
    div.textContent = text == null ? '' : String(text);
    return div.innerHTML;
  }

  // "Alice Johnson" -> "AJ"
  function initials(name) {
    return name.trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
  }

  // Build an element from an HTML string.
  function html(markup) {
    const tpl = document.createElement('template');
    tpl.innerHTML = markup.trim();
    return tpl.content.firstElementChild;
  }

  // Visible text of a label for an input (used in error messages).
  function labelFor(input) {
    const label = input.id && $(`label[for="${input.id}"]`);
    if (label) return label.textContent.trim();
    return input.getAttribute('aria-label') || input.placeholder || 'This field';
  }

  // Trigger a file download of some text (CSV export).
  function download(filename, text, type = 'text/csv') {
    const blob = new Blob([text], { type: type + ';charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  // Turn rows (arrays of strings) into CSV text.
  function toCSV(rows) {
    return rows
      .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
  }

  const today = () => new Date().toISOString().slice(0, 10);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 3. Theme ---------- */

  // Runs immediately (script is in <head>): the `dark` class on <html>
  // switches the colours before the body is drawn, so there is no flash.
  if (store.get('theme') === 'dark') {
    document.documentElement.classList.add('dark');
  }

  function initTheme() {
    const toggle = $('#theme');
    if (!toggle) return;

    // Sync the checkbox with the saved theme so the 🌙 / ☀️ icon is right.
    toggle.checked = document.documentElement.classList.contains('dark');

    toggle.addEventListener('change', () => {
      document.documentElement.classList.toggle('dark', toggle.checked);
      store.set('theme', toggle.checked ? 'dark' : 'light');
    });
  }

  /* ---------- 4. Toast notifications ---------- */

  let toastBox = null;

  /**
   * Show a small message in the corner.
   * @param {string} message
   * @param {'success'|'error'|'info'} type
   */
  function toast(message, type = 'success') {
    if (!toastBox) {
      toastBox = document.createElement('div');
      toastBox.className = 'toast-container';
      toastBox.setAttribute('role', 'status');
      toastBox.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastBox);
    }
    const icons = { success: '✅', error: '⚠️', info: 'ℹ️' };
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.innerHTML = `<span>${icons[type] || ''}</span><span>${esc(message)}</span>`;
    toastBox.appendChild(el);

    // Fade out after 3 seconds, then remove.
    setTimeout(() => {
      el.classList.add('toast-hide');
      setTimeout(() => el.remove(), 300);
    }, 3000);
  }

  /* ---------- 5. Form validation ---------- */

  // Extra rules for specific fields, keyed by input id.
  // Each rule returns an error message, or '' when the value is fine.
  const RULES = {
    password: v => (v.length < 6 ? 'Password must be at least 6 characters.' : ''),
    serverUrl: v => (/^https?:\/\/[^\s.]+\.\S+$/i.test(v) ? '' : 'Enter a valid URL starting with http:// or https://'),
    smtpPort: v => portRule(v),
    dbPort: v => portRule(v),
    maxConnections: v => positiveInt(v, 'Max connections'),
    timeout: v => positiveInt(v, 'Timeout'),
    phone: v => (/^[+\d\s()-]{7,20}$/.test(v) ? '' : 'Enter a valid phone number.'),
    'c-duration': v => (/^\d+\s*(day|week|month)s?$/i.test(v) ? '' : 'Use a format like "8 weeks".'),
    'c-msg': v => (v.length < 10 ? 'Please write at least 10 characters.' : '')
  };

  function portRule(v) {
    const n = Number(v);
    return Number.isInteger(n) && n >= 1 && n <= 65535 ? '' : 'Port must be a number from 1 to 65535.';
  }

  function positiveInt(v, name) {
    const n = Number(v);
    return Number.isInteger(n) && n > 0 ? '' : `${name} must be a positive whole number.`;
  }

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  // Show an error message under a field and mark it red.
  function setError(input, message) {
    clearError(input);
    input.classList.add('is-invalid');
    input.setAttribute('aria-invalid', 'true');
    const msg = document.createElement('p');
    msg.className = 'field-error';
    msg.textContent = message;
    msg.id = (input.id || 'field') + '-error';
    input.setAttribute('aria-describedby', msg.id);
    // Put the message after the input (or after its icon wrapper).
    const anchor = input.closest('.input-icon') || input;
    anchor.insertAdjacentElement('afterend', msg);
  }

  function clearError(input) {
    input.classList.remove('is-invalid');
    input.removeAttribute('aria-invalid');
    const anchor = input.closest('.input-icon') || input;
    const next = anchor.nextElementSibling;
    if (next && next.classList.contains('field-error')) next.remove();
  }

  // Check one field; returns true when valid.
  function validateField(input) {
    if (input.type === 'checkbox' || input.type === 'file' || input.disabled) return true;
    const value = input.value.trim();
    let error = '';

    if (input.required && !value) {
      error = `${labelFor(input)} is required.`;
    } else if (value && input.type === 'email' && !EMAIL_RE.test(value)) {
      error = 'Please enter a valid email address.';
    } else if (input.id === 'c-duration' && !value) {
      error = 'Duration is required, e.g. "8 weeks".';
    } else if (value && RULES[input.id]) {
      error = RULES[input.id](value);
    }

    if (error) setError(input, error);
    else clearError(input);
    return !error;
  }

  // Check a whole form; focuses the first bad field. Returns true when valid.
  function validateForm(form) {
    const fields = $$('input, select, textarea', form);
    let firstBad = null;
    fields.forEach(f => {
      if (!validateField(f) && !firstBad) firstBad = f;
    });
    if (firstBad) {
      firstBad.focus();
      toast('Please fix the highlighted fields.', 'error');
    }
    return !firstBad;
  }

  // Switch off the browser's own bubbles (we show nicer inline messages)
  // and clear an error as soon as the user edits that field.
  function initValidation() {
    $$('form').forEach(form => {
      form.noValidate = true;
      form.addEventListener('input', e => {
        if (e.target.classList.contains('is-invalid')) validateField(e.target);
      });
      form.addEventListener('focusout', e => {
        const f = e.target;
        if (f.matches('input, textarea') && f.value.trim()) validateField(f);
      });
    });
  }

  /* ---------- 6. Modals ---------- */

  // The CSS shows a .modal when it is the URL #target.
  // Opening = set the hash; closing = clear it.
  const openModal = id => { location.hash = id; };
  const closeModal = () => { location.hash = ''; };
  const currentModal = () => {
    const id = location.hash.slice(1);
    const el = id && document.getElementById(id);
    return el && el.classList.contains('modal') ? el : null;
  };

  // The row/card being edited (null = adding a new one).
  let editTarget = null;

  function initModals() {
    // Esc closes the open modal.
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && currentModal()) closeModal();
    });

    // When a modal opens, move keyboard focus into it.
    window.addEventListener('hashchange', () => {
      const modal = currentModal();
      if (!modal) return;
      const first = $('input:not([type=hidden]), select, textarea, .btn', modal);
      if (first) setTimeout(() => first.focus(), 50);
    });

    // Clicking any link that opens a form modal decides add vs. edit mode.
    document.addEventListener('click', e => {
      const link = e.target.closest('a[href^="#"]');
      if (!link) return;
      const id = link.getAttribute('href').slice(1);
      const modal = id && document.getElementById(id);
      if (!modal || !modal.classList.contains('modal')) return;
      const form = $('form', modal);
      if (!form) return;

      const isEdit = link.textContent.includes('✏️');
      editTarget = isEdit ? link.closest('.item') || link.closest('.card') : null;

      form.reset();
      $$('.is-invalid', form).forEach(clearError);
      setModalMode(modal, isEdit);
      if (isEdit && PREFILL[id]) PREFILL[id](form, editTarget);
    });

    // If a page is opened directly with #add-user etc., start in "add" mode.
    if (currentModal()) setModalMode(currentModal(), false);
  }

  // Change the modal heading / button text between "Add" and "Edit".
  function setModalMode(modal, isEdit) {
    const title = $('.card-title', modal);
    const submit = $('form button:not([type=reset])', modal);
    if (title) {
      title.dataset.original = title.dataset.original || title.textContent;
      title.textContent = isEdit
        ? title.dataset.original.replace(/^Add\b/, 'Edit')
        : title.dataset.original;
    }
    if (submit) {
      submit.dataset.original = submit.dataset.original || submit.textContent;
      submit.textContent = isEdit
        ? submit.dataset.original.replace(/^(Save|Add)\b/, 'Update')
        : submit.dataset.original;
    }
  }

  /* ---------- 7. Live search ---------- */

  // Every search box filters the .item rows inside its own card / tab.
  function initSearch() {
    $$('input[type="search"]').forEach(input => {
      const form = input.closest('form');
      const scope = input.closest('.tab-panel') || input.closest('.card');
      if (!scope) return;
      const body = $('.card-body', scope);

      // Pressing Enter should not reload the page.
      if (form) form.addEventListener('submit', e => e.preventDefault());

      // A "no results" line, shown only when nothing matches.
      const empty = document.createElement('p');
      empty.className = 'small muted search-empty';
      empty.hidden = true;
      if (body) body.appendChild(empty);

      input.addEventListener('input', () => {
        const q = input.value.trim().toLowerCase();
        let shown = 0;
        // Re-query every time so rows added later are included.
        $$('.item', body || scope).forEach(item => {
          const match = item.textContent.toLowerCase().includes(q);
          item.hidden = !match;
          if (match) shown++;
        });
        empty.hidden = shown > 0;
        empty.textContent = `No results for "${input.value.trim()}".`;
      });
    });
  }

  /* ---------- 8. Delete buttons ---------- */

  function initDelete() {
    document.addEventListener('click', e => {
      const btn = e.target.closest('a.btn, button.btn');
      if (!btn || !btn.textContent.includes('🗑️')) return;
      e.preventDefault();

      // A list row, or a course card in a grid.
      const target = btn.closest('.item') || btn.closest('.grid > .card');
      if (!target) return;
      const nameEl = $('.bold, .card-title', target);
      const name = nameEl ? nameEl.textContent.trim() : 'this item';

      if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;

      target.classList.add('fade-out');
      setTimeout(() => target.remove(), reducedMotion ? 0 : 250);
      toast(`"${name}" was deleted.`, 'info');
    });
  }

  /* ---------- 9. Modal forms ---------- */

  // Badge class per role / status, matching the existing markup.
  const ROLE_BADGE = { Admin: 'badge badge-danger', Teacher: 'badge', Student: 'badge badge-secondary' };
  const STATUS_BADGE = { Active: 'badge', Inactive: 'badge badge-outline' };

  // Values read from an existing row/card to fill the edit form.
  const PREFILL = {
    'add-user'(form, row) {
      const [roleBadge, statusBadge] = $$('.badge', row);
      $('#u-name', form).value = $('.bold', row).textContent.trim();
      $('#u-email', form).value = $('.small.muted', row).textContent.trim();
      selectByText($('#u-role', form), roleBadge.textContent);
      selectByText($('#u-status', form), statusBadge.textContent);
    },
    'add-course'(form, card) {
      const meta = $('.card-header .row.small', card);
      $('#c-title', form).value = $('.card-title', card).textContent.trim();
      selectByText($('#c-domain', form), $('.badge', meta).textContent);
      $('#c-duration', form).value = meta.lastChild.textContent.trim();
      $('#c-desc', form).value = card.dataset.description || '';
    },
    'add-item'(form, row) {
      const panel = row.closest('.tab-panel');
      const panels = $$('.tabs > section.tab-panel');
      const types = ['Roadmap', panel && $('span', row).textContent === '📄' ? 'Document' : 'Video', 'Test'];
      $('#i-title', form).value = $('.bold', row).textContent.trim();
      selectByText($('#i-domain', form), $('.badge-outline', row).textContent);
      selectByText($('#i-type', form), types[panels.indexOf(panel)]);
      $('#i-desc', form).value = row.dataset.description || '';
    }
  };

  function selectByText(select, text) {
    const opt = Array.from(select.options).find(o => o.text.trim() === text.trim());
    if (opt) select.value = opt.value;
  }

  // Edit/delete buttons, same markup as the existing rows.
  const actionButtons = (modalId, labels = false) =>
    `<div class="row"><a href="#${modalId}" class="btn btn-outline btn-sm">✏️${labels ? ' Edit' : ''}</a>` +
    `<a href="#" class="btn btn-outline btn-sm">🗑️${labels ? ' Delete' : ''}</a></div>`;

  // Put a new element in place of an old one (edit) or at the end (add).
  function placeElement(newEl, container) {
    if (editTarget && editTarget.isConnected && editTarget.parentElement === container) {
      editTarget.replaceWith(newEl);
    } else {
      if (editTarget && editTarget.isConnected) editTarget.remove();
      container.appendChild(newEl);
    }
    newEl.classList.add('flash');
    setTimeout(() => newEl.classList.remove('flash'), 1200);
  }

  // Is this email already used by another row in the list?
  function emailTaken(list, email) {
    return $$('.item', list).some(item => {
      if (item === editTarget) return false;
      const el = $('.small.muted', item);
      return el && el.textContent.trim().toLowerCase() === email.toLowerCase();
    });
  }

  // One handler per modal id. Each returns a success message, or null to stay open.
  const MODAL_HANDLERS = {
    // Login page: "Contact Admin"
    contact(form) {
      return 'Request sent! The administrator will contact you soon.';
    },

    // Admin & Super Admin: add / edit a user
    'add-user'(form) {
      const list = $('main .card .card-body');
      const name = $('#u-name', form).value.trim();
      const email = $('#u-email', form).value.trim();
      const role = $('#u-role', form).value;
      const status = $('#u-status', form).value;

      if (emailTaken(list, email)) {
        setError($('#u-email', form), 'A user with this email already exists.');
        return null;
      }

      const row = html(`
        <div class="item"><div class="row"><div class="avatar">${esc(initials(name))}</div><div><p class="bold">${esc(name)}</p><p class="small muted">${esc(email)}</p></div></div><div class="row"><span class="${ROLE_BADGE[role] || 'badge'}">${esc(role)}</span><span class="${STATUS_BADGE[status] || 'badge'}">${esc(status)}</span>${actionButtons('add-user').replace(/^<div class="row">|<\/div>$/g, '')}</div></div>`);
      const wasEdit = !!editTarget;
      placeElement(row, list);
      return wasEdit ? `${name} was updated.` : `${name} was added as ${role}.`;
    },

    // Teacher: add a student
    'add-student'(form) {
      const list = $('main .card .card-body');
      const name = $('#s-name', form).value.trim();
      const email = $('#s-email', form).value.trim();
      const domain = $('#s-domain', form).value;

      if (emailTaken(list, email)) {
        setError($('#s-email', form), 'This student is already enrolled.');
        return null;
      }

      const row = html(`
        <div class="item">
          <div class="row"><div class="avatar">${esc(initials(name))}</div><div><p class="bold">${esc(name)}</p><p class="small muted">${esc(email)}</p></div></div>
          <div class="row wrap" style="gap:1.5rem">
            <div class="stat-col"><p class="small muted">Domain</p><span class="badge badge-outline">${esc(domain)}</span></div>
            <div class="stat-col"><p class="small muted">Progress</p><p class="bold">0%</p></div>
            <div class="stat-col"><p class="small muted">Courses</p><p class="bold">0</p></div>
            <div class="row"><a href="#" class="btn btn-outline btn-sm">👁 View</a><a href="#" class="btn btn-outline btn-sm">📈 Report</a></div>
          </div>
        </div>`);
      editTarget = null;
      placeElement(row, list);
      return `${name} was enrolled in ${domain}.`;
    },

    // Admin: add / edit a course
    'add-course'(form) {
      const grid = $('main .grid');
      const title = $('#c-title', form).value.trim();
      const domain = $('#c-domain', form).value;
      const duration = $('#c-duration', form).value.trim();
      const desc = $('#c-desc', form).value.trim();

      // Keep the enrolment count when editing an existing course.
      const enrolled = editTarget
        ? $('.card-body .small.muted', editTarget).textContent
        : '👥 0 students enrolled';

      const card = html(`
        <div class="card">
          <div class="card-header between"><div class="row"><div class="icon-box g-primary">📘</div><div><h3 class="card-title">${esc(title)}</h3><div class="row small muted" style="margin-top:.25rem"><span class="badge badge-outline">${esc(domain)}</span>${esc(duration)}</div></div></div><span class="badge">Active</span></div>
          <div class="card-body between"><span class="small muted">${esc(enrolled)}</span>${actionButtons('add-course', true)}</div>
        </div>`);
      card.dataset.description = desc;
      const wasEdit = !!editTarget;
      placeElement(card, grid);
      return wasEdit ? `"${title}" was updated.` : `"${title}" was added.`;
    },

    // Teacher: add / edit roadmap, resource or test
    'add-item'(form) {
      const title = $('#i-title', form).value.trim();
      const type = $('#i-type', form).value;
      const domain = $('#i-domain', form).value;
      const desc = $('#i-desc', form).value.trim();

      // Which tab does this type belong in? 0 = Roadmaps, 1 = Resources, 2 = Tests
      const tabIndex = { Roadmap: 0, Video: 1, Document: 1, Test: 2 }[type];
      const panel = $$('.tabs > section.tab-panel')[tabIndex];
      const list = $('.card-body', panel);

      // Keep the existing detail text ("12 items", "45 min"…) when editing in the same tab.
      const sameTab = editTarget && editTarget.closest('.tab-panel') === panel;
      const oldMeta = sameTab ? $$('.small.muted', editTarget).pop() : null;
      const meta = oldMeta ? oldMeta.textContent : { 0: '0 items', 1: 'New', 2: '0 questions' }[tabIndex];
      const oldLevel = sameTab && tabIndex === 2 ? $('.badge-secondary', editTarget) : null;

      const badges =
        `<span class="badge badge-outline">${esc(domain)}</span>` +
        (tabIndex === 2 ? `<span class="badge badge-secondary">${esc(oldLevel ? oldLevel.textContent : 'Medium')}</span>` : '') +
        `<span class="small muted">${esc(meta)}</span>`;
      const info = `<div><p class="bold">${esc(title)}</p><div class="row" style="margin-top:.25rem">${badges}</div></div>`;
      const icon = type === 'Document' ? '📄' : '🎬';
      const body = tabIndex === 1 ? `<div class="row"><span>${icon}</span>${info}</div>` : info;

      const row = html(`<div class="item">${body}${actionButtons('add-item')}</div>`);
      row.dataset.description = desc;
      const wasEdit = !!editTarget;
      placeElement(row, list);

      // Switch to the tab the item went into, so the user can see it.
      const radio = $$('.tabs > input')[tabIndex];
      if (radio) { radio.checked = true; radio.dispatchEvent(new Event('change', { bubbles: true })); }
      return wasEdit ? `"${title}" was updated.` : `${type} "${title}" was added.`;
    }
  };

  function initModalForms() {
    $$('.modal form').forEach(form => {
      const modal = form.closest('.modal');
      const handler = MODAL_HANDLERS[modal.id];

      form.addEventListener('submit', e => {
        e.preventDefault();
        if (!validateForm(form)) return;

        const message = handler ? handler(form) : 'Saved successfully.';
        if (!message) return; // handler found a problem and showed it

        toast(message, 'success');
        form.reset();
        editTarget = null;
        closeModal();
      });
    });
  }

  /* ---------- 10. Teacher: student View / Report ---------- */

  // Read a student's details from their row.
  function studentFromRow(row) {
    const stat = label => {
      const col = $$('.stat-col', row).find(c => $('p', c).textContent.trim() === label);
      return col ? col.lastElementChild.textContent.trim() : '';
    };
    return {
      name: $('.bold', row).textContent.trim(),
      email: $('.small.muted', row).textContent.trim(),
      initials: $('.avatar', row).textContent.trim(),
      domain: stat('Domain'),
      progress: stat('Progress'),
      courses: stat('Courses')
    };
  }

  function initStudentActions() {
    document.addEventListener('click', e => {
      const btn = e.target.closest('a.btn');
      if (!btn) return;
      const isView = btn.textContent.includes('👁');
      const isReport = btn.textContent.includes('📈 Report');
      if (!isView && !isReport) return;
      const row = btn.closest('.item');
      if (!row) return;
      e.preventDefault();
      const s = studentFromRow(row);

      if (isReport) {
        download(
          `report-${s.name.toLowerCase().replace(/\s+/g, '-')}-${today()}.csv`,
          toCSV([
            ['Name', 'Email', 'Domain', 'Progress', 'Courses', 'Generated'],
            [s.name, s.email, s.domain, s.progress, s.courses, new Date().toLocaleString()]
          ])
        );
        toast(`Report for ${s.name} downloaded.`);
        return;
      }

      // "View": build (once) a details modal with the existing modal styles.
      let modal = $('#student-details');
      if (!modal) {
        modal = html(`
          <div id="student-details" class="modal">
            <a href="#" class="modal-close" aria-label="Close"></a>
            <div class="card">
              <div class="card-header"><h2 class="card-title">Student Details</h2><p class="card-desc">Progress overview</p></div>
              <div class="card-body stack" data-body></div>
            </div>
          </div>`);
        document.body.appendChild(modal);
      }
      $('[data-body]', modal).innerHTML = `
        <div class="row"><div class="avatar">${esc(s.initials)}</div><div><p class="bold">${esc(s.name)}</p><p class="small muted">${esc(s.email)}</p></div></div>
        <div class="between small"><span class="muted">Domain</span><span class="badge badge-outline">${esc(s.domain)}</span></div>
        <div class="between small"><span class="muted">Courses</span><span class="bold">${esc(s.courses)}</span></div>
        <div class="between small"><span class="muted">Progress</span><span class="bold">${esc(s.progress)}</span></div>
        <div class="progress"><span style="width:${parseInt(s.progress, 10) || 0}%"></span></div>
        <a href="#" class="btn btn-outline">Close</a>`;
      openModal('student-details');
    });
  }

  /* ---------- 11. Login form ---------- */

  function initLogin() {
    const email = $('#email');
    const password = $('#password');
    const form = email && password ? email.closest('form') : null;
    if (!form || form.closest('.modal') || !$('.role-grid', form)) return;

    form.addEventListener('submit', e => {
      // Each role button has its own formaction; if the form is valid we let
      // the browser continue to that dashboard as before.
      if (!validateForm(form)) {
        e.preventDefault();
        return;
      }
      const role = e.submitter ? e.submitter.textContent.trim() : 'Student';
      sessionStorage.setItem(PREFIX + 'role', role);
      if (e.submitter) e.submitter.textContent = 'Signing in…';
    });
  }

  /* ---------- 12. Settings & profile forms ---------- */

  // Forms on the page itself (not in a modal) that post to "#".
  function pageForms() {
    return $$('main form').filter(f => !f.closest('.modal') && !$('input[type="search"]', f));
  }

  // Key for a field: its id, or its position (switches have no id).
  const fieldKey = (field, i) => field.id || `field-${i}`;
  const formFields = form => $$('input, select, textarea', form).filter(f => f.type !== 'password' && f.type !== 'file');

  function saveForm(form, index) {
    const data = {};
    formFields(form).forEach((f, i) => {
      data[fieldKey(f, i)] = f.type === 'checkbox' ? f.checked : f.value;
    });
    store.set(`form:${PAGE}:${index}`, data);
  }

  function restoreForm(form, index) {
    const data = store.get(`form:${PAGE}:${index}`, null);
    if (!data) return;
    formFields(form).forEach((f, i) => {
      const value = data[fieldKey(f, i)];
      if (value === undefined) return;
      if (f.type === 'checkbox') f.checked = value;
      else f.value = value;
    });
  }

  // Profile pages: show the saved name / email in the left-hand card.
  function updateProfileCard() {
    const first = $('#firstName');
    const last = $('#lastName');
    if (!first || !last) return;
    const card = $('.avatar.xl') && $('.avatar.xl').closest('.card');
    if (!card) return;
    const fullName = `${first.value.trim()} ${last.value.trim()}`.trim();
    const nameEl = $('h3', card);
    const emailEl = $('h3 + p', card);
    if (nameEl && fullName) nameEl.textContent = fullName;
    if (emailEl && $('#email')) emailEl.textContent = $('#email').value.trim();
    const avatar = $('.avatar.xl', card);
    if (!avatar.style.backgroundImage && fullName) avatar.textContent = initials(fullName);
  }

  // Password change: check, then clear. Passwords are never stored.
  function handlePasswordForm(form) {
    const current = $('#currentPassword', form);
    const next = $('#newPassword', form);
    const confirmField = $('#confirmPassword', form);
    let ok = true;

    [current, next, confirmField].forEach(clearError);
    if (!current.value) { setError(current, 'Enter your current password.'); ok = false; }
    if (next.value.length < 8) {
      setError(next, 'New password must be at least 8 characters.'); ok = false;
    } else if (!/[A-Za-z]/.test(next.value) || !/\d/.test(next.value)) {
      setError(next, 'Use at least one letter and one number.'); ok = false;
    } else if (next.value === current.value) {
      setError(next, 'New password must be different from the current one.'); ok = false;
    }
    if (confirmField.value !== next.value || !confirmField.value) {
      setError(confirmField, 'Passwords do not match.'); ok = false;
    }

    if (!ok) {
      toast('Please fix the highlighted fields.', 'error');
      return;
    }
    form.reset();
    toast('Password updated successfully.');
  }

  function initPageForms() {
    pageForms().forEach((form, index) => {
      restoreForm(form, index);
      const title = $('.card-title', form);
      const name = title ? title.textContent.replace(/^[^\w]+/, '').trim() : 'Settings';

      form.addEventListener('submit', e => {
        e.preventDefault();
        if ($('#newPassword', form)) return handlePasswordForm(form);
        if (!validateForm(form)) return;
        saveForm(form, index);
        updateProfileCard();
        toast(`${name} saved successfully.`);
      });

      // Profile "Cancel" button: go back to the last saved values.
      form.addEventListener('reset', e => {
        if (!$('#firstName', form)) return;
        e.preventDefault();
        $$('.is-invalid', form).forEach(clearError);
        restoreForm(form, index);
        toast('Changes discarded.', 'info');
      });

      // Switches save the moment they are flipped (the Notifications card has no Save button).
      $$('.switch input', form).forEach(sw => {
        sw.addEventListener('change', () => {
          saveForm(form, index);
          toast(`${sw.getAttribute('aria-label')} ${sw.checked ? 'enabled' : 'disabled'}.`, 'info');
        });
      });
    });
    updateProfileCard();
  }

  /* ---------- 13. Avatar upload preview ---------- */

  function showAvatar(avatar, dataUrl) {
    avatar.style.backgroundImage = `url("${dataUrl}")`;
    avatar.style.backgroundSize = 'cover';
    avatar.style.backgroundPosition = 'center';
    avatar.textContent = '';
  }

  function initAvatar() {
    const input = $('#avatar-file');
    const avatar = $('.avatar.xl');
    if (!input || !avatar) return;

    const saved = store.get(`avatar:${PAGE}`, null);
    if (saved) showAvatar(avatar, saved);

    input.addEventListener('change', () => {
      const file = input.files[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        toast('Please choose an image file.', 'error');
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        toast('Image must be smaller than 2 MB.', 'error');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        showAvatar(avatar, reader.result);
        const kept = store.set(`avatar:${PAGE}`, reader.result);
        toast(kept ? 'Avatar updated.' : 'Avatar updated (too large to remember after reload).', kept ? 'success' : 'info');
      };
      reader.readAsDataURL(file);
      input.value = ''; // allow choosing the same file again
    });
  }

  /* ---------- 14. Settings: backup + export ---------- */

  function initSettingsActions() {
    $$('a.btn[href="#"]').forEach(btn => {
      const text = btn.textContent.trim();

      if (text === 'Create Backup') {
        const desc = $('.small.muted', btn.closest('.item'));
        const last = store.get('lastBackup', null);
        if (last && desc) desc.textContent = `Last backup: ${last}`;

        btn.addEventListener('click', e => {
          e.preventDefault();
          if (btn.classList.contains('is-busy')) return;
          btn.classList.add('is-busy');
          btn.textContent = 'Creating…';
          // Simulated: there is no server behind this demo.
          setTimeout(() => {
            const when = new Date().toLocaleString();
            store.set('lastBackup', when);
            if (desc) desc.textContent = `Last backup: ${when}`;
            btn.textContent = text;
            btn.classList.remove('is-busy');
            toast('Backup created successfully.');
          }, 1200);
        });
      }

      if (text === 'Export') {
        btn.addEventListener('click', e => {
          e.preventDefault();
          // Export everything this site has saved in the browser.
          const rows = [['Key', 'Value']];
          for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key.startsWith(PREFIX) && !key.includes('avatar:')) {
              rows.push([key.slice(PREFIX.length), localStorage.getItem(key)]);
            }
          }
          download(`skillforge-data-${today()}.csv`, toCSV(rows));
          toast('Data exported as CSV.');
        });
      }
    });
  }

  /* ---------- 15. Logs export ---------- */

  function initLogsExport() {
    const btn = $$('a.btn[href="#"]').find(b => b.textContent.includes('⬇️ Export'));
    if (!btn) return;

    btn.addEventListener('click', e => {
      e.preventDefault();
      // Find the tab that is currently open.
      const radios = $$('.tabs > input');
      const active = Math.max(0, radios.findIndex(r => r.checked));
      const panel = $$('.tabs > section.tab-panel')[active];
      const tabName = $$('.tab-list label')[active].textContent.trim();

      // One CSV row per visible log entry; one cell per piece of text.
      const rows = $$('.item', panel)
        .filter(item => !item.hidden)
        .map(item => $$('span, p', item)
          .filter(el => !el.children.length)
          .map(el => el.textContent.trim()));

      if (!rows.length) {
        toast('Nothing to export.', 'error');
        return;
      }
      download(`${tabName.toLowerCase().replace(/\s+/g, '-')}-${today()}.csv`, toCSV(rows));
      toast(`${tabName} exported (${rows.length} entries).`);
    });
  }

  /* ---------- 16. Remember the last open tab ---------- */

  function initTabs() {
    $$('.tabs').forEach((tabs, i) => {
      const key = PREFIX + 'tab:' + PAGE + ':' + i;
      const saved = sessionStorage.getItem(key);
      const radio = saved && document.getElementById(saved);
      if (radio) radio.checked = true;
      tabs.addEventListener('change', e => {
        if (e.target.matches('.tabs > input')) sessionStorage.setItem(key, e.target.id);
      });
    });
  }

  /* ---------- 17. Animations ---------- */

  // Progress bars grow from 0 to their width.
  function animateProgress() {
    if (reducedMotion) return;
    const bars = $$('main .progress > span');
    bars.forEach(bar => {
      bar.dataset.width = bar.style.width;
      bar.style.width = '0';
    });
    requestAnimationFrame(() => requestAnimationFrame(() => {
      bars.forEach(bar => {
        bar.classList.add('animate');
        bar.style.width = bar.dataset.width;
      });
    }));
  }

  // Stat numbers count up from 0 (e.g. "68%", "1,234").
  function animateStats() {
    if (reducedMotion) return;
    $$('.stat-value').forEach(el => {
      const match = el.textContent.trim().match(/^([\d,.]+)(.*)$/);
      if (!match) return;
      const target = parseFloat(match[1].replace(/,/g, ''));
      const suffix = match[2];
      const decimals = (match[1].split('.')[1] || '').length;
      const useCommas = match[1].includes(',');
      const start = performance.now();
      const duration = 900;

      const step = now => {
        const t = Math.min(1, (now - start) / duration);
        const value = target * (1 - Math.pow(1 - t, 3)); // ease-out
        const text = useCommas
          ? value.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
          : value.toFixed(decimals);
        el.textContent = text + suffix;
        if (t < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  /* ---------- 18. Start-up ---------- */

  document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    initValidation();
    initModals();
    initModalForms();
    initSearch();
    initDelete();
    initStudentActions();
    initLogin();
    initPageForms();
    initAvatar();
    initSettingsActions();
    initLogsExport();
    initTabs();
    animateProgress();
    animateStats();
  });
})();
