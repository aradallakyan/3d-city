/* Vanadzor '93 — building details: window frames, balconies, entrances, parapets, pipes (instanced, drawn only nearby) */
(function () {
  const PI = Math.PI, { Kit, T, rbox, bar } = VZ.geo, M = VZ.modelMat;
  let seed = 31337;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const B = (w, h, d, x = 0, y = 0, z = 0) => [new THREE.BoxGeometry(w, h, d), T(x, y, z)];
  const one = (f) => { const k = new Kit(); f((s, c = '#fff') => k.add('a', s[0], c, s[1]), k); return k.build().a; };
  const white = VZ.mat({ color: '#fff', vertexColors: true, roughness: 0.85 });

  VZ.defineBuildingParts = function (inst) {
    const near = { cell: 90, maxD: 130 }, mid = { cell: 130, maxD: 260 }, far = { cell: 220 };
    // local space: wall plane at z = 0, outside is +z. Window cell is 3 m wide, its centre at x = 0, cell floor at y = 0
    inst('wFrame', one((a) => { // reveal, casement bars, sill with a lip of snow
      for (const s of [-1, 1]) a(B(0.09, 1.78, 0.13, s * 0.8, 1.545, 0.05)); a(B(1.69, 0.09, 0.13, 0, 2.39, 0.05));
      a(B(0.055, 1.6, 0.05, 0, 1.545, 0.03)); a(B(1.5, 0.05, 0.05, 0, 1.83, 0.03)); a(B(1.86, 0.06, 0.26, 0, 0.71, 0.1), '#b9b7b0');
    }), white, false, near);
    inst('wArch', one((a) => {
      const R = 0.92, r = 0.78, s = new THREE.Shape(); s.moveTo(-R, 0.68); s.lineTo(R, 0.68); s.lineTo(R, 1.875); s.absarc(0, 1.875, R, 0, PI, false); s.lineTo(-R, 0.68);
      const h = new THREE.Path(); h.moveTo(-r, 0.76); h.lineTo(-r, 1.875); h.absarc(0, 1.875, r, PI, 0, true); h.lineTo(r, 0.76); h.lineTo(-r, 0.76); s.holes.push(h);
      a([new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false, curveSegments: 7 }), T()], '#fff'); a(B(0.05, 1.8, 0.05, 0, 1.66, 0.03)); a(B(1.5, 0.05, 0.05, 0, 1.83, 0.03)); a(B(0.2, 0.3, 0.2, 0, 2.78, 0.08)); a(B(2.05, 0.08, 0.28, 0, 0.68, 0.12));
    }), white, false, near);
    const slab = (a) => { a(B(2.8, 0.14, 1.15, 0, 0, 0.57), '#a5a19a'); a(B(2.8, 0.05, 0.05, 0, -0.09, 1.1), '#77736c'); };
    inst('bSlab', one(slab), white, true, mid);
    inst('bBars', one((a, k) => { // iron railing
      const c = '#fff'; for (const y of [0.14, 1.02]) { a(B(2.76, 0.045, 0.045, 0, y, 1.1), c); for (const s of [-1, 1]) a(B(0.045, 0.045, 1.08, s * 1.36, y, 0.56), c); }
      for (let i = 0; i <= 18; i++) a(B(0.022, 0.9, 0.022, -1.36 + i * 0.151, 0.58, 1.1), c); for (const s of [-1, 1]) for (let i = 1; i < 7; i++) a(B(0.022, 0.9, 0.022, s * 1.36, 0.58, i * 0.155), c); void k;
    }), white, true, near);
    inst('bPanel', one((a) => { // ribbed sheet-metal front
      a(B(2.8, 0.95, 0.04, 0, 0.55, 1.1)); for (const s of [-1, 1]) a(B(0.04, 0.95, 1.1, s * 1.38, 0.55, 0.55)); a(B(2.86, 0.06, 0.1, 0, 1.05, 1.1), '#c8c4ba');
      for (let i = 0; i < 14; i++) a(B(0.05, 0.9, 0.03, -1.3 + i * 0.2, 0.55, 1.13), '#d6d6d6');
    }), white, true, mid);
    inst('bGlazed', one((a) => { // home-made glazing over the panel
      for (const x of [-1.37, -0.46, 0.46, 1.37]) a(B(0.07, 1.65, 0.07, x, 1.9, 1.1)); for (const s of [-1, 1]) { a(B(0.07, 1.65, 0.07, s * 1.37, 1.9, 0.08)); a(B(0.06, 0.06, 1.1, s * 1.37, 2.0, 0.55)); }
      a(B(2.8, 0.06, 0.06, 0, 2.28, 1.1)); a(B(2.84, 0.08, 0.1, 0, 2.7, 1.1)); a(B(2.95, 0.05, 1.28, 0, 2.77, 0.62), '#a9adaf');
    }), white, true, mid);
    const gm = VZ.mat({ color: '#5d6c76', roughness: 0.06, metalness: 0.35, emissive: '#000' });
    inst('bGlass', one((a) => { a(B(2.7, 1.62, 0.02, 0, 1.9, 1.09)); for (const s of [-1, 1]) a(B(0.02, 1.62, 1.05, s * 1.36, 1.9, 0.55)); }), gm, false, mid);
    inst('bCloth', one((a) => { a(B(0.5, 0.62, 0.015, 0, -0.31, 0)); }), white, false, near);
    inst('bLine', one((a) => { a(B(2.7, 0.012, 0.012, 0, 0, 0), '#444'); }), white, false, near);
    inst('bJunk', one((a) => { a(B(0.5, 0.4, 0.4, 0, 0.27, 0), '#8a6a48'); a(B(0.36, 0.3, 0.34, 0.5, 0.22, 0.05), '#5a6f7c'); a(B(0.9, 0.05, 0.12, 0.1, 0.5, 0.1), '#9a7a50'); }), white, false, near);
    inst('snowPad', one((a) => { a([rbox(1, 1, 1, 0.3), T()]); }), VZ.snowMat, false, { cell: 130, maxD: 170, winter: true });

    inst('porch', one((a, k) => { // entrance: surround, double door with glass, steps, posts, lamp
      for (const s of [-1, 1]) a(B(0.3, 2.75, 0.34, s * 1.08, 1.37, 0.1), '#a39e95'); a(B(2.46, 0.4, 0.34, 0, 2.6, 0.1), '#a39e95'); a(B(1.9, 2.5, 0.06, 0, 1.2, 0.03), '#14110f');
      for (const s of [-1, 1]) { const x = s * 0.46; a(B(0.88, 2.3, 0.06, x, 1.22, 0.09), '#5a3a26'); a(B(0.6, 0.75, 0.02, x, 0.62, 0.125), '#6d4830'); a(B(0.56, 0.95, 0.02, x, 1.72, 0.125), '#26313a'); a(B(0.03, 0.95, 0.03, x, 1.72, 0.135), '#5a3a26'); a(B(0.03, 0.22, 0.05, s * 0.1, 1.15, 0.15), '#b9b6ac'); }
      a(B(3.1, 0.16, 1.9, 0, 0.08, 0.95), '#97938b'); a(B(2.6, 0.14, 0.45, 0, 0.05, 2.05), '#8c8880');
      a(B(3.2, 0.16, 2.0, 0, 2.95, 0.95), '#a5a19a'); a(B(3.26, 0.1, 0.06, 0, 2.9, 1.95), '#6f6b64'); bar(k, 'a', [[-1.4, 0.15, 1.75], [-1.4, 2.9, 1.75]], 0.05, '#5c6468', 8, false); bar(k, 'a', [[1.4, 0.15, 1.75], [1.4, 2.9, 1.75]], 0.05, '#5c6468', 8, false);
      a([new THREE.SphereGeometry(0.11, 10, 8), T(0, 2.72, 0.42)], '#e8e2cc');
      for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) a(B(1.5, 0.04, 0.11, s * 2.75, 0.45, 0.5 + i * 0.13), '#7c5634'); a(B(1.5, 0.22, 0.04, s * 2.75, 0.75, 0.42), '#7c5634'); for (const e of [-0.6, 0.6]) a(B(0.08, 0.44, 0.42, s * 2.75 + e, 0.22, 0.62), '#6d6a64'); }
    }), white, true, mid);
    inst('ledge', new THREE.BoxGeometry(1, 1, 1), VZ.mat({ color: '#fff', roughness: 0.9 }), true, far);
    inst('vent', one((a) => { a(B(1.2, 1.3, 0.7, 0, 0.65, 0), '#9c5f48'); a(B(1.4, 0.1, 0.9, 0, 1.5, 0), '#8d8a84'); for (const x of [-0.5, 0.5]) a(B(0.1, 0.2, 0.6, x, 1.37, 0), '#77736c'); }), white, true, far);
    const pipe = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
    inst('tubeV', pipe, VZ.mat({ color: '#fff', roughness: 0.6, metalness: 0.2 }), false, mid); inst('tubeH', pipe.clone().rotateZ(PI / 2), VZ.mat({ color: '#fff', roughness: 0.6, metalness: 0.1 }), false, mid);
    inst('chimney', one((a) => { a(B(0.6, 1, 0.6, 0, 0.5, 0), '#96543f'); a(B(0.74, 0.08, 0.74, 0, 1.0, 0), '#8a8680'); a(B(0.3, 0.12, 0.3, 0, 1.06, 0), '#1c1a18'); }), white, true, mid);
  };

  const FR = { khr: ['#e6e2d8', '#d8d4c8', '#9fb3bf'], panel: ['#e2dfd6', '#c9c6bc'], ochre: ['#efe6d2'], tuff: ['#e2cdb4', '#d6bda2'], brick: ['#ddd6c6', '#e8e4da'] };
  const BALC = ['#7c8a86', '#8a7a5e', '#6e8296', '#96705a', '#a8a496', '#5f7a66', '#b0a070'], CLOTH = ['#f2f2ee', '#b8473c', '#4a6ea8', '#d8b64a', '#6a9a5c', '#d8a0b4', '#e8e4dc'];
  /* b: { x, z, w, d, h, y, floors, type, doors: [{ side, col }], gas }.  Sides: 0 +x, 1 −x, 4 +z, 5 −z (matches box faces) */
  VZ.dressBuilding = function (put, b) {
    const { x, z, w, d, h, y, floors, type } = b, arch = type === 'tuff', fc = pick(FR[type]), theme = pick(BALC);
    for (const side of [0, 1, 4, 5]) {
      const alongX = side > 3, L = alongX ? w : d, n = VZ.columns(L), cw = L / n, ry = side === 0 ? PI / 2 : side === 1 ? -PI / 2 : side === 4 ? 0 : PI, c = Math.cos(ry), s = Math.sin(ry), off = (alongX ? d : w) / 2;
      const at = (lx, lz) => [x + c * lx + s * (off + lz), z - s * lx + c * (off + lz)]; // wall-local → world
      const long = L >= 20, pat = pick([[0, 3], [1, 2], [1], [0, 2], [2]]), per = pick([4, 4, 5]), dc = b.doors.filter((q) => q.side === side).map((q) => q.col);
      for (let i = 0; i < n; i++) {
        const lx = (i + 0.5) * cw - L / 2, balc = long && pat.includes(i % per) && !dc.includes(i) && i > 0 && i < n - 1;
        for (let f = 0; f < floors; f++) {
          if (f === 0 && dc.includes(i)) continue;
          const yy = y + f * 3, [px, pz] = at(lx, 0);
          put(arch ? 'wArch' : 'wFrame', px, yy, pz, ry, cw / 3, 1, 1, fc);
          if (!balc || f === 0) continue;
          const col = rnd() < 0.55 ? theme : pick(BALC), g = rnd(), yb = yy - 0.02;
          put('bSlab', px, yb, pz, ry);
          if (g < 0.34) { put('bPanel', px, yb, pz, ry, 1, 1, 1, col); put('bGlazed', px, yb, pz, ry, 1, 1, 1, pick(['#e6e2d6', '#a8845c', '#8fa3ad', '#d9d3c2'])); put('bGlass', px, yb, pz, ry); }
          else {
            put(g < 0.62 ? 'bBars' : 'bPanel', px, yb, pz, ry, 1, 1, 1, g < 0.62 ? pick(['#3f4a48', '#5b6a70', '#6a4a3c']) : col);
            const [sx, sz] = at(lx, 1.1); put('snowPad', sx, yb + 1.09, sz, ry, 2.8, 0.09, 0.15);
            if (rnd() < 0.45) { const [qx, qz] = at(lx, 1.0); put('bLine', qx, yb + 2.15, qz, ry); for (let k = 0; k < 4; k++) if (rnd() < 0.8) { const [kx, kz] = at(lx - 0.95 + k * 0.63, 1.0); put('bCloth', kx, yb + 2.14, kz, ry, 0.8 + rnd() * 0.35, 0.7 + rnd() * 0.8, 1, pick(CLOTH)); } }
            if (rnd() < 0.35) { const [jx, jz] = at(lx - 0.7, 0.45); put('bJunk', jx, yb, jz, ry); }
          }
        }
      }
      for (const col of dc) { const lx = (col + 0.5) * cw - L / 2, [px, pz] = at(lx, 0), [sx, sz] = at(lx, 0.95); put('porch', px, y, pz, ry); put('snowPad', sx, y + 3.07, sz, ry, 3.1, 0.2, 1.9); }
      // downpipe at the corner, yellow gas main above the ground floor
      const [dx, dz] = at(-L / 2 + 0.25, 0.1); put('tubeV', dx, y + h / 2, dz, 0, 0.065, h, 0.065, '#8f9492');
      if (long && side !== 5 && side !== 1) { const [gx, gz] = at(0, 0.1); put('tubeH', gx, y + 3.02, gz, ry, L - 0.5, 0.035, 0.035, '#c9a63a'); }
    }
    // plinth, cornice and parapet
    const stone = arch ? '#8c5f4a' : '#86827a', cor = arch ? '#d9bb9c' : '#b4b0a6';
    for (const [sx, sz, ox, oz] of [[w + 0.16, 0.12, 0, d / 2], [w + 0.16, 0.12, 0, -d / 2], [0.12, d + 0.16, w / 2, 0], [0.12, d + 0.16, -w / 2, 0]]) {
      put('ledge', x + ox, y + 0.3, z + oz, 0, sx, 0.6, sz, stone); put('ledge', x + ox * 1.0, y + h - 0.12, z + oz, 0, sx + (ox ? 0.3 : 0.2), 0.24, sz + (ox ? 0.2 : 0.3), cor);
      put('ledge', x + ox * 0.985, y + h + 0.3, z + oz * 0.985, 0, sx, 0.65, sz + 0.1, cor); put('snowPad', x + ox * 0.985, y + h + 0.66, z + oz * 0.985, 0, sx + 0.06, 0.16, sz + 0.2);
    }
    const n = Math.max(2, Math.round(Math.max(w, d) / 14)); for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n - 0.5) * 0.9; put('vent', x + (w >= d ? t * w : (i % 2 ? 1.5 : -1.5)), y + h, z + (w >= d ? (i % 2 ? 1.5 : -1.5) : t * d), w >= d ? 0 : PI / 2); }
  };
  VZ.columns = (L) => Math.max(1, Math.floor(L / 3 + 0.05));
})();
