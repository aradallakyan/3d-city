/* Vanadzor '93 — Noyemberyan (Tavush), a third region far west of the city (world x = VZ.NX + local x).
   Built 1:1 from the map: every street and every building outline is where OpenStreetMap has it, on the real ground heights.
   What the map does not say (wall colour, storeys of ordinary houses, fences, garden trees) is made up here. */
(function () {
  const PI = Math.PI, D = VZ.NOY_DATA, NX = VZ.NX, fbm = VZ.fbm, ss = VZ.ss;
  let seed = 41125;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const rr = (a, b) => a + (b - a) * rnd();
  const pk = (a) => a[Math.floor(rnd() * a.length)];
  const pairs = (a) => { const o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i] / 10, a[i + 1] / 10]); return o; };
  const centre = (p) => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];

  /* ---------- ground ---------- */
  // smooth surface through the measured heights (about 140 m apart)
  function dem(x, z) {
    const E = D.dem, n = E.n, u = VZ.clamp((x - E.x0) / E.dx, 0, n - 1.001), v = VZ.clamp((z - E.z0) / E.dz, 0, n - 1.001);
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    const H = (c, r) => E.h[Math.min(n - 1, Math.max(0, r)) * n + Math.min(n - 1, Math.max(0, c))];
    const cr = (p, q, r, s, t) => q + 0.5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - s + t * (3 * (q - r) + s - p)));
    const row = (r) => cr(H(i - 1, r), H(i, r), H(i + 1, r), H(i + 2, r), a);
    return cr(row(j - 1), row(j), row(j + 1), row(j + 2), b);
  }
  const PITCH = (() => { const p = pairs(D.poly.pitch[0]), c = centre(p); return { x: c[0], z: c[1], w: Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]), d: Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]), ry: -Math.atan2(p[2][1] - p[1][1], p[2][0] - p[1][0]) }; })();
  const MEM = { x: -287, z: -445, w: 18, d: 18, ry: 0 };
  const local = (f, x, z) => { const c = Math.cos(f.ry), s = Math.sin(f.ry), dx = x - f.x, dz = z - f.z; return [c * dx - s * dz, s * dx + c * dz]; };
  const worldOf = (f, lx, lz) => { const c = Math.cos(f.ry), s = Math.sin(f.ry); return [f.x + c * lx + s * lz, f.z - s * lx + c * lz]; };
  const FLATS = [PITCH, MEM];
  FLATS.forEach((f) => { f.y = dem(f.x, f.z); });
  function raw(x, z) {
    let h = dem(x, z) + 0.7 * (fbm(x / 45, z / 45, 2) - 0.5);
    for (const f of FLATS) { const [a, b] = local(f, x, z), d = Math.hypot(Math.max(0, Math.abs(a) - f.w / 2 - 5), Math.max(0, Math.abs(b) - f.d / 2 - 5)); if (d < 16) h = VZ.lerp(f.y, h, ss(0, 16, d)); }
    const far = ss(1700, 2900, Math.max(Math.abs(x), Math.abs(z)));
    if (far > 0) h += Math.pow(far, 1.3) * 300 * (0.5 + 0.7 * (1 - Math.abs(2 * fbm(x / 700 + 4, z / 700 + 9, 4) - 1)));
    return h;
  }
  // inside the town the ground is a lattice with the very same triangles as the terrain mesh, so streets and walls sit on it exactly
  const HALF = 1240, N = 256, CELL = (2 * HALF) / N, SEG = 304, grid = new Float32Array((N + 1) * (N + 1)).fill(NaN);
  const node = (i, j) => { const k = j * (N + 1) + i; return grid[k] === grid[k] ? grid[k] : (grid[k] = raw(i * CELL - HALF, j * CELL - HALF)); };
  const hN = (VZ.heightN = (x, z) => {
    if (Math.abs(x) >= HALF || Math.abs(z) >= HALF) return raw(x, z);
    const u = (x + HALF) / CELL, v = (z + HALF) / CELL, i = Math.min(N - 1, Math.floor(u)), j = Math.min(N - 1, Math.floor(v)), a = u - i, b = v - j;
    const r = node(i + 1, j), d = node(i, j + 1);
    if (a + b < 1) { const o = node(i, j); return o + a * (r - o) + b * (d - o); }
    const e = node(i + 1, j + 1); return e + (1 - a) * (d - e) + (1 - b) * (r - e);
  });
  const warp = (u) => { const k = N / SEG, m = Math.abs(u); return Math.sign(u) * (m <= k + 1e-6 ? (m / k) * HALF : HALF + (3000 - HALF) * Math.pow((m - k) / (1 - k), 1.4)); };

  const STREET = {
    'Նոյեմբերի քսանիննի փողոց': ['ՆՈՅԵՄԲԵՐԻ 29-Ի Փ.', 'November 29 St.'], 'Երեւանյան փողոց': ['ԵՐԵՎԱՆՅԱՆ Փ.', 'Yerevanyan St.'], 'Վիրոնաի փողոց': ['ՎԻՐՈՆԱՅԻ Փ.', 'Virona St.'],
    'Այգեգործների փողոց': ['ԱՅԳԵԳՈՐԾՆԵՐԻ Փ.', 'Aygegortsneri St.'], 'Բարեկամության փողոց': ['ԲԱՐԵԿԱՄՈՒԹՅԱՆ Փ.', 'Barekamutyan St.'], 'Դպրոցականների փողոց': ['ԴՊՐՈՑԱԿԱՆՆԵՐԻ Փ.', 'Dprotsakanneri St.'],
    'Վահան Տերյան փողոց': ['ՎԱՀԱՆ ՏԵՐՅԱՆ Փ.', 'Vahan Teryan St.'], 'Զորավար Անդրանիկի փողոց': ['ԶՈՐ. ԱՆԴՐԱՆԻԿԻ Փ.', 'Zoravar Andranik St.'], 'Հովհաննես Շիրազ փողոց': ['ՀՈՎՀԱՆՆԵՍ ՇԻՐԱԶ Փ.', 'Hovhannes Shiraz St.'],
    'Սուվորովի փողոց': ['ՍՈՒՎՈՐՈՎԻ Փ.', 'Suvorov St.'], 'Նալբանդյան փողոց': ['ՆԱԼԲԱՆԴՅԱՆ Փ.', 'Nalbandyan St.'],
  };
  // buildings the map names: [x, z, options]. key → W.poi[key] is the spot in front of the door
  const KNOWN = [
    [-142, 755, { key: 'nhall', f: 3, t: 'pink', sign: 'ՔԱՂԱՔԱՊԵՏԱՐԱՆ', flag: true }], [-212, 652, { f: 2, t: 'khr', sign: 'ՄԻԼԻՑԻԱ', key: 'npolice' }],
    [43, 413, { key: 'npost', f: 2, t: 'khr', sign: 'ՓՈՍՏ · ՀԵՌԱԳԻՐ' }], [-160, 332, { key: 'nschool', f: 3, t: 'khr', sign: 'ԹԻՎ 2 ԴՊՐՈՑ', cut: true }],
    [-265, 319, { f: 2, t: 'ochre', sign: 'ՈՒՍՈՒՄՆԱՐԱՆ' }], [211, -312, { key: 'nhosp', f: 3, t: 'khr', sign: 'ՀԻՎԱՆԴԱՆՈՑ', red: true }], [273, 193, { f: 1, t: 'white' }],
    [69, 455, { key: 'nkent', f: 4, t: 'panel', sign: 'ԿԵՆՑԱՂԻ ՏՈՒՆ' }], [-62, 728, { key: 'nkg', f: 2, t: 'ochre', sign: 'ՄԱՆԿԱՊԱՐՏԵԶ' }], [-340, 378, { f: 1, t: 'brick', sign: 'ՀՐՇԵՋ ՄԱՍ', red: true }],
  ];

  VZ.buildNoy = function (c) {
    const { W, scene, put, T, lam, FM } = c, X = (x) => NX + x, col = c.col;
    c.buildTerrain(NX, 0, 3000, SEG, (x, z) => Math.abs(x - NX) < 350 && z > 0 && z < 900, warp);

    /* ---------- which ground is taken (2 m cells): buildings and streets ---------- */
    const taken = new Map(), ck = (x, z) => Math.floor(x / 2) * 4096 + Math.floor(z / 2);
    const busy = (x, z, pad = 0) => { for (let a = -pad; a <= pad; a += 2) for (let b = -pad; b <= pad; b += 2) if (taken.has(ck(x + a, z + b))) return true; return false; };
    const freeNear = (x, z, pad = 2) => { for (let r = 0; r < 60; r += 2) for (let a = 0; a < (r ? 16 : 1); a++) { const px = x + Math.cos((a * PI) / 8) * r, pz = z + Math.sin((a * PI) / 8) * r; if (!busy(px, pz, pad)) return [px, pz]; } return [x, z]; };

    /* ---------- streets ---------- */
    const strip = { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
    const asph = lam({ map: T.asphalt, roughness: 1, roughnessMap: VZ.wetTex(128, 256), bump: 0.7, ...strip });
    const dirt = lam({ map: T.ground, color: '#857058', roughness: 0.95, bump: 1.4, ...strip }), walk = lam({ map: T.sidewalk, ...strip });
    W.seasonal.noyWalk = walk;
    const WIDTH = [8.5, 7, 5.5, 4.2, 3.6, 3];
    const resample = (p, st) => { const o = []; for (let i = 0; i < p.length - 1; i++) { const [ax, az] = p[i], [bx, bz] = p[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / st)); for (let k = 0; k < n; k++) o.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]); } o.push(p[p.length - 1]); return o; };
    const dirAt = (p, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    function ribbon(pts, w, mat, lift, uw) {
      const P = resample(pts, 4), m = Math.max(2, Math.ceil(w / 2.4) + 1), pos = [], uv = [], idx = []; let len = 0;
      P.forEach((p, i) => {
        const [dx, dz] = dirAt(P, i); if (i) len += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]);
        for (let k = 0; k < m; k++) { const o = (k / (m - 1) - 0.5) * w, x = p[0] - dz * o, z = p[1] + dx * o; pos.push(X(x), hN(x, z) + lift, z); uv.push(uw ? (k / (m - 1)) * (w / uw) : k / (m - 1), len / (uw || 16)); if (i && k) { const v = i * m + k; idx.push(v - m - 1, v - m, v - 1, v - m, v, v - 1); } }
      });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const n = g.attributes.normal; if (n.getY(0) < 0) for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
      const me = new THREE.Mesh(g, mat); me.receiveShadow = true; scene.add(me);
    }
    const bankN = c.lam({ map: c.T.ground, color: '#8a7a62', roughness: 1, bump: 1.4, side: THREE.DoubleSide });
    (W.onSeason = W.onSeason || []).push((se) => VZ.setLin(bankN.color, se === 'winter' ? '#d6d9dc' : '#8a7a62'));
    const roads = D.r.map(([k, lanes, surf, name, f]) => {
      const raw = pairs(f), pts = VZ.smoothLine(raw), w = k === 0 && lanes >= 4 ? 12 : k === 0 && lanes === 1 ? 6 : WIDTH[k];
      return { k, w, name, raw, pts, paved: k < 2 || surf === 1 || (k === 2 && surf === 0 && !!name) };
    });
    // crossroads: the map's points that more than one road passes through; all the roads there come in at one height
    const joins = [];
    { const seen = new Map();
      for (const r of roads) for (const p of new Set(r.raw.map((q) => q[0].toFixed(1) + ',' + q[1].toFixed(1)))) { if (!seen.has(p)) seen.set(p, []); seen.get(p).push(r); }
      for (const [key, rs] of seen) { if (rs.length < 2) continue; const [x, z] = key.split(',').map(Number), rad = Math.max(...rs.map((r) => r.w / 2)) * 1.25; let y = -1e9;
        for (let a = 0; a < 12; a++) for (const d of [0, rad * 0.5, rad]) y = Math.max(y, hN(x + Math.cos(a * 0.5236) * d, z + Math.sin(a * 0.5236) * d));
        joins.push({ x, z, y, r: rad }); } }
    for (const r of roads) {
      const pins = joins.filter((J) => r.raw.some((q) => Math.abs(q[0] - J.x) < 0.06 && Math.abs(q[1] - J.z) < 0.06));
      const side = r.k === 0 && r.pts.every((p) => p[1] > -640 && p[1] < 960), span = side ? r.w + 5 : r.w; // the pavements share the road's level
      if (side) VZ.flatRoad({ pts: r.pts, w: r.w + 5, span, mat: walk, bank: bankN, lift: 0.07, uw: 3, tileU: true, h: hN, X, scene, step: 3, pins });
      VZ.flatRoad({ pts: r.pts, w: r.w, span, mat: r.paved ? asph : dirt, bank: side ? null : bankN, lift: 0.17 - r.k * 0.015, uw: r.paved ? 0 : 5, tileU: !r.paved, h: hN, X, scene, step: 3, pins });
      for (const [x, z] of resample(r.pts, 1.5)) for (let a = -r.w / 2 - 0.6; a <= r.w / 2 + 0.6; a += 1.5) for (let b = -r.w / 2 - 0.6; b <= r.w / 2 + 0.6; b += 1.5) taken.set(ck(x + a, z + b), 1);
    }

    /* ---------- buildings: real outlines, extruded ---------- */
    const F = { khr: FM.khr, panel: FM.panel, brick: FM.brick };
    const mk = (d) => { const t = VZ.facade(d), m = lam({ map: t.map, emissive: 0xffffff, emissiveMap: t.em, emissiveIntensity: 0, roughness: 1, roughnessMap: t.rough, bump: 0.8 }); W.winMats.push(m); return [m]; };
    F.stone = mk({ base: '#c8b994', blocks: 'rgba(90,72,40,0.35)', balc: 0, frame: '#e9e0cc' }); F.white = mk({ base: '#dcd6c6', balc: 0, frame: '#9fb3bf' });
    F.pink = mk({ base: '#c17d5d', blocks: 'rgba(80,35,20,0.35)', arch: true, balc: 0, frame: '#ead9c4', stains: 4 }); F.ochre = mk({ base: '#d2b07a', balc: 0, frame: '#efe6d2' });
    const FRAME = { khr: '#e6e2d8', panel: '#e2dfd6', brick: '#ddd6c6', stone: '#e6dcc4', white: '#8fa9b8', pink: '#e2cdb4', ochre: '#efe6d2' };
    const plinth = lam({ map: T.sidewalk, color: '#9b958a', bump: 1.4 }), shedM = [c.metalMat, lam({ map: T.sidewalk, color: '#b9b0a0', bump: 1.4 }), lam({ map: T.house, color: '#b8a080' })];
    VZ.xt.town = { F, FRAME, plinth, shedM }; // shared with paravakar.js
    const bins = new Map();
    const bin = (mat, x, z) => { const id = mat.uuid + Math.floor(x / 200) + '_' + Math.floor(z / 200); let b = bins.get(id); if (!b) bins.set(id, (b = { mat, p: [], n: [], u: [], i: [] })); return b; };
    const quad = (b, A, Bp, y0a, y0b, y1, nx, nz, u0, u1, v0, v1) => { // A is the left corner seen from outside
      const k = b.p.length / 3; b.p.push(X(A[0]), y0a, A[1], X(Bp[0]), y0b, Bp[1], X(Bp[0]), y1, Bp[1], X(A[0]), y1, A[1]);
      for (let i = 0; i < 4; i++) b.n.push(nx, 0, nz); b.u.push(u0, v0, u1, v0, u1, v1, u0, v1); b.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
    };
    const roofTri = (b, p, y) => {
      const tri = THREE.ShapeUtils.triangulateShape(p.map((q) => new THREE.Vector2(q[0], q[1])), []), k = b.p.length / 3;
      for (const q of p) { b.p.push(X(q[0]), y, q[1]); b.n.push(0, 1, 0); b.u.push(q[0] / 10, q[1] / 10); }
      for (const [a, e, f] of tri) { const s = (p[e][0] - p[a][0]) * (p[f][1] - p[a][1]) - (p[e][1] - p[a][1]) * (p[f][0] - p[a][0]); if (s > 0) b.i.push(k + a, k + f, k + e); else b.i.push(k + a, k + e, k + f); }
    };
    // hipped roofs: the ridge shortens as the plan gets squarer
    for (const [nm, e] of [['nHip2', 0.32], ['nHip3', 0.2]]) {
      const r = 0.5 - e, v = [[-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, 0.5], [-0.5, 0, 0.5], [-r, 1, 0], [r, 1, 0]], f = [[3, 2, 5], [3, 5, 4], [1, 0, 4], [1, 4, 5], [2, 1, 5], [0, 3, 4]], p = [];
      f.forEach((t) => t.forEach((i) => p.push(...v[i]))); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.computeVertexNormals(); c.inst(nm, g, c.IL.houseRoof.mat);
    }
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
    const list = D.b.map(([lv, kind, f]) => { const p = pairs(f), [x, z] = centre(p); let A = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; A += a[0] * b[1] - b[0] * a[1]; }); return { lv, kind, p, x, z, A: A / 2, o: {} }; });
    for (const [x, z, o] of KNOWN) list.reduce((a, b) => (Math.hypot(a.x - x, a.z - z) < Math.hypot(b.x - x, b.z - z) ? a : b)).o = o;
    // the school outline is taken before any door is placed, so doors open on free ground
    for (const b of list) { const xs = b.p.map((q) => q[0]), zs = b.p.map((q) => q[1]); for (let x = Math.min(...xs) - 1; x <= Math.max(...xs) + 1; x += 1) for (let z = Math.min(...zs) - 1; z <= Math.max(...zs) + 1; z += 1) if (inside(b.p, x, z)) for (const [a, e] of [[0, 0], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]]) taken.set(ck(x + a, z + e), 2); }
    let smokes = 0; const houses = [];
    for (const b of list) {
      const { p, o } = b, q = box4(p), fill = b.A / q.A;
      b.q = q;
      if (b.kind === 'church' || b.kind === 'place_of_worship') { church(b); continue; }
      const shed = b.A < 42 && !o.key, slab = !o.key && fill > 0.8 && q.d > 9 && q.d < 18 && q.w > 26 && b.z > 200 && b.z < 760 && Math.abs(b.x) < 330;
      const apt = b.kind === 'apartments' || slab, big = b.A > 330;
      const floors = shed ? 1 : o.f || b.lv || (apt ? pk([3, 4, 4]) : big ? pk([1, 1, 2]) : b.A > 85 ? pk([1, 2, 2]) : 1);
      const type = o.t || (apt ? pk(['khr', 'khr', 'panel', 'pink']) : pk(['stone', 'stone', 'stone', 'white', 'white', 'pink', 'ochre', 'brick']));
      const hs = p.map((a) => hN(a[0], a[1])), lo = Math.min(...hs), hi = Math.max(...hs), y = lo + (hi - lo) * 0.75 + (shed ? 0 : 0.25), h = shed ? rr(2.2, 2.8) : floors * 3 + (apt || o.f ? 0.6 : 0.35);
      const mat = shed ? pk(shedM) : pk(F[type]), ou = Math.floor(rnd() * 8) / 8, ov = Math.floor(rnd() * 8) / 8;
      b.y = y; b.h = h; solid(p);
      // the wall with the entrance: the longest one that opens on free ground, streets preferred
      let door = -1, bestS = -1e9;
      if (!shed) p.forEach((a, i) => { const e = p[(i + 1) % p.length], L = Math.hypot(e[0] - a[0], e[1] - a[1]); if (L < 3) return; const nx = (e[1] - a[1]) / L, nz = -(e[0] - a[0]) / L, mx = (a[0] + e[0]) / 2, mz = (a[1] + e[1]) / 2; let s = Math.min(L, 40); for (const t of [2.5, 4.5]) if (taken.get(ck(mx + nx * t, mz + nz * t)) === 2) s -= 100; for (const t of [5, 9, 13, 18]) if (taken.get(ck(mx + nx * t, mz + nz * t)) === 1) { s += 14; break; } if (s > bestS) { bestS = s; door = i; } });
      const V = [];
      p.forEach((a, i) => {
        const e = p[(i + 1) % p.length], L = Math.hypot(e[0] - a[0], e[1] - a[1]), nx = (e[1] - a[1]) / L, nz = -(e[0] - a[0]) / L, ry = Math.atan2(nx, nz), cs = Math.cos(ry), sn = Math.sin(ry), mx = (a[0] + e[0]) / 2, mz = (a[1] + e[1]) / 2;
        quad(bin(plinth, b.x, b.z), e, a, lo - 0.8, lo - 0.8, y, nx, nz, 0, L / 3, 0, (y - lo + 0.8) / 3);
        V.push(X(e[0]), lo - 1, e[1], X(a[0]), lo - 1, a[1], X(a[0]), y + h, a[1], X(e[0]), lo - 1, e[1], X(a[0]), y + h, a[1], X(e[0]), y + h, e[1]);
        if (shed) { quad(bin(mat, b.x, b.z), e, a, y, y, y + h, nx, nz, 0, L / 3, 0, h / 3); return; }
        const n = L < 2.2 ? 0 : VZ.columns(L);
        quad(bin(mat, b.x, b.z), e, a, y, y, y + h, nx, nz, n ? ou : 0.002, n ? ou + n / 8 : 0.024, ov, ov + h / 24);
        const at = (lx, lz) => [X(mx + cs * lx + sn * lz), mz - sn * lx + cs * lz], dc = i === door ? Math.floor(n / 2) : -1, balc = apt && L > 18, pat = pk([[1], [0, 2], [1, 2]]), bc = pk(['#7c8a86', '#8a7a5e', '#6e8296', '#96705a', '#a8a496']);
        for (let k = 0; k < n; k++) {
          const lx = ((k + 0.5) * L) / n - L / 2, [px, pz] = at(lx, 0);
          for (let fl = 0; fl < floors; fl++) {
            if (fl === 0 && k === dc) { if (apt || o.key) put('porch', px, y, pz, ry); else { const [dx, dz] = at(lx, 0.04); put('door', dx, y + 1.22, dz, ry, 1.25, 1.12, 1); const [sx, sz] = at(lx, 0.7), sg = hN(sx - NX, sz); put('canopy', sx, y + 2.75, sz, ry, 1, 0.8, 0.8); if (y - sg > 0.2) put('ledge', sx, (y + sg) / 2 - 0.2, sz, ry, 1.9, y - sg + 0.3, 1.2, '#9a958a'); } continue; }
            put(type === 'pink' ? 'wArch' : 'wFrame', px, y + fl * 3, pz, ry, L / n / 3, 1, 1, FRAME[type]);
            if (balc && fl > 0 && pat.includes(k % 3)) { const yb = y + fl * 3 - 0.02; put('bSlab', px, yb, pz, ry); if (rnd() < 0.4) { put('bPanel', px, yb, pz, ry, 1, 1, 1, bc); put('bGlazed', px, yb, pz, ry, 1, 1, 1, '#e0dccf'); put('bGlass', px, yb, pz, ry); } else put(rnd() < 0.5 ? 'bBars' : 'bPanel', px, yb, pz, ry, 1, 1, 1, bc); if (rnd() < 0.3) for (let t = 0; t < 4; t++) { const [kx, kz] = at(lx - 0.95 + t * 0.63, 1.0); put('bCloth', kx, yb + 2.1, kz, ry, 1, rr(0.7, 1.3), 1, pk(['#f2f2ee', '#b8473c', '#4a6ea8', '#d8b64a', '#6a9a5c'])); } }
          }
        }
        if (i === door) {
          b.front = [mx + nx * 3.2, mz + nz * 3.2]; b.out = [nx, nz];
          const dl = ((dc + 0.5) * L) / n - L / 2, [fx, fz] = at(dl, 3.2); b.front = [fx - NX, fz];
          if (o.sign) { const sh = 0.95, sw = Math.min(L * 0.8, o.sign.length * 0.78), [sx, sz] = at(0, 0.22); c.sign(o.sign, o.red ? '#f4f0e4' : '#2b3038', o.red ? '#b02a20' : '#f0e6c8', sw, sh, sx, y + (floors > 1 ? 3.45 : 3.2), sz, ry, Math.round((128 * sw) / sh), 128); }
          if (o.flag) c.flagAt(...((v) => [v[0], y + h, v[1]])(at(0, -1)));
        }
      });
      { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.computeBoundingSphere(); W.solids.push(new THREE.Mesh(g, plinth)); } // for the camera only, never drawn
      if (o.key) W.poi[o.key] = { x: X(b.front[0]), z: b.front[1] };
      // roofs
      if (!apt && !shed && fill > 0.78 && q.d < 17 && !(o.key && b.A > 900)) {
        const as = q.w / q.d, rh = Math.min(3.4, q.d * rr(0.2, 0.28)), rc = pk(['#8a8e90', '#8f8f8a', '#7a4a32', '#9a6248', '#6a5040', '#a05a3a', '#7d8a80']);
        put(as < 1.22 ? 'houseRoof' : as < 1.9 ? 'nHip2' : 'nHip3', X(q.x), y + h - 0.05, q.z, q.ry, q.w + 1, rh, q.d + 1, rc);
        if (b.A < 330) { houses.push(b); const t = rr(-0.2, 0.2) * q.w, cx = q.x + Math.cos(q.ry) * t, cz = q.z - Math.sin(q.ry) * t; put('chimney', X(cx), y + h + rh * 0.55, cz, q.ry, 1, rh * 0.45 + 0.9, 1); if (smokes < 170 && rnd() < 0.45) { smokes++; W.emitters.push({ x: X(cx), y: y + h + rh + 1.2, z: cz, rate: rr(0.4, 0.8), size: 2.6, life: 7, acc: 0 }); } }
      } else {
        roofTri(bin(c.roofMat, b.x, b.z), p, y + h);
        if (!shed) { if (b.A < 330) houses.push(b); p.forEach((a, i) => { const e = p[(i + 1) % p.length], L = Math.hypot(e[0] - a[0], e[1] - a[1]); if (L > 0.5) put('ledge', X((a[0] + e[0]) / 2), y + h + 0.12, (a[1] + e[1]) / 2, -Math.atan2(e[1] - a[1], e[0] - a[0]), L + 0.3, 0.5, 0.34, '#b4b0a6'); }); }
        if (apt) for (const t of [-0.28, 0.05, 0.3]) { const vx = q.x + Math.cos(q.ry) * t * q.w, vz = q.z - Math.sin(q.ry) * t * q.w; put('vent', X(vx), y + h, vz, q.ry); put('mast', X(vx + 1), y + h + 1.5, vz); }
      }
    }
    for (const b of bins.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setIndex(b.i); g.computeBoundingSphere(); const m = new THREE.Mesh(g, b.mat); m.castShadow = m.receiveShadow = true; scene.add(m); }

    /* churches: the outline gives place, size and direction; the altar looks east */
    function church(b) {
      const q = b.q, main = b.x > 0, g = new THREE.Group(), y = Math.min(...b.p.map((a) => hN(a[0], a[1]))) - 0.2;
      let ry = q.ry - PI / 2; if (-Math.sin(ry) < 0) ry += PI; // local −z (the apse) towards +x
      const cc = { ...c, add: (m, x, yy, z, cast = true) => { m.position.set(x, yy, z); m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; }, collider: () => {} };
      VZ.xt.church(cc, 0, 0, 0, { w: q.d, L: q.w, h: q.d * (main ? 0.72 : 0.6), mat: lam({ map: T.sidewalk, color: main ? '#e0c8a4' : '#c4b294', bump: 1.4 }), roof: '#7a6a5c', dome: 'cone', drum: q.d * 0.66, rh: q.d * 0.3 });
      g.position.set(X(q.x), y, q.z); g.rotation.y = ry; g.updateMatrixWorld(true); scene.add(g); solid(b.p); VZ.lod.push({ o: g, d: 1600 });
      g.traverse((m) => { if (m.isMesh && m.geometry.parameters && m.geometry.parameters.height > 3) W.solids.push(m); });
      const f = [q.x + Math.sin(ry) * (q.w / 2 + 3), q.z + Math.cos(ry) * (q.w / 2 + 3)];
      W.poi[main ? 'nsargis' : 'nhovhan'] = { x: X(f[0]), z: f[1] };
      for (let i = 0; i < 4; i++) { const a = [f[0] + Math.cos(ry) * (5 + i * 1.7), f[1] - Math.sin(ry) * (5 + i * 1.7)]; if (!busy(a[0], a[1])) put('vKhach', X(a[0]), hN(a[0], a[1]) + 1, a[1], ry + rr(-0.1, 0.1), 1, 2.1, 0.3); }
    }

    /* ---------- the stadium ---------- */
    {
      const f = PITCH, cv = VZ.cv(1024, 752), [cn, g] = cv;
      g.fillStyle = '#b9bcae'; g.fillRect(0, 0, 1024, 752);
      for (let i = 0; i < 2600; i++) { g.fillStyle = pk(['rgba(96,108,70,0.22)', 'rgba(240,243,246,0.3)', 'rgba(110,92,66,0.16)']); g.beginPath(); g.ellipse(rr(0, 1024), rr(0, 752), rr(5, 34), rr(4, 16), rr(0, 3), 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 3; const r = (x, y, w, h) => g.strokeRect(x, y, w, h);
      r(16, 16, 992, 720); g.beginPath(); g.moveTo(512, 16); g.lineTo(512, 736); g.stroke(); g.beginPath(); g.arc(512, 376, 100, 0, 7); g.stroke(); r(16, 196, 170, 360); r(838, 196, 170, 360); r(16, 296, 56, 160); r(952, 296, 56, 160);
      const t = new THREE.CanvasTexture(cn); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(f.w, f.d).rotateX(-PI / 2), lam({ map: t, bump: 0, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.rotation.y = f.ry; m.position.set(X(f.x), f.y + 0.1, f.z); m.receiveShadow = true; scene.add(m);
      const white = col('#e8e8e4');
      for (const s of [-1, 1]) {
        for (const e of [-1, 1]) { const [x, z] = worldOf(f, s * (f.w / 2 - 1.5), e * 3.66); c.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.44, 8), white), X(x), f.y + 1.3, z); }
        const [x, z] = worldOf(f, s * (f.w / 2 - 1.5), 0), bar = new THREE.Mesh(c.box(0.12, 0.12, 7.4), white); bar.rotation.y = f.ry; c.add(bar, X(x), f.y + 2.55, z);
      }
      for (let i = 0; i < 4; i++) { const [x, z] = worldOf(f, 0, f.d / 2 + 1.6 + i * 0.9), st = new THREE.Mesh(c.texBox(34, 0.5 + i * 0.45, 0.9, 3), c.concrete); st.rotation.y = f.ry; if (!busy(x, z, 2)) c.add(st, X(x), f.y + (0.5 + i * 0.45) / 2, z); }
      W.nflags = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 2 * PI + 0.3, [x, z] = worldOf(f, Math.cos(a) * (f.w / 2 - 6), Math.sin(a) * (f.d / 2 - 6)); return { x: X(x), z }; });
      const s = worldOf(f, 5, 4); W.poi.nstad = { x: X(s[0]), z: s[1] };
      for (let i = 0; i < 5; i++) { const [x, z] = worldOf(f, 5 + Math.cos(i * 1.3) * 2.6, 4 + Math.sin(i * 1.3) * 2.6); W.idlers.push({ x: X(x), z, ry: Math.atan2(X(s[0]) - X(x), s[1] - z), child: true }); }
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), col('#d8d2c4')); c.add(ball, X(s[0] + 0.8), f.y + 0.3, s[1]);
    }

    /* ---------- the memorial to the fallen of 1941–45, above the main street ---------- */
    {
      const { x, z, y } = MEM, gr = lam({ map: T.sidewalk, color: '#a8a39a', bump: 0.8 }), red = lam({ map: T.tuff, color: '#b06a50', bump: 1.2 });
      c.add(new THREE.Mesh(c.texBox(16, 0.3, 16, 3), gr), X(x), y + 0.1, z); c.add(new THREE.Mesh(c.texBox(5, 0.8, 5, 3), gr), X(x), y + 0.6, z - 3);
      c.add(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.25, 11, 4).rotateY(PI / 4), red), X(x), y + 6.4, z - 3); c.collider(X(x), z - 3, 2.5, 2.5);
      c.add(new THREE.Mesh(c.texBox(11, 2.6, 0.7, 3), red), X(x), y + 1.5, z - 7); c.collider(X(x), z - 7, 5.5, 0.4);
      c.sign(['1941 – 1945', 'ՓԱՌՔ ՀԵՐՈՍՆԵՐԻՆ'], '#5a2a20', '#f0dcae', 7, 1.75, X(x), y + 1.7, z - 6.62, 0, 512, 128);
      put('bench', X(x - 6), y + 0.45, z + 2, PI / 2); put('bench', X(x + 6), y + 0.45, z + 2, -PI / 2);
      W.poi.nmem = { x: X(x), z: z + 1.5 };
    }

    /* ---------- bus station, park, people ---------- */
    const at = (x, z) => ({ x: X(x), z });
    const shelter = (x, z, y, txt) => { c.add(new THREE.Mesh(c.box(5, 0.15, 2.2), col('#5a6670')), x, y + 2.5, z); c.add(new THREE.Mesh(c.box(5, 2.5, 0.1), col('#8a9aa4')), x, y + 1.2, z - 1.05); put('bench', x, y + 0.22, z - 0.4); c.sign(txt, '#f2e6c8', '#2a2a2a', 3.8, 0.9, x, y + 3.0, z + 1.12, 0, 544, 128); c.collider(x, z - 1.05, 2.5, 0.12); };
    {
      const [bx, bz] = freeNear(-133, 594, 4), y = hN(bx, bz);
      shelter(X(bx), bz, y, ['ԱՎՏՈԿԱՅԱՆ', 'ՎԱՆԱՁՈՐ · ԱԼԱՎԵՐԴԻ · ԻՋԵՎԱՆ']); W.poi.busN = at(bx, bz + 3);
      for (let i = -4; i <= 4; i++) for (let j = -3; j <= 4; j++) taken.set(ck(bx + i, bz + j), 2);
      const [vx, vz] = freeNear(bx + 4, bz + 10, 4), bus = VZ.makeCar('bus', '#c8b060', false); bus.position.set(X(vx), hN(vx, vz), vz); scene.add(bus); c.collider(X(vx), vz, 1.3, 3.7); VZ.lod.push({ o: bus, d: 450 });
      for (let i = -3; i <= 3; i++) for (let j = -5; j <= 5; j++) taken.set(ck(vx + i, vz + j), 2);
      const [fx, fz] = freeNear(bx - 8, bz + 4, 2), fy = hN(fx, fz); put('fbar', X(fx), fy, fz); c.collider(X(fx), fz, 0.32, 0.32); W.fires.push({ x: X(fx), y: fy + 0.95, z: fz });
      for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.4; W.idlers.push({ x: X(fx + Math.cos(a) * 1.15), z: fz + Math.sin(a) * 1.15, ry: Math.atan2(-Math.cos(a), -Math.sin(a)), warm: true }); }
      W.idlers.push({ x: X(bx - 1.6), z: bz + 0.6, ry: 0, o: { hat: 'scarf', woman: true } }, { x: X(bx + 1.4), z: bz + 0.5, ry: 0.3, o: { hat: 'cap' } });
    }
    // the second stop on the station square in Vanadzor
    {
      const bx = [84, 100, 44, 30, 116].find((x) => !W.colliders.some((q) => q.maxX > x - 4 && q.minX < x + 4 && q.maxZ > 146 && q.minZ < 157)) ?? 84;
      VZ.trees.list = VZ.trees.list.filter((t) => !(Math.abs(t.x - bx) < 4 && Math.abs(t.z - 151) < 5));
      shelter(bx, 150, 0, ['ՆՈՅԵՄԲԵՐՅԱՆ', 'NOYEMBERYAN']);
      const bus = VZ.makeCar('bus', '#c8b060', false); bus.position.set(bx + 8, VZ.ground(bx + 8, 154), 154); scene.add(bus); c.collider(bx + 8, 154, 1.3, 3.7); VZ.lod.push({ o: bus, d: 450 }); W.poi.busVN = { x: bx, z: 154 };
    }
    const fnt = centre(pairs(D.poly.fountain[0])), prk = pairs(D.poly.park[0]);
    { const y = hN(...fnt); c.add(new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.9, 0.6, 24, 1, true), lam({ color: '#9a958c', side: THREE.DoubleSide })), X(fnt[0]), y + 0.3, fnt[1]); c.add(new THREE.Mesh(new THREE.CylinderGeometry(3.7, 3.7, 0.1, 24), VZ.snowMat), X(fnt[0]), y + 0.3, fnt[1]); c.add(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 1.3, 10), c.concrete), X(fnt[0]), y + 0.8, fnt[1]); c.collider(X(fnt[0]), fnt[1], 3.4, 3.4); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) taken.set(ck(fnt[0] + a * 2, fnt[1] + b * 2), 2); }
    for (let i = 0, n = 0; i < 300 && n < 34; i++) { const x = rr(-198, -100), z = rr(536, 674); if (inside(prk, x, z) && !busy(x, z, 2)) { n++; taken.set(ck(x, z), 2); if (n % 6 === 0) put('bench', X(x), hN(x, z) + 0.22, z, rr(0, 6)); else VZ.addTree(X(x), hN(x, z), z, rr(6, 10)); } }
    const person = (k, dx, dz, o) => { const p = W.poi[k]; if (p) W.idlers.push({ x: p.x + dx, z: p.z + dz, ry: Math.atan2(-dx, -dz), o }); };
    person('nschool', 1.4, 0.8, { coat: '#3a3048', pants: '#2a2a2e', hat: 'none', woman: true }); person('npost', 1.3, 0.9, { coat: '#2e3a5a', hat: 'cap', woman: false }); person('nsargis', 1.8, 1, { coat: '#2a2a2e', pants: '#2a2a2e', hat: 'scarf', woman: true });
    person('nhall', 1.5, 1, {}); person('nkent', -1.6, 1, { hat: 'ushanka' }); person('nhosp', 1.6, 1.2, { coat: '#e6e6e2', hat: 'none', woman: true });
    { const p = W.poi.npolice, [ux, uz] = freeNear(p.x - NX + 5, p.z + 5, 4), u = VZ.makeCar('uaz', '#5b7a52', false, { snow: true }); u.position.set(X(ux), hN(ux, uz), uz); scene.add(u); c.collider(X(ux), uz, 1, 2.1); VZ.lod.push({ o: u, d: 260 }); taken.set(ck(ux, uz), 2); }

    /* ---------- the main street: traffic, lamps, trees, parked cars, people ---------- */
    const main = (() => { const p = pairs(D.main), o = [p[0]]; for (const q of p) if (Math.hypot(q[0] - o[o.length - 1][0], q[1] - o[o.length - 1][1]) > 14) o.push(q); return o; })();
    const side = (p, off) => p.map((q, i) => { const [dx, dz] = dirAt(p, i); return [q[0] - dz * off, q[1] + dx * off]; });
    { const go = side(main, 2.3), back = side(main.slice().reverse(), 2.3); W.paths.push({ pts: [...go, ...back].map(([x, z]) => [X(x), z]), cars: 9, raw: true, bus: true }); }
    const fine = resample(main, 2); let since = 0;
    for (let i = 4; i < fine.length - 4; i++) {
      since++; const [x, z] = fine[i], [dx, dz] = dirAt(fine, i), s = i % 36 < 18 ? 1 : -1, nx = -dz * s, nz = dx * s;
      let o = 5; while (o < 13 && taken.get(ck(x + nx * o, z + nz * o)) === 1) o += 0.5;
      const ex = x + nx * (o + 0.4), ez = z + nz * (o + 0.4); if (o >= 13 || z < -560 || z > 1000) continue;
      if (i % 18 === 0 && !busy(ex, ez)) { const y = hN(ex, ez), a = Math.atan2(-nx, -nz); put('lampPole', X(ex), y, ez); put('lampArm', X(ex - nx), y + 8, ez - nz, a); put('lampHead', X(ex - nx * 1.9), y + 7.9, ez - nz * 1.9, a); }
      else if (i % 9 === 5 && !busy(x + nx * (o + 2), z + nz * (o + 2))) VZ.addTree(X(x + nx * (o + 2)), hN(x + nx * (o + 2), z + nz * (o + 2)), z + nz * (o + 2), rr(6, 9.5));
      else if (since > 45 && W.poi && i % 4 === 1) {
        const px = x + nx * (o - 0.4), pz = z + nz * (o - 0.4); if (taken.get(ck(px, pz)) === 2) continue; since = 0;
        const car = VZ.makeCar(pk(VZ.CAR_TYPES), pk(VZ.CAR_COLORS), false, { snow: true }), hd = Math.atan2(dx, dz); car.rotation.order = 'YXZ'; car.position.set(X(px), hN(px, pz) + 0.08, pz); car.rotation.set(-Math.atan2(hN(px + dx * 1.3, pz + dz * 1.3) - hN(px - dx * 1.3, pz - dz * 1.3), 2.6), hd, 0); scene.add(car); VZ.lod.push({ o: car, d: 260 });
        for (const k of [-1.3, 0, 1.3]) c.collider(X(px + dx * k), pz + dz * k, 0.9, 0.9);
      }
    }
    for (let i = 10; i + 24 < fine.length; i += 34) { const s = rnd() < 0.5 ? 1 : -1, a = fine[i], b = fine[i + 22], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (-(b[1] - a[1]) / L) * s, nz = ((b[0] - a[0]) / L) * s; for (const o of [6.2, 7.2, 8.2]) { let ok = true; for (let t = 0; t <= 1; t += 0.05) { const x = a[0] + (b[0] - a[0]) * t + nx * o, z = a[1] + (b[1] - a[1]) * t + nz * o; if (taken.get(ck(x, z)) === 2) ok = false; } if (ok) { W.walks.push([[X(a[0] + nx * o), a[1] + nz * o], [X(b[0] + nx * o), b[1] + nz * o]]); break; } } }

    /* ---------- yards: walls along the lanes, garden trees, wires ---------- */
    const keys = ['nhall', 'npost', 'nschool', 'nhosp', 'nkent', 'nkg', 'npolice', 'nsargis', 'nhovhan', 'busN', 'nmem', 'nstad'].map((k) => W.poi[k]).filter(Boolean), houseNear = (x, z) => houses.some((b) => Math.abs(b.x - x) < 20 && Math.abs(b.z - z) < 20);
    const wires = VZ.xt.Wires(scene);
    for (const r of roads) {
      if (r.k !== 2 && r.k !== 3) continue;
      const P = resample(r.pts, 2.4), kind = pk(['wall', 'wall', 'wood', 'sheet']);
      for (const s of [-1, 1]) { let k = Math.floor(rnd() * 7); for (let i = 0; i + 1 < P.length; i++) {
        k++; const a = P[i], b = P[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.8) continue;
        const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, o = s * (r.w / 2 + 2.4), x = (a[0] + b[0]) / 2 - dz * o, z = (a[1] + b[1]) / 2 + dx * o;
        if (busy(x, z) || !houseNear(x, z) || keys.some((q) => Math.abs(q.x - NX - x) < 20 && Math.abs(q.z - z) < 20)) continue;
        const y = hN(x, z), ry = -Math.atan2(dz, dx);
        if (k % 8 === 0) continue; // a way in
        if (k % 8 === 1) { put('vGate', X(x), y + 0.95, z, ry, L, 1.9, 0.07, pk(['#3a5a7a', '#4a6a50', '#7a3a30', '#6a6a66'])); }
        else if (kind === 'wall') put('vPicket', X(x), y + 0.45, z, ry, L + 0.1, 1.7, 0.36); else if (kind === 'wood') put('picket', X(x), y + 0.5, z, ry, L, 1.3, 0.07); else put('vGate', X(x), y + 0.7, z, ry, L, 1.5, 0.05, '#8d9290');
        for (const t of [-0.25, 0.25]) c.collider(X(x + dx * L * t), z + dz * L * t, Math.abs(dx) * L * 0.25 + 0.12, Math.abs(dz) * L * 0.25 + 0.12);
      } }
      if (r.name && r.pts.length > 1) VZ.xt.poleLine(c, wires, resample(r.pts, 30).map((p, i, A) => { const [dx, dz] = dirAt(A, i); return [X(p[0] - dz * (r.w / 2 + 1.2)), p[1] + dx * (r.w / 2 + 1.2)]; }), 60);
    }
    wires.done();
    for (const b of houses) for (let i = 0; i < 3; i++) { const a = rr(0, 6.28), d = rr(6, 15), x = b.x + Math.cos(a) * d, z = b.z + Math.sin(a) * d; if (rnd() < 0.7 && !busy(x, z, 2)) { VZ.addTree(X(x), hN(x, z), z, rr(3.4, 6.5)); taken.set(ck(x, z), 2); } else if (rnd() < 0.2 && !busy(x, z)) put('woodpile', X(x), hN(x, z) + 0.6, z, a, 0.9, 1.2, 3); }
    for (const f of D.poly.cemetery || []) { const p = pairs(f), xs = p.map((q) => q[0]), zs = p.map((q) => q[1]); for (let i = 0, n = 0; i < 900 && n < 170; i++) { const x = rr(Math.min(...xs), Math.max(...xs)), z = rr(Math.min(...zs), Math.max(...zs)); if (!inside(p, x, z) || busy(x, z)) continue; n++; if (n % 12 === 0) VZ.addTree(X(x), hN(x, z), z, rr(7, 11), 3); else put('vKhach', X(x), hN(x, z) + 0.6, z, rr(-0.15, 0.15), rr(0.6, 0.9), rr(1.1, 1.7), 0.2); } }

    /* ---------- woods, where the map has them, and on the hills beyond its edge ---------- */
    {
      const ws = D.poly.wood.map((f) => { const p = pairs(f), xs = p.map((q) => q[0]), zs = p.map((q) => q[1]); return { p, x0: Math.max(-1900, Math.min(...xs)), x1: Math.min(1900, Math.max(...xs)), z0: Math.max(-1900, Math.min(...zs)), z1: Math.min(1900, Math.max(...zs)) }; }).filter((w) => w.x1 > w.x0 && w.z1 > w.z0);
      for (const w of ws) { const tries = Math.min(2600, ((w.x1 - w.x0) * (w.z1 - w.z0)) / 130); for (let i = 0; i < tries; i++) { const x = rr(w.x0, w.x1), z = rr(w.z0, w.z1); if (inside(w.p, x, z) && !busy(x, z, 2)) VZ.addTree(X(x), hN(x, z), z, rr(8, 14), rnd() < 0.08 ? 3 : undefined); } }
      for (let i = 0; i < 2600; i++) { const a = rr(0, 6.28), r = rr(1250, 2500), x = Math.cos(a) * r, z = Math.sin(a) * r; if (fbm(x / 150 + 2, z / 150, 3) > 0.45) VZ.addTree(X(x), hN(x, z) - 0.3, z, rr(9, 15), rnd() < 0.12 ? 3 : undefined); }
    }

    /* ---------- street names: plates and map labels ---------- */
    const named = {};
    for (const r of roads) if (STREET[r.name]) { const L = r.pts.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - r.pts[i - 1][0], p[1] - r.pts[i - 1][1]) : 0), 0); if (!named[r.name] || L > named[r.name].L) named[r.name] = { r, L }; }
    W.letters = [];
    for (const n in named) {
      const { r } = named[n], P = resample(r.pts, 5), i = Math.floor(P.length / 2), [x, z] = P[i], [dx, dz] = dirAt(P, i);
      W.streets.push({ n: STREET[n][1], x: X(x), z, v: Math.abs(dz) > Math.abs(dx) });
      const px = x - dz * (r.w / 2 + 1), pz = z + dx * (r.w / 2 + 1), y = hN(px, pz), ry = Math.atan2(dz, -dx);
      put('post', X(px), y, pz, 0, 1.3, 3, 1.3); for (const k of [0, 1]) c.sign(STREET[n][0], '#1f3f7c', '#ffffff', 2.9, 0.5, X(px) + Math.sin(ry + k * PI) * 0.07, y + 2.75, pz + Math.cos(ry + k * PI) * 0.07, ry + k * PI, 592, 104);
      W.letters.push({ x: X(x), z, d: Math.hypot(x - 40, z - 420) });
    }
    W.letters = W.letters.sort((a, b) => a.d - b.d).slice(0, 5);

    /* ---------- places ---------- */
    const poi = (name, sub, p, r) => p && W.pois.push({ name, sub, ...p, r });
    poi('Noyemberyan', 'A small town in the north of Tavush, among orchards and oak woods. The villages along the border are under fire.', at(-30, 480), 60);
    poi('Bus station ', 'Buses to Alaverdi, Ijevan and Vanadzor, when there is fuel.', W.poi.busN, 12);
    poi('Town hall', 'The list for bread coupons hangs on the door.', W.poi.nhall, 14); poi('Post office', 'Letters from the front and from abroad. The telephone works in the mornings.', W.poi.npost, 12);
    poi('School No. 2', 'Each pupil brings a log for the classroom stove.', W.poi.nschool, 16); poi('House of services', 'Kentsaghi tun: tailor, watchmaker, hairdresser. Half the doors are locked.', W.poi.nkent, 12);
    poi('Noyemberyan hospital', 'The nearest operating theatre to the border villages.', W.poi.nhosp, 22); poi('Kindergarten', 'Closed until spring: nothing to heat it with.', W.poi.nkg, 12);
    poi('Surb Sargis Church', 'The church of Saint Sargis, patron of the young and of lovers.', W.poi.nsargis, 16); poi('Surb Hovhannes Church', 'It stands north-west of the town, on the way to Koghb.', W.poi.nhovhan, 18);
    poi('Town stadium', 'Boys play here all winter, snow or not.', W.poi.nstad, 34); poi('Memorial to the fallen', 'To the people of Noyemberyan who did not return from the war of 1941–45.', W.poi.nmem, 14);
    { const p = centre(pairs(D.poly.cemetery[0])); poi('Town cemetery', 'Khachkars, iron fences and fresh graves.', at(p[0], p[1]), 30); }
    poi('Bus to Noyemberyan', 'Buses to Alaverdi and Noyemberyan.', W.poi.busVN, 7); Object.assign(W.pois[W.pois.length - 1], { bus: true, below: true }); // its label goes under the dot, clear of the Berd stop beside it

    /* ---------- map image ---------- */
    {
      const half = 1250, S = 1600, sc = S / (2 * half), [cn, g] = VZ.cv(S, S), P = (v) => (v + half) * sc;
      g.fillStyle = '#ddd6c6'; g.fillRect(0, 0, S, S);
      for (let px = 0; px < S; px += 8) for (let py = 0; py < S; py += 8) { const h = hN(px / sc - half, py / sc - half), d = h - hN(px / sc - half + 14, py / sc - half + 14); g.fillStyle = `rgba(${d > 0 ? '60,70,40' : '255,255,245'},${Math.min(0.3, Math.abs(d) / 16)})`; g.fillRect(px, py, 8, 8); }
      const poly = (f, cc) => { g.fillStyle = cc; g.beginPath(); (Array.isArray(f[0]) ? f : pairs(f)).forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](P(x), P(z))); g.closePath(); g.fill(); };
      D.poly.wood.forEach((f) => poly(f, 'rgba(96,124,72,0.42)')); D.poly.park.forEach((f) => poly(f, '#a9c48a')); D.poly.cemetery.forEach((f) => poly(f, '#b4bfa0')); D.poly.industrial.forEach((f) => poly(f, '#cbbfb0')); poly(D.poly.pitch[0], '#9cc27e');
      for (const pass of [0, 1]) for (const r of roads.slice().sort((a, b) => b.k - a.k)) { g.strokeStyle = pass ? (r.k === 0 ? '#ffe2a0' : '#ffffff') : '#9a9286'; g.lineWidth = Math.max(1.5, (r.w + (pass ? 0 : 2.6)) * sc); g.lineJoin = g.lineCap = 'round'; g.beginPath(); r.pts.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](P(x), P(z))); g.stroke(); }
      for (const b of list) poly(b.p, b.o.key || b.kind.startsWith('p') || b.kind === 'church' ? '#c08a6a' : '#a99c88');
      W.regions[2] = { cx: NX, cz: 0, half, name: 'Noyemberyan', map: cn, scale: sc, roads, houses: list.map((b) => (Array.isArray(b.p[0]) ? b.p : pairs(b.p))) };
    }
  };
})();
