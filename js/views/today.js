import * as store from '../store.js';
import { pill, habitCard, help, addForm, metricBlock, emptyNote } from '../components.js';
import { fmtDay, numberWord, addDays, diffDays, DAYS, DAYS_SHORT, weekdayIndex, nowMinutes, weekDays, parseISO } from '../dates.js';
import { esc, attr, popover, closePopover, modal, toast } from '../ui.js';
import { ICON, coverHTML } from '../art.js';
import { realityCheck, triage, LEVELS } from '../brain.js';
import { diarySummary, face, PADLOCK } from './diary.js';
import { isLocked } from '../lock.js';

export const title = 'Today';
const ROW = 54;
let tick = null;
let showAllFirst = false;

const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const flagRank = { red: 0, yellow: 1, pink: 2 };
const byOrder = (a, b) => (a.done - b.done) || ((flagRank[a.flag] ?? 3) - (flagRank[b.flag] ?? 3)) || a.createdAt.localeCompare(b.createdAt);

function dayOf(ctx) {
  return isDay(ctx.args[0]) ? ctx.args[0] : ctx.today;
}

function weekLabel(day) {
  const s = store.S().season;
  const n = store.seasonWeek(day);
  if (n < 1) return 'Before the season';
  if (n > s.weeks) return 'After the twelve weeks';
  return `Week ${numberWord(n)}`;
}

export function render(ctx) {
  const s = ctx.s;
  const day = dayOf(ctx);
  const isToday = day === ctx.today;
  const items = store.live().filter((i) => i.sorted && i.day === day && store.isDoable(i));
  const list = items.filter((i) => !i.time).sort(byOrder);
  const timed = items.filter((i) => i.time).sort((a, b) => a.time.localeCompare(b.time));
  const open = items.filter((i) => !i.done && i.type === 'task').length;
  const overdue = isToday ? store.live().filter((i) => i.sorted && store.isDoable(i) && !i.done && i.day && i.day < day) : [];
  const pickable = pickList(day);
  const habits = store.activeHabits();
  const verb = open ? `${numberWord(open)} to go` : items.length ? 'all done.' : 'a blank page.';
  const goals = s.goals;
  const worst = worstGoal(goals, ctx.today);
  const monthDecor = store.decorFor(day.slice(0, 7));

  return `
  <section class="today">
    <aside class="today-side">
      <a class="today-cover" href="#/month" aria-label="Decorate this month">${coverHTML(monthDecor, { mini: true })}</a>
      <div class="today-date">
        <p class="date-big">${esc(fmtDay(day))}</p>
        <p class="date-sub">${esc(DAYS[weekdayIndex(day)])} · ${esc(weekLabel(day))}</p>
        <div class="day-nav">
          <a class="icon-btn" href="#/today/${addDays(day, -1)}" aria-label="Previous day">${ICON.left}</a>
          ${isToday ? '<span class="chip on">Today</span>' : '<a class="chip" href="#/today">Back to today</a>'}
          <a class="icon-btn" href="#/today/${addDays(day, 1)}" aria-label="Next day">${ICON.right}</a>
        </div>
        <div class="week-strip" role="list">
          ${weekDays(day).map((d) => {
            const n = store.live().filter((i) => i.sorted && i.day === d && store.isDoable(i) && !i.done).length;
            return `<a role="listitem" href="#/today/${d}" class="ws ${d === day ? 'on' : ''} ${d === ctx.today ? 'is-today' : ''}" data-drop="day:${d}" aria-label="${attr(fmtDay(d))}, ${n} open">
              <span>${DAYS_SHORT[weekdayIndex(d)][0]}</span><b>${parseISO(d).getDate()}</b><i>${'•'.repeat(Math.min(n, 4))}</i></a>`;
          }).join('')}
        </div>
      </div>
      ${isToday ? doFirst(ctx) : ''}
    </aside>

    <div class="paper today-card">
      <header class="view-head">
        ${help('Your day. Tap a box to finish something, tap the words to edit, drag a task onto an hour to block time. Type dates naturally: “Call the bank tomorrow at 3”.')}
        <h1 class="h-serif">${isToday ? 'Today' : esc(DAYS[weekdayIndex(day)])}, <em>${verb}</em></h1>
      </header>
      <div class="today-grid">
        <div class="today-list">
          ${overdue.length ? `<div class="carry">
              <span>“${esc(overdue[0].text)}” is still open${overdue.length > 1 ? ` (and ${overdue.length - 1} more)` : ''}.</span>
              <button type="button" class="link" data-act="carry">Move ${overdue.length > 1 ? 'them' : 'it'} here</button>
            </div>` : ''}
          <div class="drop-list" data-drop="untime:${day}">
            ${list.map((i) => pill(i, { meta: ['goal'] })).join('') || '<p class="soft">Nothing planned without a time.</p>'}
          </div>
          ${addForm('add-today', isToday ? 'Add a task' : `Add a task for ${DAYS[weekdayIndex(day)]}`, '', `add-today-${day}`)}
          ${pickable.length ? `<button type="button" class="link pick" data-act="pick">Pick from your lists <b>${pickable.length}</b></button>` : ''}

          <h2 class="h-label">Habits ${help('Small things you repeat. The dots show the last fourteen days, newest at the bottom right.')}</h2>
          <div class="habits">
            ${habits.map((h) => habitCard(h, day)).join('') || '<p class="soft">No habits yet.</p>'}
          </div>
          ${addForm('add-habit', 'Add a habit', '', 'add-habit')}
        </div>

        <div class="timeline" data-scroll="timeline">
          ${timelineHTML(day, timed, isToday)}
        </div>
      </div>
    </div>

    <aside class="today-stats">
      ${goals.filter((g) => g.target != null).map((g) => `<div class="stat">${metricBlock(g)}</div>`).join('')}
      ${worst ? `<a class="fm-note" href="#/goal/${worst.goal.id}/check">
          <span class="fm-who">Future Me</span>
          <span class="fm-verdict v-${worst.check.verdict}">${esc(worst.check.headline)}</span>
          <span class="fm-detail">${esc(worst.goal.short)}: ${esc(worst.check.detail)}</span>
        </a>` : goals.length ? '' : emptyNote('No goals yet.', '<a class="btn red sm" href="#/season">Add a goal</a>')}
      ${day <= ctx.today ? diaryCard(day, isToday) : ''}
    </aside>
  </section>`;
}

