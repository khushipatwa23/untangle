// Original artwork, all drawn in code: stickers, covers, tape, papers and the dock icons.

import { esc, hash } from './ui.js';

const DIE = 'stroke="#fff" stroke-width="7" stroke-linejoin="round" paint-order="stroke"';

function starPath(cx, cy, R, r, n = 5, rot = -90) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = ((rot + (i * 180) / n) * Math.PI) / 180;
    const rad = i % 2 ? r : R;
    pts.push(`${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join('L')}Z`;
}

const HEART = 'M50 88 C 20 66, 5 47, 13 28 C 21 11, 43 11, 50 28 C 57 11, 79 11, 87 28 C 95 47, 80 66, 50 88 Z';

export const STICKERS = {
  star: { name: 'Star', svg: `<path d="${starPath(50, 54, 46, 20)}" fill="#e0203a" ${DIE}/><path d="${starPath(50, 54, 30, 13)}" fill="#ff5b6e" opacity=".55"/>` },
  heart: { name: 'Heart', svg: `<path d="${HEART}" fill="#d9142c" ${DIE}/><ellipse cx="31" cy="32" rx="9" ry="5" fill="#fff" opacity=".55" transform="rotate(-35 31 32)"/>` },
  lips: { name: 'Lips', svg: `<path d="M6 52 C 20 30, 36 27, 50 39 C 64 27, 80 30, 94 52 C 80 74, 63 82, 50 82 C 37 82, 20 74, 6 52 Z" fill="#cf1028" ${DIE}/><path d="M13 52 C 30 57, 40 54, 50 51 C 60 54, 70 57, 87 52" fill="none" stroke="#7a0012" stroke-width="3" stroke-linecap="round"/><ellipse cx="62" cy="68" rx="8" ry="3.5" fill="#fff" opacity=".45"/>` },
  sparkle: { name: 'Sparkle', svg: `<path d="M50 3 C 54 37, 63 46, 97 50 C 63 54, 54 63, 50 97 C 46 63, 37 54, 3 50 C 37 46, 46 37, 50 3 Z" fill="#f4d40c" ${DIE}/>` },
  daisy: { name: 'Daisy', svg: `${Array.from({ length: 9 }, (_, i) => `<ellipse cx="50" cy="23" rx="11" ry="21" fill="#fff" stroke="#f3c6d1" stroke-width="1.5" transform="rotate(${i * 40} 50 50)"/>`).join('')}<circle cx="50" cy="50" r="14" fill="#f6c400" stroke="#e39b00" stroke-width="2"/>` },
  cherry: { name: 'Cherries', svg: `<path d="M34 64 C 40 40, 52 22, 70 10 M66 66 C 64 44, 66 26, 70 10" fill="none" stroke="#2f5d2a" stroke-width="4" stroke-linecap="round"/><path d="M70 10 C 82 6, 92 12, 94 22 C 84 24, 74 20, 70 10 Z" fill="#4c8b3a"/><circle cx="32" cy="72" r="18" fill="#d3102b" ${DIE}/><circle cx="68" cy="74" r="18" fill="#c20b25" ${DIE}/><circle cx="26" cy="66" r="4.5" fill="#fff" opacity=".6"/><circle cx="62" cy="68" r="4.5" fill="#fff" opacity=".6"/>` },
  bow: { name: 'Bow', svg: `<path d="M50 46 C 32 22, 8 24, 10 44 C 12 62, 34 60, 50 50 Z M50 46 C 68 22, 92 24, 90 44 C 88 62, 66 60, 50 50 Z" fill="#e0203a" ${DIE}/><path d="M46 52 L 32 90 L 42 86 L 48 94 L 52 56 Z M54 52 L 68 90 L 58 86 L 52 94 Z" fill="#c4122a" ${DIE}/><rect x="42" y="40" width="16" height="16" rx="5" fill="#a60c22"/>` },
  bolt: { name: 'Bolt', svg: `<path d="M58 4 L 18 56 L 44 56 L 36 96 L 82 40 L 54 40 Z" fill="#f6d10f" stroke="#1d1015" stroke-width="3" stroke-linejoin="round"/>` },
  smiley: { name: 'Smiley', svg: `<circle cx="50" cy="50" r="42" fill="#f8d31a" ${DIE}/><ellipse cx="36" cy="40" rx="5" ry="8" fill="#1d1015"/><ellipse cx="64" cy="40" rx="5" ry="8" fill="#1d1015"/><path d="M28 58 C 36 76, 64 76, 72 58" fill="none" stroke="#1d1015" stroke-width="5" stroke-linecap="round"/>` },
  leopard: { name: 'Leopard heart', svg: `<defs><clipPath id="lh"><path d="${HEART}"/></clipPath></defs><path d="${HEART}" fill="#e3b26a" ${DIE}/><g clip-path="url(#lh)" fill="none" stroke="#3b2412" stroke-width="3.5" stroke-linecap="round">${[[24, 30], [44, 24], [66, 28], [80, 42], [30, 50], [52, 44], [70, 58], [40, 66], [56, 74], [20, 40]].map(([x, y], i) => `<path d="M${x} ${y} c 4 -5, 10 -3, 9 3 M${x + 2} ${y + 8} c 3 2, 7 1, 8 -2" transform="rotate(${i * 37} ${x} ${y})"/>`).join('')}</g>` },
  disco: { name: 'Disco ball', svg: `<defs><radialGradient id="dg" cx=".35" cy=".3"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#bcbcc6"/><stop offset="1" stop-color="#55556a"/></radialGradient><clipPath id="dc"><circle cx="50" cy="52" r="40"/></clipPath></defs><circle cx="50" cy="52" r="40" fill="url(#dg)" ${DIE}/><g clip-path="url(#dc)" stroke="#6b6b7d" stroke-width="1.2" fill="none">${Array.from({ length: 9 }, (_, i) => `<line x1="0" y1="${16 + i * 9}" x2="100" y2="${16 + i * 9}"/>`).join('')}${Array.from({ length: 9 }, (_, i) => `<ellipse cx="50" cy="52" rx="${4 + i * 5}" ry="40"/>`).join('')}</g><path d="M30 28 l3 -8 l3 8 l8 3 l-8 3 l-3 8 l-3 -8 l-8 -3 Z" fill="#fff"/>` },
  shades: { name: 'Sunglasses', svg: `<path d="M4 40 C 14 30, 34 30, 44 38 L 56 38 C 66 30, 86 30, 96 40 L 92 46 C 90 62, 72 70, 62 62 C 56 56, 56 48, 56 46 L 44 46 C 44 48, 44 56, 38 62 C 28 70, 10 62, 8 46 Z" fill="#141014" ${DIE}/><path d="M14 44 C 18 40, 28 40, 34 44" stroke="#fff" stroke-width="2.5" opacity=".6" fill="none" stroke-linecap="round"/><path d="M66 44 C 70 40, 80 40, 86 44" stroke="#fff" stroke-width="2.5" opacity=".6" fill="none" stroke-linecap="round"/>` },
  done: { name: 'Done stamp', svg: `<defs><radialGradient id="sg" cx=".35" cy=".3"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#d9d9df"/><stop offset="1" stop-color="#9b9ba8"/></radialGradient></defs><circle cx="50" cy="50" r="44" fill="url(#sg)" ${DIE}/><circle cx="50" cy="50" r="36" fill="none" stroke="#1d1015" stroke-width="1.5" stroke-dasharray="2 3"/><text x="50" y="62" text-anchor="middle" font-family="Anton, Impact, sans-serif" font-size="32" fill="#1d1015">DONE</text>` },
  butterfly: { name: 'Butterfly', svg: `<path d="M50 50 C 30 14, 4 18, 8 38 C 12 54, 34 56, 50 52 Z M50 50 C 70 14, 96 18, 92 38 C 88 54, 66 56, 50 52 Z" fill="#f28aa5" ${DIE}/><path d="M50 52 C 34 58, 16 70, 24 84 C 32 94, 46 78, 50 60 Z M50 52 C 66 58, 84 70, 76 84 C 68 94, 54 78, 50 60 Z" fill="#e0203a" ${DIE}/><path d="M50 30 L 50 80" stroke="#1d1015" stroke-width="4" stroke-linecap="round"/><path d="M50 30 C 46 20, 40 16, 36 14 M50 30 C 54 20, 60 16, 64 14" stroke="#1d1015" stroke-width="2" fill="none"/>` },
};

