// "Future Me": the built-in, offline sorting engine.
// No AI service, no network. Rules for what kind of thought something is,
// plus a tiny naive-Bayes model that learns which goal a thought belongs to
// from the way you have sorted things before.

import { addDays, diffDays, parseISO, iso, MONTHS, fmtShort, weekdayIndex, startOfWeek, DAYS } from './dates.js';

/* ------------------------------------------------------------------ text */

const STOP = new Set((
  'a an the and or but of to for in on at by with from my me i im it its is be was are this that these those ' +
  'our your their his her them they we you he she so as up out about into over just very really get got go ' +
  'some any all more most no not do does did done can could would should will shall may might must have has had ' +
  'need needs want wants make made new first one two three thing things stuff also again then than there here ' +
  'what when where which who why how if maybe today tomorrow week next later'
).split(' '));

export function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/(\d),(?=\d{3})/g, '$1')
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9$€£₹ ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function stem(w) {
  let s = w;
  if (s.length > 4 && s.endsWith('ies')) return s.slice(0, -3) + 'y';
  if (s.length > 5 && s.endsWith('ing')) s = s.slice(0, -3);
  else if (s.length > 4 && s.endsWith('ed')) s = s.slice(0, -2);
  else if (s.length > 4 && /(sh|ch|x|ss|z)es$/.test(s)) s = s.slice(0, -2);
  else if (s.length > 3 && s.endsWith('s') && !s.endsWith('ss')) s = s.slice(0, -1);
  if (s !== w && /([bdfglmnprt])\1$/.test(s)) s = s.slice(0, -1); // shipp -> ship, runn -> run
  return s;
}

export function tokenize(text) {
  return normalize(text)
    .split(' ')
    .filter((t) => t.length > 1 && !STOP.has(t) && !/[\d$€£₹]/.test(t))
    .map(stem);
}

/* --------------------------------------------------------- thought types */

