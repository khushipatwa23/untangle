// Small UI toolkit: escaping, toasts, modals, popovers, drag and drop, files.

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const attr = esc;
export const cx = (...xs) => xs.filter(Boolean).join(' ');

/* -------------------------------------------------------------- toast */

let toastEl = null;
let toastTimer = null;
export function toast(msg, { action, onAction, ms = 4200 } = {}) {
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.className = 'toast';
    toastEl.setAttribute('role', 'status');
    toastEl.setAttribute('aria-live', 'polite');
    document.body.append(toastEl);
  }
  toastEl.innerHTML = `<span>${esc(msg)}</span>${action ? `<button type="button">${esc(action)}</button>` : ''}`;
  toastEl.classList.add('show');
  if (action) toastEl.querySelector('button').onclick = () => { onAction?.(); hide(); };
  clearTimeout(toastTimer);
  const hide = () => toastEl.classList.remove('show');
  toastTimer = setTimeout(hide, ms);
}

/* -------------------------------------------------------------- modal */

export function modal({ title = '', body = '', wide = false, onMount, onClose } = {}) {
  const prev = document.activeElement;
  const wrap = document.createElement('div');
  wrap.className = 'modal-wrap';
  wrap.innerHTML = `
    <div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${attr(title)}">
      <header class="modal-head"><h2>${title}</h2><button type="button" class="icon-btn" data-close aria-label="Close">✕</button></header>
      <div class="modal-body">${body}</div>
    </div>`;
  document.body.append(wrap);
  requestAnimationFrame(() => wrap.classList.add('show'));
  const close = () => {
    wrap.classList.remove('show');
    document.removeEventListener('keydown', onKey, true);
    setTimeout(() => wrap.remove(), 160);
    onClose?.();
    prev?.focus?.();
  };
  const onKey = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
    if (e.key === 'Tab') trapFocus(wrap, e);
  };
  document.addEventListener('keydown', onKey, true);
  wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) close(); });
  wrap.querySelector('[data-close]').onclick = close;
  onMount?.(wrap.querySelector('.modal'), close);
  const f = wrap.querySelector('[autofocus], input, textarea, select, button:not([data-close])');
  setTimeout(() => f?.focus(), 30);
  return close;
}

