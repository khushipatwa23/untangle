// Run with: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classify, parseWhen, parseGoal, trainGoalModel, suggestGoal, sortThoughts,
  untangle, realityCheck, findDuplicate, splitThought, splitBlob, stem, triage,
} from '../js/brain.js';
import { addDays, monthGrid, startOfWeek, setWeekStart, weekOrder } from '../js/dates.js';

const TODAY = '2027-02-03'; // a Wednesday

test('classifies the kinds of thoughts people dump', () => {
  const cases = {
    'Print the shipping labels': 'task',
    'Book a photographer for the launch': 'task',
    'Film a reel': 'task',
    'Walk before work': 'habit',
    'Read ten pages': 'habit',
    'Phone away at ten': 'habit',
    'Stretch before coffee': 'habit',
    'Learn to surf one day': 'someday',
    'What if the box was velvet?': 'idea',
    'A red ribbon on every box': 'idea',
    'Scarves for dogs': 'idea',
    'Noor: raise the price after the first 20': 'note',
    'That green door, for the board': 'note',
    'Did I sound rude to Noor': 'letgo',
    'Lunch with Noor': 'event',
    'Coffee with Ana at 4pm': 'event',
  };
  for (const [text, type] of Object.entries(cases)) {
    assert.equal(classify(text).type, type, text);
  }
});

test('parses days and times out of a thought', () => {
  assert.deepEqual(parseWhen('Write the welcome email at 10', TODAY), { day: null, time: '10:00', text: 'Write the welcome email' });
  assert.equal(parseWhen('Call the bank tomorrow', TODAY).day, '2027-02-04');
  assert.equal(parseWhen('Call the bank tomorrow', TODAY).text, 'Call the bank');
  assert.equal(parseWhen('Send samples on Friday', TODAY).day, '2027-02-05');
  assert.equal(parseWhen('Send samples next Friday', TODAY).day, '2027-02-12');
  assert.equal(parseWhen('Book flights Wednesday', TODAY).day, TODAY);
  assert.equal(parseWhen('Ask Ines about Thursday', TODAY).day, null);
  assert.equal(parseWhen('Ship it by 28 Mar', TODAY).day, '2027-03-28');
  assert.equal(parseWhen('Ship it by March 28th', TODAY).day, '2027-03-28');
  assert.equal(parseWhen('Pay rent by the 1st', TODAY).day, '2027-03-01');
  assert.equal(parseWhen('Call mum on the 14th', TODAY).day, '2027-02-14');
  assert.equal(parseWhen('Party on the 31st', TODAY).day, '2027-03-31'); // February has no 31st
  assert.equal(parseWhen('The 3rd option is fine', TODAY).day, null);
  assert.equal(parseWhen('Pay rent 2 Jan', TODAY).day, '2028-01-02', 'past dates roll to next year');
  assert.equal(parseWhen('Dentist at 3', TODAY).time, '15:00', 'small bare hours mean afternoon');
  assert.equal(parseWhen('Gym at 7:30am', TODAY).time, '07:30');
  assert.equal(parseWhen('Phone away at ten', TODAY).time, null);
  assert.equal(parseWhen('Price is 1.50 each', TODAY).time, null);
  assert.equal(parseWhen('Send it in 2 weeks', TODAY).day, '2027-02-17');
});

test('parses goals with money, units and deadlines', () => {
  const g = parseGoal('Make my first $1,000 by 28 Mar', TODAY, '2027-04-25');
  assert.equal(g.title, 'Make my first $1,000');
  assert.equal(g.target, 1000);
  assert.equal(g.unit, 'dollars');
  assert.equal(g.short, '1,000 dollars');
  assert.equal(g.deadline, '2027-03-28');

  const l = parseGoal('Take 24 Spanish lessons', TODAY, '2027-04-25');
  assert.equal(l.target, 24);
  assert.equal(l.unit, 'lessons');
  assert.equal(l.deadline, '2027-04-25');

  const r = parseGoal('run 10 km without stopping', TODAY);
  assert.equal(r.target, 10);
  assert.equal(r.unit, 'km');
  assert.equal(r.title, 'Run 10 km without stopping');

  const k = parseGoal('Save ₹50k for a laptop', TODAY);
  assert.equal(k.target, 50000);
  assert.equal(k.unit, 'rupees');

  const n = parseGoal('Launch my portfolio site', TODAY);
  assert.equal(n.target, null);
  assert.ok(n.short.length > 0);
});

const goals = [
  { id: 'g1', title: 'Make my first $1,000', short: '1,000 dollars', keywords: ['shop', 'gift box', 'market', 'order', 'customer'] },
  { id: 'g2', title: 'Take 24 Spanish lessons', short: '24 lessons', keywords: ['spanish', 'tutor', 'vocab'] },
  { id: 'g3', title: 'Run 10 km', short: '10 km', keywords: ['run', 'running', 'race', 'shoes'] },
];

