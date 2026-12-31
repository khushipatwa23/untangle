import * as store from '../store.js';
import { pill, help, addForm, fmtNum } from '../components.js';
import { fmtShort, addDays } from '../dates.js';
import { esc, attr, hash, rng, toast } from '../ui.js';
import { ICON } from '../art.js';
import { untangle, realityCheck, velocity } from '../brain.js';
import { verdictStamp, tipButtons, expectedNow, removeGoalFlow } from './season.js';

export const title = 'Goal';

let flipFrom = null;

const LANES = [
  ['week', 'Week', 'red'],
  ['next', 'Next', 'pink'],
  ['later', 'Later', 'plain'],
];

function modeOf(ctx) {
  const m = ctx.args[1];
  return m === 'tangle' || m === 'check' || m === 'thread' ? m : 'board';
}

/** This week holds about what you finish in a week (3 to 7; 4 until there is a pace). */
function capacityFor(g, today) {
  const vel = velocity(store.live(), today, g.id);
  return { vel, capacity: Math.max(3, Math.min(7, Math.round(vel) || 4)) };
}

// Whole cards only: the buttons inside a card carry the same data-id.
const CARD = ':is(.pill, .thought-card)[data-id]';

const byStep = (a, b) => (a.step || 1e9) - (b.step || 1e9) || String(a.createdAt).localeCompare(String(b.createdAt));

export function render(ctx) {
  const g = store.goalById(ctx.args[0]);
  if (!g) {
    return `<section class="paper empty-page"><h1 class="h-serif">That goal is <em>gone</em>.</h1><a class="btn red" href="#/season">Back to the season</a></section>`;
  }
  const mode = modeOf(ctx);
  const items = store.live().filter((i) => i.sorted && i.goalId === g.id);
  const tabs = [['board', 'Board'], ['tangle', 'Tangle'], ['check', 'Reality check']];
  return `
  <section class="goal goal-${mode}">
    <header class="view-head goal-head">
      <a class="back" href="#/season">${ICON.left} Season</a>
      <h1 class="h-serif">${esc(g.title)} <em>by ${esc(fmtShort(g.deadline))}</em></h1>
      <div class="head-actions">
        <nav class="seg big" aria-label="View">${tabs.map(([k, l]) => { const on = mode === k || (mode === 'thread' && k === 'tangle'); return `<a class="${on ? 'on' : ''}" href="#/goal/${g.id}${k === 'board' ? '' : `/${k}`}" ${on ? 'aria-current="page"' : ''}>${l}</a>`; }).join('')}</nav>
        ${addForm('add-goal-item', 'Add something this needs', '', `add-goal-${g.id}`)}
      </div>
    </header>
    ${mode === 'board' ? board(g, items) : mode === 'tangle' ? tangle(g, items) : mode === 'thread' ? thread(g, items, ctx) : check(g, items, ctx)}
  </section>`;
}

/* --------------------------------------------------------------- board */

function board(g, items) {
  const open = (lane) => items.filter((i) => !i.done && i.lane === lane).sort(byStep);
  const done = items.filter((i) => i.done).sort((a, b) => String(b.doneAt).localeCompare(String(a.doneAt)));
  return `<div class="board" data-hscroll data-scroll="board">
    ${LANES.map(([lane, label, tone]) => {
      const list = open(lane);
      const doable = list.filter((i) => store.isDoable(i));
      const thoughts = list.filter((i) => !store.isDoable(i));
      return `<div class="lane lane-${lane}" data-drop="lane:${lane}">
        <h2 class="lane-head"><span>${label}</span>${doable.length ? `<small>${doable.length} left</small>` : ''}</h2>
        <div class="stack-sm">
          ${doable.map((i) => pill(i, { tone, meta: ['day', 'time'] })).join('')}
          ${thoughts.map((i) => pill(i, {})).join('')}
          ${!list.length ? `<p class="soft">${lane === 'week' ? 'Drag the next few things here.' : 'Empty.'}</p>` : ''}
        </div>
        ${addForm('add-lane', lane === 'later' ? 'Add a task or an idea' : 'Add a task', `data-lane="${lane}"`, `add-lane-${g.id}-${lane}`)}
      </div>`;
    }).join('')}
    <div class="lane lane-done" data-drop="lane:done">
      <h2 class="lane-head"><span>Done</span>${done.length ? `<small>${done.length}</small>` : ''}</h2>
      <div class="stack-sm">
        ${done.slice(0, 30).map((i) => `${pill(i, { tone: 'plain' })}${i.proof?.note ? `<p class="proof-note">“${esc(i.proof.note)}”</p>` : ''}`).join('') || '<p class="soft">Drop finished things here.</p>'}
      </div>
      ${done.length ? `<button type="button" class="link" data-act="proof" data-id="${(done.find((i) => !i.proof?.note) || done[0]).id}">What happened? Add proof</button>` : ''}
    </div>
  </div>`;
}

