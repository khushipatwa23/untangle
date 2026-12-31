// Recap: a week, a month or the whole season on one page. What got done, which habits held,
// how the days felt, and how each goal moved. Moods stay hidden while the diary is locked.

import * as store from '../store.js';
import { help } from '../components.js';
import {
  addDays, parseISO, iso, DAYS_SHORT, MONTHS, weekdayIndex, weekOrder, weekDays, monthGrid, fmtShort, fmtRange, numberWord,
} from '../dates.js';
import { esc, attr } from '../ui.js';
import { ICON } from '../art.js';
import { realityCheck } from '../brain.js';
import { MOODS, moodOf, face, PADLOCK, askPin } from './diary.js';
import * as lock from '../lock.js';

export const title = 'Recap';

const PERIODS = [['week', 'Week'], ['month', 'Month'], ['season', 'Season']];
const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const r1 = (n) => (Math.round(n * 10) / 10).toString();
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function where(ctx) {
  const [p, a] = ctx.args;
  return { period: PERIODS.some(([v]) => v === p) ? p : 'week', anchor: isDay(a) ? a : ctx.today };
}

/** The days a period covers, its name, and its neighbours. */
function span(period, anchor, s) {
  if (period === 'month') {
    const d = parseISO(anchor);
    const y = d.getFullYear();
    const m = d.getMonth();
    const n = new Date(y, m + 1, 0).getDate();
    const days = Array.from({ length: n }, (_, i) => iso(new Date(y, m, i + 1)));
    return { days, name: `${MONTHS[m]} ${y}`, em: MONTHS[m].toLowerCase(), unit: 'month', prev: iso(new Date(y, m - 1, 1)), next: iso(new Date(y, m + 1, 1)) };
  }
  if (period === 'season') {
    const days = Array.from({ length: s.season.weeks * 7 }, (_, i) => addDays(s.season.start, i));
    return { days, name: s.season.title, em: 'the season', unit: 'season', prev: null, next: null };
  }
  const days = weekDays(anchor);
  const n = store.seasonWeek(days[0]);
  const inSeason = n >= 1 && n <= s.season.weeks;
  return { days, name: inSeason ? `Week ${numberWord(n)}` : fmtRange(days[0], days[6]), em: inSeason ? `week ${numberWord(n)}` : 'the week', unit: 'week', prev: addDays(days[0], -7), next: addDays(days[0], 7) };
}

/** Everything the page shows, counted once. */
function tally(days, today) {
  const set = new Set(days);
  const lived = days.filter((d) => d <= today);
  const done = store.live().filter((i) => i.done && i.doneAt && set.has(i.doneAt.slice(0, 10)) && i.type !== 'idea');
  const doneOn = new Map(days.map((d) => [d, []]));
  for (const i of done) doneOn.get(i.doneAt.slice(0, 10)).push(i);
  const habits = store.activeHabits().map((h) => {
    const from = (h.createdAt || '').slice(0, 10);
    const could = lived.filter((d) => !from || d >= from || h.log[d]);
    return { h, kept: could.filter((d) => h.log[d]).length, could: could.length };
  }).filter((x) => x.could > 0);
  const kept = habits.reduce((a, x) => a + x.kept, 0);
  const could = habits.reduce((a, x) => a + x.could, 0);
  const pages = days.map((d) => [d, store.diaryEntry(d)]).filter(([, e]) => e);
  const written = pages.filter(([, e]) => String(e.text || '').trim());
  const words = written.reduce((a, [, e]) => a + (e.text.trim().match(/\S+/g) || []).length, 0);
  const moods = pages.filter(([, e]) => e.mood);
  const avg = moods.length ? moods.reduce((a, [, e]) => a + e.mood, 0) / moods.length : null;
  return { lived, done, doneOn, habits, kept, could, written, words, moods, avg };
}

