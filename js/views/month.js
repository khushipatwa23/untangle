import * as store from '../store.js';
import { help } from '../components.js';
import { MONTHS, monthGrid, DAYS_SHORT, parseISO, iso } from '../dates.js';
import { esc, attr, pickFile, toast } from '../ui.js';
import { ICON, STICKERS, stickerSVG, WORDS, wordHTML, TAPES, tapeHTML, lettersHTML, PAPERS, COVERS, coverHTML } from '../art.js';
import { mediaCache, putMedia, fileToDataURL, resizeImage } from '../media.js';

export const title = 'Month';

let mode = 'month';
let tab = 'covers';
let selected = null;

const TABS_LEFT = [['covers', 'Covers'], ['photos', 'Photos'], ['stickers', 'Stickers'], ['words', 'Words']];
const TABS_RIGHT = [['paper', 'Paper'], ['tape', 'Tape'], ['letters', 'Letters']];

function monthOf(ctx) {
  const a = ctx.args[0];
  if (/^\d{4}-\d{2}$/.test(a || '')) return a;
  return ctx.today.slice(0, 7);
}

const shift = (mk, n) => {
  const [y, m] = mk.split('-').map(Number);
  return iso(new Date(y, m - 1 + n, 1)).slice(0, 7);
};

function content(st) {
  switch (st.kind) {
    case 'sticker': return stickerSVG(st.ref);
    case 'word': return wordHTML(st.ref);
    case 'tape': return tapeHTML(st.ref);
    case 'letters': return lettersHTML(st.ref);
    case 'photo': {
      const src = mediaCache.get(st.ref);
      return src ? `<span class="polaroid"><img src="${src}" alt="" draggable="false"></span>` : '<span class="polaroid missing">photo</span>';
    }
    default: return '';
  }
}

export function render(ctx) {
  const mk = monthOf(ctx);
  const [y, m] = mk.split('-').map(Number);
  const decor = store.decorFor(mk);
  const grid = monthGrid(y, m - 1);
  const live = store.live().filter((i) => i.sorted && store.isDoable(i) && i.day && i.day.startsWith(mk.slice(0, 4)));
  const deco = mode === 'decorate';
  if (selected && !decor.stickers.some((s) => s.id === selected)) selected = null;

  return `
  <section class="month ${deco ? 'is-decorating' : ''}">
    <header class="view-head">
      ${help('The month at a glance. Switch to Decorate to make it yours: pick a cover, then tap stickers, words, tape or your own photos to add them. Drag to move.')}
      <h1 class="h-serif">${deco ? 'Decorate ' : ''}<em>${MONTHS[m - 1]}</em> <span class="year">${y}</span></h1>
      <div class="head-actions">
        <a class="icon-btn" href="#/month/${shift(mk, -1)}" aria-label="Previous month">${ICON.left}</a>
        <a class="icon-btn" href="#/month/${shift(mk, 1)}" aria-label="Next month">${ICON.right}</a>
        <div class="seg big" role="group" aria-label="Mode">
          <button type="button" class="${deco ? '' : 'on'}" data-act="mode" data-v="month">Month</button>
          <button type="button" class="${deco ? 'on' : ''}" data-act="mode" data-v="decorate">Decorate</button>
        </div>
      </div>
    </header>

    <div class="month-layout">
      ${deco ? panel(mk, decor) : ''}
      <div class="month-canvas paper-${esc(decor.paper || 'plain')}" data-canvas>
        <div class="month-cover">${coverHTML(decor)}</div>
        <div class="cal" role="grid" aria-label="${MONTHS[m - 1]} ${y}">
          <div class="cal-row cal-head" role="row">${DAYS_SHORT.map((d) => `<span role="columnheader">${d}</span>`).join('')}</div>
          ${grid.map((week) => `<div class="cal-row" role="row">${week.map((d) => {
            const inMonth = parseISO(d).getMonth() === m - 1;
            const items = live.filter((i) => i.day === d);
            const open = items.filter((i) => !i.done);
            return `<a role="gridcell" class="cal-cell ${inMonth ? '' : 'out'} ${d === ctx.today ? 'is-today' : ''}" href="#/today/${d}" ${deco ? 'tabindex="-1"' : ''} aria-label="${parseISO(d).getDate()} ${MONTHS[parseISO(d).getMonth()]}, ${open.length} open">
              <span class="cal-num">${parseISO(d).getDate()}</span>
              ${items.slice(0, 3).map((i) => `<span class="cal-item ${i.done ? 'done' : ''} f-${i.flag || (i.type === 'event' ? 'pink' : 'none')}">${esc(i.text)}</span>`).join('')}
              ${items.length > 3 ? `<span class="cal-more">+${items.length - 3}</span>` : ''}
            </a>`;
          }).join('')}</div>`).join('')}
        </div>
        <div class="stk-layer">
          ${decor.stickers.map((st) => `<div class="stk stk-${st.kind} ${st.id === selected ? 'is-sel' : ''}" data-sid="${st.id}" style="left:${st.x}%;top:${st.y}%;--r:${st.r || 0}deg;--s:${st.s || 1}" ${deco ? 'tabindex="0" role="button" aria-label="Sticker, selected to move"' : 'aria-hidden="true"'}>${content(st)}</div>`).join('')}
        </div>
      </div>
    </div>
  </section>`;
}

