import * as store from '../store.js';
import { pill, help, habitCard, addForm } from '../components.js';
import { fmtShort, fmtRange, addDays, startOfWeek, numberWord } from '../dates.js';
import { esc, attr, confirmBox, toast } from '../ui.js';
import { ICON } from '../art.js';

export const title = 'Case Files';

let show = 'open';

function folderList() {
  const s = store.S();
  const live = store.live().filter((i) => i.sorted);
  const trashed = s.items.filter((i) => i.trashed);
  return [
    ...s.goals.map((g) => {
      const mine = live.filter((i) => i.goalId === g.id);
      return { id: g.id, name: g.short, sub: g.title, open: mine.filter((i) => !i.done).length, done: mine.filter((i) => i.done).length, cls: 'f-goal' };
    }),
    { id: 'other', name: 'Other tasks', sub: 'Not tied to a goal', open: live.filter((i) => !i.goalId && store.isDoable(i) && !i.done).length, done: live.filter((i) => !i.goalId && store.isDoable(i) && i.done).length, cls: 'f-other' },
    { id: 'proof', name: 'Proof', sub: 'Wins, receipts, weekly reviews', open: null, done: live.filter((i) => i.done).length, cls: 'f-proof' },
    { id: 'habits', name: 'Habits', sub: 'What you repeat', open: store.activeHabits().length, done: null, cls: 'f-habit' },
    { id: 'notes', name: 'Notes', sub: 'Things worth keeping', open: live.filter((i) => i.type === 'note').length, done: null, cls: 'f-note' },
    { id: 'someday', name: 'Someday', sub: 'Not these twelve weeks', open: live.filter((i) => i.type === 'someday').length, done: null, cls: 'f-someday' },
    { id: 'letgo', name: 'Let go', sub: 'Deleted, restorable', open: trashed.length, done: null, cls: 'f-delete' },
  ];
}

export function render(ctx) {
  const id = ctx.args[0];
  return id ? folderPage(id, ctx) : overview();
}

function overview() {
  const fs = folderList();
  return `<section class="cases">
    <header class="view-head">
      ${help('Every list in one place, as folders. Proof is the evidence that you are not delusional: what you finished, what happened, and your weekly reviews.')}
      <h1 class="h-display">Case <em>files</em></h1>
      <p class="h-sub">The evidence, filed.</p>
    </header>
    <div class="folder-grid">
      ${fs.map((f) => `<a class="case-folder ${f.cls}" href="#/cases/${f.id}">
        <span class="cf-tab"></span>
        <span class="cf-body">
          <span class="cf-name">${esc(f.name)}</span>
          <span class="cf-sub">${esc(f.sub)}</span>
          <span class="cf-count">${f.open != null ? `<b>${f.open}</b> ${f.id === 'letgo' ? 'items' : f.done != null ? 'open' : 'kept'}` : ''}${f.open != null && f.done != null ? ' · ' : ''}${f.done != null ? `<b>${f.done}</b> done` : ''}</span>
        </span>
      </a>`).join('')}
    </div>
  </section>`;
}

function folderPage(id, ctx) {
  const f = folderList().find((x) => x.id === id);
  if (!f) return overview();
  const live = store.live().filter((i) => i.sorted);
  let body = '';
  if (id === 'proof') body = proof(ctx);
  else if (id === 'habits') {
    body = `<div class="habits wide">${store.activeHabits().map((h) => habitCard(h, ctx.today)).join('') || '<p class="soft">No habits yet.</p>'}</div>${addForm('add-habit', 'Add a habit', '', 'cases-habit')}`;
  } else if (id === 'notes' || id === 'someday') {
    const list = live.filter((i) => i.type === (id === 'notes' ? 'note' : 'someday'));
    body = `<div class="thought-wall">${list.map((i) => pill(i, {})).join('') || '<p class="soft">Empty.</p>'}</div>${addForm('add-kept', id === 'notes' ? 'Add a note' : 'Add a someday', `data-type="${id === 'notes' ? 'note' : 'someday'}"`, `cases-${id}`)}`;
  } else if (id === 'letgo') {
    const list = ctx.s.items.filter((i) => i.trashed).sort((a, b) => String(b.trashedAt).localeCompare(String(a.trashedAt)));
    body = `<div class="stack-sm">${list.map((i) => `<div class="letgo-row"><span class="struck">${esc(i.text)}</span><span class="hint">${i.trashedAt ? fmtShort(i.trashedAt.slice(0, 10)) : ''}</span><button type="button" class="btn xs ghost" data-act="restore" data-id="${i.id}">Restore</button></div>`).join('') || '<p class="soft">Nothing here.</p>'}</div>
      ${list.length ? '<button type="button" class="btn ghost sm" data-act="empty-trash">Delete these for good</button>' : ''}`;
  } else {
    const mine = live.filter((i) => (id === 'other' ? !i.goalId && store.isDoable(i) : i.goalId === id));
    const list = mine.filter((i) => (show === 'open' ? !i.done : show === 'done' ? i.done : true))
      .sort((a, b) => (a.done - b.done) || String(a.day || '9999').localeCompare(String(b.day || '9999')));
    body = `<div class="chips">${[['open', 'Open'], ['done', 'Done'], ['all', 'All']].map(([k, l]) => `<button type="button" class="chip ${show === k ? 'on' : ''}" data-act="show" data-v="${k}" aria-pressed="${show === k}">${l}</button>`).join('')}
      ${id !== 'other' ? `<a class="chip" href="#/goal/${id}">Open the board</a>` : ''}</div>
      <div class="stack-sm case-list">${list.map((i) => pill(i, { tone: i.lane === 'week' ? 'red' : 'plain', meta: ['day', 'time'] })).join('') || '<p class="soft">Nothing here.</p>'}</div>
      ${addForm('add-case', 'Add to this folder', `data-goal="${id === 'other' ? '' : attr(id)}"`, `cases-add-${id}`)}`;
  }
  return `<section class="cases">
    <header class="view-head">
      <a class="back" href="#/cases">${ICON.left} Case files</a>
      <h1 class="h-serif">${esc(f.name)} <em>${esc(f.sub)}</em></h1>
    </header>
    <div class="paper case-page ${f.cls}">${body}</div>
  </section>`;
}

