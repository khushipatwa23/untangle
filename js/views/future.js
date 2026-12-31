import * as store from '../store.js';
import { help, portrait } from '../components.js';
import { fmtShort, fmtDay, DAYS, weekdayIndex, diffDays } from '../dates.js';
import { esc, attr, confirmBox } from '../ui.js';
import { ICON } from '../art.js';
import { realityCheck, velocity, tokenize } from '../brain.js';
import { verdictStamp } from './season.js';
import { moodInsight } from './diary.js';
import { isLocked } from '../lock.js';

export const title = 'Future Me';

let reading = null;

export function render(ctx) {
  const s = ctx.s;
  const live = store.live();
  const vel = velocity(live, ctx.today);
  const done = live.filter((i) => i.done && i.doneAt);
  const byDay = Array(7).fill(0);
  for (const i of done) byDay[weekdayIndex(i.doneAt.slice(0, 10))]++;
  const best = done.length >= 5 ? byDay.indexOf(Math.max(...byDay)) : -1;
  const streaks = store.activeHabits().map((h) => [h, store.streak(h, ctx.today)]).sort((a, b) => b[1] - a[1]);
  const words = topWords(live);
  const letters = [...s.letters].sort((a, b) => a.opensOn.localeCompare(b.opensOn));
  const end = store.seasonEnd();
  const name = s.profile.name ? `, ${esc(s.profile.name)}` : '';
  const mood = isLocked() ? null : moodInsight(s, ctx.today);
  const r1 = (x) => (Math.round(x * 10) / 10).toString();

  return `<section class="future">
    <header class="view-head">
      ${help('Future Me is the part of this app that thinks ahead: honest notes from your own numbers, and letters you write now that only open later.')}
      <h1 class="h-display">Future <em>me</em></h1>
      <p class="h-sub">Notes from the person you are becoming${name}.</p>
    </header>
    <div class="future-grid">
      <div class="paper fm-notes">
        <div class="fm-top">${portrait('fm-portrait')}<p class="h-serif sm">Here is what I can <em>see from here.</em></p></div>
        <ul class="fm-list">
          ${s.goals.map((g) => {
            const c = realityCheck(g, live, ctx.today);
            return `<li><a href="#/goal/${g.id}/check">${verdictStamp(c, 'small')}<span><b>${esc(g.short)}.</b> ${esc(c.headline)} ${esc(c.detail)}</span></a></li>`;
          }).join('')}
          <li><span class="fm-ico">↗</span><span>${vel > 0 ? `You finish about <b>${(Math.round(vel * 10) / 10)}</b> things a week, counting the last three weeks.` : 'Finish a few things and I will learn your pace.'}</span></li>
          ${best >= 0 ? `<li><span class="fm-ico">★</span><span><b>${DAYS[best]}</b> is your best day: ${byDay[best]} of ${done.length} things finished. Put the hard thing there.</span></li>` : ''}
          ${streaks[0] && streaks[0][1] > 1 ? `<li><span class="fm-ico">●</span><span>Longest streak right now: <b>${esc(streaks[0][0].text)}</b>, ${streaks[0][1]} days. Don't break the chain tonight.</span></li>` : ''}
          ${mood?.best ? `<li><span class="fm-ico">♥</span><span>On days you <b>${esc(mood.best.habit.text.toLowerCase())}</b>, your diary mood averages <b>${r1(mood.best.on)}</b> out of 5. On days you don't, <b>${r1(mood.best.off)}</b>. <a href="#/diary">Diary</a></span></li>` : mood ? `<li><span class="fm-ico">♥</span><span>${mood.good} of your last ${mood.total} diary days were good or better. <a href="#/diary">Diary</a></span></li>` : ''}
          ${words.length ? `<li><span class="fm-ico">✎</span><span>Your head keeps coming back to <b>${words.map(esc).join('</b>, <b>')}</b>.</span></li>` : ''}
        </ul>
      </div>

      <div class="paper fm-letters">
        <h2 class="h-serif sm">Letters to <em>future you</em></h2>
        <form data-form="letter" class="letter-form" autocomplete="off">
          <textarea name="body" class="field letter-paper" rows="5" placeholder="Dear me in twelve weeks…" aria-label="Your letter" required></textarea>
          <div class="row-between">
            <label class="hint">Opens on <input type="date" name="opensOn" class="field sm" value="${attr(end)}" min="${attr(ctx.today)}" required></label>
            <button class="btn red">Seal it</button>
          </div>
        </form>
        <div class="envelopes">
          ${letters.map((l) => {
            const open = l.opensOn <= ctx.today;
            const days = diffDays(ctx.today, l.opensOn);
            if (reading === l.id && open) {
              return `<article class="letter-open">
                <p class="hint">Written ${esc(fmtDay(l.writtenAt.slice(0, 10)))}</p>
                <p class="letter-body">${esc(l.body).replace(/\n/g, '<br>')}</p>
                <div class="row"><button type="button" class="btn ghost sm" data-act="close-letter">Fold it back</button><button type="button" class="btn ghost sm" data-act="del-letter" data-id="${l.id}">${ICON.trash} Throw away</button></div>
              </article>`;
            }
            return `<button type="button" class="envelope ${open ? 'can-open' : 'sealed'}" data-act="${open ? 'read-letter' : 'sealed'}" data-id="${l.id}" ${open ? '' : 'aria-disabled="true"'}>
              <span class="env-flap"></span><span class="env-seal" aria-hidden="true">${open ? '♥' : ICON.lock}</span>
              <span class="env-text">${open ? 'Ready to open' : `Opens ${esc(fmtShort(l.opensOn))}`}</span>
              <span class="env-sub">${open ? `Written ${esc(fmtShort(l.writtenAt.slice(0, 10)))}` : `${days} ${days === 1 ? 'day' : 'days'} to go`}</span>
            </button>`;
          }).join('') || '<p class="soft">No letters yet. Write one now; it stays sealed until the date.</p>'}
        </div>
      </div>
    </div>
  </section>`;
}

const DULL = new Set(['thing', 'get', 'call', 'book', 'buy', 'send', 'find', 'take', 'write', 'ask', 'day', 'try', 'look', 'start', 'finish', 'lesson', 'run']);
function topWords(items) {
  const count = new Map();
  for (const i of items) for (const t of new Set(tokenize(i.text))) if (t.length > 3 && !DULL.has(t)) count.set(t, (count.get(t) || 0) + 1);
  return [...count].filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([w]) => w);
}

export const act = {
  'read-letter'(el, e, ctx) {
    reading = el.dataset.id;
    const l = ctx.s.letters.find((x) => x.id === reading);
    if (l && !l.openedAt) store.commit(() => { l.openedAt = new Date().toISOString(); }, { undo: false });
    else ctx.rerender();
  },
  'close-letter'(el, e, ctx) { reading = null; ctx.rerender(); },
  sealed(el) {
    el.classList.remove('shake');
    void el.offsetWidth;
    el.classList.add('shake');
  },
  async 'del-letter'(el) {
    if (await confirmBox('Throw this letter away?', { yes: 'Throw away', danger: true })) {
      store.commit((s) => { s.letters = s.letters.filter((x) => x.id !== el.dataset.id); });
      reading = null;
    }
  },
};

export const forms = {
  letter(form, data) {
    store.addLetter(data.body, data.opensOn);
    form.reset();
  },
};
