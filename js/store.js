// All state lives here, in this browser's localStorage. Photos live in IndexedDB (media.js).

import { todayISO, addDays, diffDays, parseISO, setWeekStart } from './dates.js';
import { classify, parseGoal, parseWhen } from './brain.js';

const KEY = 'untangle:v1';
export const VERSION = 1;
/** The app's version. Keep in step with VERSION in sw.js. */
export const APP_VERSION = '1.3.0';

export const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
const nowISO = () => new Date().toISOString();

export const THEMES = [
  { id: 'rose', name: 'Rose', swatch: '#f2b9c7' },
  { id: 'cherry', name: 'Cherry', swatch: '#d4142d' },
  { id: 'butter', name: 'Butter', swatch: '#f3e08a' },
  { id: 'lilac', name: 'Lilac', swatch: '#cdbdf0' },
  { id: 'mint', name: 'Mint', swatch: '#bfe3d0' },
  { id: 'beige', name: 'Beige', swatch: '#e6d8c1' },
  { id: 'peach', name: 'Peach', swatch: '#f6c4a6' },
  { id: 'sage', name: 'Sage', swatch: '#c5cfb5' },
  { id: 'sky', name: 'Sky', swatch: '#bcd4ec' },
  { id: 'night', name: 'Night', swatch: '#24161c', dark: true },
  { id: 'cocoa', name: 'Cocoa', swatch: '#3a2b22', dark: true },
];
export const themeById = (id) => THEMES.find((t) => t.id === id) || THEMES[0];

export function blank(today = todayISO()) {
  return {
    v: VERSION,
    createdAt: nowISO(),
    onboarded: false,
    sample: false,
    profile: { name: '', photo: null },
    season: { title: 'My twelve weeks', start: today, weeks: 12 },
    goals: [],
    items: [],
    habits: [],
    letters: [],
    reviews: {},
    decor: {},
    diary: {},
    settings: {
      theme: 'rose',
      dayStart: 8,
      dayEnd: 20,
      // 'season' = weeks start on the season's first day; or 0 (Sunday) … 6 (Saturday).
      weekStart: 'season',
      diaryLock: null,
      ollama: { on: false, url: 'http://localhost:11434', model: 'llama3.2' },
    },
  };
}

function withDefaults(obj, def) {
  if (Array.isArray(def)) return Array.isArray(obj) ? obj : def;
  if (def && typeof def === 'object') {
    const out = { ...def };
    if (obj && typeof obj === 'object') for (const k of Object.keys(obj)) out[k] = k in def ? withDefaults(obj[k], def[k]) : obj[k];
    return out;
  }
  return obj === undefined ? def : obj;
}

let state = null;
let undoStack = [];
const subs = new Set();

/** The day weeks start on (0 = Sunday … 6 = Saturday). */
export function weekStartOf(st = state) {
  const w = st?.settings?.weekStart;
  if (w === 'season' || w == null || w === '') return parseISO(st?.season?.start || todayISO()).getDay();
  return Number(w);
}
const syncWeek = () => setWeekStart(weekStartOf(state));

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    state = raw ? withDefaults(JSON.parse(raw), blank()) : blank();
  } catch {
    state = blank();
  }
  syncWeek();
  return state;
}

export const S = () => state;

let saveError = null;
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    saveError = null;
  } catch (e) {
    saveError = e;
  }
}
export const lastSaveError = () => saveError;

const emit = () => subs.forEach((f) => f());
export const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };

/** Change state. Every commit can be undone. */
export function commit(fn, { undo = true } = {}) {
  if (undo) {
    undoStack.push(JSON.stringify(state));
    if (undoStack.length > 60) undoStack.shift();
  }
  fn(state);
  syncWeek();
  save();
  emit();
}

export const canUndo = () => undoStack.length > 0;
export function undo() {
  const prev = undoStack.pop();
  if (!prev) return false;
  // The diary is never rolled back: undoing a task must not eat what you wrote tonight.
  // Nor is its lock: undo must not be a way around the PIN.
  const diary = state.diary;
  const diaryLock = state.settings.diaryLock;
  state = JSON.parse(prev);
  state.diary = diary;
  state.settings.diaryLock = diaryLock;
  syncWeek();
  save();
  emit();
  return true;
}

