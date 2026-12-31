// Photos (your portrait, month photos) live in IndexedDB so they don't fill up localStorage.
// A synchronous in-memory cache lets views render without waiting.

const DB = 'untangle-media';
const STORE = 'blobs';
export const mediaCache = new Map();

let dbp = null;
function db() {
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbp;
}

function tx(mode, fn) {
  return db().then((d) => new Promise((resolve, reject) => {
    const t = d.transaction(STORE, mode);
    const out = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(out && 'result' in out ? out.result : undefined);
    t.onerror = () => reject(t.error);
  }));
}

export async function putMedia(key, dataUrl) {
  mediaCache.set(key, dataUrl);
  try { await tx('readwrite', (s) => s.put(dataUrl, key)); } catch { /* cache still works for this session */ }
}

export async function delMedia(key) {
  mediaCache.delete(key);
  try { await tx('readwrite', (s) => s.delete(key)); } catch { /* ignore */ }
}

export async function loadAllMedia() {
  try {
    const d = await db();
    await new Promise((resolve) => {
      const t = d.transaction(STORE, 'readonly');
      const req = t.objectStore(STORE).openCursor();
      req.onsuccess = () => {
        const c = req.result;
        if (c) { mediaCache.set(String(c.key), c.value); c.continue(); } else resolve();
      };
      req.onerror = () => resolve();
    });
  } catch { /* private mode etc. */ }
}

export async function clearMedia() {
  mediaCache.clear();
  try { await tx('readwrite', (s) => s.clear()); } catch { /* ignore */ }
}

export const allMedia = () => Object.fromEntries(mediaCache);

/* ---------------------------------------------------------- images */

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export function fileToDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

/** Shrink a photo so it stores small. */
export async function resizeImage(src, max = 900, quality = 0.84) {
  const img = await loadImage(src);
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', quality);
}

/**
 * Turn a photo into a printed halftone: ink dots on a transparent background.
 * Light areas (a pale wall behind you) simply disappear, so the result sits on the page like a cut-out.
 */
export async function halftone(src, { width = 520, spacing = 4.4, ink = '#1b0f14' } = {}) {
  const img = await loadImage(src);
  const k = width / img.width;
  const w = width;
  const h = Math.round(img.height * k);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);

  // Stretch contrast using the 5th/95th percentile of brightness.
  const lum = new Float32Array(w * h);
  const hist = new Uint32Array(256);
  for (let i = 0; i < w * h; i++) {
    const v = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
    lum[i] = v;
    hist[v | 0]++;
  }
  const pct = (p) => { let acc = 0; for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc >= p * w * h) return i; } return 255; };
  const lo = pct(0.05);
  const hi = Math.max(pct(0.93), lo + 1);

  const scale = 2;
  const out = document.createElement('canvas');
  out.width = w * scale;
  out.height = h * scale;
  const o = out.getContext('2d');
  o.scale(scale, scale);
  o.fillStyle = ink;
  const r0 = spacing * 0.62;
  for (let y = 0, row = 0; y < h; y += spacing * 0.866, row++) {
    for (let x = (row % 2) * (spacing / 2); x < w; x += spacing) {
      const px = Math.min(w - 1, x | 0);
      const py = Math.min(h - 1, y | 0);
      let v = (lum[py * w + px] - lo) / (hi - lo);
      v = 1 - Math.min(1, Math.max(0, v));
      v = Math.pow(v, 1.15);
      const r = r0 * Math.sqrt(v);
      if (r < 0.32) continue;
      o.beginPath();
      o.arc(x, y, r, 0, Math.PI * 2);
      o.fill();
    }
  }
  return out.toDataURL('image/png');
}

/** The default centrepiece: a red halftone heart, so the page has a heart before you add your face. */
let defaultPortrait = null;
export async function defaultArt() {
  if (defaultPortrait) return defaultPortrait;
  const c = document.createElement('canvas');
  c.width = 420;
  c.height = 420;
  const x = c.getContext('2d');
  x.fillStyle = '#fff';
  x.fillRect(0, 0, 420, 420);
  const k = 4.2;
  x.save();
  x.translate(0, 8);
  x.scale(k, k);
  x.beginPath();
  x.moveTo(50, 88);
  x.bezierCurveTo(20, 66, 5, 47, 13, 28);
  x.bezierCurveTo(21, 11, 43, 11, 50, 28);
  x.bezierCurveTo(57, 11, 79, 11, 87, 28);
  x.bezierCurveTo(95, 47, 80, 66, 50, 88);
  x.closePath();
  x.restore();
  const g = x.createRadialGradient(140, 120, 6, 230, 250, 260);
  g.addColorStop(0, '#f2f2f2');
  g.addColorStop(0.35, '#8a8a8a');
  g.addColorStop(1, '#0a0a0a');
  x.fillStyle = g;
  x.fill();
  defaultPortrait = await halftone(c.toDataURL(), { width: 420, spacing: 6.4, ink: '#d8162f' });
  return defaultPortrait;
}
