/* Vanadzor '93 — detailed models: lofted Soviet cars, people and children */
(function () {
  const PI = Math.PI, { ss, lerp, clamp } = VZ;
  // private random stream, so models never disturb the city layout (which uses VZ.rng)
  let seed = 4177;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const pickR = (a) => a[Math.floor(rnd() * a.length)];
  const rr = (a, b) => a + (b - a) * rnd();
  VZ.mrnd = { rnd, pick: pickR, R: rr };

  /* ---------------- geometry kit: merges coloured parts into one mesh per material ---------------- */
  const linCache = {};
  const lin = (c) => linCache[c] || (linCache[c] = new THREE.Color(c).convertSRGBToLinear());
  const T = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
    new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  class Kit {
    constructor() { this.b = {}; }
    // color: css string or (x, y, z) => [r, g, b] in linear space; geometry-own colours win
    add(key, geo, color = '#fff', m) {
      const B = this.b[key] || (this.b[key] = { p: [], n: [], c: [], i: [] });
      const g = m ? geo.clone().applyMatrix4(m) : geo;
      const flip = m && m.determinant() < 0, base = B.p.length / 3;
      const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color;
      const cc = typeof color === 'string' ? lin(color) : null;
      for (let i = 0; i < P.count; i++) {
        B.p.push(P.getX(i), P.getY(i), P.getZ(i)); B.n.push(N.getX(i), N.getY(i), N.getZ(i));
        if (C) B.c.push(C.getX(i), C.getY(i), C.getZ(i));
        else if (cc) B.c.push(cc.r, cc.g, cc.b);
        else B.c.push(...color(P.getX(i), P.getY(i), P.getZ(i)));
      }
      const n = g.index ? g.index.count : P.count, at = (i) => base + (g.index ? g.index.getX(i) : i);
      for (let i = 0; i < n; i += 3) flip ? B.i.push(at(i), at(i + 2), at(i + 1)) : B.i.push(at(i), at(i + 1), at(i + 2));
      return this;
    }
    build() {
      const out = {};
      for (const k in this.b) {
        const B = this.b[k], g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3));
        g.setIndex(B.i); g.computeBoundingSphere(); out[k] = g;
      }
      return out;
    }
  }
  const cyl = (rt, rb, h, n = 12, open = false) => new THREE.CylinderGeometry(rt, rb, h, n, 1, open);
  const sph = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);
  // box with rounded edges and exact normals
  function rbox(w, h, d, r = 0.02) {
    r = Math.min(r, w / 2, h / 2, d / 2);
    const g = new THREE.BoxGeometry(2, 2, 2, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal;
    const lv = (u, H) => [-H, -(H - r), H - r, H][Math.round((u + 1) * 1.5)];
    const v = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.set(lv(p.getX(i), w / 2), lv(p.getY(i), h / 2), lv(p.getZ(i), d / 2));
      c.set(clamp(v.x, -w / 2 + r, w / 2 - r), clamp(v.y, -h / 2 + r, h / 2 - r), clamp(v.z, -d / 2 + r, d / 2 - r));
      v.sub(c).normalize(); n.setXYZ(i, v.x, v.y, v.z);
      p.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r);
    }
    return g;
  }
  // surface through rings of points; normals are smooth
  function loft(rings, closed = false, flip = false) {
    const n = rings[0].length, pos = [], idx = [];
    for (const r of rings) for (const p of r) pos.push(p[0], p[1], p[2]);
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < (closed ? n : n - 1); j++) {
      const a = i * n + j, b = i * n + ((j + 1) % n), c = a + n, d = b + n;
      flip ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  // the cap rings are doubled for a hard edge: keep wall normals free of the zero-height strip
  function weld(g) { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) if (Math.abs(n.getX(i)) + Math.abs(n.getY(i)) + Math.abs(n.getZ(i)) < 0.01) n.setXYZ(i, 0, 1, 0); }
  // upright body of stacked ellipses; rings bottom → top: [y, rx, rz, colour, dx, dz]
  function stack(rings, seg = 16, caps = true) {
    const R = [], C = [];
    const ring = (y, rx, rz, c, dx = 0, dz = 0) => {
      const a = [];
      for (let i = 0; i < seg; i++) { const t = (i / seg) * PI * 2; a.push([dx + Math.cos(t) * rx, y, dz - Math.sin(t) * rz]); }
      R.push(a); C.push(c);
    };
    const f = rings[0], l = rings[rings.length - 1];
    if (caps) { ring(f[0], 0.0005, 0.0005, f[3], f[4], f[5]); ring(...f); }
    for (const r of rings) ring(...r);
    if (caps) ring(...l), ring(l[0] + Math.min(l[1], l[2]) * 0.2, 0.0005, 0.0005, l[3], l[4], l[5]);
    const g = loft(R, true), col = [];
    if (caps) weld(g);
    for (const c of C) { const k = lin(c); for (let i = 0; i < seg; i++) col.push(k.r, k.g, k.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  }
  // round bar along a polyline
  function bar(kit, key, pts, r, color, n = 8, joints = true) {
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < pts.length - 1; i++) {
      const a = new THREE.Vector3(...pts[i]), b = new THREE.Vector3(...pts[i + 1]), d = b.clone().sub(a), L = d.length();
      if (L < 1e-5) continue;
      const q = new THREE.Quaternion().setFromUnitVectors(up, d.normalize());
      kit.add(key, cyl(r, r, L, n, true), color, new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
      if (joints) kit.add(key, sph(r, n, 4), color, T(b.x, b.y, b.z));
    }
    if (joints) kit.add(key, sph(r, n, 4), color, T(...pts[0]));
  }
  VZ.geo = { Kit, T, cyl, sph, rbox, loft, stack, bar };

  /* ---------------- materials ---------------- */
  const two = { vertexColors: true, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide, color: '#fff' };
  const M = {
    trim: VZ.mat({ ...two, roughness: 0.85 }),
    semi: VZ.mat({ ...two, roughness: 0.5, metalness: 0.12 }),
    cloth: VZ.mat({ ...two, roughness: 0.88, skinning: true }),
    chrome: VZ.mat({ color: '#dcdcd6', roughness: 0.16, metalness: 1 }),
    glass: VZ.mat({ color: '#10181c', roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.42, depthWrite: false }),
    head: (VZ.headMat = VZ.mat({ color: '#f4f2e6', emissive: '#fff2c0', emissiveIntensity: 0, roughness: 0.12 })),
    tail: (VZ.tailMat = VZ.mat({ color: '#a01810', emissive: '#ff2010', emissiveIntensity: 0, roughness: 0.2 })),
    headOff: VZ.mat({ color: '#dfe2dc', roughness: 0.1, metalness: 0.25 }),
    tailOff: VZ.mat({ color: '#8c1610', roughness: 0.2 }),
  };
  VZ.modelMat = M;
  VZ.snowMat = VZ.mat({ color: '#eef2f6', roughness: 0.8 });
  VZ.snowCaps = [];
  const paints = {};
  const paint = (c) => {
    if (!paints[c]) {
      const m = new THREE.MeshPhysicalMaterial({ ...two, color: c, roughness: 0.5, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.12 });
      m.color.convertSRGBToLinear(); paints[c] = m;
    }
    return paints[c];
  };
  // Soviet-Armenian number plates
  const plateMats = [];
  function plateMat(text) { // text: a plate of the player's own choosing (white, black letters), not shared with other cars
    if (!text && plateMats.length >= 8) return pickR(plateMats);
    const [c, g] = VZ.cv(256, 56);
    g.fillStyle = '#f2f0e6'; g.fillRect(0, 0, 256, 56); g.strokeStyle = '#1a1a1a'; g.lineWidth = 4; g.strokeRect(3, 3, 250, 50);
    g.fillStyle = '#151515'; g.font = 'bold 40px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text || `${pickR(['а', 'б', 'г', 'е', 'л'])} ${1000 + Math.floor(rnd() * 8999)} ${pickR(['АР', 'АД'])}`, 128, 30);
    const m = VZ.mat({ map: new THREE.CanvasTexture(c), bump: 0, roughness: 0.5 });
    if (!text) plateMats.push(m); return m;
  }

  /* ---------------- cars ---------------- */
  // z is forward. W half width, zF/zR nose and tail, wz axle positions, deck = body top line, gh = greenhouse (glass house)
  const SEDAN = { yb: 0.25, r: 0.295, ra: 0.355, wz: [1.21, -1.21], trk: 0.665 };
  const LGH = { y0: 0.94, y1: 1.41, zA: 0.76, zB: 0.29, zC: -0.9, zD: -1.28, wb: 0.72, wt: 0.585, cW: 0.17, win: [[null, -0.2], [-0.27, null]] };
  const SPEC = {
    vaz2106: { ...SEDAN, W: 0.805, zF: 1.9, zR: -2.14, deck: [[-2.14, 0.88], [-1.2, 0.945], [0.75, 0.95], [1.9, 0.85]], gh: { ...LGH, quarter: 0.4 },
      face: '2106', trimLine: 0.665, chromeArch: true, doors: [0.62, -0.235, -1.0], tail: { x: 0.56, y: 0.68, w: 0.3, h: 0.14 } },
    vaz2101: { ...SEDAN, W: 0.8, zF: 1.86, zR: -2.1, deck: [[-2.1, 0.88], [-1.2, 0.945], [0.75, 0.95], [1.86, 0.85]], gh: { ...LGH, quarter: 0.4 },
      face: '2101', trimLine: 0.67, doors: [0.62, -0.235, -1.0], tail: { x: 0.65, y: 0.68, w: 0.13, h: 0.2 } },
    vaz2107: { ...SEDAN, W: 0.81, zF: 1.92, zR: -2.16, deck: [[-2.16, 0.89], [-1.2, 0.945], [0.75, 0.95], [1.92, 0.86]], gh: LGH,
      face: '2107', rubberLine: 0.56, doors: [0.62, -0.235, -1.0], tail: { x: 0.55, y: 0.69, w: 0.36, h: 0.19 } },
    niva: { yb: 0.36, r: 0.345, ra: 0.41, wz: [1.1, -1.1], trk: 0.7, W: 0.84, zF: 1.76, zR: -1.94, deck: [[-1.94, 1.02], [0.7, 1.03], [1.76, 0.98]],
      gh: { y0: 1.02, y1: 1.58, zA: 0.72, zB: 0.28, zC: -1.5, zD: -1.86, wb: 0.755, wt: 0.63, cW: 0.16, win: [[null, -0.35], [-0.46, null]], quarter: 0.4 },
      face: 'niva', rubberLine: 0.66, doors: [0.6, -0.4], tail: { x: 0.68, y: 0.8, w: 0.14, h: 0.24 } },
    moskvich: { ...SEDAN, wz: [1.2, -1.2], trk: 0.64, W: 0.775, zF: 1.94, zR: -2.2, deck: [[-2.2, 0.9], [-1.2, 0.96], [0.75, 0.965], [1.94, 0.88]],
      gh: { y0: 0.955, y1: 1.44, zA: 0.74, zB: 0.22, zC: -0.82, zD: -1.2, wb: 0.695, wt: 0.57, cW: 0.15, win: [[null, -0.2], [-0.27, null]], quarter: 0.36 },
      face: 'moskvich', trimLine: 0.7, doors: [0.62, -0.235, -1.0], tail: { x: 0.56, y: 0.72, w: 0.32, h: 0.12 } },
    volga: { yb: 0.27, r: 0.335, ra: 0.395, wz: [1.4, -1.4], trk: 0.745, W: 0.9, zF: 2.2, zR: -2.52, deck: [[-2.52, 0.9], [-1.4, 0.975], [0.85, 0.98], [2.2, 0.9]],
      gh: { y0: 0.97, y1: 1.46, zA: 0.86, zB: 0.28, zC: -0.95, zD: -1.45, wb: 0.805, wt: 0.65, cW: 0.2, win: [[null, -0.22], [-0.3, null]], quarter: 0.46 },
      face: 'volga', trimLine: 0.7, chromeArch: true, doors: [0.74, -0.26, -1.14], tail: { x: 0.77, y: 0.72, w: 0.11, h: 0.24 } },
    zaz: { yb: 0.25, r: 0.285, ra: 0.34, wz: [1.08, -1.08], trk: 0.63, W: 0.765, zF: 1.78, zR: -1.96, deck: [[-1.96, 0.84], [-1.15, 0.92], [0.7, 0.92], [1.78, 0.8]],
      gh: { y0: 0.91, y1: 1.37, zA: 0.7, zB: 0.2, zC: -0.7, zD: -1.2, wb: 0.685, wt: 0.55, cW: 0.17, win: [[null, -0.3], [-0.38, null]], quarter: 0.38 },
      face: 'zaz', trimLine: 0.64, doors: [0.6, -0.34], tail: { x: 0.6, y: 0.66, w: 0.13, h: 0.13 } },
    uaz: { yb: 0.5, r: 0.385, ra: 0.46, wz: [1.19, -1.19], trk: 0.73, W: 0.87, zF: 1.74, zR: -2.12, deck: [[-2.12, 1.14], [0.68, 1.15], [1.74, 1.1]],
      gh: { y0: 1.14, y1: 1.88, zA: 0.64, zB: 0.5, zC: -1.95, zD: -2.06, wb: 0.79, wt: 0.72, cW: 0.2, win: [[null, -0.25], [-0.36, -1.15], [-1.28, null]] },
      face: 'uaz', canvas: '#6a6b4c', doors: [0.58, -0.3, -1.2], tail: { x: 0.74, y: 0.82, w: 0.1, h: 0.16 } },
    raf: { yb: 0.32, r: 0.34, ra: 0.4, wz: [1.35, -1.3], trk: 0.79, W: 0.96, zF: 2.4, zR: -2.5, deck: [[-2.5, 1.12], [2.4, 1.12]], crown: 0.01,
      gh: { y0: 1.11, y1: 1.88, zA: 2.3, zB: 1.75, zC: -2.22, zD: -2.4, wb: 0.885, wt: 0.75, cW: 0.16, win: [[null, 0.95], [0.85, -0.2], [-0.3, -1.3], [-1.4, null]] },
      face: 'raf', van: true, trimLine: 0.95, doors: [1.75, 0.9, 0.02], tail: { x: 0.84, y: 0.82, w: 0.12, h: 0.3 }, two: '#e9e4d2' },
    bus: { yb: 0.42, r: 0.47, ra: 0.56, wz: [2.05, -1.75], trk: 1.0, W: 1.22, zF: 3.5, zR: -3.6, deck: [[-3.6, 1.5], [3.5, 1.5]], crown: 0.01,
      gh: { y0: 1.49, y1: 2.65, zA: 3.36, zB: 3.02, zC: -3.2, zD: -3.46, wb: 1.145, wt: 1.04, cW: 0.2, win: [[null, 2.2], [2.1, 1.1], [1.0, 0], [-0.1, -1.1], [-1.2, -2.2], [-2.3, null]] },
      face: 'bus', van: true, trimLine: 1.28, doors: [2.95, 2.15], tail: { x: 1.02, y: 1.05, w: 0.14, h: 0.3 }, two: '#efe8d0' },
    // a Soviet child's pedal car
    pedal: { yb: 0.13, r: 0.115, ra: 0.135, wz: [0.36, -0.36], trk: 0.21, W: 0.25, zF: 0.58, zR: -0.6, deck: [[-0.6, 0.37], [-0.3, 0.41], [0.15, 0.42], [0.58, 0.36]],
      s: 0.32, crown: 0.02, cab: [0.14, -0.32], face: 'pedal', tail: { x: 0.19, y: 0.3, w: 0.06, h: 0.05 } },
  };
  const ALIAS = { lada: 'vaz2106' };
  VZ.CAR_COLORS = ['#e8e2d0', '#c9b98a', '#a02a20', '#7fa2b8', '#4f6b48', '#cdb040', '#9a9ea2', '#2c3c62', '#efeee8', '#651f22', '#2d5a58', '#b5622c'];
  // how common each car is on the street: mostly Zhigulis
  VZ.CAR_TYPES = ['vaz2106', 'vaz2101', 'vaz2107', 'vaz2106', 'vaz2101', 'moskvich', 'niva', 'volga', 'zaz', 'uaz', 'vaz2107', 'raf'];

  function roundPath(P, pts, r) {
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const p = pts[i], a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
      const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), q = Math.min(r, la / 2.2, lb / 2.2);
      const s = [p[0] + ((a[0] - p[0]) / la) * q, p[1] + ((a[1] - p[1]) / la) * q], e = [p[0] + ((b[0] - p[0]) / lb) * q, p[1] + ((b[1] - p[1]) / lb) * q];
      if (i) P.lineTo(...s); else P.moveTo(...s);
      P.quadraticCurveTo(p[0], p[1], e[0], e[1]);
    }
    P.closePath(); return P;
  }
  const poly = (pts) => new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
  // move every vertex through f; flat-shaded result
  function warp(g, f, flip) {
    g = g.index ? g.toNonIndexed() : g;
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(p.getX(i), p.getY(i), p.getZ(i)));
    if (flip) for (let i = 0; i < p.count; i += 3) {
      const a = [p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)];
      p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2)); p.setXYZ(i + 2, ...a);
    }
    g.computeVertexNormals(); return g;
  }
  const mul = (a, b) => new THREE.Matrix4().multiplyMatrices(a, b);

  function buildWheel(kit, c, m) { // outer face looks along +x
    const r = c.r, w = r * 0.56;
    const L = (pts) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), 28).rotateZ(-PI / 2);
    kit.add('semi', L([[r * 0.6, -w / 2], [r * 0.9, -w / 2], [r * 0.985, -w * 0.4], [r, -w * 0.25], [r, w * 0.25], [r * 0.985, w * 0.4], [r * 0.92, w / 2], [r * 0.7, w * 0.52], [r * 0.62, w * 0.44]]), '#191a1b', m);
    const rim = { bus: '#8a8f8c', uaz: '#5c6348', pedal: '#e6e0d0' }[c.face] || '#a9acab';
    kit.add('semi', L([[r * 0.63, w * 0.46], [r * 0.6, w * 0.43], [r * 0.57, w * 0.2], [r * 0.5, w * 0.16], [r * 0.34, w * 0.3], [r * 0.22, w * 0.32], [0.001, w * 0.32]]), rim, m);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * PI * 2;
      kit.add('semi', cyl(r * 0.05, r * 0.05, 0.006, 7).rotateZ(PI / 2), '#26282a', mul(m, T(w * 0.245, Math.cos(a) * r * 0.43, Math.sin(a) * r * 0.43)));
    }
    kit.add('semi', sph(1, 14, 8), r > 0.36 ? rim : '#d8d8d4', mul(m, T(w * 0.3, 0, 0, 0, 0, 0, w * 0.1, r * 0.22, r * 0.22)));
  }

  function buildCar(type) {
    const c = SPEC[type], k = new Kit(), s = c.s || 1, crown = c.crown ?? 0.03, gh = c.gh, van = c.van;
    const F = c.zF, Rr = c.zR, cab = c.cab || [gh.zA - 0.02, gh.zD + 0.02], rc = 0.13 * s;
    const endE = (z) => { const e = Math.min(F - z, z - Rr); return e >= rc ? 0 : 1 - Math.sqrt(Math.max(0, 1 - (1 - e / rc) ** 2)); };
    const halfW = (z) => c.W * (1 - 0.035 * Math.pow(Math.abs((z - (F + Rr) / 2) / ((F - Rr) / 2)), 4)) - endE(z) * rc * 0.75;
    const deckY = (z) => {
      let y = c.deck[0][1];
      for (let i = 0; i < c.deck.length - 1; i++) { const [a, ya] = c.deck[i], [b, yb] = c.deck[i + 1]; if (z >= a) y = lerp(ya, yb, clamp((z - a) / (b - a), 0, 1)); }
      return y - endE(z) * 0.06 * s;
    };
    const side = (z) => { // half profile, sill → shoulder
      const w = halfW(z), d = deckY(z), h = d - c.yb;
      return [[w * 0.93, c.yb], [w * 0.98, c.yb + 0.06 * s], [w * 0.995, c.yb + h * 0.25], [w, c.yb + h * 0.5], [w * 0.998, c.yb + h * 0.62], [w * 0.985, d - 0.11 * s], [w * 0.972, d - 0.05 * s], [w * 0.95, d - 0.018 * s], [w * 0.91, d]];
    };
    const sideX = (z, y) => {
      const P = side(z);
      for (let i = 0; i < P.length - 1; i++) if (y <= P[i + 1][1]) return lerp(P[i][0], P[i + 1][0], clamp((y - P[i][1]) / (P[i + 1][1] - P[i][1]), 0, 1));
      return P[P.length - 1][0];
    };
    const topY = (x, z) => deckY(z) + crown * (1 - (x / (halfW(z) * 0.91)) ** 2);
    const arch = (z) => { let y = -1; for (const wz of c.wz) { const d = Math.abs(z - wz); if (d < c.ra) y = Math.max(y, c.r + Math.sqrt(c.ra * c.ra - d * d)); } return y; };

    /* body shell: stations along z, dense around the wheel arches */
    const zs = [...cab];
    for (const e of [0, 0.004, 0.02, 0.05, 0.09, 0.13]) zs.push(F - e * s, Rr + e * s);
    for (let z = Rr + 0.2 * s; z < F - 0.15 * s; z += 0.14 * s) zs.push(z);
    for (const wz of c.wz) { for (let i = 0; i <= 18; i++) zs.push(wz + Math.cos((i / 18) * PI) * c.ra * 0.9999); zs.push(wz - c.ra - 0.002, wz + c.ra + 0.002); }
    zs.sort((a, b) => a - b);
    const Z = zs.filter((z, i) => !i || z - zs[i - 1] > 0.0008 || cab.includes(z));
    // road dirt and salt on the lower body
    const dirt = (x, y, z) => {
      const n = VZ.fbm((z * 3.1) / s + 7, (y * 5) / s + x * 2, 3);
      const t = clamp(ss(c.yb + 0.34 * s, c.yb - 0.05, y) * 0.8 + (n - 0.55) * 0.35, 0, 0.75) * (s < 1 ? 0.25 : 1);
      return [1 - t * 0.5, 1 - t * 0.56, 1 - t * 0.63];
    };
    const mir = T(0, 0, 0, 0, 0, 0, -1, 1, 1);
    const sg = loft(Z.map((z) => { const a = arch(z); return side(z).map(([x, y]) => [x, Math.max(y, a), z]); }));
    k.add('paint', sg, dirt); k.add('paint', sg, dirt, mir);
    const deckStrip = (zz) => k.add('paint', loft(zz.map((z) => { const w = halfW(z) * 0.91, r = []; for (let i = 0; i <= 8; i++) { const x = w * (1 - i / 4); r.push([x, topY(x, z), z]); } return r; })), dirt);
    deckStrip(Z.filter((z) => z >= cab[0] - 1e-6)); deckStrip(Z.filter((z) => z <= cab[1] + 1e-6));
    for (const [z, sgn] of [[F, 1], [Rr, -1]]) { // nose and tail panels
      const P = side(z), top = [];
      for (let i = 1; i < 8; i++) { const x = P[8][0] * (1 - i / 4); top.push([x, topY(x, z)]); }
      const ring = [...P, ...top, ...P.slice().reverse().map(([x, y]) => [-x, y])], mid = (c.yb + deckY(z)) / 2;
      k.add('paint', loft([ring.map(([x, y]) => [x, y, z]), ring.map(() => [0, mid, z + sgn * 0.0005])], true, sgn < 0), dirt);
    }

    /* helpers for lines and strips lying on the body */
    const ribbon = (key, pts, w, color, eps = 0.003) => {
      const N = pts.length;
      if (N < 2) return;
      const g = loft(pts.map((p, i) => {
        const q = pts[Math.min(N - 1, i + 1)], o = pts[Math.max(0, i - 1)], l = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1, dz = (q[0] - o[0]) / l, dy = (q[1] - o[1]) / l;
        return [-1, 1].map((e) => { const z = p[0] - (dy * e * w) / 2, y = p[1] + (dz * e * w) / 2; return [sideX(clamp(z, Rr, F), y) + eps, y, z]; });
      }), false, pts[N - 1][0] < pts[0][0]);
      k.add(key, g, color); k.add(key, g, color, mir);
    };
    const line = (z0, z1, y, n = 14) => { const a = []; for (let i = 0; i <= n; i++) a.push([lerp(z0, z1, i / n), y]); return a; };
    const strip = (key, y, w, color) => { // along the side, broken at the wheel arches
      const a = c.wz[0] + c.ra + 0.02, b = c.wz[0] - c.ra - 0.02, d = c.wz[1] + c.ra + 0.02, e = c.wz[1] - c.ra - 0.02;
      const over = y - w / 2 > c.r + c.ra + 0.015;
      for (const [p, q] of over ? [[Rr + 0.12 * s, F - 0.12 * s]] : [[Rr + 0.12 * s, e], [d, b], [a, F - 0.12 * s]]) ribbon(key, line(p, q, y, 20), w, color, 0.005);
    };
    const deckLine = (pts) => { for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < 5; j++) { // follows the crowned panel
      const A = [lerp(pts[i][0], pts[i + 1][0], j / 5), lerp(pts[i][1], pts[i + 1][1], j / 5)], B = [lerp(pts[i][0], pts[i + 1][0], (j + 1) / 5), lerp(pts[i][1], pts[i + 1][1], (j + 1) / 5)];
      bar(k, 'trim', [[A[0], topY(...A) - 0.001, A[1]], [B[0], topY(...B) - 0.001, B[1]]], 0.004, '#121212', 5, false);
    } };

    /* underside, wheel wells, interior tub */
    k.add('trim', rbox(c.W * 1.1, 0.1 * s, (F - Rr) * 0.94, 0.02), '#141414', T(0, c.yb + 0.05 * s, (F + Rr) / 2));
    for (const wz of c.wz) for (const sd of [-1, 1]) {
      const wellW = c.W * 0.42, x0 = sd * c.W * 0.982, x1 = x0 - sd * wellW;
      k.add('trim', loft([x0, x1].map((x) => { const a = []; for (let i = 0; i <= 18; i++) { const t = (i / 18) * PI; a.push([x, c.r + Math.sin(t) * c.ra * 1.02, wz + Math.cos(t) * c.ra * 1.02]); } return a; })), '#101010');
      k.add('trim', new THREE.CircleGeometry(c.ra, 20, 0, PI).rotateY(PI / 2), '#0d0d0d', T(x1, c.r, wz));
    }
    {
      const L = cab[0] - cab[1], zc = (cab[0] + cab[1]) / 2, fl = c.yb + 0.11 * s, top = deckY(zc);
      const tops = c.r + c.ra * 1.02 + 0.01 * s, a = Math.min(cab[0], c.wz[0] - c.ra * 1.03), b = Math.max(cab[1], c.wz[1] + c.ra * 1.03); // clear of the wheels
      k.add('trim', new THREE.BoxGeometry(c.W * 1.1, 0.02 * s, L), '#1c1917', T(0, fl, zc)); k.add('trim', new THREE.BoxGeometry(c.W * 1.8, 0.02 * s, a - b), '#1c1917', T(0, fl, (a + b) / 2));
      for (const z of cab) { k.add('trim', new THREE.BoxGeometry(c.W * 1.1, top - fl, 0.015 * s), '#1c1917', T(0, (top + fl) / 2, z)); k.add('trim', new THREE.BoxGeometry(c.W * 1.8, top - tops, 0.015 * s), '#1c1917', T(0, (top + tops) / 2, z)); }
      for (const sd of [-1, 1]) { k.add('trim', new THREE.BoxGeometry(0.012 * s, top - tops, L), '#3a2d26', T(sd * c.W * 0.9, (top + tops) / 2, zc)); k.add('trim', new THREE.BoxGeometry(0.012 * s, top - fl, a - b), '#3a2d26', T(sd * c.W * 0.9, (top + fl) / 2, (a + b) / 2)); }
    }

    /* greenhouse: pillars with real window openings, roof, glass */
    const twoC = c.two && lin(c.two), twoF = twoC && (() => [twoC.r, twoC.g, twoC.b]);
    if (gh) {
      const H = gh.y1 - gh.y0, pk = c.canvas ? 'trim' : twoC ? 'semi' : 'paint', pc = c.canvas || (twoC ? twoF : '#fff');
      const A = (v) => lerp(gh.zA, gh.zB, v / H), Cc = (v) => lerp(gh.zD, gh.zC, v / H), Wd = (v) => lerp(gh.wb, gh.wt, v / H);
      const sh = poly([[gh.zA, 0], [gh.zB, H], [gh.zC, H], [gh.zD, 0]]), v0 = van ? 0.06 : 0.025, v1 = H - (van ? 0.2 : 0.055), hr = van ? 0.08 : 0.045;
      const holes = gh.win.map(([f, b]) => {
        const zf = (v) => f ?? A(v) - (van ? 0.1 : 0.075), zb = (v) => b ?? Cc(v) + gh.cW;
        return [[zf(v0), v0], [zf(v1), v1], [zb(v1), v1], [zb(v0), v0]];
      });
      for (const h of holes) sh.holes.push(roundPath(new THREE.Path(), h, hr));
      const fr = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false, curveSegments: 4 });
      const bright = !(van || c.canvas || c.face === 'niva' || c.face === '2107');
      for (const sd of [-1, 1]) {
        k.add(pk, warp(fr.clone(), (X, Y, d) => [sd * (Wd(Y) - 0.012 + d), gh.y0 + Y, X], sd > 0), pc);
        k.add('glass', loft([[[sd * gh.wb, gh.y0, gh.zD], [sd * gh.wt, gh.y1, gh.zC]], [[sd * gh.wb, gh.y0, gh.zA], [sd * gh.wt, gh.y1, gh.zB]]], false, sd < 0));
        for (const h of holes) { // window surrounds
          const pts = roundPath(new THREE.Path(), h, hr).getPoints(4).map((p) => [sd * (Wd(p.y) + 0.019), gh.y0 + p.y, p.x]);
          pts.push(pts[0]); bar(k, bright ? 'chrome' : 'trim', pts, 0.0065, '#16181a', 5, false);
        }
        if (gh.quarter) bar(k, 'trim', [[sd * (Wd(v0) + 0.005), gh.y0 + v0, gh.quarter + 0.03], [sd * (Wd(v1) + 0.005), gh.y0 + v1, gh.quarter - 0.07]], 0.009, '#16181a', 6, false);
        for (const [z0, z1] of [[gh.zA, gh.zB], [gh.zD, gh.zC]]) bar(k, pk, [[sd * gh.wb, gh.y0 - 0.01, z0], [sd * gh.wt, gh.y1, z1]], 0.026, pc, 10);
        bar(k, bright ? 'chrome' : 'trim', [[sd * (gh.wt + 0.026), gh.y1 - 0.012, gh.zB], [sd * (gh.wt + 0.026), gh.y1 - 0.012, gh.zC]], 0.008, '#1a1a1a', 6, false); // rain gutter
      }
      for (const fb of [1, -1]) { // windscreen and rear window
        const z0 = fb > 0 ? gh.zA : gh.zD, z1 = fb > 0 ? gh.zB : gh.zC, L = Math.hypot(H, z1 - z0), dy = H / L, dz = (z1 - z0) / L;
        const map = (X, Y, d) => [fb * X, gh.y0 + dy * Y - fb * dz * d, z0 + dz * Y + fb * dy * d];
        const trap = [[-gh.wb, 0], [gh.wb, 0], [gh.wt, L], [-gh.wt, L]], f = poly(trap);
        const b = van ? 0.08 : 0.045, t = van ? 0.2 : 0.05, hw = (v) => lerp(gh.wb, gh.wt, v / L) - (van ? 0.08 : 0.05);
        const hole = [[-hw(b), b], [hw(b), b], [hw(L - t), L - t], [-hw(L - t), L - t]];
        f.holes.push(roundPath(new THREE.Path(), hole, 0.07));
        k.add(pk, warp(new THREE.ExtrudeGeometry(f, { depth: 0.018, bevelEnabled: false, curveSegments: 4 }), map), pc);
        k.add('glass', warp(new THREE.ShapeGeometry(poly(trap)), (X, Y) => map(X, Y, 0.004)));
        const sl = roundPath(new THREE.Path(), hole, 0.07).getPoints(5).map((p) => map(p.x, p.y, 0.02)); sl.push(sl[0]);
        bar(k, 'trim', sl, 0.011, '#101112', 6, false);
        if (van) bar(k, 'trim', [map(0, b, 0.016), map(0, L - t, 0.016)], 0.018, '#101112', 6, false);
        if (fb > 0) for (const x of [-0.55, 0.05]) { const X = x * gh.wb; bar(k, 'trim', [map(X, 0.0, 0.03), map(X + 0.1, 0.05, 0.035), map(X + gh.wb * 0.6, 0.085, 0.03)], 0.007, '#0c0c0c', 5); } // wipers
      }
      // roof skin, softly crowned
      const n = 14, rows = [], cr = van ? 0.13 : 0.05, rx = gh.wt + 0.028, z0 = gh.zC - 0.02, z1 = gh.zB + 0.02, mid = (z0 + z1) / 2;
      for (let i = 0; i <= n; i++) {
        const a = Math.sin((i / n - 0.5) * PI), row = [];
        for (let j = 0; j <= n; j++) {
          const b = Math.sin((j / n - 0.5) * PI);
          row.push([-b * rx, gh.y1 - 0.012 + cr * Math.sqrt(Math.max(0, 1 - Math.abs(b) ** 5) * Math.max(0, 1 - Math.abs(a) ** 7)), lerp(z0, z1, (a + 1) / 2)]);
        }
        rows.push(row);
      }
      k.add(pk, loft(rows), pc);
      k.add('trim', new THREE.PlaneGeometry(rx * 1.9, (z1 - z0) * 0.97).rotateX(PI / 2), '#8d877a', T(0, gh.y1 - 0.02, mid)); // headliner
      k.snow = loft(rows.map((r) => r.map(([x, y, z]) => [x * 0.96, y + 0.004 + 0.06 * Math.sqrt(Math.max(0, 1 - (x / rx) ** 4) * Math.max(0, 1 - ((z - mid) / ((z1 - z0) / 2)) ** 6)), lerp(z, mid, 0.03)])));

      /* seats, dashboard, steering wheel */
      const by = c.yb + (van ? 0.45 : 0.28), seatC = { '2106': '#4a3026', volga: '#5a1e1a', bus: '#5a2c22' }[c.face] || '#2b2724', wk = c.W / 0.8;
      const seat = (x, z, w) => { k.add('trim', rbox(w, 0.15, 0.48, 0.06), seatC, T(x, by, z)); k.add('trim', rbox(w, 0.56, 0.13, 0.06), seatC, T(x, by + 0.3, z - 0.28, -0.22)); };
      const dz = gh.zA - (van ? 0.85 : 0.98), sx = 0.36 * wk;
      for (const x of [-sx, sx]) seat(x, dz, 0.46);
      if (van) for (let z = dz - 1; z > gh.zD + 0.5; z -= 0.85) for (const x of [-0.57, 0.57]) seat(x * (c.W / 0.96), z, 0.6);
      else seat(0, Math.max(gh.zD + 0.42, dz - 0.82), c.W * 1.34);
      k.add('trim', rbox(gh.wb * 1.9, 0.16, 0.24, 0.05), '#15130f', T(0, gh.y0 - 0.06, gh.zA - 0.16));
      k.driver = [sx, by + 0.06, dz];
      const wy = gh.y0 + 0.02, wz = gh.zA - 0.42;
      k.add('trim', new THREE.TorusGeometry(0.185, 0.013, 6, 22), '#0f0f0f', T(sx, wy, wz, -0.45));
      bar(k, 'trim', [[sx - 0.18, wy, wz], [sx + 0.18, wy, wz]], 0.012, '#0f0f0f', 5, false);
      bar(k, 'trim', [[sx, wy, wz], [sx, wy - 0.1, wz + 0.22]], 0.018, '#0f0f0f', 6, false);
      k.add('trim', rbox(0.17, 0.04, 0.02, 0.008), '#101010', T(0, gh.y1 - 0.075, gh.zB)); // rear-view mirror
      for (const sd of van ? [-1, 1] : [1]) { // door mirror
        const mx = sd * (gh.wb + 0.12), my = gh.y0 + (van ? 0.3 : 0.1), mz = gh.zA - 0.24;
        bar(k, 'chrome', [[sd * gh.wb, gh.y0 + 0.02, mz], [mx, my, mz]], 0.008, '#fff', 6); k.add('chrome', rbox(0.14, van ? 0.2 : 0.09, 0.03, 0.012), '#fff', T(mx, my + 0.03, mz));
      }
      if (!van && !c.canvas) bar(k, 'trim', [[-0.6 * c.W, gh.y1 - 0.02, gh.zB + 0.02], [-0.62 * c.W, gh.y1 + 0.5, gh.zB - 0.3]], 0.0035, '#222', 4, false); // aerial
    }

    /* panel gaps, handles, mouldings */
    if (c.doors) {
      const yd = c.yb + 0.09;
      for (const z of c.doors) {
        const lo = Math.max(yd, arch(z) + 0.015), hi = deckY(z) - 0.012, pts = [];
        for (let i = 0; i <= 8; i++) pts.push([z, lerp(lo, hi, i / 8)]);
        ribbon('trim', pts, 0.009, '#0e0e0e');
      }
      const back = Math.max(c.doors[c.doors.length - 1], c.wz[1] + c.ra + 0.02), front = Math.min(c.doors[0], c.wz[0] - c.ra - 0.02);
      if (!van) ribbon('trim', line(back, front, yd, 10), 0.008, '#0e0e0e');
      for (let i = 0; i < c.doors.length - 1; i++) {
        const z = c.doors[i + 1] + 0.12, y = deckY(z) - 0.13;
        for (const sd of [-1, 1]) { k.add('chrome', rbox(0.022, 0.022, 0.13, 0.01), '#fff', T(sd * (sideX(z, y) + 0.016), y, z)); k.add('trim', cyl(0.01, 0.01, 0.01, 8).rotateZ(PI / 2), '#333', T(sd * (sideX(z, y) + 0.004), y - 0.04, z)); }
      }
      ribbon('trim', line(c.wz[1] + c.ra + 0.02, c.wz[0] - c.ra - 0.02, c.yb + 0.035), 0.06, '#1a1a1a', 0.002); // sills
    }
    if (c.trimLine) strip('chrome', c.trimLine + 0.04, 0.016);
    if (c.rubberLine) strip('trim', c.rubberLine + 0.08, 0.045, '#17181a');
    if (twoC) strip('semi', deckY(0) - 0.06, 0.1, twoF);
    for (const wz of c.wz) { // wheel arch lips
      const q = c.ra + 0.007 * s, a = [];
      for (let i = 0; i <= 24; i++) { const t = (i / 24) * PI; a.push([wz + Math.cos(t) * q, c.r + Math.sin(t) * q]); }
      for (const sd of [-1, 1]) bar(k, c.chromeArch ? 'chrome' : 'paint', a.map(([z, y]) => [sd * (sideX(z, y) - 0.002), y, z]), 0.009 * s, '#fff', 6, false);
    }
    if (gh && !van) {
      const x = halfW(gh.zA) * 0.83, zh = gh.zA + 0.05, zb = gh.zD - 0.07;
      deckLine([[-x, F - 0.08], [-x, zh], [x, zh], [x, F - 0.08]]);
      for (const i of [-3, -2, -1, 1, 2, 3]) k.add('trim', rbox(0.1, 0.008, 0.02, 0.003), '#141414', T(i * 0.13, topY(i * 0.13, zh + 0.06) + 0.001, zh + 0.06)); // air intake
      if (c.face !== 'niva' && c.face !== 'uaz') deckLine([[-x, Rr + 0.09], [-x, zb], [x, zb], [x, Rr + 0.09]]);
      const fzz = c.wz[1] - 0.28, fy = deckY(fzz) - 0.16;
      k.add('trim', cyl(0.062, 0.062, 0.004, 20).rotateZ(PI / 2), '#101010', T(-(sideX(fzz, fy) + 0.001), fy, fzz)); k.add('paint', cyl(0.057, 0.057, 0.008, 20).rotateZ(PI / 2), '#fff', T(-(sideX(fzz, fy) + 0.001), fy, fzz)); // fuel flap
    }

    /* faces */
    const fz = F + 0.002, both0 = (f) => { f(-1); f(1); };
    const lamp = (x, y, r) => {
      k.add('chrome', new THREE.TorusGeometry(r, r * 0.14, 8, 24), '#fff', T(x, y, fz + 0.012)); k.add('chrome', cyl(r, r, 0.04 * s, 20).rotateX(PI / 2), '#fff', T(x, y, fz - 0.012 * s));
      k.add('head', sph(r * 0.95, 18, 10), '#fff', T(x, y, fz + 0.006 * s, 0, 0, 0, 1, 1, 0.34));
    };
    const lampR = (x, y, w, h) => { k.add('chrome', rbox(w + 0.03, h + 0.03, 0.03, 0.012), '#fff', T(x, y, fz)); k.add('head', rbox(w, h, 0.034, 0.014), '#fff', T(x, y, fz + 0.008)); };
    const orange = (x, y, w, h) => k.add('semi', rbox(w, h, 0.03, 0.01), '#e07818', T(x, y, fz));
    const panel = (w, h, y, color = '#0f1011') => k.add('semi', rbox(w, h, 0.025, 0.01), color, T(0, y, fz - 0.002));
    const barsH = (w, y0, y1, n) => { for (let i = 0; i < n; i++) k.add('chrome', rbox(w, 0.008, 0.02, 0.003), '#fff', T(0, lerp(y0, y1, i / (n - 1)), fz + 0.012)); };
    const barsV = (w, y, h, n, key = 'chrome') => { for (let i = 0; i < n; i++) k.add(key, rbox(0.008, h, 0.02, 0.003), '#8a8d8c', T(lerp(-w, w, i / (n - 1)), y, fz + 0.012)); };
    const frame = (w, h, y, r = 0.01) => bar(k, 'chrome', [[-w / 2, y - h / 2], [w / 2, y - h / 2], [w / 2, y + h / 2], [-w / 2, y + h / 2], [-w / 2, y - h / 2]].map(([x, yy]) => [x, yy, fz + 0.014]), r, '#fff', 8);
    const badge = (y) => k.add('semi', rbox(0.05, 0.065, 0.02, 0.008), '#7a1512', T(0, y, fz + 0.026));
    const bumper = (y, h, key = 'chrome', color = '#fff', fangs = 0.42) => { // wraps round the corners
      const w = c.W * 1.66;
      for (const [z, d] of [[F + 0.075, 1], [Rr - 0.075, -1]]) {
        k.add(key, rbox(w, h, 0.055, 0.024), color, T(0, y, z));
        for (const sd of [-1, 1]) {
          k.add(key, rbox(0.2, h, 0.05, 0.024), color, T(sd * (w / 2 + 0.05), y, z - d * 0.045, 0, sd * d * 0.62)); k.add(key, rbox(0.042, h * 0.95, 0.24, 0.02), color, T(sd * (c.W + 0.012), y, z - d * 0.2));
          if (fangs) k.add('trim', rbox(0.05, h * 1.5, 0.06, 0.02), '#151515', T(sd * fangs, y, z + d * 0.022));
          bar(k, 'trim', [[sd * 0.4, y, z], [sd * 0.4, y, z - d * 0.14]], 0.02, '#222', 6, false);
        }
        if (key === 'chrome') k.add('trim', rbox(w * 0.98, h * 0.2, 0.06, 0.008), '#151515', T(0, y, z + d * 0.003));
      }
    };
    if (!van && s === 1) both0((d) => k.add('trim', rbox(c.W * 0.8, 0.075, 0.03, 0.01), '#1b1b1b', T(d * c.W * 0.39, c.yb + 0.05, F - 0.008))); // lower valance
    const plates = (yF, yR) => { k.plates = [[yF, F + 0.14, 0], [yR, Rr - 0.014, PI]]; };
    const both = (f) => { f(-1); f(1); };
    switch (c.face) {
      case '2106':
        panel(1.42, 0.19, 0.7); frame(0.62, 0.17, 0.7, 0.011); barsV(0.28, 0.7, 0.15, 15); frame(1.42, 0.19, 0.7, 0.007); badge(0.7);
        both((d) => { lamp(d * 0.6, 0.7, 0.078); lamp(d * 0.41, 0.7, 0.078); orange(d * 0.66, 0.55, 0.12, 0.05); });
        bumper(0.45, 0.1); plates(0.45, 0.67); break;
      case '2101':
        panel(0.84, 0.17, 0.69); frame(0.84, 0.17, 0.69, 0.011); barsH(0.82, 0.625, 0.755, 9); badge(0.69);
        both((d) => { lamp(d * 0.57, 0.69, 0.092); orange(d * 0.57, 0.55, 0.11, 0.045); });
        bumper(0.44, 0.09); plates(0.44, 0.66); break;
      case '2107':
        panel(1.46, 0.18, 0.7); k.add('chrome', rbox(0.5, 0.29, 0.05, 0.02), '#fff', T(0, 0.72, fz + 0.005)); k.add('semi', rbox(0.43, 0.23, 0.05, 0.01), '#101112', T(0, 0.715, fz + 0.01));
        for (let i = 0; i < 13; i++) k.add('chrome', rbox(0.011, 0.23, 0.02, 0.004), '#fff', T(lerp(-0.2, 0.2, i / 12), 0.715, fz + 0.034));
        both((d) => { lampR(d * 0.45, 0.7, 0.3, 0.14); orange(d * 0.67, 0.7, 0.08, 0.14); });
        bumper(0.45, 0.11, 'chrome', '#fff', 0); plates(0.45, 0.66); break;
      case 'niva':
        panel(1.32, 0.2, 0.8); barsV(0.36, 0.8, 0.16, 12, 'semi');
        both((d) => { lamp(d * 0.54, 0.8, 0.092); orange(d * 0.56, 0.935, 0.18, 0.045); });
        bumper(0.54, 0.13, 'semi', '#a9acab', 0.45); plates(0.54, 0.72); break;
      case 'moskvich':
        panel(0.86, 0.18, 0.72); frame(0.86, 0.18, 0.72); barsH(0.84, 0.66, 0.78, 5);
        both((d) => { lampR(d * 0.56, 0.72, 0.22, 0.15); orange(d * 0.56, 0.57, 0.12, 0.04); });
        bumper(0.46, 0.09); plates(0.46, 0.66); break;
      case 'volga':
        panel(1.04, 0.2, 0.73); frame(1.04, 0.2, 0.73, 0.014); barsV(0.48, 0.73, 0.19, 27);
        both((d) => { lamp(d * 0.665, 0.74, 0.098); orange(d * 0.665, 0.585, 0.15, 0.05); });
        bumper(0.48, 0.12, 'chrome', '#fff', 0.5); plates(0.48, 0.66); break;
      case 'zaz':
        both((d) => {
          lamp(d * 0.54, 0.64, 0.09); orange(d * 0.54, 0.5, 0.11, 0.045);
          k.add('semi', rbox(0.05, 0.12, 0.3, 0.02), '#202224', T(d * (c.W - 0.012), 0.75, -1.2)); for (let i = 0; i < 5; i++) k.add('chrome', rbox(0.02, 0.1, 0.01, 0.004), '#fff', T(d * (c.W + 0.012), 0.75, -1.3 + i * 0.05)); // cooling ears
        });
        k.add('chrome', rbox(0.6, 0.02, 0.02, 0.008), '#fff', T(0, 0.66, fz + 0.005)); bumper(0.4, 0.08, 'chrome', '#fff', 0.35); plates(0.4, 0.6); break;
      case 'uaz':
        for (let i = -4; i <= 4; i++) k.add('trim', rbox(0.035, 0.2, 0.03, 0.012), '#0c0d0c', T(i * 0.075, 0.86, fz));
        both((d) => { lamp(d * 0.54, 0.88, 0.1); orange(d * 0.7, 1.0, 0.08, 0.06); k.add('semi', rbox(0.36, 0.12, 0.06, 0.02), '#4c5240', T(d * 0.6, 0.6, Rr - 0.06)); });
        k.add('semi', rbox(1.6, 0.14, 0.07, 0.02), '#4c5240', T(0, 0.6, F + 0.09));
        buildWheel(k, { ...c, r: 0.36 }, T(0.1, 1.02, Rr - 0.13, 0, PI / 2, 0)); // spare wheel on the tailgate
        plates(0.6, 0.6); break;
      case 'raf':
        panel(1.1, 0.16, 0.72); barsH(1.08, 0.67, 0.77, 4); both((d) => { lamp(d * 0.7, 0.74, 0.1); orange(d * 0.7, 0.58, 0.16, 0.05); });
        bumper(0.48, 0.12, 'chrome', '#fff', 0); plates(0.48, 0.7); break;
      case 'bus': {
        panel(1.3, 0.34, 0.92, '#24282a'); barsH(1.26, 0.79, 1.05, 7); both((d) => { lamp(d * 0.88, 0.92, 0.12); orange(d * 0.88, 1.18, 0.14, 0.08); });
        bumper(0.56, 0.18, 'semi', '#c8c4b8', 0); plates(0.56, 0.86);
        k.sign = VZ.mat({ map: VZ.signTex('12  ԿԱՅԱՐԱՆ – ՇՈՒԿԱ', '#efe9d8', '#9a1c14', 512, 64, 'bold 40px "Noto Sans Armenian", Sylfaen, sans-serif'), bump: 0, roughness: 0.6 }); break;
      }
      case 'pedal':
        k.add('semi', rbox(0.28, 0.075, 0.012, 0.005), '#17181a', T(0, 0.26, fz)); for (let i = 0; i < 4; i++) k.add('chrome', rbox(0.26, 0.005, 0.01, 0.002), '#fff', T(0, 0.235 + i * 0.017, fz + 0.007));
        both((d) => lamp(d * 0.18, 0.27, 0.036));
        for (const z of [F + 0.02, Rr - 0.02]) k.add('chrome', rbox(0.48, 0.035, 0.025, 0.011), '#fff', T(0, 0.165, z));
        bar(k, 'chrome', [[-0.19, 0.42, 0.17], [-0.17, 0.53, 0.11], [0.17, 0.53, 0.11], [0.19, 0.42, 0.17]], 0.007, '#fff', 6);
        k.add('glass', loft([[[0.19, 0.42, 0.17], [0.17, 0.53, 0.11]], [[-0.19, 0.42, 0.17], [-0.17, 0.53, 0.11]]], false, true));
        k.add('trim', rbox(0.36, 0.05, 0.3, 0.02), '#7a1f1a', T(0, 0.26, -0.15)); k.add('trim', rbox(0.36, 0.28, 0.05, 0.02), '#7a1f1a', T(0, 0.39, -0.31, -0.15));
        k.add('trim', new THREE.TorusGeometry(0.085, 0.009, 6, 18), '#151515', T(0, 0.48, 0.07, -0.6)); bar(k, 'trim', [[0, 0.48, 0.07], [0, 0.36, 0.2]], 0.008, '#222', 5, false);
        ribbon('chrome', line(-0.2, 0.2, 0.29, 6), 0.01); break;
    }
    {
      const t = c.tail, z = Rr - 0.004;
      both((d) => {
        k.add(s < 1 ? 'tail' : 'chrome', rbox(t.w + 0.02 * s, t.h + 0.02 * s, 0.03 * s, 0.01 * s), '#fff', T(d * t.x, t.y, z));
        if (s === 1) { k.add('tail', rbox(t.w, t.h * 0.62, 0.034, 0.01), '#fff', T(d * t.x, t.y - t.h * 0.17, z - 0.006)); k.add('semi', rbox(t.w, t.h * 0.3, 0.034, 0.01), '#e07818', T(d * t.x, t.y + t.h * 0.32, z - 0.006)); }
      });
      if (s === 1) bar(k, 'trim', [[-0.45, c.yb - 0.01, Rr + 0.4], [-0.45, c.yb - 0.02, Rr - 0.06]], 0.022, '#3a3632', 8, false); // exhaust
    }
    return k;
  }

  const specCache = {};
  function carGeo(type) {
    if (specCache[type]) return specCache[type];
    const c = SPEC[type], k = buildCar(type), wheel = {};
    const mk = (name, xs) => { const w = new Kit(); for (const [x, sd] of xs) buildWheel(w, c, T(x, 0, 0, 0, sd > 0 ? 0 : PI, 0)); wheel[name] = w.build().semi; };
    mk('axle', [[-c.trk, -1], [c.trk, 1]]); mk('L', [[0, 1]]); mk('R', [[0, -1]]);
    let plate = null;
    if (k.plates) {
      const pos = [], nor = [], uv = [], idx = [];
      k.plates.forEach(([y, z, ry], i) => {
        const g = new THREE.PlaneGeometry(0.5, 0.11).rotateY(ry).translate(0, y, z);
        pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array);
        for (const j of g.index.array) idx.push(j + i * 4);
      });
      plate = new THREE.BufferGeometry();
      plate.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); plate.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      plate.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); plate.setIndex(idx);
    }
    return (specCache[type] = { c, geo: k.build(), wheel, plate, sign: k.sign, driver: k.driver, snow: k.snow });
  }

  /* roof rack with the winter's firewood */
  let rackGeo;
  function rack() {
    if (rackGeo) return rackGeo;
    const k = new Kit();
    for (const z of [-0.35, 0, 0.35]) bar(k, 'trim', [[-0.5, -0.07, z], [-0.5, 0, z], [0.5, 0, z], [0.5, -0.07, z]], 0.012, '#8a8d8c', 6);
    for (const x of [-0.5, -0.17, 0.17, 0.5]) bar(k, 'trim', [[x, 0.01, -0.42], [x, 0.01, 0.42]], 0.01, '#8a8d8c', 6);
    for (let i = 0; i < 11; i++) k.add('trim', cyl(0.045 + (i % 3) * 0.01, 0.05, 0.9, 8).rotateX(PI / 2), ['#6b4a30', '#5a3d28', '#7a5a3c'][i % 3], T(-0.4 + (i % 7) * 0.1 + (i > 6 ? 0.05 : 0), 0.07 + (i > 6 ? 0.085 : 0), (i % 2) * 0.05));
    k.add('trim', rbox(0.2, 0.2, 0.6, 0.05), '#6a2f2a', T(0.39, 0.12, 0));
    return (rackGeo = k.build().trim);
  }

  // o: steer (front wheels turn), driver, rack, snow (cap shown in winter)
  VZ.makeCar = function (type, color, lights = true, o = {}) {
    const S = carGeo(ALIAS[type] || type), c = S.c, g = new THREE.Group();
    const add = (geo, m, par = g, cast = true) => { const me = new THREE.Mesh(geo, m); me.castShadow = cast; me.receiveShadow = true; par.add(me); return me; };
    for (const k in S.geo) add(S.geo[k], k === 'paint' ? paint(color) : k === 'head' && !lights ? M.headOff : k === 'tail' && !lights ? M.tailOff : M[k], g, k === 'paint' || (k === 'trim' && !!c.canvas) || (k === 'semi' && !!c.two)).userData.near = !(k === 'paint' || k === 'glass' || (k === 'trim' && !!c.canvas) || (k === 'semi' && !!c.two));
    if (S.plate) add(S.plate, plateMat(o.plate), g, false).userData.near = !o.plate; // a chosen plate stays readable from afar
    if (S.sign) { const sg = add(new THREE.PlaneGeometry(1.5, 0.17), S.sign, g, false); sg.position.set(0, c.gh.y1 - 0.1, c.gh.zB + 0.075); sg.rotation.x = -0.28; }
    const wheels = [], steer = [];
    if (o.steer) for (const [n, sd] of [['L', 1], ['R', -1]]) {
      const p = new THREE.Group(); p.position.set(sd * c.trk, c.r, c.wz[0]); g.add(p); wheels.push(add(S.wheel[n], M.semi, p)); steer.push(p);
    }
    for (const z of o.steer ? [c.wz[1]] : c.wz) { const w = add(S.wheel.axle, M.semi); w.position.set(0, c.r, z); wheels.push(w); }
    if (o.rack && c.gh && c.gh.y1 < 1.5) { const r = add(rack(), M.trim); r.position.set(0, c.gh.y1 + 0.115, (c.gh.zB + c.gh.zC) / 2); }
    else if (o.snow && S.snow) { const sn = add(S.snow, VZ.snowMat, g, false); VZ.snowCaps.push(sn); }
    let driver = null;
    if (o.driver && S.driver) {
      const d = (driver = VZ.makePerson({ hat: pickR(['cap', 'cap', 'ushanka', 'none']), coat: pickR(COATS), woman: false, short: true }));
      VZ.poseSit(d); d.aL.rotation.x = d.aR.rotation.x = -0.85; d.eL.rotation.x = d.eR.rotation.x = -0.55;
      d.g.scale.setScalar(0.88); d.g.position.set(S.driver[0], S.driver[1] - d.hip * 0.88 - 0.05, S.driver[2] - 0.08);
      d.g.traverse((m) => { m.castShadow = false; }); VZ.hideLegs(d); // legs are below the doors
      g.add(d.g);
    }
    const parts = g.children.filter((m) => m.userData.near || m === (driver && driver.g));
    g.userData = { detail: (on) => { for (const m of parts) m.visible = on; }, len: c.zF - c.zR, wid: c.W * 2, wheels, steer, r: c.r, driver };
    return g;
  };
  VZ.spinWheels = (car, dist, steer = 0) => { const u = car.userData; for (const w of u.wheels) w.rotation.x += dist / u.r; for (const s of u.steer) s.rotation.y = steer; };

  /* ---------------- people ---------------- */
  const COATS = ['#3b2c24', '#2b2b31', '#4a4036', '#5e3a2b', '#2e3a4a', '#5f5f50', '#27365a', '#6a2f2f', '#3a4a3a'];
  const PANTS = ['#21252d', '#33302b', '#3b404b', '#1d1d20', '#2a2a40'];
  const KIDCOAT = ['#c2352b', '#2f62b0', '#d9972c', '#3f8a55', '#8a3f88', '#d26a8c', '#2e8c96', '#b8472a', '#5a4aa0'];
  const KIDHAT = ['#d8402f', '#f0c040', '#3f78c8', '#f0f0ea', '#4a9a5a', '#e0789a'];
  const SKIN = ['#d9a683', '#cb9672', '#e3b594', '#d3a07c'], HAIR = ['#1b1410', '#2a1c14', '#3a281c', '#15110f'];
  const shade = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
  // head: an egg with jaw and eye sockets. cut(x, y, z) returns a scale, used to open hair and hats around the face
  function headGeo(grow = 1, cut) {
    const g = new THREE.SphereGeometry(1, 24, 18), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), lo = Math.max(0, -y), hi = Math.max(0, y);
      const X = x * 0.077 * (1 - 0.36 * Math.pow(lo, 1.7)), Y = y * 0.118;
      let Q = z * (z > 0 ? 0.088 : 0.102) * (1 - 0.1 * lo - 0.04 * hi);
      if (z < 0) Q *= 1 - 0.3 * lo; // nape
      if (z > 0.5) Q -= 0.006 * Math.exp(-((Y - 0.016) ** 2) / 0.0004) * Math.min(1, Math.abs(x) * 3);
      const k = cut ? cut(X, Y, Q, grow) : grow;
      p.setXYZ(i, X * k, Y * k, Q * k);
    }
    g.computeVertexNormals(); return g;
  }
  const faceCut = (top, bot, wid, depth) => (X, Y, Q, k) => { // open oval for the face
    const u = X / wid, v = (Y - (top + bot) / 2) / ((top - bot) / 2);
    return Q > depth ? lerp(0.9, k, ss(0.8, 1.15, u * u + v * v)) : k;
  };
  const HG = {
    head: headGeo(), hair: headGeo(1.07, (X, Y, Q, k) => (Q < 0.02 && Y < -0.07 ? 0.9 : faceCut(0.062, -0.3, 0.07, 0)(X, Y, Q, k))),
    long: headGeo(1.13, faceCut(0.066, -0.3, 0.068, 0.01)), shawl: headGeo(1.17, faceCut(0.07, -0.085, 0.064, 0.02)),
    knit: headGeo(1.15, (X, Y, Q, k) => (Y < (Q > 0 ? 0.052 : 0) ? 0.9 : k)),
  };
  const SHOE = (() => {
    const g = new THREE.SphereGeometry(1, 16, 10), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const z = p.getZ(i); let y = Math.max(-0.35, p.getY(i)); if (z > 0 && y > 0) y *= 1 - 0.35 * z; p.setXYZ(i, p.getX(i) * (1 + 0.12 * z), y, z); }
    g.computeVertexNormals(); return g;
  })();

  // o: child, girl, woman, hat, coat, pants, scarf, bag, size …
  VZ.makePerson = function (o = {}) {
    const kid = !!o.child, g = new THREE.Group(), C = 'cloth';
    const hat = o.hat || (kid ? pickR(['knit', 'knit', 'knit', 'ushanka', 'none']) : pickR(['ushanka', 'ushanka', 'cap', 'scarf', 'none', 'knit']));
    const woman = !kid && (o.woman ?? (hat === 'scarf' || (!o.hat && hat === 'none' && rnd() < 0.6))), girl = kid && (o.girl ?? rnd() < 0.5);
    const coat = o.coat || pickR(kid ? KIDCOAT : COATS), pants = o.pants || pickR(kid ? ['#2a3350', '#4a3228', '#2b2b30', '#5a2430', '#34503c'] : PANTS);
    const skin = pickR(SKIN), hair = o.hair ? o.hair : !kid && rnd() < 0.2 ? '#8a8782' : pickR(HAIR), boot = kid ? pickR(['#5a2a20', '#22252b', '#3a2a5a']) : '#1c1714';
    const glove = kid ? pickR(KIDHAT) : rnd() < 0.6 ? '#1f1b19' : skin, hatC = kid ? pickR(KIDHAT) : pickR(['#2c2c30', '#4a3028', '#2a3a52']), hatC2 = kid ? pickR(KIDHAT) : hatC;
    const scarfC = kid ? pickR(KIDHAT) : pickR(['#6a2f2f', '#4a4a52', '#7a6a4a', '#2c3a52']);
    // proportions in metres: children have short limbs, soft round jackets and large heads
    const D = kid ? { hip: 0.56, sh: 0.93, neck: 0.96, head: 1.095, hs: 1.04, w: 0.82, knee: 0.27, arm: 0.2, shX: 0.135 }
      : { hip: 0.9, sh: 1.43, neck: 1.48, head: 1.632, hs: 1.09, w: 1, knee: 0.43, arm: 0.29, shX: woman ? 0.17 : 0.192 };
    const fat = (o.fat ?? rr(0.94, 1.1)) * D.w, dk = shade(coat, 0.72), K = new Kit();
    const R = (y, rx, rz, c = coat, dz = 0) => [y, rx * fat, rz * fat, c, 0, dz];
    const belt = (y, rx, rz, c, h = 0.18) => K.add(C, new THREE.TorusGeometry(1, 0.1, 6, 20).rotateX(PI / 2), c, T(0, y, 0, 0, 0, 0, rx * fat, h, rz * fat));
    const h = D.hip, sY = D.sh;

    /* torso */
    if (kid) {
      const band = pickR([null, shade(coat, 1.35), '#e8e4d8', hatC]);
      const r = [R(h - 0.09, 0.168, 0.135, dk), R(h - 0.06, 0.185, 0.15), R(h + 0.03, 0.192, 0.158), R(h + 0.12, 0.186, 0.155)];
      if (band) r.push(R(h + 0.175, 0.188, 0.155), R(h + 0.176, 0.19, 0.157, band), R(h + 0.235, 0.188, 0.153, band), R(h + 0.236, 0.186, 0.15));
      r.push(R(sY - 0.08, 0.184, 0.142), R(sY - 0.025, 0.168, 0.122), R(sY + 0.015, 0.125, 0.1), R(sY + 0.035, 0.075, 0.078));
      K.add(C, stack(r, 20));
      for (const [y, w, d] of [[h, 0.191, 0.157], [h + 0.09, 0.188, 0.156]]) K.add(C, new THREE.TorusGeometry(1, 0.02, 5, 20).rotateX(PI / 2), dk, T(0, y, 0, 0, 0, 0, w * fat, 0.2, d * fat)); // quilting
      K.add(C, rbox(0.014, sY - h + 0.02, 0.012, 0.005), '#d0d0ca', T(0, (h + sY) / 2 - 0.04, 0.154 * fat, -0.03)); // zip
      for (const x of [-1, 1]) K.add(C, rbox(0.07, 0.012, 0.012, 0.005), dk, T(x * 0.095 * fat, h + 0.045, 0.137 * fat, 0, x * 0.45, x * 0.25));
      if (girl && rnd() < 0.5) K.add(C, stack([R(h - 0.17, 0.2, 0.17, pants), R(h - 0.06, 0.165, 0.135, pants)], 18));
    } else if (woman) {
      const hem = h - 0.33;
      K.add(C, stack([R(hem, 0.205, 0.2, dk), R(hem + 0.02, 0.212, 0.205), R(h - 0.05, 0.19, 0.16), R(h + 0.06, 0.178, 0.138), R(h + 0.2, 0.145, 0.112), R(h + 0.34, 0.165, 0.132, coat, 0.008), R(sY - 0.06, 0.17, 0.112), R(sY, 0.145, 0.09), R(sY + 0.03, 0.075, 0.07)], 20));
      belt(h + 0.2, 0.14, 0.108, dk);
    } else {
      const hem = h - (o.short ? 0.04 : 0.11);
      K.add(C, stack([R(hem, 0.188, 0.15, dk), R(hem + 0.02, 0.195, 0.156), R(h, 0.188, 0.142), R(h + 0.15, 0.175, 0.126), R(h + 0.32, 0.192, 0.134), R(sY - 0.07, 0.2, 0.122), R(sY - 0.01, 0.175, 0.096), R(sY + 0.03, 0.085, 0.075)], 20));
      if (o.belt) belt(h + 0.13, 0.172, 0.124, '#3a2416');
    }
    if (!kid) { // collar, lapels, pockets, buttons
      K.add(C, stack([[sY, 0.088, 0.085, dk], [sY + 0.05, 0.078, 0.08, dk], [sY + 0.06, 0.066, 0.068, dk]], 16, false));
      for (const x of [-1, 1]) { K.add(C, rbox(0.052, 0.15, 0.018, 0.007), dk, T(x * 0.046, sY - 0.135, 0.13 * fat, -0.06, x * 0.2, x * 0.26)); K.add(C, rbox(0.1, 0.03, 0.014, 0.006), dk, T(x * 0.105 * fat, h + 0.02, 0.122 * fat, 0, x * 0.5)); }
      for (let i = 0; i < 4; i++) K.add(C, sph(0.011, 8, 6), '#15120f', T(0.018, h - 0.02 + i * 0.1, (woman ? [0.148, 0.128, 0.112, 0.126][i] : [0.143, 0.133, 0.127, 0.131][i]) * fat, 0, 0, 0, 1, 1, 0.5));
    }
    /* neck and scarf */
    K.add(C, cyl(0.046 * D.hs, 0.052 * D.hs, 0.12 * D.hs, 12), skin, T(0, D.neck + 0.02, -0.005));
    if (kid || rnd() < 0.4) {
      K.add(C, new THREE.TorusGeometry(0.066 * D.hs, 0.026, 8, 20).rotateX(PI / 2), scarfC, T(0, D.neck + 0.018, 0.004, 0.12, 0, 0, 1, 1.15, 1.05));
      K.add(C, rbox(0.055, kid ? 0.17 : 0.24, 0.02, 0.009), scarfC, T(0.045, D.neck - (kid ? 0.08 : 0.12), (kid ? 0.142 : 0.128) * fat, -0.12, 0, 0.1));
    }

    /* head */
    const hd = kid ? T(0, D.head, 0.008, 0, 0, 0, D.hs * 1.07, D.hs * 0.95, D.hs * 1.03) : T(0, D.head, 0.008, 0, 0, 0, D.hs), ch = kid ? 1.25 : 1, ns = kid ? 0.72 : 1, sl = lin(skin);
    const hadd = (geo, c, m) => K.add(C, geo, c, m ? mul(hd, m) : hd);
    K.add(C, HG.head, (x, y, z) => { // cold red cheeks
      const q = z > 0.03 ? Math.exp(-((Math.abs(x) - 0.042) ** 2 + (y - D.head + 0.026) ** 2) / 0.0004) * (kid ? 0.5 : 0.25) : 0;
      return [sl.r * (1 + q * 0.1), sl.g * (1 - q * 0.38), sl.b * (1 - q * 0.35)];
    }, hd);
    for (const x of [-1, 1]) {
      hadd(sph(0.0125 * ch, 10, 8), '#e6dfd5', T(x * 0.03, 0.012, 0.0735, 0, 0, 0, 1.1, 0.72, 0.8)); hadd(sph(0.0074 * ch, 10, 8), '#2a1a10', T(x * 0.0295, 0.012, 0.0822, 0, 0, 0, 1, 1, 0.45));
      hadd(rbox(0.032, 0.006, 0.01, 0.003), shade(skin, 0.8), T(x * 0.03, 0.0215 * ch, 0.0785, 0, x * 0.3)); // eyelid
      hadd(rbox(0.034, kid || woman ? 0.005 : 0.009, 0.01, 0.0025), hair, T(x * 0.031, 0.036, 0.0795, 0.2, x * 0.35, x * 0.05)); // brow
      hadd(sph(1, 10, 8), skin, T(x * 0.077, 0.002, -0.008, 0, x * 0.35, 0, 0.009, 0.026, 0.016)); // ear
      hadd(sph(1, 8, 6), shade(skin, 0.96), T(x * 0.0095 * ns, -0.026 * ns, 0.087, 0, 0, 0, 0.0075 * ns, 0.006 * ns, 0.008 * ns));
    }
    hadd(stack([[-0.028 * ns, 0.011 * ns, 0.013 * ns, skin], [-0.02 * ns, 0.0125 * ns, 0.016 * ns, skin, 0, 0.002], [0, 0.009 * ns, 0.011 * ns, skin], [0.02, 0.007, 0.006, skin, 0, -0.002]], 10), skin, T(0, 0, 0.0845)); // nose
    hadd(rbox(kid ? 0.028 : 0.037, 0.0055, 0.008, 0.0025), woman ? '#a04a44' : '#9c5a4c', T(0, -0.054, 0.0765)); hadd(rbox(kid ? 0.02 : 0.027, 0.0055, 0.0085, 0.0025), '#b5705f', T(0, -0.061, 0.0765));
    if (!kid && !woman && !o.clean && rnd() < 0.5) hadd(rbox(0.05, 0.011, 0.014, 0.005), hair, T(0, -0.0445, 0.0805)); // moustache

    /* hair and hats */
    if (hat !== 'scarf') {
      hadd(woman || girl ? HG.long : HG.hair, hair);
      if (girl) for (const x of [-1, 1]) { // plaits with white bows
        hadd(stack([[-0.17, 0.008, 0.008, hair], [-0.13, 0.017, 0.015, hair], [-0.05, 0.019, 0.017, hair], [-0.02, 0.012, 0.012, hair]], 8), hair, T(x * 0.084, -0.02, -0.01, 0, 0, x * 0.16)); hadd(sph(0.016, 8, 6), '#f4f0ee', T(x * 0.087, -0.04, -0.01));
      } else if (woman) hadd(sph(1, 12, 10), hair, T(0, -0.05, -0.055, 0, 0, 0, 0.075, 0.075, 0.045));
    }
    if (hat === 'knit') {
      hadd(HG.knit, hatC);
      hadd(stack([[0.04, 0.0885, 0.108, hatC2], [0.048, 0.094, 0.1135, hatC2], [0.074, 0.0925, 0.112, hatC2], [0.082, 0.086, 0.104, hatC2]], 24, false), hatC2, T(0, 0, -0.004, 0.1));
      if (kid) { // pompom
        hadd(sph(0.033, 10, 8), hatC2, T(0, 0.158, -0.008));
        for (let i = 0; i < 14; i++) { const a = i * 2.4, b = Math.acos(1 - (2 * (i + 0.5)) / 14); hadd(sph(0.012, 6, 5), hatC2, T(Math.sin(b) * Math.cos(a) * 0.03, 0.158 + Math.cos(b) * 0.03, -0.008 + Math.sin(b) * Math.sin(a) * 0.03)); }
      }
    } else if (hat === 'ushanka') {
      const c = o.hatColor || pickR(['#3a2e26', '#55473a', '#222222']), f = shade(c, 1.25);
      hadd(stack([[0.045, 0.09, 0.106, c], [0.09, 0.094, 0.11, c], [0.135, 0.085, 0.1, c], [0.152, 0.06, 0.072, c]], 22), c, T(0, 0, -0.004));
      hadd(rbox(0.135, 0.062, 0.03, 0.014), f, T(0, 0.085, 0.099, -0.1)); hadd(rbox(0.16, 0.08, 0.03, 0.014), f, T(0, 0.045, -0.106));
      for (const x of [-1, 1]) { hadd(rbox(0.03, 0.1, 0.12, 0.014), f, T(x * 0.092, 0.035, -0.012, 0, 0, x * 0.06)); hadd(rbox(0.026, 0.05, 0.075, 0.012), f, T(x * 0.088, -0.025, -0.006)); }
      if (o.star) hadd(sph(0.012, 8, 6), '#b8952a', T(0, 0.09, 0.117));
    } else if (hat === 'cap') {
      const c = pickR(['#33353a', '#4a4a52', '#5a4a3a', '#2a2420']);
      hadd(stack([[0.04, 0.084, 0.102, c], [0.08, 0.088, 0.106, c]], 20, false), c, T(0, 0, -0.004)); hadd(sph(1, 22, 12), c, T(0, 0.074, 0.004, 0.14, 0, 0, 0.103, 0.044, 0.122));
      hadd(sph(1, 16, 8), shade(c, 0.8), T(0, 0.054, 0.103, 0.22, 0, 0, 0.066, 0.008, 0.045));
    } else if (hat === 'scarf') {
      const c = o.scarf || pickR(['#7a2a3a', '#3a3a5a', '#6a5a3a', '#8a8578', '#2f4a46']);
      hadd(HG.shawl, c); hadd(rbox(0.06, 0.04, 0.03, 0.014), c, T(0, -0.125, 0.052, 0.3));
      for (const x of [-1, 1]) hadd(rbox(0.045, 0.09, 0.014, 0.006), c, T(x * 0.03, -0.165, 0.06, -0.15, 0, x * 0.35));
    }
    if (o.bag) { // school satchel
      const bc = pickR(['#7a3a22', '#2f4a8a', '#a03028', '#3a5a3a']), z = -0.215 * fat, y = sY - 0.16;
      K.add(C, rbox(0.25, 0.25, 0.1, 0.025), bc, T(0, y, z)); K.add(C, rbox(0.255, 0.14, 0.108, 0.025), shade(bc, 0.8), T(0, y + 0.06, z));
      for (const x of [-1, 1]) { K.add(C, rbox(0.025, 0.04, 0.012, 0.005), '#d8c890', T(x * 0.07, y - 0.02, z - 0.056)); K.add(C, new THREE.TorusGeometry(0.13, 0.013, 6, 18).rotateY(PI / 2), shade(bc, 0.7), T(x * 0.095, sY - 0.1, -0.02, 0, 0, 0, 1, 0.95, 1.2)); }
    }
    const bones = [], BG = { p: [], n: [], c: [], i: [], si: [], sw: [] };
    const grp = (par, x, y, z) => { const q = new THREE.Bone(); q.position.set(x, y, z); q.userData.at = [x, y, z].map((v, i) => v + (par.userData.at ? par.userData.at[i] : 0)); par.add(q); bones.push(q); return q; };
    const mesh = (kit, bone) => { // every part follows one bone
      const b = kit.b[C], o = bone.userData.at, base = BG.p.length / 3, id = bones.indexOf(bone);
      for (let i = 0; i < b.p.length; i += 3) { BG.p.push(b.p[i] + o[0], b.p[i + 1] + o[1], b.p[i + 2] + o[2]); BG.si.push(id, 0, 0, 0); BG.sw.push(1, 0, 0, 0); }
      for (const v of b.n) BG.n.push(v); for (const v of b.c) BG.c.push(v); for (const v of b.i) BG.i.push(v + base);
    };
    mesh(K, grp(g, 0, 0, 0));

    /* legs with knees, arms with elbows */
    const out = { g, hip: h, kid, amp: woman ? 0.5 : 1 };
    const tL = D.knee, sL = h - D.knee, q = kid ? 0.86 : woman ? 0.88 : 1, legC = woman ? '#3a302c' : pants, b = kid ? 0.78 : 1, top = sL * (woman || kid ? 0.48 : 0.36);
    const aL = D.arm, fL = aL * 0.86, pf = kid ? 0.98 : woman ? 0.86 : 1, hS = kid ? 0.8 : 1;
    for (const [n, x] of [['L', -1], ['R', 1]]) {
      const leg = grp(g, x * 0.088 * D.w, h, 0), kn = grp(leg, 0, -tL, 0), th = new Kit(), sh = new Kit();
      th.add(C, sph(1, 14, 10), legC, T(0, -tL, 0, 0, 0, 0, 0.061 * q, 0.062 * q, 0.064 * q)); th.add(C, stack([[-tL, 0.06 * q, 0.063 * q, legC], [-tL * 0.5, 0.074 * q, 0.078 * q, legC], [-0.02, 0.086 * q, 0.092 * q, legC], [0.03, 0.07 * q, 0.08 * q, legC]], 14)); mesh(th, leg);
      sh.add(C, stack([[-sL + 0.09, 0.052 * q, 0.056 * q, legC, 0, -0.006], [-sL * 0.5, 0.059 * q, 0.064 * q, legC, 0, -0.01], [0, 0.0595 * q, 0.0625 * q, legC]], 14));
      sh.add(C, stack([[-sL + 0.045 * b, 0.048 * b, 0.056 * b, boot], [-sL + top * 0.6, 0.056 * b, 0.062 * b, boot], [-sL + top, 0.064 * b, 0.069 * b, boot]], 14));
      if (kid) sh.add(C, new THREE.TorusGeometry(0.05, 0.014, 6, 16).rotateX(PI / 2), '#e8e2d4', T(0, -sL + top, 0)); // fur trim
      sh.add(C, SHOE, boot, T(0, -sL + 0.04 * b, 0.038 * b, 0, 0, 0, 0.05 * b, 0.07 * b, 0.135 * b)); sh.add(C, rbox(0.094 * b, 0.022, 0.25 * b, 0.01), '#0c0b0a', T(0, -sL + 0.011, 0.036 * b));
      mesh(sh, kn); out['l' + n] = leg; out['k' + n] = kn;
      const arm = grp(g, x * D.shX * Math.max(1, fat / D.w), sY - 0.035, 0), el = grp(arm, 0, -aL, 0), ua = new Kit(), fa = new Kit();
      ua.add(C, stack([[-aL, 0.047 * pf, 0.05 * pf, coat], [-aL * 0.5, 0.055 * pf, 0.058 * pf, coat], [-0.05, 0.06 * pf, 0.067 * pf, coat], [-0.015, 0.057 * pf, 0.064 * pf, coat], [0.012, 0.047 * pf, 0.054 * pf, coat], [0.029, 0.03 * pf, 0.036 * pf, coat], [0.036, 0.012, 0.014, coat]], 16)); ua.add(C, sph(1, 14, 10), coat, T(0, -aL, 0, 0, 0, 0, 0.0475 * pf, 0.05 * pf, 0.05 * pf)); mesh(ua, arm);
      fa.add(C, stack([[-fL, 0.044 * pf, 0.046 * pf, dk], [-fL + 0.03, 0.045 * pf, 0.047 * pf, dk], [-fL + 0.031, 0.043 * pf, 0.045 * pf, coat], [-0.05, 0.048 * pf, 0.05 * pf, coat], [0, 0.0465 * pf, 0.049 * pf, coat]], 14));
      fa.add(C, sph(1, 12, 9), glove, T(0, -fL - 0.055 * hS, 0.006, 0, 0, 0, 0.024 * hS, 0.062 * hS, 0.041 * hS)); fa.add(C, sph(1, 8, 7), glove, T(-x * 0.012, -fL - 0.032 * hS, 0.04 * hS, 0.5, 0, 0, 0.013 * hS, 0.032 * hS, 0.014 * hS));
      mesh(fa, el); out['a' + n] = arm; out['e' + n] = el;
    }
    const bg = new THREE.BufferGeometry();
    for (const [k, a] of [['position', BG.p], ['normal', BG.n], ['color', BG.c]]) bg.setAttribute(k, new THREE.Float32BufferAttribute(a, 3));
    bg.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(BG.si, 4)); bg.setAttribute('skinWeight', new THREE.Float32BufferAttribute(BG.sw, 4)); bg.setIndex(BG.i);
    bg.computeBoundingSphere(); bg.boundingSphere.radius *= 1.25;
    const sm = new THREE.SkinnedMesh(bg, M.cloth); sm.castShadow = sm.receiveShadow = true; g.add(sm); g.updateMatrixWorld(true); sm.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
    for (const x of [-1, 1]) { const n = x < 0 ? 'L' : 'R'; out['a' + n].rotation.z = x * 0.1; out['e' + n].rotation.x = -0.18; }
    if (kid) g.scale.setScalar(o.size || rr(0.82, 1.12));
    out.size = g.scale.x;
    return out;
  };
  // walking / running pose. ph advances with distance, amp is the stride
  VZ.poseWalk = function (p, ph, amp) {
    const s = Math.sin(ph), c = Math.cos(ph), a = amp * p.amp, run = Math.max(0, amp - 0.5);
    p.lL.rotation.x = s * a - run * 0.25; p.lR.rotation.x = -s * a - run * 0.25;
    p.kL.rotation.x = Math.max(0, -c) * a * 1.5 + a * 0.12; p.kR.rotation.x = Math.max(0, c) * a * 1.5 + a * 0.12;
    p.aL.rotation.x = -s * amp * 0.75; p.aR.rotation.x = s * amp * 0.75;
    p.eL.rotation.x = p.eR.rotation.x = -0.18 - amp * 0.35 - run * 2.2;
  };
  VZ.hideLegs = (p) => { p.lL.scale.setScalar(0.001); p.lR.scale.setScalar(0.001); };
  VZ.poseSit = function (p, legs = -1.45, knees = 1.35) { p.lL.rotation.x = p.lR.rotation.x = legs; p.kL.rotation.x = p.kR.rotation.x = knees; };
})();
