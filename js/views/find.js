import * as store from '../store.js';
import { pill } from '../components.js';
import { esc, attr } from '../ui.js';
import { normalize } from '../brain.js';
import { fmtShort } from '../dates.js';

export const title = 'Find';

let q = '';

export function render() {
  const s = store.S();
  const n = normalize(q);
  const hit = (t) => n && normalize(t).includes(n);
  const items = n ? store.live().filter((i) => hit(i.text)).slice(0, 60) : [];
  const goals = n ? s.goals.filter((g) => hit(`${g.title} ${g.short}`)) : [];
  const habits = n ? store.activeHabits().filter((h) => hit(h.text)) : [];
  const letters = n ? s.letters.filter((l) => l.opensOn <= store.today() && hit(l.body)) : [];
  const total = items.length + goals.length + habits.length + letters.length;
  const group = (label, html) => (html ? `<h2 class="h-label">${label}</h2>${html}` : '');
  return `<section class="find">
    <header class="view-head"><h1 class="h-serif">Find <em>anything</em></h1></header>
    <div class="find-box paper">
      <input type="search" class="field find-input" data-input="q" data-key="find" value="${attr(q)}" placeholder="Search tasks, ideas, notes, goals…" aria-label="Search" autofocus>
      <span class="hint">${n ? `${total} found` : 'Tip: press ⌘K or Ctrl K anywhere'}</span>
    </div>
    <div class="paper find-results" aria-live="polite">
      ${n ? (total ? `
        ${group('Goals', goals.map((g) => `<a class="find-goal" href="#/goal/${g.id}"><b>${esc(g.short)}</b> ${esc(g.title)}</a>`).join(''))}
        ${group('Things', `<div class="stack-sm">${items.map((i) => `<div class="find-row">${pill(i, { meta: ['day', 'goal'], draggable: false })}${i.sorted ? '' : '<span class="hint">to sort</span>'}</div>`).join('')}</div>`)}
        ${group('Habits', habits.map((h) => `<p>${esc(h.text)}</p>`).join(''))}
        ${group('Letters', letters.map((l) => `<a href="#/future">${esc(fmtShort(l.opensOn))}: ${esc(l.body.slice(0, 90))}…</a>`).join(''))}
      ` : '<p class="soft">Nothing matches. Sealed letters are not searched.</p>') : '<p class="soft">Start typing.</p>'}
    </div>
  </section>`;
}

export const input = {
  q(el, e, ctx) { q = el.value; ctx.rerender(); },
};
