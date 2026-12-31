import * as store from '../store.js';
import { pill, help, portrait } from '../components.js';
import { esc, toast } from '../ui.js';
import { splitBlob, TYPE_LABEL } from '../brain.js';

export const title = 'Brain Dump';

let filter = 'all';
let layout = null;
const MAX_NODES = 20;

const FILTERS = [
  ['all', 'All'],
  ['sort', 'To sort'],
  ['task', 'Tasks'],
  ['idea', 'Ideas'],
  ['note', 'Notes'],
  ['someday', 'Someday'],
];

function matches(i, f) {
  if (f === 'all') return true;
  if (f === 'sort') return !i.sorted;
  if (f === 'task') return i.sorted && (i.type === 'task' || i.type === 'event');
  return i.sorted && i.type === f;
}

export function render(ctx) {
  const live = store.live().filter((i) => !i.done);
  const unsorted = store.unsorted();
  const counts = Object.fromEntries(FILTERS.map(([k]) => [k, live.filter((i) => matches(i, k)).length]));
  const mode = layout || (window.innerWidth < 760 ? 'list' : 'mess');
  const visible = live.filter((i) => matches(i, filter))
    .sort((a, b) => (a.sorted - b.sorted) || b.createdAt.localeCompare(a.createdAt));

  return `
  <section class="dump">
    <header class="view-head">
      ${help('Empty your head here, in any order. One thought per line, or paste a whole list at once. Nothing has to be sorted now; Future Me sorts it for you when you are ready.')}
      <h1 class="h-serif">What is on <em>your mind?</em></h1>
      <div class="head-actions">
        <div class="seg" role="group" aria-label="Layout">
          <button type="button" class="${mode === 'mess' ? 'on' : ''}" data-act="layout" data-v="mess">Mess</button>
          <button type="button" class="${mode === 'list' ? 'on' : ''}" data-act="layout" data-v="list">List</button>
        </div>
      </div>
    </header>

    <form class="dump-input paper" data-form="dump" autocomplete="off">
      <textarea name="text" rows="1" data-key="dump" placeholder="Type a thought, press Enter" aria-label="A thought"></textarea>
      <button class="btn red">Add</button>
    </form>

    <div class="dump-bar">
      <div class="chips" role="group" aria-label="Show">
        ${FILTERS.map(([k, l]) => `<button type="button" class="chip ${filter === k ? 'on' : ''}" data-act="filter" data-v="${k}" aria-pressed="${filter === k}">${l} <b>${counts[k]}</b></button>`).join('')}
      </div>
      ${unsorted.length ? `<div class="dump-cta">
        <a class="btn ghost" href="#/inbox">One by one</a>
        <a class="btn red" href="#/sort">Sort ${unsorted.length} ${unsorted.length === 1 ? 'thought' : 'thoughts'}</a>
      </div>` : ''}
    </div>

    ${visible.length ? (mode === 'mess' ? mess(visible) : list(visible)) : `<div class="paper empty-page"><p class="h-serif sm">Nothing here. <em>Lucky you.</em></p></div>`}

  </section>`;
}

function node(i) {
  if (!i.sorted) {
    return `<div class="thought-card t-raw" data-id="${i.id}"><span class="new-dot" title="Not sorted yet"></span><button type="button" class="thought-text" data-act="item-menu" data-id="${i.id}">${esc(i.text)}</button></div>`;
  }
  return pill(i, { tone: i.goalId ? 'red' : 'yellow', compact: true, draggable: false });
}

function mess(items) {
  const shown = items.slice(0, MAX_NODES);
  const sides = [[], []];
  shown.forEach((it, idx) => sides[idx % 2].push(it));
  const nodes = [];
  sides.forEach((arr, side) => {
    const m = arr.length;
    arr.forEach((it, k) => {
      // Each node gets its own row on its side, so nothing overlaps; x follows an ellipse.
      const y = m === 1 ? 50 : 8 + (k / (m - 1)) * 84;
      const dy = (y - 50) / 50;
      const spread = Math.sqrt(Math.max(0, 1 - dy * dy * 0.8));
      const ring = k % 2 ? 1 : 0.78;
      const dx = 13 + 15 * spread * ring;
      nodes.push({ it, x: side === 0 ? 50 + dx : 50 - dx, y, side });
    });
  });
  const lines = nodes.map(({ x, y, side }) => {
    const cx0 = side === 0 ? 60 : 40;
    const cy0 = 50 + (y - 50) * 0.3;
    const midX = (x + cx0) / 2;
    return `<path d="M${x.toFixed(1)} ${y.toFixed(1)} Q ${midX.toFixed(1)} ${y.toFixed(1)} ${cx0} ${cy0.toFixed(1)}"/>`;
  }).join('');
  return `<div class="mindmap paper" aria-label="Your thoughts">
    <svg class="mm-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>
    <div class="mm-center">${portrait('mm-portrait')}</div>
    ${nodes.map(({ it, x, y, side }) => `<div class="mm-node ${side === 0 ? 'right' : 'left'}" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%">${node(it)}</div>`).join('')}
    ${items.length > shown.length ? `<button type="button" class="mm-more chip" data-act="layout" data-v="list">+${items.length - shown.length} more in the list</button>` : ''}
  </div>`;
}

function list(items) {
  return `<div class="dump-list paper">${items.map((i) => `<div class="dl-row">${node(i)}<span class="dl-where">${i.sorted ? esc(store.goalById(i.goalId)?.short || TYPE_LABEL[i.type] || '') : 'to sort'}</span></div>`).join('')}</div>`;
}

export const act = {
  filter(el, e, ctx) { filter = el.dataset.v; ctx.rerender(); },
  layout(el, e, ctx) { layout = el.dataset.v; ctx.rerender(); },
};

export const forms = {
  dump(form, data) {
    const parts = splitBlob(data.text);
    if (!parts.length) return;
    store.addThoughts(parts);
    if (parts.length > 1) toast(`Added ${parts.length} thoughts.`);
  },
};

export function mount(root) {
  const ta = root.querySelector('.dump-input textarea');
  if (!ta) return;
  const grow = () => { ta.style.height = 'auto'; ta.style.height = `${Math.min(ta.scrollHeight, 220)}px`; };
  ta.addEventListener('input', grow);
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      ta.form.requestSubmit();
    }
  });
  if (!document.activeElement || document.activeElement === document.body) ta.focus({ preventScroll: true });
}