function diaryCard(day, isToday) {
  if (isLocked()) {
    return `<a class="diary-note is-locked" href="#/diary${isToday ? '' : `/${day}`}">
    <span class="dn-k">Dear diary <span class="dn-face">${PADLOCK}</span></span>
    <span class="dn-t">Locked with your PIN.</span>
    <span class="dn-cta">Unlock to write →</span>
  </a>`;
  }
  const { entry, mood, prompt, words } = diarySummary(day);
  const first = String(entry?.text || '').trim().split('\n')[0];
  return `<a class="diary-note" href="#/diary${isToday ? '' : `/${day}`}">
    <span class="dn-k">Dear diary ${mood ? `<span class="dn-face">${face(mood, 24)}</span>` : ''}</span>
    <span class="dn-t">${first ? `${esc(first.slice(0, 90))}${first.length > 90 ? '…' : ''}` : esc(prompt)}</span>
    <span class="dn-cta">${words ? `${words} ${words === 1 ? 'word' : 'words'} · keep writing` : isToday ? 'Write tonight’s page' : 'Write that day’s page'} →</span>
  </a>`;
}

function timelineHTML(day, timed, isToday) {
  const { dayStart, dayEnd } = store.S().settings;
  const start = Math.min(dayStart, ...timed.map((i) => Number(i.time.slice(0, 2))));
  const end = Math.max(dayEnd, ...timed.map((i) => Number(i.time.slice(0, 2)) + 1));
  const hours = [];
  for (let h = start; h <= end; h++) hours.push(h);
  const top = (t) => ((Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) - start * 60) / 60) * ROW;
  const blocks = layoutBlocks(timed).map(({ it, col, cols }) => `
    <div class="block ${it.type === 'event' ? 'is-event' : ''}" style="top:${top(it.time)}px;height:${Math.max(30, ((it.dur || 60) / 60) * ROW - 4)}px;left:calc(52px + (100% - 56px) * ${col / cols});width:calc((100% - 56px) / ${cols} - 4px)">
      <span class="block-time">${esc(it.time)}</span>
      ${pill(it, {})}
    </div>`).join('');
  const now = nowMinutes();
  const nowTop = ((now - start * 60) / 60) * ROW;
  return `<div class="tl-grid" style="height:${hours.length * ROW}px">
    ${hours.map((h) => {
      const hh = String(h).padStart(2, '0');
      return `<div class="slot" style="top:${(h - start) * ROW}px" data-drop="slot:${day}|${hh}:00">
        <span class="slot-h">${hh}</span>
        <button type="button" class="slot-add" data-act="slot" data-time="${hh}:00" aria-label="Add something at ${hh}:00">${ICON.plus}</button>
      </div>`;
    }).join('')}
    ${blocks}
    ${isToday && now >= start * 60 && now <= (end + 1) * 60 ? `<div class="now-line" style="top:${nowTop}px"><span>now</span></div>` : ''}
  </div>`;
}

