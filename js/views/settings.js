import * as store from '../store.js';
import { portrait, help } from '../components.js';
import { esc, attr, pickFile, toast, confirmBox, download } from '../ui.js';
import { ICON } from '../art.js';
import { mediaCache, putMedia, delMedia, clearMedia, fileToDataURL, resizeImage, halftone, allMedia } from '../media.js';
import { testOllama } from '../ollama.js';
import { startOfWeek, fmtShort } from '../dates.js';

export const title = 'Settings';

let ollamaStatus = '';

export function render(ctx) {
  const s = ctx.s;
  const o = s.settings.ollama;
  const installable = !!window.__installPrompt;
  const standalone = matchMedia('(display-mode: standalone)').matches;
  return `<section class="settings">
    <header class="view-head">
      <h1 class="h-display">Settings</h1>
      <p class="h-sub">No account. No subscription. Everything lives in this browser, on this device.</p>
    </header>

    <div class="settings-grid">
      <section class="paper set-card" id="you">
        <h2 class="h-serif sm">You</h2>
        <div class="set-portrait">${portrait('set-pic')}
          <div class="stack-sm">
            <button type="button" class="btn red sm" data-act="photo">${mediaCache.has('portrait') ? 'Change photo' : 'Add your photo'}</button>
            ${mediaCache.has('portrait') ? '<button type="button" class="btn ghost sm" data-act="photo-remove">Remove</button>' : ''}
            <p class="hint">Turned into a halftone print, right here. A photo against a light wall works best. It never leaves this device.</p>
          </div>
        </div>
        <label class="menu-label" for="st-name">Your name <small>(optional)</small></label>
        <input id="st-name" class="field" data-change="name" value="${attr(s.profile.name)}" maxlength="40">
      </section>

      <section class="paper set-card">
        <h2 class="h-serif sm">Look</h2>
        <div class="themes" role="group" aria-label="Theme">
          ${store.THEMES.map((t) => `<button type="button" class="theme-btn ${s.settings.theme === t.id ? 'on' : ''}" data-act="theme" data-v="${t.id}" aria-pressed="${s.settings.theme === t.id}"><span style="background:${t.swatch}"></span>${t.name}</button>`).join('')}
        </div>
        <div class="row">
          <label class="menu-label">Day starts <select class="field sm" data-change="hour" data-k="dayStart">${hours(s.settings.dayStart, 4, 12)}</select></label>
          <label class="menu-label">Day ends <select class="field sm" data-change="hour" data-k="dayEnd">${hours(s.settings.dayEnd, 14, 23)}</select></label>
        </div>
      </section>

      <section class="paper set-card">
        <h2 class="h-serif sm">The season</h2>
        <label class="menu-label" for="st-title">Name</label>
        <input id="st-title" class="field" data-change="season-title" value="${attr(s.season.title)}" maxlength="40">
        <div class="row">
          <label class="menu-label">Starts (a Monday) <input type="date" class="field sm" data-change="season-start" value="${attr(s.season.start)}"></label>
          <label class="menu-label">Weeks <input type="number" class="field sm" min="1" max="52" data-change="season-weeks" value="${s.season.weeks}"></label>
        </div>
        <p class="hint">Ends ${esc(fmtShort(store.seasonEnd()))}. Twelve weeks is long enough to matter and short enough to feel the deadline.</p>
      </section>

      <section class="paper set-card wide">
        <h2 class="h-serif sm">Goals</h2>
        ${s.goals.length ? `<div class="goal-rows">${s.goals.map((g) => `<div class="goal-row" data-gid="${g.id}">
            <label class="menu-label">Goal<input class="field" data-change="goal" data-k="title" value="${attr(g.title)}"></label>
            <label class="menu-label">Short name<input class="field sm" data-change="goal" data-k="short" value="${attr(g.short)}" maxlength="20"></label>
            <label class="menu-label">Target<input type="number" step="any" class="field sm" data-change="goal" data-k="target" value="${attr(g.target ?? '')}" placeholder="none"></label>
            <label class="menu-label">Unit<input class="field sm" data-change="goal" data-k="unit" value="${attr(g.unit ?? '')}" maxlength="16"></label>
            <label class="menu-label">So far<input type="number" step="any" class="field sm" data-change="goal" data-k="current" value="${attr(g.current ?? 0)}"></label>
            <label class="menu-label">Deadline<input type="date" class="field sm" data-change="goal" data-k="deadline" value="${attr(g.deadline)}"></label>
            <label class="menu-label kw">Words that belong to it ${help('Future Me uses these words to sort new thoughts into this goal. It also learns from every thought you file here.')}<input class="field" data-change="goal" data-k="keywords" value="${attr((g.keywords || []).join(', '))}"></label>
            <button type="button" class="icon-btn danger" data-act="goal-remove" data-id="${g.id}" aria-label="Remove goal ${attr(g.short)}">${ICON.trash}</button>
          </div>`).join('')}</div>` : '<p class="soft">No goals yet.</p>'}
        <a class="btn sm" href="#/season">Add a goal on the Season page</a>
      </section>

      <section class="paper set-card">
        <h2 class="h-serif sm">Sorting brain</h2>
        <p class="modal-text">Sorting, untangling and reality checks run on a built-in engine. It is free, offline, and learns from how you file things. No AI service needed.</p>
        <details class="ollama" ${o.on ? 'open' : ''}>
          <summary>Optional: use a free model on your own computer</summary>
          <p class="hint">If you run <a href="https://ollama.com" target="_blank" rel="noopener">Ollama</a> (free, open models, runs locally), sorting can ask it instead. It works best in Chrome or Edge on the same computer.</p>
          <label class="check-row"><input type="checkbox" data-change="ollama-on" ${o.on ? 'checked' : ''}> Ask my local model when sorting</label>
          <div class="row">
            <label class="menu-label">Address<input class="field sm" data-change="ollama" data-k="url" value="${attr(o.url)}"></label>
            <label class="menu-label">Model<input class="field sm" data-change="ollama" data-k="model" value="${attr(o.model)}" placeholder="llama3.2"></label>
          </div>
          <button type="button" class="btn ghost sm" data-act="ollama-test">Test connection</button>
          <p class="hint" aria-live="polite">${ollamaStatus}</p>
          <p class="hint">One-time setup: <code>ollama pull llama3.2</code>, then start it allowing this site:<br><code>OLLAMA_ORIGINS=${esc(location.origin)} ollama serve</code></p>
        </details>
      </section>

      <section class="paper set-card">
        <h2 class="h-serif sm">Your data</h2>
        <p class="modal-text">Your plans are saved in this browser only. Export a backup now and then, or to move to another device.</p>
        <div class="stack-sm">
          <button type="button" class="btn red sm" data-act="export">${ICON.download} Export a backup</button>
          <button type="button" class="btn ghost sm" data-act="import">Restore from a backup</button>
          <button type="button" class="btn ghost sm" data-act="sample">${s.sample ? 'Reload' : 'Load'} the sample season</button>
          <button type="button" class="btn ghost sm danger-text" data-act="erase">Erase everything</button>
        </div>
        ${store.lastSaveError() ? '<p class="warn">Saving failed: the browser storage is full or blocked. Export a backup now.</p>' : ''}
      </section>

      <section class="paper set-card">
        <h2 class="h-serif sm">As an app</h2>
        ${standalone ? '<p class="modal-text">You are using the installed app. It works offline.</p>'
          : installable ? '<p class="modal-text">Install it like a normal app: its own window, a dock icon, and it works offline.</p><button type="button" class="btn red sm" data-act="install">Install Untangle</button>'
          : `<p class="modal-text">It works offline once opened. To install it:</p>
            <ul class="hint-list"><li><b>Chrome or Edge:</b> the install icon at the right of the address bar.</li><li><b>Safari on Mac:</b> File → Add to Dock.</li><li><b>iPhone or iPad:</b> Share → Add to Home Screen.</li></ul>`}
        <p class="hint">Untangle is free and open source. Version 1.0.</p>
      </section>
    </div>
  </section>`;
}

