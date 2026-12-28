// The event for the fastest lap on the circuit, with a board for everybody. Only our own server has it (server/stats/race.js); without one nothing of it shows.
// After you take part every clean lap on the circuit is sent with the car, its parts, the path you drove and the full trace for a replay (telemetry.js). The server decides what counts: nothing here is trusted.
import { available, cleanName } from './net.js';
import { lapTime } from './circuit.js';
import { pack } from './telemetry.js';
const $ = i => document.getElementById(i), el = (t, x, c) => { const e = document.createElement(t); if (x !== undefined) e.textContent = x; if (c) e.className = c; return e; };
const span = ms => { const m = Math.max(1, Math.ceil(ms / 6e4)), d = Math.floor(m / 1440), h = Math.floor(m / 60) % 24, n = (v, w) => `${v} ${w}${v === 1 ? '' : 's'}`; return d ? n(d, 'day') + (h ? ' ' + n(h, 'hour') : '') : h ? n(h, 'hour') + (m % 60 && h < 3 ? ' ' + n(m % 60, 'minute') : '') : n(m, 'minute'); };
const th = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'), whole = Math.round;

// G: save, store, toast, names(kind), tune(car), looks() (paint and driver), openP(), openPanel, closeP, user() (the claimed username, if there is one), drive() (to the start line), start() (leave the start screen)
export function makeEvent(G) {
  let S = null, off = 0, told = false, note = '', page = 1, find = '', asked = 0, lead = []; const M = { get state() { return S; } }, clock = () => Date.now() + off;                       // off: how far this computer's clock is from the server's
  const phase = () => !S?.event ? '' : clock() < S.event.start ? 'soon' : clock() < S.event.stop ? 'on' : 'over', left = () => ({ soon: `Starts in ${span(S.event.start - clock())}`, on: `${span(S.event.stop - clock())} left`, over: 'It is over' })[phase()];
  const ask = async (p, b) => { const r = await fetch('./stats/race' + p, { ...(b ? { method: 'POST', body: JSON.stringify(b) } : {}), signal: AbortSignal.timeout?.(15000) }), j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || 'No answer'), { status: r.status }); return j; };
  const take = j => { S = j; asked++; if (page !== 'me') page = j.page || 1; off = j.now - Date.now(); show(); };
  // page is a number, or 'me' for the one with your own place. An answer that comes after a newer question is dropped
  async function load() { if (document.hidden) return; if (G.openP() !== 'eventP') { page = 1; find = ''; } const n = ++asked; try { const j = await ask(`?page=${page}&find=${encodeURIComponent(find)}`); if (n === asked) take(j); return n === asked - 1; } catch { } }
  const turn = async p => { page = p; if (await load()) { if (page === 'me') page = S.page; const me = p === 'me' && $('evB').querySelector('.me'); (me || $('evQ')).scrollIntoView({ block: me ? 'center' : 'start' }); } };

  // ---------- the start screen and the panel
  function show() {
    const p = phase(); $('tEvent').hidden = !p; if (!p) return; if (S.from === 0 && S.found === S.total) lead = S.top.slice(0, 5); title(p); if (G.openP() === 'eventP') draw();
  }
  const row = l => { const li = el('li', undefined, `${l.me ? 'me' : ''}${l.place === 1 ? ' first' : ''}`); li.append(el('i', l.place), el('b', l.name), el('span', `${G.names(l.car)}${l.tuned ? ', tuned' : ''}`), el('u', lapTime(l.ms / 1000))); return li; };
  // the battle on the start screen: the first five, your own place below them, and the way straight to the start line
  function title(p) {
    const me = S.me, best = S.best, t = best && lapTime(best.ms / 1000); $('tEvL').textContent = left(); $('tEvH').textContent = p === 'over' ? 'The Achna leaderboard' : 'Battle for the Achna leaderboard';
    $('tEvW').textContent = p === 'over' ? best ? `${best.name} won with ${t}` : 'Nobody set a lap' : me?.place === 1 ? `You lead with ${t}. Stay there.` : me?.place ? `You are ${th(me.place)} of ${S.total}, ${((me.ms - best.ms) / 1000).toFixed(3)} s behind ${best.name}` : best ? `${t} to beat, with any car` : p === 'on' ? 'No lap yet. Yours could be the first.' : 'Any car, as many laps as you like.';
    $('tEvF').hidden = p === 'over'; $('tEvN').hidden = !!me || !!G.user(); $('tEvP').hidden = !!me || p === 'over'; $('tEvGo').textContent = p === 'soon' ? 'Practise now' : 'Race now'; if (!$('tEvN').value && document.activeElement !== $('tEvN')) $('tEvN').value = G.save.name || '';
    const L = lead.map(row); if (me?.place > lead.length) { const l = row({ ...me, me: true }); l.children[2].textContent = 'You'; L.push(l); } $('tEvB').replaceChildren(...L); $('tEvC').hidden = !L.length; $('tEvAll').textContent = S.total > 1 ? `See all ${S.total} drivers` : 'See the board';
  }
  function draw() {
    const p = phase(), me = S.me; $('evT').textContent = S.event.title; $('evL').textContent = left(); $('evS').textContent = p === 'over' ? 'These are the results.' : 'Drive the fastest clean lap at Achna Speedway. Any car, any upgrades. Every lap counts, as often as you like, and your best one is on the board.';
    $('evF').hidden = p === 'over'; $('evGo').textContent = me ? 'Drive to the track' : 'Take part'; $('evM').textContent = note || (me ? me.place ? `You are ${th(me.place)} of ${S.total} with ${lapTime(me.ms / 1000)}${me.next ? `, ${((me.next.ms - me.ms) / -1000).toFixed(3)} s behind ${me.next.name}` : ''}` : p === 'on' ? 'You are in. Your next clean lap counts.' : p === 'soon' ? 'You are in. Laps count from the start.' : '' : ''); $('evN').textContent = me ? '' : 'Your name, car and best lap are shown to everybody. We keep your laps and may show a replay of them.'; if (document.activeElement !== $('evName')) $('evName').value = me?.name || G.save.name || '';
    $('evB').replaceChildren(...(S.top.length ? S.top.map(row) : [el('li', find ? 'No player with that name on the board.' : p === 'soon' ? 'The board fills when the event starts.' : 'No lap yet. Yours could be the first.', 'none')]));
    const many = S.total > S.top.length || !!find; $('evQ').hidden = !many; $('evMe').hidden = !me?.place || S.top.some(l => l.me); $('evPg').hidden = S.pages < 2; $('evPrev').disabled = S.page < 2; $('evNext').disabled = S.page >= S.pages; $('evAt').textContent = `${S.from + 1} to ${S.from + S.top.length} of ${S.found}`;
  }
  $('evPrev').onclick = () => turn(S.page - 1); $('evNext').onclick = () => turn(S.page + 1); $('evMe').onclick = () => { find = $('evFind').value = ''; turn('me'); };
  { let t; $('evFind').oninput = () => { clearTimeout(t); t = setTimeout(() => { find = $('evFind').value.trim(); page = 1; load(); }, 250); }; }
  M.look = load; M.open = () => { if (!S?.event) return; note = ''; find = $('evFind').value = ''; page = 1; G.openPanel('eventP'); draw(); load(); };
  $('evF').onsubmit = async e => {
    e.preventDefault(); const name = cleanName($('evName').value), b = $('evGo'); if (!$('evName').value.trim()) { note = 'Type a name first.'; draw(); return $('evName').focus(); } b.disabled = true; note = '';
    try { if (S.me?.name !== name) { take(await ask('/join', { name })); G.save.name = name; G.store(); } G.closeP(); G.drive(); if (phase() === 'soon') G.toast(`Laps count in ${span(S.event.start - clock())}. Until then you can practise`, 5); } catch (x) { note = x.status ? x.message : 'No connection. Try again.'; draw(); } b.disabled = false;
  };
  $('tEvAll').onclick = () => G.start(M.open);
  // Straight to the start line. The game begins within the click, because browsers allow sound only there, and the name is sent meanwhile. If the server doesn't take it, the panel opens and says why
  $('tEvF').onsubmit = e => {
    e.preventDefault(); const typed = G.user() || $('tEvN').value, name = cleanName(typed), fresh = !S.me; if (fresh && !typed.trim()) { $('tEvM').textContent = 'Type a name first. Everybody sees it on the board.'; return $('tEvN').focus(); } $('tEvM').textContent = ''; $('tEvN').blur();
    G.start(async () => {
      G.drive(); const go = () => G.toast(phase() === 'soon' ? `Laps count in ${span(S.event.start - clock())}. Until then you can practise` : 'The lap starts when you cross the line. Stay on the track and it counts', 5); if (!fresh) return go();
      try { take(await ask('/join', { name })); G.save.name = name; G.store(); go(); } catch (x) { M.open(); $('evName').value = typed; note = x.status ? x.message : 'No connection. Try again.'; draw(); }
    });
  };
  // on a wide screen it stands at the top of the column on the right, otherwise between the title and the cars
  { const wide = matchMedia('(min-width:1180px) and (min-height:620px)'), put = () => wide.matches ? $('menu').prepend($('tEvent')) : $('carsT').before($('tEvent')); wide.addEventListener('change', put); put(); }
  // what the Challenges panel shows, or nothing
  M.card = () => { if (!phase()) return null; const best = S.best; return { id: 'event', n: S.event.title, d: phase() === 'over' ? 'The event is over. See who was the fastest.' : 'Who drives the fastest lap at Achna Speedway? Any car, any upgrades, as many laps as you like.', s: left(), best: S.me?.place ? `You are ${th(S.me.place)} of ${S.total}. ${lapTime(best.ms / 1000)} by ${best.name}` : best ? `${lapTime(best.ms / 1000)} by ${best.name}` : 'No lap yet', b: phase() === 'over' ? 'See the results' : S.me ? 'See the board' : 'Take part', f: () => { G.closeP(); M.open(); } }; };
  M.place = () => phase() === 'on' && S.me ? S.me.place ? `${th(S.me.place)} of ${S.total}` : 'Your next lap counts' : '';

  // ---------- laps. The server's own clock runs from the moment you cross the line
  M.started = () => { if (phase() === 'on' && S.me) ask('/start', {}).catch(() => { }); };
  M.lap = async (lap, car) => {
    if (phase() !== 'on' || lap.dirty) return; if (!S.me) { if (!told) { told = true; setTimeout(() => G.toast(`${lapTime(lap.t)} could be on the board of the event. Open Challenges to take part`, 6), 2500); } return; }
    const w = [], P = lap.way; let a = 0, b = 0, c = 0; for (let i = 0; i < P.length; i += 3) { const t = whole(P[i] * 1000), x = whole(P[i + 1] * 100), z = whole(P[i + 2] * 100); w.push(t - a, x - b, z - c); a = t; b = x; c = z; }
    const ms = whole(lap.t * 1000), s1 = whole(lap.s[0] * 1000), s2 = whole(lap.s[1] * 1000), body = { k: lap.k, t: G.tune(car), ms, s: [s1, s2, ms - s1 - s2], w, r: { c: pack(lap.rec), ...G.looks() } };
    for (let k = 0; k < 3; k++) try {
      const r = await ask('/lap', body); if (S?.me) { S.me = r.me; S.total = r.total; } if (r.better) setTimeout(() => G.toast(`${lapTime(ms / 1000)} puts you ${th(r.me.place)} of ${r.total} in the event`, 5), 1500); load(); return;
    } catch (x) { if (x.status) { if (x.status === 401) S.me = null; if (x.status !== 410) G.toast(x.status === 401 ? 'Open Challenges to take part in the event again' : `The event did not take that lap: ${x.message}`, 5); return; } if (k === 2) return G.toast('No connection, so that lap is not on the board', 5); await new Promise(r => setTimeout(r, 1500 * (k + 1))); }
  };
  available().then(l => { if (!l?.list) return; load(); setInterval(load, 30000); document.addEventListener('visibilitychange', load); }); return M;
}