/** Side-by-side columns for overlapping blocks. */
function layoutBlocks(timed) {
  const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const out = [];
  let group = [];
  let groupEnd = -1;
  const flush = () => {
    const cols = [];
    for (const g of group) {
      let c = cols.findIndex((endAt) => endAt <= g.s);
      if (c === -1) { c = cols.length; cols.push(0); }
      cols[c] = g.e;
      g.col = c;
    }
    for (const g of group) out.push({ it: g.it, col: g.col, cols: cols.length });
    group = [];
  };
  for (const it of timed) {
    const s = toMin(it.time);
    const e = s + (it.dur || 60);
    if (s >= groupEnd && group.length) flush();
    group.push({ it, s, e });
    groupEnd = Math.max(groupEnd, e);
  }
  if (group.length) flush();
  return out;
}

function pickList(day) {
  return store.live().filter((i) => i.sorted && i.type === 'task' && !i.done && i.day !== day
    && (i.lane === 'week' || i.lane === 'next') && (!i.day || i.day > day));
}

/** Ranked suggestions for today: Critical → High → Normal → Low. */
function doFirst(ctx) {
  const items = store.live();
  const checks = Object.fromEntries(ctx.s.goals.map((g) => [g.id, realityCheck(g, items, ctx.today)]));
  const ranked = triage(items, { today: ctx.today, goals: ctx.s.goals, checks });
  const head = `<h2 class="h-label df-head">Do first ${help(`Everything open, ranked for today. ${LEVELS.map((l) => `${l.label}: ${l.hint}.`).join(' ')} Tick it off here, or press Today to put it on today's page.`)}</h2>`;
  if (!ranked.length) {
    return `<section class="paper do-first">${head}<p class="soft">Nothing pressing. Pick something you want to do, or brain-dump what is on your mind.</p></section>`;
  }
  // Above the day on smaller screens, so keep it short there.
  const SHOW = matchMedia('(max-width: 1240px)').matches ? 4 : 6;
  const shown = showAllFirst ? ranked : ranked.slice(0, SHOW);
  const counts = Object.fromEntries(LEVELS.map((l) => [l.id, ranked.filter((r) => r.level === l.id).length]));
  const groups = LEVELS.map((l) => [l, shown.filter((r) => r.level === l.id)]).filter(([, list]) => list.length);
  return `<section class="paper do-first">
    ${head}
    <p class="df-sum">${LEVELS.filter((l) => counts[l.id]).map((l) => `<span class="df-n df-${l.id}"><b>${counts[l.id]}</b> ${l.label.toLowerCase()}</span>`).join('')}</p>
    <div class="df-groups">${groups.map(([l, list]) => `<div class="df-group df-${l.id}">
      <h3 class="df-level"><i aria-hidden="true"></i>${l.label}</h3>
      <ol class="df-list">${list.map(({ item: i, reason }) => `<li class="df-row" data-id="${i.id}">
        <button type="button" class="ck" data-act="toggle" data-id="${i.id}" aria-pressed="false" aria-label="Mark done: ${attr(i.text)}">${ICON.check}</button>
        <span class="df-body">
          <button type="button" class="df-text" data-act="item-menu" data-id="${i.id}">${esc(i.text)}</button>
          <span class="df-why">${esc(reason)}</span>
        </span>
        ${i.day === ctx.today ? '' : `<button type="button" class="df-today" data-act="do-today" data-id="${i.id}" title="Put it on today's page">Today</button>`}
      </li>`).join('')}</ol>
    </div>`).join('')}</div>
    ${ranked.length > SHOW ? `<button type="button" class="link df-more" data-act="df-more">${showAllFirst ? 'Show fewer' : `Show all ${ranked.length}`}</button>` : ''}
  </section>`;
}

