// lean.js saves work for each picture and must not change one: the same moment is drawn with it and without it in five places. And going through a door must not need new shaders, which stop the game for seconds. node tests/lean.js
(async () => {
  const { b, g } = await require('./lib')({ viewport: { width: 640, height: 360 } }); let bad = 0; const ok = (n, v, x = '') => { console.log(v ? 'ok  ' : 'BAD ', n, x); if (!v) bad++; };
  await g.evaluate(() => { document.getElementById('start').click(); game.save.q = 'high'; for (let i = 0; i < 20; i++) game.tick(1 / 60); });
  for (const [name, x, z, time] of [['harbour', -690, 1080, 'day'], ['old town', 405.9, -890, 'day'], ['Kings Avenue', -503, 40, 'night'], ['highway', 3174, -1622, 'day'], ['Konia', 3522, -2094, 'sunset']]) {
    const r = await g.evaluate(([x, z, time]) => {
      const G = game, c = G.renderer.domElement, o = document.createElement('canvas'); o.width = c.width; o.height = c.height; const q = o.getContext('2d', { willReadFrequently: true });
      G.setTime(time); G.jump(x, z); for (let i = 0; i < 30; i++) G.tick(1 / 60); const pic = on => { G.lean.on = on; for (let i = 0; i < 2; i++) G.render(0); q.drawImage(c, 0, 0); return q.getImageData(0, 0, o.width, o.height).data; };
      for (let i = 0; i < (name === 'harbour' ? 40 : 12); i++) G.render(.25);   // the picture fades in after Drive, over about 30 pictures
      const A = pic(false), again = pic(false), B = pic(true); let n = 0, noise = 0, lit = 0; const far = (a, b, i) => Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24;
      for (let i = 0; i < A.length; i += 4) { if (far(A, B, i)) n++; if (far(A, again, i)) noise++; if (A[i] + A[i + 1] + A[i + 2] > 30) lit++; } return { n, noise, lit: lit / (A.length / 4), all: A.length / 4 };
    }, [x, z, time]);
    ok(name, r.lit > .2 && r.n - r.noise < r.all * .0005, `${r.n} of ${r.all} pixels differ, ${r.noise} without any change`);
  }
  const d = await g.evaluate(() => { const G = game, T = n => { for (let i = 0; i < n; i++) G.tick(1 / 60); }, P = () => G.renderer.info.programs.length; G.setTime('day'); G.jump(G.shop.x, G.shop.z); G.press('KeyF'); G.foot.x = G.shop.x; G.foot.z = G.shop.z; T(3); G.render(.016); const had = P(), a = G.useAction(); a[1](); T(3); G.render(.016); return [G.inside, P() - had]; });
  ok('into the bakery without new shaders', d[0] && d[1] < 3, d[1] + ' new'); console.log(bad ? bad + ' bad' : 'all good'); await b.close(); process.exit(bad ? 1 : 0);
})();
