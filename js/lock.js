// The diary lock. A PIN keeps the diary closed to anyone picking up this device.
// Only a salted PBKDF2 hash of the PIN is stored, never the PIN itself.
// It is a lock, not encryption: the pages stay readable in this browser's storage and in backups.

import * as store from './store.js';

const ITER = 150000;
const AWAY_MS = 5 * 60 * 1000;
export const RELOCK = [
  ['leave', 'As soon as I leave the diary'],
  ['away', 'After five minutes away'],
  ['close', 'Only when I close the app'],
];

let open = false;
let leftAt = 0;
let fails = 0;
let waitUntil = 0;

const cfg = () => store.S()?.settings?.diaryLock || null;
export const hasLock = () => !!cfg()?.hash;
export const pinLength = () => cfg()?.len || 4;
export const relockMode = () => cfg()?.relock || 'leave';
export const canLock = () => typeof crypto !== 'undefined' && !!crypto.subtle;
export const validPin = (p) => /^\d{4,8}$/.test(String(p || ''));

/** True while the diary must stay hidden. */
export function isLocked() {
  if (!hasLock()) return false;
  if (open && relockMode() === 'away' && leftAt && Date.now() - leftAt > AWAY_MS) open = false;
  return !open;
}

export function lockNow() { open = false; leftAt = 0; }

/** Called when the diary view closes or the app goes to the background. */
export function stepAway() {
  if (!hasLock() || !open) return;
  if (relockMode() === 'leave') open = false;
  else leftAt = Date.now();
}
/** Back on the diary while still open: the away clock starts again next time. */
export const stillHere = () => { if (open) leftAt = 0; };

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const unhex = (s) => new Uint8Array(String(s).match(/../g).map((h) => parseInt(h, 16)));

async function derive(pin, saltHex, iter = ITER) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(pin)), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unhex(saltHex), iterations: iter }, key, 256);
  return hex(bits);
}

/** Seconds left before another try is allowed (after five wrong PINs in a row). */
export const waitSeconds = () => Math.max(0, Math.ceil((waitUntil - Date.now()) / 1000));

/** Check a PIN without changing anything. */
export async function checkPin(pin) {
  const c = cfg();
  if (!c?.hash || !validPin(pin)) return false;
  return (await derive(pin, c.salt, c.iter || ITER)) === c.hash;
}

/** Try to open the diary. Returns 'ok' | 'wrong' | 'wait'. */
export async function unlock(pin) {
  if (waitSeconds()) return 'wait';
  if (await checkPin(pin)) {
    open = true; leftAt = 0; fails = 0;
    return 'ok';
  }
  fails++;
  if (fails >= 5) { waitUntil = Date.now() + 30000 * 2 ** Math.min(fails - 5, 4); }
  return 'wrong';
}

export async function setPin(pin, relock = relockMode()) {
  if (!validPin(pin)) throw new Error('A PIN is 4 to 8 digits.');
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  const hash = await derive(pin, salt);
  store.commit((s) => { s.settings.diaryLock = { hash, salt, iter: ITER, len: String(pin).length, relock, setAt: new Date().toISOString() }; }, { undo: false });
  open = true; leftAt = 0; fails = 0;
}

export function setRelock(mode) {
  if (!hasLock()) return;
  store.commit((s) => { s.settings.diaryLock.relock = mode; }, { undo: false });
}

export function removeLock() {
  store.commit((s) => { s.settings.diaryLock = null; }, { undo: false });
  open = false; fails = 0; waitUntil = 0;
}

// Tell the app when the lock may have closed by itself, so the screen follows at once:
// on the way out (hiding the pages before the phone takes its app-switcher snapshot)
// and on the way back (after five minutes away).
const ping = () => window.dispatchEvent(new CustomEvent('diarylock'));
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!hasLock()) return;
    if (document.hidden) {
      const before = open;
      stepAway();
      if (before && !open) ping();
    } else if (open && isLocked()) ping();
  });
}