test('suggests the right goal from seed keywords', () => {
  const model = trainGoalModel(goals, []);
  assert.equal(suggestGoal('Price the boxes for the market', model).goalId, 'g1');
  assert.equal(suggestGoal('Find a Spanish tutor', model).goalId, 'g2');
  assert.equal(suggestGoal('Buy new running shoes', model).goalId, 'g3');
  assert.equal(suggestGoal('Renew the passport', model).goalId, null);
});

test('learns from how things were sorted before', () => {
  const items = [
    { text: 'Print the shipping labels', goalId: 'g1', sorted: true, type: 'task' },
    { text: 'Order more labels', goalId: 'g1', sorted: true, type: 'task' },
  ];
  const before = suggestGoal('Labels for the parcels', trainGoalModel(goals, []));
  const after = suggestGoal('Labels for the parcels', trainGoalModel(goals, items));
  assert.equal(before.goalId, null);
  assert.equal(after.goalId, 'g1');
});

test('sorts a brain dump without saving anything', () => {
  const thoughts = [
    'Price the gift boxes', 'Walk before work', 'Did I sound rude to Noor', 'Learn to surf one day',
    'Noor: raise the price after the first 20', 'Renew the passport', 'Find a Spanish tutor', 'Price the gift boxes',
  ].map((text, i) => ({ id: `t${i}`, text }));
  const rows = sortThoughts(thoughts, { goals, items: [], today: TODAY });
  const col = Object.fromEntries(rows.map((r) => [r.id, r.column]));
  assert.equal(col.t0, 'g1');
  assert.equal(col.t1, 'habits');
  assert.equal(col.t2, 'delete');
  assert.equal(col.t3, 'someday');
  assert.equal(col.t4, 'notes');
  assert.equal(col.t5, 'other');
  assert.equal(col.t6, 'g2');
  assert.equal(col.t7, 'dupe', 'the second copy is flagged');
});

test('finds duplicates but not near misses', () => {
  const pool = [{ text: 'What if the box was velvet?' }];
  assert.ok(findDuplicate('what if the box was velvet', pool));
  assert.equal(findDuplicate('What if the box was red?', pool), null);
});

test('untangle puts urgent and quick things first', () => {
  const items = [
    { id: 'a', text: 'Think about rebrand after launch', type: 'task', createdAt: '2027-02-01' },
    { id: 'b', text: 'Send five samples', type: 'task', createdAt: '2027-02-01' },
    { id: 'c', text: 'Fix the website', type: 'task', day: TODAY, createdAt: '2027-02-01' },
    { id: 'd', text: 'What if the box was velvet?', type: 'idea', createdAt: '2027-02-01' },
    { id: 'e', text: 'Rewrite product descriptions', type: 'task', createdAt: '2027-02-01' },
  ];
  const { lanes, order, counts } = untangle(items, { today: TODAY, capacity: 2 });
  assert.equal(lanes.get('c'), 'week');
  assert.equal(lanes.get('b'), 'week');
  assert.equal(lanes.get('e'), 'next');
  assert.equal(lanes.get('d'), 'later', 'ideas wait');
  assert.deepEqual(order.slice(0, 4), ['c', 'b', 'e', 'a'], 'blocked work is ranked last');
  assert.deepEqual(counts, { week: 2, next: 2, later: 1 });
});

test('untangle explains each place in the order', () => {
  const items = [
    { id: 'a', text: 'Fix the website', type: 'task', day: TODAY, createdAt: '2027-02-01' },
    { id: 'b', text: 'Send five samples', type: 'task', day: addDays(TODAY, 2), createdAt: '2027-02-01' },
    { id: 'c', text: 'Pay the stall fee', type: 'task', day: addDays(TODAY, -3), createdAt: '2027-02-01' },
    { id: 'd', text: 'Rebrand once the launch is done', type: 'task', createdAt: '2027-01-06' },
    { id: 'e', text: 'What if the box was velvet?', type: 'idea', createdAt: '2027-02-01' },
    { id: 'f', text: 'Rewrite product descriptions', type: 'task', createdAt: '2027-02-02' },
  ];
  const { reasons } = untangle(items, { today: TODAY, capacity: 3 });
  assert.equal(reasons.get('a'), 'due today');
  assert.equal(reasons.get('b'), 'due Friday · quick win');
  assert.equal(reasons.get('c'), 'overdue by 3 days · quick win');
  assert.equal(reasons.get('d'), 'waits for something else');
  assert.equal(untangle([{ id: 'g', text: 'Make a sign for the stall', type: 'task', createdAt: '2027-01-06' }], { today: TODAY }).reasons.get('g'), 'waiting 4 weeks');
  assert.equal(reasons.get('e'), 'an idea, not a step yet');
  assert.equal(reasons.get('f'), 'no date, no rush');
});

