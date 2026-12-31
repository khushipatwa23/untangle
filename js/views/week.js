import * as store from '../store.js';
import { pill, help, addForm } from '../components.js';
import { weekDays, addDays, fmtRange, DAYS_SHORT, DAYS, parseISO, numberWord, startOfWeek, fmtDay, weekdayIndex } from '../dates.js';
import { esc, attr } from '../ui.js';
import { ICON } from '../art.js';

export const title = 'Week';

const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const anchor = (ctx) => startOfWeek(isDay(ctx.args[0]) ? ctx.args[0] : ctx.today);
const order = (a, b) => (a.done - b.done) || String(a.time || '99').localeCompare(String(b.time || '99')) || a.createdAt.localeCompare(b.createdAt);

export function render(ctx) {
  const s = ctx.s;
  const start = anchor(ctx);
  const days = weekDays(start);
  const live = store.live().filter((i) => i.sorted && store.isDoable(i));
  const tray = live.filter((i) => i.lane === 'week' && !i.day && !i.done);
  const next = live.filter((i) => i.lane === 'next' && !i.day && !i.done).slice(0, 10);
  const n = store.seasonWeek(start);
  const inSeason = n >= 1 && n <= s.season.weeks;
  const doneCount = live.filter((i) => i.done && i.doneAt && days.includes(i.doneAt.slice(0, 10))).length;
  const habits = store.activeHabits();
  const isThisWeek = start === startOfWeek(ctx.today);

  return `
  <section class="week">
    <header class="view-head week-head">
      ${help('Plan the week. Drag things from the left onto a day, or between days. Anything you type with a day in it lands there by itself.')}
      <h1 class="h-display">Week <em>${inSeason ? numberWord(n) : ''}</em></h1>
      <p class="h-sub">${esc(fmtRange(days[0], days[6]))}${inSeason ? ` · ${numberWord(n)} of ${numberWord(s.season.weeks)}` : ''} · <b>${doneCount}</b> done</p>
      <div class="head-actions">
        <a class="icon-btn" href="#/week/${addDays(start, -7)}" aria-label="Previous week">${ICON.left}</a>
        ${isThisWeek ? '<span class="chip on">This week</span>' : '<a class="chip" href="#/week">This week</a>'}
        <a class="icon-btn" href="#/week/${addDays(start, 7)}" aria-label="Next week">${ICON.right}</a>
      </div>
    </header>

    <div class="week-layout">
      <aside class="paper week-tray" data-drop="unday:week">
        <h2 class="h-label">This week, any day <span class="count">${tray.length}</span></h2>
        <div class="stack-sm">${tray.map((i) => pill(i, { tone: 'red', meta: ['goal'] })).join('') || '<p class="soft">Drag a task here to keep it this week without a day.</p>'}</div>
        ${addForm('add-week', 'Add to this week', '', 'add-week')}
        ${next.length ? `<h2 class="h-label">Next up</h2><div class="stack-sm">${next.map((i) => pill(i, { tone: 'pink', meta: ['goal'], compact: true })).join('')}</div>` : ''}
      </aside>

      <div class="days" data-hscroll data-scroll="days">
        ${days.map((d) => {
          const list = live.filter((i) => i.day === d).sort(order);
          const open = list.filter((i) => !i.done).length;
          return `<div class="paper day-col ${d === ctx.today ? 'is-today' : ''}" data-drop="day:${d}">
            <a class="day-top" href="#/today/${d}" aria-label="Open ${attr(fmtDay(d))}">
              <span class="day-name">${DAYS_SHORT[weekdayIndex(d)]}</span><span class="day-num">${parseISO(d).getDate()}</span>
              ${open ? `<span class="count">${open}</span>` : ''}
            </a>
            <div class="stack-sm">${list.map((i) => pill(i, { meta: ['time'], compact: true })).join('')}</div>
            ${addForm('add-day', `Add to ${DAYS[weekdayIndex(d)]}`, `data-day="${d}"`, `add-day-${d}`)}
          </div>`;
        }).join('')}
      </div>
    </div>

    ${habits.length ? `<div class="paper habit-table-wrap" data-hscroll>
      <table class="habit-table">
        <caption class="h-label">Habits this week</caption>
        <thead><tr><th scope="col">Habit</th>${days.map((d) => `<th scope="col" class="${d === ctx.today ? 'is-today' : ''}">${DAYS_SHORT[weekdayIndex(d)]} <small>${parseISO(d).getDate()}</small></th>`).join('')}<th scope="col">Week</th></tr></thead>
        <tbody>${habits.map((h) => {
          const n2 = days.filter((d) => h.log[d]).length;
          return `<tr><th scope="row">${esc(h.text)}</th>${days.map((d) => `<td><button type="button" class="ck ck-sq ${d > ctx.today ? 'is-future' : ''}" data-act="habit" data-id="${h.id}" data-day="${d}" aria-pressed="${!!h.log[d]}" aria-label="${attr(h.text)} on ${attr(fmtDay(d))}">${ICON.check}</button></td>`).join('')}<td class="num">${n2}/7</td></tr>`;
        }).join('')}</tbody>
      </table>
    </div>` : ''}
  </section>`;
}

export const forms = {
  'add-week'(form, data) {
    if (store.addItem(data.text, { lane: 'week' })) form.reset();
  },
  'add-day'(form, data) {
    if (store.addItem(data.text, { day: form.dataset.day, lane: 'week' })) form.reset();
  },
};

export function drop(d, z) {
  if (d.kind !== 'item') return false;
  if (z.kind === 'day') { store.updateItem(d.id, { day: z.value, lane: 'week' }); return true; }
  if (z.kind === 'unday') { store.updateItem(d.id, { day: null, time: null, lane: 'week' }); return true; }
  return false;
}
