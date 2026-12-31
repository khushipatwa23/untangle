import * as store from '../store.js';
import { help, portrait } from '../components.js';
import { esc, attr, popover, closePopover, toast } from '../ui.js';
import { sortThoughts, TYPE_LABEL } from '../brain.js';
import { ollamaSort } from '../ollama.js';

export const title = 'Sorting';

let draft = null; // { sig, rows, source }
let phase = 'idle';
let running = false;

const sigOf = (list) => list.map((i) => i.id).join(',');

function columns() {
  const goals = store.S().goals.map((g) => [g.id, g.short, 'goal']);
  return [...goals, ['other', 'Other tasks', 'other'], ['habits', 'Habits', 'habits'], ['notes', 'Notes', 'notes'], ['someday', 'Someday', 'someday']];
}

const colName = (id) => ({ delete: 'Let it go', dupe: 'Already have it' }[id] || columns().find((c) => c[0] === id)?.[1] || id);

export function render(ctx) {
  const pending = store.unsorted();
  if (!pending.length && !draft) {
    return `<section class="sort"><div class="paper empty-page">
      <h1 class="h-serif">Nothing to sort. <em>Your head is clear.</em></h1>
      <a class="btn red" href="#/dump">Brain dump</a></div></section>`;
  }
  if (!draft || draft.sig !== sigOf(pending)) { phase = 'sorting'; }

  if (phase === 'sorting') {
    return `<section class="sort sorting">
      <div class="sorting-stage">
        ${portrait('sorting-portrait')}
        <div class="sorting-cards" aria-hidden="true">${pending.slice(0, 6).map((p, i) => `<span class="fly-card" style="--i:${i}">${esc(p.text)}</span>`).join('')}</div>
        <p class="h-serif sorting-text" aria-live="polite">Sorting, <em><span data-progress>1</span> of ${pending.length}</em></p>
        <p class="hint">${store.S().settings.ollama.on ? 'Asking your local model. The built-in sorter takes over if it does not answer.' : 'Future Me is reading every thought. Nothing leaves this device.'}</p>
      </div>
    </section>`;
  }

  const rows = draft.rows;
  const cols = columns();
  const byCol = (id) => rows.filter((r) => r.column === id);
  const letgo = byCol('delete');
  const dupes = byCol('dupe');
  return `
  <section class="sort">
    <header class="view-head">
      ${help('Future Me sorted everything. Check it: tap a card to move it, or drag it into another column. Nothing is saved until you press Save.')}
      <h1 class="h-serif">Sorted for you. <em>Nothing is saved yet.</em></h1>
      <div class="head-actions">
        <button type="button" class="btn ghost" data-act="again">Start over</button>
        <button type="button" class="btn red big" data-act="save">Save ${rows.length}</button>
      </div>
    </header>
    <div class="paper sort-board">
      <div class="bubble"><span class="bubble-face">${portrait('tiny')}</span><span><b>Does it look right?</b> Tap one to change it, or drag it to another column.${draft.source === 'ollama' ? ' <small>(sorted by your local model)</small>' : ''}</span></div>
      <div class="sort-cols" data-hscroll data-scroll="sortcols">
        ${cols.map(([id, name, kind]) => `<div class="sort-col col-${kind}" data-drop="col:${id}">
          <h2 class="sort-head">${esc(name)}</h2>
          <div class="stack-sm">${byCol(id).map((r) => card(r, kind)).join('') || '<p class="soft">—</p>'}</div>
        </div>`).join('')}
      </div>
      <div class="sort-bottom">
        <div class="sort-row" data-drop="col:delete">
          <h3 class="h-label">Let it go ${help('Worries and replays. They are allowed, they are just not tasks. Saving deletes them. Drag one back if it is real.')}</h3>
          <div class="row-cards">${letgo.map((r) => card(r, 'delete')).join('') || '<span class="soft">Nothing to let go of.</span>'}</div>
        </div>
        <div class="sort-row" data-drop="col:dupe">
          <h3 class="h-label">You have it already</h3>
          <div class="row-cards">${dupes.map((r) => `${card(r, 'dupe')}<span class="dupe-of">same as “${esc(r.dupOf)}”</span>`).join('') || '<span class="soft">No repeats.</span>'}</div>
        </div>
      </div>
    </div>
  </section>`;
}