test('reality check does honest arithmetic', () => {
  const g = { id: 'g1', deadline: addDays(TODAY, 14), target: 1000, current: 100 };
  const mk = (n, done) => Array.from({ length: n }, (_, i) => ({
    id: `${done}${i}`, goalId: 'g1', type: 'task', done, doneAt: done ? `${addDays(TODAY, -i % 20)}T10:00:00` : null,
  }));
  // 6 done in the last 3 weeks = 2/week. 2 weeks left = capacity 4.
  assert.equal(realityCheck(g, [...mk(6, true), ...mk(3, false)], TODAY).verdict, 'on-track');
  assert.equal(realityCheck(g, [...mk(6, true), ...mk(5, false)], TODAY).verdict, 'tight');
  const d = realityCheck(g, [...mk(6, true), ...mk(12, false)], TODAY);
  assert.equal(d.verdict, 'delusional');
  assert.equal(d.cut, 8);
  assert.equal(realityCheck(g, mk(4, false), TODAY).verdict, 'unknown');
  const oneDone = [{ id: 'x', goalId: null, type: 'task', done: true, doneAt: `${TODAY}T09:00:00` }];
  assert.equal(realityCheck(g, [...oneDone, ...mk(2, false)], TODAY).verdict, 'unknown', 'one finished task is not a pace');
  assert.equal(realityCheck({ ...g, current: 1000 }, [], TODAY).verdict, 'done');
  assert.equal(realityCheck({ ...g, deadline: addDays(TODAY, -1) }, mk(2, false), TODAY).verdict, 'past');
});

test('splits thoughts and pasted lists', () => {
  assert.deepEqual(splitThought('Buy tape and print labels'), ['Buy tape', 'Print labels']);
  assert.deepEqual(splitBlob('- one\n- two\n\n3. three'), ['one', 'two', 'three']);
  assert.equal(stem('shipping'), 'ship');
  assert.equal(stem('boxes'), 'box');
});

test('month grid starts on Monday and covers the month', () => {
  const g = monthGrid(2027, 1); // February 2027 starts on a Monday
  assert.equal(g[0][0], '2027-02-01');
  assert.equal(g.length, 4);
  assert.equal(startOfWeek('2027-02-07'), '2027-02-01');
});

test('weeks can start on any day', () => {
  try {
    setWeekStart(4); // Thursday
    assert.equal(startOfWeek('2027-02-03'), '2027-01-28'); // a Wednesday belongs to the week from Thursday 28 Jan
    assert.equal(startOfWeek('2027-02-04'), '2027-02-04');
    assert.deepEqual(weekOrder(), ['Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed']);
    assert.equal(monthGrid(2027, 1)[0][0], '2027-01-28');
    assert.equal(parseWhen('Plan the stall next week', TODAY).day, '2027-02-04');
    assert.equal(parseWhen('Send samples next Friday', TODAY).day, '2027-02-05');
    assert.equal(parseWhen('Send samples Friday', TODAY).day, '2027-02-05');
    setWeekStart(0); // Sunday
    assert.equal(startOfWeek('2027-02-06'), '2027-01-31');
    assert.equal(parseWhen('Call the bank next week', TODAY).day, '2027-02-07');
    assert.equal(monthGrid(2027, 1)[0][0], '2027-01-31');
  } finally {
    setWeekStart(1);
  }
});

test('triage ranks what to do first, critical to low', () => {
  const T = TODAY;
  const it = (text, extra = {}) => ({ id: text, text, type: 'task', sorted: true, done: false, trashed: false, lane: 'next', day: null, flag: null, goalId: null, createdAt: `${addDays(T, -10)}T09:00:00.000Z`, ...extra });
  const items = [
    it('Call the bank', { day: addDays(T, -2), lane: 'week' }),
    it('Print the labels', { day: T, lane: 'week' }),
    it('Book the lessons', { day: addDays(T, 1), lane: 'week' }),
    it('Fix the sign', { flag: 'red' }),
    it('Plan the stall', { lane: 'week', goalId: 'shop' }),
    it('Read about pricing'),
    it('Someday thing', { lane: 'later' }),
    it('Far away', { day: addDays(T, 20) }),
    it('Done already', { day: T, done: true }),
    it('A good idea', { type: 'idea' }),
    it('Lunch', { type: 'event', day: T }),
  ];
  const goals = [{ id: 'shop', short: '1,000 dollars', deadline: addDays(T, 30) }];
  const r = triage(items, { today: T, goals, checks: { shop: { verdict: 'delusional' } } });
  const lv = Object.fromEntries(r.map((x) => [x.item.id, x.level]));
  assert.deepEqual(r.map((x) => x.item.id), ['Call the bank', 'Print the labels', 'Book the lessons', 'Fix the sign', 'Plan the stall', 'Read about pricing']);
  assert.equal(lv['Call the bank'], 'critical');
  assert.equal(lv['Print the labels'], 'critical');
  assert.equal(lv['Book the lessons'], 'high');
  assert.equal(lv['Fix the sign'], 'high');
  assert.equal(lv['Plan the stall'], 'high'); // its goal is behind
  assert.equal(lv['Read about pricing'], 'low');
  assert.match(r[0].reason, /2 days late/);
  // a goal due in two days makes its steps critical
  const r2 = triage([it('Send the invoice', { goalId: 'shop' })], { today: T, goals: [{ id: 'shop', short: 'shop', deadline: addDays(T, 2) }], checks: {} });
  assert.equal(r2[0].level, 'critical');
  assert.match(r2[0].reason, /due in 2 days/);
});
