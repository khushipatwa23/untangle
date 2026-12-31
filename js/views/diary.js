// Dear diary: one page a day. It saves as you type, never leaves this browser,
// and quietly links to what the planner saw happen that day.

import * as store from '../store.js';
import { help } from '../components.js';
import { addDays, diffDays, parseISO, DAYS, MONTHS, DAYS_SHORT, weekdayIndex, fmtShort, monthGrid } from '../dates.js';
import { esc, attr, pickFile, toast, confirmBox, hash } from '../ui.js';
import { ICON } from '../art.js';
import { mediaCache, putMedia, delMedia, fileToDataURL, resizeImage } from '../media.js';

export const title = 'Diary';

export const MOODS = [
  { v: 5, label: 'Glowing', color: '#e0203a', mouth: 'M10.5 18.5 Q16 26 21.5 18.5 Z' },
  { v: 4, label: 'Good', color: '#f48aa4', mouth: 'M11 19 Q16 23.5 21 19' },
  { v: 3, label: 'Okay', color: '#f3d65a', mouth: 'M11.5 20.5 H20.5' },
  { v: 2, label: 'Low', color: '#b9a7ee', mouth: 'M11 22 Q16 18.5 21 22' },
  { v: 1, label: 'Rough', color: '#6b5961', mouth: 'M10.5 23 Q16 16.5 21.5 23' },
];
export const moodOf = (v) => MOODS.find((m) => m.v === v) || null;