export function render(ctx) {
  const s = ctx.s;
  const { period, anchor } = where(ctx);
  const sp = span(period, anchor, s);
  const t = tally(sp.days, ctx.today);
  const prev = sp.prev ? tally(span(period, sp.prev, s).days, ctx.today) : null;
  const locked = lock.isLocked();
  const future = sp.days[0] > ctx.today;
  const seg = PERIODS.map(([v, label]) => `<a href="#/recap/${v}" class="${v === period ? 'on' : ''}" ${v === period ? 'aria-current="page"' : ''}>${label}</a>`).join('');
  const isNow = sp.days.includes(ctx.today);

  return `<section class="recap">
    <header class="view-head recap-head">
      ${help('A look back. Pick a week, a month or the whole season. Bars and faces show more when you point at them, and every chart has a table underneath. Moods come from your diary and stay hidden while it is locked.')}
      <h1 class="h-display">Recap, <em>${esc(sp.em)}</em></h1>
      <p class="h-sub">${esc(sp.name)} · ${esc(fmtRange(sp.days[0], sp.days[sp.days.length - 1]))}${isNow ? ' · so far' : ''}</p>
      <div class="head-actions">
        <nav class="seg big" aria-label="Recap period">${seg}</nav>
        ${sp.prev ? `<a class="icon-btn" href="#/recap/${period}/${sp.prev}" aria-label="Previous ${sp.unit}">${ICON.left}</a>
          ${isNow ? `<span class="chip on">This ${sp.unit}</span>` : `<a class="chip" href="#/recap/${period}">This ${sp.unit}</a>`}
          <a class="icon-btn" href="#/recap/${period}/${sp.next}" aria-label="Next ${sp.unit}">${ICON.right}</a>` : ''}
      </div>
    </header>

    ${future ? `<div class="paper recap-empty"><p class="h-serif sm">This ${sp.unit} has not happened yet.</p><a class="btn sm" href="#/recap/${period}">Back to this ${sp.unit}</a></div>` : `
    <div class="rc-tiles">
      ${tile('Things done', t.done.length, prev ? delta(t.done.length - prev.done.length, `last ${sp.unit}`) : `${r1(t.done.length / Math.max(1, t.lived.length))} a day`)}
      ${tile('Habits kept', t.could ? `${Math.round((t.kept / t.could) * 100)}%` : '–', t.could ? `${t.kept} of ${t.could} habit-days` : 'No habits yet')}
      ${tile('Diary pages', t.written.length, t.words ? `${t.words.toLocaleString()} words` : 'Write one tonight', locked)}
      ${locked ? tile('Mood', `<span class="rc-lockv">${PADLOCK}</span>`, 'Locked with your diary', true)
        : tile('Mood', t.avg != null ? `<span class="rc-moodv">${face(moodOf(Math.round(t.avg)), 30)}${esc(moodOf(Math.round(t.avg)).label)}</span>` : '–', t.avg != null ? `average ${r1(t.avg)} of 5, ${plural(t.moods.length, 'day')}` : 'Pick a face in the diary')}
    </div>

    <div class="rc-grid">
      <section class="paper rc-card rc-done">
        <h2 class="h-serif sm">Done, <em>${period === 'season' ? 'week by week' : 'day by day'}</em></h2>
        ${doneChart(period, sp, t, ctx.today)}
      </section>
      <section class="paper rc-card rc-mood">
        <h2 class="h-serif sm">How it <em>felt</em></h2>
        ${locked ? `<div class="rc-locked">
            <span class="rc-lock-ico" aria-hidden="true">${PADLOCK}</span>
            <p>Moods live in your diary, and it is locked.</p>
            <button type="button" class="btn red sm" data-act="unlock">Unlock to see them</button>
          </div>` : moodBlock(period, sp, t, ctx.today)}
      </section>
    </div>

    <div class="rc-grid">
      <section class="paper rc-card">
        <h2 class="h-serif sm">Habits <em>kept</em></h2>
        ${habitList(t)}
      </section>
      <section class="paper rc-card">
        <h2 class="h-serif sm">Goals, <em>this ${sp.unit}</em></h2>
        ${goalList(s, t, ctx.today)}
      </section>
    </div>

    ${highlights(period, sp, t, ctx, locked)}
    `}
  </section>`;
}

function tile(label, value, sub, dim = false) {
  return `<div class="paper rc-tile ${dim ? 'is-dim' : ''}"><p class="rc-label">${esc(label)}</p><p class="rc-value">${value}</p><p class="rc-sub">${sub}</p></div>`;
}

function delta(n, than) {
  if (!n) return `same as ${esc(than)}`;
  return `<span class="rc-delta ${n > 0 ? 'up' : 'down'}"><span aria-hidden="true">${n > 0 ? '▲' : '▼'}</span> ${n > 0 ? '+' : '−'}${Math.abs(n)}</span> vs ${esc(than)}`;
}

