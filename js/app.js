import * as store from './store.js';
import { todayISO, parseISO, MONTHS_SHORT, numberWord } from './dates.js';
import { loadAllMedia, mediaCache, defaultArt } from './media.js';
import { initDrag, popover, closePopover, esc, toast } from './ui.js';
import { dockIcon, ICON } from './art.js';
import { openItemMenu, openHabitMenu, openMetric, stamp } from './components.js';
import * as lock from './lock.js';

import * as today from './views/today.js';
import * as diary from './views/diary.js';
import * as week from './views/week.js';
import * as month from './views/month.js';
import * as season from './views/season.js';
import * as recap from './views/recap.js';
import * as goal from './views/goal.js';
import * as dump from './views/dump.js';
import * as sort from './views/sort.js';
import * as inbox from './views/inbox.js';
import * as cases from './views/cases.js';
import * as future from './views/future.js';
import * as settings from './views/settings.js';
import * as find from './views/find.js';
import * as welcome from './views/welcome.js';

const VIEWS = { today, diary, week, month, season, recap, goal, dump, sort, inbox, cases, future, settings, find, welcome };
const DOCK = [
  ['find', 'Find'], ['today', 'Today'], ['diary', 'Diary'], ['week', 'Week'], ['month', 'Month'], ['season', 'Season'], ['recap', 'Recap'],
  ['dump', 'Brain Dump'], ['inbox', 'Inbox'], ['cases', 'Case Files'], ['future', 'Future Me'], ['settings', 'Settings'],
];
const DOCK_OWNER = { goal: 'season', sort: 'dump' };

const root = document.getElementById('view');
const topEl = document.getElementById('top');
const dockEl = document.getElementById('dock');

let route = parseRoute();
let current = null;
let currentName = '';

function parseRoute() {
  const h = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
  const [name, ...args] = h.split('/').filter(Boolean);
  return { name: VIEWS[name] ? name : 'today', args };
}

export function go(path) {
  const next = `#/${path}`;
  if (location.hash === next) { render(); window.scrollTo(0, 0); } else location.hash = next;
}

const ctx = () => ({ s: store.S(), args: route.args, today: todayISO(), go, rerender: render });

function applyTheme() {
  const th = store.themeById(store.S().settings.theme);
  const html = document.documentElement;
  html.dataset.theme = th.id;
  html.dataset.tone = th.dark ? 'dark' : 'light';
  // The phone's status bar and the installed app's title bar follow the page colour.
  const bg = getComputedStyle(html).getPropertyValue('--bg').trim();
  if (bg) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
}

const themeDots = (s, attr) => store.THEMES.map((th) => `<button type="button" class="dot ${s.settings.theme === th.id ? 'on' : ''}" style="--c:${th.swatch}" ${attr}="${th.id}" aria-label="${th.name} theme" aria-pressed="${s.settings.theme === th.id}"></button>`).join('');

function render() {
  const s = store.S();
  applyTheme();
  if (!s.onboarded && !['welcome', 'settings'].includes(route.name)) {
    route = { name: 'welcome', args: [] };
    history.replaceState(null, '', '#/welcome');
    window.scrollTo(0, 0);
  }
  if (s.onboarded && route.name === 'welcome') {
    route = { name: 'today', args: [] };
    history.replaceState(null, '', '#/today');
    window.scrollTo(0, 0);
  }
  const name = route.name;
  const view = VIEWS[name];
  if (current && currentName !== name) current.leave?.();
  current = view;
  currentName = name;

  // Keep focus, caret and scroll positions across re-renders.
  const a = document.activeElement;
  const fk = a && root.contains(a) ? a.dataset.key : null;
  let sel = null;
  try { sel = fk && typeof a.selectionStart === 'number' ? [a.selectionStart, a.selectionEnd] : null; } catch { sel = null; }
  const scrolls = [...root.querySelectorAll('[data-scroll]')].map((el) => [el.dataset.scroll, el.scrollTop, el.scrollLeft]);

  const c = ctx();
  root.innerHTML = view.render(c);
  root.dataset.view = name;
  document.body.dataset.view = name;
  document.title = name === 'today' || name === 'welcome' ? 'Untangle' : `${view.title} · Untangle`;

  for (const [k, t, l] of scrolls) {
    const el = root.querySelector(`[data-scroll="${k}"]`);
    if (el) { el.scrollTop = t; el.scrollLeft = l; if (t) el.dataset.scrolled = '1'; }
  }
  if (fk) {
    const el = root.querySelector(`[data-key="${CSS.escape(fk)}"]`);
    if (el) {
      el.focus({ preventScroll: true });
      if (sel && el.setSelectionRange) { try { el.setSelectionRange(sel[0], sel[1]); } catch { /* some inputs */ } }
    }
  }
  view.mount?.(root, c);
  chrome(name);
}