/* -------------------------------------------------------------- tangle */

function positions(g, items) {
  // A 5 x 6 grid (minus the middle, where the Untangle button sits). Odd columns are
  // staggered half a row so neighbours never share a line, and every centre stays far
  // enough from the edge that a label is never cut off.
  const r = rng(hash(g.id) || 7);
  const cols = 5;
  const rows = 6;
  let cells = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (!(x === 2 && (y === 2 || y === 3))) cells.push([x, y]);
  cells = cells.map((c) => [c, r()]).sort((a, b) => a[1] - b[1]).map(([c]) => c);
  const pos = new Map();
  items.forEach((it, idx) => {
    const [cx, cy] = cells[idx % cells.length];
    const lap = Math.floor(idx / cells.length) % 3;
    const jr = rng(hash(it.id));
    const x = 8 + ((cx + 0.5 + (jr() - 0.5) * 0.2 + lap * 0.22) / cols) * 84;
    const y = 6 + ((cy + 0.5 + (cx % 2) * 0.5 + (jr() - 0.5) * 0.2 + lap * 0.25) / (rows + 0.5)) * 88;
    pos.set(it.id, [Math.min(88, x), Math.min(92, y), Math.round((jr() - 0.5) * 10)]);
  });
  return pos;
}

function catmull(points) {
  let d = `M${points[0][0].toFixed(0)} ${points[0][1].toFixed(0)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] || points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(0)} ${c1[1].toFixed(0)} ${c2[0].toFixed(0)} ${c2[1].toFixed(0)} ${p2[0].toFixed(0)} ${p2[1].toFixed(0)}`;
  }
  return d;
}

function tangleLines(g, pos) {
  const r = rng(hash(`${g.id}-lines`) || 3);
  const pts = [...pos.values()].map(([x, y]) => [x * 10, y * 6]);
  const paths = [];
  const n = Math.min(9, 4 + Math.ceil(pts.length / 4));
  for (let k = 0; k < n; k++) {
    const route = [];
    const len = 6 + Math.floor(r() * 5);
    for (let j = 0; j < len; j++) {
      if (pts.length && r() < (pts.length < 6 ? 0.25 : 0.55)) {
        const p = pts[Math.floor(r() * pts.length)];
        route.push([p[0] + (r() - 0.5) * 60, p[1] + (r() - 0.5) * 30]);
      } else route.push([r() * 1000, r() * 600]);
    }
    paths.push(catmull(route));
  }
  const dots = pts.filter(() => r() < 0.5).map((p) => `<circle cx="${(p[0] - 8).toFixed(0)}" cy="${(p[1] + 4).toFixed(0)}" r="3.5"/>`).join('');
  return `<svg class="tangle-lines" viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true">
    ${paths.map((d) => `<path d="${d}"/>`).join('')}<g class="tl-dots">${dots}</g></svg>`;
}

function tangle(g, items) {
  const open = items.filter((i) => !i.done);
  const pos = positions(g, open);
  return `<div class="tangle paper">
    ${tangleLines(g, pos)}
    ${open.map((i) => {
      const [x, y, rot] = pos.get(i.id);
      return `<div class="t-node" style="left:${x}%;top:${y}%;--r:${rot}deg">${pill(i, { tone: i.flag ? undefined : 'plain', compact: true })}</div>`;
    }).join('')}
    <div class="tangle-center">
      <p class="tangle-count">${open.length} ${open.length === 1 ? 'thing' : 'things'}, no order yet</p>
      <button type="button" class="btn red big untangle-btn" data-act="untangle" ${open.length ? '' : 'disabled'}>Untangle</button>
      <button type="button" class="link" data-act="focus-add">What helps this goal?</button>
    </div>
  </div>`;
}

/* --------------------------------------------------------------- check */