/* --------------------------------------------------------------- charts */

/** Columns from one baseline: one per day (one per week for the season). */
function doneChart(period, sp, t, today) {
  let cols;
  if (period === 'season') {
    cols = Array.from({ length: sp.days.length / 7 }, (_, w) => {
      const days = sp.days.slice(w * 7, w * 7 + 7);
      return { key: `W${w + 1}`, axis: String(w + 1), name: `Week ${w + 1}, ${fmtRange(days[0], days[6])}`, v: days.reduce((a, d) => a + t.doneOn.get(d).length, 0), future: days[0] > today };
    });
  } else {
    cols = sp.days.map((d) => {
      const n = parseISO(d).getDate();
      const axis = period === 'week' ? DAYS_SHORT[weekdayIndex(d)] : n === 1 || n % 5 === 0 ? String(n) : '';
      return { key: d, axis, name: `${DAYS_SHORT[weekdayIndex(d)]} ${fmtShort(d)}`, v: t.doneOn.get(d).length, future: d > today };
    });
  }
  const past = cols.filter((c) => !c.future);
  const max = Math.max(1, ...cols.map((c) => c.v));
  const top = past.length ? past.reduce((a, c) => (c.v > a.v ? c : a), past[0]) : null;
  const avg = past.length ? past.reduce((a, c) => a + c.v, 0) / past.length : 0;
  const per = period === 'season' ? 'a week' : 'a day';
  if (!t.done.length) return '<p class="soft">Nothing ticked off yet. The first one is the hardest.</p>';
  return `<div class="cols ${period}" role="img" aria-label="${attr(`Things done: ${past.map((c) => `${c.name} ${c.v}`).join(', ')}`)}">
      <div class="cols-plot">
        ${avg > 0 ? `<div class="cols-ref" style="bottom:${(avg / max) * 100}%"><span>average ${r1(avg)} ${per}</span></div>` : ''}
        ${cols.map((c) => `<span class="col ${c.future ? 'is-future' : ''}" tabindex="${c.future ? -1 : 0}" data-tip="${attr(c.future ? `${c.name}: still to come` : `${c.name}: ${plural(c.v, 'thing')} done`)}">
          ${c.v ? `<i style="height:${(c.v / max) * 100}%">${c === top ? `<b>${c.v}</b>` : ''}</i>` : ''}
        </span>`).join('')}
      </div>
      <div class="cols-axis" aria-hidden="true">${cols.map((c) => `<span>${esc(c.axis)}</span>`).join('')}</div>
    </div>
    ${table(['When', 'Done'], past.map((c) => [c.name, c.v]))}`;
}

function table(head, rows) {
  return `<details class="rc-table"><summary>Show as a table</summary>
    <table><thead><tr>${head.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r) => `<tr>${r.map((c, i) => (i ? `<td>${esc(c)}</td>` : `<th scope="row">${esc(c)}</th>`)).join('')}</tr>`).join('')}</tbody></table>
  </details>`;
}

function moodCell(d, today, size) {
  const e = store.diaryEntry(d);
  const m = moodOf(e?.mood);
  const label = `${DAYS_SHORT[weekdayIndex(d)]} ${fmtShort(d)}`;
  if (d > today) return `<span class="mc is-future" aria-hidden="true"></span>`;
  if (!m) return `<a class="mc is-empty" href="#/diary/${d}" data-tip="${attr(`${label}: no mood`)}" aria-label="${attr(`${label}, no mood`)}"></a>`;
  return `<a class="mc" href="#/diary/${d}" data-tip="${attr(`${label}: ${m.label}`)}" aria-label="${attr(`${label}, ${m.label}`)}">${face(m, size)}</a>`;
}