function trapFocus(root, e) {
  const els = [...root.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled && x.offsetParent !== null);
  if (!els.length) return;
  const first = els[0];
  const last = els[els.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}

export function confirmBox(message, { yes = 'Yes', no = 'Cancel', danger = false } = {}) {
  return new Promise((resolve) => {
    let answered = false;
    const close = modal({
      title: 'Are you sure?',
      body: `<p class="modal-text">${esc(message)}</p>
        <div class="modal-actions"><button type="button" class="btn ghost" data-no>${esc(no)}</button>
        <button type="button" class="btn ${danger ? 'danger' : 'red'}" data-yes>${esc(yes)}</button></div>`,
      onMount: (m, c) => {
        m.querySelector('[data-yes]').onclick = () => { answered = true; resolve(true); c(); };
        m.querySelector('[data-no]').onclick = () => { answered = true; resolve(false); c(); };
      },
      onClose: () => { if (!answered) resolve(false); },
    });
    return close;
  });
}

/* ------------------------------------------------------------ popover */

let popEl = null;
let popCleanup = null;
export function closePopover() {
  if (popEl) { popEl.remove(); popEl = null; }
  popCleanup?.();
  popCleanup = null;
}

/** Open a small floating panel next to an element. */
export function popover(anchor, html, { onMount, className = '' } = {}) {
  closePopover();
  const el = document.createElement('div');
  el.className = `popover ${className}`;
  el.innerHTML = html;
  document.body.append(el);
  popEl = el;
  const r = anchor.getBoundingClientRect();
  const pw = el.offsetWidth;
  const ph = el.offsetHeight;
  let left = Math.min(Math.max(8, r.left), window.innerWidth - pw - 8);
  let top = r.bottom + 6;
  if (top + ph > window.innerHeight - 8) top = Math.max(8, r.top - ph - 6);
  el.style.left = `${left}px`;
  el.style.top = `${top}px`;
  const onDown = (e) => { if (!el.contains(e.target) && !anchor.contains(e.target)) closePopover(); };
  const onKey = (e) => { if (e.key === 'Escape') { closePopover(); anchor.focus?.(); } };
  setTimeout(() => document.addEventListener('pointerdown', onDown, true), 0);
  document.addEventListener('keydown', onKey);
  window.addEventListener('resize', closePopover, { once: true });
  popCleanup = () => {
    document.removeEventListener('pointerdown', onDown, true);
    document.removeEventListener('keydown', onKey);
  };
  onMount?.(el);
  return el;
}

/* ------------------------------------------------------- drag & drop */

/**
 * Pointer-based drag and drop that works with mouse and touch.
 * Draggables:  data-drag="kind:id"
 * Drop zones:  data-drop="kind:value"
 * Touch needs a short press before the drag starts, so scrolling still works.
 */
export function initDrag(root, { onDrop }) {
  let pending = null;
  let drag = null;

  const blockScroll = (e) => { if (drag) e.preventDefault(); };

  root.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const el = e.target.closest('[data-drag]');
    // The card's text is a button (tap to edit) but must still be draggable; only real controls opt out.
    if (!el || e.target.closest('input, textarea, select, a, label, .ck, .icon-btn, .btn, [contenteditable="true"], [data-nodrag]')) return;
    pending = { el, x: e.clientX, y: e.clientY, id: e.pointerId, touch: e.pointerType !== 'mouse', armed: e.pointerType === 'mouse' };
    if (pending.touch) {
      pending.timer = setTimeout(() => {
        if (!pending) return;
        pending.armed = true;
        start(e.clientX, e.clientY);
        navigator.vibrate?.(8);
      }, 260);
    }
  });

  function start(x, y) {
    const { el } = pending;
    const r = el.getBoundingClientRect();
    const ghost = el.cloneNode(true);
    ghost.classList.add('drag-ghost');
    ghost.style.width = `${r.width}px`;
    ghost.style.left = `${r.left}px`;
    ghost.style.top = `${r.top}px`;
    document.body.append(ghost);
    el.classList.add('drag-src');
    document.body.classList.add('is-dragging');
    drag = { el, ghost, dx: x - r.left, dy: y - r.top, value: el.dataset.drag, over: null };
    document.addEventListener('touchmove', blockScroll, { passive: false });
  }

  window.addEventListener('pointermove', (e) => {
    if (pending && !drag) {
      const dist = Math.hypot(e.clientX - pending.x, e.clientY - pending.y);
      if (pending.touch && !pending.armed) {
        if (dist > 8) { clearTimeout(pending.timer); pending = null; }
        return;
      }
      if (dist > 6) start(e.clientX, e.clientY);
    }
    if (!drag) return;
    drag.ghost.style.left = `${e.clientX - drag.dx}px`;
    drag.ghost.style.top = `${e.clientY - drag.dy}px`;
    const under = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-drop]');
    if (under !== drag.over) {
      drag.over?.classList.remove('drop-over');
      under?.classList.add('drop-over');
      drag.over = under;
    }
    edgeScroll(e.clientX, e.clientY);
  });

  const finish = (e, cancelled) => {
    if (pending?.timer) clearTimeout(pending.timer);
    if (drag) {
      const { el, ghost, over, value } = drag;
      ghost.remove();
      el.classList.remove('drag-src');
      over?.classList.remove('drop-over');
      document.body.classList.remove('is-dragging');
      document.removeEventListener('touchmove', blockScroll);
      // swallow the click that follows a drag
      const swallow = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
      window.addEventListener('click', swallow, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 50);
      drag = null;
      if (!cancelled && over) {
        const [dk, ...dv] = value.split(':');
        const [zk, ...zv] = over.dataset.drop.split(':');
        onDrop({ kind: dk, id: dv.join(':') }, { kind: zk, value: zv.join(':'), el: over }, { x: e.clientX, y: e.clientY });
      }
    }
    pending = null;
  };
  window.addEventListener('pointerup', (e) => finish(e, false));
  window.addEventListener('pointercancel', (e) => finish(e, true));
}

function edgeScroll(x, y) {
  const zone = 60;
  if (y < zone) window.scrollBy(0, -12);
  else if (y > window.innerHeight - zone - 80) window.scrollBy(0, 12);
  const sc = document.elementFromPoint(x, y)?.closest('[data-hscroll]');
  if (sc) {
    const r = sc.getBoundingClientRect();
    if (x < r.left + zone) sc.scrollLeft -= 14;
    else if (x > r.right - zone) sc.scrollLeft += 14;
  }
}

/* -------------------------------------------------------------- files */

export function download(name, text, type = 'application/json') {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

export function pickFile(accept) {
  return new Promise((resolve) => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = accept;
    inp.onchange = () => resolve(inp.files?.[0] || null);
    inp.click();
  });
}

/* ---------------------------------------------------- deterministic */

export function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function rng(seed) {
  let x = seed || 1;
  return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 100000) / 100000; };
}