// Typing saves quietly: state changes at once, the disk write waits a moment.
let saveTimer = null;
function saveSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, 400);
}
export function flushSave() {
  if (!saveTimer) return;
  clearTimeout(saveTimer);
  saveTimer = null;
  save();
}
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushSave);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flushSave(); });
}

// Another tab changed the data: pick it up.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    load();
    undoStack = [];
    emit();
  });
}

/* ------------------------------------------------------------ selectors */

export const today = () => todayISO();
export const live = () => state.items.filter((i) => !i.trashed);
export const unsorted = () => live().filter((i) => !i.sorted).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
export const itemById = (id) => state.items.find((i) => i.id === id);
export const goalById = (id) => state.goals.find((g) => g.id === id);
export const habitById = (id) => state.habits.find((h) => h.id === id);
export const activeHabits = () => state.habits.filter((h) => !h.archived);
export const seasonEnd = () => addDays(state.season.start, state.season.weeks * 7 - 1);

export function seasonWeek(day = todayISO()) {
  const n = Math.floor(diffDays(state.season.start, day) / 7) + 1;
  return n;
}

export const isDoable = (i) => i.type === 'task' || i.type === 'event';

/* -------------------------------------------------------------- items */

export function newItem(partial) {
  return {
    id: uid(),
    text: '',
    type: 'task',
    sorted: true,
    goalId: null,
    lane: 'next',
    day: null,
    time: null,
    dur: 60,
    flag: null,
    done: false,
    doneAt: null,
    proof: null,
    trashed: false,
    createdAt: nowISO(),
    ...partial,
  };
}

/** Add a raw thought to the inbox. */
export function addThoughts(texts) {
  const list = texts.map((t) => String(t).trim()).filter(Boolean);
  if (!list.length) return [];
  const made = list.map((text) => newItem({ text, type: classify(text).type, sorted: false, lane: 'next' }));
  commit((s) => { s.items.push(...made); });
  return made;
}

/** Add something already sorted (from a board, Today, a column…). Dates and times in the text are understood. */
export function addItem(text, extra = {}) {
  const t = String(text || '').trim();
  if (!t) return null;
  const when = parseWhen(t, todayISO());
  const kind = extra.type || classify(t).type;
  const type = ['letgo', 'habit'].includes(kind) ? 'task' : kind;
  // `extra` holds the screen's defaults; a day or time typed into the text wins over them.
  const it = newItem({
    lane: type === 'idea' || type === 'note' || type === 'someday' ? 'later' : 'next',
    ...extra,
    text: when.text,
    type,
    day: when.day ?? extra.day ?? null,
    time: when.time ?? extra.time ?? null,
  });
  if (it.day && it.type !== 'idea' && diffDays(todayISO(), it.day) < 7 && !extra.lane) it.lane = 'week';
  commit((s) => { s.items.push(it); });
  return it;
}

export function updateItem(id, patch) {
  commit(() => {
    const it = itemById(id);
    if (it) Object.assign(it, patch);
  });
}

export function toggleDone(id, force) {
  let nowDone = false;
  commit(() => {
    const it = itemById(id);
    if (!it) return;
    it.done = force ?? !it.done;
    it.doneAt = it.done ? nowISO() : null;
    nowDone = it.done;
  });
  return nowDone;
}

export function trashItem(id) {
  commit(() => {
    const it = itemById(id);
    if (it) { it.trashed = true; it.trashedAt = nowISO(); it.sorted = true; }
  });
}

export function restoreItem(id) {
  commit(() => {
    const it = itemById(id);
    if (it) { it.trashed = false; it.trashedAt = null; }
  });
}

export function emptyTrash() {
  commit((s) => { s.items = s.items.filter((i) => !i.trashed); });
}

/**
 * File one thought into a column from the sorter or the inbox.
 * column: goal id | 'other' | 'habits' | 'notes' | 'someday' | 'delete' | 'dupe'
 */