function check(g, items, ctx) {
  const live = store.live();
  const c = realityCheck(g, live, ctx.today);
  const s = ctx.s;
  const weeks = s.season.weeks;
  const perWeek = Array.from({ length: weeks }, (_, w) => {
    const a = addDays(s.season.start, w * 7);
    const b = addDays(a, 6);
    return items.filter((i) => i.done && i.doneAt && i.doneAt.slice(0, 10) >= a && i.doneAt.slice(0, 10) <= b).length;
  });
  const max = Math.max(3, ...perWeek);
  const exp = expectedNow(g, s, ctx.today);
  const nowWeek = store.seasonWeek(ctx.today);
  const rows = [
    ['Still to do', c.open],
    ['Already done', c.done],
    ['Time left', c.daysLeft < 0 ? 'none' : `${c.daysLeft} days (${(c.daysLeft / 7).toFixed(1)} weeks)`],
    ['Your pace', c.vel > 0 ? `${(Math.round(c.vel * 10) / 10)} a week` : 'not measured yet'],
    ['Pace needed', c.weeksLeft > 0 ? `${(Math.round((c.open / c.weeksLeft) * 10) / 10)} a week` : '—'],
    ['Done at this pace', c.projected ? fmtShort(c.projected) : '—'],
  ];
  if (g.target != null) rows.push(['Progress', `${fmtNum(g.current || 0)} of ${fmtNum(g.target)} ${g.unit || ''}${exp != null ? ` (an even pace would be ${fmtNum(Math.round(exp))} by today)` : ''}`]);
  const own = velocity(live, ctx.today, g.id);
  return `<div class="check-page">
    <div class="paper check-hero">
      ${verdictStamp(c, 'huge')}
      <p class="check-head big">${esc(c.headline)}</p>
      <p class="check-detail">${esc(c.detail)}</p>
      ${tipButtons(g, c)}
      <p class="hint">${own * 3 >= 2 ? 'Pace is measured from what you finished for this goal in the last three weeks.' : c.vel > 0 ? 'Nothing finished for this goal lately, so this uses your pace across all goals.' : ''} No AI involved: this is arithmetic on your own lists.</p>
    </div>
    <div class="paper check-table">
      <h2 class="h-label">The maths ${help('Pace = things you finished in the last 21 days ÷ 3. Capacity = pace × weeks left. More to do than capacity means the date is optimistic.')}</h2>
      <dl>${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(String(v))}</dd></div>`).join('')}</dl>
      <h2 class="h-label">Finished per week</h2>
      <div class="bars" role="img" aria-label="Things finished each week of the season: ${perWeek.join(', ')}">
        ${perWeek.map((n, w) => `<div class="bar-col ${w + 1 === nowWeek ? 'now' : ''} ${w + 1 > nowWeek ? 'future' : ''}"><span class="bar-val">${w + 1 <= nowWeek ? n : ''}</span><i style="height:${(n / max) * 100}%"></i><span class="bar-x">${w + 1}</span></div>`).join('')}
      </div>
      <div class="goal-edit">
        <label class="menu-label" for="gd">Deadline</label>
        <input type="date" id="gd" class="field sm" data-change="deadline" data-id="${g.id}" value="${attr(g.deadline)}">
        <button type="button" class="btn ghost sm" data-act="remove-goal" data-id="${g.id}">${ICON.trash} Remove goal</button>
      </div>
    </div>
  </div>`;
}

/* -------------------------------------------------------------- thread */

const GROUPS = [
  ['week', 'This week', 'red'],
  ['next', 'Next', 'pink'],
  ['later', 'Later', 'plain'],
];

/** The tangle, untangled: one thread through every step, in order, with the reason for each place. */
function thread(g, items, ctx) {
  const open = items.filter((i) => !i.done);
  if (!open.length) {
    return `<div class="paper empty-page"><p class="h-serif sm">Nothing to untangle. <em>Add what this goal needs.</em></p></div>`;
  }
  const { vel, capacity } = capacityFor(g, ctx.today);
  const { lanes, order, reasons } = untangle(open, { today: ctx.today, capacity });
  const byId = new Map(open.map((i) => [i.id, i]));
  const steps = order.map((id) => byId.get(id)).filter((i) => store.isDoable(i));
  const thoughts = order.map((id) => byId.get(id)).filter((i) => !store.isDoable(i));
  const pace = vel * 3 >= 2
    ? `This week holds ${capacity}: about what you finish in a week.`
    : `This week holds ${capacity} until I know your pace.`;
  let n = 0;
  const list = GROUPS.map(([lane, label, tone]) => {
    const mine = steps.filter((i) => lanes.get(i.id) === lane);
    if (!mine.length) return '';
    return `<li class="thread-group"><h3>${label} <small>${mine.length}</small></h3></li>
      ${mine.map((i) => { n += 1; return `<li class="thread-step lane-${lane}" style="--i:${n}">
        <span class="thread-n" aria-hidden="true">${n}</span>
        <div class="thread-body">${pill(i, { tone, meta: ['day', 'time'], draggable: false })}<span class="thread-why">${esc(reasons.get(i.id) || '')}</span></div>
      </li>`; }).join('')}`;
  }).join('');
  // Arriving from the tangle, the cards fly in themselves, so the rows skip their own entrance.
  return `<div class="thread-page ${flipFrom ? 'is-arriving' : ''}">
    <aside class="thread-intro paper">
      <p class="thread-kicker">Untangled</p>
      <h2 class="h-serif">Start at <em>1</em>.</h2>
      <p class="thread-sub">Overdue and dated things first, then anything you flagged, then quick wins. Things that wait on something else go last. ${esc(pace)}</p>
      <div class="thread-actions">
        <button type="button" class="btn red" data-act="apply-thread">Put it on the board</button>
        <a class="btn ghost" href="#/goal/${g.id}/tangle">Tangle it back</a>
      </div>
      <p class="hint">Nothing is saved yet. Tap a step to change its date or flag, and the order updates.</p>
    </aside>
    <div class="thread paper">
      <ol class="thread-list">${list}</ol>
      ${thoughts.length ? `<div class="thread-ideas">
        <h3>Not steps yet <small>${thoughts.length}</small></h3>
        <div class="thread-ideas-list">${thoughts.map((i) => pill(i, { draggable: false })).join('')}</div>
      </div>` : ''}
    </div>
  </div>`;
}

/** Same curve, pulled flat: every point moved onto one horizontal line, so the string looks taut. */
function taut(d) {
  const nums = d.match(/-?\d+(\.\d+)?/g)?.map(Number) || [];
  const ys = nums.filter((_, k) => k % 2 === 1);
  const y = ys.length ? Math.round(ys.reduce((a, b) => a + b, 0) / ys.length) : 300;
  let k = 0;
  return d.replace(/-?\d+(\.\d+)?/g, (m) => (k++ % 2 === 1 ? String(y) : m));
}

function rectsOf(sel) {
  const rects = new Map();
  document.querySelectorAll(sel).forEach((n) => rects.set(n.dataset.id, n.getBoundingClientRect()));
  return rects;
}

/* ------------------------------------------------------------- actions */

export const act = {
  untangle(el, e, ctx) {
    const g = store.goalById(ctx.args[0]);
    const box = document.querySelector('.tangle');
    const go = () => { flipFrom = rectsOf(`.tangle ${CARD}`); ctx.go(`goal/${g.id}/thread`); };
    if (!box || matchMedia('(prefers-reduced-motion: reduce)').matches) { go(); return; }
    // Pull every string taut, let it go, and straighten the cards before they line up.
    box.classList.add('is-untangling');
    box.querySelectorAll('.tangle-lines path').forEach((p, k) => {
      const d = p.getAttribute('d');
      try {
        p.animate([{ d: `path("${d}")`, opacity: 0.85 }, { d: `path("${taut(d)}")`, opacity: 0.85, offset: 0.6 }, { d: `path("${taut(d)}")`, opacity: 0 }],
          { duration: 700, delay: k * 25, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'forwards' });
      } catch { p.animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: 600, fill: 'forwards' }); }
    });
    setTimeout(go, 760);
  },
  'apply-thread'(el, e, ctx) {
    const g = store.goalById(ctx.args[0]);
    const open = store.live().filter((i) => i.sorted && i.goalId === g.id && !i.done);
    const { lanes, order, counts } = untangle(open, { today: ctx.today, capacity: capacityFor(g, ctx.today).capacity });
    flipFrom = rectsOf(`.thread-page ${CARD}`);
    store.applyLanes(lanes, order);
    ctx.go(`goal/${g.id}`);
    toast(`On the board: ${counts.week} this week, ${counts.next} next, ${counts.later} later.`);
  },
  'focus-add'(el) {
    document.querySelector('.goal-head .add-input')?.focus();
  },
  proof(el) {
    const target = document.querySelector(`.lane-done [data-id="${el.dataset.id}"] [data-act="item-menu"]`) || el;
    target.click();
  },
  'remove-goal'(el, e, ctx) { removeGoalFlow(el.dataset.id, ctx.go); },
};

export const change = {
  deadline(el) { if (el.value) store.updateGoal(el.dataset.id, { deadline: el.value }); },
};

export const forms = {
  'add-goal-item'(form, data, ctx) {
    if (store.addItem(data.text, { goalId: ctx.args[0] })) form.reset();
  },
  'add-lane'(form, data, ctx) {
    const lane = form.dataset.lane;
    if (store.addItem(data.text, { goalId: ctx.args[0], lane })) form.reset();
  },
};

export function mount(root) {
  if (!flipFrom) return;
  const from = flipFrom;
  flipFrom = null;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  root.querySelectorAll(`.board ${CARD}, .thread-page ${CARD}`).forEach((el, i) => {
    const f = from.get(el.dataset.id);
    if (!f) return;
    const l = el.getBoundingClientRect();
    const rot = ((i * 37) % 14) - 7;
    el.animate(
      [{ transform: `translate(${f.left - l.left}px, ${f.top - l.top}px) rotate(${rot}deg)`, opacity: 0.6 }, { transform: 'none', opacity: 1 }],
      { duration: 620 + (i % 6) * 60, easing: 'cubic-bezier(.2,.85,.25,1)', fill: 'backwards' },
    );
  });
}