function hours(cur, a, b) {
  let out = '';
  for (let h = a; h <= b; h++) out += `<option value="${h}" ${h === cur ? 'selected' : ''}>${String(h).padStart(2, '0')}:00</option>`;
  return out;
}

export const act = {
  theme(el) { store.setSetting((st) => { st.theme = el.dataset.v; }); },
  async photo(el, e, ctx) {
    const file = await pickFile('image/*');
    if (!file) return;
    el.disabled = true;
    el.textContent = 'Printing…';
    try {
      const small = await resizeImage(await fileToDataURL(file), 900);
      const ht = await halftone(small, { width: 520, spacing: 4.4 });
      await putMedia('portrait', ht);
      store.commit((s) => { s.profile.photo = 'portrait'; }, { undo: false });
      toast('Looking good.');
    } catch {
      toast('That image could not be read. Try a JPG or PNG.');
      ctx.rerender();
    }
  },
  async 'photo-remove'() {
    await delMedia('portrait');
    store.commit((s) => { s.profile.photo = null; }, { undo: false });
  },
  async 'goal-remove'(el, e, ctx) {
    const g = store.goalById(el.dataset.id);
    if (g && await confirmBox(`Remove “${g.title}”? Its tasks stay, under Other tasks.`, { yes: 'Remove', danger: true })) store.removeGoal(g.id);
  },
  async 'ollama-test'(el, e, ctx) {
    ollamaStatus = 'Knocking…';
    ctx.rerender();
    try {
      const models = await testOllama(ctx.s.settings.ollama);
      const want = ctx.s.settings.ollama.model;
      const has = models.some((m) => m === want || m.startsWith(`${want}:`));
      ollamaStatus = models.length
        ? `Connected. Models here: ${models.slice(0, 6).join(', ')}.${has ? '' : ` “${want}” is not one of them: run ollama pull ${want}.`}`
        : 'Connected, but no models yet. Run: ollama pull llama3.2';
    } catch {
      ollamaStatus = 'Could not reach Ollama. Is it running, and started with OLLAMA_ORIGINS set to this site?';
    }
    ctx.rerender();
  },
  export(el, e, ctx) {
    const media = Object.fromEntries(Object.entries(allMedia()).filter(([k]) => !k.startsWith('_')));
    const payload = { app: 'untangle', version: store.VERSION, exportedAt: new Date().toISOString(), state: ctx.s, media };
    download(`untangle-backup-${ctx.today}.json`, JSON.stringify(payload));
    toast('Backup downloaded.');
  },
  async import() {
    const file = await pickFile('application/json,.json');
    if (!file) return;
    let data;
    try { data = JSON.parse(await file.text()); } catch { toast('That file is not a backup.'); return; }
    if (data?.app !== 'untangle' || !data.state) { toast('That file is not an Untangle backup.'); return; }
    if (!(await confirmBox('Replace everything here with this backup?', { yes: 'Restore', danger: true }))) return;
    await clearMedia();
    for (const [k, v] of Object.entries(data.media || {})) if (typeof v === 'string' && v.startsWith('data:image/')) await putMedia(k, v);
    store.replaceAll(data.state);
    toast('Restored.');
  },
  async sample(el, e, ctx) {
    if (!ctx.s.sample && (ctx.s.items.length || ctx.s.goals.length)) {
      if (!(await confirmBox('The sample season replaces what is here. Export a backup first if you want to keep it.', { yes: 'Load the sample' }))) return;
    }
    store.loadSample();
    ctx.go('today');
  },
  async erase(el, e, ctx) {
    if (!(await confirmBox('Erase every goal, task, habit, letter and photo on this device?', { yes: 'Erase everything', danger: true }))) return;
    await clearMedia();
    store.eraseAll();
    ctx.go('welcome');
  },
  async install(el, e, ctx) {
    const p = window.__installPrompt;
    if (!p) return;
    p.prompt();
    await p.userChoice;
    window.__installPrompt = null;
    ctx.rerender();
  },
};

