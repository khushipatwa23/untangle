// Pieces shared by several views.

import * as store from './store.js';
import { esc, attr, cx, popover, closePopover, modal, toast } from './ui.js';
import { ICON } from './art.js';
import { addDays, fmtShort, diffDays, todayISO, startOfWeek } from './dates.js';
import { mediaCache } from './media.js';
import { TYPE_LABEL } from './brain.js';

/* ---------------------------------------------------------- portrait */

export function portrait(cls = '') {
  const src = mediaCache.get('portrait') || mediaCache.get('_default') || '';
  const mine = mediaCache.has('portrait');
  return `<figure class="portrait ${cls} ${mine ? 'is-mine' : 'is-default'}">
    ${src ? `<img src="${src}" alt="${mine ? 'Your portrait' : ''}" draggable="false">` : ''}
    ${mine ? '' : '<a class="portrait-cta" href="#/settings/you">Add your photo</a>'}
  </figure>`;
}

export const help = (text) => `<button type="button" class="help" data-act="help" data-help="${attr(text)}" aria-label="What is this?">?</button>`;

/* ------------------------------------------------------- done stamp */

let stamped = { id: null, at: 0 };
export const stamp = (id) => { stamped = { id, at: Date.now() }; };
const isStamped = (id) => stamped.id === id && Date.now() - stamped.at < 1400;

/* ------------------------------------------------------------- pill */

export function goalShort(id) {
  return store.goalById(id)?.short || '';
}

/**
 * A task as a coloured pill.
 * opts: tone (fallback colour), meta: array of 'time'|'day'|'goal', draggable, compact
 */
export function pill(it, opts = {}) {
  const tone = it.flag || opts.tone || 'plain';
  const meta = [];
  const t = todayISO();
  for (const m of opts.meta || []) {
    if (m === 'time' && it.time) meta.push(`<span class="chip-time">${ICON.clock}${esc(it.time)}</span>`);
    if (m === 'day' && it.day) {
      const d = diffDays(t, it.day);
      const label = d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : d === -1 ? 'Yesterday' : fmtShort(it.day);
      meta.push(`<span class="${d < 0 && !it.done ? 'chip-late' : ''}">${label}</span>`);
    }
    if (m === 'goal' && it.goalId) meta.push(`<span>${esc(goalShort(it.goalId))}</span>`);
  }
  if (it.type === 'idea' || it.type === 'note' || it.type === 'someday') {
    return `<div class="${cx('thought-card', `t-${it.type}`, opts.compact && 'compact')}" data-drag="item:${it.id}" data-id="${it.id}">
      <button type="button" class="thought-text" data-act="item-menu" data-id="${it.id}">${esc(it.text)}</button>
      ${meta.length ? `<span class="pill-meta">${meta.join('<i>·</i>')}</span>` : ''}
    </div>`;
  }
  return `<div class="${cx('pill', `pill-${tone}`, it.done && 'is-done', opts.compact && 'compact', it.type === 'event' && 'is-event')}" ${opts.draggable === false ? '' : `data-drag="item:${it.id}"`} data-id="${it.id}">
    <button type="button" class="ck" data-act="toggle" data-id="${it.id}" aria-pressed="${it.done}" aria-label="${it.done ? 'Mark not done' : 'Mark done'}: ${attr(it.text)}">${ICON.check}</button>
    <button type="button" class="pill-text" data-act="item-menu" data-id="${it.id}">${esc(it.text)}</button>
    ${meta.length ? `<span class="pill-meta">${meta.join('<i>·</i>')}</span>` : ''}
    ${isStamped(it.id) ? '<span class="done-stamp" aria-hidden="true">DONE</span>' : ''}
  </div>`;
}

/* ----------------------------------------------------------- habits */

export function habitCard(h, day = todayISO()) {
  const on = !!h.log[day];
  const days = Array.from({ length: 14 }, (_, i) => addDays(day, i - 13));
  const n = days.filter((d) => h.log[d]).length;
  const st = store.streak(h, day);
  return `<div class="habit ${on ? 'is-on' : ''}">
    <button type="button" class="ck ck-sq" data-act="habit" data-id="${h.id}" data-day="${day}" aria-pressed="${on}" aria-label="${attr(h.text)}">${ICON.check}</button>
    <div class="habit-body">
      <span class="habit-name">${esc(h.text)}</span>
      <span class="habit-sub">${st > 1 ? `${st} days in a row` : `${n} of 14 days`}</span>
    </div>
    <span class="dots" role="img" aria-label="Done on ${n} of the last 14 days">${days.map((d) => `<i class="${h.log[d] ? 'on' : ''} ${d === day ? 'now' : ''}"></i>`).join('')}</span>
    <button type="button" class="icon-btn subtle" data-act="habit-menu" data-id="${h.id}" aria-label="Edit habit">${ICON.more}</button>
  </div>`;
}

