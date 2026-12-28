// Plays a lap on a map of the track, with its speed and the pedals. The trace comes in the form of telemetry.js in the game's folder: one list for each column, each number as the difference to the one before.
// Loaded before admin.js, which calls showLap(). "Watch in 3D" opens the same lap in the game itself (replay.js there).
const showLap = (() => {
  const $ = i => document.getElementById(i), COLS = ['t', 'x', 'z', 'th', 'wx', 'wz', 'steer', 'gas', 'brake', 'bits', 'gear', 'rpm'], BY = [1000, 100, 100, 1000, 100, 100, 1000, 100, 100, 1, 1, .1], INK = '#13223c', SOFT = '#5a6780', LINE = '#dfe3ea', BLUE = '#0b46b8', PINK = '#e0357c';
  const clock = ms => `${Math.floor(ms / 6e4)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}.${String(Math.floor(ms % 1000)).padStart(3, '0')}`; let L = null, T = null, t = 0, end = 0, on = false, last = 0, asked = 0, base = null, top = 100;
  function read(j) {
    const o = {}; if (j.c) COLS.forEach((k, i) => { let v = 0; o[k] = j.c[i].map(d => (v += d) / BY[i]); });
    else { o.t = j.w.map(p => p[0]); o.x = j.w.map(p => p[1]); o.z = j.w.map(p => p[2]); const n = o.t.length, d = (a, i) => { const p = Math.max(0, i - 1), q = Math.min(n - 1, i + 1); return (a[q] - a[p]) / Math.max(.001, o.t[q] - o.t[p]); }; o.wx = o.x.map((_, i) => d(o.x, i)); o.wz = o.z.map((_, i) => d(o.z, i)); o.th = o.wx.map((v, i) => Math.atan2(-v, -o.wz[i])); }
    o.kmh = o.wx.map((v, i) => Math.hypot(v, o.wz[i]) * 3.6); return o;
  }
  const at = s => { let a = 0, b = T.t.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (T.t[m] <= s) a = m; else b = m; } const u = Math.max(0, Math.min(1, (s - T.t[a]) / (T.t[b] - T.t[a]))); return { i: u < .5 ? a : b, v: k => T[k][a] + (T[k][b] - T[k][a]) * u }; };
  const fit = c => { const r = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight; if (c.width !== Math.round(w * r) || c.height !== Math.round(h * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r); base = null; } const g = c.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h); return [g, w, h]; };
  function map() {
    const [g, w, h] = fit($('lapM')), P = L.line.p; if (!base) { const X = P.map(p => p[0]), Z = P.map(p => p[1]), x0 = Math.min(...X), z0 = Math.min(...Z), W = Math.max(...X) - x0, H = Math.max(...Z) - z0, k = Math.min((w - 32) / W, (h - 32) / H); base = { k, x: (w - W * k) / 2 - x0 * k, z: (h - H * k) / 2 - z0 * k }; }
    const { k, x, z } = base, path = L => { g.beginPath(); L.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0] * k + x, p[1] * k + z)); }; g.lineJoin = g.lineCap = 'round';
    path([...P, P[0]]); g.strokeStyle = '#98a3b5'; g.lineWidth = L.line.half * 2 * k + 2; g.stroke(); g.strokeStyle = '#e8edf6'; g.lineWidth = L.line.half * 2 * k; g.stroke();
    L.line.gates.forEach(([a, b, tx, tz], i) => { const q = L.line.half, o = i ? 1 : -1; g.strokeStyle = INK; g.lineWidth = i ? 1.5 : 3; path([[a - tz * q, b + tx * q], [a + tz * q, b - tx * q]]); g.stroke(); g.fillStyle = SOFT; g.font = '500 13px Saira,Verdana,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i ? `S${i + 1}` : 'Start', (a - tz * q * o) * k + x - tz * o * 22, (b + tx * q * o) * k + z + tx * o * 14); });
    const n = at(t).i, W = T.t.map((_, i) => [T.x[i], T.z[i]]); g.lineWidth = 2; g.strokeStyle = '#0b46b855'; path(W); g.stroke(); g.strokeStyle = BLUE; path(W.slice(0, n + 1)); g.stroke();
    const q = at(t); g.save(); g.translate(q.v('x') * k + x, q.v('z') * k + z); g.rotate(-T.th[q.i]); g.beginPath(); g.moveTo(0, -11); g.lineTo(8, 8); g.lineTo(0, 4); g.lineTo(-8, 8); g.closePath(); g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = PINK; g.fill(); g.restore();
  }
  function graph() {
    const [g, w, h] = fit($('lapG')), l = 34, r = 8, X = s => l + s / end * (w - l - r), full = !!L.c, hs = full ? h - 68 : h - 22, Y = v => 8 + (hs - 8) * (1 - v / top); g.font = '500 13px Saira,Verdana,sans-serif'; g.textBaseline = 'middle';
    g.textAlign = 'right'; g.lineWidth = 1; for (let v = 0; v <= top; v += top / 2) { g.strokeStyle = LINE; g.beginPath(); g.moveTo(l, Y(v)); g.lineTo(w - r, Y(v)); g.stroke(); g.fillStyle = SOFT; g.fillText(v, l - 6, Y(v)); }
    g.strokeStyle = BLUE; g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath(); T.kmh.forEach((v, i) => g[i ? 'lineTo' : 'moveTo'](X(T.t[i]), Y(v))); g.stroke();
    if (full) [['gas', 'Gas', BLUE], ['brake', 'Br.', PINK]].forEach(([k, n, c], j) => { const y = hs + 28 + j * 20; g.fillStyle = SOFT; g.fillText(n, l - 6, y - 6); g.fillStyle = c; g.beginPath(); g.moveTo(X(0), y); T[k].forEach((v, i) => { g.lineTo(X(T.t[i]), y - v * 14); }); g.lineTo(X(T.t.at(-1)), y); g.closePath(); g.fill(); });
    let a = 0; g.setLineDash([3, 4]); g.strokeStyle = '#98a3b5'; g.lineWidth = 1; for (const s of L.s.slice(0, 2)) { a += s / 1000; g.beginPath(); g.moveTo(X(a), 8); g.lineTo(X(a), hs); g.stroke(); } g.setLineDash([]);
    g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(t), 4); g.lineTo(X(t), h - 4); g.stroke(); g.fillStyle = PINK; g.beginPath(); g.arc(X(t), Y(at(t).v('kmh')), 5, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
  }
  function draw() {
    if (!T || !$('lapP').open) return; map(); graph(); const q = at(t), i = q.i; $('lapT').textContent = clock(t * 1000); $('lapN').textContent = [`${Math.round(q.v('kmh'))} km/h`, ...(L.c ? [`gear ${T.gear[i] < 0 ? 'R' : T.gear[i] + 1}`, `${num(Math.round(T.rpm[i]))} rpm`, `gas ${Math.round(T.gas[i] * 100)} %`, `brake ${Math.round(T.brake[i] * 100)} %`] : [])].join(' · '); $('lapGo').textContent = on ? 'Pause' : t >= end ? 'Again' : 'Play'; $('lapR').value = t;
  }
  const run = now => { if (!on || !$('lapP').open) return; t = Math.min(end, t + Math.min(.1, (now - last) / 1000) * $('lapS').value); last = now; if (t >= end) on = false; draw(); if (on) requestAnimationFrame(run); }, go = v => { on = v; last = performance.now(); if (on) requestAnimationFrame(run); draw(); }, seek = s => { t = Math.max(0, Math.min(end, s)); draw(); };
  $('lapGo').onclick = () => { if (t >= end) t = 0; go(!on); }; $('lapR').oninput = e => { on = false; seek(+e.target.value); }; $('lapX').onclick = () => $('lapP').close(); $('lapP').onclose = () => { on = false; T = null; }; $('lapP').onclick = e => { if (e.target === $('lapP')) $('lapP').close(); }; addEventListener('resize', draw);
  { const c = $('lapG'), to = e => { const b = c.getBoundingClientRect(); on = false; seek((e.clientX - b.left - 34) / (b.width - 42) * end); }; c.onpointerdown = e => { c.setPointerCapture(e.pointerId); to(e); }; c.onpointermove = e => { if (c.hasPointerCapture(e.pointerId)) to(e); }; }
  return async id => {
    const n = ++asked, r = await fetch('/admin/race/trace?id=' + id).catch(() => 0); if (n !== asked) return; if (!r?.ok) { $('raceE').textContent = r ? (await r.json().catch(() => ({}))).error || 'That did not work.' : 'No connection. Try again.'; return; }
    $('raceE').textContent = ''; L = await r.json(); T = read(L); t = 0; end = L.ms / 1000; base = null; top = Math.ceil(Math.max(...T.kmh) / 50) * 50; $('lapH').textContent = `${L.name}, ${lapT(L.ms)}`; $('lapC').textContent = `${car(L.car)}. ${L.parts}. ${full(L.at)}. Sectors ${L.s.map(v => (v / 1000).toFixed(3)).join(', ')}`; $('lapW').hidden = L.whole; $('lapR').max = end; $('lap3').href = '/?replay=' + L.id; $('lapP').showModal(); go(true);
  };
})();
