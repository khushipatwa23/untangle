import * as store from '../store.js';
import { esc, toast } from '../ui.js';
import { parseGoal } from '../brain.js';
import { fmtShort, addDays, startOfWeek } from '../dates.js';
import { stickerSVG } from '../art.js';

export const title = 'Welcome';

const EXAMPLES = ['Make my first $1,000 by 28 March', 'Take 24 Spanish lessons', 'Run 10 km without stopping'];

export function render(ctx) {
  const end = addDays(startOfWeek(ctx.today), 83);
  return `<section class="welcome">
    <div class="welcome-art" aria-hidden="true">
      <span class="wa wa1">${stickerSVG('star')}</span><span class="wa wa2">${stickerSVG('heart')}</span>
      <span class="wa wa3">${stickerSVG('sparkle')}</span><span class="wa wa4">${stickerSVG('shades')}</span>
    </div>
    <div class="paper welcome-card">
      <p class="eyebrow">Untangle · a twelve-week planner</p>
      <h1 class="h-display xl">Tell me <em>all your goals.</em></h1>
      <p class="lede">Up to three, for the next twelve weeks. Say them like you would to a friend. I will do the maths and tell you, kindly, if one is delusional.</p>
      <form data-form="start" class="welcome-form" autocomplete="off">
        ${[0, 1, 2].map((i) => `<div class="wg">
          <span class="wg-n">${i + 1}</span>
          <div class="wg-fields">
            <input class="field big" name="g${i}" data-input="preview" data-i="${i}" placeholder="${esc(EXAMPLES[i])}" aria-label="Goal ${i + 1}" ${i === 0 ? 'autofocus' : ''}>
            <input class="field sm" name="w${i}" placeholder="Words about it, e.g. shop, boxes, market (optional)" aria-label="Words about goal ${i + 1}">
            <p class="wg-preview hint" data-preview="${i}"></p>
          </div>
        </div>`).join('')}
        <label class="menu-label" for="wl-name">What should I call you? <small>(optional)</small></label>
        <input id="wl-name" class="field" name="name" maxlength="40">
        <p class="hint">No date means the end of the season: ${esc(fmtShort(end))}. Everything stays on this device. No account, no subscription.</p>
        <div class="welcome-actions">
          <button class="btn red big">Start my twelve weeks</button>
          <button type="button" class="btn ghost" data-act="sample">Show me a sample first</button>
        </div>
      </form>
    </div>
  </section>`;
}

export const input = {
  preview(el) {
    const out = document.querySelector(`[data-preview="${el.dataset.i}"]`);
    const v = el.value.trim();
    if (!out) return;
    if (!v) { out.textContent = ''; return; }
    const end = addDays(startOfWeek(store.today()), 83);
    const p = parseGoal(v, store.today(), end);
    out.innerHTML = `I read: ${p.target != null ? `counting <b>${esc(p.short)}</b>, ` : ''}by <b>${esc(fmtShort(p.deadline))}</b>.`;
  },
};

export const forms = {
  start(form, data, ctx) {
    const goals = [0, 1, 2].map((i) => ({ text: String(data[`g${i}`] || ''), words: data[`w${i}`] })).filter((g) => g.text.trim());
    if (!goals.length) {
      toast('Write at least one goal. Or look at the sample first.');
      form.querySelector('input')?.focus();
      return;
    }
    store.startFresh({ name: String(data.name || '').trim(), goals });
    toast('Now empty your head. Everything, in any order.');
    ctx.go('dump');
  },
};

export const act = {
  sample(el, e, ctx) {
    store.loadSample();
    ctx.go('today');
  },
};