function proof(ctx) {
  const s = ctx.s;
  const thisWeek = startOfWeek(ctx.today);
  const r = s.reviews[thisWeek] || {};
  const done = store.live().filter((i) => i.done && i.doneAt).sort((a, b) => b.doneAt.localeCompare(a.doneAt));
  const weeks = new Map();
  for (const i of done) {
    const w = startOfWeek(i.doneAt.slice(0, 10));
    if (!weeks.has(w)) weeks.set(w, []);
    weeks.get(w).push(i);
  }
  for (const w of Object.keys(s.reviews)) if (!weeks.has(w)) weeks.set(w, []);
  const order = [...weeks.keys()].sort().reverse();
  return `<form class="review" data-form="review" data-week="${thisWeek}">
      <h2 class="h-serif sm">This week, <em>what happened?</em></h2>
      <label class="menu-label" for="rv-won">What went well, with proof</label>
      <textarea id="rv-won" name="won" class="field" rows="2" placeholder="Sold 3 boxes. Ran 5 km. Sent the scary email.">${esc(r.won || '')}</textarea>
      <label class="menu-label" for="rv-blocked">What got in the way</label>
      <textarea id="rv-blocked" name="blocked" class="field" rows="2">${esc(r.blocked || '')}</textarea>
      <label class="menu-label" for="rv-change">One change for next week</label>
      <textarea id="rv-change" name="change" class="field" rows="1">${esc(r.change || '')}</textarea>
      <button class="btn red sm">${r.savedAt ? 'Update' : 'Save'} review</button>
    </form>
    <div class="timeline-proof">
      ${order.map((w) => {
        const rv = s.reviews[w];
        const list = weeks.get(w);
        const wn = store.seasonWeek(w);
        return `<article class="proof-week">
          <h3 class="h-label">${wn >= 1 && wn <= s.season.weeks ? `Week ${numberWord(wn)} · ` : ''}${esc(fmtRange(w, addDays(w, 6)))} <span class="count">${list.length} done</span></h3>
          ${rv ? `<dl class="review-read">${rv.won ? `<div><dt>Went well</dt><dd>${esc(rv.won)}</dd></div>` : ''}${rv.blocked ? `<div><dt>Got in the way</dt><dd>${esc(rv.blocked)}</dd></div>` : ''}${rv.change ? `<div><dt>Changing</dt><dd>${esc(rv.change)}</dd></div>` : ''}</dl>` : ''}
          <ul class="proof-list">${list.map((i) => `<li><span class="proof-check">${ICON.check}</span><button type="button" class="link-text" data-act="item-menu" data-id="${i.id}">${esc(i.text)}</button>${i.goalId ? `<span class="hint"> · ${esc(store.goalById(i.goalId)?.short || '')}</span>` : ''}${i.proof?.note ? `<span class="proof-note">“${esc(i.proof.note)}”</span>` : ''}</li>`).join('')}</ul>
        </article>`;
      }).join('') || '<p class="soft">Finish something and it lands here.</p>'}
    </div>`;
}

export const act = {
  show(el, e, ctx) { show = el.dataset.v; ctx.rerender(); },
  restore(el) { store.restoreItem(el.dataset.id); toast('Restored'); },
  async 'empty-trash'() {
    if (await confirmBox('Delete everything in Let go for good? This cannot be undone with Undo after you leave.', { yes: 'Delete for good', danger: true })) store.emptyTrash();
  },
};

export const forms = {
  review(form, data) {
    store.saveReview(form.dataset.week, { won: data.won.trim(), blocked: data.blocked.trim(), change: data.change.trim() });
    toast('Review saved. Evidence filed.');
  },
  'add-habit'(form, data) { store.addHabit(data.text); form.reset(); },
  'add-kept'(form, data) { if (store.addItem(data.text, { type: form.dataset.type, lane: 'later' })) form.reset(); },
  'add-case'(form, data) { if (store.addItem(data.text, { goalId: form.dataset.goal || null })) form.reset(); },
};
