// Usernames: claim one with a password, and laps, tuned cars, money and records stay with it on every device. Only our own server has them (server/stats/accounts.js); without one nothing of it shows.
// The game keeps working from the browser's own copy. That copy goes to the server a moment after each change, and a newer one comes back while the page loads (ready), before anything reads it.
import { available } from './net.js';
const KEY = 'paphos-speed-1', ME = 'paphos-me', GUEST = 'paphos-guest';     // the saved game; who is signed in and which version this device has; what was played here before somebody signed in
const LOCAL = ['q', 'vol', 'look', 'rush', 'traffic', 'manual', 'time', 'foot'];   // settings that belong to a device and not to a player
const $ = i => document.getElementById(i), obj = o => !!o && typeof o === 'object' && !Array.isArray(o);
const read = k => { try { const o = JSON.parse(localStorage.getItem(k)); return obj(o) ? o : null; } catch { return null; } }, write = (k, o) => { try { o ? localStorage.setItem(k, JSON.stringify(o)) : localStorage.removeItem(k); } catch { } };
const own = o => Object.fromEntries(LOCAL.filter(k => o && k in o).map(k => [k, o[k]])), shared = o => Object.fromEntries(Object.entries(o || {}).filter(([k]) => !LOCAL.includes(k)));
const ask = async (p, b, o = {}) => { const r = await fetch('./stats/me' + p, { ...(b ? { method: 'POST', body: JSON.stringify(b) } : {}), signal: AbortSignal.timeout?.(15000), ...o }), j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || 'That did not work. Try again.'), { status: r.status, j }); return j; };

// ---------- two versions of one player's game, played on two devices at once. Records are the best of both. For the rest (cars, parts, money) base says how it was when both were the same,
// so each change counts, whichever device made it; if both changed the same thing, the one that puts them together wins.
// a is changed in place, because the running game holds on to the lists in it
const low = (x, y) => x > 0 && y > 0 ? Math.min(x, y) : x || y, isRec = o => obj(o) && 'n' in o && 'best' in o;
function record(a, b) { if (b.best > 0 && !(a.best > 0 && a.best <= b.best)) { a.best = b.best; if (b.ghost) a.ghost = b.ghost; } for (const k of ['n', 'won', 'cup']) if (b[k] > (a[k] || 0)) a[k] = b[k]; for (const k of ['place', 'fizz']) if (k in b) a[k] = k in a ? k === 'place' ? low(a[k], b[k]) : Math.min(a[k], b[k]) : b[k]; if (Array.isArray(a.stars) && Array.isArray(b.stars)) a.stars.forEach((v, i) => { a.stars[i] = v || b.stars[i] || 0; }); }
const laps = (a, b) => { for (const k in b) if (obj(b[k]) && !(a[k]?.t <= b[k].t)) a[k] = b[k]; };
const RECORDS = ['best', 'zones', 'traps', 'km', 'secs', 'top', 'earned', 'orders', 'circuit', 'quests'], same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
const baseOf = o => JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(shared(o)).filter(([k, v]) => !RECORDS.includes(k) && !isRec(v)))));
export function combine(a, b, base = {}) {
  for (const k in b) {
    if (LOCAL.includes(k)) continue; const x = a[k], y = b[k];
    if (RECORDS.includes(k) || isRec(y)) {
      if (x === undefined) a[k] = y;
      else if (k === 'best') { for (const i in y) x[i] = low(x[i], y[i]); }
      else if (k === 'zones' || k === 'traps') { for (const i in y) x[i] = Math.max(x[i] || 0, y[i] || 0); }
      else if (k === 'circuit') { laps(x.own ||= {}, y.own); laps(x.pals ||= {}, y.pals); x.sec = [0, 1, 2].map(i => low(x.sec?.[i], y.sec?.[i]) || 0); x.laps = Math.max(x.laps || 0, y.laps || 0); }
      else if (k === 'quests') { for (const i in y) if (!isRec(x[i])) x[i] = y[i]; else if (isRec(y[i])) record(x[i], y[i]); }
      else if (isRec(y)) { if (isRec(x)) record(x, y); }
      else a[k] = Math.max(x || 0, y || 0);
    }
    else if (k === 'cats' && obj(x) && obj(y)) { for (const i in y) if (y[i]) x[i] = y[i]; }                                          // a cat that was found stays found
    else if (k === 'cash' && x >= 0 && y >= 0 && base.cash >= 0) a.cash = Math.max(0, y + x - base.cash);
    else if (obj(x) && obj(y)) { const o = obj(base[k]) ? base[k] : {}; for (const i of new Set([...Object.keys(x), ...Object.keys(y)])) if (same(x[i], o[i])) { if (i in y) x[i] = y[i]; else delete x[i]; } }
    else if (same(x, base[k])) a[k] = y;
  }
  return a;
}