function panel(mk, decor) {
  const tabBtn = ([id, label]) => `<button type="button" class="deco-tab ${tab === id ? 'on' : ''}" data-act="tab" data-v="${id}" aria-pressed="${tab === id}">${label}</button>`;
  const sel = decor.stickers.find((s) => s.id === selected);
  let body = '';
  if (tab === 'covers') {
    const c = COVERS.find((x) => x.id === decor.cover) || COVERS[0];
    body = `<div class="deco-grid covers">${COVERS.map((cv) => `<button type="button" class="deco-cover ${decor.cover === cv.id ? 'on' : ''}" data-act="cover" data-v="${cv.id}" aria-label="Cover: ${attr(cv.big)} ${attr(cv.small)}">${coverHTML({ cover: cv.id }, { mini: true })}</button>`).join('')}</div>
      <label class="menu-label" for="cv-big">Big words</label><input id="cv-big" class="field" data-change="cover-text" data-k="coverBig" value="${attr(decor.coverBig ?? c.big)}" maxlength="14">
      <label class="menu-label" for="cv-small">Small words</label><input id="cv-small" class="field" data-change="cover-text" data-k="coverSmall" value="${attr(decor.coverSmall ?? c.small)}" maxlength="24">`;
  } else if (tab === 'stickers') {
    body = `<div class="deco-grid">${Object.entries(STICKERS).map(([k, v]) => `<button type="button" class="deco-item" data-act="add" data-kind="sticker" data-ref="${k}" aria-label="Add ${attr(v.name)}">${stickerSVG(k)}</button>`).join('')}</div>`;
  } else if (tab === 'words') {
    body = `<div class="deco-words">${WORDS.map((w) => `<button type="button" class="deco-word" data-act="add" data-kind="word" data-ref="${attr(w.t)}">${wordHTML(w.t)}</button>`).join('')}</div>
      <form data-form="add-word" class="inline-form" autocomplete="off"><input class="field" name="text" maxlength="24" placeholder="Your own words" aria-label="Your own words"><button class="btn sm red">Add</button></form>`;
  } else if (tab === 'tape') {
    body = `<div class="deco-grid tapes">${TAPES.map((t) => `<button type="button" class="deco-item" data-act="add" data-kind="tape" data-ref="${t}" aria-label="Add ${t} tape">${tapeHTML(t)}</button>`).join('')}</div>`;
  } else if (tab === 'paper') {
    body = `<div class="deco-grid papers">${PAPERS.map((p) => `<button type="button" class="deco-paper paper-${p.id} ${decor.paper === p.id ? 'on' : ''}" data-act="paper" data-v="${p.id}">${p.name}</button>`).join('')}</div>`;
  } else if (tab === 'letters') {
    body = `<p class="hint">Cut-out letters, like a ransom note. Up to 14.</p>
      <form data-form="add-letters" class="inline-form" autocomplete="off"><input class="field" name="text" maxlength="14" placeholder="MARCH!" aria-label="Letters"><button class="btn sm red">Add</button></form>
      <div class="deco-preview">${lettersHTML('HELLO')}</div>`;
  } else if (tab === 'photos') {
    const photos = [...mediaCache.keys()].filter((k) => k.startsWith('photo:'));
    body = `<button type="button" class="btn red sm" data-act="upload">${ICON.plus} Add a photo</button>
      <p class="hint">Photos stay on this device.</p>
      <div class="deco-grid">${photos.map((k) => `<button type="button" class="deco-item photo" data-act="add" data-kind="photo" data-ref="${attr(k)}" aria-label="Place photo"><img src="${mediaCache.get(k)}" alt=""></button>`).join('')}</div>`;
  }
  return `<aside class="paper deco-panel">
    <div class="deco-tabs"><div>${TABS_LEFT.map(tabBtn).join('')}</div><div>${TABS_RIGHT.map(tabBtn).join('')}</div></div>
    <div class="deco-body">${body}</div>
    ${sel ? `<div class="deco-tools" role="toolbar" aria-label="Selected sticker">
        <button type="button" class="icon-btn" data-act="tool" data-v="rl" aria-label="Turn left">↺</button>
        <button type="button" class="icon-btn" data-act="tool" data-v="rr" aria-label="Turn right">↻</button>
        <button type="button" class="icon-btn" data-act="tool" data-v="sm" aria-label="Smaller">−</button>
        <button type="button" class="icon-btn" data-act="tool" data-v="lg" aria-label="Bigger">+</button>
        <button type="button" class="icon-btn" data-act="tool" data-v="front" aria-label="Bring to front">⤒</button>
        <button type="button" class="icon-btn danger" data-act="tool" data-v="del" aria-label="Remove sticker">${ICON.trash}</button>
      </div>` : '<p class="hint">Tap a sticker on the page to turn, resize or remove it.</p>'}
  </aside>`;
}

