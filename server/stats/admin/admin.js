const $ = i => document.getElementById(i), el = (t, x, c) => { const e = document.createElement(t); if (x !== undefined) e.textContent = x; if (c) e.className = c; return e; };
const CARS = { sti: 'Subaru WRX STI', cayman: 'Porsche Cayman', s2000: 'Honda S2000', mx5: 'Mazda MX-5', colt: 'Mitsubishi Colt', prado: 'Land Cruiser Prado', note: 'Nissan Note', evo: 'Lancer Evo VI', gc8: 'Impreza 22B', wagon: 'WRX Wagon', golfr: 'Golf R', hilux: 'Toyota Hilux' }, car = k => CARS[k] || k || '';
const num = n => n.toLocaleString('en-GB'), dur = s => s < 60 ? `${s} s` : s < 3600 ? `${Math.round(s / 60)} min` : s < 36e4 ? `${Math.floor(s / 3600)} h ${Math.floor(s % 3600 / 60)} min` : `${num(Math.round(s / 3600))} h`, many = (n, w) => `${num(n)} ${w}${n === 1 ? '' : 's'}`;
const D = d => new Date(d + 'T12:00'), day = d => D(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), when = t => { const d = new Date(t), h = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === new Date().toDateString() ? `today ${h}` : `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} ${h}`; };
let days = 7, all = false, last = null, asked = 0;
const post = (u, b) => fetch(u, { method: 'POST', body: JSON.stringify(b || {}) });
// a table: heads as [name, right-aligned, only on wide screens]; a cell is text or an element
function table(at, heads, rows, none = 'Nothing yet') {
  const box = $(at); box.replaceChildren(); if (!rows.length) return box.append(el('p', none, 'small')); const t = el('table'), h = el('tr'), cls = i => [heads[i][1] && 'r', heads[i][2] && 'wide'].filter(Boolean).join(' '); heads.forEach((x, i) => h.append(el('th', x[0], cls(i)))); const th = el('thead'), tb = el('tbody'); th.append(h);
  for (const r of rows) { const tr = el('tr'); r.forEach((c, i) => { const d = el('td', undefined, cls(i)); d.append(c); tr.append(d); }); tb.append(tr); } t.append(th, tb); const s = el('div', undefined, 'scroll'); s.append(t); box.append(s);
}
// a long list starts with ten rows
const opened = new Set(), long = (at, heads, rows, none) => { table(at, heads, opened.has(at) ? rows : rows.slice(0, 10), none); if (rows.length > 10) { const b = el('button', opened.has(at) ? 'Show fewer' : `Show ${rows.length}`, 'more'); b.onclick = () => { opened.has(at) ? opened.delete(at) : opened.add(at); long(at, heads, rows, none); }; $(at).append(b); } };
function chart(d) {
  const month = days === 365; let L = d.days; if (month) { const m = new Map(); for (const r of L) { const k = r[0].slice(0, 7), o = m.get(k) || [k + '-01', 0, 0, 0, 0]; for (const i of [1, 2, 3, 4]) o[i] += r[i]; m.set(k, o); } L = [...m.values()]; }
  const name = r => month ? D(r[0]).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : D(r[0]).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); $('ch').textContent = month ? 'Visits per month' : 'Visits per day';
  const top = Math.max(4, ...L.map(r => r[1])), p = 10 ** Math.floor(Math.log10(top / 4)), step = Math.max(1, [1, 2, 5, 10].map(k => k * p).find(k => k * 4 >= top)), max = step * 4, plot = el('div', undefined, 'plot'), bars = el('div', undefined, 'bars'), ticks = el('div', undefined, 'ticks'), every = Math.ceil(L.length / (innerWidth < 640 ? 5 : 10));
  for (const k of [1, 2, 3, 4]) { const g = el('div', undefined, 'grid'); g.style.bottom = k * 25 + '%'; g.append(el('span', num(k * step))); plot.append(g); }
  L.forEach((r, i) => {
    const b = el('button'), txt = `${name(r)}\n${many(r[1], 'visit')}, ${r[2]} started driving\n${dur(r[3])} played`; b.setAttribute('aria-label', txt.replaceAll('\n', ', '));
    for (const [n, c] of [[r[1] - r[2], 'b'], [r[2], 'a']]) if (n) { const x = el('i', undefined, c); x.style.height = `calc(${n / max * 100}% - ${c === 'b' && r[2] ? 2 : 0}px)`; x.style.minHeight = '2px'; b.append(x); }
    const show = () => { const T = $('tip'), q = b.getBoundingClientRect(); T.textContent = txt; T.hidden = false; T.style.left = Math.max(8, Math.min(innerWidth - T.offsetWidth - 8, q.left + q.width / 2 - T.offsetWidth / 2)) + 'px'; T.style.top = Math.max(8, q.top - T.offsetHeight + 20) + 'px'; }, hide = () => { $('tip').hidden = true; };
    b.onpointerenter = b.onfocus = b.onclick = show; b.onpointerleave = b.onblur = hide; bars.append(b); ticks.append(el('span', i % every ? '' : month ? D(r[0]).toLocaleDateString('en-GB', { month: 'short' }) : day(r[0])));
  });
  plot.append(bars); $('chart').replaceChildren(plot, ticks); table('days', [[month ? 'Month' : 'Day'], ['Visits', 1], ['Drove', 1], ['Time', 1]], [...L].reverse().map(r => [name(r), num(r[1]), num(r[2]), dur(r[3])]));
}
function places(d) {
  const f = $('find').value.trim().toLowerCase(), L = d.places.filter(r => r[0].toLowerCase().includes(f)); table('places', [['Business'], ['Passed', 1], ['Stopped', 1], ['Went in', 1]], (all || f ? L.slice(0, 300) : L.slice(0, 10)).map(r => [r[0], num(r[1]), num(r[2]), num(r[3])]), f ? 'No visit has passed a business with that name in this period.' : undefined);
  if (!f && L.length > 10) { const b = el('button', all ? 'Show the top 10' : `Show all ${num(L.length)}`, 'more'); b.onclick = () => { all = !all; places(d); }; $('places').append(b); }
}
const list = (at, L, h, f = x => x) => { const n = L.reduce((s, r) => s + r[1], 0); table(at, [[h], ['Visits', 1], ['Share', 1]], L.slice(0, 12).map(r => [f(r[0]), num(r[1]), Math.round(r[1] / n * 100) + ' %'])); };
const more = r => [r.drove ? car(r.car) : 'did not drive', r.friends ? 'with friends' : ''].filter(Boolean).join(', '), cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';
const open = no => { const b = el('button', `#${no}`); b.onclick = () => person(no); return b; };
function draw(d) {
  last = d; const pc = d.visits ? Math.round(d.drove / d.visits * 100) : 0;
  $('tiles').replaceChildren(...[[num(d.visits), 'visits'], [`${pc} %`, `started driving (${num(d.drove)})`], [dur(d.median), 'typical visit'], [num(d.now), 'on the site now'], [dur(d.secs), 'played in total'], [num(d.friends), 'visits with friends'], [num(d.known), 'players who accepted cookies'], [num(d.back), 'of them came back another day']].map(([b, s]) => { const x = el('div'); x.append(el('b', b), el('span', s)); return x; }));
  chart(d); places(d); table('quests', [['Quest'], ['Started', 1], ['Finished', 1]], d.quests.map(([t, w, s, f]) => { const x = el('span', t); x.append(el('small', w)); return [x, num(s), num(f)]; }));
  list('where', d.where, 'Place'); list('src', d.src, 'From'); list('dev', d.dev, 'Device', cap); list('cars', d.cars, 'Car', car);
  long('players', [['Player'], ['Place', 0, 1], ['Last visit'], ['Visits', 1], ['Time', 1]], d.players.map(p => { const x = el('div'); x.append(open(p.no), el('small', p.note || cap(p.dev))); return [x, p.place, when(p.seen), num(p.n), dur(p.secs)]; }), 'No player has accepted cookies in this period.');
  long('latest', [['When'], ['Place'], ['Length', 1], ['What', 0, 1], ['Device', 0, 1], ['From', 0, 1]], d.latest.map(r => { const w = el('div', when(r.start)); if (r.no) w.append(document.createElement('br'), open(r.no)); return [w, r.place, dur(r.secs), more(r), `${cap(r.dev)}${r.app ? ` (${r.app})` : ''}`, r.src || 'Direct']; }));
  $('me').checked = d.skipped; $('ever').textContent = d.ever.since ? `Since ${D(d.ever.since).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}: ${many(d.ever.visits, 'visit')} and ${dur(d.ever.secs)} of play. Single visits are deleted after 12 months.` : 'Counting starts with the next visit.';
}
async function person(no) {
  const r = await fetch('/admin/player?no=' + no).catch(() => 0); if (r?.status === 401) return load(); if (!r?.ok) { $('fail').textContent = 'That player could not be loaded.'; return; } const p = await r.json(), B = $('whoB'), t = el('textarea'), l = el('label', 'Your note'), ul = el('ul'), a = el('div', undefined, 'acts'), s = el('button', 'Save note'), x = el('button', 'Close', 'more'); x.style.marginTop = 0; x.autofocus = true; t.value = p.note; t.maxLength = 200; t.id = 'note'; l.htmlFor = 'note';
  s.onclick = async () => { const o = await post('/admin/note', { no, note: t.value }).catch(() => 0); s.textContent = o?.ok ? 'Saved' : 'Not saved, try again'; if (o?.ok) load(); }; t.oninput = () => { s.textContent = 'Save note'; }; x.onclick = () => $('who').close();
  const did = { stopped: 'stopped at', entered: 'went into', started: 'started', finished: 'finished' };
  for (const v of p.visits) { const li = el('li'); li.append(el('b', `${when(v.start)}, ${dur(v.secs)}`), el('div', [v.place, cap(v.dev) + (v.app ? ` (${v.app})` : ''), more(v), v.src && `from ${v.src}`].filter(Boolean).join(' · '))); if (v.did.length) li.append(el('div', cap(v.did.map(e => `${did[e.kind]} ${e.what}`).join(', ')), 'did')); ul.append(li); }
  a.append(s, x); B.replaceChildren(el('h2', `Player #${p.no}`), el('p', `First seen ${when(p.first)}. ${many(p.visits.length, 'visit')}${p.visits.length === 100 ? ' shown' : ''}.`, 'small'), l, t, a, ul); $('who').showModal();
}
// ---------- the event for the fastest lap: every lap is on the board at once, and here it can be taken off
let race = null, editing = 0, shownEvent = 0;
const lapT = ms => `${Math.floor(ms / 6e4)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`, full = t => new Date(t).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }), local = t => new Date(t - new Date(t).getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
async function raceDo(b) { const r = await post('/admin/race', b).catch(() => 0); $('raceE').textContent = r?.ok ? '' : r ? (await r.json().catch(() => ({}))).error || 'That did not work.' : 'No connection. Try again.'; await loadRace(); return !!r?.ok; }
async function loadRace() { const r = await fetch('/admin/race' + (shownEvent ? '?event=' + shownEvent : '')).catch(() => 0); if (r?.ok) { race = await r.json(); drawRace(); } }
function drawRace() {
  const { events, now, laps, off } = race, e = events.find(q => q.id === race.event), on = e && now >= e.start && now < e.stop, flags = laps.filter(l => l.flags.length).length;
  $('raceS').textContent = !e ? 'There is no event yet.' : `${e.title}: ${on ? 'running' : now < e.start ? 'not started yet' : 'over'}, ${full(e.start)} to ${full(e.stop)}. ${many(laps.length, 'player')} on the board${flags ? `, ${flags} with a flag` : ''}.`; $('raceEdit').hidden = !e; $('raceEnd').hidden = !on; $('raceH').hidden = !e;
  $('racePick').hidden = events.length < 2; $('racePick').replaceChildren(...events.map(q => new Option(`${q.title}, ${day(new Date(q.start).toISOString().slice(0, 10))}`, q.id, false, q.id === race.event)));
  const act = (t, b) => { const x = el('button', t); x.onclick = () => raceDo(b); return x; }, who = l => { const d = el('div'); d.append(l.name, el('small', `Player ${l.racer}`)); return d; }, what = l => { const d = el('div', car(l.car)); d.append(el('small', l.parts)); for (const f of l.flags) d.append(el('span', f, 'flag')); return d; };
  if (e) long('raceL', [['', 1], ['Time', 1], ['Player'], ['Car and upgrades'], ['Driven', 0, 1], ['']], laps.map((l, i) => { const a = el('div'); a.append(act('Revoke', { do: 'revoke', id: l.id, on: true }), act('Block player', { do: 'block', id: l.racer, on: true })); return [i + 1, lapT(l.ms), who(l), what(l), when(l.at), a]; }), 'Nobody has driven a lap yet.'); else $('raceL').replaceChildren();
  $('raceG').replaceChildren(); if (off.length) { const box = el('div'); box.id = 'raceO'; $('raceG').append(el('h3', 'Taken off the board'), box); table('raceO', [['Time', 1], ['Player'], ['Car and upgrades'], ['']], off.map(l => [lapT(l.ms), who(l), what(l), l.blocked ? act('Unblock player', { do: 'block', id: l.racer, on: false }) : act('Put back', { do: 'revoke', id: l.id, on: false })])); }
}
const raceForm = e => { editing = e?.id || 0; $('raceF').hidden = false; $('raceT').value = e?.title || 'Fastest lap in Paphos'; $('raceA').value = local(e?.start || Date.now()); $('raceD').value = e ? Math.max(1, Math.round((e.stop - e.start) / 864e5)) : 5; $('raceOk').textContent = e ? 'Save' : 'Create the event'; $('raceT').focus(); };
$('raceNew').onclick = () => raceForm(); $('raceEdit').onclick = () => raceForm(race.events.find(q => q.id === race.event)); $('raceNo').onclick = () => { $('raceF').hidden = true; }; $('racePick').onchange = e => { shownEvent = +e.target.value; loadRace(); };
$('raceF').onsubmit = async e => { e.preventDefault(); if (await raceDo({ do: 'event', id: editing, title: $('raceT').value, start: new Date($('raceA').value).getTime(), days: +$('raceD').value })) $('raceF').hidden = true; };
{ let sure = 0; $('raceEnd').onclick = async () => { if (!sure) { sure = 1; $('raceEnd').textContent = 'Press again to end it'; setTimeout(() => { sure = 0; $('raceEnd').textContent = 'End it now'; }, 4000); return; } sure = 0; await raceDo({ do: 'end', id: race.event }); }; }

async function load() {
  const n = ++asked; for (const b of $('range').children) b.setAttribute('aria-pressed', +b.dataset.d === days); const r = await fetch('/admin/data?days=' + days).catch(() => 0); if (n !== asked) return;
  if (r?.status === 401) { $('app').hidden = $('out').hidden = true; $('in').hidden = false; if ($('who').open) $('who').close(); $('pw').focus(); return; } $('in').hidden = true; $('app').hidden = $('out').hidden = false; $('fail').textContent = r?.ok ? '' : 'The numbers could not be loaded. Trying again in a minute.'; if (r?.ok) { draw(await r.json()); loadRace(); }
}
$('f').onsubmit = async e => { e.preventDefault(); $('err').textContent = ''; const r = await post('/admin/login', { password: $('pw').value }).catch(() => 0); if (r?.ok) { $('pw').value = ''; load(); } else $('err').textContent = r ? (await r.json().catch(() => ({}))).error || 'That did not work.' : 'No connection. Try again.'; };
$('range').onclick = e => { if (e.target.dataset.d) { days = +e.target.dataset.d; load(); } }; $('find').oninput = () => last && places(last); $('out').onclick = async () => { await post('/admin/logout'); load(); }; $('me').onchange = async e => { const r = await post('/admin/me', { count: !e.target.checked }).catch(() => 0); if (!r?.ok) e.target.checked = !e.target.checked; };
$('who').onclick = e => { if (e.target === $('who')) $('who').close(); }; addEventListener('resize', () => last && !$('app').hidden && chart(last)); setInterval(() => { if (!document.hidden && !$('app').hidden && !$('who').open && !document.activeElement?.closest('.bars')) load(); }, 60000); load();