const RANK = { delusional: 0, past: 1, tight: 2, unknown: 3, empty: 4, 'on-track': 5, done: 6 };
function worstGoal(goals, today) {
  const items = store.live();
  const checks = goals.map((g) => ({ goal: g, check: realityCheck(g, items, today) }));
  checks.sort((a, b) => RANK[a.check.verdict] - RANK[b.check.verdict]);
  return checks[0] || null;
}

export function mount(root) {
  clearInterval(tick);
  tick = setInterval(() => {
    const line = root.querySelector('.now-line');
    const grid = root.querySelector('.tl-grid');
    if (!line || !grid) return;
    const first = Number(grid.querySelector('.slot-h')?.textContent || 8);
    line.style.top = `${((nowMinutes() - first * 60) / 60) * ROW}px`;
  }, 60000);
  // Scroll the timeline so "now" (or the first block) is in view the first time.
  const tl = root.querySelector('.timeline');
  if (tl && !tl.dataset.scrolled && tl.scrollTop === 0) {
    const target = root.querySelector('.now-line') || root.querySelector('.block');
    if (target) tl.scrollTop = Math.max(0, target.offsetTop - 120);
  }
}

export function leave() { clearInterval(tick); }

export const act = {
  'do-today'(el, e, ctx) {
    store.updateItem(el.dataset.id, { day: ctx.today, lane: 'week' });
    toast('On today’s page.');
  },
  'df-more'(el, e, ctx) { showAllFirst = !showAllFirst; ctx.rerender(); },
  carry(el, e, ctx) {
    const day = dayOf(ctx);
    store.commit(() => {
      for (const i of store.live()) if (i.sorted && store.isDoable(i) && !i.done && i.day && i.day < day) { i.day = day; i.lane = 'week'; }
    });
  },
  pick(el, e, ctx) {
    const day = dayOf(ctx);
    const items = pickList(day);
    const groups = new Map();
    for (const i of items) {
      const k = i.goalId || '';
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(i);
    }
    popover(el, `<div class="menu pick-menu">
      <p class="menu-label">Tap to add to ${day === ctx.today ? 'today' : esc(fmtDay(day))}</p>
      ${[...groups].map(([gid, list]) => `<p class="pick-group">${esc(store.goalById(gid)?.short || 'Other tasks')}</p>
        ${list.map((i) => `<button type="button" class="pick-item" data-pick="${i.id}"><span class="pi-lane">${i.lane === 'week' ? 'this week' : 'next'}</span>${esc(i.text)}</button>`).join('')}`).join('')}
    </div>`, {
      onMount: (pop) => pop.addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-pick]');
        if (!b) return;
        store.updateItem(b.dataset.pick, { day, lane: 'week' });
        b.remove();
        if (!pop.querySelector('[data-pick]')) closePopover();
      }),
    });
  },
  slot(el, e, ctx) {
    const day = dayOf(ctx);
    const time = el.dataset.time;
    modal({
      title: `At <em>${esc(time)}</em>`,
      body: `<form class="stack" data-slot-form autocomplete="off">
          <input class="field" name="text" placeholder="Lunch with Maya, Write the newsletter…" aria-label="What is happening" autofocus>
          <div class="row-between"><label class="hint">How long <select class="field sm" name="dur">${[15, 30, 45, 60, 90, 120, 180].map((m) => `<option value="${m}" ${m === 60 ? 'selected' : ''}>${m < 60 ? `${m} min` : `${m / 60} h`}</option>`).join('')}</select></label>
          <button class="btn red">Add</button></div>
        </form>`,
      onMount: (m, close) => {
        m.querySelector('form').onsubmit = (ev) => {
          ev.preventDefault();
          const f = new FormData(ev.target);
          const text = String(f.get('text') || '').trim();
          if (!text) return;
          store.addItem(text, { day, time, dur: Number(f.get('dur')), lane: 'week' });
          close();
        };
      },
    });
  },
};

export const forms = {
  'add-today'(form, data, ctx) {
    const day = dayOf(ctx);
    if (store.addItem(data.text, { day, lane: 'week' })) form.reset();
  },
  'add-habit'(form, data) {
    store.addHabit(data.text);
    form.reset();
  },
};

export function drop(d, z, info, ctx) {
  if (d.kind !== 'item') return false;
  const day = dayOf(ctx);
  if (z.kind === 'slot') {
    const [d2, time] = z.value.split('|');
    store.updateItem(d.id, { day: d2, time, lane: 'week' });
    return true;
  }
  if (z.kind === 'untime') {
    store.updateItem(d.id, { time: null, day: z.value || day });
    return true;
  }
  return false;
}
