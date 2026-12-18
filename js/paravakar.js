/* Vanadzor '93 — Paravakar (Tavush), a region of its own far east of the city (world x = VZ.SX + local x).
   Built 1:1 from the map: every road and every house outline is where OpenStreetMap has it, on the measured ground heights.
   What covers the ground (fields, dry grass, trees, bare slopes) is read from an aerial picture; the reservoir, the dam,
   the cemeteries, the power line and the spring are where the map has them.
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
  /* ---------- what covers the ground: 6 m squares measured from an aerial picture (brightness, tree cover, spring green) ---------- */
  const LD = VZ.PAR_LAND, LNX = LD.nx, LNY = LD.ny, bytes = (s) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0)), CV = bytes(LD.cover), GP = bytes(LD.green);
  const flatPts = (a) => { const o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; };
  const grid6 = (get) => (x, z) => { // a smooth reading of one of the 6 m layers
    const u = clamp((x - LD.x0) / LD.cell - 0.5, 0, LNX - 1.001), v = clamp((z - LD.z0) / LD.cell - 0.5, 0, LNY - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * LNX + i;
    return (get(k) * (1 - a) + get(k + 1) * a) * (1 - b) + (get(k + LNX) * (1 - a) + get(k + LNX + 1) * a) * b;
  };
  const toneAt = grid6((k) => (CV[k] >> 4) / 15), treeAt = grid6((k) => (CV[k] & 15) / 15), greenAt = grid6((k) => ((GP[k >> 1] >> (k & 1 ? 0 : 4)) & 15) / 15);
  /* the reservoir: its real outline from the map, 663 m above the sea */
  const LAKE = 49, LK = new Uint8Array(LNX * LNY), DP = new Float32Array(LNX * LNY), lakeP = flatPts(LD.lake);
  for (let j = 0; j < LNY; j++) {
    const z = LD.z0 + (j + 0.5) * LD.cell, xs = [];
    for (let i = 0, q = lakeP.length - 1; i < lakeP.length; q = i++) { const a = lakeP[i], b = lakeP[q]; if (a[1] > z !== b[1] > z) xs.push(a[0] + ((z - a[1]) * (b[0] - a[0])) / (b[1] - a[1])); }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.max(0, Math.ceil((xs[k] - LD.x0) / LD.cell - 0.5)); i < LNX && LD.x0 + (i + 0.5) * LD.cell < xs[k + 1]; i++) LK[j * LNX + i] = 1;
  }
  { // how far from the shore: the mask blurred over about 50 m
    const t = new Float32Array(LNX * LNY), n = 8;
    for (let j = 0; j < LNY; j++) { let s = 0; for (let i = -n; i < LNX; i++) { if (i + n < LNX) s += LK[j * LNX + i + n]; if (i - n - 1 >= 0) s -= LK[j * LNX + i - n - 1]; if (i >= 0) t[j * LNX + i] = s / (2 * n + 1); } }
    for (let i = 0; i < LNX; i++) { let s = 0; for (let j = -n; j < LNY; j++) { if (j + n < LNY) s += t[(j + n) * LNX + i]; if (j - n - 1 >= 0) s -= t[(j - n - 1) * LNX + i]; if (j >= 0) DP[j * LNX + i] = clamp((s / (2 * n + 1) - 0.5) * 2, 0, 1) * LK[j * LNX + i]; } }
  }
  const lakeS = grid6((k) => LK[k]), deepS = grid6((k) => DP[k]), inMap = (x, z) => Math.abs(x) < BX && Math.abs(z) < BZ;
  const lake = (x, z) => (inMap(x, z) ? lakeS(x, z) : 0), deep = (x, z) => (inMap(x, z) ? deepS(x, z) : 0); // 0 on land, 1 well inside the water
  function raw(x, z) {
    const m = lake(x, z);
    let h = dem(x, z) + 0.6 * (fbm(x / 40, z / 40, 2) - 0.5) * (1 - m);
    if (m > 0) h = VZ.lerp(h, Math.min(h, LAKE - 1.2 - 6 * deep(x, z)), ss(0.3, 0.7, m)); // the bed
    const far = ss(60, 1900, Math.max(Math.abs(x) - BX, Math.abs(z) - BZ)); // beyond the mapped area: invented ranges
    if (far > 0) h += Math.pow(far, 1.3) * 280 * (0.5 + 0.7 * (1 - Math.abs(2 * fbm(x / 700 + 2, z / 700 + 5, 4) - 1))) + far * 46 * (1 - Math.abs(2 * fbm(x / 170 + 9, z / 170 + 3, 3) - 1));
    return h;
  }
  // a lattice with the very same triangles as the terrain mesh, so roads and walls sit on it exactly
  const HALF = 2100, N = 320, CELL = (2 * HALF) / N, SEG = 368, OUT = 4200, grid = new Float32Array((N + 1) * (N + 1)).fill(NaN);
  let gridReady = false;
  /* changes to the ground asked for from the map. line: along a road; over the first `len` metres the ground rises by `rise`,
     then sinks back over `tail` metres; `side`: how far to each side the change reaches */
  const LIFTS = [
    { line: [[-787, -667], [-796, -666], [-808, -665], [-825, -662], [-836, -660], [-846, -660], [-858, -661], [-869, -667], [-885, -679], [-900, -686], [-913, -690], [-920, -699], [-928, -711], [-941, -718], [-960, -720], [-970, -730], [-984, -748], [-991, -762]], len: 30, rise: 4.6, hold: 29, tail: 110, side: 45 }, // road 56: the first half of the marked part climbs at about 15 degrees, the second half keeps its old slope
  ];
  const lift = (x, z) => { let add = 0; for (const L of LIFTS) { let best = 1e9, s = 0, run = 0; for (let i = 0; i + 1 < L.line.length; i++) { const p = L.line[i], q = L.line[i + 1], ex = q[0] - p[0], ez = q[1] - p[1], l = Math.hypot(ex, ez), t = clamp(((x - p[0]) * ex + (z - p[1]) * ez) / (l * l), 0, 1), d = Math.hypot(x - p[0] - ex * t, z - p[1] - ez * t); if (d < best) { best = d; s = run + t * l; } run += l; }
    if (best < L.side) add += L.rise * (s < L.len ? s / L.len : ss(L.len + (L.hold || 0) + L.tail, L.len + (L.hold || 0), s)) * ss(L.side, L.side * 0.25, best); } return add; };
  const fillGrid = () => {
    gridReady = true; const M = N + 1, src = new Float32Array(M * M), tmp = new Float32Array(M * M);
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) src[j * M + i] = raw(i * CELL - HALF, j * CELL - HALF);
    let a = Float32Array.from(src);
    for (let pass = 0; pass < 2; pass++) {
      for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) tmp[j * M + i] = (a[j * M + Math.max(0, i - 1)] + 2 * a[j * M + i] + a[j * M + Math.min(N, i + 1)]) / 4;
      for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) a[j * M + i] = (tmp[Math.max(0, j - 1) * M + i] + 2 * tmp[j * M + i] + tmp[Math.min(N, j + 1) * M + i]) / 4;
    }
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const k = j * M + i, w = ss(0, 8, Math.min(i, N - i, j, N - j)); grid[k] = src[k] + (a[k] - src[k]) * w + lift(i * CELL - HALF, j * CELL - HALF); }
    // where the ground was lifted, every house gets a level shelf at its own new height, so it stands on the ground and not on a tall plinth
    const lineD = (x, z) => { let best = 1e9; for (const L of LIFTS) for (let i = 0; i + 1 < L.line.length; i++) { const p = L.line[i], q = L.line[i + 1], ex = q[0] - p[0], ez = q[1] - p[1], t = clamp(((x - p[0]) * ex + (z - p[1]) * ez) / (ex * ex + ez * ez || 1), 0, 1); best = Math.min(best, Math.hypot(x - p[0] - ex * t, z - p[1] - ez * t)); } return best; };
    const at = (x, z) => { const u = clamp((x + HALF) / CELL, 0, N - 1e-3), v = clamp((z + HALF) / CELL, 0, N - 1e-3), i = Math.floor(u), j = Math.floor(v), fa = u - i, fb = v - j; return (grid[j * M + i] * (1 - fa) + grid[j * M + i + 1] * fa) * (1 - fb) + (grid[(j + 1) * M + i] * (1 - fa) + grid[(j + 1) * M + i + 1] * fa) * fb; };
    const shelves = [];
    for (const b of D.b || []) { const p = pairs(b[2]); if (!p.length) continue; let cx = 0, cz = 0; for (const q of p) { cx += q[0]; cz += q[1]; } cx /= p.length; cz /= p.length; if (lift(cx, cz) < 0.5) continue; let r = 0; for (const q of p) r = Math.max(r, Math.hypot(q[0] - cx, q[1] - cz)); shelves.push({ cx, cz, r: r + 2, y: at(cx, cz) }); }
    for (const s of shelves) { const R1 = s.r + CELL * 0.75, R2 = s.r + CELL * 2, i0 = Math.max(0, Math.floor((s.cx - R2 + HALF) / CELL)), i1 = Math.min(N, Math.ceil((s.cx + R2 + HALF) / CELL)), j0 = Math.max(0, Math.floor((s.cz - R2 + HALF) / CELL)), j1 = Math.min(N, Math.ceil((s.cz + R2 + HALF) / CELL));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = i * CELL - HALF, z = j * CELL - HALF, d = Math.hypot(x - s.cx, z - s.cz); if (d >= R2) continue; const w = ss(R2, R1, d) * ss(7, 20, lineD(x, z)); if (w > 0) grid[j * M + i] += (s.y - grid[j * M + i]) * w; } } // the road itself keeps its slope
  };
  const node = (i, j) => { if (!gridReady) fillGrid(); return grid[j * (N + 1) + i]; };
  const hP = (VZ.heightP = (x, z) => {
    if (Math.abs(x) >= HALF || Math.abs(z) >= HALF) return raw(x, z);
    const u = (x + HALF) / CELL, v = (z + HALF) / CELL, i = Math.min(N - 1, Math.floor(u)), j = Math.min(N - 1, Math.floor(v)), a = u - i, b = v - j;
    const r = node(i + 1, j), d = node(i, j + 1);
    if (a + b < 1) { const o = node(i, j); return o + a * (r - o) + b * (d - o); }
    const e = node(i + 1, j + 1); return e + (1 - a) * (d - e) + (1 - b) * (r - e);
  });
  const warp = (u) => { const k = N / SEG, m = Math.abs(u); return Math.sign(u) * (m <= k + 1e-6 ? (m / k) * HALF : HALF + (OUT - HALF) * Math.pow((m - k) / (1 - k), 1.4)); };
  VZ.PAR = { bx: BX - 30, bz: BZ - 30, ice: (x, z) => (lake(x, z) > 0.45 ? LAKE - 0.3 : -1e9), update() {} }; // how far the player may go

  /* ---------- a patch of noise that repeats without a seam: for the ground, the ice and the road surfaces ---------- */
  const NT = 256, tile = new Float32Array(NT * NT), lerp = VZ.lerp;
  {
    const hsh = (i, j, p, s) => { let h = Math.imul((((i % p) + p) % p) + s * 131, 374761393) ^ Math.imul((((j % p) + p) % p) + s * 17, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    for (let y = 0; y < NT; y++) for (let x = 0; x < NT; x++) {
      let v = 0, amp = 0.5;
      for (let o = 0; o < 4; o++) { const p = 8 << o, fx = (x / NT) * p, fy = (y / NT) * p, i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j, sa = a * a * (3 - 2 * a), sb = b * b * (3 - 2 * b); v += amp * ((hsh(i, j, p, o) * (1 - sa) + hsh(i + 1, j, p, o) * sa) * (1 - sb) + (hsh(i, j + 1, p, o) * (1 - sa) + hsh(i + 1, j + 1, p, o) * sa) * sb); amp *= 0.5; }
      tile[y * NT + x] = v / 0.9375;
    }
  }
  const nz = (x, z) => { const u = x - Math.floor(x / NT) * NT, v = z - Math.floor(z / NT) * NT, i = Math.floor(u) & 255, j = Math.floor(v) & 255, a = u - Math.floor(u), b = v - Math.floor(v), i1 = (i + 1) & 255, j1 = (j + 1) & 255; return (tile[j * NT + i] * (1 - a) + tile[j * NT + i1] * a) * (1 - b) + (tile[j1 * NT + i] * (1 - a) + tile[j1 * NT + i1] * a) * b; };

  VZ.buildPar = function (c) {
    const { W, scene, put, T, lam } = c, X = (x) => SX + x, col = c.col, { F, FRAME, plinth, shedM } = VZ.xt.town, at = (x, z) => ({ x: X(x), z });
    /* ---------- the ground: one big picture of what really covers it (fields, dry grass, bare slopes, thin snow), over the fine grain ---------- */
    const macroU = { value: null }, seasonal = [];
    const gm = lam({ map: T.ground, vertexColors: true, roughness: 0.9, bump: 1.6 });
    gm.onBeforeCompile = (s) => {
      s.uniforms.macro = macroU;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vMacro;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMacro = (position.xz - vec2(' + SX.toFixed(1) + ', 0.0)) / ' + (2 * HALF).toFixed(1) + ' + 0.5;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D macro;\nvarying vec2 vMacro;').replace('#include <map_fragment>', '#include <map_fragment>\n{ vec2 e = abs(vMacro - 0.5) * 2.0; float w = 1.0 - smoothstep(0.86, 0.985, max(e.x, e.y)); vec3 mc = pow(texture2D(macro, vMacro).rgb, vec3(2.2)); diffuseColor.rgb *= mix(vec3(1.0), mc * 1.12, w); }');
    };
    const terr = c.buildTerrain(SX, 0, OUT, SEG, () => false, warp, gm);
    function macro(wn, sea) {
      const S = 2048, [cn, g] = VZ.cv(S, S), im = g.createImageData(S, S), d = im.data, m2 = (2 * HALF) / S;
      for (let py = 0, o = 0; py < S; py++) {
        const z = (py + 0.5) * m2 - HALF;
        for (let px = 0; px < S; px++, o += 4) {
          const x = (px + 0.5) * m2 - HALF, hx = (hP(x + 5, z) - hP(x - 5, z)) / 10, hz = (hP(x, z + 5) - hP(x, z - 5)) / 10, sl = Math.hypot(hx, hz);
          const inn = 1 - ss(-70, 0, Math.max(Math.abs(x) - BX, Math.abs(z) - BZ)), nL = nz(x / 9, z / 9), nM = nz(x / 2.2 + 31, z / 2.2 + 7), nF = nz(x * 1.9 + 5, z * 1.9 + 11);
          let t = 0.42 + 0.3 * (nL - 0.5), tr = 0, gr = 0.25 + 0.3 * (nL - 0.5), lk = 0;
          if (inn > 0) { t = lerp(t, toneAt(x, z), inn); tr = treeAt(x, z) * inn; gr = lerp(gr, greenAt(x, z), inn); lk = lake(x, z); }
          // dry grass: greener where the fields were green in spring, lighter and darker plot by plot
          let r = lerp(0.62, 0.43, gr), gg = lerp(0.55, 0.45, gr), b = lerp(0.34, 0.24, gr);
          if (sea === 'spring') { r = lerp(0.44, 0.25, gr); gg = lerp(0.56, 0.52, gr); b = lerp(0.25, 0.15, gr); } else if (sea === 'summer') { r = lerp(0.6, 0.33, gr); gg = lerp(0.58, 0.48, gr); b = lerp(0.3, 0.17, gr); } // fresh green in April, greener fields and straw-yellow slopes in July
          const k = 0.58 + 0.8 * t + 0.18 * (nF - 0.5); r *= k; gg *= k; b *= k;
          const plough = ss(0.36, 0.2, t) * ss(0.22, 0.1, sl) * (1 - tr) * 0.8; r = lerp(r, 0.36, plough); gg = lerp(gg, 0.28, plough); b = lerp(b, 0.21, plough); // turned earth
          const litter = tr * 0.5, lv = sea === 'spring' || sea === 'summer'; r = lerp(r, lv ? 0.24 : 0.41, litter); gg = lerp(gg, lv ? 0.33 : 0.34, litter); b = lerp(b, lv ? 0.16 : 0.22, litter); // under the trees
          const bare = ss(0.3, 0.55, sl + (nM - 0.5) * 0.25) * 0.75; r = lerp(r, 0.63, bare); gg = lerp(gg, 0.56, bare); b = lerp(b, 0.47, bare); // washed-out slopes
          const rock = ss(0.62, 0.95, sl + (nM - 0.5) * 0.3); r = lerp(r, 0.5, rock); gg = lerp(gg, 0.48, rock); b = lerp(b, 0.45, rock);
          if (wn) { // a thin Tavush winter: snow in patches, more of it on the slopes that face north
            const gy = (r + gg + b) / 3; r = lerp(r, gy, 0.25) * 0.94; gg = lerp(gg, gy, 0.25) * 0.94; b = lerp(b, gy, 0.25) * 0.96;
            const sn = ss(0.42, 0.6, nM * 0.55 + nL * 0.35 + clamp(hz * 1.6, -0.25, 0.3) - sl * 0.5 - tr * 0.2 + plough * 0.1 + 0.1), sv = 0.94 + 0.08 * nF;
            r = lerp(r, 0.9 * sv, sn); gg = lerp(gg, 0.92 * sv, sn); b = lerp(b, 0.96 * sv, sn);
          }
          if (lk > 0.1) { const sh = ss(0.1, 0.4, lk); r = lerp(r, wn ? 0.8 : 0.47, sh); gg = lerp(gg, wn ? 0.84 : 0.44, sh); b = lerp(b, wn ? 0.88 : 0.38, sh); } // the shore
          d[o] = clamp(r, 0, 1) * 255; d[o + 1] = clamp(gg, 0, 1) * 255; d[o + 2] = clamp(b, 0, 1) * 255; d[o + 3] = 255;
        }
      }
      g.putImageData(im, 0, 0);
      const Q = (v) => (v + HALF) / m2, path = (p, close) => { g.beginPath(); p.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](Q(x), Q(z))); if (close) g.closePath(); };
      g.lineJoin = g.lineCap = 'round';
      g.strokeStyle = g.fillStyle = wn ? 'rgba(170,163,152,0.45)' : 'rgba(122,105,84,0.5)'; g.lineWidth = 8 / m2; for (const b of list) { path(b.p, true); g.fill(); g.stroke(); } // trodden yards
      g.strokeStyle = wn ? 'rgba(150,142,132,0.5)' : 'rgba(124,106,84,0.55)'; for (const r of roads) { g.lineWidth = (r.w + 4.5) / m2; path(r.pts); g.stroke(); } // verges
      const t = new THREE.CanvasTexture(cn); t.flipY = false; t.anisotropy = 8; return t;
    }
    function paintFar(wn, sea) { // beyond the mapped area: bare woods and snow in winter, rust and straw in autumn
      const g0 = terr.children[0].geometry, pos = g0.attributes.position, nor = g0.attributes.normal, cl = g0.attributes.color, L = (v) => Math.pow(clamp(v, 0, 1), 2.2);
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i) - SX, y = pos.getY(i), z = pos.getZ(i), w = 1 - ss(0.86, 0.985, Math.max(Math.abs(x), Math.abs(z)) / HALF);
        let r = 1, g = 1, b = 1;
        if (w < 1) {
          const ny = nor.getY(i), n1 = nz(x / 14 + 3, z / 14 + 8), n2 = nz(x / 3 + 1, z / 3 + 6), rock = ss(0.86, 0.66, ny) * (0.6 + 0.4 * n2);
          if (wn) { const sn = ss(0.3, 0.6, n1 * 0.5 + (y - 40) / 330 + (ny - 0.86) * 1.2); r = lerp(0.47 + n2 * 0.1, 0.9, sn); g = lerp(0.43 + n2 * 0.09, 0.92, sn); b = lerp(0.38 + n2 * 0.07, 0.95, sn); }
          else if (sea === 'spring' || sea === 'summer') { const wd = ss(0.42, 0.6, n1), dry = sea === 'summer' ? 0.12 : 0; r = lerp(0.42 + dry, 0.2, wd) + (n2 - 0.5) * 0.1; g = lerp(0.52, 0.36, wd) + (n2 - 0.5) * 0.1; b = lerp(0.24, 0.14, wd); }
          else { const wd = ss(0.42, 0.6, n1); r = lerp(0.58, 0.42, wd) + (n2 - 0.5) * 0.14; g = lerp(0.5, 0.33, wd) + (n2 - 0.5) * 0.1; b = lerp(0.31, 0.17, wd); }
          r = lerp(lerp(r, 0.47, rock), 1, w); g = lerp(lerp(g, 0.45, rock), 1, w); b = lerp(lerp(b, 0.43, rock), 1, w);
        }
        cl.setXYZ(i, L(r), L(g), L(b));
      }
      cl.needsUpdate = true;
    }
    const macros = {};
    seasonal.push((wn, s) => { macroU.value = macros[s] || (macros[s] = macro(wn, s)); paintFar(wn, s); });
    (W.onSeason = W.onSeason || []).push((s) => { for (const f of seasonal) f(s === 'winter', s); });

    if (!c.IL.pRock) { const rg = new THREE.IcosahedronGeometry(1, 2), rp = rg.attributes.position; for (let i = 0; i < rp.count; i++) { const k = 0.74 + 0.5 * nz(rp.getX(i) * 31 + 7, rp.getY(i) * 31 + rp.getZ(i) * 19) + 0.12 * nz(rp.getX(i) * 90, rp.getZ(i) * 90 + rp.getY(i) * 50); rp.setXYZ(i, rp.getX(i) * k, rp.getY(i) * k * 0.8, rp.getZ(i) * k); } rg.computeVertexNormals(); rg.computeBoundingSphere(); c.inst('pRock', rg, lam({ map: T.sidewalk, color: '#aaa298', bump: 2.2 }), true, { cell: 170, maxD: 460 }); }
    if (!c.IL.sandbag) c.inst('sandbag', c.box(1, 1, 1), lam({ map: T.sidewalk, color: '#b8ab8c', bump: 1.6 }));

    { // the water: ice with drifted snow in winter, dark and still in autumn
      const xs = lakeP.map((p) => p[0]), zs = lakeP.map((p) => p[1]), x0 = Math.min(...xs) - 24, z0 = Math.min(...zs) - 24, side = Math.max(Math.max(...xs) - x0, Math.max(...zs) - z0) + 24;
      const pos = [], uv = [], idx = [], st = 12, y = LAKE - 0.3;
      for (let x = x0; x < x0 + side; x += st) for (let z = z0; z < z0 + side; z += st) if (lake(x + st / 2, z + st / 2) + lake(x, z) + lake(x + st, z) + lake(x, z + st) + lake(x + st, z + st) > 0.02) {
        const k = pos.length / 3; pos.push(X(x), y, z, X(x + st), y, z, X(x + st), y, z + st, X(x), y, z + st); idx.push(k, k + 2, k + 1, k, k + 3, k + 2);
        for (const [a, b] of [[0, 0], [st, 0], [st, st], [0, st]]) uv.push((x + a - x0) / side, (z + b - z0) / side);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const tex = (wn) => {
        const S = 1024, [cn, cg] = VZ.cv(S, S), im = cg.createImageData(S, S), d = im.data;
        for (let py = 0, o = 0; py < S; py++) for (let px = 0; px < S; px++, o += 4) {
          const x = x0 + ((px + 0.5) / S) * side, z = z0 + ((py + 0.5) / S) * side, dp = deep(x, z), m = lake(x, z); let r, gg, b;
          if (wn) {
            const k = 0.92 + 0.16 * nz(x / 3, z / 3); r = lerp(0.64, 0.37, dp) * k; gg = lerp(0.72, 0.49, dp) * k; b = lerp(0.79, 0.58, dp) * k;
            const s = Math.max(ss(0.5, 0.62, nz(x / 22 + z / 90, z / 6 - x / 70)) * 0.88, 1 - ss(0.3, 0.75, m)); r = lerp(r, 0.91, s); gg = lerp(gg, 0.93, s); b = lerp(b, 0.96, s);
          } else { const k = 0.9 + 0.2 * nz(x / 1.5, z / 4); r = lerp(0.3, 0.1, dp) * k; gg = lerp(0.37, 0.18, dp) * k; b = lerp(0.36, 0.21, dp) * k; }
          d[o] = r * 255; d[o + 1] = gg * 255; d[o + 2] = b * 255; d[o + 3] = 255;
        }
        cg.putImageData(im, 0, 0);
        if (wn) { cg.strokeStyle = 'rgba(235,244,250,0.5)'; cg.lineWidth = 1.1; for (let i = 0; i < 46; i++) { let x = rr(0, S), z = rr(0, S), a = rr(0, 6.28); cg.beginPath(); cg.moveTo(x, z); for (let k = 0; k < 9; k++) { a += rr(-0.5, 0.5); x += Math.cos(a) * rr(8, 30); z += Math.sin(a) * rr(8, 30); cg.lineTo(x, z); } cg.stroke(); } }
        const t = new THREE.CanvasTexture(cn); t.flipY = false; t.anisotropy = 8; t.encoding = THREE.sRGBEncoding; return t;
      };
      const texs = {}, wm = lam({ color: '#ffffff', roughness: 0.4, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }), me = new THREE.Mesh(g, wm); me.receiveShadow = true; me.renderOrder = -2; scene.add(me); // drawn first: it marks where the reflection may go
      seasonal.push((wn) => { wm.map = texs[wn] || (texs[wn] = tex(wn)); wm.roughness = wn ? 0.45 : 0.12; wm.needsUpdate = true; });
      let sx = 0, sz = 0, n = 0, best = null; for (let k = 0; k < LK.length; k++) if (LK[k]) { sx += k % LNX; sz += Math.floor(k / LNX); n++; }
      for (let k = 0; k < LK.length; k++) if (DP[k] > 0.8) { const dd = Math.hypot((k % LNX) - sx / n, Math.floor(k / LNX) - sz / n); if (!best || dd < best.d) best = { d: dd, k }; }
      W.poi.lake = at(LD.x0 + ((best.k % LNX) + 0.5) * LD.cell, LD.z0 + (Math.floor(best.k / LNX) + 0.5) * LD.cell);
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
    const strip = { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, transparent: true, depthWrite: false };
    function roadTex(paved, wn) { // worn asphalt with gravel shoulders, or two ruts in the earth; the edges break up into the ground
      const Wd = 256, Hh = 512, [cn, g] = VZ.cv(Wd, Hh), im = g.createImageData(Wd, Hh), d = im.data, mix3 = (c, r, gg, b, k) => { c[0] = lerp(c[0], r, k); c[1] = lerp(c[1], gg, k); c[2] = lerp(c[2], b, k); };
      for (let y = 0, o = 0; y < Hh; y++) for (let x = 0; x < Wd; x++, o += 4) {
        const u = x / (Wd - 1), e = Math.min(u, 1 - u), fine = nz(x * 2 + 3, y * 2), mid = nz(x * 0.5 + 40, y * 0.5), wa = nz(7.3, y * 0.5), wb = nz(91.7, y * 0.5), wob = u < 0.5 ? wa : wb;
        const ru = Math.min(Math.abs(u - 0.31 - (wa - 0.5) * 0.06), Math.abs(u - 0.69 - (wb - 0.5) * 0.06)), rut = 1 - ss(0.04, 0.12, ru), c = [0, 0, 0];
        let a = ss(0.01 + 0.08 * wob, 0.1 + 0.08 * wob, e + (fine - 0.5) * 0.03);
        if (paved) {
          if (wn) { c[0] = c[1] = 0.83 + 0.06 * fine; c[2] = c[0] + 0.03; mix3(c, 0.22 + fine * 0.07, 0.23 + fine * 0.07, 0.25 + fine * 0.07, (1 - ss(0.08, 0.2, ru)) * (0.7 + 0.3 * mid)); }
          else {
            const v = 0.31 + 0.12 * fine + 0.08 * (mid - 0.5) + rut * 0.035; c[0] = v; c[1] = v; c[2] = v * 1.03;
            if (mid > 0.66) mix3(c, 0.2, 0.2, 0.21, 0.7 * ss(0.66, 0.7, mid)); // patches
            if (nz(x * 0.5 + 90, y) < 0.3 && fine < 0.45) mix3(c, 0.3, 0.26, 0.22, 0.8); // holes
            mix3(c, 0.52 + fine * 0.1, 0.47 + fine * 0.1, 0.4 + fine * 0.08, 1 - ss(0.08, 0.15, e + (fine - 0.5) * 0.04)); // gravel shoulders
          }
        } else if (wn) { c[0] = c[1] = 0.82 + 0.08 * fine; c[2] = c[0] + 0.03; mix3(c, 0.5 + fine * 0.08, 0.45 + fine * 0.07, 0.4 + fine * 0.06, rut * (0.45 + 0.55 * mid)); }
        else {
          const v = 0.8 + 0.4 * fine; c[0] = 0.5 * v; c[1] = 0.42 * v; c[2] = 0.32 * v;
          mix3(c, 0.36, 0.3, 0.24, rut * 0.7); if (rut > 0.5 && mid < 0.34) mix3(c, 0.24, 0.23, 0.22, 0.8); // ruts and puddles
          if (fine > 0.74) mix3(c, 0.66, 0.62, 0.56, 0.8); // stones
          mix3(c, 0.5 + fine * 0.1, 0.47 + fine * 0.1, 0.27, (1 - ss(0.04, 0.12, Math.abs(u - 0.5))) * ss(0.42, 0.56, mid)); // grass between the ruts
        }
        d[o] = c[0] * 255; d[o + 1] = c[1] * 255; d[o + 2] = c[2] * 255; d[o + 3] = a * 255;
      }
      g.putImageData(im, 0, 0);
      if (paved && !wn) { g.strokeStyle = 'rgba(28,28,30,0.7)'; g.lineWidth = 1; for (let i = 0; i < 16; i++) { let x = rr(40, 216), y = rr(0, Hh), a = rr(0, 6.28); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { a += rr(-0.8, 0.8); x = clamp(x + Math.cos(a) * rr(5, 18), 34, 222); y += Math.sin(a) * rr(5, 18); g.lineTo(x, y); } g.stroke(); } }
      const t = new THREE.CanvasTexture(cn); t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.encoding = THREE.sRGBEncoding; return t;
    }
    const RT = { pa: roadTex(true, false), pw: roadTex(true, true), da: roadTex(false, false), dw: roadTex(false, true) };
    const asph = lam({ map: RT.pa, roughness: 0.9, bump: 0.9, ...strip }), dirt = lam({ map: RT.da, roughness: 0.97, bump: 1.3, ...strip });
    seasonal.push((wn) => { asph.map = wn ? RT.pw : RT.pa; dirt.map = wn ? RT.dw : RT.da; asph.roughness = wn ? 0.6 : 0.9; });

    const WIDTH = [7, 6, 4.6, 4, 3.4, 3];
    const resample = (p, st) => { const o = []; for (let i = 0; i < p.length - 1; i++) { const [ax, az] = p[i], [bx, bz] = p[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / st)); for (let k = 0; k < n; k++) o.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]); } o.push(p[p.length - 1]); return o; };
    const dirAt = (p, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    const lengthOf = (p) => p.reduce((s, q, i) => s + (i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);
    function ribbon(pts, w, mat, lift, uw) {
      const P = resample(pts, 5), m = Math.max(2, Math.ceil(w / 2.4) + 1), pos = [], uv = [], idx = []; let len = 0;
      P.forEach((p, i) => {
        const [dx, dz] = dirAt(P, i); if (i) len += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]);
        for (let k = 0; k < m; k++) { const o = (k / (m - 1) - 0.5) * w, x = p[0] - dz * o, z = p[1] + dx * o; pos.push(X(x), hP(x, z) + lift, z); uv.push(k / (m - 1), len / (uw || 16)); if (i && k) { const v = i * m + k; idx.push(v - m - 1, v - m, v - 1, v - m, v, v - 1); } }
      });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const n = g.attributes.normal; if (n.getY(0) < 0) for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
      const me = new THREE.Mesh(g, mat); me.receiveShadow = true; scene.add(me);
    }
    const bankM = lam({ map: T.ground, color: '#8a7a62', roughness: 1, bump: 1.4, side: THREE.DoubleSide });
    seasonal.push((wn) => VZ.setLin(bankM.color, wn ? '#d6d9dc' : '#8a7a62'));
    const roads = D.r.map(([k, name, f]) => { const raw = pairs(f).filter((p) => Math.abs(p[0]) < HALF - 20 && Math.abs(p[1]) < HALF - 20); return { k, w: WIDTH[k], name, raw, pts: VZ.smoothLine(raw), paved: k < 2 }; }).filter((r) => r.pts.length > 1);
    // village lanes that the map calls tracks but are old asphalt: each named by a point in the middle of it
    for (const [px, pz] of [[-501, -573], [-1044, -978]]) { let best = null; for (const r of roads) for (const q of r.pts) { const d = Math.hypot(q[0] - px, q[1] - pz); if (!best || d < best.d) best = { d, r }; } if (best && best.d < 8) best.r.paved = true; }
    // crossroads: the map's points that more than one road passes through
    const joins = [];
    { const seen = new Map();
      for (const r of roads) for (const p of new Set(r.raw.map((q) => q[0].toFixed(1) + ',' + q[1].toFixed(1)))) { if (!seen.has(p)) seen.set(p, []); seen.get(p).push(r); }
      for (const [key, rs] of seen) { if (rs.length < 2) continue; const [x, z] = key.split(',').map(Number), hw = Math.max(...rs.map((r) => (r.w + (r.paved ? 2 : 1.5)) / 2)), rad = hw * 1.25; let y = -1e9;
        for (let a = 0; a < 12; a++) for (const d of [0, rad * 0.5, rad]) y = Math.max(y, hP(x + Math.cos(a * 0.5236) * d, z + Math.sin(a * 0.5236) * d));
        joins.push({ x, z, y, r: rad, paved: rs.some((r) => r.paved), lift: Math.max(...rs.map((r) => 0.2 - r.k * 0.015)) }); } }
    roads.forEach((r, ri) => {
      const ends = [r.pts[0], r.pts[r.pts.length - 1]], pins = joins.filter((J) => r.raw.some((q) => Math.abs(q[0] - J.x) < 0.06 && Math.abs(q[1] - J.z) < 0.06));
      void ends; VZ.flatRoad({ pts: r.pts, w: r.w + (r.paved ? 2 : 1.5), mat: r.paved ? asph : dirt, bank: bankM, lift: 0.2 - r.k * 0.015 + (ri % 5) * 0.004, uw: r.w * 2.2, h: hP, X, scene, step: 3, pins });
    });
    { // the patches: the middle of the road's own surface, spread over the join, fading out at the rim
      const patchTex = (src, lo, hi) => { const [cn, g] = VZ.cv(256, 256), im = src.image, w = im.width; g.drawImage(im, w * lo, 0, w * (hi - lo), Math.min(im.height, w), 0, 0, 256, 256);
        g.globalCompositeOperation = 'destination-in'; const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.74, 'rgba(0,0,0,1)'); gr.addColorStop(0.9, 'rgba(0,0,0,0.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
        const t = new THREE.CanvasTexture(cn); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t; };
      const PT = { pa: patchTex(RT.pa, 0.3, 0.7), pw: patchTex(RT.pw, 0.3, 0.7), da: patchTex(RT.da, 0.44, 0.56), dw: patchTex(RT.dw, 0.44, 0.56) };
      const pA = asph.clone(), pD = dirt.clone(); for (const m of [pA, pD]) { m.transparent = true; m.alphaTest = 0; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; }
      seasonal.push((wn) => { pA.map = wn ? PT.pw : PT.pa; pD.map = wn ? PT.dw : PT.da; pA.roughness = wn ? 0.6 : 0.9; pA.needsUpdate = pD.needsUpdate = true; });
      const mk = (list, mat) => { if (!list.length) return; const pos = [], uv = [], idx = [], SG = 24;
        for (const J of list) { const b0 = pos.length / 3, y = J.y + J.lift + 0.04, R2 = J.r * 1.22; pos.push(X(J.x), y, J.z); uv.push(0.5, 0.5);
          for (let i = 0; i < SG; i++) { const an = (i / SG) * PI * 2; pos.push(X(J.x + Math.cos(an) * R2), y, J.z + Math.sin(an) * R2); uv.push(0.5 + Math.cos(an) * 0.5, 0.5 + Math.sin(an) * 0.5); }
          for (let i = 0; i < SG; i++) idx.push(b0, b0 + 1 + ((i + 1) % SG), b0 + 1 + i); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
        const me = new THREE.Mesh(g, mat); me.receiveShadow = true; me.renderOrder = 2; scene.add(me); };
      mk(joins.filter((J) => J.paved), pA); mk(joins.filter((J) => !J.paved), pD);
    }
    for (const r of roads) {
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

    /* ---------- the entrance arch: a wide Soviet frame of white-painted steel, faded and rusting at the edges; the left end of the
       beam is bare framework, the rest a white panel with ՊԱՌԱՎԱՔԱՐ in black. Gas and water pipes along its left side, a dark car behind.
       It can be moved from the big map (tap mode "arch"): a tap near a road puts it square across that road. The place is kept. ---------- */
    {
      const KEY = 'vanadzor93-arch2', DEF = { x: -609, z: -475 };
      const nearest = (x, z) => { let best = null; for (const r of roads) for (let i = 0; i + 1 < r.pts.length; i++) { const [a, b] = [r.pts[i], r.pts[i + 1]], ex = b[0] - a[0], ez = b[1] - a[1], L2 = ex * ex + ez * ez; if (L2 < 1) continue; const t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / L2, 0, 1), px = a[0] + ex * t, pz = a[1] + ez * t, d = Math.hypot(x - px, z - pz); if (!best || d < best.d) best = { d, px, pz, r, ux: ex / Math.sqrt(L2), uz: ez / Math.sqrt(L2) }; } return best; };
      // paint: white, chalky in places, rust along every edge
      const rustT = (() => { const [cn, g] = VZ.cv(256, 256); g.fillStyle = '#ebe8e1'; g.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${pk(['200,196,186', '226,222,212', '180,176,168'])},${rr(0.2, 0.5)})`; g.beginPath(); g.ellipse(rr(0, 256), rr(0, 256), rr(6, 40), rr(4, 26), rr(0, 3), 0, 7); g.fill(); }
        for (let i = 0; i < 900; i++) { const e = pk([0, 1, 2, 3]), t = rr(0, 256), d = Math.abs(rr(0, 1) * rr(0, 1)) * 40, x = e < 2 ? t : e === 2 ? d : 256 - d, y = e === 0 ? d : e === 1 ? 256 - d : t; g.fillStyle = `rgba(${pk(['138,74,40', '120,60,30', '160,96,52', '96,52,30'])},${rr(0.25, 0.8)})`; g.beginPath(); g.arc(x, y, rr(0.8, 3.2), 0, 7); g.fill(); }
        for (let i = 0; i < 30; i++) { const x = rr(0, 256), gr = g.createLinearGradient(0, 0, 0, rr(40, 160)); gr.addColorStop(0, 'rgba(130,70,36,0.45)'); gr.addColorStop(1, 'rgba(130,70,36,0)'); g.fillStyle = gr; g.fillRect(x, 0, rr(1.5, 4), 160); } // rust runs
        const t = new THREE.CanvasTexture(cn); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t; })();
      const white = lam({ map: rustT, roughness: 0.6, metalness: 0.3, bump: 0.6 }), foot = lam({ map: T.sidewalk, color: '#b9b4aa' });
      const gas = lam({ color: '#d8b02a', roughness: 0.5, metalness: 0.3 }), wat = lam({ color: '#6f7477', roughness: 0.6, metalness: 0.4 });
      const BH = 1.5, H = 5.2, signM = new Map(); // one sign texture per panel width
      const signMat = (pw) => { const k = Math.round(pw * 10); if (signM.has(k)) return signM.get(k);
        const [cn, g] = VZ.cv(1024, Math.round((1024 * (BH - 0.16)) / pw)), W2 = cn.width, H2 = cn.height;
        g.drawImage(rustT.image, 0, 0, W2, H2); g.fillStyle = 'rgba(240,238,232,0.55)'; g.fillRect(W2 * 0.04, H2 * 0.12, W2 * 0.92, H2 * 0.76);
        g.fillStyle = '#141414'; g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = Math.round(H2 * 0.62); do { g.font = `bold ${fs}px "Noto Sans Armenian", Sylfaen, sans-serif`; fs -= 4; } while (g.measureText('ՊԱՌԱՎԱՔԱՐ').width > W2 * 0.86); g.fillText('ՊԱՌԱՎԱՔԱՐ', W2 / 2, H2 * 0.53);
        g.globalAlpha = 0.35; for (let i = 0; i < 300; i++) { g.fillStyle = '#e9e6de'; g.fillRect(rr(0, W2), rr(0, H2), rr(1, 4), rr(1, 3)); } g.globalAlpha = 1; // the letters wear too
        const st = new THREE.CanvasTexture(cn); st.encoding = THREE.sRGBEncoding; st.anisotropy = 8; const m = lam({ map: st, roughness: 0.6, metalness: 0.2, bump: 0 }); signM.set(k, m); return m; };
      const G = new THREE.Group(); scene.add(G);
      const cols = [{}, {}, {}]; W.colliders.push(...cols);
      const car = VZ.makeCar('vaz2106', '#2b2f36', false); scene.add(car); VZ.lod.push({ o: car, d: 300 });
      const UPV = new THREE.Vector3(0, 1, 0), gy = (x, z) => Math.max(hP(x, z), VZ.deckAt(X(x), z));
      const box = (o, x, z, w, d) => Object.assign(o, { minX: X(x) - w, maxX: X(x) + w, minZ: z - d, maxZ: z + d });
      const A = { x: 0, z: 0, a: 0, half: 4.4 };
      // build it at local (cx, cz); a: the road's heading (radians, 0 = +z); half: from the middle of the road to a post
      const build = (cx, cz, a, half) => {
        for (const m of G.children.slice()) { G.remove(m); m.geometry.dispose(); }
        const ux = Math.sin(a), uz = Math.cos(a), rx = -uz, rz = ux, Q = new THREE.Quaternion().setFromAxisAngle(UPV, a);
        const V = (lx, y, lz) => new THREE.Vector3(X(cx + rx * lx + ux * lz), y, cz + rz * lx + uz * lz);
        const part = (geo, mat, p, q = Q) => { const m = new THREE.Mesh(geo, mat); m.position.copy(p); m.quaternion.copy(q); m.castShadow = m.receiveShadow = true; G.add(m); return m; };
        const strut = (p, q, th) => { const d = q.clone().sub(p), L = d.length(); part(new THREE.BoxGeometry(th, L, th), white, p.clone().add(q).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UPV, d.normalize())); };
        let yR = gy(cx, cz); for (const s of [-1, 1]) yR = Math.max(yR, gy(cx + rx * half * s, cz + rz * half * s)); // clear the road everywhere under the beam
        const yb = yR + H, yt = yb + BH, span = half * 2 + 0.6;
        [-1, 1].forEach((s, k) => { // the posts, set in concrete on the shoulders
          const px = cx + rx * half * s, pz = cz + rz * half * s, y0 = gy(px, pz) - 0.1;
          part(new THREE.BoxGeometry(0.32, yt + 0.25 - y0, 0.32), white, V(half * s, (yt + 0.25 + y0) / 2, 0));
          part(new THREE.BoxGeometry(0.7, 0.35, 0.7), foot, V(half * s, y0 + 0.12, 0));
          box(cols[k], px, pz, 0.4, 0.4);
        });
        for (const y of [yb, yt]) part(new THREE.BoxGeometry(span, 0.16, 0.16), white, V(0, y, 0)); // chords
        const xl = -half - 0.3, xm = -half + span * 0.33; // the bare framework on the left
        for (let i = 0, n = 4; i <= n; i++) { const lx = xl + ((xm - xl) * i) / n; strut(V(lx, yb, 0), V(lx, yt, 0), 0.08); if (i < n) strut(V(lx, i % 2 ? yt : yb, 0), V(xl + ((xm - xl) * (i + 1)) / n, i % 2 ? yb : yt, 0), 0.06); }
        const pw = half + 0.3 - xm, sm = signMat(pw); // the panel, the same on both faces
        part(new THREE.BoxGeometry(pw, BH - 0.16, 0.06), [white, white, white, white, sm, sm], V((xm + half + 0.3) / 2, (yb + yt) / 2, 0));
        let prev = null; // pipes along the left: a yellow gas main and a grey water pipe on little posts
        for (let s = -16; s <= 20; s += 4) {
          const lx = -half - 1.4, x = cx + rx * lx + ux * s, z = cz + rz * lx + uz * s, y = gy(x, z);
          part(new THREE.BoxGeometry(0.08, 1.7, 0.08), wat, new THREE.Vector3(X(x), y + 0.85, z)); part(new THREE.BoxGeometry(0.5, 0.06, 0.08), wat, V(lx, y + 1.62, s));
          const pts = [new THREE.Vector3(X(x - rx * 0.15), y + 1.72, z - rz * 0.15), new THREE.Vector3(X(x + rx * 0.15), y + 1.72, z + rz * 0.15)];
          if (prev) [gas, wat].forEach((m, k) => { const p = prev[k], q = pts[k], d = q.clone().sub(p), L = d.length(); part(new THREE.CylinderGeometry(k ? 0.05 : 0.07, k ? 0.05 : 0.07, L, 8), m, p.clone().add(q).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UPV, d.normalize())); });
          prev = pts;
        }
        const lx = half + 3.4, lz = 12, x = cx + rx * lx + ux * lz, z = cz + rz * lx + uz * lz; // the dark car, parked on the village side
        car.position.set(X(x), gy(x, z), z); car.rotation.y = a + 0.08; box(cols[2], x, z, 1.3, 1.3);
        Object.assign(A, { x: cx, z: cz, a, half });
        W.poi.arch = at(cx + ux * 5, cz + uz * 5); const p = W.pois.find((q) => q.name === 'Village entrance'); if (p) Object.assign(p, W.poi.arch);
      };
      // put it where the player tapped: on a road within 15 m, square across it; otherwise right there, square to the nearest road
      const place = (x, z) => {
        const n = nearest(x, z); if (!n) return null;
        const on = n.d <= 15, cx = on ? n.px : x, cz = on ? n.pz : z, half = on ? Math.max(3.4, (n.r.w + (n.r.paved ? 2 : 1.5)) / 2 + 0.7) : 4.4;
        build(cx, cz, Math.atan2(n.ux, n.uz), half);
        return { x: cx, z: cz, a: A.a, onRoad: on, road: roads.indexOf(n.r), d: n.d };
      };
      let saved = null; try { saved = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* none */ }
      if (saved && isFinite(saved.x) && isFinite(saved.z) && isFinite(saved.a)) build(saved.x, saved.z, saved.a, saved.half || 4.4);
      else { const n = nearest(DEF.x, DEF.z); build(DEF.x, DEF.z, Math.atan2(n.ux, n.uz), 4.4); hold(DEF.x, DEF.z, 6); } // the way through it runs like the nearest road
      const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ x: Math.round(A.x * 10) / 10, z: Math.round(A.z * 10) / 10, a: Math.round(A.a * 1000) / 1000, half: A.half })); } catch (e) { /* storage off */ } };
      VZ.PAR.arch = {
        get: () => ({ ...A }),
        place: (x, z) => { const r = place(x, z); if (r) keep(); return r; },
        turn: (da) => { build(A.x, A.z, A.a + da, A.half); keep(); return { ...A }; },
      };
    }

    /* ---------- the football pitch by the school: worn grass draped over the ground, lime lines, two iron goals ---------- */
    {
      const s = W.poi.vschool, PW = 40, PD = 25, sb = list.find((b) => b.o.key === 'vschool'), B = c.box;
      // along the school, to the right of someone who stands on the road and faces its door
      const out = (sb && sb.out) || [1, 0]; let ax = out[1], az = -out[0]; { const l = Math.hypot(ax, az) || 1; ax /= l; az /= l; }
      const px = -az, pz = ax, c0 = sb ? centre(sb.p) : [s.x - SX, s.z], ext = sb ? Math.max(...sb.p.map((q) => (q[0] - c0[0]) * ax + (q[1] - c0[1]) * az)) : 10; // how far the building reaches that way
      const corners = (x, z) => [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0], [0, 1], [0, -1]].map(([u, v]) => [x + ax * u * PW / 2 + px * v * PD / 2, z + az * u * PW / 2 + pz * v * PD / 2]);
      let fx = c0[0] + ax * (ext + 5 + PW / 2), fz = c0[1] + az * (ext + 5 + PW / 2);
      { let best = null; // slide it a little (along the school, or back from the road) until nothing is under it
        for (let along = 0; along <= 24 && !best; along += 4) for (const back of [0, 4, -4, 8, -8, 12, 16, 20]) { const x = fx + ax * along - out[0] * back, z = fz + az * along - out[1] * back; if (corners(x, z).every((q) => !busy(q[0], q[1], 1))) { best = [x, z]; break; } }
        if (best) [fx, fz] = best; }
      const L2W = (u, v) => [fx + ax * u + px * v, fz + az * u + pz * v], ry = Math.atan2(-az, ax);
      for (let a = -PW / 2 - 3; a <= PW / 2 + 3; a += 1.5) for (let b = -PD / 2 - 3; b <= PD / 2 + 3; b += 1.5) { const [x, z] = L2W(a, b); taken.set(ck(x, z), 2); }
      const [cn, g] = VZ.cv(704, 432), sx = 704 / PW;
      g.fillStyle = '#6f8a48'; g.fillRect(0, 0, 704, 432);
      for (let i = 0; i < 2600; i++) { g.fillStyle = pk(['rgba(98,128,62,0.5)', 'rgba(128,146,78,0.45)', 'rgba(150,140,92,0.35)', 'rgba(84,112,56,0.5)']); g.fillRect(rr(0, 704), rr(0, 432), rr(3, 14), rr(2, 6)); }
      const bare = (x, y, rx, ry) => { const gr = g.createRadialGradient(x, y, 0, x, y, rx); gr.addColorStop(0, 'rgba(142,118,86,0.95)'); gr.addColorStop(1, 'rgba(142,118,86,0)'); g.save(); g.translate(x, y); g.scale(1, ry / rx); g.translate(-x, -y); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rx, 0, 7); g.fill(); g.restore(); };
      bare(52, 216, 95, 80); bare(652, 216, 95, 80); bare(352, 216, 70, 60); // trodden earth before the goals and in the middle
      void sx; for (let i = 0; i < 26; i++) bare(rr(60, 644), rr(40, 392), rr(30, 80), rr(20, 55)); bare(352, 216, 200, 60); // no lines: an old pitch, more earth than grass
      for (let i = 0; i < 500; i++) { g.fillStyle = pk(['rgba(120,100,74,0.5)', 'rgba(160,140,104,0.4)', 'rgba(92,80,60,0.4)']); g.fillRect(rr(0, 704), rr(0, 432), rr(2, 7), rr(1, 4)); }
      { const im = g.getImageData(0, 0, 704, 432), d = im.data; for (let y = 0; y < 432; y++) for (let x = 0; x < 704; x++) { const e = Math.min(x, 703 - x, y, 431 - y); if (e < 40) d[(y * 704 + x) * 4 + 3] = Math.max(0, Math.min(255, (e / 40) * 255 + rr(-50, 50))); } g.putImageData(im, 0, 0); } // the edges run out into the grass
      const tx = new THREE.CanvasTexture(cn); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 8;
      const fm = lam({ map: tx, roughness: 1, bump: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), NX2 = 22, NZ2 = 14, pos = [], uv = [], idx = [];
      for (let j = 0; j <= NZ2; j++) for (let i = 0; i <= NX2; i++) { const [x, z] = L2W((i / NX2 - 0.5) * PW, (j / NZ2 - 0.5) * PD); pos.push(X(x), hP(x, z) + 0.08, z); uv.push(i / NX2, 1 - j / NZ2); if (i && j) { const v = j * (NX2 + 1) + i; idx.push(v - NX2 - 2, v - 1, v - NX2 - 1, v - NX2 - 1, v - 1, v); } }
      const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); pg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); pg.setIndex(idx); pg.computeVertexNormals();
      const pm = new THREE.Mesh(pg, fm); pm.receiveShadow = true; scene.add(pm);
      seasonal.push((wn, se) => VZ.setLin(fm.color, wn ? '#e9edf0' : se === 'autumn' ? '#d9c9a0' : '#ffffff'));
      const iron = lam({ color: '#7a5038', roughness: 0.85, metalness: 0.3 }); // rusted, the paint long gone
      for (const e of [-1, 1]) { // the goals
        const [gx, gz] = L2W(e * (PW / 2 - 2.5), 0), y = hP(gx, gz);
        for (const k of [-1, 1]) { const [qx, qz] = L2W(e * (PW / 2 - 2.5), k * 2.6); c.add(Object.assign(new THREE.Mesh(B(0.12, 2.3, 0.12), iron), { castShadow: true }), X(qx), y + 1.15, qz).rotation.y = ry; c.collider(X(qx), qz, 0.15, 0.15); }
        const bar = c.add(Object.assign(new THREE.Mesh(B(0.12, 0.12, 5.32), iron), { castShadow: true }), X(gx), y + 2.3 - (e > 0 ? 0.06 : 0), gz); bar.rotation.order = 'YXZ'; bar.rotation.set(e > 0 ? 0.025 : 0, ry, 0); // one bar sags
      }
      { const [bx, bz] = L2W(3, -2), ball = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), lam({ color: '#e9e4d6', roughness: 0.7 })); ball.castShadow = true; c.add(ball, X(bx), hP(bx, bz) + 0.3, bz); }
      W.poi.pitch = at(fx, fz); W.poi.pitch.c = corners(fx, fz).slice(0, 4);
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
      /* the crag of Paravakar, after a photograph taken from the village: a great rounded dome of broken rock in the middle, a sharp spire
         standing apart on the left, a long jagged ridge on the right, small pinnacles between, and tilted ledges of rock on the grass below.
         One height grid over the hill: the mesh is made from it and feet stand on it, so the cross on the dome can be reached. */
      {
        const vl = Math.hypot(top.x - C0[0], top.z - C0[1]) || 1, nx = (top.x - C0[0]) / vl, nzv = (top.z - C0[1]) / vl, ex = -nzv, ez = nx; // n: away from the village; e: to the right, seen from it
        const dome = (e, n, ce, cn, re, rn, h) => { const r = Math.hypot((e - ce) / re, (n - cn) / rn); return r >= 1 ? 0 : h * (0.5 * ss(1, 0.5, r) + 0.5 * Math.pow(1 - r * r, 0.7)); }; // cliffs below, a rounded crown
        const horn = (e, n, ce, cn, re, rn, h, p) => { const r = Math.hypot((e - ce) / re, (n - cn) / rn); return r >= 1 ? 0 : h * Math.pow(1 - r, p); };
        const ledge = (e, n, ce, cn, len, wid, h, tilt) => { const u = (e - ce) / len, cn2 = cn + (e - ce) * tilt + 9 * (nz(e / 40 + cn, 3) - 0.5); if (Math.abs(u) >= 1) return 0; const v = (n - cn2) / wid; if (Math.abs(v) >= 1) return 0; return h * ss(1, 0.7, Math.abs(u)) * (v < 0 ? ss(-1, -0.75, v) : 1 - v) * ss(0.3, 0.5, nz(e / 17 + cn * 0.3, 5)); }; // a broken band: a face to the village, a back that sinks into the slope
        const E0 = -255, E1 = 250, N0 = -185, N1 = 90;
        const crag = (e, n) => {
          const jag = 0.75 + 0.5 * nz(e / 11 + 40, 2); // the skyline of the ridge goes up and down
          let H = Math.max(
            dome(e, n, 0, 0, 92, 64, 94), dome(e, n, -40, -26, 62, 40, 60), dome(e, n, 44, -30, 56, 34, 50), dome(e, n, 2, -52, 52, 22, 30), // the dome, its two shoulders and its foot
            horn(e, n, -196, -4, 30, 27, 72, 0.7), dome(e, n, -190, 0, 42, 36, 24), // the spire on the left, on its own foot
            dome(e, n, -124, 8, 40, 28, 22) * jag, horn(e, n, -98, -10, 13, 12, 34, 0.8), horn(e, n, -70, -44, 9, 9, 20, 0.9), // the low crags between, with two teeth
            dome(e, n, 150, 4, 78, 30, 40) * jag, dome(e, n, 206, -2, 40, 30, 54) * jag, horn(e, n, 104, -10, 15, 14, 34, 0.9), // the ridge on the right, highest at its far end
            horn(e, n, -22, -84, 10, 9, 26, 0.9), dome(e, n, 40, -80, 46, 13, 16) * jag, // the pinnacle and the cliff band under the dome
            ledge(e, n, 96, -118, 70, 11, 15, -0.12), ledge(e, n, 140, -152, 62, 10, 12, -0.1), ledge(e, n, -70, -128, 34, 9, 10, 0.08), ledge(e, n, 30, -164, 36, 8, 8, -0.05));
          if (H <= 0) return 0;
          const f = nz(e / 8 + 3, n / 8 + 7), f2 = nz(e / 2.6 + 11, n / 2.6 + 2), gully = Math.pow(Math.abs(2 * nz(e / 5 + 20, n / 30) - 1), 0.6); // gullies run down the faces
          H *= 0.74 + 0.2 * f + 0.16 * gully; const step = 7 + 5 * f; H = lerp(H, (Math.floor(H / step) + 0.5) * step, 0.42 * ss(2, 9, H)) + (f2 - 0.5) * 1.5 * ss(0, 4, H); // broken into tiers and blocks
          return Math.max(0, H);
        };
        const gapR = (x, z) => { let g = 1e9; for (const r of roads) for (let i = 0; i + 1 < r.pts.length; i++) { const p = r.pts[i], q = r.pts[i + 1]; if (Math.min(Math.abs(p[0] - x), Math.abs(q[0] - x)) > 90 || Math.min(Math.abs(p[1] - z), Math.abs(q[1] - z)) > 90) continue; const dx = q[0] - p[0], dz = q[1] - p[1], t = clamp(((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); g = Math.min(g, Math.hypot(x - p[0] - dx * t, z - p[1] - dz * t) - r.w / 2); } return g; };
        const ST = 3, NE = Math.round((E1 - E0) / ST), NN = Math.round((N1 - N0) / ST), W1 = NE + 1, HH = new Float32Array(W1 * (NN + 1)), pos = [], cA = [], cW = [], cS = [], idx = [];
        const wxz = (e, n) => [top.x + ex * e + nx * n, top.z + ez * e + nzv * n];
        for (let j = 0; j <= NN; j++) for (let i = 0; i <= NE; i++) { // heights first: no rock on a road, in a yard or at the rim of the grid
          const e = E0 + i * ST, n = N0 + j * ST; let H = crag(e, n); if (H > 0) { const [x, z] = wxz(e, n); H *= ss(2, 14, gapR(x, z)) * ss(0, 4, Math.min(i, j, NE - i, NN - j)); if (H > 0 && taken.get(ck(x, z)) === 1) H = 0; }
          HH[j * W1 + i] = H;
        }
        const hAt = (i, j) => HH[clamp(j, 0, NN) * W1 + clamp(i, 0, NE)];
        const HR = (x, z) => { const e = ((x - top.x) * ex + (z - top.z) * ez - E0) / ST, n = ((x - top.x) * nx + (z - top.z) * nzv - N0) / ST; if (e < 0 || n < 0 || e >= NE || n >= NN) return 0; const i = Math.floor(e), j = Math.floor(n), u = e - i, v = n - j; return lerp(lerp(hAt(i, j), hAt(i + 1, j), u), lerp(hAt(i, j + 1), hAt(i + 1, j + 1), u), v); };
        const L = (v) => Math.pow(clamp(v, 0, 1), 2.2), mix3 = (c, t, k) => { c[0] = lerp(c[0], t[0], k); c[1] = lerp(c[1], t[1], k); c[2] = lerp(c[2], t[2], k); };
        for (let j = 0; j <= NN; j++) for (let i = 0; i <= NE; i++) {
          const e = E0 + i * ST, n = N0 + j * ST, [x, z] = wxz(e, n), H = hAt(i, j), g = hP(x, z);
          pos.push(X(x), g + (H > 0.05 ? H : -1), z);
          const sl = Math.hypot(hAt(i + 1, j) - hAt(i - 1, j), hAt(i, j + 1) - hAt(i, j - 1)) / (2 * ST), f = nz(e / 6 + 1, n / 6 + 9), f2 = nz(e / 1.7 + 4, n / 1.7 + 6), f3 = nz(e / 22 + 8, n / 22 + 1), flat = ss(0.75, 0.25, sl);
          const c = [lerp(0.66, 0.8, f), lerp(0.6, 0.72, f), lerp(0.52, 0.62, f)]; // pale grey-brown rock
          mix3(c, [0.74, 0.55, 0.42], ss(0.5, 0.8, f3) * 0.55); mix3(c, [0.6, 0.62, 0.6], ss(0.6, 0.9, 1 - f3) * 0.4); // rusty faces and grey ones
          const band = 0.5 + 0.5 * Math.sin(H * 0.9 + f * 5); mix3(c, [0.5, 0.45, 0.4], band * 0.22 * (1 - flat)); // the layers of the rock show on the cliffs
          const dark = ss(1.2, 3.5, sl) * 0.3 + ss(0.62, 0.3, f2) * 0.2; c[0] *= 1 - dark; c[1] *= 1 - dark; c[2] *= 1 - dark; // cracks and overhangs
          const w = [c[0] * 0.92, c[1] * 0.94, c[2]], sp = c.slice(), turf = flat * ss(0.3, 0.55, f2 * 0.5 + f * 0.6) * 0.92, low = ss(5, 0.5, H) * 0.75 * flat; // grass climbs the foot of the rock
          mix3(w, [0.93, 0.95, 0.98], flat * ss(0.2, 0.5, f + 0.2)); // snow lies on the shelves
          mix3(c, [0.52, 0.6, 0.3], Math.max(turf, low)); mix3(c, [0.3, 0.44, 0.2], turf * ss(0.55, 0.8, f) * 0.8); // summer grass and scrub on every shelf
          mix3(sp, [0.5, 0.66, 0.3], Math.max(turf, low)); mix3(w, [0.9, 0.92, 0.95], low * 0.8);
          cA.push(L(c[0]), L(c[1]), L(c[2])); cW.push(L(w[0]), L(w[1]), L(w[2])); cS.push(L(sp[0]), L(sp[1]), L(sp[2]));
          if (H > 1.2) taken.set(ck(x, z), 2);
        }
        for (let j = 0; j < NN; j++) for (let i = 0; i < NE; i++) { const p = j * W1 + i, q = p + 1, r = p + W1, t = r + 1; if (Math.max(HH[p], HH[q], HH[r], HH[t]) < 0.3) continue; if (Math.abs(HH[p] - HH[t]) < Math.abs(HH[q] - HH[r])) idx.push(p, r, t, p, t, q); else idx.push(p, r, q, q, r, t); } // split each square along its flatter diagonal
        const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        const cols = { winter: new THREE.Float32BufferAttribute(cW, 3), spring: new THREE.Float32BufferAttribute(cS, 3), summer: new THREE.Float32BufferAttribute(cA, 3) }; cg.setAttribute('color', cols.summer); cg.setIndex(idx); cg.computeVertexNormals(); cg.computeBoundingSphere();
        { const nA = cg.attributes.normal; let up = 0; for (let i = 0; i < nA.count; i += 97) up += nA.getY(i); if (up < 0) { const ix = cg.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } cg.computeVertexNormals(); } } // faces look outwards whichever way the hill lies
        const cm = lam({ color: '#ffffff', vertexColors: true, roughness: 0.96, bump: 1.8, map: T.ground, flatShading: true });
        const me = new THREE.Mesh(cg, cm); me.castShadow = me.receiveShadow = true; scene.add(me); W.solids.push(me);
        seasonal.push((wn, sea) => { cg.setAttribute('color', wn ? cols.winter : cols[sea] || cols.summer); });
        const xs = [], zs = []; for (const [e, n] of [[E0, N0], [E1, N0], [E0, N1], [E1, N1]]) { const [x, z] = wxz(e, n); xs.push(X(x)); zs.push(z); }
        VZ.bridges.push({ x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), f: (x, z) => { const H = HR(x - SX, z); return H > 0.05 ? hP(x - SX, z) + H : null; } }); // feet and wheels stand on the rock
        // bushes and small trees on the shelves and in the gullies, as in the photograph
        for (let k = 0, n = 0; k < 2600 && n < 110; k++) { const i = 2 + Math.floor(rnd() * (NE - 4)), j = 2 + Math.floor(rnd() * (NN - 4)), H = hAt(i, j); if (H < 2) continue; const sl = Math.hypot(hAt(i + 1, j) - hAt(i - 1, j), hAt(i, j + 1) - hAt(i, j - 1)) / (2 * ST); if (sl > 0.45) continue; const [x, z] = wxz(E0 + i * ST, N0 + j * ST); VZ.addTree(X(x), hP(x, z) + H - 0.3, z, rr(2.4, 4.6), pk([0, 1, 2, 5])); n++; }
        top.h += HR(top.x, top.z); W.poi.crag = at(top.x - nx * 150, top.z - nzv * 150); W.cragInfo = { n: [nx, nzv], H: HR };
      }
      const wood = col('#5a4632');
      c.add(new THREE.Mesh(c.box(0.3, 6.5, 0.3), wood), X(top.x), top.h + 3.2, top.z); c.add(new THREE.Mesh(c.box(2.6, 0.3, 0.3), wood), X(top.x), top.h + 5, top.z);
      for (let i = 0; i < 7; i++) { const a = i * 0.9; const s = rr(0.4, 0.8); put('pRock', X(top.x + Math.cos(a) * 1.1), top.h + 0.2, top.z + Math.sin(a) * 1.1, a * 3, s, s, s, '#e6dfd6'); }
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
    // how far a point is from the edge of the nearest road, and a push that moves it clear of all of them
    const roadAt = (x, z) => { let best = null; for (const r of roads) { const hw = (r.w + (r.paved ? 2 : 1.5)) / 2; for (let i = 0; i + 1 < r.pts.length; i++) { const a = r.pts[i], b = r.pts[i + 1], ex = b[0] - a[0], ez = b[1] - a[1], L2 = ex * ex + ez * ez; if (L2 < 0.01) continue; const t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / L2, 0, 1), px = a[0] + ex * t, pz = a[1] + ez * t, gap = Math.hypot(x - px, z - pz) - hw; if (!best || gap < best.gap) best = { gap, px, pz, ex, ez }; } } return best; };
    const offRoad = (x, z, need) => { for (let k = 0; k < 14; k++) { const n = roadAt(x, z); if (!n || n.gap >= need) return [x, z]; let vx = x - n.px, vz = z - n.pz; const l = Math.hypot(vx, vz); if (l < 0.05) { const e = Math.hypot(n.ex, n.ez); vx = -n.ez / e; vz = n.ex / e; } else { vx /= l; vz /= l; } const m = need - n.gap + 0.4; x += vx * m; z += vz * m; } return null; };
    VZ.PAR.roadGap = (x, z) => { const n = roadAt(x, z); return n ? n.gap : 1e9; };
    for (const r of roads) {
      if (r.k <= 1 && r.pts.length > 1) {
        const A = resample(r.pts, 60), line = [], o = r.w / 2 + 4;
        A.forEach((p, i) => { const [dx, dz] = dirAt(A, i), q = offRoad(p[0] - dz * o, p[1] + dx * o, 2.5); if (q && !busy(q[0], q[1], 1)) line.push([X(q[0]), q[1]]); });
        if (line.length > 1) { const e = line[line.length - 1]; line.push([e[0] + 1.5, e[1]]); VZ.xt.poleLine(c, wires, line, 1e9); } // one pole at each point
      }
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
      if (u < 0.16) { VZ.addTree(X(x), hP(x, z), z, rr(3.4, 6), 5); taken.set(ck(x, z), 2); }
      else if (u > 0.62 && u < 0.74) { put('woodpile', X(x), hP(x, z) + 0.6, z, a, 0.9, 1.2, 3); taken.set(ck(x, z), 2); }
      else if (u >= 0.74 && u < 0.84 && c.IL.vHay) { const s = rr(1.3, 1.9); put('vHay', X(x), hP(x, z) - 0.1, z, a, s, s * 1.5, s, '#c9ad6a'); c.collider(X(x), z, s * 0.8, s * 0.8); hold(x, z, 2); }
    }

    /* ---------- trees where the aerial picture has them: orchards and poplars in the village, woods in the ravines and by the water;
       scrub and rocks on the dry slopes ---------- */
    {
      const home = (x, z) => houses.some((b) => Math.abs(b.x - x) < 38 && Math.abs(b.z - z) < 38);
      for (let gx = -BX + 10; gx < BX - 10; gx += 7) for (let gz = -BZ + 10; gz < BZ - 10; gz += 7) {
        const x = gx + rr(-3.2, 3.2), z = gz + rr(-3.2, 3.2), u = rnd(), t = treeAt(x, z);
        if (u < t * 0.52) {
          if (busy(x, z, 2)) continue;
          const v = rnd(), y = hP(x, z) - 0.15;
          if (home(x, z)) { if (v < 0.09) VZ.addTree(X(x), y, z, rr(14, 21), 4); else if (v < 0.74) VZ.addTree(X(x), y, z, rr(3.6, 6.4), 5); else VZ.addTree(X(x), y, z, rr(8, 12), pk([0, 1])); }
          else if (lake(x + 28, z) + lake(x - 28, z) + lake(x, z + 28) + lake(x, z - 28) > 0) { if (v < 0.4) VZ.addTree(X(x), y, z, rr(12, 18), 4); else VZ.addTree(X(x), y, z, rr(6, 11), pk([0, 2])); }
          else VZ.addTree(X(x), y, z, rr(6, 9) + 5 * t * rnd(), pk([0, 1, 2, 2, 1, 0, 5]));
        } else if (u > 0.93) {
          const sl = slope(x, z) / 8; if (sl < 0.12 || busy(x, z, 2)) continue;
          if (u > 0.982) { if (sl < 0.7 && greenAt(x, z) < 0.5) VZ.addTree(X(x), hP(x, z) - 0.1, z, rr(1.5, 3.2), pk([1, 2, 5])); } // thorn and scrub oak
          else if (sl > 0.36) { const s = rr(0.4, 1.7); put('pRock', X(x), hP(x, z) - s * 0.15, z, rr(0, 6.28), s * rr(0.8, 1.4), s * rr(0.55, 1), s, pk(['#ffffff', '#e8e0d4', '#d8d2cc'])); if (s > 1.15) c.collider(X(x), z, s * 0.75, s * 0.75); taken.set(ck(x, z), 2); }
        }
      }
    }

    /* ---------- the patvar's intake tower: a concrete drum in the water, an octagonal tower with battlements on it,
       a rust-red steel truss footbridge to the dam; its dark reflection lies on the open water ---------- */
    function intake(tx, tz, dx, dz) {
      const V3 = (x, y, z) => new THREE.Vector3(x, y, z), UPV = V3(0, 1, 0), ONE = V3(1, 1, 1), K = new VZ.geo.Kit(), O8 = PI / 8;
      const M = (x, y, z, ry = 0) => new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UPV, ry), ONE);
      const bx = (key, w, h, d, x, y, z, ry, color) => K.add(key, new THREE.BoxGeometry(w, h, d), color, M(x, y, z, ry));
      const beam = (key, a, b, w, h, color) => { const d = b.clone().sub(a), L = d.length(); K.add(key, new THREE.BoxGeometry(w, L, h), color, new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UPV, d.normalize()), ONE)); };
      const th = Math.atan2(dx, dz), wx = (lx, lz) => tx + Math.cos(th) * lx + Math.sin(th) * lz, wz = (lx, lz) => tz - Math.sin(th) * lx + Math.cos(th) * lz; // local → village coordinates
      // where the bridge lands: the first dry ground towards the dam, at the height of its crest
      let s1 = 30, crest = LAKE + 3;
      for (let s = 6; s < 140; s += 0.5) if (hP(wx(0, s), wz(0, s)) > LAKE + 0.8) { for (let t = s; t < s + 30; t += 0.5) crest = Math.max(crest, hP(wx(0, t), wz(0, t))); s1 = s; break; }
      const deck = clamp(crest, LAKE + 3, LAKE + 7.5);
      for (let s = s1; s < s1 + 30; s += 0.25) if (hP(wx(0, s), wz(0, s)) >= deck - 0.05) { s1 = s + 0.4; break; }
      const bed = hP(tx, tz) - 1, RB = 4.3, RC = 5.2, R = 3.4, HT = 8.6, top = deck + HT, rA = R * Math.cos(O8);
      const g = new THREE.Group(); g.position.set(X(tx), 0, tz); g.rotation.y = th;
      const mesh = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
      const canvasTex = (w, h, draw) => { const [cn, cg] = VZ.cv(w, h); draw(cg, w, h); const t = new THREE.CanvasTexture(cn); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t; };
      // the drum: dark wet concrete below and just above the water, drier and lighter higher up
      const wl = (LAKE - 0.3 - bed) / (deck - 1.1 - bed);
      const drumT = canvasTex(256, 256, (cg, w, h) => {
        for (let y = 0; y < h; y++) { const v = 1 - y / h, wet = v < wl ? 1 : 1 - ss(wl, wl + 0.22, v), l = lerp(0.55, 0.27, wet); cg.fillStyle = `rgb(${l * 240},${l * 238},${l * 232})`; cg.fillRect(0, y, w, 1); }
        for (let i = 0; i < 2600; i++) { const a = rr(0.02, 0.09); cg.fillStyle = rnd() < 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,255,250,${a})`; cg.fillRect(rr(0, w), rr(0, h), rr(1, 4), rr(1, 4)); }
        for (let i = 0; i < 40; i++) { const x = rr(0, w); cg.fillStyle = 'rgba(30,32,28,0.12)'; cg.fillRect(x, 0, rr(2, 6), h * rr(0.3, 0.8)); } // rust and water streaks
        for (let k = 1; k < 4; k++) { cg.fillStyle = 'rgba(0,0,0,0.18)'; cg.fillRect(0, h * (1 - wl) * (k / 4), w, 2); } // pour lines
      });
      mesh(new THREE.CylinderGeometry(RB, RB + 0.4, deck - 1.1 - bed, 32, 1, true), lam({ map: drumT, roughness: 0.85, bump: 1.4 })).position.y = (deck - 1.1 + bed) / 2;
      const lightC = lam({ map: T.sidewalk, color: '#bdb8ae', bump: 1.6 });
      mesh(new THREE.CylinderGeometry(RC, RB, 0.8, 32), lightC).position.y = deck - 0.7; // the flared collar
      mesh(new THREE.CylinderGeometry(RC, RC, 0.3, 32), lightC).position.y = deck - 0.15; // the walkway round the tower
      // the octagonal tower: beige plaster with faded brick-red paint, red corners and a red band under the battlements
      const wallT = canvasTex(1024, 512, (cg, w, h) => {
        cg.fillStyle = '#d8cab0'; cg.fillRect(0, 0, w, h);
        for (let i = 0; i < 90; i++) { cg.fillStyle = pk(['rgba(166,84,66,', 'rgba(186,118,104,', 'rgba(150,70,56,']) + rr(0.08, 0.3) + ')'; cg.beginPath(); cg.ellipse(rr(0, w), rr(0, h), rr(12, 70), rr(10, 60), rr(0, 3), 0, 7); cg.fill(); } // faded paint
        for (let k = 0; k < 8; k++) { const x = (k * w) / 8; cg.fillStyle = 'rgba(160,78,60,0.85)'; cg.fillRect(x - 11, 0, 22, h); } // corners
        cg.fillStyle = 'rgba(158,76,58,0.9)'; cg.fillRect(0, 0, w, 46); cg.fillStyle = 'rgba(176,112,98,0.75)'; cg.fillRect(0, h - 34, w, 34); // bands
        for (let i = 0; i < 160; i++) { cg.fillStyle = `rgba(${pk(['150,144,134', '120,112,104', '228,220,204'])},${rr(0.25, 0.6)})`; cg.beginPath(); cg.ellipse(rr(0, w), rr(0, h), rr(2, 14), rr(2, 9), rr(0, 3), 0, 7); cg.fill(); } // peeled spots
        for (let i = 0; i < 4000; i++) { cg.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,250,240'},${rr(0.02, 0.07)})`; cg.fillRect(rr(0, w), rr(0, h), rr(1, 3), rr(1, 3)); }
        for (let i = 0; i < 70; i++) { const x = rr(0, w), y = rr(40, 140), gr = cg.createLinearGradient(0, y, 0, y + rr(120, 380)); gr.addColorStop(0, 'rgba(70,58,48,0.16)'); gr.addColorStop(1, 'rgba(70,58,48,0)'); cg.fillStyle = gr; cg.fillRect(x, y, rr(3, 12), 400); } // grime runs
        const gb = cg.createLinearGradient(0, h - 120, 0, h); gb.addColorStop(0, 'rgba(60,50,40,0)'); gb.addColorStop(1, 'rgba(60,50,40,0.25)'); cg.fillStyle = gb; cg.fillRect(0, h - 120, w, 120);
      });
      const oct = new THREE.CylinderGeometry(R, R, HT, 8, 1, true, -O8).toNonIndexed(); oct.computeVertexNormals();
      mesh(oct, lam({ map: wallT, roughness: 0.92, bump: 1.2 })).position.y = deck + HT / 2;
      const beige = '#d4c6ab', terra = ['#a4553f', '#9a4e3b', '#ad6550'], FR = '#b7bab6', DARK = '#16191b';
      for (let i = 0; i < 8; i++) { // cornice, two merlons a face, the roof slab
        const a = i * (PI / 4), ra = (R + 0.25) * Math.cos(O8), fw = 2 * (R + 0.25) * Math.sin(O8);
        bx('wall', fw + 0.02, 0.4, 0.5, Math.sin(a) * (ra - 0.2), top + 0.2, Math.cos(a) * (ra - 0.2), a, beige);
        for (const t of [-0.25, 0.25]) bx('wall', fw * 0.3, 0.95, 0.42, Math.sin(a) * (ra - 0.2) + Math.cos(a) * fw * t, top + 0.87, Math.cos(a) * (ra - 0.2) - Math.sin(a) * fw * t, a, pk(terra));
        bx('wall', fw * 0.2, 0.3, 0.44, Math.sin(a) * (ra - 0.2), top + 0.55, Math.cos(a) * (ra - 0.2), a, beige); // the low wall in the gap
        if (i === 0) { // the door on the bridge side
          bx('wall', 1.3, 2.4, 0.1, Math.sin(a) * (rA + 0.01), deck + 1.2, Math.cos(a) * (rA + 0.01), a, '#3c4a4c'); bx('wall', 1.5, 0.12, 0.16, Math.sin(a) * (rA + 0.03), deck + 2.46, Math.cos(a) * (rA + 0.03), a, FR);
          continue;
        }
        const wy = deck + HT * 0.52, ww = 0.66, wh = 3.3, o = (d) => [Math.sin(a) * (rA + d), Math.cos(a) * (rA + d)];
        let [px, pz] = o(0.015); bx('wall', ww, wh, 0.06, px, wy, pz, a, DARK); // the dark inside
        [px, pz] = o(0.05);
        for (const s of [-1, 1]) bx('wall', 0.07, wh + 0.07, 0.07, px + Math.cos(a) * s * (ww / 2), wy, pz - Math.sin(a) * s * (ww / 2), a, FR);
        for (let k = 0; k <= 5; k++) bx('wall', ww, k % 5 ? 0.045 : 0.07, 0.06, px, wy - wh / 2 + (k * wh) / 5, pz, a, FR); // 5 panes
        [px, pz] = o(0.12); bx('wall', ww + 0.3, 0.1, 0.26, px, wy - wh / 2 - 0.08, pz, a, beige); bx('wall', ww + 0.24, 0.16, 0.12, px, wy + wh / 2 + 0.1, pz, a, pk(terra));
      }
      bx('wall', R * 1.9, 0.25, R * 1.9, 0, top + 0.05, 0, O8, '#5a5650');
      // the footbridge: a deck truss under a narrow walkway, rails on both sides
      const s0 = RC - 0.15, L = s1 - s0, n = Math.max(3, Math.round(L / 2.5)), bl = L / n, HW = 0.9, yb = deck - 1.75, yt = deck - 0.22, RUST = ['#5c2822', '#6e2c24', '#64291f', '#57251f'];
      for (const sx of [-HW, HW]) {
        for (const y of [yb, yt]) { bx('steel', 0.07, 0.3, L, sx, y, s0 + L / 2, 0, pk(RUST)); for (const f of [-0.135, 0.135]) bx('steel', 0.24, 0.04, L, sx, y + f, s0 + L / 2, 0, pk(RUST)); } // I-beam chords
        for (let k = 0; k <= n; k++) bx('steel', 0.14, yt - yb, 0.14, sx, (yb + yt) / 2, s0 + k * bl, 0, pk(RUST));
        for (let k = 0; k < n; k++) { const z0 = s0 + k * bl, z1 = z0 + bl; beam('steel', V3(sx, k % 2 ? yt : yb, z0), V3(sx, k % 2 ? yb : yt, z1), 0.1, 0.12, pk(RUST)); }
      }
      for (let k = 0; k < n; k++) { const z0 = s0 + k * bl, z1 = z0 + bl; beam('steel', V3(-HW, yb, z0), V3(HW, yb, z1), 0.06, 0.06, RUST[0]); beam('steel', V3(HW, yb, z0), V3(-HW, yb, z1), 0.06, 0.06, RUST[0]); } // bracing underneath
      for (let k = 0; k <= n; k += 2) { const z = s0 + k * bl; beam('steel', V3(-HW, yb, z), V3(HW, yt, z), 0.06, 0.06, RUST[1]); beam('steel', V3(HW, yb, z), V3(-HW, yt, z), 0.06, 0.06, RUST[1]); bx('steel', HW * 2, 0.12, 0.12, 0, yt, z, 0, RUST[2]); }
      bx('steel', HW * 2 + 0.3, 0.07, L, 0, deck - 0.035, s0 + L / 2, 0, '#4b4642'); // the walkway grating
      const TEAL = ['#6b8e93', '#78909c'], post = (x, z, y = deck) => bx('rail', 0.05, 1.05, 0.05, x, y + 0.52, z, 0, pk(TEAL));
      for (const sx of [-HW - 0.1, HW + 0.1]) { for (let z = s0; z <= s1 + 0.01; z += 1.5) post(sx, z); for (const y of [0.55, 1.05]) bx('rail', 0.06, 0.05, L, sx, deck + y, s0 + L / 2, 0, TEAL[1]); }
      { // rails round the walkway, open towards the bridge
        let prev = null; const RR = RC - 0.12;
        for (let d = 18; d <= 342; d += 18) { const a = (d * PI) / 180, x = Math.sin(a) * RR, z = Math.cos(a) * RR; post(x, z); if (prev) for (const y of [0.55, 1.05]) beam('rail', V3(prev[0], deck + y, prev[1]), V3(x, deck + y, z), 0.05, 0.05, TEAL[1]); prev = [x, z]; }
      }
      // a pier half-way, and the abutment on the dam
      const np = Math.max(1, Math.round(L / 20)); // piers every 20 m or so
      for (let i = 1; i <= np; i++) { const pz = s0 + (L * i) / (np + 1), pierY = hP(wx(0, pz), wz(0, pz)) - 1;
      if (pierY < yb - 1) { mesh(new THREE.CylinderGeometry(0.55, 0.65, yb - pierY, 16), lam({ map: drumT, roughness: 0.85, bump: 1.4 })).position.set(0, (yb + pierY) / 2, pz); bx('steel', HW * 2 + 0.5, 0.3, 0.6, 0, yb - 0.3, pz, 0, '#3b2a26'); } }
      { const ay = hP(wx(0, s1), wz(0, s1)) - 1; bx('conc', 2.8, deck - ay, 1.4, 0, (deck + ay) / 2 - 0.05, s1 + 0.5, 0, '#a9a49a'); }
      const KB = K.build(), vc = (o) => lam({ vertexColors: true, ...o });
      mesh(KB.wall, vc({ roughness: 0.9 })); mesh(KB.steel, vc({ roughness: 0.7, metalness: 0.35 })); mesh(KB.rail, vc({ roughness: 0.5, metalness: 0.4 })); mesh(KB.conc, vc({ roughness: 0.95 }));
      scene.add(g);
      // standing on it: the walkway and the bridge are ground; the tower and the rails are walls
      const toL = (x, z) => { const ex = x - X(tx), ez = z - tz; return [Math.cos(th) * ex - Math.sin(th) * ez, Math.sin(th) * ex + Math.cos(th) * ez]; };
      VZ.bridges.push({ x0: X(tx) - s1 - 8, x1: X(tx) + s1 + 8, z0: tz - s1 - 8, z1: tz + s1 + 8, f: (x, z) => { const [lx, lz] = toL(x, z), r = Math.hypot(lx, lz); return (r < RC && r > R - 0.2) || (Math.abs(lx) < HW + 0.1 && lz > 0 && lz < s1) ? deck : null; } });
      for (let d = 0; d < 360; d += 30) c.collider(X(wx(Math.sin((d * PI) / 180) * (R - 0.6), Math.cos((d * PI) / 180) * (R - 0.6))), wz(Math.sin((d * PI) / 180) * (R - 0.6), Math.cos((d * PI) / 180) * (R - 0.6)), 0.9, 0.9);
      for (let d = 18; d <= 342; d += 9) { const a = (d * PI) / 180; c.collider(X(wx(Math.sin(a) * (RC + 0.1), Math.cos(a) * (RC + 0.1))), wz(Math.sin(a) * (RC + 0.1), Math.cos(a) * (RC + 0.1)), 0.25, 0.25); }
      for (const sx of [-HW - 0.35, HW + 0.35]) for (let z = s0 + 0.5; z < s1 - 0.5; z += 0.6) c.collider(X(wx(sx, z)), wz(sx, z), 0.2, 0.2);
      // the reflection: the same shapes upside down under the water line, drawn only where the water is seen (stencil)
      const ys = LAKE - 0.3, mir = g.clone(), mm = new THREE.MeshBasicMaterial({ color: '#1b2022', side: THREE.DoubleSide, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, opacity: 0.55, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.EqualStencilFunc, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, stencilZPass: THREE.KeepStencilOp });
      mir.scale.y = -1; mir.position.y = 2 * ys; mir.traverse((o) => { if (o.isMesh) { o.material = mm; o.castShadow = o.receiveShadow = false; o.renderOrder = -1; } }); scene.add(mir);
      seasonal.push((wn) => { mir.visible = !wn; });
      W.poi.intake = at(wx(0, s0 + 1), wz(0, s0 + 1));
    }

    /* ---------- what else the map knows: the dam, the river below it, cemeteries, the power line, a spring ---------- */
    {
      const B = c.box, conc = lam({ map: T.sidewalk, color: '#b6b2a8', bump: 1.4 }), LP = (f) => flatPts(f);
      if (LD.dam) { // parapets along the crest, and the intake tower standing in the water
        const q = box4(LP(LD.dam)), cs = Math.cos(q.ry), sn = Math.sin(q.ry), n = Math.ceil(q.w / 10);
        for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n - 0.5) * q.w, o = s * (q.d / 2 + 0.6), x = q.x + cs * t + sn * o, z = q.z - sn * t + cs * o; if (lake(x, z) > 0.3) continue; put('ledge', X(x), hP(x, z) + 0.45, z, q.ry, q.w / n - 0.5, 0.95, 0.4, '#b9b5ab'); }
        { // the tower stands off the straight stretch of the H37 along the dam, 78% of the way from its west bend to its east bend (as on the aerial picture)
          let seg = null;
          for (const r of roads) if (r.k <= 1) for (let i = 0; i + 1 < r.pts.length; i++) { const [a, b] = [r.pts[i], r.pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (Math.hypot((a[0] + b[0]) / 2 - q.x, (a[1] + b[1]) / 2 - q.z) < 160 && (!seg || L > seg.L)) seg = { a, b, L }; }
          const [w, e] = seg.a[0] < seg.b[0] ? [seg.a, seg.b] : [seg.b, seg.a], ux = (e[0] - w[0]) / seg.L, uz = (e[1] - w[1]) / seg.L, px = w[0] + ux * seg.L * 0.78, pz = w[1] + uz * seg.L * 0.78;
          let nx = -uz, nz = ux; if (lake(px + nx * 50, pz + nz * 50) < lake(px - nx * 50, pz - nz * 50)) { nx = -nx; nz = -nz; } // out over the water
          let off = 30; while (off < 80 && [-6, 0, 6].some((d) => lake(px + nx * (off + d), pz + nz * (off + d)) < 0.9)) off += 2; // the whole drum in the water
          off += 18; // and well out from the bank: a long footbridge
          intake(px + nx * off, pz + nz * off, -nx, -nz); // the bridge points straight back at the road, square to it
        }
        W.poi.dam = at(q.x, q.z);
      }
      const water = lam({ color: '#56686e', roughness: 0.25, ...strip, transparent: false, depthWrite: true });
      for (const f of LD.river) { let run = []; const flush = () => { if (run.length > 2) ribbon(run, 5, water, 0.12, 12); run = []; }; for (const p of resample(LP(f), 10)) { if (inMap(p[0], p[1]) && lake(p[0], p[1]) < 0.3 && !(LD.dam && Math.hypot(p[0] - W.poi.dam.x + SX, p[1] - W.poi.dam.z) < 40)) run.push(p); else flush(); } flush(); }
      if (!c.IL.pGrave) { const gg = B(1, 1, 1); gg.translate(0, 0.5, 0); gg.computeBoundingSphere(); c.inst('pGrave', gg, lam({ map: T.sidewalk, color: '#ffffff', bump: 1.5 }), true, { cell: 160, maxD: 260 }); }
      LD.cem.forEach((f, ci) => {
        const p = LP(f), q = box4(p), xs = p.map((a) => a[0]), zs = p.map((a) => a[1]), cs = Math.cos(q.ry), sn = Math.sin(q.ry); if (!inMap(q.x, q.z)) return;
        for (let a = -q.w / 2; a < q.w / 2; a += 3.4) for (let b = -q.d / 2; b < q.d / 2; b += 2.6) {
          const x = q.x + cs * a + sn * b + rr(-0.4, 0.4), z = q.z - sn * a + cs * b + rr(-0.4, 0.4); if (rnd() < 0.24 || !inside(p, x, z) || busy(x, z)) continue;
          const tall = rnd() < 0.14, y = hP(x, z) - 0.1; put('pGrave', X(x), y, z, q.ry + rr(-0.08, 0.08), tall ? 0.62 : rr(0.5, 0.8), tall ? rr(1.6, 2.1) : rr(0.75, 1.25), tall ? 0.24 : 0.16, pk(['#c4c0ba', '#a09d98', '#d6c2b4', '#b8b2a8', '#77757a']));
          if (rnd() < 0.5) put('pGrave', X(x + sn * 0.9), y, z + cs * 0.9, q.ry, 0.7, 0.14, 1.7, '#cfcac0'); taken.set(ck(x, z), 2);
        }
        void xs; void zs; if (!W.poi.cem || Math.hypot(q.x - C0[0], q.z - C0[1]) < Math.hypot(W.poi.cem.x - SX - C0[0], W.poi.cem.z - C0[1])) W.poi.cem = at(q.x, q.z); void ci;
      });
      if (LD.spring) { // a stone block with a spout and a trough
        const [x, z] = spot(LD.spring[0], LD.spring[1], 3), y = hP(x, z), st = lam({ map: T.sidewalk, color: '#a59c90', bump: 2 });
        c.add(new THREE.Mesh(B(2.2, 1.7, 0.8), st), X(x), y + 0.8, z); c.add(new THREE.Mesh(B(2.5, 0.22, 1.0), st), X(x), y + 1.76, z); c.add(new THREE.Mesh(B(0.08, 0.08, 0.5), col('#4a4a4c')), X(x), y + 0.95, z + 0.6);
        c.add(new THREE.Mesh(B(1.8, 0.5, 0.9), st), X(x), y + 0.2, z + 1.1); c.add(new THREE.Mesh(B(1.5, 0.06, 0.6), col('#7f9aa6')), X(x), y + 0.44, z + 1.1); c.collider(X(x), z + 0.5, 1.2, 1); hold(x, z, 3); W.poi.spring = at(x, z + 2.6);
      }
      // the 110 kV line: lattice towers where the map has them
      const kit = new VZ.geo.Kit(), V3 = (x, y, z) => new THREE.Vector3(x, y, z), UPV = V3(0, 1, 0), ONE = V3(1, 1, 1);
      const bar = (a, b, th) => { const dv = b.clone().sub(a), L = dv.length(); kit.add('a', new THREE.BoxGeometry(th, L, th), '#7f878c', new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UPV, dv.normalize()), ONE)); };
      const hw = (y) => (y < 17 ? 2.6 - (2.1 * y) / 17 : 0.5), CR = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
      for (let y = 0; y < 24.9; ) { const y1 = y + (y < 16.9 ? 4.25 : 2), a = hw(y), b = hw(y1); CR.forEach(([sx, sz], i) => { const [tx, tz] = CR[(i + 1) % 4]; bar(V3(sx * a, y, sz * a), V3(sx * b, y1, sz * b), 0.2); bar(V3(sx * b, y1, sz * b), V3(tx * b, y1, tz * b), 0.1); bar(V3(sx * a, y, sz * a), V3(tx * b, y1, tz * b), 0.09); }); y = y1; }
      for (const [y, L] of [[18, 3.7], [21, 3.2], [24, 2.7]]) { bar(V3(-L, y, 0), V3(L, y, 0), 0.18); bar(V3(-L, y, 0), V3(0, y + 1.3, 0), 0.09); bar(V3(L, y, 0), V3(0, y + 1.3, 0), 0.09); }
      const pg = kit.build().a; pg.computeBoundingSphere(); c.inst('pPylon', pg, VZ.modelMat.trim, true, { cell: 600, maxD: 1500 });
      const hv = VZ.xt.Wires(scene);
      for (const f of LD.lines) {
        const p = LP(f).filter((a) => Math.abs(a[0]) < HALF - 60 && Math.abs(a[1]) < HALF - 60).map((a) => offRoad(a[0], a[1], 4.5) || a); let prev = null; // a tower never stands on a road
        p.forEach((a, i) => {
          const [dx, dz] = dirAt(p, i), ry = Math.atan2(-dx, -dz), y = hP(a[0], a[1]), tip = (lx, ly) => [X(a[0] + Math.cos(ry) * lx), y + ly - 0.5, a[1] - Math.sin(ry) * lx], tips = [tip(-3.7, 18), tip(3.2, 21), tip(-2.7, 24)];
          put('pPylon', X(a[0]), y - 0.3, a[1], ry); if (inMap(a[0], a[1])) { c.collider(X(a[0]), a[1], 2.4, 2.4); hold(a[0], a[1], 4); }
          if (prev) tips.forEach((t, k) => hv.span(prev[k], t, 6)); prev = tips;
        });
      }
      hv.done(); { const ln = scene.children[scene.children.length - 1]; if (ln.isLineSegments) ln.material = new THREE.LineBasicMaterial({ color: 0x70757c, transparent: true, opacity: 0.5 }); }
    }

    /* ---------- grass: tufts all round the player, wherever nothing is built, ploughed or under water ---------- */
    {
      const GN = 4600, STEP = 0.85, RMAX = 30, [gc, gg] = VZ.cv(256, 128);
      for (let i = 0; i < 130; i++) { const x0 = 128 + rr(-50, 50), lean = rr(-40, 40) + (x0 - 128) * 0.9, hh = rr(36, 124), l = Math.round(rr(165, 255)); gg.strokeStyle = 'rgb(' + l + ',' + l + ',' + Math.round(l * 0.9) + ')'; gg.lineWidth = rr(1.7, 3.3); gg.lineCap = 'round'; gg.beginPath(); gg.moveTo(x0, 130); gg.quadraticCurveTo(x0 + lean * 0.25, 128 - hh * 0.6, x0 + lean, 128 - hh); gg.stroke(); }
      const src = gg.getImageData(0, 0, 256, 128).data, out = new Uint8Array(256 * 128 * 4);
      for (let y = 0; y < 128; y++) for (let x = 0; x < 256; x++) { const i = (y * 256 + x) * 4, o = ((127 - y) * 256 + x) * 4, a = src[i + 3]; out[o] = a > 8 ? src[i] : 205; out[o + 1] = a > 8 ? src[i + 1] : 205; out[o + 2] = a > 8 ? src[i + 2] : 186; out[o + 3] = a; }
      const gt = new THREE.DataTexture(out, 256, 128, THREE.RGBAFormat); gt.encoding = THREE.sRGBEncoding; gt.magFilter = THREE.LinearFilter; gt.minFilter = THREE.LinearMipmapLinearFilter; gt.generateMipmaps = true; gt.needsUpdate = true;
      const mat = lam({ map: gt, alphaTest: 0.3, roughness: 1, bump: 0 }), P3 = [], U3 = [], N3 = [], I3 = [];
      for (let k = 0; k < 2; k++) { const a = (k * PI) / 2 + 0.4, cx = Math.cos(a) * 0.5, cz = Math.sin(a) * 0.5, b = k * 4; P3.push(-cx, 0, -cz, cx, 0, cz, cx, 1, cz, -cx, 1, -cz); U3.push(0, 0, 1, 0, 1, 1, 0, 1); for (let i = 0; i < 4; i++) N3.push(0, 1, 0); I3.push(b, b + 1, b + 2, b, b + 2, b + 3, b, b + 2, b + 1, b, b + 3, b + 2); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P3, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N3, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U3, 2)); geo.setIndex(I3);
      const im = new THREE.InstancedMesh(geo, mat, GN); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(GN * 3), 3); im.frustumCulled = false; im.receiveShadow = true; im.count = 0; im.visible = false; scene.add(im);
      const M = im.instanceMatrix.array, CA = im.instanceColor.array, L = (v) => Math.pow(v, 2.2); let lx = 1e9, lz = 1e9, lw = null, winter = true, sea = 'winter';
      seasonal.push((wn, s) => { winter = wn; sea = s; });
      VZ.PAR.update = (px, pz, q) => { // q: the graphics setting; no grass on the two lowest
        if (px < 12000 || q === 'low' || q === 'retro') { im.visible = false; lx = 1e9; return; }
        const RAD = q === 'high' ? RMAX : 23;
        if (Math.hypot(px - lx, pz - lz) < 2.2 && lw === sea) return; lx = px; lz = pz; lw = sea; im.visible = true;
        const cx = px - SX, i0 = Math.floor((cx - RAD) / STEP), i1 = Math.ceil((cx + RAD) / STEP), j0 = Math.floor((pz - RAD) / STEP), j1 = Math.ceil((pz + RAD) / STEP); let n = 0;
        for (let i = i0; i <= i1 && n < GN; i++) for (let j = j0; j <= j1 && n < GN; j++) {
          let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); h = (h ^ (h >>> 16)) >>> 0;
          const a = (h & 1023) / 1023, b = ((h >>> 10) & 1023) / 1023, e = ((h >>> 20) & 1023) / 1023, x = (i + a) * STEP, z = (j + b) * STEP, d = Math.hypot(x - cx, z - pz);
          if (d > RAD || e < (winter ? 0.4 : 0.16) || taken.has(ck(x, z))) continue;
          const lk = lake(x, z); if (lk > 0.42) continue;
          const inn = inMap(x, z), t = inn ? toneAt(x, z) : 0.5, gr = inn ? greenAt(x, z) : 0.3; if (t < 0.27 && e < 0.86 && lk < 0.05) continue; // ploughed plots stay nearly bare
          const s = (0.55 + e * 0.75) * (1 - ss(RAD * 0.7, RAD, d)), reed = lk > 0.05, sx = s * 0.95, sy = s * (reed ? 1.7 : 0.5) * (winter ? 0.85 : 1), th = a * 6.283, cs = Math.cos(th) * sx, sn = Math.sin(th) * sx, o = n * 16;
          M[o] = cs; M[o + 1] = 0; M[o + 2] = -sn; M[o + 3] = 0; M[o + 4] = 0; M[o + 5] = sy; M[o + 6] = 0; M[o + 7] = 0; M[o + 8] = sn; M[o + 9] = 0; M[o + 10] = cs; M[o + 11] = 0; M[o + 12] = X(x); M[o + 13] = hP(x, z) - 0.05; M[o + 14] = z; M[o + 15] = 1;
          const v = (0.86 + 0.24 * b) * (0.68 + 0.5 * t), g2 = winter ? 0 : clamp(gr * 0.9 + (a - 0.5) * 0.4, 0, 1), gs = sea === 'spring' ? [0.46, 0.3, 0.68, 0.6, 0.27, 0.19] : sea === 'summer' ? [0.66, 0.4, 0.68, 0.58, 0.33, 0.2] : [0.72, 0.5, 0.64, 0.53, 0.4, 0.29], cr = (winter ? 0.78 : lerp(gs[0], gs[1], g2)) * v, cg2 = (winter ? 0.71 : lerp(gs[2], gs[3], g2)) * v, cb = (winter ? 0.52 : lerp(gs[4], gs[5], g2)) * v;
          CA[n * 3] = L(Math.min(1, cr)); CA[n * 3 + 1] = L(Math.min(1, cg2)); CA[n * 3 + 2] = L(Math.min(1, cb)); n++;
        }
        im.count = n; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
      };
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
    poi('The dam', 'An earth dam about 330 m long holds the reservoir. The road to Aygepar runs past it.', W.poi.dam, 40);
    poi('Intake tower', 'The octagonal tower of the patvar, with battlements, and its red iron footbridge. The gate wheels inside let the water down to the fields.', W.poi.intake, 12);
    poi('Village entrance', 'The arch with the name of the village over the road.', W.poi.arch, 10);
    poi('Football pitch', 'The old school pitch: two rusty goals and more bare earth than grass.', W.poi.pitch, 24);
    poi('Cemetery', 'Old stones and new ones. Every family of the village has a corner here.', W.poi.cem, 30);
    poi('Spring', 'A stone spring by the road. The water runs all winter.', W.poi.spring, 8);
    poi('The hill above Paravakar', 'The whole village below, and the hills of the border beyond.', W.poi.summit, 20);

    /* ---------- map image ---------- */
    {
      const S = 1600, sc = S / (2 * HALF), [cn, g] = VZ.cv(S, S), P = (v) => (v + HALF) * sc;
      g.fillStyle = '#ddd6c6'; g.fillRect(0, 0, S, S);
      for (let px = 0; px < S; px += 8) for (let py = 0; py < S; py += 8) { const h = hP(px / sc - HALF, py / sc - HALF), d = h - hP(px / sc - HALF + 20, py / sc - HALF + 20); g.fillStyle = `rgba(${d > 0 ? '60,70,40' : '255,255,245'},${Math.min(0.3, Math.abs(d) / 22)})`; g.fillRect(px, py, 8, 8); }
      const poly = (p, cc) => { g.fillStyle = cc; g.beginPath(); p.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](P(x), P(z))); g.closePath(); g.fill(); };
      for (let px = 0; px < S; px += 4) for (let py = 0; py < S; py += 4) { const x = px / sc - HALF, z = py / sc - HALF; if (!inMap(x, z)) continue; const t = treeAt(x, z); if (t > 0.25) { g.fillStyle = 'rgba(96,124,72,' + (t * 0.5).toFixed(2) + ')'; g.fillRect(px, py, 4, 4); } }
      for (const f of LD.cem) poly(flatPts(f), 'rgba(120,120,112,0.5)');
      if (LD.dam) poly(flatPts(LD.dam), '#8a8478');
      g.strokeStyle = 'rgba(70,70,80,0.55)'; g.lineWidth = 1.2; g.setLineDash([7, 5]); for (const f of LD.lines) { g.beginPath(); flatPts(f).forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](P(x), P(z))); g.stroke(); } g.setLineDash([]);
      g.fillStyle = '#8fb4c8'; for (let px = 0; px < S; px += 3) for (let py = 0; py < S; py += 3) if (lake(px / sc - HALF, py / sc - HALF) > 0.3) g.fillRect(px, py, 3, 3);
      g.fillStyle = 'rgba(40,36,30,0.28)'; g.fillRect(0, 0, S, P(-BZ)); g.fillRect(0, P(BZ), S, S); g.fillRect(0, 0, P(-BX), S); g.fillRect(P(BX), 0, S, S); // beyond the mapped area
      for (const pass of [0, 1]) for (const r of roads.slice().sort((a, b) => b.k - a.k)) { g.strokeStyle = pass ? (r.k === 0 ? '#ffe2a0' : r.k > 3 ? '#efe6d2' : '#ffffff') : '#9a9286'; g.lineWidth = Math.max(1.6, (r.w + (pass ? 0 : 2.6)) * sc * 1.6); g.lineJoin = g.lineCap = 'round'; g.beginPath(); r.pts.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](P(x), P(z))); g.stroke(); }
      for (const b of list) poly(b.p, b.o.key ? '#c08a6a' : '#a99c88');
      poly(W.poi.pitch.c, '#9aa86a');
      W.regions[1] = { cx: SX, cz: 0, half: HALF, name: 'Paravakar', map: cn, scale: sc, roads, houses: list.map((b) => b.p) };
    }
  };
})();