export function openHabitMenu(id, anchor) {
  const h = store.habitById(id);
  if (!h) return;
  popover(anchor, `<div class="menu">
      <label class="menu-label" for="hm-text">Habit</label>
      <input id="hm-text" class="field" value="${attr(h.text)}">
      <div class="menu-row"><span class="menu-label">Goal</span>${goalSelect(h.goalId, 'hm-goal')}</div>
      <div class="menu-foot"><button type="button" class="btn ghost sm" data-x="archive">${ICON.trash} Remove habit</button></div>
    </div>`, {
    onMount: (el) => {
      const t = el.querySelector('#hm-text');
      t.onchange = () => { const v = t.value.trim(); if (v) store.commit(() => { h.text = v; }); };
      t.onkeydown = (e) => { if (e.key === 'Enter') { t.blur(); closePopover(); } };
      el.querySelector('#hm-goal').onchange = (e) => store.commit(() => { h.goalId = e.target.value || null; });
      el.querySelector('[data-x="archive"]').onclick = () => {
        store.commit(() => { h.archived = true; });
        closePopover();
        toast('Habit removed', { action: 'Undo', onAction: store.undo });
      };
      t.focus();
    },
  });
}

/* --------------------------------------------------------- goal bits */

export function goalSelect(value, id) {
  return `<select id="${id}" class="field sm">
    <option value="">No goal</option>
    ${store.S().goals.map((g) => `<option value="${g.id}" ${g.id === value ? 'selected' : ''}>${esc(g.short)}</option>`).join('')}
  </select>`;
}

const fmtNum = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
export { fmtNum };

export function openMetric(goalId) {
  const g = store.goalById(goalId);
  if (!g) return;
  const step = g.target >= 2000 ? [10, 50, 100] : g.target >= 200 ? [5, 10, 50] : g.target >= 30 ? [1, 5, 10] : [1, 2, 5];
  modal({
    title: `Log progress · <em>${esc(g.short)}</em>`,
    body: `<p class="modal-text">${esc(g.title)}</p>
      <div class="metric-edit">
        <button type="button" class="btn ghost" data-d="-${step[0]}">−${step[0]}</button>
        <input type="number" class="field big-num" id="mv" value="${attr(g.current || 0)}" step="any" aria-label="Current total">
        ${step.map((s) => `<button type="button" class="btn ghost" data-d="${s}">+${s}</button>`).join('')}
      </div>
      <p class="hint">of ${fmtNum(g.target)} ${esc(g.unit || '')}. Type the new total or tap to add.</p>
      <div class="modal-actions"><button type="button" class="btn red" data-save>Save</button></div>`,
    onMount: (m, close) => {
      const inp = m.querySelector('#mv');
      m.querySelectorAll('[data-d]').forEach((b) => { b.onclick = () => { inp.value = Math.max(0, Number(inp.value || 0) + Number(b.dataset.d)); }; });
      const save = () => {
        const v = Number(inp.value);
        if (!Number.isFinite(v)) return;
        const before = Number(g.current || 0);
        store.updateGoal(g.id, { current: v });
        close();
        if (g.target && before < g.target && v >= g.target) toast(`${g.short}. You did it. Case closed.`);
      };
      m.querySelector('[data-save]').onclick = save;
      inp.onkeydown = (e) => { if (e.key === 'Enter') save(); };
      inp.select();
    },
  });
}

export function metricBlock(g) {
  if (g.target == null) return '';
  const pct = Math.min(100, Math.round((Number(g.current || 0) / g.target) * 100));
  return `<div class="metric">
    <button type="button" class="metric-num" data-act="metric" data-id="${g.id}" aria-label="Log progress for ${attr(g.short)}">${fmtNum(g.current || 0)}</button>
    <div class="metric-of"><span>of ${esc(g.short)}</span><span class="bar" aria-hidden="true"><i style="width:${pct}%"></i></span></div>
  </div>`;
}

/* ------------------------------------------------------- item editor */

const KINDS = ['task', 'event', 'idea', 'note', 'someday'];