export const change = {
  name(el) { store.commit((s) => { s.profile.name = el.value.trim(); }); },
  hour(el) {
    const v = Number(el.value);
    store.setSetting((st) => {
      st[el.dataset.k] = v;
      if (st.dayEnd <= st.dayStart) st.dayEnd = Math.min(23, st.dayStart + 8);
    });
  },
  'season-title'(el) { const v = el.value.trim(); if (v) store.commit((s) => { s.season.title = v; }); },
  'season-start'(el) { if (el.value) store.commit((s) => { s.season.start = startOfWeek(el.value); }); },
  'season-weeks'(el) {
    const n = Math.round(Number(el.value));
    if (n >= 1 && n <= 52) store.commit((s) => { s.season.weeks = n; });
  },
  goal(el) {
    const id = el.closest('[data-gid]').dataset.gid;
    const k = el.dataset.k;
    let v = el.value;
    if (k === 'target') v = v === '' ? null : Number(v);
    else if (k === 'current') v = Number(v) || 0;
    else if (k === 'keywords') v = v.split(/[,;]/).map((w) => w.trim().toLowerCase()).filter(Boolean);
    else if (k === 'unit') v = v.trim() || null;
    else {
      v = v.trim();
      if (!v) return;
    }
    store.updateGoal(id, { [k]: v });
  },
  'ollama-on'(el) { store.setSetting((st) => { st.ollama.on = el.checked; }); },
  ollama(el) { store.setSetting((st) => { st.ollama[el.dataset.k] = el.value.trim(); }); },
};

export function mount(root, ctx) {
  if (ctx.args[0]) root.querySelector(`#${CSS.escape(ctx.args[0])}`)?.scrollIntoView({ block: 'start' });
}
