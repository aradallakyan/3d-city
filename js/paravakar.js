/* Vanadzor '93 — Paravakar (Tavush), a region of its own far east of the city (world x = VZ.SX + local x).
   Built 1:1 from the map: every road and every house outline is where OpenStreetMap has it, on the measured ground heights.
   The map names no buildings here, so the school, the village council, the shop and the farm are the largest outlines, by guess;
   aunt Anahit's house, the border post, the stone, the flock and the cross on the hill are placed for the tasks. */
(function () {
  const PI = Math.PI, D = VZ.PAR_DATA, SX = VZ.SX, fbm = VZ.fbm, ss = VZ.ss, clamp = VZ.clamp;
  let seed = 40978;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const rr = (a, b) => a + (b - a) * rnd();
  const pk = (a) => a[Math.floor(rnd() * a.length)];
  const pairs = (a) => { const o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i] / 10, a[i + 1] / 10]); return o; };
  const centre = (p) => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];

  /* ---------- ground: a smooth surface through the measured heights (23 × 31 m apart) ---------- */
  const E = D.dem, BX = (E.dx * E.nx) / 2, BZ = (E.dz * E.ny) / 2; // half the mapped area, about 1555 × 2067 m
  function dem(x, z) {
    const u = clamp((x - E.x0) / E.dx, 0, E.nx - 1.001), v = clamp((z - E.z0) / E.dz, 0, E.ny - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    const H = (c, r) => E.h[Math.min(E.ny - 1, Math.max(0, r)) * E.nx + Math.min(E.nx - 1, Math.max(0, c))] / 10;
    const cr = (p, q, r, s, t) => q + 0.5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - s + t * (3 * (q - r) + s - p)));
    const row = (r) => cr(H(i - 1, r), H(i, r), H(i + 1, r), H(i + 2, r), a);
    return cr(row(j - 1), row(j), row(j + 1), row(j + 2), b);
  }
  /* the reservoir in the south: the heights are perfectly level there (663.0 m), which is how water shows in such data */
  const LAKE = 49, LM = new Uint8Array(E.nx * E.ny);
  for (let j = 60; j < E.ny; j++) for (let i = 0; i < E.nx; i++) {
    const v = E.h[j * E.nx + i]; if (Math.abs(v - LAKE * 10) > 6) continue; let n = 0;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, y = j + b; if (x >= 0 && y < E.ny && x < E.nx && Math.abs(E.h[y * E.nx + x] - v) <= 3) n++; }
    if (n >= 3) LM[j * E.nx + i] = 1;
  }
  const lake = (x, z) => { // 0 on land, 1 well inside the water
    const u = (x - E.x0) / E.dx, v = (z - E.z0) / E.dz, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= E.nx - 1 || j >= E.ny - 1) return 0;
    const a = u - i, b = v - j, k = j * E.nx + i; return (LM[k] * (1 - a) + LM[k + 1] * a) * (1 - b) + (LM[k + E.nx] * (1 - a) + LM[k + E.nx + 1] * a) * b;
  };
  function raw(x, z) {
    const m = lake(x, z);
    let h = dem(x, z) + 0.6 * (fbm(x / 40, z / 40, 2) - 0.5) * (1 - m) - 5 * ss(0.3, 0.9, m);
    const far = ss(60, 1900, Math.max(Math.abs(x) - BX, Math.abs(z) - BZ)); // beyond the mapped area: invented ranges
    if (far > 0) h += Math.pow(far, 1.3) * 280 * (0.5 + 0.7 * (1 - Math.abs(2 * fbm(x / 700 + 2, z / 700 + 5, 4) - 1)));
    return h;
  }
  // a lattice with the very same triangles as the terrain mesh, so roads and walls sit on it exactly
  const HALF = 2100, N = 256, CELL = (2 * HALF) / N, SEG = 304, OUT = 4200, grid = new Float32Array((N + 1) * (N + 1)).fill(NaN);
  const node = (i, j) => { const k = j * (N + 1) + i; return grid[k] === grid[k] ? grid[k] : (grid[k] = raw(i * CELL - HALF, j * CELL - HALF)); };
  const hP = (VZ.heightP = (x, z) => {
    if (Math.abs(x) >= HALF || Math.abs(z) >= HALF) return raw(x, z);
    const u = (x + HALF) / CELL, v = (z + HALF) / CELL, i = Math.min(N - 1, Math.floor(u)), j = Math.min(N - 1, Math.floor(v)), a = u - i, b = v - j;
    const r = node(i + 1, j), d = node(i, j + 1);
    if (a + b < 1) { const o = node(i, j); return o + a * (r - o) + b * (d - o); }
    const e = node(i + 1, j + 1); return e + (1 - a) * (d - e) + (1 - b) * (r - e);
  });
  const warp = (u) => { const k = N / SEG, m = Math.abs(u); return Math.sign(u) * (m <= k + 1e-6 ? (m / k) * HALF : HALF + (OUT - HALF) * Math.pow((m - k) / (1 - k), 1.4)); };
  VZ.PAR = { bx: BX - 30, bz: BZ - 30, ice: (x, z) => (lake(x, z) > 0.45 ? LAKE - 0.3 : -1e9) }; // how far the player may go

  VZ.buildPar = function (c) {
    const { W, scene, put, T, lam } = c, X = (x) => SX + x, col = c.col, { F, FRAME, plinth, shedM } = VZ.xt.town, at = (x, z) => ({ x: X(x), z });
    c.buildTerrain(SX, 0, OUT, SEG, () => false, warp);
    if (!c.IL.sandbag) c.inst('sandbag', c.box(1, 1, 1), lam({ map: T.sidewalk, color: '#b8ab8c', bump: 1.6 }));

    { // the water: one quad for every patch of lake, frozen over in winter
      const pos = [], idx = [], st = 12, y = LAKE - 0.3;
      for (let x = -BX; x < BX; x += st) for (let z = 400; z < BZ; z += st) if (lake(x + st / 2, z + st / 2) > 0.2) { const k = pos.length / 3; pos.push(X(x), y, z, X(x + st), y, z, X(x + st), y, z + st, X(x), y, z + st); idx.push(k, k + 2, k + 1, k, k + 3, k + 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      const me = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#7fa9c2' })); me.receiveShadow = true; scene.add(me);
      let sx = 0, sz = 0; for (let i = 0; i < pos.length; i += 3) { sx += pos[i]; sz += pos[i + 2]; } W.poi.lake = { x: (sx / pos.length) * 3, z: (sz / pos.length) * 3 };
    }

    /* ---------- which ground is taken (2 m cells): 1 road, 2 building or thing ---------- */
    const taken = new Map(), ck = (x, z) => Math.floor(x / 2) * 4096 + Math.floor(z / 2);
    const busy = (x, z, pad = 0) => { if (lake(x, z) > 0.05) return true; for (let a = -pad; a <= pad; a += 2) for (let b = -pad; b <= pad; b += 2) if (taken.has(ck(x + a, z + b))) return true; return false; };
    const hold = (x, z, pad) => { for (let a = -pad; a <= pad; a += 2) for (let b = -pad; b <= pad; b += 2) taken.set(ck(x + a, z + b), 2); };
    const slope = (x, z) => Math.abs(hP(x + 4, z) - hP(x - 4, z)) + Math.abs(hP(x, z + 4) - hP(x, z - 4));
    // free and fairly level ground nearest to a point
    function spot(tx, tz, pad = 6) {
      let best = null;
      for (let r = 0; r < 420; r += 6) {
        if (best && r > best.s) break;
        for (let a = 0; a < (r ? 18 : 1); a++) {
          const x = tx + Math.cos((a * PI) / 9) * r, z = tz + Math.sin((a * PI) / 9) * r; if (Math.abs(x) > BX - 90 || Math.abs(z) > BZ - 90 || busy(x, z, pad)) continue;
          const s = r + slope(x, z) * 45; if (!best || s < best.s) best = { s, x, z };
        }
      }
      return best ? [best.x, best.z] : [tx, tz];
    }

    /* ---------- roads ---------- */
    const strip = { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
    const asph = lam({ map: T.asphalt, roughness: 1, roughnessMap: VZ.wetTex(128, 256), bump: 0.7, ...strip }), dirt = lam({ map: T.ground, color: '#857058', roughness: 0.95, bump: 1.4, ...strip });
    const WIDTH = [7, 6, 4.6, 4, 3.4, 3];
    const resample = (p, st) => { const o = []; for (let i = 0; i < p.length - 1; i++) { const [ax, az] = p[i], [bx, bz] = p[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / st)); for (let k = 0; k < n; k++) o.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]); } o.push(p[p.length - 1]); return o; };
    const dirAt = (p, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    const lengthOf = (p) => p.reduce((s, q, i) => s + (i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);
    function ribbon(pts, w, mat, lift, uw) {
      const P = resample(pts, 5), m = Math.max(2, Math.ceil(w / 2.4) + 1), pos = [], uv = [], idx = []; let len = 0;
      P.forEach((p, i) => {
        const [dx, dz] = dirAt(P, i); if (i) len += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]);
        for (let k = 0; k < m; k++) { const o = (k / (m - 1) - 0.5) * w, x = p[0] - dz * o, z = p[1] + dx * o; pos.push(X(x), hP(x, z) + lift, z); uv.push(uw ? (k / (m - 1)) * (w / uw) : k / (m - 1), len / (uw || 16)); if (i && k) { const v = i * m + k; idx.push(v - m - 1, v - m, v - 1, v - m, v, v - 1); } }
      });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const n = g.attributes.normal; if (n.getY(0) < 0) for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
      const me = new THREE.Mesh(g, mat); me.receiveShadow = true; scene.add(me);
    }
    const roads = D.r.map(([k, name, f]) => ({ k, w: WIDTH[k], name, pts: pairs(f).filter((p) => Math.abs(p[0]) < HALF - 20 && Math.abs(p[1]) < HALF - 20), paved: k < 2 })).filter((r) => r.pts.length > 1);
    for (const r of roads) {
      ribbon(r.pts, r.w, r.paved ? asph : dirt, 0.2 - r.k * 0.015, r.paved ? 0 : 5);
      for (const [x, z] of resample(r.pts, 1.5)) for (let a = -r.w / 2 - 0.6; a <= r.w / 2 + 0.6; a += 1.5) for (let b = -r.w / 2 - 0.6; b <= r.w / 2 + 0.6; b += 1.5) taken.set(ck(x + a, z + b), 1);
    }
    const nearRoad = (x, z, maxK) => { let best = null; for (const r of roads) if (r.k <= maxK) for (const p of resample(r.pts, 12)) { const d = Math.hypot(p[0] - x, p[1] - z); if (!best || d < best.d) best = { d, p }; } return best.p; };

    /* ---------- houses: real outlines, extruded ---------- */
    const bins = new Map();
    const bin = (mat, x, z) => { const id = mat.uuid + Math.floor(x / 300) + '_' + Math.floor(z / 300); let b = bins.get(id); if (!b) bins.set(id, (b = { mat, p: [], n: [], u: [], i: [] })); return b; };
    const quad = (b, A, Bp, y0, y1, nx, nz, u0, u1, v0, v1) => { // A is the left corner seen from outside
      const k = b.p.length / 3; b.p.push(X(A[0]), y0, A[1], X(Bp[0]), y0, Bp[1], X(Bp[0]), y1, Bp[1], X(A[0]), y1, A[1]);
      for (let i = 0; i < 4; i++) b.n.push(nx, 0, nz); b.u.push(u0, v0, u1, v0, u1, v1, u0, v1); b.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
    };
    const roofTri = (b, p, y) => {
      const tri = THREE.ShapeUtils.triangulateShape(p.map((q) => new THREE.Vector2(q[0], q[1])), []), k = b.p.length / 3;
      for (const q of p) { b.p.push(X(q[0]), y, q[1]); b.n.push(0, 1, 0); b.u.push(q[0] / 10, q[1] / 10); }
      for (const [a, e, f] of tri) { const s = (p[e][0] - p[a][0]) * (p[f][1] - p[a][1]) - (p[e][1] - p[a][1]) * (p[f][0] - p[a][0]); if (s > 0) b.i.push(k + a, k + f, k + e); else b.i.push(k + a, k + e, k + f); }
    };
    function box4(p) { // smallest rectangle around the outline
      let best = null;
      p.forEach((a, i) => {
        const b = p[(i + 1) % p.length], t = Math.atan2(b[1] - a[1], b[0] - a[0]), cs = Math.cos(t), sn = Math.sin(t); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
        for (const q of p) { const u = q[0] * cs + q[1] * sn, v = -q[0] * sn + q[1] * cs; x0 = Math.min(x0, u); x1 = Math.max(x1, u); z0 = Math.min(z0, v); z1 = Math.max(z1, v); }
        const A = (x1 - x0) * (z1 - z0); if (!best || A < best.A) { const u = (x0 + x1) / 2, v = (z0 + z1) / 2; best = { A, x: u * cs - v * sn, z: u * sn + v * cs, w: x1 - x0, d: z1 - z0, ry: -t }; }
      });
      if (best.d > best.w) { [best.w, best.d] = [best.d, best.w]; best.ry += PI / 2; }
      return best;
    }
    const inside = (p, x, z) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; };
    function solid(p) { // colliders: thin slices across the outline
      const zs = p.map((q) => q[1]), z0 = Math.min(...zs), z1 = Math.max(...zs), n = Math.max(1, Math.ceil((z1 - z0) / 1.3)), st = (z1 - z0) / n;
      for (let s = 0; s < n; s++) {
        const zm = z0 + (s + 0.5) * st, xs = []; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > zm !== p[j][1] > zm) xs.push(((p[j][0] - p[i][0]) * (zm - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]);
        xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) W.colliders.push({ minX: X(xs[i]), maxX: X(xs[i + 1]), minZ: z0 + s * st, maxZ: z0 + (s + 1) * st });
      }
    }
    const list = D.b.map(([lv, kind, f]) => { const p = pairs(f), [x, z] = centre(p); let A = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; A += a[0] * b[1] - b[0] * a[1]; }); return { lv, p, x, z, A: A / 2, o: {} }; });
    const mid = (k) => list.map((b) => b[k]).sort((a, b) => a - b)[list.length >> 1], C0 = [mid('x'), mid('z')]; // the middle of the village
    { // the largest outlines get the public buildings (a guess: the map does not name them)
      const big = list.slice().sort((a, b) => b.A - a.A);
      big[0].o = { key: 'vfarm', f: 1, t: 'brick' };
      const rest = big.slice(1, 9).sort((a, b) => Math.hypot(a.x - C0[0], a.z - C0[1]) - Math.hypot(b.x - C0[0], b.z - C0[1]));
      rest[0].o = { key: 'vhall', f: 2, t: 'stone', sign: 'ԳՐԱՍԵՆՅԱԿ', flag: true }; rest[2].o = { key: 'vschool', f: 2, t: 'stone', sign: 'ԴՊՐՈՑ' }; // as the player, who knows the village, has said
    }
    { // what the player has pointed out on the spot (house numbers come from the notes, key B): these replace the guesses above
      const ROLE = { vhall: { f: 1, t: 'pink', sign: 'ԳՐԱՍԵՆՅԱԿ', flag: true }, vschool: { f: 2, t: 'stone', sign: 'ԴՊՐՈՑ' }, vshop: { f: 1, t: 'white', sign: 'ԽԱՆՈՒԹ' }, vfarm: { f: 1, t: 'brick' } };
      const SET = {};
      for (const i in SET) { for (const b of list) if (b.o.key === SET[i]) b.o = {}; list[i].o = { key: SET[i], ...ROLE[SET[i]] }; }
    }
    for (const b of list) { const xs = b.p.map((q) => q[0]), zs = b.p.map((q) => q[1]); for (let x = Math.min(...xs) - 1; x <= Math.max(...xs) + 1; x += 1) for (let z = Math.min(...zs) - 1; z <= Math.max(...zs) + 1; z += 1) if (inside(b.p, x, z)) for (const [a, e] of [[0, 0], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]]) taken.set(ck(x + a, z + e), 2); }
    let smokes = 0; const houses = [];
    for (const b of list) {
      const { p, o } = b, q = box4(p), fill = b.A / q.A; b.q = q;
      const shed = b.A < 42 && !o.key, floors = shed ? 1 : o.f || b.lv || (b.A > 330 ? 1 : b.A > 95 ? pk([1, 1, 2]) : 1);
      const type = o.t || pk(['stone', 'stone', 'stone', 'stone', 'white', 'white', 'pink', 'ochre', 'brick']);
      const hs = p.map((a) => hP(a[0], a[1])), lo = Math.min(...hs), hi = Math.max(...hs), y = lo + (hi - lo) * 0.75 + (shed ? 0 : 0.25), h = shed ? rr(2.2, 2.8) : floors * 3 + (o.f ? 0.6 : 0.35);
      const mat = shed ? pk(shedM) : pk(F[type]), ou = Math.floor(rnd() * 8) / 8, ov = Math.floor(rnd() * 8) / 8;
      b.y = y; b.h = h; solid(p);
      // the wall with the entrance: the longest one that opens on free ground, streets preferred
      let door = -1, bestS = -1e9;
      if (!shed) p.forEach((a, i) => { const e = p[(i + 1) % p.length], L = Math.hypot(e[0] - a[0], e[1] - a[1]); if (L < 3) return; const nx = (e[1] - a[1]) / L, nz = -(e[0] - a[0]) / L, mx = (a[0] + e[0]) / 2, mz = (a[1] + e[1]) / 2; let s = Math.min(L, 40); for (const t of [2.5, 4.5]) if (taken.get(ck(mx + nx * t, mz + nz * t)) === 2) s -= 100; for (const t of [5, 9, 13, 18]) if (taken.get(ck(mx + nx * t, mz + nz * t)) === 1) { s += 14; break; } if (s > bestS) { bestS = s; door = i; } });
      const V = [];
      p.forEach((a, i) => {
        const e = p[(i + 1) % p.length], L = Math.hypot(e[0] - a[0], e[1] - a[1]); if (L < 0.05) return;
        const nx = (e[1] - a[1]) / L, nz = -(e[0] - a[0]) / L, ry = Math.atan2(nx, nz), cs = Math.cos(ry), sn = Math.sin(ry), mx = (a[0] + e[0]) / 2, mz = (a[1] + e[1]) / 2;
        quad(bin(plinth, b.x, b.z), e, a, lo - 0.8, y, nx, nz, 0, L / 3, 0, (y - lo + 0.8) / 3);
        V.push(X(e[0]), lo - 1, e[1], X(a[0]), lo - 1, a[1], X(a[0]), y + h, a[1], X(e[0]), lo - 1, e[1], X(a[0]), y + h, a[1], X(e[0]), y + h, e[1]);
        if (shed) { quad(bin(mat, b.x, b.z), e, a, y, y + h, nx, nz, 0, L / 3, 0, h / 3); return; }
        const n = L < 2.2 ? 0 : VZ.columns(L);
        quad(bin(mat, b.x, b.z), e, a, y, y + h, nx, nz, n ? ou : 0.002, n ? ou + n / 8 : 0.024, ov, ov + h / 24);
        const to = (lx, lz) => [X(mx + cs * lx + sn * lz), mz - sn * lx + cs * lz], dc = i === door ? Math.floor(n / 2) : -1;
        for (let k = 0; k < n; k++) {
          const lx = ((k + 0.5) * L) / n - L / 2, [px, pz] = to(lx, 0);
          for (let fl = 0; fl < floors; fl++) {
            if (fl === 0 && k === dc) { if (o.key) put('porch', px, y, pz, ry); else { const [dx, dz] = to(lx, 0.04); put('door', dx, y + 1.22, dz, ry, 1.25, 1.12, 1); const [sx, sz] = to(lx, 0.7), sg = hP(sx - SX, sz); put('canopy', sx, y + 2.75, sz, ry, 1, 0.8, 0.8); if (y - sg > 0.2) put('ledge', sx, (y + sg) / 2 - 0.2, sz, ry, 1.9, y - sg + 0.3, 1.2, '#9a958a'); } continue; }
            if (o.key === 'vfarm' && k % 3) continue; // barns have few windows
            put(type === 'pink' ? 'wArch' : 'wFrame', px, y + fl * 3, pz, ry, L / n / 3, 1, 1, FRAME[type]);
          }
        }
        if (i === door) {
          const dl = ((dc + 0.5) * L) / n - L / 2, [fx, fz] = to(dl, 3.2); b.front = [fx - SX, fz]; b.out = [nx, nz];
          if (o.sign) { const sh = 0.95, sw = Math.min(L * 0.8, o.sign.length * 0.78), [sx, sz] = to(0, 0.22); c.sign(o.sign, '#2b3038', '#f0e6c8', sw, sh, sx, y + (floors > 1 ? 3.45 : 3.2), sz, ry, Math.round((128 * sw) / sh), 128); }
          if (o.flag) { const v = to(0, -1); c.flagAt(v[0], y + h, v[1]); }
        }
      });
      { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.computeBoundingSphere(); W.solids.push(new THREE.Mesh(g, plinth)); } // for the camera only, never drawn
      if (o.key && b.front) W.poi[o.key] = at(b.front[0], b.front[1]);
      if (!shed && fill > 0.78 && q.d < 17 && b.A < 900) {
        const as = q.w / q.d, rh = Math.min(3.4, q.d * rr(0.2, 0.28)), rc = pk(['#8a8e90', '#8f8f8a', '#7a4a32', '#9a6248', '#6a5040', '#a05a3a', '#7d8a80']);
        put(as < 1.22 ? 'houseRoof' : as < 1.9 ? 'nHip2' : 'nHip3', X(q.x), y + h - 0.05, q.z, q.ry, q.w + 1, rh, q.d + 1, rc);
        if (b.A < 330 && !o.key) { houses.push(b); const t = rr(-0.2, 0.2) * q.w, cx = q.x + Math.cos(q.ry) * t, cz = q.z - Math.sin(q.ry) * t; put('chimney', X(cx), y + h + rh * 0.55, cz, q.ry, 1, rh * 0.45 + 0.9, 1); if (smokes < 150 && rnd() < 0.6) { smokes++; W.emitters.push({ x: X(cx), y: y + h + rh + 1.2, z: cz, rate: rr(0.4, 0.8), size: 2.6, life: 7, acc: 0 }); } }
      } else {
        roofTri(bin(c.roofMat, b.x, b.z), p, y + h);
        if (!shed) { if (b.A < 330 && !o.key) houses.push(b); p.forEach((a, i) => { const e = p[(i + 1) % p.length], L = Math.hypot(e[0] - a[0], e[1] - a[1]); if (L > 0.5) put('ledge', X((a[0] + e[0]) / 2), y + h + 0.12, (a[1] + e[1]) / 2, -Math.atan2(e[1] - a[1], e[0] - a[0]), L + 0.3, 0.5, 0.34, '#b4b0a6'); }); }
      }
    }
    for (const b of bins.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setIndex(b.i); g.computeBoundingSphere(); const m = new THREE.Mesh(g, b.mat); m.castShadow = m.receiveShadow = true; scene.add(m); }

    /* ---------- aunt Anahit: the house nearest the school, a blue gate, a walnut tree, persimmons in the garden ---------- */
    {
      const s = W.poi.vschool, sx = s.x - SX, ah = houses.filter((b) => b.front && b.A > 80 && Math.hypot(b.front[0] - sx, b.front[1] - s.z) > 60 && !list.some((o) => o !== b && o.o.key && Math.hypot(o.x - b.front[0], o.z - b.front[1]) < 45)).reduce((a, b) => (Math.hypot(a.x - sx, a.z - s.z) < Math.hypot(b.x - sx, b.z - s.z) ? a : b));
      const [fx, fz] = ah.front, [nx, nz] = ah.out, gx = fx + nx * 2.6, gz = fz + nz * 2.6, gy = hP(gx, gz), ry = -Math.atan2(nx, -nz);
      for (const k of [-1, 1]) { const x = gx - nz * k * 2.9, z = gz + nx * k * 2.9; put('vGate', X(x - nz * k * -1.4), hP(x, z) + 0.95, z + nx * k * -1.4, ry, 2.6, 1.9, 0.08, '#2f5a8a'); put('vPicket', X(x + -nz * k * 2.2), hP(x, z) + 0.5, z + nx * k * 2.2, ry, 4.4, 1.7, 0.36); }
      const [wx, wz] = [gx + nx * 4 - nz * 6, gz + nz * 4 + nx * 6]; VZ.addTree(X(wx), hP(wx, wz), wz, 12); hold(wx, wz, 2);
      W.poi.aunt = at(gx, gz); hold(gx, gz, 4);
      W.persimmons = [];
      for (let r = ah.q.w / 2 + 5; r < 60 && W.persimmons.length < 6; r += 3.5) for (let a = 0; a < 10 && W.persimmons.length < 6; a++) {
        const t = a * 0.63 + r, x = ah.x + Math.cos(t) * r, z = ah.z + Math.sin(t) * r; if (busy(x, z, 2) || Math.hypot(x - gx, z - gz) < 6) continue;
        VZ.addTree(X(x), hP(x, z), z, rr(3, 3.8)); hold(x, z, 2); W.persimmons.push(at(x + 0.9, z + 0.4));
      }
      W.idlers.push({ x: X(gx + nz * 1.4), z: gz - nx * 1.4, ry: Math.atan2(nx, nz), o: { coat: '#5a3a4a', hat: 'scarf', woman: true } });
      void gy;
    }

    /* ---------- the bus stop, on the main road by the school ---------- */
    {
      const s = W.poi.vhall, rp = nearRoad(s.x - SX, s.z, 1), [bx, bz] = spot(rp[0], rp[1], 5), y = hP(bx, bz), x = X(bx);
      c.add(new THREE.Mesh(c.box(5, 0.15, 2.2), col('#5a6670')), x, y + 2.5, bz); c.add(new THREE.Mesh(c.box(5, 2.5, 0.1), col('#8a9aa4')), x, y + 1.2, bz - 1.05); put('bench', x, y + 0.22, bz - 0.4);
      c.sign(['ՊԱՌԱՎԱՔԱՐ', 'ԲԵՐԴ · ԻՋԵՎԱՆ · ՎԱՆԱՁՈՐ'], '#f2e6c8', '#2a2a2a', 3.8, 0.9, x, y + 3.0, bz + 1.12, 0, 544, 128); c.collider(x, bz - 1.05, 2.5, 0.12);
      W.poi.busS = at(bx, bz + 3); hold(bx, bz, 6);
      const [vx, vz] = spot(bx + 10, bz + 8, 5), bus = VZ.makeCar('bus', '#d8b23a', false); bus.position.set(X(vx), hP(vx, vz), vz); scene.add(bus); c.collider(X(vx), vz, 1.3, 3.7); VZ.lod.push({ o: bus, d: 450 }); hold(vx, vz, 5);
      const [fx, fz] = spot(bx - 8, bz + 5, 2), fy = hP(fx, fz); put('fbar', X(fx), fy, fz); c.collider(X(fx), fz, 0.32, 0.32); W.fires.push({ x: X(fx), y: fy + 0.95, z: fz }); hold(fx, fz, 2);
      for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.4; W.idlers.push({ x: X(fx + Math.cos(a) * 1.15), z: fz + Math.sin(a) * 1.15, ry: Math.atan2(-Math.cos(a), -Math.sin(a)), warm: true }); }
    }

    /* ---------- the border post on the east side: sandbags, a watchtower, a dugout and a flag ---------- */
    {
      const [x0, z] = spot(C0[0] + 520, C0[1], 12), x = X(x0), y = hP(x0, z), H = (wx, wz) => hP(wx - SX, wz), B = c.box;
      hold(x0, z, 14);
      for (let k = 0; k < 3; k++) for (let i = 0; i < 16; i++) { const t = (i / 16) * PI * 2 + k * 0.2; if (Math.abs(t - PI - k * 0.2) < 0.5) continue; const bx = x + Math.cos(t) * 4.3, bz = z + Math.sin(t) * 4.3; put('sandbag', bx, H(bx, bz) + 0.17 + k * 0.33, bz, -t + PI / 2, 1.55, 0.34, 0.62, k % 2 ? '#ffffff' : '#e6dcc8'); }
      for (let i = 0; i < 12; i++) { const t = (i / 12) * PI * 2; if (Math.abs(t - PI) < 0.5) continue; c.collider(x + Math.cos(t) * 4.3, z + Math.sin(t) * 4.3, 0.6, 0.6); }
      for (const [px, pz] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) put('vPole', x + px, y, z + pz, 0, 1, 6.6, 1);
      c.add(new THREE.Mesh(B(3.1, 0.16, 3.1), col('#6a4a2e')), x, y + 4.5, z); c.add(new THREE.Mesh(B(3.6, 0.14, 3.6), col('#55603e')), x, y + 6.65, z);
      for (const s of [-1, 1]) { c.add(new THREE.Mesh(B(3.1, 0.9, 0.08), col('#6a4a2e')), x, y + 5.05, z + s * 1.5); c.add(new THREE.Mesh(B(0.08, 0.9, 3.1), col('#6a4a2e')), x + s * 1.5, y + 5.05, z); }
      const dx = x - 9, dz = z + 4, dy = H(dx, dz);
      c.add(new THREE.Mesh(B(5.2, 6, 4), col('#6a5f4c')), dx, dy - 1.65, dz); c.collider(dx, dz, 2.6, 2);
      c.add(new THREE.Mesh(B(1, 1.2, 0.1), col('#1c1a18')), dx, dy + 0.75, dz + 2.01, false);
      put('post', x - 5.5, H(x - 5.5, z - 4), z - 4, 0, 1.4, 8.5, 1.4); c.flagAt(x - 5.5, H(x - 5.5, z - 4) + 7.5, z - 4);
      W.idlers.push({ x: x - 6.2, z: z + 0.6, ry: -PI / 2, soldier: true }, { x: x + 0.4, z: z + 0.3, ry: PI / 2, soldier: true });
      W.fires.push({ x: x - 7.5, y: H(x - 7.5, z - 1.5) + 0.95, z: z - 1.5 }); put('fbar', x - 7.5, H(x - 7.5, z - 1.5), z - 1.5);
      W.poi.post = { x: x - 8, z: z + 0.4 };
    }

    /* ---------- the old woman's stone that gave the village its name, on the west side ---------- */
    {
      const [x0, z] = spot(C0[0] - 430, C0[1] - 60, 8), x = X(x0), y = hP(x0, z), rock = lam({ map: T.sidewalk, color: '#a39d94', bump: 2 }); hold(x0, z, 8);
      for (const [r, ox, oy, oz, sy] of [[1.7, 0, 0.9, 0, 1], [1.35, 0.25, 2.6, 0.1, 1.25], [1.0, 0.45, 4.3, 0.15, 1.1], [0.7, 0.75, 5.5, 0.2, 0.95], [1.1, -1.9, 0.5, 0.8, 0.8], [0.8, 1.6, 0.4, -1.2, 0.7]]) {
        const g = new THREE.DodecahedronGeometry(r, 1); g.computeVertexNormals(); const m = new THREE.Mesh(g, rock); m.scale.y = sy; m.rotation.set(ox * 2, oy, oz * 3); c.add(m, x + ox, y + oy, z + oz);
      }
      c.collider(x, z, 1.5, 1.5); W.poi.stone = { x: x + 3, z: z + 3 };
    }

    /* ---------- the hill above the village with a cross, the flock on the way up ---------- */
    {
      let top = null;
      for (let x = -BX + 120; x < BX - 120; x += 20) for (let z = -BZ + 120; z < BZ - 120; z += 20) { const d = Math.hypot(x - C0[0], z - C0[1]); if (d < 1150 && d > 300 && !busy(x, z, 4)) { const h = hP(x, z); if (!top || h > top.h) top = { h, x, z }; } }
      const wood = col('#5a4632');
      c.add(new THREE.Mesh(c.box(0.3, 6.5, 0.3), wood), X(top.x), top.h + 3.2, top.z); c.add(new THREE.Mesh(c.box(2.6, 0.3, 0.3), wood), X(top.x), top.h + 5, top.z);
      for (let i = 0; i < 7; i++) { const a = i * 0.9; c.add(new THREE.Mesh(new THREE.DodecahedronGeometry(rr(0.4, 0.8), 0), col('#9a948a')), X(top.x + Math.cos(a) * 1.1), top.h + 0.3, top.z + Math.sin(a) * 1.1); }
      c.collider(X(top.x), top.z, 0.4, 0.4); hold(top.x, top.z, 4); W.poi.summit = at(top.x + 2, top.z + 2);
      const k = 380 / Math.hypot(top.x - C0[0], top.z - C0[1]), [fx, fz] = spot(C0[0] + (top.x - C0[0]) * k, C0[1] + (top.z - C0[1]) * k, 16);
      W.flock = at(fx, fz); hold(fx, fz, 16);
      for (let i = 0; i < 26; i++) {
        const x = fx + rr(-14, 14), z = fz + rr(-9, 9), y = hP(x, z), ry = rr(-PI, PI);
        put('vSheep', X(x), y + 0.6, z, ry, 0.6, 0.55, 1.0, pk(['#e6e0d2', '#e6e0d2', '#d8d0c0', '#3a3430'])); put('vSheep', X(x + Math.sin(ry) * 0.6), y + 0.75, z + Math.cos(ry) * 0.6, ry, 0.3, 0.32, 0.35, '#2a2420');
      }
      W.strays = [0.6, 2.7, 4.6].map((a, i) => { const [x, z] = spot(fx + Math.cos(a) * (120 + i * 25), fz + Math.sin(a) * (120 + i * 25), 4); hold(x, z, 3); return at(x, z); });
    }

    /* ---------- yards: walls along the lanes, garden trees, haystacks, woodpiles, wires ---------- */
    const keys = ['aunt', 'busS', 'vschool', 'vhall', 'vshop', 'vfarm', 'post', 'stone'].map((k) => W.poi[k]).filter(Boolean), houseNear = (x, z) => houses.some((b) => Math.abs(b.x - x) < 20 && Math.abs(b.z - z) < 20);
    const wires = VZ.xt.Wires(scene);
    for (const r of roads) {
      if (r.k <= 1 && r.pts.length > 1) VZ.xt.poleLine(c, wires, resample(r.pts, 30).map((p, i, A) => { const [dx, dz] = dirAt(A, i); return [X(p[0] - dz * (r.w / 2 + 1.4)), p[1] + dx * (r.w / 2 + 1.4)]; }), 60);
      if (r.k > 3) continue;
      const P = resample(r.pts, 2.4), kind = pk(['wall', 'wall', 'wall', 'wood']);
      for (const s of [-1, 1]) { let k = Math.floor(rnd() * 7); for (let i = 0; i + 1 < P.length; i++) {
        k++; const a = P[i], b = P[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.8) continue;
        const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, o = s * (r.w / 2 + 2.4), x = (a[0] + b[0]) / 2 - dz * o, z = (a[1] + b[1]) / 2 + dx * o;
        if (busy(x, z) || !houseNear(x, z) || keys.some((q) => Math.abs(q.x - SX - x) < 16 && Math.abs(q.z - z) < 16)) continue;
        const y = hP(x, z), ry = -Math.atan2(dz, dx);
        if (k % 8 === 0) continue; // a way in
        if (k % 8 === 1) put('vGate', X(x), y + 0.95, z, ry, L, 1.9, 0.07, pk(['#3a5a7a', '#4a6a50', '#7a3a30', '#6a6a66']));
        else if (kind === 'wall') put('vPicket', X(x), y + 0.45, z, ry, L + 0.1, 1.7, 0.36); else if (kind === 'wood') put('picket', X(x), y + 0.5, z, ry, L, 1.3, 0.07); else put('vGate', X(x), y + 0.7, z, ry, L, 1.5, 0.05, '#8d9290');
        for (const t of [-0.25, 0.25]) c.collider(X(x + dx * L * t), z + dz * L * t, Math.abs(dx) * L * 0.25 + 0.12, Math.abs(dz) * L * 0.25 + 0.12);
      } }
    }
    wires.done();
    for (const b of houses) for (let i = 0; i < 4; i++) {
      const a = rr(0, 6.28), d = rr(6, 16), x = b.x + Math.cos(a) * d, z = b.z + Math.sin(a) * d, u = rnd(); if (busy(x, z, 2)) continue;
      if (u < 0.62) { VZ.addTree(X(x), hP(x, z), z, rr(3.4, 7)); taken.set(ck(x, z), 2); }
      else if (u < 0.74) { put('woodpile', X(x), hP(x, z) + 0.6, z, a, 0.9, 1.2, 3); taken.set(ck(x, z), 2); }
      else if (u < 0.84 && c.IL.vHay) { const s = rr(1.3, 1.9); put('vHay', X(x), hP(x, z) - 0.1, z, a, s, s * 1.5, s, '#c9ad6a'); c.collider(X(x), z, s * 0.8, s * 0.8); hold(x, z, 2); }
    }

    /* ---------- woods, where the map has them ---------- */
    for (const f of D.wood) {
      const p = pairs(f), xs = p.map((q) => q[0]), zs = p.map((q) => q[1]), x0 = Math.max(-BX, Math.min(...xs)), x1 = Math.min(BX, Math.max(...xs)), z0 = Math.max(-BZ, Math.min(...zs)), z1 = Math.min(BZ, Math.max(...zs));
      if (x1 <= x0 || z1 <= z0) continue;
      for (let i = 0, n = Math.min(1100, ((x1 - x0) * (z1 - z0)) / 260); i < n; i++) { const x = rr(x0, x1), z = rr(z0, z1); if (inside(p, x, z) && !busy(x, z, 2)) VZ.addTree(X(x), hP(x, z) - 0.2, z, rr(8, 14), rnd() < 0.06 ? 3 : undefined); }
    }

    /* ---------- life on the roads ---------- */
    {
      const main = roads.filter((r) => r.k === 0).reduce((a, b) => (lengthOf(a.pts) > lengthOf(b.pts) ? a : b)), thin = [main.pts[0]];
      for (const q of main.pts) if (Math.hypot(q[0] - thin[thin.length - 1][0], q[1] - thin[thin.length - 1][1]) > 14 && Math.abs(q[0]) < BX - 60 && Math.abs(q[1]) < BZ - 60) thin.push(q);
      const side = (p, off) => p.map((q, i) => { const [dx, dz] = dirAt(p, i); return [q[0] - dz * off, q[1] + dx * off]; });
      if (thin.length > 4) W.paths.push({ pts: [...side(thin.slice(1), 1.9), ...side(thin.slice(1).reverse(), 1.9)].map(([x, z]) => [X(x), z]), cars: 3, raw: true });
      for (const r of roads.filter((q) => q.k === 2 && lengthOf(q.pts) > 120).slice(0, 8)) { const P = resample(r.pts, 6), i = Math.floor(P.length / 3), a = P[i], b = P[Math.min(P.length - 1, i + 8)], [dx, dz] = dirAt(P, i), o = r.w / 2 - 0.8; if (houseNear(a[0], a[1])) W.walks.push([[X(a[0] - dz * o), a[1] + dx * o], [X(b[0] - dz * o), b[1] + dx * o]]); }
    }

    /* ---------- what stands at a point: for the notes the player drops (key B) ---------- */
    VZ.PAR.info = (x, z, f) => {
      let see = ''; // the first house in the direction the player was looking
      if (f) for (let d = 2; d < 400 && !see; d += 1.5) { const px = x + f[0] * d, pz = z + f[1] * d, i = list.findIndex((b) => Math.abs(b.x - px) < 60 && Math.abs(b.z - pz) < 60 && inside(b.p, px, pz)); if (i >= 0) see = ' | LOOKING AT house #' + i + (list[i].o.key ? ' (' + list[i].o.key + ')' : '') + ' ' + Math.round(list[i].A) + ' m2, ' + Math.round(d) + ' m away'; }
      let hb = -1, hd = 1e9; list.forEach((b, i) => { const d = Math.hypot(b.x - x, b.z - z); if (d < hd) { hd = d; hb = i; } });
      let rb = -1, rd = 1e9; roads.forEach((r, i) => { for (const p of resample(r.pts, 6)) { const d = Math.hypot(p[0] - x, p[1] - z); if (d < rd) { rd = d; rb = i; } } });
      const b = list[hb], r = roads[rb];
      return 'lat=' + (D.lat - z / 111132).toFixed(6) + ' lon=' + (D.lon + x / (111320 * Math.cos((D.lat * PI) / 180))).toFixed(6) + ' h=' + Math.round(hP(x, z) + E.base) + 'm | ' + (inside(b.p, x, z) ? 'inside' : Math.round(hd) + ' m from') + ' house #' + hb + (b.o.key ? ' (' + b.o.key + ')' : '') + ' ' + Math.round(b.A) + ' m2 | ' + Math.round(rd) + ' m from road #' + rb + ' class ' + r.k + (r.name ? ' ' + r.name : '') + see;
    };

    /* ---------- places ---------- */
    const poi = (name, sub, p, r) => p && W.pois.push({ name, sub, ...p, r });
    poi('Paravakar', 'Պառավաքար, “the old woman’s stone”: a village of stone houses, vineyards and orchards in Tavush, a few kilometres from the border.', at(C0[0], C0[1]), 70);
    poi('Paravakar reservoir', 'The water that feeds the vineyards and orchards in summer. In January it is frozen from shore to shore.', W.poi.lake, 120);
    poi('Bus stop', 'Buses to Berd, Ijevan and Vanadzor, when there is fuel.', W.poi.busS, 12);
    poi('Paravakar school', 'Lessons in coats and hats: there is no heating.', W.poi.vschool, 16);
    poi('Village office', 'Գրասենյակ: the village administration. The list for flour and kerosene hangs on the door.', W.poi.vhall, 14);
    poi('Village shop', 'Matches, salt and soap. Everything else is by barter.', W.poi.vshop, 12);
    poi('Kolkhoz farm', 'The collective farm, half abandoned since 1991. The tractor still runs.', W.poi.vfarm, 30);
    poi('Aunt Anahit’s house', 'A blue gate and a big walnut tree.', W.poi.aunt, 10);
    poi('Border post', 'Sandbags, a dugout and a watchtower. The frontier runs a few kilometres to the east; the villages of Shamshadin have been under fire since 1991.', W.poi.post, 16);
    poi('The old woman’s stone', '“Parav” is an old woman, “kar” a stone: the village takes its name from a rock like this one.', W.poi.stone, 10);
    poi('The hill above Paravakar', 'The whole village below, and the hills of the border beyond.', W.poi.summit, 20);

    /* ---------- map image ---------- */
    {
      const S = 1600, sc = S / (2 * HALF), [cn, g] = VZ.cv(S, S), P = (v) => (v + HALF) * sc;
      g.fillStyle = '#ddd6c6'; g.fillRect(0, 0, S, S);
      for (let px = 0; px < S; px += 8) for (let py = 0; py < S; py += 8) { const h = hP(px / sc - HALF, py / sc - HALF), d = h - hP(px / sc - HALF + 20, py / sc - HALF + 20); g.fillStyle = `rgba(${d > 0 ? '60,70,40' : '255,255,245'},${Math.min(0.3, Math.abs(d) / 22)})`; g.fillRect(px, py, 8, 8); }
      const poly = (p, cc) => { g.fillStyle = cc; g.beginPath(); p.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](P(x), P(z))); g.closePath(); g.fill(); };
      D.wood.forEach((f) => poly(pairs(f), 'rgba(96,124,72,0.42)'));
      g.fillStyle = '#8fb4c8'; for (let px = 0; px < S; px += 3) for (let py = 0; py < S; py += 3) if (lake(px / sc - HALF, py / sc - HALF) > 0.3) g.fillRect(px, py, 3, 3);
      g.fillStyle = 'rgba(40,36,30,0.28)'; g.fillRect(0, 0, S, P(-BZ)); g.fillRect(0, P(BZ), S, S); g.fillRect(0, 0, P(-BX), S); g.fillRect(P(BX), 0, S, S); // beyond the mapped area
      for (const pass of [0, 1]) for (const r of roads.slice().sort((a, b) => b.k - a.k)) { g.strokeStyle = pass ? (r.k === 0 ? '#ffe2a0' : r.k > 3 ? '#efe6d2' : '#ffffff') : '#9a9286'; g.lineWidth = Math.max(1.6, (r.w + (pass ? 0 : 2.6)) * sc * 1.6); g.lineJoin = g.lineCap = 'round'; g.beginPath(); r.pts.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](P(x), P(z))); g.stroke(); }
      for (const b of list) poly(b.p, b.o.key ? '#c08a6a' : '#a99c88');
      W.regions[1] = { cx: SX, cz: 0, half: HALF, name: 'Paravakar', map: cn, scale: sc };
    }
  };
})();