function addSticker(ctx, kind, ref) {
  const mk = monthOf(ctx);
  const id = store.uid();
  const jitter = () => Math.round((Math.random() - 0.5) * 24);
  store.setDecor(mk, (d) => {
    d.stickers.push({ id, kind, ref, x: 50 + jitter(), y: 38 + jitter(), r: Math.round((Math.random() - 0.5) * 16), s: kind === 'photo' ? 0.9 : 1 });
  });
  selected = id;
}

function tool(ctx, v) {
  const mk = monthOf(ctx);
  store.setDecor(mk, (d) => {
    const i = d.stickers.findIndex((s) => s.id === selected);
    if (i < 0) return;
    const st = d.stickers[i];
    if (v === 'rl') st.r = (st.r || 0) - 10;
    if (v === 'rr') st.r = (st.r || 0) + 10;
    if (v === 'sm') st.s = Math.max(0.3, +((st.s || 1) - 0.15).toFixed(2));
    if (v === 'lg') st.s = Math.min(3, +((st.s || 1) + 0.15).toFixed(2));
    if (v === 'front') d.stickers.push(...d.stickers.splice(i, 1));
    if (v === 'del') { d.stickers.splice(i, 1); selected = null; }
  });
}

export const act = {
  mode(el, e, ctx) { mode = el.dataset.v; selected = null; ctx.rerender(); },
  tab(el, e, ctx) { tab = el.dataset.v; ctx.rerender(); },
  cover(el, e, ctx) { store.setDecor(monthOf(ctx), (d) => { d.cover = el.dataset.v; delete d.coverBig; delete d.coverSmall; }); },
  paper(el, e, ctx) { store.setDecor(monthOf(ctx), (d) => { d.paper = el.dataset.v; }); },
  add(el, e, ctx) { addSticker(ctx, el.dataset.kind, el.dataset.ref); },
  tool(el, e, ctx) { tool(ctx, el.dataset.v); },
  async upload(el, e, ctx) {
    const file = await pickFile('image/*');
    if (!file) return;
    try {
      const small = await resizeImage(await fileToDataURL(file), 700);
      const key = `photo:${store.uid()}`;
      await putMedia(key, small);
      addSticker(ctx, 'photo', key);
    } catch {
      toast('That image could not be read.');
    }
  },
};

