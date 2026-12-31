// Local-calendar date helpers. Dates are plain 'YYYY-MM-DD' strings in local time.

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const MONTHS_SHORT = MONTHS.map((m) => m.slice(0, 3));
export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const DAYS_SHORT = DAYS.map((d) => d.slice(0, 3));

export const pad = (n) => String(n).padStart(2, '0');

export function iso(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseISO(s) {
  const [y, m, d] = String(s).slice(0, 10).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export const todayISO = (now = new Date()) => iso(now);

export function addDays(s, n) {
  const d = parseISO(s);
  d.setDate(d.getDate() + n);
  return iso(d);
}

/** Whole days from a to b (b - a). */
export function diffDays(a, b) {
  return Math.round((parseISO(b) - parseISO(a)) / 86400000);
}

// The day weeks start on, as JS counts days (0 = Sunday, 1 = Monday … 6 = Saturday).
// Monday until the store says otherwise: by default weeks start on the season's first day.
let WEEK_START = 1;
export function setWeekStart(n) {
  const v = Number(n);
  WEEK_START = Number.isInteger(v) && v >= 0 && v <= 6 ? v : 1;
}
export const weekStartDay = () => WEEK_START;

/** First day of the week containing s. */
export function startOfWeek(s) {
  const d = parseISO(s);
  d.setDate(d.getDate() - ((d.getDay() - WEEK_START + 7) % 7));
  return iso(d);
}

export const weekDays = (s) => {
  const st = startOfWeek(s);
  return Array.from({ length: 7 }, (_, i) => addDays(st, i));
};

/** Index into DAYS: 0 = Monday … 6 = Sunday, whatever day the week starts on. */
export const weekdayIndex = (s) => (parseISO(s).getDay() + 6) % 7;

/** Day names in the order the week runs, e.g. Thursday first. */
export const weekOrder = (names = DAYS_SHORT) => Array.from({ length: 7 }, (_, i) => names[(WEEK_START + i + 6) % 7]);

export const monthKey = (s) => String(s).slice(0, 7);

export function fmtDay(s) {
  const d = parseISO(s);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function fmtShort(s) {
  const d = parseISO(s);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

export function fmtLong(s) {
  const d = parseISO(s);
  return `${DAYS[weekdayIndex(s)]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function fmtRange(a, b) {
  const da = parseISO(a);
  const db = parseISO(b);
  if (da.getMonth() === db.getMonth()) return `${da.getDate()}–${db.getDate()} ${MONTHS[db.getMonth()]}`;
  return `${fmtShort(a)} – ${fmtShort(b)}`;
}

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];

export const numberWord = (n) => (n >= 0 && n <= 20 ? WORDS[n] : String(n));

/** Weeks of a month as arrays of 7 ISO dates, from the week's first day, padded with neighbouring days. */
export function monthGrid(year, month) {
  const first = iso(new Date(year, month, 1));
  let cur = startOfWeek(first);
  const weeks = [];
  for (let w = 0; w < 6; w++) {
    const row = Array.from({ length: 7 }, (_, i) => addDays(cur, i));
    weeks.push(row);
    cur = addDays(cur, 7);
    if (parseISO(cur).getMonth() !== month && w >= 3) break;
  }
  return weeks;
}

export function nowMinutes(now = new Date()) {
  return now.getHours() * 60 + now.getMinutes();
}

export function fmtTime(hhmm) {
  if (!hhmm) return '';
  return hhmm;
}