function card(r, kind) {
  const when = [r.day ? 'dated' : '', r.time || ''].filter(Boolean).join(' · ');
  return `<div class="sort-card k-${kind} t-${r.type}" data-drag="row:${r.id}" data-act="row" data-id="${r.id}" role="button" tabindex="0" aria-label="${attr(r.text)}, in ${attr(colName(r.column))}. Press to move.">
    <span class="sc-text">${esc(r.text)}</span>
    ${when ? `<span class="sc-meta">${esc(when)}</span>` : ''}
  </div>`;
}

async function run(ctx) {
  if (running) return;
  running = true;
  const s = store.S();
  const pending = store.unsorted();
  const sig = sigOf(pending);
  const started = Date.now();
  let rows = sortThoughts(pending, { goals: s.goals, items: s.items, habits: s.habits, today: ctx.today });
  let source = 'built-in';
  if (s.settings.ollama.on) {
    try {
      const fromModel = await ollamaSort(pending, s.goals, s.settings.ollama);
      if (fromModel.size) {
        rows = rows.map((r) => (r.column === 'dupe' || !fromModel.has(r.id) ? r : { ...r, column: fromModel.get(r.id) }));
        source = 'ollama';
      }
    } catch {
      toast('Your local model did not answer, so the built-in sorter did it.');
    }
  }
  // A short, honest progress animation (the sorting itself takes milliseconds).
  const total = pending.length;
  const minMs = Math.min(1500, 300 + total * 80);
  await new Promise((resolve) => {
    const tick = () => {
      const k = Math.min(total, Math.max(1, Math.round(((Date.now() - started) / minMs) * total)));
      const el = document.querySelector('[data-progress]');
      if (el) el.textContent = String(k);
      if (Date.now() - started >= minMs) resolve(); else requestAnimationFrame(tick);
    };
    tick();
  });
  draft = { sig, rows, source };
  phase = 'ready';
  running = false;
  if (location.hash.startsWith('#/sort')) ctx.rerender();
}

function moveRow(id, column, ctx) {
  const r = draft?.rows.find((x) => x.id === id);
  if (!r) return;
  r.column = column;
  if (column !== 'dupe') r.dupOf = null;
  if (['other'].includes(column) || store.goalById(column)) {
    if (!['task', 'event', 'idea'].includes(r.type)) r.type = 'task';
  }
  ctx.rerender();
}

function openRowMenu(el, ctx) {
  const id = el.dataset.id;
  const r = draft.rows.find((x) => x.id === id);
  const opts = [...columns().map(([cid, name]) => [cid, name]), ['delete', 'Let it go (delete)']];
  popover(el, `<div class="menu">
    <p class="menu-label">Move “${esc(r.text)}” to</p>
    ${opts.map(([cid, name]) => `<button type="button" class="pick-item ${r.column === cid ? 'on' : ''}" data-col="${cid}">${esc(name)}</button>`).join('')}
    <p class="hint">${esc(TYPE_LABEL[r.type] || '')}: ${esc(r.why || '')}</p>
  </div>`, {
    onMount: (pop) => pop.addEventListener('click', (e) => {
      const b = e.target.closest('[data-col]');
      if (!b) return;
      closePopover();
      moveRow(id, b.dataset.col, ctx);
    }),
  });
}

export function mount(root, ctx) {
  if (phase === 'sorting') run(ctx);
}

export const act = {
  row(el, e, ctx) { openRowMenu(el, ctx); },
  again(el, e, ctx) { draft = null; phase = 'sorting'; ctx.rerender(); },
  save(el, e, ctx) {
    const rows = draft.rows;
    const n = rows.length;
    draft = null; // clear first: the commit below re-renders this view
    phase = 'idle';
    store.commitSort(rows);
    toast(`Saved. ${n} ${n === 1 ? 'thought' : 'thoughts'} sorted.`, { action: 'Undo', onAction: store.undo });
    ctx.go('season');
  },
};

export function key(e, ctx) {
  const card = e.target.closest?.('.sort-card');
  if (card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openRowMenu(card, ctx); return true; }
  return false;
}

export function drop(d, z, info, ctx) {
  if (d.kind !== 'row' || z.kind !== 'col') return false;
  moveRow(d.id, z.value, ctx);
  return true;
}

export function leave() {
  if (phase === 'sorting') { draft = null; phase = 'idle'; }
}
