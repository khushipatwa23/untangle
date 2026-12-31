import * as store from '../store.js';
import { help, fmtNum } from '../components.js';
import { addDays, fmtShort, fmtRange, numberWord, diffDays } from '../dates.js';
import { esc, confirmBox } from '../ui.js';
import { realityCheck, parseGoal } from '../brain.js';

export const title = 'Season';

export const VERDICT = {
  delusional: ['Delusional?', 'v-delusional'],
  tight: ['Tight', 'v-tight'],
  'on-track': ['On track', 'v-on-track'],
  unknown: ['Too early', 'v-unknown'],
  empty: ['No steps', 'v-unknown'],
  past: ['Past due', 'v-past'],
  done: ['Done', 'v-done'],
};

export function verdictStamp(check, extra = '') {
  const [label, cls] = VERDICT[check.verdict] || VERDICT.unknown;
  return `<span class="stamp ${cls} ${extra}">${esc(label)}</span>`;
}

/** Where should the metric be by today if progress were even? */
export function expectedNow(g, s, today) {
  if (g.target == null) return null;
  const start = (g.createdAt || s.season.start).slice(0, 10);
  const total = Math.max(1, diffDays(start, g.deadline));
  const gone = Math.min(total, Math.max(0, diffDays(start, today)));
  return (g.target * gone) / total;
}

export function render(ctx) {
  const s = ctx.s;
  const weeks = s.season.weeks;
  const nowWeek = store.seasonWeek(ctx.today);
  const live = store.live();
  const doneByWeek = Array.from({ length: weeks }, (_, w) => {
    const a = addDays(s.season.start, w * 7);
    const b = addDays(a, 6);
    return live.filter((i) => i.done && i.doneAt && i.doneAt.slice(0, 10) >= a && i.doneAt.slice(0, 10) <= b).length;
  });
  const maxDone = Math.max(4, ...doneByWeek);
  const end = store.seasonEnd();

  return `
  <section class="season">
    <header class="view-head">
      ${help('Your twelve weeks. Each goal gets an honest reality check: what is left, how fast you actually finish things, and whether the date is realistic.')}
      <h1 class="h-display">Twelve <em>weeks</em></h1>
      <p class="h-sub">${esc(s.season.title)} · ${esc(fmtRange(s.season.start, end))} · ${nowWeek < 1 ? 'starts soon' : nowWeek > weeks ? 'finished' : `week ${numberWord(nowWeek)} of ${numberWord(weeks)}`}</p>
    </header>

    <ol class="weeks-strip paper" aria-label="Weeks of the season">
      ${doneByWeek.map((n, w) => {
        const a = addDays(s.season.start, w * 7);
        const state = w + 1 < nowWeek ? 'past' : w + 1 === nowWeek ? 'now' : 'future';
        return `<li class="wk ${state}"><a href="#/week/${a}" aria-label="Week ${w + 1}, ${n} done">
          <span class="wk-n">${w + 1}</span>
          <span class="wk-bar"><i style="height:${Math.round((n / maxDone) * 100)}%"></i></span>
          <span class="wk-d">${state === 'future' ? esc(fmtShort(a)) : `${n} done`}</span>
        </a></li>`;
      }).join('')}
    </ol>

    <div class="goals-grid">
      ${s.goals.map((g) => goalCard(g, s, ctx.today, live)).join('')}
      ${s.goals.length < 5 ? `<form class="paper goal-card goal-new" data-form="add-goal" autocomplete="off">
          <h2 class="h-serif sm">A new <em>goal</em></h2>
          <label class="menu-label" for="ng-text">Say it the way you would to a friend</label>
          <input id="ng-text" class="field" name="text" data-input="goal-preview" placeholder="Make my first $1,000 by 28 March" required>
          <label class="menu-label" for="ng-words">Words that belong to it <small>(helps sorting)</small></label>
          <input id="ng-words" class="field" name="words" placeholder="shop, boxes, market">
          <p class="goal-preview hint" aria-live="polite">Numbers and dates are understood. No date means the end of the season.</p>
          <button class="btn red">Add goal</button>
        </form>` : ''}
    </div>
  </section>`;
}