function moodBlock(period, sp, t, today) {
  if (!t.moods.length) {
    return `<p class="soft">No moods yet for this ${sp.unit}. Pick a face on each diary page and this fills in.</p><a class="btn sm" href="#/diary">Open the diary</a>`;
  }
  let grid;
  if (period === 'week') {
    grid = `<div class="mood-week">${sp.days.map((d) => `<div class="mw-day">${moodCell(d, today, 34)}<span>${DAYS_SHORT[weekdayIndex(d)]}</span></div>`).join('')}</div>`;
  } else if (period === 'month') {
    const d0 = parseISO(sp.days[0]);
    const cells = monthGrid(d0.getFullYear(), d0.getMonth()).flat();
    grid = `<div class="mood-cal">${weekOrder().map((w) => `<span class="mcal-h" aria-hidden="true">${w[0]}</span>`).join('')}
      ${cells.map((c) => (parseISO(c).getMonth() !== d0.getMonth() ? '<span class="mc is-out" aria-hidden="true"></span>' : moodCell(c, today, 26))).join('')}</div>`;
  } else {
    const weeks = Array.from({ length: sp.days.length / 7 }, (_, w) => sp.days.slice(w * 7, w * 7 + 7));
    grid = `<div class="mood-season"><div class="ms-row ms-head" aria-hidden="true"><span></span>${weeks[0].map((d) => `<span>${DAYS_SHORT[weekdayIndex(d)][0]}</span>`).join('')}</div>${weeks.map((wk, w) => `<div class="ms-row"><span class="ms-w">W${w + 1}</span>${wk.map((d) => moodCell(d, today, 18)).join('')}</div>`).join('')}</div>`;
  }
  const counts = MOODS.map((m) => [m, t.moods.filter(([, e]) => e.mood === m.v).length]);
  const most = Math.max(...counts.map(([, n]) => n));
  const tops = counts.filter(([, n]) => n === most).map(([m]) => m.label.toLowerCase());
  const gist = tops.length === 1 ? `Mostly <b>${esc(tops[0])}</b>.` : `A mix: <b>${tops.map(esc).join('</b> and <b>')}</b> in equal measure.`;
  return `${grid}
    <p class="rc-mood-line">${gist} ${t.moods.length < t.lived.length ? `Moods on ${t.moods.length} of ${t.lived.length} days so far.` : 'A mood for every day.'}</p>
    <div class="mood-bars" role="list" aria-label="Days per mood">
      ${counts.map(([m, n]) => `<div class="mb-row" role="listitem" data-tip="${attr(`${m.label}: ${plural(n, 'day')}`)}" tabindex="0">
        <span class="mb-name">${face(m, 18)}${esc(m.label)}</span>
        <span class="mb-track">${n ? `<i style="width:${(n / most) * 100}%;background:${m.color}"></i>` : ''}</span>
        <span class="mb-n">${n}</span>
      </div>`).join('')}
    </div>
    ${table(['Mood', 'Days'], counts.map(([m, n]) => [m.label, n]))}`;
}

function habitList(t) {
  if (!t.habits.length) return '<p class="soft">No habits yet. Add one on Today.</p>';
  const rows = [...t.habits].sort((a, b) => b.kept / b.could - a.kept / a.could);
  return `<ul class="meters">${rows.map(({ h, kept, could }) => `<li class="meter-row" data-tip="${attr(`${h.text}: ${kept} of ${could} days`)}" tabindex="0">
      <span class="mt-name">${esc(h.text)}</span>
      <span class="mt-track"><i style="width:${(kept / could) * 100}%"></i></span>
      <span class="mt-n">${kept}/${could}</span>
    </li>`).join('')}</ul>`;
}

function goalList(s, t, today) {
  if (!s.goals.length) return '<p class="soft">No goals yet.</p>';
  const items = store.live();
  return `<ul class="rc-goals">${s.goals.map((g) => {
    const n = t.done.filter((i) => i.goalId === g.id).length;
    const c = realityCheck(g, items, today);
    const pct = g.target != null ? Math.min(100, Math.round((Number(g.current || 0) / g.target) * 100)) : null;
    return `<li><a href="#/goal/${g.id}">
      <span class="rg-top"><b>${esc(g.short)}</b><span class="rg-n">${plural(n, 'step')} done</span></span>
      ${pct != null ? `<span class="mt-track" aria-hidden="true"><i style="width:${pct}%"></i></span><span class="rg-sub">${esc(String(g.current || 0))} of ${esc(g.short)} so far · ${pct}%</span>` : ''}
      <span class="rg-sub">Now: ${esc(c.headline)}</span>
    </a></li>`;
  }).join('')}</ul>`;
}