function chrome(name) {
  const s = store.S();
  const t = todayISO();
  const wk = store.seasonWeek(t);
  const weeks = s.season.weeks;
  const where = !s.onboarded ? '' : wk < 1 ? 'Season starts soon' : wk > weeks ? 'Season finished' : `Week ${numberWord(wk)} of ${numberWord(weeks)}`;
  topEl.innerHTML = `
    <a class="brand" href="#/today" aria-label="Untangle, go to today">
      <svg class="brand-mark" viewBox="0 0 40 24" aria-hidden="true"><path d="M3 15 C 8 2, 15 22, 20 11 C 24 3, 28 20, 22 18 C 16 16, 26 4, 37 9" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>
      <span class="brand-word">untangle</span>
    </a>
    ${where ? `<a class="season-pill" href="#/season">${esc(where)} <span>· ${esc(s.season.title)}</span></a>` : ''}
    <div class="top-right">
      ${s.sample ? '<a class="sample-badge" href="#/welcome" data-act-global="own">Sample season · <b>start yours</b></a>' : ''}
      <button type="button" class="icon-btn" data-global="undo" ${store.canUndo() ? '' : 'disabled'} aria-label="Undo" title="Undo (⌘Z)">${ICON.undo}</button>
      <div class="theme-dots" role="group" aria-label="Theme">${themeDots(s, 'data-global="theme" data-v')}</div>
      <button type="button" class="dot theme-pick" style="--c:${store.themeById(s.settings.theme).swatch}" data-global="palette" aria-label="Colours" aria-haspopup="true"></button>
    </div>`;

  if (!s.onboarded) { dockEl.innerHTML = ''; dockEl.hidden = true; return; }
  dockEl.hidden = false;
  const owner = DOCK_OWNER[name] || name;
  const unsorted = store.unsorted().length;
  const d = parseISO(t);
  const keepScroll = dockEl.firstElementChild?.scrollLeft || 0;
  dockEl.innerHTML = `<nav class="dock-inner" aria-label="Main">${DOCK.map(([id, label]) => `
    <a href="#/${id}" class="dock-item ${owner === id ? 'on' : ''}" ${owner === id ? 'aria-current="page"' : ''}>
      <span class="dock-ico">${dockIcon(id, { day: d.getDate(), mon: MONTHS_SHORT[d.getMonth()].toUpperCase() })}</span>
      <span class="dock-label">${label}</span>
      ${id === 'inbox' && unsorted ? `<span class="badge" aria-label="${unsorted} to sort">${unsorted}</span>` : ''}
    </a>`).join('')}</nav>`;
  // On phones the dock scrolls sideways: keep its place and keep the current page in view.
  const nav = dockEl.firstElementChild;
  nav.scrollLeft = keepScroll;
  const on = nav.querySelector('.dock-item.on');
  if (on && (on.offsetLeft < nav.scrollLeft || on.offsetLeft + on.offsetWidth > nav.scrollLeft + nav.clientWidth - 30)) {
    nav.scrollLeft = on.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2;
  }
  const edge = () => dockEl.classList.toggle('at-end', nav.scrollLeft + nav.clientWidth >= nav.scrollWidth - 4);
  nav.addEventListener('scroll', edge, { passive: true });
  edge();
}

/* ------------------------------------------------------------ events */

const GLOBAL_ACTS = {
  help(el) { popover(el, `<p class="help-pop">${esc(el.dataset.help)}</p>`); },
  toggle(el) {
    const it = store.itemById(el.dataset.id);
    if (!it) return;
    if (!it.done) stamp(it.id);
    store.toggleDone(it.id);
  },
  'item-menu'(el) { openItemMenu(el.dataset.id, el); },
  habit(el) { store.toggleHabit(el.dataset.id, el.dataset.day); },
  'habit-menu'(el) { openHabitMenu(el.dataset.id, el); },
  metric(el) { openMetric(el.dataset.id); },
};