function goalCard(g, s, today, live) {
  const check = realityCheck(g, live, today);
  const exp = expectedNow(g, s, today);
  const pct = g.target ? Math.min(100, (Number(g.current || 0) / g.target) * 100) : null;
  const expPct = exp != null && g.target ? Math.min(100, (exp / g.target) * 100) : null;
  return `<article class="paper goal-card">
    ${verdictStamp(check, 'corner')}
    <a class="goal-title" href="#/goal/${g.id}"><h2 class="h-serif sm">${esc(g.title)} <em>by ${esc(fmtShort(g.deadline))}</em></h2></a>
    ${g.target != null ? `<div class="goal-metric">
        <button type="button" class="metric-num" data-act="metric" data-id="${g.id}" aria-label="Log progress">${fmtNum(g.current || 0)}</button>
        <span class="metric-unit">of ${esc(fmtNum(g.target))} ${esc(g.unit || '')}</span>
        <div class="progress" role="img" aria-label="${Math.round(pct)} percent done${expPct != null ? `, ${Math.round(expPct)} percent expected by now` : ''}">
          <i style="width:${pct}%"></i>${expPct != null ? `<b class="${expPct < 10 ? 'edge-l' : expPct > 90 ? 'edge-r' : ''}" style="left:${expPct}%" title="Where an even pace would be today"></b>` : ''}
        </div>
      </div>` : ''}
    <p class="goal-counts"><b>${check.open}</b> to do · <b>${check.done}</b> done · <b>${check.daysLeft < 0 ? 0 : Math.ceil(check.daysLeft / 7)}</b> weeks left</p>
    <div class="check">
      <p class="check-head">${esc(check.headline)}</p>
      <p class="check-detail">${esc(check.detail)}</p>
      ${tipButtons(g, check)}
    </div>
    <div class="card-actions">
      <a class="btn sm" href="#/goal/${g.id}">Board</a>
      <a class="btn sm ghost" href="#/goal/${g.id}/tangle">Tangle</a>
      <a class="btn sm ghost" href="#/goal/${g.id}/check">The maths</a>
    </div>
  </article>`;
}

export function tipButtons(g, check) {
  const out = [];
  if (check.projected && (check.verdict === 'delusional' || check.verdict === 'tight')) {
    out.push(`<button type="button" class="btn xs ghost" data-act="move-date" data-id="${g.id}" data-v="${check.projected}">Move the date to ${esc(fmtShort(check.projected))}</button>`);
  }
  if (check.cut) out.push(`<a class="btn xs ghost" href="#/goal/${g.id}">Cut ${check.cut} ${check.cut === 1 ? 'thing' : 'things'}</a>`);
  if (check.verdict === 'empty') out.push(`<a class="btn xs ghost" href="#/dump">Brain dump</a>`);
  if (check.verdict === 'past') out.push(`<button type="button" class="btn xs ghost" data-act="move-date" data-id="${g.id}" data-v="${addDays(store.today(), 14)}">Give it two more weeks</button>`);
  return out.length ? `<div class="tips">${out.join('')}</div>` : '';
}

export const act = {
  'move-date'(el) {
    store.updateGoal(el.dataset.id, { deadline: el.dataset.v });
  },
};

export const input = {
  'goal-preview'(el) {
    const out = el.form.querySelector('.goal-preview');
    const v = el.value.trim();
    if (!v) { out.textContent = 'Numbers and dates are understood. No date means the end of the season.'; return; }
    const p = parseGoal(v, store.today(), store.seasonEnd());
    out.innerHTML = `I read: <b>${esc(p.title)}</b>${p.target != null ? ` · counting <b>${esc(p.short)}</b>` : ''} · by <b>${esc(fmtShort(p.deadline))}</b>`;
  },
};

export const forms = {
  'add-goal'(form, data) {
    const words = String(data.words || '').split(/[,;]/).map((w) => w.trim().toLowerCase()).filter(Boolean);
    const g = store.addGoal(data.text);
    if (g && words.length) store.updateGoal(g.id, { keywords: [...new Set([...g.keywords, ...words])] });
    form.reset();
  },
};

export async function removeGoalFlow(id, go) {
  const g = store.goalById(id);
  if (!g) return;
  if (await confirmBox(`Remove “${g.title}”? Its tasks stay, under Other tasks.`, { yes: 'Remove goal', danger: true })) {
    store.removeGoal(id);
    go('season');
  }
}