function fileInto(s, it, column, row = {}) {
  const t = todayISO();
  const when = parseWhen(it.text, t);
  if (column === 'delete' || column === 'dupe') {
    it.trashed = true;
    it.trashedAt = nowISO();
    it.sorted = true;
    return;
  }
  if (column === 'habits') {
    s.habits.push({ id: uid(), text: it.text, goalId: null, log: {}, createdAt: nowISO(), archived: false });
    s.items = s.items.filter((x) => x.id !== it.id);
    return;
  }
  it.sorted = true;
  if (column === 'notes' || column === 'someday') {
    it.type = column === 'notes' ? 'note' : 'someday';
    it.goalId = null;
    it.lane = 'later';
    return;
  }
  const baseType = row.type || it.type;
  it.type = baseType === 'idea' ? 'idea' : baseType === 'event' ? 'event' : 'task';
  it.goalId = column === 'other' ? null : column;
  it.lane = it.type === 'idea' ? 'later' : 'next';
  if (when.day || when.time) {
    it.text = when.text;
    it.day = it.day || when.day;
    it.time = it.time || when.time;
    if (it.type !== 'idea' && when.day && diffDays(t, when.day) <= 7) it.lane = 'week';
  }
}

export function fileThought(id, column, row) {
  commit((s) => {
    const it = itemById(id);
    if (it) fileInto(s, it, column, row);
  });
}

export function commitSort(rows) {
  commit((s) => {
    for (const r of rows) {
      const it = itemById(r.id);
      if (it && !it.sorted) fileInto(s, it, r.column, r);
    }
  });
}

/** Put each item in its lane; `order` (ids, first to last) numbers the steps. */
export function applyLanes(lanes, order = []) {
  commit(() => {
    for (const [id, lane] of lanes) {
      const it = itemById(id);
      if (it) it.lane = lane;
    }
    order.forEach((id, n) => {
      const it = itemById(id);
      if (it) it.step = n + 1;
    });
  });
}

/* ------------------------------------------------------------- habits */

export function addHabit(text, goalId = null) {
  const t = String(text || '').trim();
  if (!t) return;
  commit((s) => { s.habits.push({ id: uid(), text: t, goalId, log: {}, createdAt: nowISO(), archived: false }); });
}

export function toggleHabit(id, day) {
  commit(() => {
    const h = habitById(id);
    if (!h) return;
    if (h.log[day]) delete h.log[day];
    else h.log[day] = 1;
  });
}

export function streak(h, day = todayISO()) {
  let n = 0;
  let d = h.log[day] ? day : addDays(day, -1);
  while (h.log[d]) { n++; d = addDays(d, -1); }
  return n;
}

/* -------------------------------------------------------------- goals */

export function addGoal(text, extra = {}) {
  const parsed = parseGoal(text, todayISO(), seasonEnd());
  const g = {
    id: uid(),
    title: parsed.title,
    short: parsed.short,
    target: parsed.target,
    unit: parsed.unit,
    current: 0,
    deadline: parsed.deadline,
    keywords: parsed.keywords,
    createdAt: nowISO(),
    ...extra,
  };
  commit((s) => { s.goals.push(g); });
  return g;
}

export function updateGoal(id, patch) {
  commit(() => {
    const g = goalById(id);
    if (g) Object.assign(g, patch);
  });
}

export function removeGoal(id) {
  commit((s) => {
    s.goals = s.goals.filter((g) => g.id !== id);
    for (const i of s.items) if (i.goalId === id) i.goalId = null;
    for (const h of s.habits) if (h.goalId === id) h.goalId = null;
  });
}

/* ------------------------------------------------------- letters etc. */

export function addLetter(body, opensOn) {
  const b = String(body || '').trim();
  if (!b) return;
  commit((s) => { s.letters.push({ id: uid(), body: b, writtenAt: nowISO(), opensOn, openedAt: null }); });
}

export function saveReview(weekStart, fields) {
  commit((s) => { s.reviews[weekStart] = { ...(s.reviews[weekStart] || {}), ...fields, savedAt: nowISO() }; });
}

/* --------------------------------------------------------------- diary */

export const diaryEntry = (day) => state.diary[day] || null;
const blankPage = () => ({ text: '', mood: null, photo: null, createdAt: nowISO(), updatedAt: nowISO() });
function tidyPage(s, day) {
  const e = s.diary[day];
  if (e && !String(e.text || '').trim() && !e.mood && !e.photo) delete s.diary[day];
}

/** While typing: no re-render, no undo step. */
export function setDiaryText(day, text) {
  const e = state.diary[day] || blankPage();
  e.text = String(text || '');
  e.updatedAt = nowISO();
  state.diary[day] = e;
  tidyPage(state, day);
  saveSoon();
}