root.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || !root.contains(el)) return;
  if (el.tagName === 'A' && !el.getAttribute('href')?.startsWith('#')) return;
  const name = el.dataset.act;
  const fn = current?.act?.[name] || GLOBAL_ACTS[name];
  if (!fn) return;
  e.preventDefault();
  fn(el, e, ctx());
});

root.addEventListener('submit', (e) => {
  const f = e.target.closest('form[data-form]');
  if (!f) return;
  e.preventDefault();
  const fn = current?.forms?.[f.dataset.form];
  if (fn) fn(f, Object.fromEntries(new FormData(f)), ctx());
});

root.addEventListener('change', (e) => {
  const el = e.target.closest('[data-change]');
  if (el) current?.change?.[el.dataset.change]?.(el, e, ctx());
});

root.addEventListener('input', (e) => {
  const el = e.target.closest('[data-input]');
  if (el) current?.input?.[el.dataset.input]?.(el, e, ctx());
});

topEl.addEventListener('click', (e) => {
  const el = e.target.closest('[data-global]');
  if (!el) return;
  if (el.dataset.global === 'undo') { if (store.undo()) toast('Undone'); }
  if (el.dataset.global === 'theme') store.setSetting((st) => { st.theme = el.dataset.v; });
  if (el.dataset.global === 'palette') {
    popover(el, `<div class="theme-pop" role="group" aria-label="Theme">${themeDots(store.S(), 'data-pop-theme')}</div>`, { className: 'pop-themes' });
  }
});

document.addEventListener('click', (e) => {
  const el = e.target.closest('.popover [data-pop-theme]');
  if (!el) return;
  const id = el.dataset.popTheme;
  store.setSetting((st) => { st.theme = id; });
  closePopover();
});

topEl.addEventListener('click', (e) => {
  if (!e.target.closest('[data-act-global="own"]')) return;
  e.preventDefault();
  store.commit((s) => { s.onboarded = false; }, { undo: false });
  go('welcome');
});

document.addEventListener('keydown', (e) => {
  const mod = e.metaKey || e.ctrlKey;
  const typing = e.target.closest?.('input, textarea, select, [contenteditable="true"]');
  if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); closePopover(); go('find'); return; }
  if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey && !typing) {
    e.preventDefault();
    if (store.undo()) toast('Undone');
    return;
  }
  if (document.querySelector('.modal-wrap')) return;
  current?.key?.(e, ctx());
});

initDrag(document.body, {
  onDrop(d, z, info) {
    const handled = current?.drop?.(d, z, info, ctx());
    if (handled || d.kind !== 'item') return;
    if (z.kind === 'lane') {
      if (z.value === 'done') { stamp(d.id); store.toggleDone(d.id, true); }
      else store.updateItem(d.id, { lane: z.value, done: false, doneAt: null });
    } else if (z.kind === 'day') {
      store.updateItem(d.id, { day: z.value, lane: 'week' });
    }
  },
});

/* -------------------------------------------------------------- boot */

window.addEventListener('diarylock', () => { closePopover(); render(); });
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && currentName === 'diary' && !lock.isLocked()) lock.stillHere();
});

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  window.__installPrompt = e;
  if (currentName === 'settings') render();
});

async function boot() {
  store.load();
  applyTheme();
  await loadAllMedia();
  try { mediaCache.set('_default', await defaultArt()); } catch { /* canvas blocked */ }
  store.subscribe(render);
  window.addEventListener('hashchange', () => {
    route = parseRoute();
    closePopover();
    window.scrollTo(0, 0);
    render(); // after the scroll, so a view can scroll to a section in mount()
  });
  render();
  document.body.classList.add('ready');
  navigator.storage?.persist?.().catch(() => {});
  if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !['localhost', '127.0.0.1'].includes(location.hostname)) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  let day = todayISO();
  setInterval(() => { if (todayISO() !== day) { day = todayISO(); render(); } }, 60000);
}

boot();
