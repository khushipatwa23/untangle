import * as store from '../store.js';
import { help, portrait } from '../components.js';
import { esc, toast } from '../ui.js';
import { sortThoughts, splitThought, TYPE_LABEL } from '../brain.js';

export const title = 'Inbox';

const skipped = new Set(); // insertion order = order they were skipped
let editing = false;

function queue() {
  const all = store.unsorted();
  const fresh = all.filter((i) => !skipped.has(i.id));
  const later = [...skipped].map((id) => all.find((i) => i.id === id)).filter(Boolean);
  return [...fresh, ...later];
}

function folders() {
  const s = store.S();
  return [
    ...s.goals.map((g) => ({ id: g.id, name: g.short, sub: 'goal', cls: 'f-goal' })),
    { id: 'other', name: 'Other tasks', sub: 'to do', cls: 'f-other' },
    { id: 'habits', name: 'Habits', sub: 'repeat', cls: 'f-habit' },
    { id: 'notes', name: 'Notes', sub: 'keep', cls: 'f-note' },
    { id: 'someday', name: 'Someday', sub: 'not now', cls: 'f-someday' },
    { id: 'delete', name: 'Delete', sub: 'let it go', cls: 'f-delete' },
  ];
}

function guessFor(cur, ctx) {
  const s = ctx.s;
  return sortThoughts([cur], { goals: s.goals, items: s.items, habits: s.habits, today: ctx.today })[0];
}

export function render(ctx) {
  const q = queue();
  const side = (extra = '') => `<div class="inbox-side"><h1 class="inbox-title"><span>IN</span><em>box</em></h1>${portrait('inbox-portrait')}${extra}</div>`;
  if (!q.length) {
    return `<section class="inbox">
      ${side()}
      <div class="paper inbox-card empty-page">
        <p class="h-serif">Inbox zero. <em>Nothing left to sort.</em></p>
        <div class="row"><a class="btn red" href="#/today">Go to today</a><a class="btn ghost" href="#/dump">Brain dump</a></div>
      </div>
    </section>`;
  }
  const cur = q[0];
  const guess = guessFor(cur, ctx);
  const fs = folders();
  const total = q.length;
  return `
  <section class="inbox">
    ${side(`<p class="inbox-left">${total} to go</p>`)}
    <div class="paper inbox-card">
      <header class="view-head">
        ${help('One thought at a time. Tap the folder it belongs in, or press its number. E edits, S splits, N skips, Delete lets it go.')}
        <h2 class="h-serif sm">Where does it <em>belong?</em></h2>
        <span class="hint">Thought 1 of ${total}${skipped.has(cur.id) ? ' · skipped before' : ''}</span>
      </header>
      ${editing
        ? `<form class="inbox-edit" data-form="edit" autocomplete="off"><textarea name="text" class="field inbox-text-edit" data-key="inbox-edit" rows="2" aria-label="Edit thought">${esc(cur.text)}</textarea><button class="btn red sm">Save</button></form>`
        : `<p class="inbox-thought">${esc(cur.text)}</p>`}
      <div class="inbox-tools">
        <button type="button" class="link" data-act="edit">Edit <kbd>E</kbd></button>
        <button type="button" class="link" data-act="split">Split <kbd>S</kbd></button>
        <button type="button" class="link" data-act="skip">Not now <kbd>N</kbd></button>
      </div>
      <p class="guess"><span class="fm-who">Future Me thinks</span> <b>${esc(colLabel(guess.column))}</b> <span class="hint">· ${esc(TYPE_LABEL[guess.type] || '')}: ${esc(guess.why)}</span></p>
      <div class="folders" role="group" aria-label="Folders">
        ${fs.map((f, i) => `<button type="button" class="folder ${f.cls} ${guess.column === f.id || (guess.column === 'dupe' && f.id === 'delete') ? 'is-guess' : ''}" data-act="file" data-col="${f.id}" aria-keyshortcuts="${i + 1}">
          <span class="folder-ico" aria-hidden="true"></span>
          <span class="folder-n">${i + 1}</span>
          <span class="folder-name">${esc(f.name)}</span>
          <span class="folder-sub">${esc(f.sub)}</span>
        </button>`).join('')}
      </div>
      ${total > 1 ? `<p class="hint">Faster with many? <a href="#/sort">Let Future Me sort all ${total}</a> and just check the result.</p>` : ''}
    </div>
  </section>`;
}

function colLabel(col) {
  if (col === 'dupe') return 'Delete (you have it already)';
  return folders().find((f) => f.id === col)?.name || col;
}

function file(col, ctx) {
  const cur = queue()[0];
  if (!cur) return;
  const guess = guessFor(cur, ctx);
  skipped.delete(cur.id);
  editing = false;
  store.fileThought(cur.id, col, { type: guess.type });
  toast(`Filed in ${colLabel(col)}`, { action: 'Undo', onAction: store.undo, ms: 2500 });
}

export const act = {
  file(el, e, ctx) { file(el.dataset.col, ctx); },
  edit(el, e, ctx) {
    editing = true;
    ctx.rerender();
    document.querySelector('.inbox-text-edit')?.focus();
  },
  skip(el, e, ctx) {
    const cur = queue()[0];
    if (cur) { skipped.delete(cur.id); skipped.add(cur.id); }
    editing = false;
    ctx.rerender();
  },
  split() {
    const cur = queue()[0];
    if (!cur) return;
    const parts = splitThought(cur.text);
    if (parts.length < 2) { toast('Nothing to split. Try “and” or commas.'); return; }
    store.commit((st) => { st.items = st.items.filter((i) => i.id !== cur.id); });
    store.addThoughts(parts);
    toast(`Split into ${parts.length}.`);
  },
};

export const forms = {
  edit(form, data, ctx) {
    const cur = queue()[0];
    const v = String(data.text || '').trim();
    editing = false;
    if (cur && v) store.updateItem(cur.id, { text: v });
    else ctx.rerender();
  },
};

export function key(e, ctx) {
  if (e.target.closest?.('input, textarea, select') || e.metaKey || e.ctrlKey || e.altKey) return false;
  const fs = folders();
  const n = Number(e.key);
  if (n >= 1 && n <= fs.length) { e.preventDefault(); file(fs[n - 1].id, ctx); return true; }
  const k = e.key.toLowerCase();
  if (k === 'e') { e.preventDefault(); act.edit(null, e, ctx); return true; }
  if (k === 's') { e.preventDefault(); act.split(); return true; }
  if (k === 'n' || e.key === 'ArrowRight') { e.preventDefault(); act.skip(null, e, ctx); return true; }
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); file('delete', ctx); return true; }
  return false;
}

export function leave() { editing = false; }
