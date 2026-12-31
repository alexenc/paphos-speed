"""Makes the invented mountain roads of the touge event: python3 art/touge_tracks.py  (needs numpy). Writes touge-<name>.json in the main folder.
A road is a list of straights and bends, written from the bottom up and driven downhill. S: length, grade in %. L, R: angle, radius, grade in %.
p: the middle of the road every 5 m, h: its height, H: the hills around it on a grid of 8 m, village: from which point to which it runs between houses.
up, down: the road goes on past the start and the finish and round a bend, so its ends are never seen. lead, tail: how many points that is."""
import json, math, os, numpy as np
ROADS = {'platres': dict(h0=1050, up=[('S',35,5),('R',80,42,4),('S',110,5)], down=[('S',55,-4),('L',85,45,-4),('S',120,-3)], village=(150, 205), c=[('S',80,4),('L',45,60,5),('S',50,6),('R',172,13,4),('S',95,8),('L',172,13,4),('S',105,8),('R',172,13,4),('S',90,7),('L',110,30,5),('S',70,5),('R',35,90,3),('S',70,2),('L',28,110,2),('S',85,2),('R',50,45,2),('S',95,3),('L',95,20,3),('S',60,6),('R',60,50,6),('S',80,7),('L',170,14,4),('S',110,8),('R',172,13,4),('S',105,8),('L',172,13,4),('S',95,7),('R',85,40,5),('S',110,5)])}
def noise(x, z, s, seed):
    X, Z = x / s, z / s; i, j = np.floor(X), np.floor(Z); u, v = X - i, Z - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v)
    h = lambda a, b: (lambda q: q - np.floor(q))(np.sin(a * 127.1 + b * 311.7 + seed) * 43758.5453)
    return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v - .5
for name, R in ROADS.items():
    x = z = 0.; th = math.pi; h = R['h0']; P = [(0, 0)]; H = [h]; hair = []; n0 = n1 = 0
    for k, c in [(0, c) for c in R['down']] + [(1, c) for c in R['c']] + [(2, c) for c in R['up']]:
        if k == 1 and not n0: P = P[::-1]; H = H[::-1]; n0 = (len(P) - 1) // 10; cut = len(P) - 1 - n0 * 10; P = P[cut:]; H = H[cut:]; x = z = th = 0.; h = R['h0']      # the first piece was drawn downwards from the finish
        if k == 2 and not n1: n1 = len(P) // 10
        i0 = len(P) // 10; bend = c[0] != 'S'; L = math.radians(c[1]) * c[2] if bend else c[1]; m = max(1, round(L / .5)); d = L / m
        for _ in range(m):
            dt = (d / c[2]) * (1 if c[0] == 'R' else -1) if bend else 0; th += dt / 2; x += math.sin(th) * d; z -= math.cos(th) * d; th += dt / 2; h += c[-1] / 100 * d; P.append((x, z)); H.append(h)
        if bend and k == 1 and c[1] >= 140: hair.append((i0 + len(P) // 10) // 2)
    P = np.array(P)[::10]; H = np.array(H)[::10]; w = np.hanning(9); w /= w.sum(); H = np.convolve(np.pad(H, 4, mode='edge'), w, 'valid')
    P = np.c_[[np.convolve(np.pad(P[:, i], 1, mode='edge'), np.ones(3) / 3, 'valid') for i in (0, 1)]].T
    s = 8; x0, z0 = P.min(0) - 300; x1, z1 = P.max(0) + 300; nx = int((x1 - x0) / s) + 1; nz = int((z1 - z0) / s) + 1; gx, gz = np.meshgrid(x0 + np.arange(nx) * s, z0 + np.arange(nz) * s)
    d2 = (gx[..., None] - P[:, 0]) ** 2 + (gz[..., None] - P[:, 1]) ** 2; W = 1 / (d2 + 60) ** 1.6; G = (W * H).sum(-1) / W.sum(-1); dd = np.sqrt(d2.min(-1))
    G += np.clip((dd - 6) / 60, 0, 1) * (noise(gx, gz, 90, 3) * 60 + noise(gx, gz, 37, 8) * 22) + np.clip((dd - 50) / 200, 0, 1) * noise(gx, gz, 260, 5) * 160
    n = len(P) - 1; P = P[::-1]; H = H[::-1]; low = H.min()          # driven downhill; heights count from the lowest point of the road
    o = dict(p=[[round(float(a), 2), round(float(b), 2)] for a, b in P], h=[round(float(v - low), 2) for v in H], sea=round(float(low)), hair=sorted(n - i for i in hair), village=[n - n0 - R['village'][1], n - n0 - R['village'][0]], lead=n - n1, tail=n0, x0=round(float(x0), 2), z0=round(float(z0), 2), s=s, nx=nx, nz=nz, H=[round(float(v - low), 1) for v in G.ravel()])
    f = os.path.join(os.path.dirname(__file__), '..', f'touge-{name}.json'); json.dump(o, open(f, 'w'), separators=(',', ':')); print(name, len(P), 'points', nx, nz, os.path.getsize(f), 'bytes')