export const change = {
  'cover-text'(el, e, ctx) {
    store.setDecor(monthOf(ctx), (d) => { d[el.dataset.k] = el.value; });
  },
};

export const forms = {
  'add-word'(form, data, ctx) { const t = String(data.text || '').trim(); if (t) { addSticker(ctx, 'word', t); } },
  'add-letters'(form, data, ctx) { const t = String(data.text || '').trim(); if (t) { addSticker(ctx, 'letters', t); } },
};

export function key(e, ctx) {
  if (mode !== 'decorate' || !selected) return false;
  if (e.target.closest('input, textarea, select')) return false;
  const map = { Delete: 'del', Backspace: 'del', '[': 'rl', ']': 'rr', '-': 'sm', '=': 'lg', '+': 'lg' };
  if (map[e.key]) { e.preventDefault(); tool(ctx, map[e.key]); return true; }
  const nudge = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (nudge) {
    e.preventDefault();
    store.setDecor(monthOf(ctx), (d) => {
      const st = d.stickers.find((s) => s.id === selected);
      if (st) { st.x = clamp(st.x + nudge[0], 0, 100); st.y = clamp(st.y + nudge[1], 0, 100); }
    });
    return true;
  }
  if (e.key === 'Escape') { selected = null; ctx.rerender(); return true; }
  return false;
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function mount(root, ctx) {
  const canvas = root.querySelector('[data-canvas]');
  if (!canvas) return;
  if (mode === 'decorate') {
    root.querySelectorAll('.cal-cell').forEach((a) => a.addEventListener('click', (e) => e.preventDefault()));
    const sel = canvas.querySelector('.stk.is-sel');
    sel?.focus({ preventScroll: true });
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'decorate') return;
    const el = e.target.closest('.stk');
    if (!el) {
      if (selected) { selected = null; ctx.rerender(); }
      return;
    }
    e.preventDefault();
    const id = el.dataset.sid;
    const rect = canvas.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const x0 = parseFloat(el.style.left);
    const y0 = parseFloat(el.style.top);
    let moved = false;
    el.setPointerCapture(e.pointerId);
    canvas.querySelectorAll('.stk.is-sel').forEach((x) => x.classList.remove('is-sel'));
    el.classList.add('is-sel', 'is-moving');
    const move = (ev) => {
      const dx = ((ev.clientX - startX) / rect.width) * 100;
      const dy = ((ev.clientY - startY) / rect.height) * 100;
      if (Math.abs(dx) + Math.abs(dy) > 0.4) moved = true;
      el.style.left = `${clamp(x0 + dx, 0, 100)}%`;
      el.style.top = `${clamp(y0 + dy, 0, 100)}%`;
    };
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.classList.remove('is-moving');
      selected = id;
      if (moved) {
        const x = parseFloat(el.style.left);
        const y = parseFloat(el.style.top);
        store.setDecor(monthOf(ctx), (d) => {
          const st = d.stickers.find((s) => s.id === id);
          if (st) { st.x = +x.toFixed(2); st.y = +y.toFixed(2); }
        });
      } else ctx.rerender();
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  });
}

export function leave() { selected = null; }