// Gradient and clip ids must be unique per copy on the page, or hidden copies break visible ones.
let uniq = 0;
function uniqueIds(svg) {
  const n = ++uniq;
  return svg.replace(/id="(\w+)"/g, `id="$1_${n}"`).replace(/url\(#(\w+)\)/g, `url(#$1_${n})`);
}

export function stickerSVG(ref, cls = '') {
  const s = STICKERS[ref];
  if (!s) return '';
  return `<svg class="stk-svg ${cls}" viewBox="0 0 100 100" aria-hidden="true">${uniqueIds(s.svg)}</svg>`;
}

export const WORDS = [
  { t: 'BIG DAY', c: 'w-burst' },
  { t: 'PROUD OF ME', c: 'w-yellow' },
  { t: 'OUT TILL LATE', c: 'w-redtxt' },
  { t: 'SOFT LAUNCH', c: 'w-pinkpill' },
  { t: 'MAIN CHARACTER', c: 'w-black' },
  { t: 'NO NOTES', c: 'w-outline' },
  { t: 'DELULU', c: 'w-chrome' },
  { t: 'BOOKED & BUSY', c: 'w-ticket' },
  { t: 'trust the process', c: 'w-serif' },
  { t: 'BRB, THRIVING', c: 'w-tape' },
  { t: 'PAYDAY', c: 'w-green' },
  { t: 'rest day', c: 'w-script' },
];

export function wordHTML(text) {
  const w = WORDS.find((x) => x.t === text) || { t: text, c: 'w-yellow' };
  return `<span class="word ${w.c}">${esc(w.t)}</span>`;
}

export const TAPES = ['stripe', 'gingham', 'dots', 'clear', 'leopard', 'red'];
export const tapeHTML = (ref) => `<span class="tape tape-${esc(ref)}"></span>`;

const LETTER_STYLES = ['l1', 'l2', 'l3', 'l4', 'l5', 'l6'];
export function lettersHTML(text) {
  const t = String(text || '').slice(0, 14);
  return `<span class="letters">${[...t].map((ch, i) => ch === ' ' ? '<span class="lsp"></span>'
    : `<span class="lt ${LETTER_STYLES[hash(t + i) % LETTER_STYLES.length]}" style="--r:${(hash(ch + i) % 14) - 7}deg">${esc(ch)}</span>`).join('')}</span>`;
}

export const PAPERS = [
  { id: 'plain', name: 'Plain' },
  { id: 'grid', name: 'Grid' },
  { id: 'dots', name: 'Dots' },
  { id: 'gingham', name: 'Gingham' },
  { id: 'stripes', name: 'Stripes' },
  { id: 'hearts', name: 'Hearts' },
];

export const COVERS = [
  { id: 'ooo', big: 'OUT OF', small: 'office.', bg: 'sky', art: 'shades' },
  { id: 'big', big: 'BIG', small: 'month energy.', bg: 'red', art: 'star' },
  { id: 'soft', big: 'SOFT', small: 'launch.', bg: 'blush', art: 'bow' },
  { id: 'main', big: 'MAIN', small: 'character.', bg: 'black', art: 'disco' },
  { id: 'era', big: 'DELULU', small: 'era.', bg: 'chrome', art: 'sparkle' },
  { id: 'notes', big: 'NO', small: 'notes.', bg: 'gingham', art: 'cherry' },
];

export function coverHTML(decor, { mini = false } = {}) {
  const c = COVERS.find((x) => x.id === decor.cover) || COVERS[0];
  const big = decor.coverBig ?? c.big;
  const small = decor.coverSmall ?? c.small;
  return `<div class="cover cover-${c.bg} ${mini ? 'mini' : ''}">
    <span class="cover-big">${esc(big)}</span>
    <span class="cover-small">${esc(small)}</span>
    <span class="cover-art">${stickerSVG(c.art)}</span>
  </div>`;
}

/* ------------------------------------------------------------ icons */

export function dockIcon(name, { day = 1, mon = 'JAN' } = {}) {
  const i = {
    find: `<circle cx="13" cy="13" r="8.5" fill="#fbe9ee" stroke="#1d1015" stroke-width="2.6"/><path d="M19.5 19.5 L27 27" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/><path d="M9 11 a5 5 0 0 1 4 -3" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/>`,
    today: `<rect x="4" y="5" width="24" height="23" rx="4" fill="#fff" stroke="#1d1015" stroke-width="1.4"/><path d="M4 9 a4 4 0 0 1 4 -4 h16 a4 4 0 0 1 4 4 v3 H4 Z" fill="#e0203a"/><text x="16" y="24.5" text-anchor="middle" font-family="Anton, Impact, sans-serif" font-size="11" fill="#1d1015">${day}</text>`,
    diary: `<rect x="6" y="3.5" width="21" height="25" rx="3" fill="#e0203a"/><rect x="6" y="3.5" width="5" height="25" rx="2" fill="#b30d24"/><rect x="13.5" y="9" width="10" height="7" rx="1.4" fill="#fff" opacity=".92"/><path d="M18.5 14.6 c-2.6-1.6-3.4-2.6-3.4-3.5 a1.6 1.6 0 0 1 3.4-.5 a1.6 1.6 0 0 1 3.4.5 c0 .9-.8 1.9-3.4 3.5 Z" fill="#e0203a"/><path d="M24.5 3.5 V28.5" stroke="currentColor" stroke-width="1.8"/>`,
    week: `<rect x="5" y="15" width="5" height="12" rx="1.2" fill="currentColor"/><rect x="13.5" y="8" width="5" height="19" rx="1.2" fill="#e0203a"/><rect x="22" y="12" width="5" height="15" rx="1.2" fill="currentColor"/><path d="M3 28 H29" stroke="currentColor" stroke-width="1.4"/>`,
    month: `<rect x="4" y="5" width="24" height="23" rx="3" fill="#fff" stroke="#1d1015" stroke-width="1.4"/><rect x="4" y="5" width="24" height="9" rx="3" fill="#c3102a"/><text x="16" y="12.6" text-anchor="middle" font-family="Anton, Impact, sans-serif" font-size="7" fill="#fff" letter-spacing=".4">${mon}</text>${[0, 1, 2, 3].map((c) => [0, 1].map((r) => `<rect x="${7 + c * 5}" y="${17 + r * 5}" width="3" height="3" fill="#1d1015" opacity=".8"/>`).join('')).join('')}`,
    season: `${[0, 1, 2].map((r) => [0, 1, 2].map((c) => `<rect x="${4 + c * 8.5}" y="${4 + r * 8.5}" width="6.5" height="6.5" rx="1.4" fill="${r === 1 && c === 1 ? '#e0203a' : 'currentColor'}"/>`).join('')).join('')}`,
    recap: `<path d="M7 3.5 H25 V28 l-3 -2 l-3 2 l-3 -2 l-3 2 l-3 -2 l-3 2 Z" fill="#fff" stroke="#1d1015" stroke-width="1.4" stroke-linejoin="round"/><path d="M10.5 9 H21.5 M10.5 13 H21.5 M10.5 17 H16" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="20.5" cy="20" r="3.6" fill="#e0203a"/><path d="M18.9 20.4 q1.6 1.6 3.2 0" stroke="#fff" stroke-width="1.1" fill="none" stroke-linecap="round"/>`,
    dump: `<path d="M16 5 C 6 5, 3 14, 7 20 C 11 27, 23 28, 26 20 C 29 12, 22 7, 16 9 C 10 11, 10 19, 15 21 C 20 23, 23 17, 20 14 C 17 11, 13 15, 16 17" fill="none" stroke="#e0203a" stroke-width="2.4" stroke-linecap="round"/><circle cx="25" cy="7" r="2.3" fill="currentColor"/>`,
    inbox: `<path d="M4 18 L8 6 H24 L28 18 V26 a2 2 0 0 1 -2 2 H6 a2 2 0 0 1 -2 -2 Z" fill="#fff" stroke="#1d1015" stroke-width="1.6" stroke-linejoin="round"/><path d="M4 18 H11 a5 5 0 0 0 10 0 H28" fill="none" stroke="#1d1015" stroke-width="1.6"/><path d="M16 4 V15 M11.5 10.5 L16 15 L20.5 10.5" stroke="#e0203a" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
    cases: `<path d="M3 9 a2 2 0 0 1 2 -2 H12 L15 10 H27 a2 2 0 0 1 2 2 V25 a2 2 0 0 1 -2 2 H5 a2 2 0 0 1 -2 -2 Z" fill="#b30d24"/><path d="M3 13 H29 V25 a2 2 0 0 1 -2 2 H5 a2 2 0 0 1 -2 -2 Z" fill="#e0203a"/><rect x="12" y="17" width="8" height="3" rx="1" fill="#fff" opacity=".8"/>`,
    future: `<circle cx="16" cy="14" r="10" fill="#cfd6ff" stroke="currentColor" stroke-width="1.5"/><circle cx="16" cy="14" r="10" fill="url(#fm)"/><path d="M11 10 a6 6 0 0 1 5 -3" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M19 15 l1 -3 l1 3 l3 1 l-3 1 l-1 3 l-1 -3 l-3 -1 Z" fill="#e0203a"/><path d="M8 28 L10 23 H22 L24 28 Z" fill="currentColor"/><defs><radialGradient id="fm" cx=".3" cy=".3"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#f2a6bb" stop-opacity=".6"/></radialGradient></defs>`,
    settings: `${Array.from({ length: 8 }, (_, k) => `<ellipse cx="16" cy="7" rx="4" ry="5.5" fill="#e0203a" transform="rotate(${k * 45} 16 16)"/>`).join('')}<circle cx="16" cy="16" r="6.5" fill="#b30d24"/><circle cx="16" cy="16" r="3" fill="#1d1015"/>`,
  }[name];
  return `<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">${uniqueIds(i || '')}</svg>`;
}

export const ICON = {
  plus: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M8 2v12M2 8h12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  check: '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  left: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M10 3L5 8l5 5" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  right: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M6 3l5 5-5 5" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  more: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><circle cx="3" cy="8" r="1.6" fill="currentColor"/><circle cx="8" cy="8" r="1.6" fill="currentColor"/><circle cx="13" cy="8" r="1.6" fill="currentColor"/></svg>',
  undo: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M5 3L2 6l3 3M2 6h7.5a4.5 4.5 0 010 9H6" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  lock: '<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5" fill="currentColor"/><path d="M5 7V5a3 3 0 016 0v2" stroke="currentColor" stroke-width="1.8" fill="none"/></svg>',
  clock: '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="1.6" fill="none"/><path d="M8 4.5V8l2.5 1.5" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>',
  trash: '<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.7 9h5.6l.7-9" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  download: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M8 2v8M4.5 6.5L8 10l3.5-3.5M2.5 13.5h11" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