function highlights(period, sp, t, ctx, locked) {
  const best = [...t.doneOn].filter(([, l]) => l.length).sort((a, b) => b[1].length - a[1].length || b[0].localeCompare(a[0]))[0];
  const moods = locked ? [] : t.moods;
  const happy = moods.length ? [...moods].sort((a, b) => b[1].mood - a[1].mood || b[0].localeCompare(a[0]))[0] : null;
  const hard = moods.length ? [...moods].sort((a, b) => a[1].mood - b[1].mood || b[0].localeCompare(a[0]))[0] : null;
  const wins = [...t.done].sort((a, b) => b.doneAt.localeCompare(a.doneAt)).slice(0, 8);
  const review = period === 'week' ? ctx.s.reviews[sp.days[0]] : null;
  const card = (k, html) => `<div class="rc-hl"><p class="rc-label">${k}</p>${html}</div>`;
  const cards = [
    best ? card('Busiest day', `<a href="#/today/${best[0]}"><b>${esc(fmtShort(best[0]))}</b> · ${plural(best[1].length, 'thing')} done</a>`) : '',
    happy && happy[1].mood >= 4 ? card('Best day', `<a href="#/diary/${happy[0]}">${face(moodOf(happy[1].mood), 20)}<b>${esc(fmtShort(happy[0]))}</b> · ${esc(moodOf(happy[1].mood).label)}</a>`) : '',
    hard && hard[1].mood <= 2 ? card('Hardest day', `<a href="#/diary/${hard[0]}">${face(moodOf(hard[1].mood), 20)}<b>${esc(fmtShort(hard[0]))}</b> · ${esc(moodOf(hard[1].mood).label)}</a>`) : '',
  ].join('');
  return `<section class="paper rc-card rc-wins">
    <div class="rc-wins-main">
      <h2 class="h-serif sm">The <em>receipts</em></h2>
      ${wins.length ? `<ol class="rc-receipt">${wins.map((i) => `<li><span class="rc-tick" aria-hidden="true">✓</span><span>${esc(i.text)}</span><small>${esc(fmtShort(i.doneAt.slice(0, 10)))}</small></li>`).join('')}</ol>
        ${t.done.length > wins.length ? `<p class="hint">and ${t.done.length - wins.length} more.</p>` : ''}` : '<p class="soft">Nothing done yet this time. That is information, not a verdict.</p>'}
    </div>
    <div class="rc-wins-side">
      ${cards || '<p class="soft">Highlights appear as the days fill in.</p>'}
      ${period === 'week' ? (review?.savedAt ? `<div class="rc-hl rc-review"><p class="rc-label">Your review</p>
          ${review.won ? `<p><b>Went well:</b> ${esc(review.won)}</p>` : ''}${review.blocked ? `<p><b>In the way:</b> ${esc(review.blocked)}</p>` : ''}${review.change ? `<p><b>Next:</b> ${esc(review.change)}</p>` : ''}</div>`
        : sp.days.includes(ctx.today) ? '<div class="rc-hl"><p class="rc-label">Your review</p><a class="link" href="#/cases">Write this week’s review in Case Files</a></div>' : '') : ''}
    </div>
  </section>`;
}

/* -------------------------------------------------------------- actions */

export const act = {
  async unlock(el, e, ctx) {
    if (await askPin()) ctx.rerender();
  },
};

// One tooltip for every bar, face and row: on hover and on keyboard focus.
let tipEl = null;
function showTip(el) {
  if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'rc-tip'; tipEl.setAttribute('role', 'tooltip'); document.body.append(tipEl); }
  tipEl.textContent = el.dataset.tip;
  const r = el.getBoundingClientRect();
  tipEl.style.left = '0px';
  tipEl.style.top = '0px';
  tipEl.classList.add('show');
  const w = tipEl.offsetWidth;
  const h = tipEl.offsetHeight;
  tipEl.style.left = `${Math.min(Math.max(8, r.left + r.width / 2 - w / 2), window.innerWidth - w - 8)}px`;
  tipEl.style.top = `${r.top - h - 8 < 8 ? r.bottom + 8 : r.top - h - 8}px`;
}
const hideTip = () => tipEl?.classList.remove('show');

export function mount(root) {
  hideTip();
  lock.stillHere();
  const box = root.querySelector('.recap');
  if (!box) return;
  const on = (e) => { const el = e.target.closest('[data-tip]'); if (el && box.contains(el)) showTip(el); };
  const off = (e) => { if (e.target.closest('[data-tip]')) hideTip(); };
  box.addEventListener('pointerover', on);
  box.addEventListener('pointerout', off);
  box.addEventListener('focusin', on);
  box.addEventListener('focusout', off);
}

export function leave() {
  hideTip();
  lock.stepAway();
}
