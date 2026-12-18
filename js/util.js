/* Vanadzor '93 — shared helpers: random, noise, terrain, procedural textures */
(function () {
  const VZ = (window.VZ = {});

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  VZ.rng = mulberry32(1993);
  VZ.R = (a, b) => a + (b - a) * VZ.rng();
  VZ.RI = (a, b) => Math.floor(VZ.R(a, b + 1));
  VZ.pick = (arr) => arr[Math.floor(VZ.rng() * arr.length)];
  VZ.ss = (e0, e1, x) => {
    const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };
  VZ.lerp = (a, b, t) => a + (b - a) * t;
  VZ.clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- value noise ---------- */
  const perm = new Uint8Array(512);
  {
    const p = [...Array(256).keys()];
    const r = mulberry32(7);
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [p[i], p[j]] = [p[j], p[i]];
    }
    for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  }
  const hash = (i, j) => perm[perm[i & 255] + (j & 255)] / 255;
  function noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  VZ.fbm = (x, y, o = 4) => {
    let s = 0, a = 0.5, f = 1, n = 0;
    for (let i = 0; i < o; i++) { s += a * noise(x * f, y * f); n += a; a *= 0.5; f *= 2; }
    return s / n;
  };

  /* ---------- terrain: the Pambak valley ---------- */
  // River runs west → east through the city.
  VZ.riverZ = (x) => 60 + 6 * Math.sin(x / 110) + 4 * Math.sin(x / 43 + 1);
  VZ.RIVER_W = 13;

  // Relief: flat valley floor for the city, wooded foothills, then the Bazum range (north) and
  // the Pambak range (south) rising to ~900 m above the valley, with ridged crests.
  /* Paravakar: a hill village north-east of the city, with its mountain behind it */
  VZ.PV = {
    village: { x: 560, z: -600 }, peak: { x: 900, z: -990 }, lake: { x: 735, z: -455, y: 58, r: 55 },
    roads: [
      { w: 5, b: 34, pts: [[360, -300, 0.05], [400, -332, 1], [448, -392, 8], [488, -460, 22], [518, -520, 40], [544, -570, 56], [560, -600, 62], [640, -640, 64], [690, -650, 66]] },
    ],
  };
  VZ.nearPVRoad = (x, z, pad) => {
    for (const R of VZ.PV.roads) for (let i = 0; i < R.pts.length - 1; i++) {
      const a = R.pts[i], b = R.pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2));
      if (Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < R.w + pad) return true;
    }
    return false;
  };
  const heightV = (x, z) => {
    const ss = VZ.ss, fbm = VZ.fbm;
    const north = ss(-320, -900, z);
    const south = ss(260, 820, z);
    const ew = ss(760, 1500, Math.abs(x));
    const m = Math.max(north, south, ew);
    let h = 0;
    if (m > 0) {
      const big = 0.55 + 0.7 * fbm(x / 320 + 11, z / 320 - 4, 4);
      h += m * m * 300 * big;
      h += m * 30 * (fbm(x / 70, z / 70, 3) - 0.5);
      const far = Math.max(ss(-650, -2600, z), ss(560, 2400, z), ss(1300, 3300, Math.abs(x)));
      if (far > 0) {
        const rd = 1 - Math.abs(2 * fbm(x / 520 + 3, z / 520 + 9, 5) - 1);
        h += Math.pow(far, 1.4) * 820 * (0.35 + 0.85 * rd * rd) * (0.7 + 0.5 * fbm(x / 1400 - 2, z / 1400 + 5, 2));
        h += far * 60 * (fbm(x / 140 + 5, z / 140, 3) - 0.5);
      }
    }
    // river channel
    const d = Math.abs(z - VZ.riverZ(x));
    if (d < 15.5) h -= 2.6 * (1 - ss(VZ.RIVER_W, 15.5, d));
    return h;
  };

  VZ.SX = 20000; // Paravakar, see paravakar.js
  VZ.NX = -20000; // Noyemberyan, see noyemberyan.js
  VZ.height = (x, z) => (x > 12000 ? VZ.heightP(x - VZ.SX, z) : x < -12000 ? VZ.heightN(x - VZ.NX, z) : heightV(x, z));
  VZ.region = (x) => (x > 12000 ? 1 : x < -12000 ? 2 : 0); // 0 Vanadzor, 1 Paravakar, 2 Noyemberyan
  VZ.inShamshadin = (x) => x > 12000;

  // bridges: filled in by world.js — [{x0,x1,z0,z1}]
  VZ.bridges = [];
  /* ---------- level roads: the surface is flat from edge to edge (no sideways tilt), at the height of the highest ground under it,
     with an earth bank (1 : 1.5) down to the ground wherever it stands above it. The ground under people and cars follows them. ---------- */
  const deck = new Map(), DK = (i, j) => (i + 50000) * 1e5 + (j + 50000);
  VZ.deckAt = (x, z) => {
    const L = deck.get(DK(Math.floor(x / 4), Math.floor(z / 4))); if (!L) return -1e9; let best = -1e9;
    let on = 1e9, yOn = 0; // on a road: the height of the nearest centre line, which has no steps where two pieces join
    for (const s of L) { const ex = s[3] - s[0], ez = s[4] - s[1], l2 = ex * ex + ez * ez || 1; let t = ((x - s[0]) * ex + (z - s[1]) * ez) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const d = Math.hypot(x - s[0] - ex * t, z - s[1] - ez * t), y = s[2] + (s[5] - s[2]) * t;
      if (d <= s[6]) { if (d < on) { on = d; yOn = y; } } else { const h = y - (d - s[6]) / 1.5; if (h > best) best = h; } }
    if (on < 1e9) return yOn;
    return best;
  };
  // round the corners of a road: each corner is cut a few metres back, three times over (6, 3, 1.5 m), so bends become curves
  VZ.smoothLine = (p, cut = 6) => {
    for (let it = 0; it < 3; it++, cut /= 2) {
      if (p.length < 3) return p;
      const o = [p[0]];
      for (let i = 1; i + 1 < p.length; i++) {
        const a = p[i - 1], v = p[i], b = p[i + 1], la = Math.hypot(v[0] - a[0], v[1] - a[1]) || 1, lb = Math.hypot(b[0] - v[0], b[1] - v[1]) || 1;
        const turn = Math.abs(Math.atan2((v[0] - a[0]) * (b[1] - v[1]) - (v[1] - a[1]) * (b[0] - v[0]), (v[0] - a[0]) * (b[0] - v[0]) + (v[1] - a[1]) * (b[1] - v[1])));
        if (turn < 0.05) { o.push(v); continue; }
        const ka = Math.min(0.25, cut / la), kb = Math.min(0.25, cut / lb);
        o.push([v[0] - (v[0] - a[0]) * ka, v[1] - (v[1] - a[1]) * ka], [v[0] + (b[0] - v[0]) * kb, v[1] + (b[1] - v[1]) * kb]);
      }
      o.push(p[p.length - 1]); p = o;
    }
    return p;
  };
  // o: { pts: local [x, z] centre line, w: width, span: width over which the ground is read (default w), mat, bank: material for the banks,
  //      lift, uw: metres per texture repeat along, tileU: repeat across too, h: local ground height, X: local → world x, scene, step }
  VZ.flatRoad = function (o) {
    const { w, h, X } = o, span = o.span || w, st = o.step || 4, hw = w / 2, P = [];
    for (let i = 0; i < o.pts.length - 1; i++) { const [ax, az] = o.pts[i], [bx, bz] = o.pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / st)); for (let k = 0; k < n; k++) P.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]); }
    P.push(o.pts[o.pts.length - 1]); if (P.length < 2) return;
    // the direction along the road, flat (y = 0): the width runs square to it, also flat
    const Dr = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
    const Y = P.map((p, i) => { const [dx, dz] = Dr[i]; let m = -1e9; for (const a of [-st / 2, 0, st / 2]) for (let s = -span / 2; s <= span / 2 + 1e-6; s += Math.max(0.8, span / 8)) m = Math.max(m, h(p[0] + dx * a - dz * s, p[1] + dz * a + dx * s)); return m + o.lift; });
    const G = Y.slice(); // the road may never go under the ground
    for (let pass = 0; pass < 8; pass++) { const S = Y.slice(); for (let i = 0; i < Y.length; i++) { let s = 0, n = 0; for (let j = Math.max(0, i - 3); j <= Math.min(Y.length - 1, i + 3); j++) { s += S[j]; n++; } Y[i] = Math.max(G[i], s / n); } } // smooth rises and falls
    if (o.pins) P.forEach((p, i) => { for (const J of o.pins) { const d = Math.hypot(p[0] - J.x, p[1] - J.z); if (d < J.r + 16) { const k = VZ.ss(J.r, J.r + 16, d); Y[i] = VZ.lerp(J.y + o.lift, Y[i], k); if (k > 0) Y[i] = Math.max(Y[i], VZ.lerp(J.y + o.lift, G[i], k)); } } }); // roads that meet come in at the same height
    const m = Math.max(2, Math.ceil(w / 2.4) + 1), pos = [], uv = [], idx = [], bp = [], bu = [], bi = []; let len = 0;
    P.forEach((p, i) => {
      const [dx, dz] = Dr[i], rx = -dz, rz = dx, y = Y[i]; if (i) len += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]);
      for (let k = 0; k < m; k++) { const of = (k / (m - 1) - 0.5) * w; pos.push(X(p[0] + rx * of), y, p[1] + rz * of); uv.push(o.tileU ? (k / (m - 1)) * (w / o.uw) : k / (m - 1), len / (o.uw || 16)); if (i && k) { const v = i * m + k; idx.push(v - m - 1, v - m, v - 1, v - m, v, v - 1); } }
      for (const s of [-1, 1]) { // the bank on this side
        const ex = p[0] + rx * hw * s, ez = p[1] + rz * hw * s; let d = 0.4, ox = ex, oz = ez;
        for (; d < 9; d += 0.4) { ox = ex + rx * d * s; oz = ez + rz * d * s; if (y - d / 1.5 <= h(ox, oz)) break; }
        const b = bp.length / 3; bp.push(X(ex), y - 0.03, ez, X(ox), Math.max(h(ox, oz) - 0.2, y - d / 1.5), oz); bu.push(ex / 7, ez / 7, ox / 7, oz / 7);
        if (i) { const q = b - 4; bi.push(q, q + 1, b, q + 1, b + 1, b); }
      }
    });
    for (let i = 0; i + 1 < P.length; i++) { // for the ground under feet and wheels
      const s = [X(P[i][0]), P[i][1], Y[i], X(P[i + 1][0]), P[i + 1][1], Y[i + 1], hw], r = hw + 4;
      for (let a = Math.floor((Math.min(s[0], s[3]) - r) / 4); a <= Math.floor((Math.max(s[0], s[3]) + r) / 4); a++) for (let b = Math.floor((Math.min(s[1], s[4]) - r) / 4); b <= Math.floor((Math.max(s[1], s[4]) + r) / 4); b++) { const k = DK(a, b); let L = deck.get(k); if (!L) deck.set(k, (L = [])); L.push(s); }
    }
    const mk = (p, u, ix, mat, up) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); if (up) { const n = g.attributes.normal; if (n.getY(0) < 0) for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); } const me = new THREE.Mesh(g, mat); me.receiveShadow = true; o.scene.add(me); };
    mk(pos, uv, idx, o.mat, true); if (o.bank) mk(bp, bu, bi, o.bank, false);
  };

  VZ.ground = (x, z) => {
    for (const b of VZ.bridges) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) { if (!b.f) return b.y ?? 0.1; const y = b.f(x, z); if (y !== null) return y; } // f: a bridge that is not a plain box
    const h = VZ.height(x, z);
    if (x > 12000) return Math.max(h, VZ.PAR.ice(x - VZ.SX, z), VZ.deckAt(x, z)); // the frozen reservoir of Paravakar, the roads
    if (x < -12000) return Math.max(h, -1.05, VZ.deckAt(x, z));
    return Math.max(h, -1.05);
  };

  /* ---------- canvas textures ---------- */
  function cv(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return [c, c.getContext('2d')];
  }
  VZ.cv = cv;
  function tex(c, rx = 1, ry = rx) {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = 4;
    return t;
  }
  VZ.tex = tex;
  function grain(g, w, h, n, alpha) {
    for (let i = 0; i < n; i++) {
      const v = VZ.rng() < 0.5 ? 0 : 255;
      g.fillStyle = `rgba(${v},${v},${v},${alpha * VZ.rng()})`;
      g.fillRect(VZ.rng() * w, VZ.rng() * h, 1 + VZ.rng() * 2, 1 + VZ.rng() * 2);
    }
  }
  function stains(g, w, h, n) {
    for (let i = 0; i < n; i++) {
      const x = VZ.R(0, w), y = VZ.R(0, h * 0.6), len = VZ.R(40, 260);
      const gr = g.createLinearGradient(0, y, 0, y + len);
      gr.addColorStop(0, 'rgba(45,35,25,0.14)');
      gr.addColorStop(1, 'rgba(45,35,25,0)');
      g.fillStyle = gr;
      g.fillRect(x, y, VZ.R(2, 9), len);
    }
  }

  const LIT = ['#ffd58a', '#ffc76e', '#fff0c4', '#ffb35c', '#ffe1a0'];
  const CURT = ['#a23a2c', '#c9a24a', '#5f7a4a', '#e8e0c8', '#8a5a8a', '#3f5f8a', '#d07a3a'];
  const LAUNDRY = ['#ffffff', '#d9473b', '#3b6fd9', '#e8c33b', '#69b04a', '#f0a0c0'];

  /* Apartment facade: 8 window columns x 8 floors; one tile = 24m x 24m. */
  VZ.facade = function (o) {
    const S = 512, C = 64, HD = 2;
    const [c, g] = cv(S * HD, S * HD); g.scale(HD, HD);
    const [e, ge] = cv(S, S);
    const gb = cv(4, 4)[1]; // balconies used to be painted: the random sequence is kept, the paint is discarded
    const [rc, gr0] = cv(S, S);
    gr0.fillStyle = '#e8e8e8'; gr0.fillRect(0, 0, S, S);
    g.fillStyle = o.base; g.fillRect(0, 0, S, S);
    grain(g, S, S, 5000, 0.08);
    if (o.blocks) {
      g.strokeStyle = o.blocks; g.lineWidth = 1;
      for (let y = 0; y < S; y += 16) {
        g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke();
        const off = (y / 16) % 2 ? 0 : 20;
        for (let x = off; x < S; x += 40) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 16); g.stroke(); }
      }
      // tonal variation per stone
      for (let i = 0; i < 400; i++) {
        g.fillStyle = `rgba(${VZ.rng() < 0.5 ? '90,40,20' : '255,220,190'},${0.08 * VZ.rng()})`;
        g.fillRect(Math.floor(VZ.R(0, 13)) * 40, Math.floor(VZ.R(0, 32)) * 16, 40, 16);
      }
    }
    stains(g, S, S, o.stains ?? 16);
    if (o.seams) {
      g.strokeStyle = o.seams; g.lineWidth = 2;
      for (let i = 0; i <= 8; i++) {
        g.beginPath(); g.moveTo(i * C, 0); g.lineTo(i * C, S); g.stroke();
        g.beginPath(); g.moveTo(0, i * C); g.lineTo(S, i * C); g.stroke();
      }
    }
    ge.fillStyle = '#000'; ge.fillRect(0, 0, S, S);
    for (let r = 0; r < 8; r++) for (let col = 0; col < 8; col++) {
      const x = col * C, y = r * C;
      const wx = x + 16, wy = y + 14, ww = 32, wh = 34;
      // window
      g.fillStyle = o.frame || '#ddd8cc';
      if (o.arch) {
        g.beginPath(); g.moveTo(wx - 3, wy + wh + 3); g.lineTo(wx - 3, wy + 10);
        g.arc(wx + ww / 2, wy + 10, ww / 2 + 3, Math.PI, 0); g.lineTo(wx + ww + 3, wy + wh + 3); g.fill();
      } else g.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
      g.fillStyle = o.glass || '#222b33';
      if (o.arch) {
        g.beginPath(); g.moveTo(wx, wy + wh); g.lineTo(wx, wy + 10);
        g.arc(wx + ww / 2, wy + 10, ww / 2, Math.PI, 0); g.lineTo(wx + ww, wy + wh); g.fill();
      } else g.fillRect(wx, wy, ww, wh);
      gr0.fillStyle = '#1c1c1c'; gr0.fillRect(wx, wy, ww, wh);
      const gr = g.createLinearGradient(wx, wy, wx + ww, wy + wh);
      gr.addColorStop(0, 'rgba(160,190,210,0.25)'); gr.addColorStop(0.5, 'rgba(160,190,210,0)');
      g.fillStyle = gr; g.fillRect(wx, wy, ww, wh);
      if (VZ.rng() < 0.65) {
        g.globalAlpha = 0.6; g.fillStyle = VZ.pick(CURT);
        g.fillRect(wx, wy, 9, wh); g.fillRect(wx + ww - 9, wy, 9, wh);
        g.globalAlpha = 1;
      }
      // taped / plastic-sheeted window (energy-crisis insulation)
      if (VZ.rng() < 0.08) { g.fillStyle = 'rgba(220,225,230,0.55)'; g.fillRect(wx, wy, ww, wh); }
      g.fillStyle = o.frame || '#ddd8cc';
      g.fillRect(wx + ww / 2 - 1, wy, 2, wh); g.fillRect(wx, wy + 11, ww, 2);
      // light
      const lr = VZ.rng();
      if (lr < 0.55) {
        ge.fillStyle = VZ.pick(LIT); ge.fillRect(wx, wy, ww, wh);
        ge.fillStyle = 'rgba(0,0,0,0.45)'; ge.fillRect(wx, wy, 8, wh); ge.fillRect(wx + ww - 8, wy, 8, wh);
        ge.fillStyle = '#000'; ge.fillRect(wx + ww / 2 - 1, wy, 2, wh); ge.fillRect(wx, wy + 11, ww, 2);
      } else if (lr < 0.75) {
        ge.fillStyle = '#5a2c08'; ge.fillRect(wx + 4, wy + 4, ww - 8, wh - 8);
      }
      // balcony
      if (o.balc && col % 2 === 1 && VZ.rng() < o.balc) {
        const glazed = VZ.rng() < 0.4;
        const by = wy + 18;
        gb.fillStyle = 'rgba(0,0,0,0.35)'; gb.fillRect(x + 4, by + 26, C - 8, 4);
        gb.fillStyle = glazed ? VZ.pick(['#7c5e3e', '#8f8470', '#5f6f76', '#9a6a3a']) : o.rail || '#77736c';
        gb.fillRect(x + 4, by, C - 8, 26);
        if (glazed) {
          gb.fillStyle = 'rgba(40,50,60,0.85)';
          gb.fillRect(x + 6, wy - 6, C - 12, 22);
          gb.fillStyle = '#303030'; gb.fillRect(x + 6, wy - 6, C - 12, 22);
          gb.fillStyle = gb.fillStyle = '#c8bfae';
          for (let k = 0; k < 4; k++) gb.fillRect(x + 6 + k * 13, wy - 6, 2, 22);
        } else {
          gb.fillStyle = 'rgba(255,255,255,0.15)';
          for (let k = 0; k < 6; k++) gb.fillRect(x + 6 + k * 9, by + 2, 2, 22);
          if (VZ.rng() < 0.6) {
            gb.strokeStyle = '#333'; gb.lineWidth = 1;
            gb.beginPath(); gb.moveTo(x + 6, wy - 4); gb.lineTo(x + C - 6, wy - 4); gb.stroke();
            for (let k = 0; k < 5; k++) {
              gb.fillStyle = VZ.pick(LAUNDRY);
              gb.fillRect(x + 8 + k * 10, wy - 4, 7, VZ.R(8, 16));
            }
          }
        }
      }
    }
    return { map: tex(c), em: tex(e), rough: tex(rc) };
  };

  VZ.simpleTex = function (kind) {
    let c, g;
    switch (kind) {
      case 'roof': {
        [c, g] = cv(128, 128); g.fillStyle = '#55524e'; g.fillRect(0, 0, 128, 128);
        grain(g, 128, 128, 1500, 0.2);
        g.strokeStyle = 'rgba(0,0,0,0.25)';
        for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(0, i * 16); g.lineTo(128, i * 16 + VZ.R(-3, 3)); g.stroke(); }
        return tex(c);
      }
      case 'asphalt': {
        [c, g] = cv(128, 256); g.fillStyle = '#4a4a4c'; g.fillRect(0, 0, 128, 256);
        grain(g, 128, 256, 4000, 0.18);
        g.strokeStyle = 'rgba(20,20,20,0.6)'; g.lineWidth = 1;
        for (let i = 0; i < 6; i++) {
          let x = VZ.R(0, 128), y = VZ.R(0, 256);
          g.beginPath(); g.moveTo(x, y);
          for (let k = 0; k < 6; k++) { x += VZ.R(-10, 10); y += VZ.R(-12, 12); g.lineTo(x, y); }
          g.stroke();
        }
        // pothole patches
        for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(25,25,25,0.5)'; g.beginPath(); g.ellipse(VZ.R(10, 118), VZ.R(0, 256), VZ.R(4, 10), VZ.R(3, 8), 0, 0, 7); g.fill(); }
        g.fillStyle = 'rgba(225,220,200,0.55)';
        for (let y = 0; y < 256; y += 64) g.fillRect(62, y, 4, 34);
        return tex(c);
      }
      case 'paving': {
        [c, g] = cv(128, 128); g.fillStyle = '#9d9284'; g.fillRect(0, 0, 128, 128);
        grain(g, 128, 128, 1500, 0.15);
        g.strokeStyle = 'rgba(60,50,40,0.5)';
        for (let i = 0; i <= 4; i++) {
          g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, 128); g.stroke();
          g.beginPath(); g.moveTo(0, i * 32); g.lineTo(128, i * 32); g.stroke();
        }
        return tex(c);
      }
      case 'sidewalk': {
        [c, g] = cv(64, 64); g.fillStyle = '#85827b'; g.fillRect(0, 0, 64, 64);
        grain(g, 64, 64, 600, 0.2);
        g.strokeStyle = 'rgba(40,40,40,0.4)'; g.strokeRect(0, 0, 64, 64);
        return tex(c);
      }
      case 'tuff': {
        [c, g] = cv(256, 256); g.fillStyle = '#c07a5c'; g.fillRect(0, 0, 256, 256);
        for (let y = 0; y < 256; y += 32) for (let x = ((y / 32) % 2) * 32; x < 256 + 64; x += 64) {
          g.fillStyle = `hsl(${VZ.R(10, 22)},${VZ.R(35, 50)}%,${VZ.R(48, 60)}%)`;
          g.fillRect(x - 64 + 1, y + 1, 62, 30);
        }
        grain(g, 256, 256, 3000, 0.15);
        return tex(c);
      }
      case 'metal': {
        [c, g] = cv(128, 128); g.fillStyle = '#6b7470'; g.fillRect(0, 0, 128, 128);
        for (let x = 0; x < 128; x += 6) { g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x, 0, 2, 128); }
        for (let i = 0; i < 25; i++) { g.fillStyle = `rgba(140,60,20,${VZ.R(0.1, 0.4)})`; g.beginPath(); g.ellipse(VZ.R(0, 128), VZ.R(0, 128), VZ.R(2, 8), VZ.R(2, 14), 0, 0, 7); g.fill(); }
        return tex(c);
      }
      case 'garage': {
        [c, g] = cv(128, 96); g.fillStyle = '#7a7f78'; g.fillRect(0, 0, 128, 96);
        g.fillStyle = VZ.pick(['#4d6b55', '#6b5a3d', '#5a6670', '#7a3d30']);
        g.fillRect(14, 18, 100, 78);
        for (let x = 14; x < 114; x += 7) { g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(x, 18, 2, 78); }
        for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(150,70,25,${VZ.R(0.15, 0.5)})`; g.fillRect(VZ.R(0, 128), VZ.R(0, 96), VZ.R(2, 10), VZ.R(2, 14)); }
        g.fillStyle = '#222'; g.fillRect(60, 55, 8, 4);
        return tex(c);
      }
      case 'ground': {
        [c, g] = cv(256, 256); g.fillStyle = '#d0d0d0'; g.fillRect(0, 0, 256, 256);
        grain(g, 256, 256, 9000, 0.16);
        return tex(c, 500);
      }
      case 'rail': {
        [c, g] = cv(64, 128); g.fillStyle = '#6a625a'; g.fillRect(0, 0, 64, 128);
        grain(g, 64, 128, 1500, 0.3);
        for (let y = 0; y < 128; y += 16) { g.fillStyle = '#3e3128'; g.fillRect(4, y, 56, 7); }
        return tex(c);
      }
      case 'stripe': {
        [c, g] = cv(16, 128);
        for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#e8e2d8' : '#b5402e'; g.fillRect(0, i * 16, 16, 16); }
        return tex(c);
      }
      case 'traincar': {
        [c, g] = cv(256, 64); g.fillStyle = '#3e5a3c'; g.fillRect(0, 0, 256, 64);
        g.fillStyle = '#c8b27a'; g.fillRect(0, 44, 256, 3);
        for (let x = 10; x < 250; x += 24) { g.fillStyle = '#d8d4c4'; g.fillRect(x, 14, 16, 18); g.fillStyle = '#2a3236'; g.fillRect(x + 2, 16, 12, 14); }
        grain(g, 256, 64, 800, 0.15);
        return tex(c);
      }
      case 'house': {
        [c, g] = cv(128, 64); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 64);
        grain(g, 128, 64, 800, 0.12);
        for (const x of [22, 82]) {
          g.fillStyle = '#5a4030'; g.fillRect(x - 2, 18, 28, 28);
          g.fillStyle = '#26303a'; g.fillRect(x + 1, 21, 22, 22);
          g.fillStyle = '#5a4030'; g.fillRect(x + 11, 21, 2, 22); g.fillRect(x + 1, 30, 22, 2);
        }
        return tex(c);
      }
    }
  };

  VZ.smokeSprite = function () {
    const [c, g] = cv(64, 64);
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)');
    gr.addColorStop(0.5, 'rgba(255,255,255,0.35)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  };

  /* ---------- physically based materials ---------- */
  // Height (from texture luminance) → tangent-space normal map. Cached per canvas.
  const nmCache = new WeakMap();
  VZ.normalFrom = function (img, strength = 2.2) {
    if (nmCache.has(img)) return nmCache.get(img);
    const w = img.width, h = img.height;
    const src = img.getContext('2d').getImageData(0, 0, w, h).data;
    const L = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) L[i] = (src[i * 4] * 0.3 + src[i * 4 + 1] * 0.59 + src[i * 4 + 2] * 0.11) / 255;
    const [c, g] = cv(w, h);
    const out = g.createImageData(w, h), o = out.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const xl = (x - 1 + w) % w, xr = (x + 1) % w, yu = (y - 1 + h) % h, yd = (y + 1) % h;
      const dx = (L[y * w + xr] - L[y * w + xl]) * strength, dy = (L[yd * w + x] - L[yu * w + x]) * strength;
      const il = 1 / Math.sqrt(dx * dx + dy * dy + 1), i = (y * w + x) * 4;
      o[i] = (-dx * il * 0.5 + 0.5) * 255; o[i + 1] = (dy * il * 0.5 + 0.5) * 255; o[i + 2] = (il * 0.5 + 0.5) * 255; o[i + 3] = 255;
    }
    g.putImageData(out, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    nmCache.set(img, t);
    return t;
  };
  // sRGB-authored colours → linear (the renderer works in linear HDR)
  VZ.lin = (c) => c.convertSRGBToLinear();
  VZ.setLin = (c, hex) => c.set(hex).convertSRGBToLinear();
  VZ.mat = function (o = {}) {
    const bump = o.bump ?? 1;
    const p = Object.assign({ roughness: 0.9, metalness: 0 }, o);
    delete p.bump;
    const m = new THREE.MeshStandardMaterial(p);
    m.color.convertSRGBToLinear();
    m.emissive.convertSRGBToLinear();
    if (m.map) {
      m.map.encoding = THREE.sRGBEncoding;
      if (bump > 0 && !m.normalMap && m.map.image && m.map.image.getContext) {
        m.normalMap = VZ.normalFrom(m.map.image);
        m.normalScale.set(bump, bump);
      }
    }
    if (m.emissiveMap) m.emissiveMap.encoding = THREE.sRGBEncoding;
    return m;
  };
  // puddle/wetness roughness map for asphalt
  VZ.wetTex = function (w, h) {
    const [c, g] = cv(w, h);
    g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9; i++) {
      const x = VZ.R(0, w), y = VZ.R(0, h), r = VZ.R(6, 22);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, '#141414'); gr.addColorStop(0.7, '#2a2a2a'); gr.addColorStop(1, 'rgba(200,200,200,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r * 1.4, r, VZ.R(0, 3), 0, 7); g.fill();
    }
    grain(g, w, h, 2500, 0.25);
    return tex(c);
  };
  // rippling water normal map
  VZ.waterNormal = function () {
    const S = 256, [c, g] = cv(S, S);
    const img = g.createImageData(S, S), d = img.data;
    const hgt = (x, y) => {
      let v = 0;
      for (let k = 0; k < 6; k++) {
        const a = k * 1.7 + 0.3, f = (k + 2) * 2;
        v += Math.sin(((x * Math.cos(a) + y * Math.sin(a)) / S) * Math.PI * 2 * f + k) / (k + 1.5);
      }
      return v;
    };
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dx = (hgt(x + 1, y) - hgt(x - 1, y)) * 0.6, dy = (hgt(x, y + 1) - hgt(x, y - 1)) * 0.6;
      const il = 1 / Math.sqrt(dx * dx + dy * dy + 1), i = (y * S + x) * 4;
      d[i] = (-dx * il * 0.5 + 0.5) * 255; d[i + 1] = (dy * il * 0.5 + 0.5) * 255; d[i + 2] = (il * 0.5 + 0.5) * 255; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return tex(c);
  };
  // soft contact shadow strip (dark at the wall, fading outwards)
  VZ.aoTex = function () {
    const [c, g] = cv(8, 64);
    const gr = g.createLinearGradient(0, 64, 0, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0.62)'); gr.addColorStop(0.35, 'rgba(0,0,0,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 8, 64);
    return new THREE.CanvasTexture(c);
  };

  VZ.signTex = function (lines, bg, fg, w = 512, h = 128, font = 'bold 64px "Noto Sans Armenian", Sylfaen, sans-serif') {
    const [c, g] = cv(w, h);
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const arr = Array.isArray(lines) ? lines : [lines];
    arr.forEach((l, i) => {
      g.font = i === 0 ? font : font.replace(/\d+px/, (m) => Math.round(parseInt(m) * 0.5) + 'px');
      g.fillText(l, w / 2, (h * (i + 0.5)) / arr.length);
    });
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 4;
    return t;
  };
})();