/** A small drawn face for a mood. */
export function face(m, size = 34) {
  const ink = m.v === 1 ? '#fff' : '#1d1015';
  return `<svg viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true">
    <circle cx="16" cy="16" r="14" fill="${m.color}"/>
    ${m.v >= 4 ? '<ellipse cx="8.2" cy="18.5" rx="2.3" ry="1.4" fill="#fff" opacity=".35"/><ellipse cx="23.8" cy="18.5" rx="2.3" ry="1.4" fill="#fff" opacity=".35"/>' : ''}
    <circle cx="11.5" cy="13" r="1.8" fill="${ink}"/><circle cx="20.5" cy="13" r="1.8" fill="${ink}"/>
    <path d="${m.mouth}" fill="${m.v === 5 ? ink : 'none'}" stroke="${ink}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
}

const PROMPTS = [
  'What made today worth it?',
  'What took more energy than it should have?',
  'One thing you are proud of, however small.',
  'What would you tell a friend who had your day?',
  'What did you avoid today, and why?',
  'Who made today better?',
  'What are you still replaying? Write it down and let it go.',
  'What surprised you?',
  'If tomorrow went perfectly, what would happen first?',
  'What did your body need today?',
  'Three small good things.',
  'What did you learn, about the work or about you?',
  'Where did the time go?',
  'What would future you thank you for today?',
  'What felt delusional today, and was it?',
  'Something you noticed that nobody else did.',
  'What is one thing you can drop?',
  'What did you finish? Write it like a receipt.',
];
const shift = new Map();
const promptFor = (day) => PROMPTS[(hash(day) + (shift.get(day) || 0)) % PROMPTS.length];

const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
function dayOf(ctx) {
  const d = ctx.args[0];
  return isDay(d) && d <= ctx.today ? d : ctx.today;
}
const words = (t) => (String(t || '').trim().match(/\S+/g) || []).length;

export function render(ctx) {
  const s = ctx.s;
  const day = dayOf(ctx);
  const isToday = day === ctx.today;
  const e = store.diaryEntry(day);
  const mood = moodOf(e?.mood);
  const d = parseISO(day);
  const photo = e?.photo && mediaCache.get(e.photo);
  const n = words(e?.text);

  return `<section class="diary">
    <header class="view-head">
      ${help('One page a day. It saves as you type and never leaves this browser (it is in your backup when you export). Undo never touches it. On the right: what the planner saw you do that day.')}
      <h1 class="h-display">Dear <em>diary</em></h1>
      <div class="head-actions">
        <div class="day-nav">
          <a class="icon-btn" href="#/diary/${addDays(day, -1)}" aria-label="The day before">${ICON.left}</a>
          ${isToday ? '<span class="chip on">Tonight</span>' : '<a class="chip" href="#/diary">Back to tonight</a>'}
          ${isToday ? `<span class="icon-btn" aria-disabled="true" style="opacity:.3">${ICON.right}</span>` : `<a class="icon-btn" href="#/diary/${addDays(day, 1)}" aria-label="The day after">${ICON.right}</a>`}
        </div>
      </div>
    </header>

    <div class="diary-grid">
      <article class="diary-page paper">
        <div class="dp-head">
          <p class="dp-date"><span class="dp-weekday">${esc(DAYS[weekdayIndex(day)])}</span><span class="h-serif">${d.getDate()} ${esc(MONTHS[d.getMonth()])}</span></p>
          <p class="dp-status"><span class="dp-words">${n ? `${n} ${n === 1 ? 'word' : 'words'}` : ''}</span><span class="dp-saved" aria-live="polite"></span></p>
        </div>

        <div class="moods" role="radiogroup" aria-label="How was ${isToday ? 'today' : 'that day'}?">
          ${MOODS.map((m) => `<button type="button" class="mood ${mood?.v === m.v ? 'on' : ''}" role="radio" aria-checked="${mood?.v === m.v}" data-act="mood" data-v="${m.v}">${face(m)}<span>${m.label}</span></button>`).join('')}
        </div>

        <p class="dp-prompt">
          <button type="button" class="dp-prompt-text" data-act="use-prompt" title="Write about this">${esc(promptFor(day))}</button>
          <button type="button" class="link" data-act="prompt">Another</button>
        </p>

        <textarea class="dp-text" data-input="text" data-key="diary-text" rows="9" placeholder="${isToday ? 'Start anywhere. Nobody is reading.' : 'Write it the way you remember it.'}" aria-label="Diary page for ${attr(fmtShort(day))}">${esc(e?.text || '')}</textarea>

        <div class="dp-photo-row">
          ${photo ? `<figure class="dp-photo"><span class="dp-tape" aria-hidden="true"></span><img src="${attr(photo)}" alt="Photo from ${attr(fmtShort(day))}"></figure>
            <button type="button" class="btn ghost sm" data-act="unphoto">${ICON.trash} Remove photo</button>`
            : `<button type="button" class="btn ghost sm" data-act="photo">Tape in a photo</button>`}
        </div>
      </article>

      <aside class="diary-side">
        ${receipts(day)}
        ${moodMonth(day, ctx.today)}
        ${pastPages(s, day)}
      </aside>
    </div>
  </section>`;
}

/** What the planner saw happen that day. */
function receipts(day) {
  const live = store.live();
  const done = live.filter((i) => i.done && i.doneAt && i.doneAt.slice(0, 10) === day);
  const kept = store.activeHabits().filter((h) => h.log[day]);
  const timed = live.filter((i) => i.day === day && i.time && !i.done).sort((a, b) => a.time.localeCompare(b.time));
  const row = (mark, text, sub = '') => `<li><span class="rc-mark">${mark}</span><span>${esc(text)}${sub ? ` <small>${esc(sub)}</small>` : ''}</span></li>`;
  const body = [
    done.length ? `<h3>Done</h3><ul>${done.map((i) => row('✓', i.text)).join('')}</ul>` : '',
    kept.length ? `<h3>Habits kept</h3><ul>${kept.map((h) => row('●', h.text)).join('')}</ul>` : '',
    timed.length ? `<h3>On the calendar</h3><ul>${timed.map((i) => row('◷', i.text, i.time)).join('')}</ul>` : '',
  ].join('');
  return `<div class="paper dp-receipts">
    <h2 class="h-serif sm">The day, in <em>receipts</em></h2>
    ${body || '<p class="soft">Nothing ticked off. Some days are like that, and they still count.</p>'}
  </div>`;
}

/** The month of this page as a grid of moods. */
function moodMonth(day, today) {
  const d = parseISO(day);
  const y = d.getFullYear();
  const m = d.getMonth();
  const cells = monthGrid(y, m).flat();
  const logged = cells.filter((c) => parseISO(c).getMonth() === m && store.diaryEntry(c)?.mood).length;
  return `<div class="paper dp-month">
    <h2 class="h-serif sm">${esc(MONTHS[m])}, <em>in moods</em></h2>
    <div class="dm-grid" role="list">
      ${DAYS_SHORT.map((w) => `<span class="dm-w" aria-hidden="true">${w[0]}</span>`).join('')}
      ${cells.map((c) => {
        const other = parseISO(c).getMonth() !== m;
        if (other) return '<span class="dm-cell other" aria-hidden="true"></span>';
        const e = store.diaryEntry(c);
        const mo = moodOf(e?.mood);
        const label = `${fmtShort(c)}${mo ? `, ${mo.label}` : e ? ', written' : ''}`;
        if (c > today) return `<span class="dm-cell future" aria-hidden="true">${parseISO(c).getDate()}</span>`;
        return `<a role="listitem" class="dm-cell ${c === day ? 'is-day' : ''} ${e?.text?.trim() ? 'has-text' : ''}" href="#/diary/${c}" aria-label="${attr(label)}" ${mo ? `style="--mood:${mo.color}"` : ''}>${mo ? '' : parseISO(c).getDate()}</a>`;
      }).join('')}
    </div>
    <p class="dm-legend">${MOODS.map((mo) => `<span><i style="background:${mo.color}"></i>${mo.label}</span>`).join('')}</p>
    <p class="hint">${logged ? `${logged} ${logged === 1 ? 'day' : 'days'} logged this month.` : 'Pick a face each night and this fills in.'}</p>
  </div>`;
}

function pastPages(s, day) {
  const all = Object.entries(s.diary).filter(([, e]) => String(e.text || '').trim()).sort((a, b) => b[0].localeCompare(a[0]));
  if (!all.length) return '';
  return `<div class="paper dp-past">
    <h2 class="h-serif sm">Past <em>pages</em> <small>${all.length}</small></h2>
    <ol class="dp-past-list">
      ${all.slice(0, 12).map(([d, e]) => {
        const mo = moodOf(e.mood);
        return `<li><a href="#/diary/${d}" class="${d === day ? 'is-day' : ''}">
          <span class="dpp-face">${mo ? face(mo, 22) : '<i class="dpp-dot"></i>'}</span>
          <span class="dpp-when">${esc(DAYS_SHORT[weekdayIndex(d)])} ${esc(fmtShort(d))}</span>
          <span class="dpp-text">${esc(e.text.trim().slice(0, 110))}${e.text.trim().length > 110 ? '…' : ''}</span>
        </a></li>`;
      }).join('')}
    </ol>
  </div>`;
}

/* ------------------------------------------------------------- actions */

function grow(el) {
  el.style.height = 'auto';
  el.style.height = `${Math.max(el.scrollHeight + 2, 300)}px`;
}

let savedTimer = null;
function showSaving(root) {
  const lab = root.querySelector('.dp-saved');
  if (!lab) return;
  lab.textContent = 'Saving…';
  clearTimeout(savedTimer);
  savedTimer = setTimeout(() => { lab.textContent = 'Saved on this device'; }, 500);
}

export const input = {
  text(el, e, ctx) {
    const day = dayOf(ctx);
    store.setDiaryText(day, el.value);
    grow(el);
    const root = el.closest('.diary');
    const n = words(el.value);
    const w = root.querySelector('.dp-words');
    if (w) w.textContent = n ? `${n} ${n === 1 ? 'word' : 'words'}` : '';
    showSaving(root);
  },
};

export const act = {
  mood(el, e, ctx) {
    const day = dayOf(ctx);
    const v = Number(el.dataset.v);
    const cur = store.diaryEntry(day)?.mood;
    store.setDiary(day, { mood: cur === v ? null : v });
  },
  prompt(el, e, ctx) {
    const day = dayOf(ctx);
    shift.set(day, (shift.get(day) || 0) + 1);
    const p = el.closest('.dp-prompt')?.querySelector('.dp-prompt-text');
    if (p) p.textContent = promptFor(day);
  },
  'use-prompt'(el, e, ctx) {
    const day = dayOf(ctx);
    const ta = document.querySelector('.dp-text');
    if (!ta) return;
    const before = ta.value.replace(/\s+$/, '');
    ta.value = `${before ? `${before}\n\n` : ''}${promptFor(day)}\n`;
    input.text(ta, e, ctx);
    ta.focus();
    ta.setSelectionRange(ta.value.length, ta.value.length);
  },
  async photo(el, e, ctx) {
    const day = dayOf(ctx);
    const file = await pickFile('image/*');
    if (!file) return;
    try {
      const small = await resizeImage(await fileToDataURL(file), 1000);
      const key = `diary-${day}`;
      await putMedia(key, small);
      store.setDiary(day, { photo: key });
    } catch {
      toast('That photo could not be read. Try a JPG or PNG.');
    }
  },
  async unphoto(el, e, ctx) {
    const day = dayOf(ctx);
    if (!(await confirmBox('Take the photo off this page?', { yes: 'Remove it' }))) return;
    const key = store.diaryEntry(day)?.photo;
    store.setDiary(day, { photo: null });
    if (key) delMedia(key);
  },
};

export function mount(root) {
  const ta = root.querySelector('.dp-text');
  if (ta) grow(ta);
}

export function leave() {
  store.flushSave();
}

/** For Today and Future Me: a short line about this day's page. */
export function diarySummary(day) {
  const e = store.diaryEntry(day);
  return { entry: e, mood: moodOf(e?.mood), prompt: promptFor(day), words: words(e?.text) };
}

/** For Future Me: does a habit go with better days? Needs a few weeks of moods. */
export function moodInsight(s, today) {
  const days = Object.entries(s.diary).filter(([d, e]) => e.mood && diffDays(d, today) >= 0 && diffDays(d, today) < 60);
  if (days.length < 6) return null;
  const avg = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
  let best = null;
  for (const h of store.activeHabits()) {
    const on = days.filter(([d]) => h.log[d]).map(([, e]) => e.mood);
    const off = days.filter(([d]) => !h.log[d]).map(([, e]) => e.mood);
    if (on.length < 3 || off.length < 2) continue;
    const gap = avg(on) - avg(off);
    if (gap >= 0.5 && (!best || gap > best.gap)) best = { habit: h, on: avg(on), off: avg(off), gap };
  }
  const good = days.filter(([, e]) => e.mood >= 4).length;
  return { best, good, total: days.length };
}