/** Mood, photo: a normal change that re-renders, but stays out of undo (see undo()). */
export function setDiary(day, patch) {
  flushSave();
  commit((s) => {
    const e = s.diary[day] || blankPage();
    Object.assign(e, patch, { updatedAt: nowISO() });
    s.diary[day] = e;
    tidyPage(s, day);
  }, { undo: false });
}

export function decorFor(month) {
  return state.decor[month] || { cover: 'ooo', paper: 'plain', stickers: [] };
}

export function setDecor(month, fn) {
  commit((s) => {
    const d = s.decor[month] || { cover: 'ooo', paper: 'plain', stickers: [] };
    fn(d);
    s.decor[month] = d;
  });
}

export function setSetting(fn) {
  commit((s) => fn(s.settings, s));
}

/* ----------------------------------------------------- whole-state ops */

export function replaceAll(next) {
  commit((s) => {
    const fresh = withDefaults(next, blank());
    for (const k of Object.keys(s)) delete s[k];
    Object.assign(s, fresh);
  });
}

export function eraseAll() {
  const theme = state.settings.theme;
  replaceAll({ ...blank(), settings: { ...blank().settings, theme } });
}

export function startFresh({ name = '', goals = [] }) {
  const t = todayISO();
  const s = blank(t);
  s.settings = withDefaults(JSON.parse(JSON.stringify(state.settings)), s.settings);
  s.onboarded = true;
  s.profile.name = name;
  s.profile.photo = state.profile.photo;
  if (!state.sample) s.diary = state.diary;
  const end = addDays(s.season.start, s.season.weeks * 7 - 1);
  for (const g of goals) {
    if (!g.text.trim()) continue;
    const p = parseGoal(g.text, t, end);
    const extraWords = String(g.words || '').split(/[,;]/).map((w) => w.trim().toLowerCase()).filter(Boolean);
    s.goals.push({
      id: uid(), title: p.title, short: p.short, target: p.target, unit: p.unit, current: 0, deadline: p.deadline,
      keywords: [...new Set([...p.keywords, ...extraWords])], createdAt: nowISO(),
    });
  }
  replaceAll(s);
}

/* ------------------------------------------------------- sample season */

function seeded(seed) {
  let x = seed >>> 0 || 1;
  return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 10000) / 10000; };
}