// ---------- while the page loads: is there something newer on the server? main.js waits for this before it reads the saved game, and only when somebody is signed in
let kept = read(ME), hold = false;                                           // hold: the page is about to load again, nothing may be written any more
export const ready = (async () => {
  if (!kept?.name || kept.out) return; let j; try { j = await ask(`?rev=${+kept.rev || 0}`, null, { signal: AbortSignal.timeout?.(4000) }); } catch { return; }
  if (!j.name) { kept.out = 1; return write(ME, kept); } take(j);
})();
function take(j) {
  if (obj(j.save)) { const mine = read(KEY) || {}; write(KEY, kept.dirty ? combine(mine, j.save, kept.base) : { ...j.save, ...own(mine) }); }
  kept = { name: j.name, rev: j.rev, base: obj(j.save) ? baseOf(j.save) : kept.base, ...(kept.dirty ? { dirty: 1 } : {}) }; write(ME, kept);
}

// G: save, store, toast, openP(), openPanel, closeP, event() (the board, to look again), watching (a recorded lap is shown instead of the game), changed() (parts of the cars came from another device)
export function makeAccount(G) {
  if (G.watching) hold = true;                                              // a recorded lap is shown: nothing of that may be saved
  let sending = null, timer = 0, last = 0, changed = 0, off = true, note = '', mode = 'claim', busy = false, more = ''; const on = () => !!kept?.name && !kept.out, M = { get name() { return on() ? kept.name : ''; }, get hold() { return hold; }, get dirty() { return !!kept?.dirty; } };
  const plan = () => { if (timer || off) return; timer = setTimeout(() => { timer = 0; push(); }, Math.max(4000, last + 20000 - Date.now())); };
  // the game stored something. The server hears of it a few seconds later, at most three times a minute
  M.touch = () => { changed++; if (!on()) return; if (!kept.dirty) { kept.dirty = 1; write(ME, kept); } plan(); };
  async function send(quick) {
    for (let k = 0; k < 4 && on() && !hold; k++) {
      const n = changed, body = JSON.parse(JSON.stringify({ rev: kept.rev, save: shared(G.save) })); last = Date.now();
      try { const j = await ask('/save', body, quick && JSON.stringify(body).length < 60000 ? { keepalive: true } : {}); kept.rev = j.rev; kept.base = baseOf(body.save); if (n === changed) delete kept.dirty; write(ME, kept); draw(); return true; }
      catch (x) {
        if (x.status === 409 && obj(x.j)) { if (obj(x.j.save)) { const next = baseOf(x.j.save); combine(G.save, x.j.save, kept.base); kept.base = next; G.changed(); } kept.rev = x.j.rev; write(ME, kept); write(KEY, G.save); continue; }
        if (x.status === 401) { kept.out = 1; write(ME, kept); G.toast('Sign in again to keep saving your progress', 5); draw(); G.event(); } else { draw(); setTimeout(plan, 30000); } return false;
      }
    } return false;
  }
  const push = async quick => { while (sending) await sending; if (!on() || !kept.dirty || hold) return !kept?.dirty; sending = send(quick); try { return await sending; } finally { sending = null; } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) push(true); });
  const again = () => { hold = true; location.reload(); };

  // ---------- the panel
  const FORMS = { claim: ['Save your progress', 'Claim username', 'Claim a username and choose a password. Your lap times, tuned cars, money and records stay with it on every device.', 'new-password'], enter: ['Sign in', 'Sign in', 'Your lap times, tuned cars, money and records come to this device.', 'current-password'] };
  function draw() {
    const me = M.name; $('tMe').textContent = me || (innerWidth < 560 || document.body.classList.contains('phone') ? 'Username' : 'Save your progress'); $('mMe').firstChild.data = me ? `Username: ${me}` : 'Save your progress'; $('evKeep').hidden = off || !!me; $('evName').readOnly = !!me; if (me) $('evName').value = me;
    $('meF').hidden = !!me; $('meIn').hidden = !me; $('meM').textContent = note;
    if (me) { $('meT').textContent = me; $('meS').textContent = kept.dirty ? 'Your progress is saved here and goes to your username in a moment.' : 'Your progress is saved with your username. Sign in with it on any device.'; $('mePass').hidden = more !== 'pass'; $('meDel').hidden = more !== 'del'; }
    else { const [t, b, s, auto] = FORMS[mode]; $('meT').textContent = t; $('meGo').textContent = b; $('meS').textContent = kept?.out && mode === 'enter' ? `You were signed out. Sign in as ${kept.name} to go on where you were.` : s; $('mePw').autocomplete = auto; $('meHint').textContent = mode === 'claim' ? 'At least 8 characters. Write it down: there is no email to get it back. Your username, car and best lap at Achna are shown to everybody on the board.' : ''; $('meSwap').textContent = mode === 'claim' ? 'I already have a username' : 'I have no username yet'; }
    for (const b of document.querySelectorAll('#meP button:not(.x)')) b.disabled = busy;
  }
  M.open = () => { note = more = ''; mode = kept?.out ? 'enter' : 'claim'; $('meName').value ||= kept?.name || G.save.name || ''; G.openPanel('meP'); draw(); };
  const work = async f => { if (busy) return; busy = true; note = ''; draw(); try { await f(); } catch (x) { note = x.status ? x.message : 'No connection. Try again.'; } busy = false; draw(); };
  $('meShow').onclick = () => { const i = $('mePw'), t = i.type === 'password'; i.type = t ? 'text' : 'password'; $('meShow').textContent = t ? 'Hide' : 'Show'; $('meShow').setAttribute('aria-pressed', t); };
  $('meSwap').onclick = () => { mode = mode === 'claim' ? 'enter' : 'claim'; note = ''; draw(); };
  $('meF').onsubmit = e => {
    e.preventDefault(); const name = $('meName').value, pass = $('mePw').value; if (!name.trim()) { note = 'Type a username first.'; draw(); return $('meName').focus(); } if (mode === 'claim' && [...pass].length < 8) { note = 'The password needs at least 8 characters.'; draw(); return $('mePw').focus(); }
    work(async () => {
      if (mode === 'claim') {
        const n = changed, first = baseOf(G.save), j = await ask('/claim', { name, pass, save: shared(G.save) }); kept = { name: j.name, rev: j.rev, base: first, ...(n === changed ? {} : { dirty: 1 }) }; write(ME, kept); write(GUEST, null); G.save.name = j.name; for (const i of ['netName', 'menuName']) $(i).value = j.name; $('mePw').value = ''; G.store(); G.toast(`${j.name} is yours`, 4); G.event(); return;
      }
      const j = await ask('/enter', { name, pass }), mine = kept?.out && kept.name === j.name; write(KEY, G.save); if (!mine) { write(GUEST, read(KEY)); kept = {}; } if (!obj(j.save)) j.save = {}; j.save.name = j.name; take(j); again();       // everything in the game was built from the old copy, so the page loads once more
    });
  };
  $('meOut').onclick = () => work(async () => {
    G.store(); if (!await push()) throw Object.assign(new Error('Your last progress has not reached the server yet. Try again in a moment.'), { status: 1 }); await ask('/leave', {}); hold = true; write(KEY, { ...(read(GUEST) || {}), ...own(G.save) }); write(GUEST, null); write(ME, null); again();
  });
  $('mePassB').onclick = () => { more = more === 'pass' ? '' : 'pass'; note = ''; draw(); }; $('meDelB').onclick = () => { more = more === 'del' ? '' : 'del'; note = ''; draw(); };
  $('mePass').onsubmit = e => { e.preventDefault(); work(async () => { await ask('/password', { pass: $('meOld').value, next: $('meNew').value }); $('meOld').value = $('meNew').value = ''; more = ''; note = 'Your new password is set. Other devices have to sign in again.'; }); };
  $('meDel').onsubmit = e => { e.preventDefault(); work(async () => { await ask('/delete', { pass: $('meSure').value }); $('meSure').value = ''; kept = null; more = ''; mode = 'claim'; write(ME, null); note = 'Your username and its laps are deleted. The progress on this device is still here.'; G.event(); }); };
  $('tMe').onclick = $('evKeep').onclick = M.open; $('mMe').onclick = M.open;
  available().then(l => { if (!l?.list || G.watching) return; off = false; $('tMe').hidden = $('mMe').hidden = false; draw(); if (kept?.dirty) plan(); }); return M;
}