export function openItemMenu(id, anchor) {
  const it = store.itemById(id);
  if (!it) return;
  const t = todayISO();
  const seg = (name, opts, cur) => `<div class="seg" role="group" aria-label="${name}">${opts.map(([v, label]) => `<button type="button" class="${String(cur ?? '') === String(v) ? 'on' : ''}" data-set="${name}" data-v="${attr(v)}">${label}</button>`).join('')}</div>`;
  const doable = it.type === 'task' || it.type === 'event';
  popover(anchor, `<div class="menu" data-item="${it.id}">
      <textarea class="field menu-text" rows="2" aria-label="Text">${esc(it.text)}</textarea>
      ${doable ? `<div class="menu-row"><span class="menu-label">Colour</span>
        <div class="swatches">${[['', 'None'], ['red', 'Red'], ['yellow', 'Yellow'], ['pink', 'Pink']].map(([v, n]) => `<button type="button" class="sw sw-${v || 'none'} ${(it.flag || '') === v ? 'on' : ''}" data-set="flag" data-v="${v}" aria-label="${n}"></button>`).join('')}</div></div>
      <div class="menu-row"><span class="menu-label">When</span>
        ${seg('day', [[t, 'Today'], [addDays(t, 1), 'Tomorrow'], [addDays(startOfWeek(t), 7), 'Next week'], ['', 'No day']], it.day || '')}
      </div>
      <div class="menu-row"><span class="menu-label"></span><input type="date" class="field sm" data-in="day" value="${attr(it.day || '')}" aria-label="Pick a day">
        <input type="time" class="field sm" data-in="time" value="${attr(it.time || '')}" step="900" aria-label="Time">
        ${it.time ? `<button type="button" class="link" data-set="time" data-v="">clear time</button>` : ''}</div>
      <div class="menu-row"><span class="menu-label">List</span>${seg('lane', [['week', 'This week'], ['next', 'Next'], ['later', 'Later']], it.lane)}</div>` : ''}
      <div class="menu-row"><span class="menu-label">Goal</span>${goalSelect(it.goalId, 'im-goal')}</div>
      <div class="menu-row"><span class="menu-label">Kind</span>${seg('type', KINDS.map((k) => [k, TYPE_LABEL[k]]), it.type)}</div>
      ${it.done ? `<label class="menu-label" for="im-proof">What happened? <small>(goes in Case Files)</small></label>
        <textarea id="im-proof" class="field" rows="2" placeholder="Sold 3 boxes, got a reply, finally did it…">${esc(it.proof?.note || '')}</textarea>` : ''}
      <div class="menu-foot">
        ${doable ? `<button type="button" class="btn sm ${it.done ? 'ghost' : 'red'}" data-x="done">${it.done ? 'Not done' : `${ICON.check} Done`}</button>` : ''}
        <button type="button" class="btn ghost sm" data-x="delete">${ICON.trash} Delete</button>
      </div>
    </div>`, {
    className: 'item-pop',
    onMount: (el) => {
      const ta = el.querySelector('.menu-text');
      const saveText = () => { const v = ta.value.trim(); if (v && v !== it.text) store.updateItem(it.id, { text: v }); };
      ta.onblur = saveText;
      ta.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); saveText(); closePopover(); } };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-set]');
        if (b) {
          const key = b.dataset.set;
          const v = b.dataset.v || null;
          const patch = { [key]: v };
          if (key === 'day' && v && it.lane !== 'week' && diffDays(t, v) < 7) patch.lane = 'week';
          if (key === 'type') patch.lane = ['idea', 'note', 'someday'].includes(v) ? 'later' : it.lane;
          store.updateItem(it.id, patch);
          openItemMenu(it.id, anchor.isConnected ? anchor : document.querySelector(`[data-id="${it.id}"] [data-act="item-menu"]`) || document.body);
          return;
        }
        const x = e.target.closest('[data-x]');
        if (x?.dataset.x === 'done') {
          const nowDone = store.toggleDone(it.id);
          if (nowDone) stamp(it.id);
          closePopover();
        }
        if (x?.dataset.x === 'delete') {
          store.trashItem(it.id);
          closePopover();
          toast('Deleted', { action: 'Undo', onAction: store.undo });
        }
      });
      el.querySelectorAll('[data-in]').forEach((inp) => {
        inp.onchange = () => {
          const patch = { [inp.dataset.in]: inp.value || null };
          if (inp.dataset.in === 'day' && inp.value && diffDays(t, inp.value) < 7) patch.lane = 'week';
          if (inp.dataset.in === 'time' && inp.value && !it.day) patch.day = t;
          store.updateItem(it.id, patch);
        };
      });
      el.querySelector('#im-goal').onchange = (e) => store.updateItem(it.id, { goalId: e.target.value || null });
      const proof = el.querySelector('#im-proof');
      if (proof) proof.onchange = () => store.updateItem(it.id, { proof: { ...(it.proof || {}), note: proof.value.trim() } });
    },
  });
}

/* ------------------------------------------------------- quick add */

export function addForm(name, placeholder, extra = '', key = name) {
  return `<form class="add-form" data-form="${name}" ${extra} autocomplete="off">
    <span class="add-plus" aria-hidden="true">${ICON.plus}</span>
    <input name="text" class="add-input" placeholder="${attr(placeholder)}" data-key="${attr(key)}" aria-label="${attr(placeholder)}" maxlength="240">
  </form>`;
}

export function emptyNote(text, cta = '') {
  return `<div class="empty"><p>${text}</p>${cta}</div>`;
}