export function loadSample() {
  const t = todayISO();
  const s = blank(t);
  const theme = state.settings.theme;
  s.settings.theme = theme;
  s.onboarded = true;
  s.sample = true;
  s.profile.name = '';
  s.profile.photo = state.profile.photo;
  s.season = { title: 'Spring season', start: addDays(t, -30), weeks: 12 };
  const end = addDays(s.season.start, 83);
  const rnd = seeded(20270203);
  const at = (daysAgo, h = 10) => `${addDays(t, -daysAgo)}T${String(h).padStart(2, '0')}:15:00.000Z`;

  const g1 = { id: 'shop', title: 'Make my first $1,000 from the box shop', short: '1,000 dollars', target: 1000, unit: 'dollars', current: 560, deadline: addDays(t, 24), keywords: ['shop', 'box', 'gift', 'market', 'order', 'label', 'launch', 'price', 'stall', 'ribbon', 'buyer', 'packing', 'reel'], createdAt: at(28) };
  const g2 = { id: 'spanish', title: 'Take 24 Spanish lessons', short: '24 lessons', target: 24, unit: 'lessons', current: 7, deadline: end, keywords: ['spanish', 'lesson', 'tutor', 'vocab', 'grammar', 'podcast', 'language'], createdAt: at(28) };
  const g3 = { id: 'run', title: 'Run 10 km without stopping', short: '10 km', target: 10, unit: 'km', current: 5, deadline: end, keywords: ['run', 'running', 'race', 'shoes', 'km', 'stretch', 'socks', 'park'], createdAt: at(28) };
  s.goals = [g1, g2, g3];

  const I = (text, extra) => s.items.push(newItem({ text, createdAt: at(20 + Math.floor(rnd() * 8)), ...extra }));
  const D = (text, goalId, daysAgo) => I(text, { goalId, done: true, doneAt: at(daysAgo, 9 + Math.floor(rnd() * 9)), lane: 'week', day: addDays(t, -daysAgo) });

  // Shop
  D('Design the box sticker', 'shop', 19); D('Order 50 kraft boxes', 'shop', 16); D('Set up the shop page', 'shop', 13);
  D('Price the gift sets', 'shop', 11); D('Ask Ines about the market stall', 'shop', 9); D('Photograph the first batch', 'shop', 6);
  D('Open a business account', 'shop', 4); D('Send the first invoice', 'shop', 2);
  I('Post on TikTok', { goalId: 'shop', lane: 'week', day: t, done: true, doneAt: at(0, 9) });
  I('Film a reel', { goalId: 'shop', lane: 'week', day: t, flag: 'red' });
  I('Print the shipping labels', { goalId: 'shop', lane: 'week', day: t, flag: 'red' });
  I('Write the welcome email', { goalId: 'shop', lane: 'week', day: t, time: '10:00', flag: 'red' });
  I('Send five samples', { goalId: 'shop', lane: 'next' });
  I('Ask Ines about the shop window', { goalId: 'shop', lane: 'next' });
  I('Order more tissue paper', { goalId: 'shop', lane: 'next' });
  I('Film the packing table', { goalId: 'shop', lane: 'next' });
  I('Take new shop photos', { goalId: 'shop', lane: 'later' });
  I('Price the market stand', { goalId: 'shop', lane: 'later' });
  I('Book a table at the spring market', { goalId: 'shop', lane: 'later' });
  I('Write to two magazines', { goalId: 'shop', lane: 'later' });
  I('Make a sign for the stall', { goalId: 'shop', lane: 'later' });
  I('Reply to shop messages', { goalId: 'shop', lane: 'later' });
  I('Book a photographer for the launch', { goalId: 'shop', lane: 'later' });
  I('Find a ribbon supplier', { goalId: 'shop', lane: 'later' });
  I('Plan the launch giveaway', { goalId: 'shop', lane: 'later' });
  I('Thank the first ten buyers', { goalId: 'shop', lane: 'later' });
  I('A red ribbon on every box', { goalId: 'shop', type: 'idea', lane: 'later' });
  I('What if the box was velvet?', { goalId: 'shop', type: 'idea', lane: 'later' });
  I('Scarves for dogs', { goalId: 'shop', type: 'idea', lane: 'later' });
  I('Noor: raise the price after the first 20', { goalId: 'shop', type: 'note', lane: 'later' });

  // Spanish
  D('Book a tutor', 'spanish', 20); D('Do the lesson 5 homework', 'spanish', 12); D('Watch a film in Spanish', 'spanish', 8); D('Learn the past tense', 'spanish', 3);
  I('Book the next four lessons', { goalId: 'spanish', lane: 'week', day: addDays(t, 1) });
  I('Do the lesson 8 homework', { goalId: 'spanish', lane: 'week' });
  I('Practise ordering food out loud', { goalId: 'spanish', lane: 'next' });
  I('Write ten sentences about my day', { goalId: 'spanish', lane: 'next' });
  I('Find a language exchange', { goalId: 'spanish', lane: 'later' });

  // Running
  D('Buy running shoes', 'run', 18); D('Run 3 km', 'run', 10); D('Run 5 km', 'run', 5);
  const sat = addDays(t, (6 - parseISO(t).getDay() + 7) % 7 || 7);
  I('Run 6 km', { goalId: 'run', lane: 'week', day: sat });
  I('Find a 10 km race', { goalId: 'run', lane: 'next' });
  I('Learn a stretching routine', { goalId: 'run', lane: 'next' });
  I('Run 7 km', { goalId: 'run', lane: 'later' });
  I('Run 8 km', { goalId: 'run', lane: 'later' });
  I('Sign up for the park run', { goalId: 'run', lane: 'later' });

  // Everything else
  I('Call the bank', { lane: 'week', day: addDays(t, -1) });
  I('Book the flights', { lane: 'week', day: t, flag: 'yellow' });
  I('Renew the passport', { lane: 'next' });
  I('A shelf for the parcels', { lane: 'later', type: 'idea' });
  I('Lunch with Maya', { type: 'event', day: t, time: '12:30', lane: 'week' });
  I('Spanish lesson', { type: 'event', goalId: 'spanish', day: t, time: '18:00', lane: 'week' });
  I('That green door, for the board', { type: 'note', lane: 'later' });
  I('Maya: the market is busiest before noon', { type: 'note', lane: 'later' });
  I('Learn to surf one day', { type: 'someday', lane: 'later' });
  I('A shop with a real door, someday', { type: 'someday', lane: 'later' });

  // Unsorted brain dump
  [
    'Buy tissue paper for the boxes', 'Did I sound rude to Maya', 'Find a Spanish podcast', 'Price the ribbon per metre',
    'New running socks', 'Renew the gym card', 'Learn to make sourdough one day', 'Drink water before coffee',
    'Write a thank-you card for every order', 'Ines: the stall costs 40 for the day', 'Return the library books',
    'What if the box was velvet?', 'Call mum on Sunday',
  ].forEach((text, i) => s.items.push(newItem({ text, type: classify(text).type, sorted: false, createdAt: at(0, 7 + (i % 3)) })));

  // Habits with a believable history
  const habit = (text, goalId, rate) => {
    const log = {};
    for (let d = 1; d <= 30; d++) if (rnd() < rate) log[addDays(t, -d)] = 1;
    s.habits.push({ id: uid(), text, goalId, log, createdAt: at(30), archived: false });
  };
  habit('Walk before work', 'run', 0.75);
  habit('Read ten pages', null, 0.6);
  habit('Phone away at ten', null, 0.45);
  habit('Stretch before coffee', 'run', 0.55);

  s.letters.push({
    id: uid(),
    body: 'Hi you. If the shop made its first thousand: I knew it. If it did not: you still built a shop from a spare room in twelve weeks, and that was the delusional part. Buy yourself the good coffee either way.',
    writtenAt: at(28),
    opensOn: end,
    openedAt: null,
  });

  // A diary with a few real pages; on days with a walk the mood tends to be better.
  const walk = s.habits[0].log;
  for (const d of [1, 4, 9]) walk[addDays(t, -d)] = 1;
  delete walk[addDays(t, -2)];
  const pages = {
    1: [4, 'Printed the first labels. The printer jammed twice and I talked to it like a horse. Maya said the boxes look "expensive", which I am choosing to take as a compliment.'],
    2: [2, 'Tired. Skipped the walk and felt it all day. Spent an hour on a font, again. Tomorrow: walk first, fonts never.'],
    4: [5, 'FIRST ORDER FROM A STRANGER. Not mum, not Ines. A stranger. Wrapped it like it was going to the queen.'],
    6: [3, 'Okay day. Spanish went fine: I can now order a coffee and apologise, which covers most of life.'],
    9: [4, 'Ran 5 km without stopping. Slow, but no walking. Ines put the stall price up; we will see.'],
  };
  for (let d = 1; d <= 16; d++) {
    const day = addDays(t, -d);
    const [mood, text] = pages[d] || [null, ''];
    if (!mood && rnd() < 0.3) continue;
    const m = mood || Math.max(1, Math.min(5, (walk[day] ? 4 : 3) + (rnd() < 0.3 ? -1 : 0) + (rnd() < 0.15 ? 1 : 0)));
    s.diary[day] = { text, mood: m, photo: null, createdAt: at(d, 21), updatedAt: at(d, 21) };
  }

  for (let w = 1; w <= 4; w++) {
    s.reviews[addDays(s.season.start, (w - 1) * 7)] = [
      { won: 'Set up the shop page. It looks like a real shop.', blocked: 'Spent two evenings choosing a font.', change: 'Decide in ten minutes or less.' },
      { won: 'First 50 boxes arrived. Booked the tutor.', blocked: 'Skipped two runs, rain.', change: 'Run at lunch when it rains in the morning.' },
      { won: 'Priced everything. Ran 3 km.', blocked: 'Did I sound rude to Ines? (I did not.)', change: 'Write worries down instead of replaying them.' },
      { won: 'First invoice sent. Past tense, finally.', blocked: 'Labels printer jammed.', change: 'Order labels pre-cut.' },
    ][w - 1];
  }

  const mk = t.slice(0, 7);
  s.decor[mk] = {
    cover: 'ooo',
    paper: 'gingham',
    stickers: [
      { id: uid(), kind: 'sticker', ref: 'star', x: 6, y: 52, r: -12, s: 1 },
      { id: uid(), kind: 'sticker', ref: 'heart', x: 88, y: 62, r: 10, s: 0.9 },
      { id: uid(), kind: 'word', ref: 'BIG DAY', x: 24, y: 70, r: -6, s: 1 },
      { id: uid(), kind: 'sticker', ref: 'cherry', x: 70, y: 86, r: 8, s: 0.8 },
    ],
  };

  replaceAll(s);
}