const LETGO_START = /^(did i|was i|am i (too|so|being)|why did i|why am i|what if (they|she|he|people|everyone|nobody|no one)|i'?m (so |such |just )?(bad|behind|lazy|stupid|a failure|failing|useless|not good|a mess)|i am (so )?(bad|behind|lazy|stupid|a failure|useless)|i should(n'?t)? have|should i have|nobody|everyone (hates|thinks)|ugh\b)/i;
const LETGO_ANY = /\b(sound(ed)? rude|so embarrass|cringe|they hate me|i'?m a mess|i ruin|my fault)\b/i;
const SOMEDAY = /\b(some ?day|one day|eventually|bucket list|in the future|when i'?m (older|rich|retired)|dream (of|about|is)|would love to|in a few years|before i'?m \d+|one of these days)\b/i;
const HABIT = /\b(every ?(single )?(day|morning|night|evening|week|weekday|weekend|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|daily|nightly|each (day|morning|night|evening)|before (work|coffee|bed|breakfast|lunch|school|sleep)|after (work|lunch|dinner|waking|school|breakfast)|first thing|habit|streak|no phone|phone away|screen ?time|times a (day|week)|\d+ ?x ?(a|per) (day|week)|no sugar|no alcohol)\b/i;
const HABIT_QTY = /^(drink|walk|stretch|meditate|journal|read|run|jog|floss|sleep|wake|pray|practi[cs]e|write|study|lift|swim|cycle|do)\b.*\b(\d+|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty) ?(pages?|minutes?|mins?|glasses|litres?|liters?|steps|hours?|words|push-?ups|squats|reps)\b/i;
const NOTE_NAME = /^[A-Z][\w’'-]{1,20}( [A-Z][\w’'-]{1,20})?\s*[:–—]\s+\S/;
const NOTE_ANY = /\b(for the (board|mood ?board)|note to self|remember that|inspo|inspiration|quote|fun fact|tip:|lesson:|reminder that)\b/i;
const IDEA_START = /^(what if|maybe|idea\b|could (we|i)|how about|imagine|perhaps|wouldn'?t it be)/i;
const EVENT = /\b(lunch|dinner|breakfast|brunch|coffee|drinks|meeting|appointment|dentist|doctor|party|birthday|date night|wedding|interview|class|flight|train|concert|catch ?up|call with|session|lesson|haircut|recital|exam)\b/i;

const TASK_VERBS = new Set((
  'book call email e-mail write send buy order print film post ask take renew finish fix pay ship sell price plan ' +
  'research schedule text message reply return pick pack wrap design draft edit update clean organize organise sign ' +
  'submit apply register cancel prepare practice practise review find check set try start launch upload record shoot ' +
  'photograph list measure count sort move bring collect deliver drop get hire interview follow contact invite thank ' +
  'confirm choose decide test sketch restock visit meet finalize finalise publish share outline create build setup ' +
  'install back backup raise lower open close file refill mail frame rent make look learn tidy wash cook bake paint ' +
  'charge print print call ring dm pitch quote invoice label photograph film reach chase sew cut glue tape stock ' +
  'label donate unsubscribe empty replace repair water feed walk run'
).split(' '));

const ARTICLE_START = /^(a|an|the|some|more|another|new)\b/i;

/**
 * What kind of thought is this?
 * Returns one of: task, habit, idea, note, someday, event, letgo
 */
export function classify(raw) {
  const text = String(raw || '').trim();
  if (!text) return { type: 'note', why: 'empty' };
  if (LETGO_START.test(text) || LETGO_ANY.test(text)) return { type: 'letgo', why: 'sounds like worry, not a plan' };
  if (SOMEDAY.test(text)) return { type: 'someday', why: 'has a someday feel' };
  if (HABIT.test(text) || HABIT_QTY.test(text)) return { type: 'habit', why: 'sounds like something you repeat' };
  if (NOTE_NAME.test(text) || NOTE_ANY.test(text) || /^["“]/.test(text)) return { type: 'note', why: 'reads like a note to keep' };
  if (IDEA_START.test(text) || /\?\s*$/.test(text)) return { type: 'idea', why: 'a question or a what-if' };

  const first = normalize(text).split(' ')[0];
  const verb = TASK_VERBS.has(first) || /\b(need to|have to|must|remember to|don'?t forget to|todo|to do)\b/i.test(text);
  if (verb) return { type: 'task', why: 'starts with something to do' };

  const when = parseWhen(text, '2000-01-03');
  if (EVENT.test(text) && (/\bwith\b/i.test(text) || when.time || when.day)) return { type: 'event', why: 'sounds like a plan with a time or a person' };

  const words = normalize(text).split(' ').length;
  if (ARTICLE_START.test(text) || words <= 4) return { type: 'idea', why: 'a thing, not an action yet' };
  return { type: 'task', why: 'probably something to do' };
}

/* -------------------------------------------------------------- when */

const MONTH_RE = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const DAY_NAMES = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

function monthIndex(m) {
  const k = m.toLowerCase().slice(0, 3);
  return MONTHS.findIndex((x) => x.toLowerCase().startsWith(k));
}

function nextDate(month, day, today) {
  const t = parseISO(today);
  let d = new Date(t.getFullYear(), month, day);
  if (iso(d) < today) d = new Date(t.getFullYear() + 1, month, day);
  return iso(d);
}

/**
 * Pull a day and/or time out of a thought.
 * Returns { day, time, text } where text has the date words removed.
 */
export function parseWhen(raw, today) {
  let text = ` ${String(raw || '')} `;
  let day = null;
  let time = null;
  const cut = (re) => { text = text.replace(re, ' '); };

  let m;
  if ((m = text.match(/\b(?:by |on |before )?(today|tonight)\b/i))) { day = today; cut(m[0]); }
  else if ((m = text.match(/\b(?:by |on )?(tomorrow|tmrw|tmr)\b/i))) { day = addDays(today, 1); cut(m[0]); }
  else if ((m = text.match(new RegExp(`\\b(?:by |on |before )?(\\d{1,2})(?:st|nd|rd|th)?(?: of)? ${MONTH_RE}\\b\\.?`, 'i')))) {
    day = nextDate(monthIndex(m[2]), Number(m[1]), today); cut(m[0]);
  } else if ((m = text.match(new RegExp(`\\b(?:by |on |before )?${MONTH_RE} (\\d{1,2})(?:st|nd|rd|th)?\\b`, 'i')))) {
    day = nextDate(monthIndex(m[1]), Number(m[2]), today); cut(m[0]);
  } else if ((m = text.match(/\b(?:by|on|before|until) the (\d{1,2})(?:st|nd|rd|th)\b/i))) {
    // "on the 14th": the next 14th, this month or a later one.
    const n = Number(m[1]);
    const [y, mo, d] = today.split('-').map(Number);
    for (let k = d <= n ? 0 : 1; k < 13 && n >= 1 && n <= 31; k++) {
      const c = new Date(y, mo - 1 + k, n);
      if (c.getDate() === n) { day = iso(c); break; }
    }
    if (day) cut(m[0]);
  } else if ((m = text.match(/(?<!\b(?:about|for|re|regarding|since|last) )\b(?:by |on |this |before )?(next )?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i))) {
    const target = DAY_NAMES.indexOf(m[2].toLowerCase());
    const wd = weekdayIndex(today);
    // "Friday" = the coming Friday (today if it is Friday); "next Friday" = the Friday of next week,
    // where the week starts on the user's day (Monday unless they chose otherwise).
    if (m[1]) {
      const nextWeek = addDays(startOfWeek(today), 7);
      day = addDays(nextWeek, (target - weekdayIndex(nextWeek) + 7) % 7);
    } else day = addDays(today, (target - wd + 7) % 7);
    cut(m[0]);
  } else if ((m = text.match(/\b(?:by |on )?(?:this )?weekend\b/i))) {
    day = addDays(today, (5 - weekdayIndex(today) + 7) % 7); cut(m[0]);
  } else if ((m = text.match(/\bnext week\b/i))) {
    day = addDays(startOfWeek(today), 7); cut(m[0]);
  } else if ((m = text.match(/\bin (\d{1,2}|a|one|two|three) (day|days|week|weeks)\b/i))) {
    const n = { a: 1, one: 1, two: 2, three: 3 }[m[1].toLowerCase()] ?? Number(m[1]);
    day = addDays(today, /week/i.test(m[2]) ? n * 7 : n); cut(m[0]);
  }

  if ((m = text.match(/\b(?:at |@ ?)?(\d{1,2}):(\d{2}) ?(am|pm)?\b/i))) {
    time = toTime(Number(m[1]), Number(m[2]), m[3]); cut(m[0]);
  } else if ((m = text.match(/\b(?:at |@ ?)?(\d{1,2}) ?(am|pm)\b/i))) {
    time = toTime(Number(m[1]), 0, m[2]); cut(m[0]);
  } else if ((m = text.match(/\b(?:at|@) ?(\d{1,2})\b(?![%.,]?\d| ?(km|k|kg|pages|minutes|mins|people|dollars|euros|lessons|x))/i))) {
    const h = Number(m[1]);
    if (h >= 0 && h <= 23) { time = toTime(h, 0, h >= 1 && h <= 6 ? 'pm' : null); cut(m[0]); }
  } else if ((m = text.match(/\b(?:at )?(noon|midday)\b/i))) {
    time = '12:00'; cut(m[0]);
  }

  return { day, time, text: tidy(text) || String(raw || '').trim() };
}

function toTime(h, min, ampm) {
  let hh = h;
  if (ampm) {
    const pm = /pm/i.test(ampm);
    if (pm && hh < 12) hh += 12;
    if (!pm && hh === 12) hh = 0;
  }
  if (hh > 23 || min > 59) return null;
  return `${String(hh).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

function tidy(t) {
  return t.replace(/\s+([,.!?])/g, '$1').replace(/\s{2,}/g, ' ').replace(/^[\s,.\-–]+|[\s,\-–]+$/g, '').trim();
}

/* -------------------------------------------------------------- goals */

const CURRENCY = { $: 'dollars', '€': 'euros', '£': 'pounds', '₹': 'rupees' };
const UNITS = 'km|kilometres|kilometers|miles|mi|kg|kilos|lbs|books|lessons|classes|pages|posts|videos|reels|clients|customers|followers|subscribers|orders|sales|steps|hours|words|chapters|songs|paintings|workouts|runs|applications|interviews|dollars|euros|pounds|rupees|boxes|products|episodes|sketches|photos|recipes|days|weeks|projects|articles|essays|courses|modules|problems|leetcode|commits|users|downloads|members|students|sessions|walks|swims';

function fmtNum(n) {
  return Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
}

/** "Make my first $1,000 by 28 Mar" -> { title, short, target, unit, deadline, keywords } */
export function parseGoal(raw, today, fallbackDeadline) {
  const src = String(raw || '').trim();
  const when = parseWhen(src, today);
  let title = when.text.replace(/\b(by|before|until)\s*$/i, '').trim();
  title = title.charAt(0).toUpperCase() + title.slice(1);

  let target = null;
  let unit = null;
  let m;
  const plain = src.replace(/(\d),(?=\d{3})/g, '$1');
  if ((m = plain.match(/([$€£₹])\s?(\d+(?:\.\d+)?)\s*(k)?\b/i))) {
    target = Number(m[2]) * (m[3] ? 1000 : 1);
    unit = CURRENCY[m[1]];
  } else if ((m = plain.match(/(\d+(?:\.\d+)?)\s*(k)?\s*(dollars|euros|pounds|rupees|usd|eur|gbp|inr|rs)\b/i))) {
    target = Number(m[1]) * (m[2] ? 1000 : 1);
    unit = { usd: 'dollars', eur: 'euros', gbp: 'pounds', inr: 'rupees', rs: 'rupees' }[m[3].toLowerCase()] || m[3].toLowerCase();
  } else if ((m = plain.match(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(k)?\\s*(?:[a-z]+ )?(${UNITS})\\b`, 'i')))) {
    target = Number(m[1]) * (m[2] && !/^k(m|g)/i.test(m[3]) ? 1000 : 1);
    unit = m[3].toLowerCase();
    if (unit === 'kilometres' || unit === 'kilometers') unit = 'km';
  } else if ((m = plain.match(/(\d+(?:\.\d+)?)\s+([a-z]{3,})/i))) {
    target = Number(m[1]);
    unit = m[2].toLowerCase();
  }

  const short = target != null
    ? `${fmtNum(target)} ${unit}`
    : title.split(/\s+/).filter((w) => !STOP.has(w.toLowerCase())).slice(0, 2).join(' ') || title.slice(0, 18);

  const keywords = [...new Set(tokenize(title))].filter((t) => !['dollar', 'euro', 'pound', 'rupee'].includes(t)).slice(0, 8);

  return {
    title: title || src,
    short,
    target,
    unit,
    deadline: when.day || fallbackDeadline || addDays(today, 84),
    keywords,
  };
}

/* ---------------------------------------------------- goal classifier */

/**
 * Multinomial naive Bayes over word stems.
 * Classes are goal ids plus '_other'. The goal's own title and keywords count
 * as a heavily weighted seed document, so it works from the first thought.
 */
export function trainGoalModel(goals, items) {
  const classes = new Map();
  const vocab = new Set();
  const cls = (id) => {
    if (!classes.has(id)) classes.set(id, { counts: new Map(), total: 0 });
    return classes.get(id);
  };
  const add = (id, toks, w = 1) => {
    const c = cls(id);
    for (const t of toks) {
      c.counts.set(t, (c.counts.get(t) || 0) + w);
      c.total += w;
      vocab.add(t);
    }
  };
  cls('_other');
  for (const g of goals) {
    add(g.id, tokenize(`${g.title} ${g.short || ''}`), 3);
    add(g.id, (g.keywords || []).flatMap((k) => tokenize(k)), 3);
  }
  for (const it of items) {
    if (!it.sorted || it.trashed) continue;
    if (!['task', 'idea', 'event'].includes(it.type)) continue;
    const id = it.goalId && classes.has(it.goalId) ? it.goalId : '_other';
    add(id, tokenize(it.text), 1);
  }
  // An empty "other" class would give every word a flat, fairly high likelihood and
  // swallow goals that only have a few examples. Pretend it has seen as many words as
  // an average goal, none of them these ones.
  const goalTotals = [...classes].filter(([id]) => id !== '_other').map(([, c]) => c.total);
  const avg = goalTotals.length ? goalTotals.reduce((a, b) => a + b, 0) / goalTotals.length : 0;
  const other = classes.get('_other');
  other.pseudo = Math.max(0, avg - other.total);
  return { classes, vocab };
}

export function suggestGoal(text, model) {
  const toks = tokenize(text).filter((t) => model.vocab.has(t));
  if (!toks.length || model.classes.size < 2) return { goalId: null, p: 0 };
  const V = Math.max(model.vocab.size, 1);
  const alpha = 0.5;
  const scores = [];
  for (const [id, c] of model.classes) {
    let s = 0;
    for (const t of toks) s += Math.log(((c.counts.get(t) || 0) + alpha) / (c.total + (c.pseudo || 0) + alpha * V));
    scores.push([id, s]);
  }
  const max = Math.max(...scores.map((x) => x[1]));
  const sum = scores.reduce((a, [, s]) => a + Math.exp(s - max), 0);
  const ranked = scores.map(([id, s]) => [id, Math.exp(s - max) / sum]).sort((a, b) => b[1] - a[1]);
  const [bestId, p] = ranked[0];
  if (bestId === '_other' || p < 0.5) return { goalId: null, p: bestId === '_other' ? p : 1 - p };
  return { goalId: bestId, p };
}

/* ------------------------------------------------------- duplicates */

export function similarity(a, b) {
  const A = new Set(tokenize(a));
  const B = new Set(tokenize(b));
  if (!A.size || !B.size) return normalize(a) === normalize(b) ? 1 : 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  return inter / (A.size + B.size - inter);
}

export function findDuplicate(text, pool) {
  const n = normalize(text);
  for (const p of pool) {
    if (!p || !p.text) continue;
    if (normalize(p.text) === n) return p;
    const sim = similarity(text, p.text);
    if (sim >= 0.85 && tokenize(text).length >= 2) return p;
  }
  return null;
}

/* ------------------------------------------------------ sorting a dump */

export const COLUMNS_FIXED = ['other', 'habits', 'notes', 'someday'];

/**
 * Sort raw thoughts into columns. Nothing is changed; the caller decides what to save.
 * Returns [{ id, text, type, column, day, time, why, dupOf }]
 * column is a goal id, 'other', 'habits', 'notes', 'someday', 'delete' or 'dupe'.
 */
export function sortThoughts(thoughts, { goals, items, habits = [], today }) {
  const model = trainGoalModel(goals, items);
  const pool = [
    ...items.filter((i) => i.sorted && !i.trashed),
    ...habits.filter((h) => !h.archived),
  ];
  const out = [];
  for (const th of thoughts) {
    const { type, why } = classify(th.text);
    const when = parseWhen(th.text, today);
    const dup = findDuplicate(th.text, pool);
    const row = { id: th.id, text: th.text, type, why, day: when.day, time: when.time, column: 'other', dupOf: null, p: 0 };
    if (dup) {
      row.column = 'dupe';
      row.dupOf = dup.text;
      row.why = 'you have this one already';
    } else if (type === 'letgo') row.column = 'delete';
    else if (type === 'habit') row.column = 'habits';
    else if (type === 'note') row.column = 'notes';
    else if (type === 'someday') row.column = 'someday';
    else {
      const g = suggestGoal(th.text, model);
      row.p = g.p;
      if (g.goalId) {
        row.column = g.goalId;
        row.why = `sounds like part of “${goals.find((x) => x.id === g.goalId)?.short || 'a goal'}”`;
      } else row.column = type === 'idea' ? 'notes' : 'other';
    }
    out.push(row);
    pool.push({ text: th.text });
  }
  return out;
}

/* ------------------------------------------------------------ untangle */

const QUICK = /^(send|call|email|e-mail|ask|book|order|post|print|text|pay|reply|buy|renew|confirm|dm|message|ring|book|cancel|sign|submit)\b/i;
const BLOCKED = /\b(after|once|when .* (is|are) (done|ready)|then)\b/i;

function urgency(i, today) {
  let s = 0;
  if (i.day) {
    const d = diffDays(today, i.day);
    if (d <= 0) s += 8;
    else if (d <= 7) s += 6;
    else if (d <= 14) s += 2;
    else s -= 1;
  }
  if (i.flag === 'red') s += 4;
  if (i.flag === 'yellow') s += 1.5;
  if (QUICK.test(i.text)) s += 2;
  if (BLOCKED.test(i.text)) s -= 2;
  if (i.createdAt) s += Math.min(Math.max(diffDays(i.createdAt.slice(0, 10), today), 0) / 7, 2);
  if (i.lane === 'week') s += 1;
  return s;
}

/** Why a step sits where it does, in a few words ("due Friday · quick win"). */
export function why(i, today) {
  if (i.type === 'idea') return 'an idea, not a step yet';
  if (i.type === 'note') return 'a note to keep';
  if (i.type === 'someday') return 'for someday';
  if (i.type === 'habit') return 'a habit, not a one-off';
  const out = [];
  if (i.day) {
    const d = diffDays(today, i.day);
    if (d < 0) out.push(`overdue by ${-d} ${d === -1 ? 'day' : 'days'}`);
    else if (d === 0) out.push('due today');
    else if (d === 1) out.push('due tomorrow');
    else if (d <= 6) out.push(`due ${DAYS[weekdayIndex(i.day)]}`);
    else if (d <= 14) out.push(`due ${fmtShort(i.day)}`);
    else out.push(`not until ${fmtShort(i.day)}`);
  }
  if (i.flag === 'red') out.push('you flagged it');
  if (QUICK.test(i.text)) out.push('quick win');
  if (BLOCKED.test(i.text)) out.push('waits for something else');
  // Age only explains the order when nothing else does.
  if (!out.length && i.createdAt) {
    const w = Math.floor(diffDays(i.createdAt.slice(0, 10), today) / 7);
    if (w >= 2) out.push(`waiting ${w} weeks`);
  }
  if (!out.length && i.lane === 'week') out.push('already on this week');
  if (!out.length) out.push(i.flag === 'yellow' ? 'flagged' : 'no date, no rush');
  return out.slice(0, 2).join(' · ');
}

/* --------------------------------------------------------------- triage */

export const LEVELS = [
  { id: 'critical', label: 'Critical', hint: 'late, or due today' },
  { id: 'high', label: 'High', hint: 'due in the next two days, flagged red, or a goal is close' },
  { id: 'normal', label: 'Normal', hint: 'on this week' },
  { id: 'low', label: 'Low', hint: 'up next, no date' },
];
const LEVEL_RANK = { critical: 0, high: 1, normal: 2, low: 3 };

/**
 * What to do first today, ranked Critical → High → Normal → Low.
 * items: all items; goals: the season's goals; checks: { goalId: realityCheck(...) }.
 * Returns [{ item, level, reason, score }], most pressing first. Ideas, notes, events,
 * things planned more than a week out and the Later list stay out of it.
 */
export function triage(items, { today, goals = [], checks = {} }) {
  const goalMap = new Map(goals.map((g) => [g.id, g]));
  const out = [];
  for (const i of items) {
    if (i.done || i.trashed || i.sorted === false || i.type !== 'task') continue;
    const d = i.day ? diffDays(today, i.day) : null;
    if (d != null && d > 7) continue;
    if (d == null && i.lane === 'later' && i.flag !== 'red') continue;
    const g = i.goalId ? goalMap.get(i.goalId) : null;
    const c = g ? checks[g.id] : null;
    const gd = g && c?.verdict !== 'done' && c?.verdict !== 'past' ? diffDays(today, g.deadline) : null;
    const behind = c && (c.verdict === 'delusional' || c.verdict === 'tight');
    let level;
    const why = [];
    if (d != null && d < 0) { level = 'critical'; why.push(`${-d} ${d === -1 ? 'day' : 'days'} late`); }
    else if (d === 0) { level = 'critical'; why.push(i.time ? `due today at ${i.time}` : 'due today'); }
    else if (gd != null && gd >= 0 && gd <= 3) { level = 'critical'; why.push(`${g.short} is due ${gd === 0 ? 'today' : gd === 1 ? 'tomorrow' : `in ${gd} days`}`); }
    else if (d != null && d <= 2) { level = 'high'; why.push(d === 1 ? 'due tomorrow' : `due ${DAYS[weekdayIndex(i.day)]}`); }
    else if (i.flag === 'red') { level = 'high'; why.push('you flagged it red'); }
    else if (behind && i.lane === 'week') { level = 'high'; why.push(`${g.short} is behind`); }
    else if (gd != null && gd >= 0 && gd <= 14) { level = 'high'; why.push(`${g.short} is due ${fmtShort(g.deadline)}`); }
    else if (d != null) { level = 'normal'; why.push(`due ${DAYS[weekdayIndex(i.day)]}`); }
    else if (i.lane === 'week') { level = 'normal'; why.push('on this week'); }
    else if (i.flag === 'yellow') { level = 'normal'; why.push('flagged'); }
    else if (i.flag === 'red') { level = 'normal'; why.push('flagged red'); }
    else { level = 'low'; why.push('up next'); }
    if (i.flag === 'red' && !why[0].includes('flagged')) why.push('flagged red');
    else if (behind && !why[0].includes('behind') && level !== 'low') why.push(`${g.short} is behind`);
    else if (QUICK.test(i.text)) why.push('quick win');
    // Late beats due today, however it is flagged.
    let score = urgency(i, today) + (behind ? 1.5 : 0) + (d != null && d < 0 ? 8 + Math.min(-d, 7) : 0) - (i.step || 0) * 0.01;
    if (i.time && d === 0) score += 0.5;
    if (why.length < 2 && g && !why[0].includes(g.short)) why.push(g.short);
    out.push({ item: i, level, reason: why.slice(0, 2).join(' · '), score });
  }
  return out.sort((a, b) => LEVEL_RANK[a.level] - LEVEL_RANK[b.level] || b.score - a.score || String(a.item.createdAt).localeCompare(String(b.item.createdAt)));
}

/**
 * Put a tangled goal into order: the most urgent / quickest things this week,
 * the next batch after that, and everything else (plus ideas) later.
 * Returns { lanes: Map(id -> lane), counts, order: [ids, first to last], reasons: Map(id -> text) }
 */
export function untangle(items, { today, capacity = 5 }) {
  const open = items.filter((i) => !i.done && !i.trashed);
  const doable = open.filter((i) => i.type === 'task' || i.type === 'event');
  const ideas = open.filter((i) => i.type !== 'task' && i.type !== 'event');
  const ranked = doable
    .map((i) => [i, urgency(i, today)])
    .sort((a, b) => b[1] - a[1] || String(a[0].createdAt).localeCompare(String(b[0].createdAt)));
  const lanes = new Map();
  const cap = Math.max(1, Math.round(capacity));
  ranked.forEach(([i], idx) => lanes.set(i.id, idx < cap ? 'week' : idx < cap * 2 ? 'next' : 'later'));
  ideas.forEach((i) => lanes.set(i.id, 'later'));
  const counts = { week: 0, next: 0, later: 0 };
  for (const l of lanes.values()) counts[l]++;
  const reasons = new Map(open.map((i) => [i.id, why(i, today)]));
  return { lanes, counts, order: [...ranked.map(([i]) => i.id), ...ideas.map((i) => i.id)], reasons };
}

/* ------------------------------------------------------- reality check */

/** Things finished per week, measured over the last three weeks. */
export function velocity(items, today, goalId) {
  const done = items.filter((i) => i.done && i.doneAt && !i.trashed && (i.type === 'task' || i.type === 'event')
    && (goalId === undefined || i.goalId === goalId));
  const recent = done.filter((i) => {
    const d = diffDays(i.doneAt.slice(0, 10), today);
    return d >= 0 && d < 21;
  });
  return recent.length / 3;
}

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const round1 = (n) => (Math.round(n * 10) / 10).toString();

/**
 * Is this goal delusional? An honest, arithmetic answer.
 * verdict: done | past | empty | unknown | on-track | tight | delusional
 */
export function realityCheck(goal, items, today) {
  const mine = items.filter((i) => i.goalId === goal.id && !i.trashed && (i.type === 'task' || i.type === 'event'));
  const open = mine.filter((i) => !i.done).length;
  const done = mine.filter((i) => i.done).length;
  const daysLeft = diffDays(today, goal.deadline);
  const weeksLeft = Math.max(daysLeft, 0) / 7;
  const own = velocity(items, today, goal.id);
  const goalsCount = new Set(items.map((i) => i.goalId).filter(Boolean)).size || 1;
  // Fewer than three things finished in three weeks is not enough to judge anyone's pace.
  const evidence = Math.round(velocity(items, today) * 3);
  const overall = evidence >= 3 ? velocity(items, today) / goalsCount : 0;
  const vel = own * 3 >= 2 ? own : overall;
  const base = { open, done, daysLeft, weeksLeft, vel, deadline: goal.deadline };

  const metricDone = goal.target != null && Number(goal.current || 0) >= Number(goal.target);
  if (metricDone || (goal.target == null && open === 0 && done > 0)) {
    return { ...base, verdict: 'done', headline: 'Case closed. You did it.', detail: `${plural(done, 'thing')} finished. Put the proof in Case Files.`, tips: [] };
  }
  if (daysLeft < 0) {
    return { ...base, verdict: 'past', headline: 'The date has passed.', detail: `${fmtShort(goal.deadline)} came and went with ${plural(open, 'thing')} still open. Move the date or close the case. Both are allowed.`, tips: ['Move the date'] };
  }
  if (open === 0) {
    return { ...base, verdict: 'empty', headline: 'Nothing on the list yet.', detail: 'A goal with no steps is a wish. Dump everything this needs and I will tell you how realistic it is.', tips: ['Brain dump'] };
  }
  if (vel <= 0) {
    return { ...base, verdict: 'unknown', headline: 'Too early to call.', detail: `${plural(open, 'thing')} to do and ${weeksText(daysLeft)} left. Finish a few this week so I can measure your pace.`, tips: [] };
  }

  const capacity = vel * weeksLeft;
  const ratio = open / Math.max(capacity, 0.0001);
  const projected = addDays(today, Math.ceil((open / vel) * 7));
  const cut = Math.max(0, open - Math.floor(capacity));
  const perWeekNeeded = weeksLeft > 0 ? open / weeksLeft : open;
  const extra = Math.max(0, Math.ceil(perWeekNeeded - vel));
  const pace = `you finish about ${round1(vel)} a week`;

  if (ratio <= 0.85) {
    return { ...base, verdict: 'on-track', projected, headline: 'Not delusional. On track.', detail: `${plural(open, 'thing')} left, ${weeksText(daysLeft)} to go, and ${pace}. At this pace you are done around ${fmtShort(projected)}.`, tips: [] };
  }
  if (ratio <= 1.25) {
    return { ...base, verdict: 'tight', projected, cut, extra, headline: 'Tight, but possible.', detail: `${plural(open, 'thing')} left, ${weeksText(daysLeft)} to go, and ${pace}. That lands on ${fmtShort(projected)}, a little after ${fmtShort(goal.deadline)}.`, tips: [extra ? `Do ${extra} more a week` : null, cut ? `Cut ${cut}` : null].filter(Boolean) };
  }
  return {
    ...base,
    verdict: 'delusional',
    projected,
    cut,
    extra,
    headline: 'Delusional. Lovingly.',
    detail: `${plural(open, 'thing')} left, ${weeksText(daysLeft)} to go, and ${pace}. That lands on ${fmtShort(projected)}, not ${fmtShort(goal.deadline)}.`,
    tips: [`Cut ${cut} things`, `Move the date to ${fmtShort(projected)}`, `Do ${extra} more a week`],
  };
}

function weeksText(days) {
  if (days < 7) return plural(Math.max(days, 0), 'day');
  const w = Math.round(days / 7);
  return plural(w, 'week');
}

/* ------------------------------------------------------------ helpers */

/** Split a pasted block into separate thoughts. */
export function splitBlob(text) {
  return String(text || '')
    .split(/\r?\n|;|•|·/)
    .map((s) => s.replace(/^\s*([-*–—]|\d+[.)])\s*/, '').trim())
    .filter(Boolean);
}

/** "Buy tape and print labels" -> ["Buy tape", "Print labels"] */
export function splitThought(text) {
  const parts = String(text || '')
    .split(/\s*(?:,|\band then\b|\band\b|&|\+)\s*/i)
    .map((s) => s.trim())
    .filter((s) => s.length > 1);
  if (parts.length < 2) return [String(text || '').trim()];
  return parts.map((s) => s.charAt(0).toUpperCase() + s.slice(1));
}

export const TYPE_LABEL = {
  task: 'Task', habit: 'Habit', idea: 'Idea', note: 'Note', someday: 'Someday', event: 'Plan', letgo: 'Let it go',
};
