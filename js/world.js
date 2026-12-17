/* Vanadzor '93 — world builder: terrain, river, roads, buildings, landmarks */
(function () {
  const { R, RI, pick, ss, fbm, riverZ } = VZ;
  const PI = Math.PI;

  const lam = (o) => VZ.mat(o);
  const matCache = {};
  const col = (c) => matCache[c] || (matCache[c] = lam({ color: c }));
  VZ.col = col;
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

  function texBox(w, h, d, scale = 4) {
    const g = box(w, h, d);
    const uv = g.attributes.uv;
    const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, (uv.getX(i) * dims[f][0]) / scale, (uv.getY(i) * dims[f][1]) / scale);
    }
    return g;
  }

  /* cars and people are built in models.js, playgrounds in playground.js */
  const glassMat = lam({ color: '#141a20', roughness: 0.05, metalness: 0.1 });
  VZ.glassMat = glassMat;
  const chromeMat = VZ.modelMat.chrome;
  const axleGeo = {};
  function axle(r, len) {
    const k = r + '_' + len;
    if (!axleGeo[k]) { axleGeo[k] = new THREE.CylinderGeometry(r, r, len, 10); axleGeo[k].rotateZ(PI / 2); }
    return axleGeo[k];
  }
  /* military vehicles (generic Soviet-style shapes) */
  function vgroup() { const g = new THREE.Group(); const a = (geo, m, x, y, z) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = true; g.add(me); return me; }; return [g, a]; }
  VZ.makeTank = function (c = '#4d5638') {
    const [g, a] = vgroup(), m = col(c), dk = col('#2a2c24');
    a(box(3.0, 0.9, 6.6), m, 0, 0.95, 0);
    for (const s of [-1, 1]) a(box(0.75, 1.0, 6.9), dk, s * 1.55, 0.55, 0);
    a(box(3.7, 0.08, 6.5), m, 0, 1.12, 0);
    a(new THREE.CylinderGeometry(1.3, 1.6, 0.85, 12), m, 0, 1.82, -0.4);
    a(new THREE.CylinderGeometry(0.09, 0.13, 4.8, 8).rotateX(PI / 2), m, 0, 1.9, 3.3);
    a(new THREE.CylinderGeometry(0.35, 0.35, 0.2, 8), m, 0.5, 2.3, -0.6);
    return g;
  };
  VZ.makeBMP = function () {
    const [g, a] = vgroup(), m = col('#55603e'), dk = col('#2a2c24');
    a(box(2.9, 1.2, 6.6), m, 0, 1.15, 0);
    for (const s of [-1, 1]) a(box(0.5, 0.9, 6.7), dk, s * 1.5, 0.5, 0);
    a(new THREE.CylinderGeometry(0.8, 0.95, 0.6, 10), m, -0.2, 2.05, 0.4);
    a(new THREE.CylinderGeometry(0.06, 0.08, 2.4, 6).rotateX(PI / 2), m, -0.2, 2.15, 1.8);
    return g;
  };
  VZ.makeTruck = function () {
    const [g, a] = vgroup(), m = col('#4d5638'), dk = col('#1d1d1d');
    a(box(2.2, 0.4, 7.2), dk, 0, 1.0, 0);
    a(box(2.4, 1.6, 2.0), m, 0, 2.0, 2.5);
    a(box(2.2, 0.6, 0.05), glassMat, 0, 2.4, 3.51);
    a(box(2.5, 2.0, 4.6), col('#5f6346'), 0, 2.3, -1.2);
    for (const z of [2.4, -0.6, -2.3]) a(axle(0.55, 2.5), dk, 0, 0.55, z);
    return g;
  };

  /* ---------------- the city ---------------- */
  VZ.buildWorld = function (scene) {
    const W = (VZ.world = {
      colliders: [], solids: [], emitters: [], winMats: [], pois: [], poi: {}, fires: [], idlers: [], streets: [], ice: [],
      paths: [], walks: [], logs: [], tapes: [], parked: [], liners: [], playSites: [],
      map: { bldg: [], roads: [], areas: [] }, seasonal: {},
    });

    const X = {}; // helpers shared with extras.js
    function add(m, x, y, z, cast = true, recv = true) {
      m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = recv; scene.add(m); return m;
    }
    function collider(x, z, hw, hd) { W.colliders.push({ minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd }); }
    const mapB = (x, z, w, d, c = '#a99c88') => W.map.bldg.push([x, z, w, d, c]);

    /* instanced lists */
    const IL = {};
    // o: cell (m) splits the list into squares that can be skipped when out of view; maxD hides squares beyond that distance
    const inst = (name, geo, mat, cast = true, o = {}) => (IL[name] = { geo, mat, list: [], cast, o });
    const put = (name, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, c) => IL[name].list.push([x, y, z, ry, sx, sy, sz, c]);
    function flush() {
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
      const p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
      const tinted = new Set(); for (const k in IL) if (IL[k].list.some((a) => a[7] !== undefined)) tinted.add(IL[k].mat);
      for (const k in IL) {
        const L = IL[k];
        if (!L.list.length) continue;
        if (!L.geo.boundingSphere) L.geo.computeBoundingSphere();
        const gr = L.geo.boundingSphere.radius + L.geo.boundingSphere.center.length(), cell = L.o.cell || (L.list.length > 150 ? 220 : 8000), cells = new Map();
        for (const a of L.list) { const id = Math.floor(a[0] / cell) + '_' + Math.floor(a[2] / cell); if (!cells.has(id)) cells.set(id, []); cells.get(id).push(a); }
        L.meshes = [];
        for (const list of cells.values()) {
          const im = VZ.instances(L.geo, L.mat, list.length, list.map((a) => [a[0], a[1], a[2], gr * Math.max(a[4], a[5], a[6])]));
          list.forEach((a, i) => {
            e.set(0, a[3], 0); q.setFromEuler(e); p.set(a[0], a[1], a[2]); s.set(a[4], a[5], a[6]);
            m4.compose(p, q, s); im.setMatrixAt(i, m4);
            if (tinted.has(L.mat)) { c.set(a[7] || '#fff').convertSRGBToLinear(); im.setColorAt(i, c); }
          });
          im.castShadow = L.cast; im.receiveShadow = true; scene.add(im); L.meshes.push(im);
          if (L.o.maxD || L.o.winter) { const b = im.geometry.boundingSphere; VZ.lod.push({ o: im, d: (L.o.maxD || 1e5) + b.radius, x: b.center.x, z: b.center.z, winter: L.o.winter }); }
        }
      }
    }

    /* textures & materials */
    const T = {};
    for (const k of ['roof', 'asphalt', 'paving', 'sidewalk', 'tuff', 'metal', 'ground', 'rail', 'stripe', 'traincar', 'house']) T[k] = VZ.simpleTex(k);
    const roofMat = lam({ map: T.roof, roughness: 0.85 }); W.seasonal.roof = roofMat;
    const tuffMat = lam({ map: T.tuff });
    const pavMat = lam({ map: T.paving, bump: 0.35, roughness: 0.85 });
    const metalMat = lam({ map: T.metal, roughness: 0.6, metalness: 0.3, bump: 1.5 });
    const concrete = col('#8e8a82');
    const FDEF = {
      khr: { base: '#cfc6b4', seams: 'rgba(90,80,70,0.35)', balc: 0.55 },
      panel: { base: '#a8aaa5', seams: 'rgba(50,50,50,0.45)', balc: 0.7, rail: '#8a8a84' },
      ochre: { base: '#d2b07a', balc: 0.45, frame: '#efe6d2' },
      tuff: { base: '#c17d5d', blocks: 'rgba(80,35,20,0.35)', arch: true, balc: 0.25, frame: '#ead9c4', rail: '#9a5a40', stains: 6 },
      brick: { base: '#a55a43', blocks: 'rgba(60,25,15,0.45)', balc: 0.4, frame: '#e0d8c8' },
    };
    const FM = {};
    for (const k in FDEF) {
      FM[k] = [0, 1].map(() => {
        const t = VZ.facade(FDEF[k]);
        const m = lam({ map: t.map, emissive: 0xffffff, emissiveMap: t.em, emissiveIntensity: 0, roughness: 1, roughnessMap: t.rough, bump: 0.8 });
        W.winMats.push(m); return m;
      });
    }

    function scaleUV(g, w, h, d, ou, ov) {
      const uv = g.attributes.uv;
      for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
        const i = f * 4 + k;
        let u = uv.getX(i), v = uv.getY(i);
        if (f === 2 || f === 3) { u *= w / 10; v *= d / 10; }
        else { u = (u * VZ.columns(f < 2 ? d : w)) / 8 + ou; v = v * (h / 24) + ov; }
        uv.setXY(i, u, v);
      }
    }

    /* instanced parts */
    VZ.defineBuildingParts(inst);
    inst('door', box(1.4, 2.2, 0.14), col('#4a3424'));
    inst('canopy', box(2.4, 0.16, 1.6), concrete);
    inst('mast', new THREE.CylinderGeometry(0.04, 0.04, 3, 4), col('#555'), false);
    inst('xbar', box(1.6, 0.05, 0.05), col('#555'), false);
    inst('hut', box(4, 2.4, 4), concrete);
    const pH = new THREE.CylinderGeometry(0.08, 0.08, 0.9, 6); pH.rotateX(PI / 2);
    inst('pipeH', pH, col('#5b5650'));
    inst('pipeV', new THREE.CylinderGeometry(0.08, 0.08, 0.9, 6), col('#5b5650'));
    const crownM = lam({ color: '#ffffff' }); W.seasonal.crown = crownM;
    {
      const k = new VZ.geo.Kit(), T3 = VZ.geo.T, b = (w, h, d, x, y, z, c, rx = 0) => k.add('a', new THREE.BoxGeometry(w, h, d), c, T3(x, y, z, rx));
      for (let i = 0; i < 4; i++) b(1.8, 0.035, 0.1, 0, 0.22, -0.2 + i * 0.125, '#7c5634'); for (let i = 0; i < 3; i++) b(1.8, 0.09, 0.03, 0, 0.4 + i * 0.125, -0.27 - i * 0.025, '#7c5634', -0.2);
      for (const s of [-0.7, 0.7]) { b(0.06, 0.44, 0.06, s, 0, 0.16, '#34393a'); b(0.06, 0.95, 0.06, s, 0.25, -0.28, '#34393a', -0.12); b(0.06, 0.05, 0.5, s, 0.18, -0.04, '#34393a'); }
      inst('bench', k.build().a, VZ.modelMat.trim, true, { cell: 220, maxD: 260 });
    }
    inst('post', new THREE.CylinderGeometry(0.06, 0.06, 1, 5).translate(0, 0.5, 0), col('#5a5a5a'));
    inst('lampPole', new THREE.CylinderGeometry(0.09, 0.14, 8, 6).translate(0, 4, 0), col('#4f5552'));
    inst('lampArm', box(0.1, 0.1, 2.2), col('#4f5552'), false);
    const lampMat = lam({ color: '#cfcab8', emissive: '#ffcf80', emissiveIntensity: 0 }); W.lampMat = lampMat;
    inst('lampHead', box(0.5, 0.16, 0.9), lampMat, false);
    inst('houseBody', texBox(1, 1, 1, 1), lam({ map: T.house }));
    const roofG = new THREE.ConeGeometry(0.7072, 1, 4); roofG.rotateY(PI / 4); roofG.translate(0, 0.5, 0);
    const hRoofM = lam({ color: '#ffffff' }); W.seasonal.houseRoof = hRoofM;
    inst('houseRoof', roofG, hRoofM);
    inst('stallTable', box(3, 0.9, 1.5), col('#6d5034'));
    inst('stallRoof', box(3.4, 0.08, 2.4), lam({ color: '#ffffff' }));
    inst('kiosk', box(3, 2.6, 2.4), lam({ color: '#ffffff' }));
    inst('barrel', new THREE.CylinderGeometry(0.32, 0.32, 0.9, 10).translate(0, 0.45, 0), col('#2f5a8a'));
    inst('fence', box(1, 1, 1), concrete);

    /* ---------- apartment block ---------- */
    function apartment(x, z, w, d, floors, type, opt = {}) {
      const y0 = opt.y || 0;
      const h = floors * 3 + 0.6;
      const g = box(w, h, d);
      scaleUV(g, w, h, d, RI(0, 7) / 8, RI(0, 7) / 8);
      const fm = pick(FM[type]);
      const m = new THREE.Mesh(g, [fm, fm, roofMat, roofMat, fm, fm]);
      add(m, x, y0 + h / 2, z);
      W.solids.push(m); collider(x, z, w / 2, d / 2); if (!opt.noMap) mapB(x, z, w, d);
      const alongX = w >= d, L = alongX ? w : d;
      const doors = [];
      if (!opt.noDoors) {
        const n = Math.max(1, Math.floor(L / 16)), nc = VZ.columns(L);
        for (let i = 0; i < n; i++) { const k = Math.min(nc - 1, Math.floor(((i + 0.5) / n) * nc)); doors.push({ side: alongX ? 4 : 0, col: alongX ? k : nc - 1 - k }); }
      }
      VZ.dressBuilding(put, { x, z, w, d, h, y: y0, floors, type, doors });
      for (let i = 0, n = RI(1, 3); i < n; i++) {
        const ax = x + R(-w / 2 + 1, w / 2 - 1), az = z + R(-d / 2 + 1, d / 2 - 1);
        put('mast', ax, y0 + h + 1.5, az); put('xbar', ax, y0 + h + 2.7, az, R(0, 3));
      }
      if (floors >= 9) put('hut', x + R(-w / 5, w / 5), y0 + h + 1.2, z);
      if (!opt.noPipes) {
        for (let i = 0, n = RI(0, Math.ceil(L / 22)); i < n; i++) {
          const y = y0 + RI(0, floors - 1) * 3 + 2.4, side = VZ.rng() < 0.5 ? 1 : -1, t = R(-0.45, 0.45) * L;
          let px, pz, ox = 0, oz = 0;
          if (alongX) { px = x + t; pz = z + side * (d / 2 + 0.45); oz = side * 0.45; put('pipeH', px, y, pz); }
          else { px = x + side * (w / 2 + 0.45); pz = z + t; ox = side * 0.45; put('pipeH', px, y, pz, PI / 2); }
          put('pipeV', px + ox, y + 0.45, pz + oz);
          W.emitters.push({ x: px + ox, y: y + 0.95, z: pz + oz, rate: R(0.6, 1.1), size: 2.4, life: 7, acc: 0 });
        }
      }
      return m;
    }

    function garages(x, z, n, rot) {
      const w = n * 3.6, gt = VZ.simpleTex('garage');
      const g = texBox(w, 2.7, 6, 1);
      const uv = g.attributes.uv;
      for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
        const i = f * 4 + k;
        if (f === 4 || f === 5) uv.setXY(i, (k % 2) * n, k < 2 ? 1 : 0);
      }
      const gm = lam({ map: gt });
      const m = new THREE.Mesh(g, [metalMat, metalMat, roofMat, roofMat, gm, gm]);
      m.rotation.y = rot ? PI / 2 : 0;
      add(m, x, 1.35, z); W.solids.push(m);
      if (rot) { collider(x, z, 3, w / 2); mapB(x, z, 6, w, '#9a9a90'); }
      else { collider(x, z, w / 2, 3); mapB(x, z, w, 6, '#9a9a90'); }
    }

    function tree(x, z, s = 1, y = 0) {
      const h = R(2.2, 3.2) * s, r = R(0, 3), cw = R(1.8, 2.6) * s, ch = R(2, 2.8) * s; R(0, 1); pick([0]); void r; void cw;
      VZ.addTree(x, y, z, (h + ch * 1.9) * 1.06);
    }
    function conifer(x, z, s, y) {
      R(0, 3); VZ.addTree(x, y - 0.2, z, 8.6 * s, 3);
    }

    let parkedLeft = 22;
    function parkedCar(x, z, ry) {
      if (parkedLeft-- <= 0) return;
      const c = VZ.makeCar(pick(VZ.CAR_TYPES), pick(VZ.CAR_COLORS), false, { snow: true, rack: VZ.mrnd.rnd() < 0.2 });
      c.position.set(x, 0, z); c.rotation.y = ry; scene.add(c); VZ.lod.push({ o: c, d: 260 });
      collider(x, z, Math.abs(Math.sin(ry)) > 0.5 ? 2.1 : 0.9, Math.abs(Math.sin(ry)) > 0.5 ? 0.9 : 2.1);
    }

    function courtyard(cx, cz, w, d) {
      if (w < 12 || d < 10) return;
      for (let i = 0, n = RI(3, 7); i < n; i++) tree(cx + R(-w / 2, w / 2), cz + R(-d / 2, d / 2), R(0.8, 1.2));
      // playground (placed later, once every building is known)
      if (VZ.rng() < 0.6) {
        const sx = cx + R(-w / 4, w / 4), sz = cz + R(-d / 4, d / 4);
        W.playSites.push([sx, sz]);
      }
      for (let i = 0; i < 2; i++) put('bench', cx + R(-w / 2, w / 2), 0.22, cz + R(-d / 2, d / 2), VZ.rng() < 0.5 ? 0 : PI / 2);
      // laundry T-poles
      if (VZ.rng() < 0.5) {
        const lx = cx + R(-w / 3, w / 3), lz = cz + R(-d / 3, d / 3);
        put('post', lx - 4, 0, lz, 0, 1, 2.4, 1); put('post', lx + 4, 0, lz, 0, 1, 2.4, 1);
        W.liners.push([lx - 4, lz, lx + 4, lz]);
      }
      if (VZ.rng() < 0.5) parkedCar(cx + R(-w / 3, w / 3), cz + R(-d / 3, d / 3), VZ.rng() < 0.5 ? 0 : PI / 2);
    }

    function fillBlock(x0, x1, z0, z1, central) {
      const BW = x1 - x0, D = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      const types = central ? ['tuff', 'ochre', 'tuff', 'khr'] : ['khr', 'panel', 'khr', 'ochre', 'brick', 'panel'];
      if (D < 34) {
        apartment(cx, cz, Math.min(BW - 8, 88), 12, RI(4, 5), pick(types));
        for (let x = x0 + 4; x < x1; x += R(9, 16)) tree(x, z0 - 1 + (VZ.rng() < 0.5 ? 0 : D + 2), 0.9);
        return;
      }
      const lay = RI(0, 3);
      if (lay === 0) {
        const L = Math.min(BW - 10, 86), f = RI(4, 5);
        apartment(cx, z0 + 8, L, 12, f, pick(types)); apartment(cx, z1 - 8, L, 12, f, pick(types));
        courtyard(cx, cz, L * 0.8, D - 34);
        if (VZ.rng() < 0.4) garages(cx + R(-10, 10), cz, RI(5, 10), false);
      } else if (lay === 1) {
        const L = BW - 12;
        apartment(cx, z0 + 10, L, 13, 9, pick(['panel', 'khr', 'panel']));
        courtyard(cx, cz + D * 0.2, L * 0.8, D * 0.4);
      } else if (lay === 2) {
        const n = BW > 80 ? 3 : 2;
        for (let i = 0; i < n; i++) apartment(x0 + ((i + 0.5) * BW) / n, cz + R(-8, 8), 17, 17, RI(9, 12), pick(['panel', 'panel', 'khr']));
        for (let i = 0; i < 8; i++) tree(R(x0, x1), VZ.rng() < 0.5 ? z0 + 3 : z1 - 3, 1);
      } else {
        const L = D - 10, f = RI(4, 5);
        apartment(x0 + 8, cz, 12, L, f, pick(types)); apartment(x1 - 8, cz, 12, L, f, pick(types));
        courtyard(cx, cz, BW - 40, L * 0.8);
      }
    }

    const ctx = () => ({ W, scene, add, put, inst, collider, mapB, sign, tree, conifer, apartment, garages, lam, col, box, texBox, T, tuffMat, roofMat, pavMat, metalMat, concrete, glassMat, chromeMat, flagAt: (...a) => flagAt(...a), road: (...a) => road(...a), IL, X, vgroup, sideMat: W.seasonal.side, FM, buildTerrain });

    /* ---------- terrain ---------- */
    // non-uniform grid: ~6 m cells near the centre, ~40 m on the distant ranges
    const terrains = [];
    T.ground.repeat.set(1, 1);
    function buildTerrain(cx, cz, half, SEG, dirtZone, warpFn) {
      const WA = 3 * SEG, WB = half - WA;
      const warp = warpFn || ((u) => u * (WA + WB * u * u));
      const tg = new THREE.PlaneGeometry(2, 2, SEG, SEG);
      tg.rotateX(-PI / 2);
      const tp = tg.attributes.position, tuv = tg.attributes.uv;
      for (let i = 0; i < tp.count; i++) {
        const x = cx + warp(tp.getX(i)), z = cz + warp(tp.getZ(i));
        tp.setXYZ(i, x, VZ.height(x, z), z);
        tuv.setXY(i, x / 7, z / 7);
      }
      tg.computeVertexNormals();
      tg.computeBoundingSphere();
      tg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(tp.count * 3), 3));
      const TL = 11, st = SEG / TL, mesh = new THREE.Group(), src = tg.index.array;
      for (let a = 0; a < TL; a++) for (let b = 0; b < TL; b++) {
        const idx = [], bx = new THREE.Box3(), v = new THREE.Vector3(), r0 = Math.round(a * st), r1 = Math.round((a + 1) * st), c0 = Math.round(b * st), c1 = Math.round((b + 1) * st);
        for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) { const k = (r * SEG + c) * 6; for (let i = 0; i < 6; i++) { const q = src[k + i]; idx.push(q); bx.expandByPoint(v.set(tp.getX(q), tp.getY(q), tp.getZ(q))); } }
        const g = new THREE.BufferGeometry(); for (const n in tg.attributes) g.setAttribute(n, tg.attributes[n]); g.setIndex(idx); g.boundingSphere = bx.getBoundingSphere(new THREE.Sphere());
        const m = new THREE.Mesh(g, terrMat); m.receiveShadow = true; mesh.add(m);
      }
      scene.add(mesh);
      const tn = new Float32Array(tp.count);
      for (let i = 0; i < tp.count; i++) tn[i] = fbm(tp.getX(i) / 40, tp.getZ(i) / 40, 3);
      terrains.push({ tg, tn, dirtZone, cx, cz });
      return mesh;
    }
    const terrMat = lam({ map: T.ground, vertexColors: true, roughness: 0.82, bump: 1.6 });
    W.terrain = buildTerrain(0, 0, 4000, 440, (x, z) => Math.abs(x) < 420 && Math.abs(z) < 330);
    W.paintTerrain = function (season) {
      const L = (v) => Math.pow(v, 2.2);
      for (const { tg, tn, dirtZone, cx } of terrains) {
        const tp = tg.attributes.position, tnorm = tg.attributes.normal, tcol = tg.attributes.color.array;
        const forestLine = cx ? 0.75 : 0; // Shamshadin: greener, lusher slopes
        for (let i = 0; i < tp.count; i++) {
          const x = tp.getX(i), y = tp.getY(i), z = tp.getZ(i), n = tn[i], ny = tnorm.getY(i);
          const steep = ss(0.9, 0.68, ny);
          let r, g, b;
          if (season === 'winter') {
            const dirt = ss(0.62, 0.75, n) * (dirtZone(x, z) ? 1 : 0.3);
            r = VZ.lerp(0.9, 0.55, dirt); g = VZ.lerp(0.92, 0.53, dirt); b = VZ.lerp(0.96, 0.48, dirt);
            const rock = steep * (0.55 + 0.45 * n);
            r = VZ.lerp(r, 0.36 + n * 0.08, rock); g = VZ.lerp(g, 0.34 + n * 0.07, rock); b = VZ.lerp(b, 0.33 + n * 0.06, rock);
          } else {
            const m = ss(4, 40, y);
            r = VZ.lerp(0.45 + n * 0.12, 0.27, m); g = VZ.lerp(0.43 + n * 0.1, 0.34, m); b = VZ.lerp(0.26, 0.19, m);
            if (forestLine) { r = VZ.lerp(r, 0.3 + n * 0.1, forestLine); g = VZ.lerp(g, 0.36 + n * 0.08, forestLine); b = VZ.lerp(b, 0.17, forestLine); }
            const alp = ss(420, 620, y);
            r = VZ.lerp(r, 0.5 + n * 0.1, alp); g = VZ.lerp(g, 0.46 + n * 0.08, alp); b = VZ.lerp(b, 0.3, alp);
            const rock = Math.max(steep * 0.85, ss(560, 760, y) * 0.6);
            r = VZ.lerp(r, 0.44, rock); g = VZ.lerp(g, 0.42, rock); b = VZ.lerp(b, 0.4, rock);
            const snowCap = ss(640, 760, y + n * 60) * (1 - ss(0.75, 0.55, ny));
            r = VZ.lerp(r, 0.92, snowCap); g = VZ.lerp(g, 0.93, snowCap); b = VZ.lerp(b, 0.96, snowCap);
          }
          if (y < -0.6) { r = 0.32; g = 0.3; b = 0.25; }
          tcol[i * 3] = L(r); tcol[i * 3 + 1] = L(g); tcol[i * 3 + 2] = L(b);
        }
        tg.attributes.color.needsUpdate = true;
      }
    };

    /* ---------- river Pambak ---------- */
    {
      const wp = [], idx = [], walls = [], widx = [], wuv = [];
      let n = 0, wn = 0;
      const RW = VZ.RIVER_W;
      for (let x = -1300; x <= 1300; x += 8) {
        const z = riverZ(x);
        wp.push(x, -1.15, z - RW - 1, x, -1.15, z + RW + 1);
      wuv.push(x / 9, (z - RW - 1) / 9, x / 9, (z + RW + 1) / 9);
        if (x > -1300) idx.push(n - 2, n - 1, n, n - 1, n + 1, n);
        n += 2;
        if (Math.abs(x) <= 900) {
          for (const s of [-1, 1]) {
            walls.push(x, -1.8, z + s * RW, x, 0.45, z + s * RW, x, 0.45, z + s * (RW + 0.6));
          }
          if (x > -900) for (let k = 0; k < 2; k++) {
            const a = wn - 6 + k * 3, b = wn + k * 3;
            widx.push(a, a + 1, b, a + 1, b + 1, b, a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
          }
          wn += 6;
        }
      }
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(wuv, 2)); wg.setIndex(idx); wg.computeVertexNormals();
      const waterMat = lam({ color: '#4d6166', roughness: 0.06, metalness: 0, normalMap: VZ.waterNormal() });
      waterMat.normalScale.set(0.35, 0.35);
      W.seasonal.water = waterMat;
      const water = new THREE.Mesh(wg, waterMat); water.receiveShadow = true; scene.add(water);
      const bg = new THREE.BufferGeometry();
      bg.setAttribute('position', new THREE.Float32BufferAttribute(walls, 3)); bg.setIndex(widx); bg.computeVertexNormals();
      const bank = new THREE.Mesh(bg, lam({ color: '#8a857c', side: THREE.DoubleSide })); bank.receiveShadow = true; scene.add(bank);
      // willows along the banks
      for (let x = -700; x < 700; x += R(14, 26)) for (const s of [-1, 1]) if (VZ.rng() < 0.6) tree(x, riverZ(x) + s * R(16.5, 19), R(0.9, 1.3));
    }

    /* ---------- roads ---------- */
    const asphMat = lam({ map: T.asphalt, roughness: 1, roughnessMap: VZ.wetTex(128, 256), bump: 0.7 });
    const sideMat = lam({ map: T.sidewalk }); W.seasonal.side = sideMat;
    let ri = 0;
    function road(x1, z1, x2, z2, w) {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const ry = Math.atan2(x2 - x1, z2 - z1);
      const mk = (ww, ll, m, y, su, sv) => {
        const g = new THREE.PlaneGeometry(ww, ll);
        const uv = g.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
        g.rotateX(-PI / 2);
        const me = new THREE.Mesh(g, m); me.rotation.y = ry; me.receiveShadow = true;
        me.position.set((x1 + x2) / 2, y, (z1 + z2) / 2); scene.add(me);
      };
      mk(w, len, asphMat, 0.06 + ri * 0.006, 1, len / 16);
      mk(w + 9, len + 9, sideMat, 0.03 + ri * 0.002, (w + 9) / 3, (len + 9) / 3);
      ri++;
      W.map.roads.push([x1, z1, x2, z2, w]);
    }
    const XS = [-360, -240, -120, 0, 120, 240, 360];
    const ZS = [-300, -200, -100, 0, 120];
    const rw = (x) => (x === 0 ? 18 : 12);
    for (const x of XS) {
      if (x === 0) { road(0, -300, 0, -100, 18); road(0, 0, 0, 120, 18); }
      else if (x === -240) { road(x, -300, x, -100, 12); road(x, 0, x, 120, 12); }
      else road(x, -300, x, 120, 12);
    }
    for (const z of ZS) {
      if (z === 0) road(-750, 0, 450, 0, 14);
      else road(-360, z, 360, z, 12);
    }
    // bridges where streets cross the river
    for (const x of XS) {
      const w = rw(x), rz = riverZ(x);
      add(new THREE.Mesh(texBox(w + 4, 0.8, 34, 4), concrete), x, -0.3, rz);
      for (const s of [-1, 1]) add(new THREE.Mesh(box(0.25, 1, 34), col('#6d6a64')), x + s * (w / 2 + 1.8), 0.6, rz);
      add(new THREE.Mesh(box(w, 3, 2), concrete), x, -2.2, rz);
      VZ.bridges.push({ x0: x - w / 2 - 2, x1: x + w / 2 + 2, z0: rz - 17, z1: rz + 17 });
      W.colliders.push({ minX: x - w / 2 - 2, maxX: x - w / 2 - 1.6, minZ: rz - 17, maxZ: rz + 17 });
      W.colliders.push({ minX: x + w / 2 + 1.6, maxX: x + w / 2 + 2, minZ: rz - 17, maxZ: rz + 17 });
    }
    // street lamps (dead most of the night — no power)
    for (let z = -300; z <= 115; z += 32) for (const s of [-1, 1]) {
      if (z > -100 && z < 0) continue;
      put('lampPole', s * 11, 0, z); put('lampArm', s * 10, 8, z, PI / 2); put('lampHead', s * 10, 7.9, z, PI / 2);
    }
    for (let x = -740; x <= 440; x += 36) for (const s of [-1, 1]) {
      if (Math.abs(x) < 14) continue;
      put('lampPole', x, 0, s * 9.5); put('lampArm', x, 8, s * 9.5 - s * 1); put('lampHead', x, 7.9, s * 8.5);
    }

    /* ---------- city blocks ---------- */
    const inset = (x) => (x === 0 ? 15 : 13);
    const special = (i, j) =>
      (j === 2 && (i === 0 || i === 1 || i === 2 || i === 3 || i === 4)) || (i === 5 && j === 0) || (i === 2 && j === 1) || (i === 1 && j === 3);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) {
      const x0 = XS[i] + inset(XS[i]), x1 = XS[i + 1] - inset(XS[i + 1]);
      const central = Math.abs((XS[i] + XS[i + 1]) / 2) < 130 && j >= 1 && j <= 3;
      if (special(i, j)) continue;
      if (j === 3) {
        const rzMin = Math.min(riverZ(x0), riverZ(x1), riverZ((x0 + x1) / 2));
        const rzMax = Math.max(riverZ(x0), riverZ(x1), riverZ((x0 + x1) / 2));
        fillBlock(x0, x1, 13, rzMin - 17, central);
        fillBlock(x0, x1, rzMax + 17, 120 - 13, central);
      } else if (j === 4) {
        if (i === 2 || i === 3) continue; // station square
        const z0 = 133, z1 = 192;
        if (i === 1 || i === 4) { garages((x0 + x1) / 2, z0 + 8, 20, false); garages((x0 + x1) / 2, z0 + 26, 20, false); garages((x0 + x1) / 2, z0 + 44, 18, false); }
        else fillBlock(x0, x1, z0, z1, false);
      } else {
        fillBlock(x0, x1, ZS[j] + 13, ZS[j + 1] - 13, central);
      }
    }
    // church block strip south of the church (i=1, j=3 south part)
    {
      const x0 = -240 + 13, x1 = -120 - 13;
      fillBlock(x0, x1, Math.max(riverZ(x0), riverZ(x1), riverZ(-180)) + 17, 107, false);
    }

    /* ---------- flag of the republic (pole at x,z; flag hangs toward +z) ---------- */
    W.flags = [];
    let flagTex = null;
    function flagAt(x, y, z) {
      if (!flagTex) {
        const [fc, fg] = VZ.cv(96, 48);
        ['#d90012', '#0033a0', '#f2a800'].forEach((c, i) => { fg.fillStyle = c; fg.fillRect(0, i * 16, 96, 16); });
        flagTex = new THREE.CanvasTexture(fc);
      }
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.8, 12, 1), lam({ map: flagTex, side: THREE.DoubleSide, bump: 0 }));
      flag.position.set(x, y, z + 1.8); flag.rotation.y = PI / 2; scene.add(flag);
      W.flags.push(flag);
    }

    /* ---------- sign helper ---------- */
    function sign(lines, bg, fg, w, h, x, y, z, ry, cw = 512, chh = 128) {
      const t = VZ.signTex(lines, bg, fg, cw, chh);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lam({ map: t, bump: 0, roughness: 0.6 }));
      m.rotation.y = ry; m.position.set(x, y, z); scene.add(m); return m;
    }

    /* ---------- central square ---------- */
    {
      const g = new THREE.PlaneGeometry(224, 92);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 56, uv.getY(i) * 23);
      g.rotateX(-PI / 2);
      add(new THREE.Mesh(g, pavMat), 0, 0.05, -50, false, true);
      W.map.areas.push([0, -50, 224, 92, '#d3c8b4']);
      // Palace of Culture
      const pz = -84;
      add(new THREE.Mesh(texBox(64, 16, 16), tuffMat), 0, 8, pz); collider(0, pz, 32, 8); mapB(0, pz, 64, 16, '#c08a6a');
      add(new THREE.Mesh(texBox(40, 5, 12), tuffMat), 0, 18.5, pz);
      add(new THREE.Mesh(texBox(44, 2, 9), tuffMat), 0, 14, pz + 12);
      const colG = new THREE.CylinderGeometry(0.75, 0.9, 13, 10);
      for (let x = -20; x <= 20; x += 4.4) { add(new THREE.Mesh(colG, col('#d9c6b0')), x, 6.5, pz + 14.5); collider(x, pz + 14.5, 0.9, 0.9); }
      for (let k = 0; k < 3; k++) add(new THREE.Mesh(box(48, 0.35, 3), col('#a89c8c')), 0, 0.175 + k * 0.35, pz + 20.5 - k * 1.5, false);
      sign('ՄՇԱԿՈՒՅԹԻ ՊԱԼԱՏ', '#b6553a', '#f6ead8', 30, 1.6, 0, 14, pz + 16.55, 0, 1024, 64);
      W.poi.palace = { x: 0, z: pz + 22 };
      // the empty pedestal
      add(new THREE.Mesh(box(9, 0.6, 9), col('#7e766c')), 0, 0.3, -40);
      add(new THREE.Mesh(texBox(4, 4.5, 4, 2), lam({ map: T.paving, color: '#b9b2a8', bump: 0.6 })), 0, 2.8, -40);
      add(new THREE.Mesh(box(4.5, 0.3, 4.5), col('#8e877c')), 0, 5.2, -40);
      for (const [bx, bz] of [[-0.6, -0.5], [0.7, 0.4]]) add(new THREE.Mesh(box(0.12, 0.5, 0.12), col('#5a3a2a')), bx, 5.55, -40 + bz, false); // sawn-off bronze stumps
      collider(0, -40, 4.5, 4.5);
      W.poi.pedestal = { x: 0, z: -40 };
      for (const s of [-1, 1]) {
        add(new THREE.Mesh(box(18, 0.5, 6), col('#4a3a2a')), s * 34, 0.25, -40, false);
        for (let z = -92; z <= -8; z += 12) tree(s * 106, z, 1.1);
        for (let x = -100; x <= 100; x += 25) put('bench', x, 0.22, -10, 0);
        for (let z = -60; z <= -20; z += 20) { put('lampPole', s * 22, 0, z); put('lampArm', s * 21, 8, z, PI / 2); put('lampHead', s * 21, 7.9, z, PI / 2); }
      }
      // City hall + flag of the new republic
      apartment(-88, -48, 22, 44, 4, 'tuff', { noPipes: true });
      put('post', -72, 0, -48, 0, 1.6, 14, 1.6);
      flagAt(-72, 12.8, -48);
      W.poi.cityhall = { x: -72, z: -48 };
      // Hotel
      apartment(88, -48, 20, 42, 9, 'panel', { noPipes: true });
      sign(['ԳՈՒԳԱՐՔ', 'ՀՅՈՒՐԱՆՈՑ'], '#2a2a2a', '#e8d27a', 16, 3.4, 77.9, 29.9, -48, -PI / 2, 512, 160);
      W.poi.hotel = { x: 74, z: -48 };
    }

    /* ---------- church: Holy Mother of God ---------- */
    {
      const cx = -180, cz = 25;
      add(new THREE.Mesh(texBox(24, 10, 12), tuffMat), cx, 5, cz); collider(cx, cz, 12, 6);
      const pr = new THREE.CylinderGeometry(1, 1, 24.6, 3); pr.rotateZ(PI / 2); pr.rotateX(-PI / 2);
      const roofStone = col('#7a5a4c');
      const rf = new THREE.Mesh(pr, roofStone); rf.scale.set(1, 4 / 1.5, 13 / 1.732);
      add(rf, cx, 10 + 0.5 * (4 / 1.5), cz);
      add(new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 5.5, 8), tuffMat), cx + 2, 15, cz);
      add(new THREE.Mesh(new THREE.ConeGeometry(3.7, 5, 8), roofStone), cx + 2, 20.2, cz);
      add(new THREE.Mesh(box(0.25, 2.2, 0.25), col('#d9c070')), cx + 2, 23.8, cz);
      add(new THREE.Mesh(box(1.2, 0.25, 0.25), col('#d9c070')), cx + 2, 24.2, cz);
      add(new THREE.Mesh(texBox(0.6, 5, 3.6), tuffMat), cx - 12.2, 2.5, cz);
      add(new THREE.Mesh(box(1.8, 3.2, 0.2), col('#3a2418')), cx - 12.55, 1.6, cz, true).rotation.y = PI / 2;
      // churchyard wall
      const wall = (x, z, w, d) => { add(new THREE.Mesh(texBox(w, 1.6, d, 2), tuffMat), x, 0.8, z); collider(x, z, w / 2, d / 2); };
      wall(cx, cz - 11, 40, 0.6); wall(cx + 20, cz, 0.6, 22); wall(cx, cz + 11, 40, 0.6);
      wall(cx - 20, cz - 7, 0.6, 8); wall(cx - 20, cz + 7, 0.6, 8);
      // khachkar (cross-stone)
      add(new THREE.Mesh(texBox(1.1, 2.2, 0.35, 1), tuffMat), cx - 16, 1.1, cz + 6);
      add(new THREE.Mesh(box(0.15, 1.2, 0.05), col('#7a3f2a')), cx - 16, 1.3, cz + 6.2);
      add(new THREE.Mesh(box(0.7, 0.15, 0.05), col('#7a3f2a')), cx - 16, 1.5, cz + 6.2);
      for (let i = 0; i < 6; i++) tree(cx + R(-17, 17), cz + (i % 2 ? 9 : -9), 0.9);
      mapB(cx, cz, 24, 12, '#c08a6a');
      W.poi.church = { x: cx - 24, z: cz };
    }

    /* ---------- bakery & block ---------- */
    {
      const bx = -60, bz = -118;
      add(new THREE.Mesh(texBox(20, 5, 12), lam({ map: T.tuff, color: '#f0d8a0' })), bx, 2.5, bz); collider(bx, bz, 10, 6);
      add(new THREE.Mesh(box(20.6, 0.4, 12.6), roofMat), bx, 5.2, bz);
      put('door', bx, 1.1, bz + 6.05);
      sign('ՀԱՑ', '#f2e6c8', '#8a2a1a', 6, 1.6, bx, 4, bz + 6.06, 0, 256, 96);
      mapB(bx, bz, 20, 12, '#c9a46a');
      W.poi.bakery = { x: bx, z: bz + 8 };
      fillBlock(-120 + 13, -13, -200 + 13, -132, false);
    }

    /* ---------- market ---------- */
    {
      const x0 = 133, x1 = 227, z0 = -87, z1 = -13;
      const tarps = ['#2f6aa8', '#c23a2a', '#e0b030', '#3a8a4a', '#d0d0c8', '#8a3a8a'];
      for (let r = 0; r < 3; r++) for (let k = 0; k < 7; k++) {
        const x = x0 + 10 + k * 12, z = z0 + 14 + r * 18;
        put('stallTable', x, 0.45, z); put('stallRoof', x, 2.4, z, 0, 1, 1, 1, pick(tarps));
        put('post', x - 1.6, 0, z - 1.1, 0, 1, 2.4, 1); put('post', x + 1.6, 0, z - 1.1, 0, 1, 2.4, 1);
        collider(x, z, 1.5, 0.8);
      }
      for (let k = 0; k < 5; k++) {
        const x = x0 + 8 + k * 9;
        put('kiosk', x, 1.3, z1 - 4, 0, 1, 1, 1, pick(['#d8d0b0', '#7aa0c0', '#c8a040', '#a04030', '#5a8a5a']));
        collider(x, z1 - 4, 1.5, 1.2);
      }
      sign(['ԿՐՊԱԿ', 'Сникерс · Marlboro'], '#c03020', '#fff4d0', 2.8, 0.7, x0 + 8, 2.9, z1 - 2.75, 0);
      // kerosene corner
      for (let i = 0; i < 9; i++) put('barrel', 210 + (i % 3) * 0.8, 0, -36 + Math.floor(i / 3) * 0.8);
      collider(211, -35.2, 1.4, 1.4);
      sign('ՆԱՎԹ', '#2f5a8a', '#ffffff', 2.4, 0.8, 211, 2.2, -36.8, 0, 256, 96);
      W.poi.kerosene = { x: 211, z: -32 };
      // market arch
      put('post', 168, 0, z1 + 4, 0, 2, 5, 2); put('post', 192, 0, z1 + 4, 0, 2, 5, 2);
      sign('ՇՈՒԿԱ', '#3a6a3a', '#f8f0d8', 24, 2.2, 180, 5.6, z1 + 4, 0, 1024, 96);
      W.map.areas.push([180, -50, 94, 74, '#d6c9a8']);
      W.poi.market = { x: 180, z: z1 + 6 };
    }

    /* ---------- city park + Ferris wheel ---------- */
    {
      W.map.areas.push([-240, -50, 224, 84, '#b5c193']);
      const pg2 = new THREE.PlaneGeometry(4, 160); pg2.rotateX(-PI / 2);
      add(new THREE.Mesh(pg2, pavMat), -240, 0.04, -50, false).rotation.y = PI / 2;
      add(new THREE.Mesh(new THREE.PlaneGeometry(4, 84).rotateX(-PI / 2), pavMat), -180, 0.045, -50, false);
      for (let i = 0; i < 70; i++) {
        const x = R(-350, -130), z = R(-92, -8);
        if (Math.hypot(x + 300, z + 50) < 18 || Math.abs(z + 50) < 4 || Math.abs(x + 180) < 4) continue;
        tree(x, z, R(0.9, 1.4));
      }
      for (let x = -340; x <= -140; x += 16) put('bench', x, 0.22, -46.5, 0);
      // Ferris wheel
      const wx = -300, wz = -50, wy = 17;
      const legG = new THREE.CylinderGeometry(0.3, 0.4, 18.5, 6);
      for (const s of [-1, 1]) for (const k of [-1, 1]) {
        const leg = new THREE.Mesh(legG, col('#d8d8d0'));
        leg.position.set(wx + k * 4.2, 8.6, wz + s * 2.2); leg.rotation.z = k * 0.25; leg.castShadow = true; scene.add(leg);
      }
      const wheel = new THREE.Group(); wheel.position.set(wx, wy, wz); scene.add(wheel);
      const ringG = new THREE.TorusGeometry(14, 0.22, 6, 40);
      for (const s of [-1, 1]) { const r = new THREE.Mesh(ringG, col('#e8e4dc')); r.position.z = s * 1.4; wheel.add(r); }
      const spokeG = new THREE.CylinderGeometry(0.08, 0.08, 28, 4);
      const cabs = [];
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * PI * 2;
        const sp = new THREE.Mesh(spokeG, col('#c9c5bc')); sp.rotation.z = a; wheel.add(sp);
        const cab = new THREE.Group();
        const cb = new THREE.Mesh(box(1.6, 1.4, 1.8), col(['#c8402a', '#e0b030', '#2f6aa8', '#3a8a4a'][i % 4]));
        cb.position.y = -1.2; cb.castShadow = true; cab.add(cb);
        cab.position.set(Math.cos(a) * 14, Math.sin(a) * 14, 0); wheel.add(cab); cabs.push(cab);
      }
      W.wheel = { g: wheel, cabs };
      collider(wx, wz, 5, 3);
      W.poi.park = { x: wx + 20, z: wz };
      // firewood bundles spawn among the trees
      for (let i = 0; i < 7; i++) W.logs.push({ x: R(-345, -140), z: pick([R(-88, -56), R(-44, -12)]) });
      // a dry fountain
      add(new THREE.Mesh(new THREE.CylinderGeometry(5, 5.4, 0.8, 16), col('#9a948a')), -180, 0.4, -50);
      collider(-180, -50, 4.5, 4.5);
    }

    /* ---------- home: building 12 ---------- */
    {
      apartment(300, -262, 84, 12, 5, 'khr');
      sign('12', '#cfc6b4', '#333', 2, 2, 342.1, 12, -262, PI / 2, 128, 128);
      garages(300, -226, 14, false);
      for (let i = 0; i < 6; i++) tree(R(256, 344), R(-250, -236), 1);
      W.poi.home = { x: 300, z: -254 };
      W.carSpawn = { x: 278, z: -246, h: PI / 2 };
    }

    /* ---------- station + railway ---------- */
    {
      const g = new THREE.PlaneGeometry(232, 46); const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 58, uv.getY(i) * 11.5);
      g.rotateX(-PI / 2); add(new THREE.Mesh(g, pavMat), 0, 0.05, 155, false);
      W.map.areas.push([0, 155, 232, 46, '#d3c8b4']);
      add(new THREE.Mesh(texBox(56, 9, 12), tuffMat), 0, 4.5, 186); collider(0, 186, 28, 6);
      add(new THREE.Mesh(box(57, 0.6, 13), col('#6b5248')), 0, 9.3, 186);
      add(new THREE.Mesh(texBox(10, 18, 10), tuffMat), 0, 9, 186);
      add(new THREE.Mesh(new THREE.ConeGeometry(7.6, 4, 4).rotateY(PI / 4), col('#6b5248')), 0, 20, 186);
      const [cc, cg] = VZ.cv(128, 128);
      cg.fillStyle = '#efe8d8'; cg.beginPath(); cg.arc(64, 64, 60, 0, 7); cg.fill();
      cg.strokeStyle = '#222'; cg.lineWidth = 5; cg.stroke();
      cg.lineWidth = 6; cg.beginPath(); cg.moveTo(64, 64); cg.lineTo(64, 24); cg.moveTo(64, 64); cg.lineTo(92, 74); cg.stroke();
      const clock = new THREE.Mesh(new THREE.CircleGeometry(2.6, 20), lam({ map: new THREE.CanvasTexture(cc), bump: 0 }));
      clock.position.set(0, 14.5, 180.94); clock.rotation.y = PI; scene.add(clock);
      sign('ՎԱՆԱՁՈՐ', '#efe2c8', '#8a2a1a', 14, 2, 0, 7.6, 179.9, PI, 1024, 128);
      put('door', 0, 1.1, 179.95);
      mapB(0, 186, 56, 12, '#c08a6a');
      W.poi.station = { x: 0, z: 172 };
      add(new THREE.Mesh(box(220, 0.9, 5), col('#8d8880')), 0, 0.45, 197.5, false);
      collider(0, 197.5, 110, 2.5);
      const rg = new THREE.PlaneGeometry(4, 1520); const ruv = rg.attributes.uv;
      for (let i = 0; i < ruv.count; i++) ruv.setXY(i, ruv.getX(i), ruv.getY(i) * 380);
      rg.rotateX(-PI / 2);
      const rm = new THREE.Mesh(rg, lam({ map: T.rail })); rm.rotation.y = PI / 2; rm.position.set(0, 0.08, 205); rm.receiveShadow = true; scene.add(rm);
      for (const s of [-0.72, 0.72]) add(new THREE.Mesh(box(1520, 0.16, 0.1), col('#9a9a98')), 0, 0.2, 205 + s, false);
      // the train
      const train = new THREE.Group();
      const carT = lam({ map: T.traincar });
      const loco = new THREE.Mesh(box(3.2, 3.8, 17), col('#4a6a3a')); loco.position.set(0, 2.4, 0); train.add(loco);
      const stripe = new THREE.Mesh(box(3.25, 0.3, 17.05), col('#d8b84a')); stripe.position.set(0, 1.6, 0); train.add(stripe);
      const lw = new THREE.Mesh(box(3.0, 0.9, 0.1), glassMat); lw.position.set(0, 3.4, 8.52); train.add(lw);
      for (let i = 1; i <= 5; i++) {
        const c = new THREE.Mesh(box(3.1, 3.4, 22), [carT, carT, col('#5a5a58'), col('#5a5a58'), col('#3e5a3c'), col('#3e5a3c')]);
        c.position.set(0, 2.3, -i * 23 + 2.5); train.add(c);
      }
      train.traverse((m) => { if (m.isMesh) m.castShadow = true; });
      train.rotation.y = PI / 2; train.position.set(-700, 0, 205); scene.add(train);
      W.train = train;
      W.map.rail = 205;
    }

    /* ---------- chemical combine ---------- */
    {
      const g = new THREE.PlaneGeometry(280, 135).rotateX(-PI / 2);
      add(new THREE.Mesh(g, col('#77736c')), 590, 0.04, -32, false);
      W.map.areas.push([590, 25, 280, 250, '#bdb2a4']);
      const shed = (x, z, w, d, h, c) => { add(new THREE.Mesh(texBox(w, h, d, 6), lam({ map: T.metal, color: c })), x, h / 2, z); collider(x, z, w / 2, d / 2); mapB(x, z, w, d, '#9a9188'); };
      shed(520, -50, 60, 28, 16, '#c0b0a0'); shed(530, 112, 50, 30, 20, '#a8b0a8');
      shed(640, -50, 40, 30, 12, '#b0a090'); shed(660, 116, 60, 24, 14, '#c0b8a8');
      apartment(500, 10, 30, 14, 4, 'brick', { noPipes: true });
      const stackG = (h) => { const cg2 = new THREE.CylinderGeometry(2, 3.2, h, 14); const uv = cg2.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 3); return cg2; };
      const stackM = lam({ map: T.stripe });
      [[600, 30, 82, true], [630, 30, 70, true], [575, 105, 60, false]].forEach(([x, z, h, smoke]) => {
        add(new THREE.Mesh(stackG(h), stackM), x, h / 2, z); collider(x, z, 3, 3);
        if (smoke) W.emitters.push({ x, y: h + 1, z, rate: 5, size: 16, life: 16, acc: 0, big: true });
      });
      W.stackTop = { x: 600, y: 83, z: 30 };
      for (let k = 0; k < 3; k++) {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 120, 8).rotateZ(PI / 2), col('#8a8a80'));
        add(pipe, 590, 5 + k * 1.6, -5);
      }
      for (let x = 470; x <= 710; x += 30) put('fence', x, 3.2, -5, 0, 1, 6, 1);
      // fence
      const fw = (x, z, w, d) => { put('fence', x, 1.1, z, 0, w, 2.2, d); collider(x, z, w / 2, d / 2); };
      fw(590, -100, 280, 0.3); fw(590, 150, 280, 0.3); fw(730, 25, 0.3, 250);
      fw(450, -55, 0.3, 90); fw(450, 90, 0.3, 120);
      put('post', 450, 0, -9, 0, 2, 7, 2); put('post', 450, 0, 9, 0, 2, 7, 2);
      sign('ՔԻՄԿՈՄԲԻՆԱՏ', '#b6553a', '#f6ead8', 18, 1.6, 450, 7.6, 0, -PI / 2, 1024, 96);
      W.poi.plant = { x: 440, z: 0 };
    }

    /* ---------- ԴՈՒՑ: the military town (Sivashakan district) ----------
       Former garrison of the Soviet 15th "Sivash" Motor Rifle Division,
       disbanded in June 1992; the Armenian army took over its equipment.
       Exact layout is not documented publicly: this is a typical Soviet military town. */
    {
      const X0 = -620, X1 = -420, Z0 = -290, Z1 = -110, cx = -520, cz = -200;
      W.map.areas.push([cx, cz, X1 - X0, Z1 - Z0, '#c4c3a2']);
      road(-360, -200, -420, -200, 12);
      road(-420, -200, -452, -200, 10);
      const olive = col('#4d5638');
      // perimeter: concrete panel fence with a gate in the east side
      const fw = (x, z, w, d) => { put('fence', x, 1.3, z, 0, w, 2.6, d); collider(x, z, w / 2, d / 2); };
      fw(cx, Z0, X1 - X0, 0.3); fw(cx, Z1, X1 - X0, 0.3); fw(X0, cz, 0.3, Z1 - Z0);
      fw(X1, (Z0 + cz - 7) / 2, 0.3, cz - 7 - Z0); fw(X1, (Z1 + cz + 7) / 2, 0.3, Z1 - (cz + 7));
      // gate: posts, beam, open green leaves with red stars, sign
      const [sc2, sg2] = VZ.cv(128, 64);
      sg2.fillStyle = '#3f5a36'; sg2.fillRect(0, 0, 128, 64);
      sg2.strokeStyle = '#2e4228'; sg2.lineWidth = 3; sg2.strokeRect(3, 3, 122, 58);
      sg2.fillStyle = '#c8281e'; sg2.beginPath();
      for (let i = 0; i < 10; i++) { const a = -PI / 2 + (i * PI) / 5, rr = i % 2 ? 9 : 22; sg2.lineTo(64 + Math.cos(a) * rr, 33 + Math.sin(a) * rr); }
      sg2.fill();
      const leafM = lam({ map: new THREE.CanvasTexture(sc2) });
      for (const s of [-1, 1]) {
        add(new THREE.Mesh(box(1.2, 5, 1.2), col('#9a948a')), X1, 2.5, cz + s * 7.6); collider(X1, cz + s * 7.6, 0.6, 0.6);
        add(new THREE.Mesh(box(6.4, 2.6, 0.12), leafM), X1 - 3.4, 1.4, cz + s * 6.9);
      }
      add(new THREE.Mesh(box(0.7, 0.7, 16.4), col('#8a847a')), X1, 4.8, cz);
      sign(['ԶՈՐԱՄԱՍ', 'ԴՈՒՑ · Սիվաշական ավան'], '#3f4a32', '#f0e6c8', 10, 2.4, X1 + 0.4, 6.4, cz, PI / 2);
      // checkpoint booth (KPP) and striped barrier
      add(new THREE.Mesh(texBox(5, 3, 4, 2), lam({ map: T.tuff, color: '#e8e0d0' })), X1 + 4, 1.5, cz - 11); collider(X1 + 4, cz - 11, 2.5, 2);
      add(new THREE.Mesh(box(5.4, 0.3, 4.4), roofMat), X1 + 4, 3.15, cz - 11);
      add(new THREE.Mesh(box(0.05, 1.1, 2.6), glassMat), X1 + 1.47, 1.8, cz - 11);
      for (let i = 0; i < 6; i++) add(new THREE.Mesh(box(0.14, 0.14, 1), col(i % 2 ? '#f0ece4' : '#c8281e')), X1 + 2.5, 1.05, cz - 5.8 + i, false);
      put('post', X1 + 2.5, 0, cz - 6.4, 0, 1.5, 1.1, 1.5);
      W.sentries = [{ x: X1 + 2, z: cz - 7.6, ry: PI / 2 }, { x: X1 + 2, z: cz + 8.6, ry: PI / 2 }];
      // tank monument on a pedestal by the gate
      add(new THREE.Mesh(texBox(5, 2.4, 9, 2), lam({ map: T.tuff, color: '#a8a096' })), X1 - 14, 1.2, cz + 22); collider(X1 - 14, cz + 22, 2.5, 4.5);
      const mon = VZ.makeTank('#3f4a30'); mon.position.set(X1 - 14, 2.4, cz + 22); mon.rotation.y = PI / 2; scene.add(mon);
      // parade ground with lines, tribune, slogan, flag
      {
        const g = new THREE.PlaneGeometry(80, 56); g.rotateX(-PI / 2);
        add(new THREE.Mesh(g, lam({ map: T.asphalt, color: '#b0b0b0' })), -490, 0.07, cz, false);
        const lineM = col('#e8e4da');
        const ln = (x, z, w, d) => add(new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-PI / 2), lineM), x, 0.09, z, false);
        ln(-490, cz - 27, 78, 0.4); ln(-490, cz + 27, 78, 0.4); ln(-529, cz, 0.4, 54); ln(-451, cz, 0.4, 54);
        for (let x = -515; x <= -465; x += 10) ln(x, cz, 0.3, 40);
        add(new THREE.Mesh(texBox(4, 1.4, 20), tuffMat), -536, 0.7, cz); collider(-536, cz, 2, 10);
        add(new THREE.Mesh(texBox(0.6, 4.5, 20), tuffMat), -538.3, 2.25, cz);
        add(new THREE.Mesh(box(5, 0.3, 21), roofMat), -536.5, 4.6, cz);
        sign('ՓԱՌՔ ՀԱՅԿԱԿԱՆ ԲԱՆԱԿԻՆ', '#b6553a', '#f6ead8', 16, 1.4, -537.95, 3.4, cz, PI / 2, 1024, 96);
        put('post', -532, 0, cz - 13, 0, 1.6, 12, 1.6);
        flagAt(-532, 10.8, cz - 13);
        W.squads = [{ x0: -515, x1: -462, z: cz - 4, rows: 3, cols: 4 }];
      }
      // barracks (brick), officers' housing (DOS), House of Officers
      apartment(-470, -268, 64, 13, 4, 'brick', { noPipes: true });
      apartment(-575, -128, 56, 13, 3, 'brick', { noPipes: true });
      apartment(-470, -128, 60, 12, 5, 'panel');
      {
        const hx = -600, hz = cz;
        add(new THREE.Mesh(texBox(20, 10, 30), tuffMat), hx, 5, hz); collider(hx, hz, 10, 15); mapB(hx, hz, 20, 30, '#c08a6a');
        add(new THREE.Mesh(texBox(4, 1.2, 22), tuffMat), hx + 12, 9.4, hz);
        for (let z = -9; z <= 9; z += 3.6) { add(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 8.8, 8), col('#e0d4c0')), hx + 12.6, 4.4, hz + z); collider(hx + 12.6, hz + z, 0.6, 0.6); }
        sign('ՍՊԱՆԵՐԻ ՏՈՒՆ', '#efe2c8', '#5a2a1a', 12, 1.1, hx + 14.05, 9.4, hz, PI / 2, 1024, 96);
      }
      // vehicle park: garage boxes and rows of armour and trucks
      garages(-580, -282, 18, false);
      for (let i = 0; i < 5; i++) { const t = VZ.makeTank(); t.position.set(-606 + i * 10, 0, -262); scene.add(t); collider(-606 + i * 10, -262, 1.9, 3.5); }
      for (let i = 0; i < 3; i++) { const t = VZ.makeBMP(); t.position.set(-606 + i * 10, 0, -246); scene.add(t); collider(-606 + i * 10, -246, 1.7, 3.5); }
      for (let i = 0; i < 3; i++) { const t = VZ.makeTruck(); t.position.set(-576 + i * 9, 0, -246); scene.add(t); collider(-576 + i * 9, -246, 1.3, 3.8); }
      mapB(-580, -254, 70, 26, '#8f9478');
      // water tower
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 18, 8), col('#8a847a')), -432, 9, -236);
      add(new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3, 5, 12), col('#7a8a7a')), -432, 20, -236);
      add(new THREE.Mesh(new THREE.ConeGeometry(3.9, 1.6, 12), col('#5a6a5a')), -432, 23.3, -236);
      collider(-432, -236, 0.8, 0.8);
      // trees along the inner road and a few soldiers' benches
      for (let x = -600; x <= -440; x += 14) { tree(x, -232, 0.9); tree(x, -150, 0.9); }
      for (let i = 0; i < 6; i++) put('bench', -505 + i * 8, 0.22, cz + 31, 0);
      W.poi.duc = { x: X1 + 8, z: cz };
    }

    /* ---------- errands: drinking fountain, pharmacy, roadside petrol ---------- */
    {
      // pulpulak: the little stone drinking fountain every Armenian town has
      const px = 16, pz = -24;
      add(new THREE.Mesh(texBox(0.7, 1.15, 0.7, 1), tuffMat), px, 0.575, pz);
      add(new THREE.Mesh(texBox(1.3, 0.35, 0.9, 1), tuffMat), px, 0.175, pz + 0.75);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 6).rotateX(PI / 2), chromeMat), px, 0.95, pz + 0.48);
      const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.62, 5), lam({ color: '#c8dce8', roughness: 0.05, transparent: true, opacity: 0.6 }));
      stream.position.set(px, 0.64, pz + 0.62); scene.add(stream);
      collider(px, pz + 0.3, 0.7, 0.9);
      W.poi.water = { x: px, z: pz + 2.2 };
      // pharmacy pavilion on the square
      const fx = 55, fz = -26;
      add(new THREE.Mesh(texBox(8, 3.4, 5, 2), lam({ map: T.paving, color: '#f4f0e4' })), fx, 1.7, fz); collider(fx, fz, 4, 2.5);
      add(new THREE.Mesh(box(8.6, 0.25, 5.6), concrete), fx, 3.5, fz);
      put('door', fx, 1.1, fz + 2.56);
      for (const s of [-1, 1]) add(new THREE.Mesh(box(2.2, 1.3, 0.06), glassMat), fx + s * 2.5, 1.75, fz + 2.53, false);
      sign('ԴԵՂԱՏՈՒՆ', '#2f7a4a', '#ffffff', 5.6, 0.85, fx, 2.95, fz + 2.57, 0, 512, 80);
      const cross = lam({ color: '#30a050', emissive: '#30ff70', emissiveIntensity: 0 }); W.crossMat = cross;
      add(new THREE.Mesh(box(0.9, 0.3, 0.12), cross), fx - 3.3, 4.2, fz + 2.5, false);
      add(new THREE.Mesh(box(0.3, 0.9, 0.12), cross), fx - 3.3, 4.2, fz + 2.5, false);
      mapB(fx, fz, 8, 5, '#9ab89a');
      W.poi.pharmacy = { x: fx, z: fz + 5 };
      // roadside petrol: glass jars and canisters on a table by the western highway
      const gx = -578, gz = -13.5;
      add(new THREE.Mesh(box(2.4, 0.08, 1.1), col('#6d5034')), gx, 0.85, gz);
      for (const sx of [-1.1, 1.1]) for (const sz of [-0.45, 0.45]) add(new THREE.Mesh(box(0.08, 0.85, 0.08), col('#4a3424')), gx + sx, 0.42, gz + sz, false);
      const jarM = lam({ color: '#c08a2a', roughness: 0.08, transparent: true, opacity: 0.85 });
      const jarG = new THREE.CylinderGeometry(0.14, 0.14, 0.42, 10);
      for (let i = 0; i < 6; i++) add(new THREE.Mesh(jarG, jarM), gx - 0.95 + i * 0.38, 1.1, gz + (i % 2 ? 0.2 : -0.2), false);
      for (let i = 0; i < 4; i++) add(new THREE.Mesh(box(0.36, 0.5, 0.2), col(i % 2 ? '#3a5a2a' : '#8a2a1a')), gx - 1.5 + i * 0.5, 0.25, gz - 0.9);
      add(new THREE.Mesh(box(0.07, 2.2, 0.07), col('#4a3424')), gx + 1.6, 1.1, gz + 0.5);
      sign(['ԲԵՆԶԻՆ', 'бензин 92'], '#f2e6c8', '#8a2a1a', 1.8, 0.75, gx + 1.6, 2.0, gz + 0.56, 0, 256, 112);
      collider(gx, gz, 1.3, 0.7);
      W.poi.petrol = { x: gx, z: gz + 6.5 };
      W.petrolSeller = { x: gx + 0.3, z: gz - 0.95 };
    }

    /* ---------- outskirts: private houses ---------- */
    {
      const WALL = ['#ece6d8', '#e0d2b8', '#c99070', '#b8b0a4', '#d8c090', '#c8c8c0'];
      const ROOF = ['#8a8e90', '#7a4a32', '#9a9a96', '#6a5040', '#a05a3a'];
      const zone = (x, z) => {
        if (Math.abs(z - riverZ(x)) < 24) return false;
        if (z > 195 && z < 216) return false;
        if (Math.abs(z) < 16 && x < 460) return false;
        if (x > -650 && x < -395 && z > -315 && z < -85) return false; // ԴՈՒՑ
        if (x > -440 && x < -350 && Math.abs(z + 200) < 16) return false;
        if (Math.abs(x + 578) < 18 && Math.abs(z) < 34) return false; // petrol sellers
        if (x > 435 && x < 740 && z > -110 && z < 160) return false;
        if (Math.hypot(x - 560, (z + 600) * 0.9) < 360 || VZ.nearPVRoad(x, z, 14)) return false; // Paravakar
        if (Math.abs(x) < 375 && z > -312 && z < 200) return false;
        if (Math.abs(x) < 12) return false;
        return true;
      };
      for (let x = -900; x <= 900; x += 24) for (let z = -520; z <= 360; z += 24) {
        const hx = x + R(-6, 6), hz = z + R(-6, 6);
        if (!zone(hx, hz)) continue;
        const d = Math.max(Math.abs(hx) - 375, z < -312 ? -312 - z : 0, z > 216 ? z - 216 : 0);
        if (VZ.rng() < 0.25 + d / 900) continue;
        const y = VZ.height(hx, hz);
        if (y > 55 || y < -0.5) continue;
        const slope = Math.abs(VZ.height(hx + 5, hz) - VZ.height(hx - 5, hz)) + Math.abs(VZ.height(hx, hz + 5) - VZ.height(hx, hz - 5));
        if (slope > 6) continue;
        const w = R(7, 10), dd = R(7, 9), h = VZ.rng() < 0.35 ? 6 : 3.4;
        put('houseBody', hx, y - 0.6 + (h + 0.6) / 2, hz, 0, w, h + 0.6, dd, pick(WALL));
        put('houseRoof', hx, y + h, hz, 0, w + 1, R(2, 3), dd + 1, pick(ROOF));
        collider(hx, hz, w / 2, dd / 2); mapB(hx, hz, w, dd, '#b8aa94');
        for (let k = 0; k < 2; k++) { const tx = hx + R(-11, 11), tz = hz + R(-11, 11); if (Math.abs(tx - hx) > 6 || Math.abs(tz - hz) > 6) tree(tx, tz, R(0.7, 1), VZ.height(tx, tz)); }
      }
    }

    /* ---------- mountain forest ---------- */
    for (let i = 0; i < 16000; i++) {
      const x = R(-2600, 2600), z = R(-2600, 2600);
      const y = VZ.height(x, z);
      if (y < 14 || y > 560) continue;
      if (fbm(x / 160, z / 160, 3) < 0.42 + ss(380, 560, y) * 0.3) continue;
      if (Math.hypot(x - 560, (z + 600) * 0.9) < 330 || VZ.nearPVRoad(x, z, 6) || Math.hypot(x - 900, z + 990) < 30) continue;
      const sl = Math.abs(VZ.height(x + 6, z) - VZ.height(x - 6, z)) + Math.abs(VZ.height(x, z + 6) - VZ.height(x, z - 6));
      if (sl > 14) continue;
      conifer(x, z, R(0.9, 1.6), y);
    }

    /* ---------- pickups ---------- */
    W.tapes = [
      { x: -168, z: 33 }, { x: 60, z: 199 }, { x: 445, z: 14 }, { x: -296, z: -42 },
      { x: -380, z: -326 }, { x: 225, z: -20 }, { x: 4, z: -36 }, { x: -520, z: 90 },
    ];

    /* ---------- points of interest ---------- */
    W.pois = [
      { k: 'palace', name: 'Palace of Culture', sub: 'Concerts are cancelled. There is no heating.' },
      { k: 'pedestal', name: 'Hayk Square', sub: 'Kirov Square until yesterday. His statue is gone; only the pedestal is left.' },
      { k: 'hotel', name: 'Hotel Gugark', sub: 'Half the rooms are taken by refugee families.' },
      { k: 'cityhall', name: 'City hall', sub: 'Kirovakan was renamed Vanadzor in 1992.' },
      { k: 'church', name: 'Holy Mother of God Church', sub: 'Surb Astvatsatsin, built in 1831.' },
      { k: 'bakery', name: 'Bakery', sub: 'Bread by ration coupon. The line starts at 6 a.m.' },
      { k: 'market', name: 'Market', sub: 'Kiosks, imported chocolate bars, Turkish jeans.' },
      { k: 'station', name: 'Railway station', sub: 'Trains to Yerevan and Tbilisi, when they run. Everyone still says “Kirovakan”.' },
      { k: 'plant', name: 'Chemical factory', sub: 'Kirovakan’s giant, with its own thermal power station. Mostly idle since the blockade.' },
      { k: 'park', name: 'City park', sub: 'The Ferris wheel turns only when the power is on.' },
      { k: 'home', name: 'Building 12', sub: 'Home. Fifth floor, no lift.' },
      { k: 'pharmacy', name: 'Pharmacy', sub: 'Most shelves are empty. Aspirin from humanitarian aid.' },
      { k: 'petrol', name: 'Roadside petrol', sub: 'Petrol sold in glass jars. Nobody asks where it came from.' },
      { k: 'duc', name: 'ԴՈՒՑ — military town', sub: 'Sivashakan district. The Soviet 15th Sivash division was disbanded in 1992; the Armenian army took over.' },
    ].map((p) => ({ ...p, ...W.poi[p.k] }));
    W.pois.push({ name: 'Pambak river', sub: 'Cold, fast and grey.', x: 0, z: riverZ(0), r: 22 });

    /* ---------- traffic & pedestrians ---------- */
    W.paths = [
      { pts: [[-240, -200], [240, -200], [240, 120], [-240, 120]], cars: 8, bus: true },
      { pts: [[-120, -300], [360, -300], [360, 0], [-120, 0]], cars: 7 },
      { pts: [[-745, 0], [440, 0]], cars: 8 },
      { pts: [[0, -300], [0, -100]], cars: 2 },
      { pts: [[-360, -300], [-120, -300], [-120, 0], [-360, 0]], cars: 4 },
    ];
    for (let i = 0; i < 40; i++) {
      const r = pick(W.map.roads);
      const [x1, z1, x2, z2, w] = r;
      const len = Math.hypot(x2 - x1, z2 - z1);
      const a = R(0, Math.max(0, len - 80)), b = Math.min(len, a + R(40, 120));
      const s = (VZ.rng() < 0.5 ? -1 : 1) * (w / 2 + 2.2);
      const dx = (x2 - x1) / len, dz = (z2 - z1) / len;
      const ox = -dz * s, oz = dx * s;
      const A = [x1 + dx * a + ox, z1 + dz * a + oz], B = [x1 + dx * b + ox, z1 + dz * b + oz];
      if (Math.abs(A[0]) > 700 || Math.abs(B[0]) > 700) continue;
      W.walks.push([A, B]);
    }

    /* ================= PARAVAKAR: a hill village north-east of the city ================= */
    W.map.trails = [];
    {
      const H = VZ.height, PV = VZ.PV, V = PV.village;
      const minH = (x, z, w, d) => Math.min(H(x - w / 2, z - d / 2), H(x + w / 2, z - d / 2), H(x - w / 2, z + d / 2), H(x + w / 2, z + d / 2), H(x, z));
      const slopeAt = (x, z) => Math.abs(H(x + 5, z) - H(x - 5, z)) + Math.abs(H(x, z + 5) - H(x, z - 5));
      const segD = (x, z, a, b) => {
        const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz;
        const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2));
        return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
      };
      const lanes = [
        [[560, -600], [548, -660], [530, -730], [512, -770]],
        [[560, -600], [500, -615], [440, -640]],
        [[598, -618], [612, -560], [640, -505]],
        [[500, -615], [520, -690], [600, -705], [660, -690]],
        [[640, -640], [650, -720]],
      ];
      const footpath = [[690, -650], [760, -625], [810, -660], [770, -720], [840, -760], [905, -735], [930, -810], [860, -850], [820, -900], [880, -950], [900, -990]];
      const near = (x, z, pad) => {
        for (const R of PV.roads) for (let i = 0; i < R.pts.length - 1; i++) if (segD(x, z, R.pts[i], R.pts[i + 1]) < R.w + pad) return true;
        for (const l of lanes) for (let i = 0; i < l.length - 1; i++) if (segD(x, z, l[i], l[i + 1]) < 2 + pad) return true;
        return false;
      };

      /* roads and lanes draped on the terrain */
      const dirtMat = lam({ map: T.ground, color: '#806a50', roughness: 0.95, bump: 1.4, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      W.seasonal.dirtV = dirtMat;
      const asphV = lam({ map: T.asphalt, roughness: 1, roughnessMap: asphMat.roughnessMap, bump: 0.7, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      function drape(pts, w, mat, foot, lift = 0.1) {
        const P = [];
        for (let i = 0; i < pts.length - 1; i++) {
          const [ax, az] = pts[i], [bx, bz] = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 3));
          for (let k = 0; k < n; k++) P.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
        }
        P.push(pts[pts.length - 1].slice(0, 2));
        const pos = [], uv = [], idx = [];
        let len = 0;
        for (let i = 0; i < P.length; i++) {
          const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
          let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
          if (i > 0) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
          for (const s of [-1, 1]) {
            const x = P[i][0] - dz * s * w / 2, z = P[i][1] + dx * s * w / 2;
            pos.push(x, H(x, z) + lift, z); uv.push(s < 0 ? 0 : 1, len / (foot ? 4 : 16));
          }
          if (i > 0) { const v = i * 2; idx.push(v - 2, v, v - 1, v - 1, v, v + 1); }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        g.setIndex(idx); g.computeVertexNormals();
        const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m);
        W.map.trails.push({ pts: pts.map((p) => [p[0], p[1]]), w, foot });
      }
      drape(PV.roads[0].pts, 7, asphV, false);
      lanes.forEach((l) => drape(l, 4, dirtMat, true));
      drape(footpath, 2.2, dirtMat, true, 0.3);

      /* instanced village parts */
      inst('vPicket', box(1, 1, 1), lam({ map: T.sidewalk, color: '#cdc6ba', bump: 1.8 })); // dry-stone yard walls
      inst('vGate', box(1, 1, 1), lam({ color: '#ffffff', roughness: 0.5, metalness: 0.4 }));
      inst('vHay', new THREE.LatheGeometry([[0.92, 0], [1, 0.18], [0.95, 0.42], [0.74, 0.68], [0.4, 0.9], [0, 1]].map(([r, y]) => new THREE.Vector2(r, y)), 12), lam({ color: '#b89a52', roughness: 1 }));
      inst('vWood', box(1, 1, 1), col('#6a4a2e'));
      inst('vShed', box(1, 1, 1), col('#7a6a58'));
      inst('vShedRoof', box(1, 1, 1), col('#5a5a58'));
      inst('vBalc', box(1, 1, 1), col('#8a6a48'));
      inst('vVine', box(1, 1, 1), W.seasonal.crown);
      inst('vPole', new THREE.CylinderGeometry(0.11, 0.14, 1, 6).translate(0, 0.5, 0), col('#4a3a2c'));
      inst('vSheep', box(1, 1, 1), col('#e6e0d2'));
      inst('vKhach', box(1, 1, 1), lam({ map: T.tuff, color: '#b09080', bump: 1.4 }));
      const STONE = ['#c9b8a2', '#b8a894', '#d8cdb8', '#a8988a', '#e6dccb', '#c4a088', '#9a8e84'];
      const ROOF = ['#8a8e90', '#7a4a32', '#9a9a96', '#6a5040', '#a05a3a', '#5a6a5a', '#b8b8b0'];
      const GATE = ['#2f5a8a', '#3a6a3a', '#8a2a20', '#2a2a2a', '#5a7a8a'];
      const taken = [];
      const free = (x, z, r) => taken.every(([tx, tz, tr]) => Math.hypot(tx - x, tz - z) > r + tr);
      const reserve = (x, z, r) => taken.push([x, z, r]);

      /* a village house with its yard: veranda, gate, garden, vine, shed, woodpile, haystack */
      function house(x, z, o = {}) {
        if (!o.force && (near(x, z, 8) || slopeAt(x, z) > 6 || !free(x, z, 11) || Math.hypot(x - PV.lake.x, z - PV.lake.z) < 84)) return null;
        const w = o.w || R(7.5, 10.5), d = o.d || R(7, 9), two = o.two ?? VZ.rng() < 0.45, h = two ? 6.2 : 3.4, y = minH(x, z, w, d) - 0.1;
        reserve(x, z, 12);
        put('houseBody', x, y - 0.6 + (h + 0.6) / 2, z, 0, w, h + 0.6, d, o.wall || pick(STONE));
        put('houseRoof', x, y + h, z, 0, w + 1.2, R(1.8, 2.8), d + 1.2, o.roof || pick(ROOF));
        collider(x, z, w / 2, d / 2); mapB(x, z, w, d, '#b8aa94');
        // chimney + stove smoke
        put('vShedRoof', x + w * 0.25, y + h + 1.1, z - d * 0.2, 0, 0.5, 1.6, 0.5);
        W.emitters.push({ x: x + w * 0.25, y: y + h + 2, z: z - d * 0.2, rate: R(0.4, 0.8), size: 2.6, life: 7, acc: 0 });
        // wooden veranda on the upper floor, or a porch
        if (two && VZ.rng() < 0.7) {
          put('vBalc', x, y + 3.15, z + d / 2 + 0.75, 0, w * 0.85, 0.16, 1.5);
          put('vBalc', x, y + 3.75, z + d / 2 + 1.45, 0, w * 0.85, 0.9, 0.07);
          for (const s of [-1, 1]) put('post', x + s * w * 0.4, y, z + d / 2 + 1.4, 0, 1.2, 3.15, 1.2);
        } else put('canopy', x, y + 2.5, z + d / 2 + 0.8, 0, w * 0.3, 1, 1);
        if (o.yard === false) return { x, z, w, d, y, h };
        // yard fence with a painted metal gate on the street side
        const fw = w + R(10, 16), fd = d + R(10, 16), fz = z + R(1.5, 3), gc = o.gate || pick(GATE);
        for (let k = -fw / 2; k <= fw / 2; k += 1.7) for (const s of [-1, 1]) {
          if (s > 0 && Math.abs(k) < 2) continue;
          const px = x + k, pz = fz + s * fd / 2; put('vPicket', px, H(px, pz) + 0.3, pz, 0, 1.76, 1.3, 0.4);
        }
        for (let k = -fd / 2; k <= fd / 2; k += 1.7) for (const s of [-1, 1]) { const px = x + s * fw / 2, pz = fz + k; put('vPicket', px, H(px, pz) + 0.3, pz, 0, 0.4, 1.3, 1.76); }
        const gy = H(x, fz + fd / 2);
        put('vGate', x - 0.95, gy + 0.9, fz + fd / 2, 0, 1.8, 1.8, 0.08, gc); put('vGate', x + 0.95, gy + 0.9, fz + fd / 2, 0, 1.8, 1.8, 0.08, gc);
        put('post', x - 1.95, gy, fz + fd / 2, 0, 1.6, 2.1, 1.6); put('post', x + 1.95, gy, fz + fd / 2, 0, 1.6, 2.1, 1.6);
        // fruit trees in the garden behind the house
        for (let t = 0; t < RI(2, 5); t++) { const tx = x + R(-fw / 2 + 1.5, fw / 2 - 1.5), tz = fz - fd / 2 + R(1.5, Math.max(2, fd / 2 - d / 2 - 1)); tree(tx, tz, R(0.7, 1), H(tx, tz)); }
        // grapevine pergola by the house
        if (VZ.rng() < 0.6) {
          const vx = x - w / 2 - 2.2, vz = z + d / 2 + 1, vy = H(vx, vz);
          for (const [a, b] of [[-1.3, -1.8], [1.3, -1.8], [-1.3, 1.8], [1.3, 1.8]]) put('post', vx + a, vy, vz + b, 0, 1, 2.3, 1);
          put('vVine', vx, vy + 2.4, vz, 0, 3.2, 0.35, 4.2, '#4f6a32');
        }
        // shed, woodpile, haystack
        if (VZ.rng() < 0.7) { const sx = x + fw / 2 - 2.5, sz = fz - fd / 2 + 2.5, sy = H(sx, sz); put('vShed', sx, sy + 1.1, sz, 0, 3.2, 2.2, 3); put('vShedRoof', sx, sy + 2.3, sz, 0, 3.6, 0.15, 3.4); }
        if (VZ.rng() < 0.75) { const wx = x + w / 2 + 1, wz = z + R(-1, 1); put('vWood', wx, H(wx, wz) + 0.55, wz, 0, 0.9, 1.1, 2.6); }
        if (VZ.rng() < 0.5) { const hx = x - fw / 2 + 2, hz = fz - fd / 2 + 2; put('vHay', hx, H(hx, hz), hz, 0, 1.7, 3.2, 1.7); }
        return { x, z, w, d, y, h, fz, fd };
      }

      /* the village centre: church, school, club, shop, spring, war memorial */
      // church of the village: a small single-nave stone church
      {
        const cx = 510, cz = -575, cy = minH(cx, cz, 9, 16) - 0.2, st = lam({ map: T.tuff, color: '#cbb49a', bump: 1.3 });
        add(new THREE.Mesh(texBox(9, 7, 16), st), cx, cy + 3.5, cz); collider(cx, cz, 4.5, 8);
        const pr = new THREE.CylinderGeometry(1, 1, 16.6, 3); pr.rotateX(PI / 2);
        const rf = new THREE.Mesh(pr, col('#6a5a50')); rf.rotation.z = PI; rf.scale.set(9.8 / 1.732, 2.6 / 1.5, 1);
        add(rf, cx, cy + 7 + 0.5 * (2.6 / 1.5) - 0.2, cz);
        add(new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 3.6, 8), st), cx, cy + 10.2, cz - 2);
        add(new THREE.Mesh(new THREE.ConeGeometry(2.7, 3.4, 8), col('#6a5a50')), cx, cy + 13.7, cz - 2);
        add(new THREE.Mesh(box(0.2, 1.6, 0.2), col('#d9c070')), cx, cy + 16.2, cz - 2);
        add(new THREE.Mesh(box(0.9, 0.2, 0.2), col('#d9c070')), cx, cy + 16.5, cz - 2);
        add(new THREE.Mesh(box(1.6, 2.8, 0.2), col('#3a2418')), cx, cy + 1.4, cz + 8.05);
        mapB(cx, cz, 9, 16, '#c08a6a'); reserve(cx, cz, 16);
        // churchyard khachkars
        for (let i = 0; i < 5; i++) { const kx = cx - 7 + i * 3.5, kz = cz + 12, ky = H(kx, kz); put('vKhach', kx, ky + 1, kz, 0, 1, 2, 0.3); }
        W.poi.vchurch = { x: cx, z: cz + 11 };
      }
      // school (two storeys, tuff)
      {
        const sx = 615, sz = -565, sy = minH(sx, sz, 34, 12) - 0.3;
        apartment(sx, sz, 34, 12, 2, 'tuff', { y: sy, noPipes: true });
        sign('ՊԱՌԱՎԱՔԱՐԻ ՄԻՋՆԱԿԱՐԳ ԴՊՐՈՑ', '#efe2c8', '#2a4a8a', 14, 1.1, sx, sy + 5.3, sz + 6.07, 0, 1024, 80);
        reserve(sx, sz, 22);
        for (let i = 0; i < 6; i++) tree(sx - 15 + i * 6, sz + 11, 1.1, H(sx - 15 + i * 6, sz + 11));
        // school yard: football goals
        const gz = sz + 26, gy = H(sx, gz);
        for (const s of [-1, 1]) { put('post', sx + s * 14, gy, gz - 1.5, 0, 1.2, 2.2, 1.2); put('post', sx + s * 14, gy, gz + 1.5, 0, 1.2, 2.2, 1.2); put('xbar', sx + s * 14, gy + 2.2, gz, PI / 2, 2, 1, 1); }
        W.poi.vschool = { x: sx, z: sz + 9 };
      }
      // village club and the shop on the little square
      {
        const qx = 578, qz = -600, qy = H(qx, qz);
        const g = new THREE.PlaneGeometry(30, 22); const uv = g.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 7.5, uv.getY(i) * 5.5);
        g.rotateX(-PI / 2); add(new THREE.Mesh(g, pavMat), qx + 4, qy + 0.14, qz - 2, false);
        reserve(qx + 4, qz - 2, 16);
        const ky = minH(596, -618, 8, 6) - 0.2;
        add(new THREE.Mesh(texBox(8, 3.4, 6, 2), col('#e0d8c0')), 596, ky + 1.7, -618); collider(596, -618, 4, 3);
        add(new THREE.Mesh(box(8.6, 0.25, 6.6), concrete), 596, ky + 3.5, -618);
        sign('ԽԱՆՈՒԹ', '#3a6a3a', '#fff4d0', 3.2, 0.8, 596, ky + 2.7, -614.95, 0, 256, 80);
        put('door', 596, ky + 1.1, -614.93);
        mapB(596, -618, 8, 6, '#9ab89a');
        const cy2 = minH(566, -623, 16, 9) - 0.2;
        add(new THREE.Mesh(texBox(16, 5, 9, 3), tuffMat), 566, cy2 + 2.5, -623); collider(566, -623, 8, 4.5);
        add(new THREE.Mesh(box(16.6, 0.4, 9.6), roofMat), 566, cy2 + 5.2, -623);
        for (const s of [-1, 1]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.35, 4.6, 8), col('#d9c6b0')), 566 + s * 3, cy2 + 2.3, -618.2);
        sign('ԱԿՈՒՄԲ', '#b6553a', '#f6ead8', 5, 0.8, 566, cy2 + 4.3, -618.44, 0, 512, 80);
        mapB(566, -623, 16, 9, '#c08a6a');
        // spring (pulpulak) with a stone trough
        const px = 584, pz = -588, py = H(px, pz);
        add(new THREE.Mesh(texBox(0.8, 1.3, 0.8, 1), tuffMat), px, py + 0.65, pz);
        add(new THREE.Mesh(texBox(2.6, 0.5, 1, 1), tuffMat), px, py + 0.25, pz + 0.9);
        collider(px, pz + 0.4, 1.3, 1);
        W.poi.vspring = { x: px, z: pz + 2.6 };
        // war memorial: obelisk with a star
        const mx = 560, mz = -585, my = H(mx, mz);
        add(new THREE.Mesh(box(3.4, 0.5, 3.4), col('#8a847a')), mx, my + 0.25, mz);
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.75, 7, 4).rotateY(PI / 4), col('#d8d4cc')), mx, my + 4, mz);
        add(new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), lam({ color: '#c02a20', roughness: 0.4, metalness: 0.3 })), mx, my + 7.8, mz);
        collider(mx, mz, 1.7, 1.7);
        W.poi.vmemorial = { x: mx, z: mz + 3 };
        // old men on the bench by the shop
        W.benchMen = [[588, -612.5], [590, -612.5]].map(([x, z]) => ({ x, z, y: H(x, z) }));
        put('bench', 589, H(589, -611.6) + 0.22, -611.6);
        const sy2 = H(520, -520);
        sign(['ՊԱՌԱՎԱՔԱՐ', 'Paravakar'], '#e8e0d0', '#1d3a7a', 3.4, 1.2, 523, sy2 + 2.4, -520, -PI / 3, 512, 160);
        put('post', 523.6, sy2, -519.4, 0, 1.3, 1.9, 1.3);
      }

      /* aunt Anahit's house: blue gate, vine, big walnut tree */
      const ah = house(640, -585, { w: 10, d: 8.5, two: true, wall: '#e8dcc4', roof: '#a05a3a', gate: '#2f6ac8', force: true });
      W.poi.aunt = { x: 640, z: ah.fz + ah.fd / 2 + 2 };
      tree(652, -590, 1.8, H(652, -590));

      /* collective farm: barns, a tractor and a truck */
      {
        const fx = 700, fz = -560;
        for (const [bx, bz] of [[fx, fz], [fx + 26, fz + 4]]) {
          const by = minH(bx, bz, 12, 40) - 0.3;
          add(new THREE.Mesh(texBox(12, 4.2, 40, 4), lam({ map: T.paving, color: '#d8d0c0', bump: 0.5 })), bx, by + 2.1, bz); collider(bx, bz, 6, 20);
          const pr = new THREE.CylinderGeometry(1, 1, 40.6, 3); pr.rotateX(PI / 2);
          const rf = new THREE.Mesh(pr, metalMat); rf.rotation.z = PI; rf.scale.set(13 / 1.732, 2.4 / 1.5, 1);
          add(rf, bx, by + 4.2 + 0.5 * (2.4 / 1.5) - 0.15, bz);
          mapB(bx, bz, 12, 40, '#a8a090'); reserve(bx, bz, 24);
        }
        const [tg, ta] = vgroup(), red = col('#a83a2a'), blk = col('#1d1d1d');
        ta(box(1.0, 1.0, 2.4), red, 0, 1.2, 0.3); ta(box(1.2, 1.3, 1.2), col('#3a4a50'), 0, 2.0, -0.6);
        ta(axle(0.8, 1.9), blk, 0, 0.8, -0.9); ta(axle(0.45, 1.5), blk, 0, 0.45, 1.2);
        tg.position.set(fx + 13, H(fx + 13, fz - 10), fz - 10); tg.rotation.y = 0.4; scene.add(tg); collider(fx + 13, fz - 10, 1.2, 1.8);
        const tr = VZ.makeTruck(); tr.position.set(fx + 13, H(fx + 13, fz + 10), fz + 10); tr.rotation.y = PI; scene.add(tr); collider(fx + 13, fz + 10, 1.3, 3.7);
        for (let i = 0; i < 4; i++) put('vHay', fx + 40 + i * 4, H(fx + 40 + i * 4, fz - 18), fz - 18, 0, 2, 3.6, 2);
        W.poi.vfarm = { x: fx + 13, z: fz };
      }

      /* the cemetery on the slope, khachkars among the trees */
      {
        const ox = 455, oz = -700;
        for (let i = 0; i < 26; i++) { const kx = ox + R(-14, 14), kz = oz + R(-10, 10), ky = H(kx, kz); put('vKhach', kx, ky + 0.8, kz, R(-0.2, 0.2), 0.8, 1.6, 0.25); }
        for (let k = -16; k <= 16; k += 1.7) for (const s of [-1, 1]) { put('vPicket', ox + k, H(ox + k, oz + s * 12) + 0.3, oz + s * 12, 0, 1.76, 1.3, 0.4); put('vPicket', ox + s * 16, H(ox + s * 16, oz + k * 0.75) + 0.3, oz + k * 0.75, 0, 0.4, 1.3, 1.35); }
        for (let i = 0; i < 6; i++) conifer(ox + R(-14, 14), oz + R(-10, 10), R(0.9, 1.2), H(ox, oz));
        reserve(ox, oz, 20);
        W.poi.vcemetery = { x: ox + 18, z: oz };
      }

      /* houses: the core along the road and lanes, then the outer farmsteads */
      for (let i = 0; i < 900 && taken.length < 95; i++) {
        const a = R(0, PI * 2), r = Math.sqrt(VZ.rng()) * 220;
        house(V.x + Math.cos(a) * r, V.z + Math.sin(a) * r * 0.85);
      }

      /* electricity poles along the road (no current most of the day) */
      {
        const wires = [], pts = PV.roads[0].pts;
        let prev = null;
        for (let i = 0; i < pts.length - 1; i++) {
          const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az);
          for (let s = 0; s < L; s += 38) {
            const t = s / L, x = ax + (bx - ax) * t + 6, z = az + (bz - az) * t + 4, y = H(x, z);
            put('vPole', x, y, z, 0, 1, 8, 1); put('xbar', x, y + 7.6, z, R(-0.2, 0.2) + Math.atan2(bz - az, bx - ax) + PI / 2);
            if (prev) for (const o of [-0.6, 0.6]) wires.push(prev[0] + o, prev[1] + 7.6, prev[2], x + o, y + 7.6, z);
            prev = [x, y, z];
          }
        }
        const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
        scene.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x1a1a1a })));
      }

      /* animals: cows near the farm, a flock of sheep on the slope with its shepherd */
      {
        const cowM = [col('#5a3a22'), col('#e8e2d6'), col('#2a2420'), col('#8a5a32')];
        for (let i = 0; i < 8; i++) {
          const x = R(690, 760), z = R(-620, -585), y = H(x, z);
          const [g, a] = vgroup(), m = pick(cowM);
          a(box(0.9, 0.85, 1.9), m, 0, 1.05, 0); a(box(0.5, 0.5, 0.6), m, 0, 1.25, 1.15); a(box(0.36, 0.28, 0.2), col('#d8a8a0'), 0, 1.12, 1.48);
          for (const [lx, lz] of [[-0.3, -0.7], [0.3, -0.7], [-0.3, 0.7], [0.3, 0.7]]) a(box(0.16, 0.7, 0.16), m, lx, 0.35, lz);
          g.position.set(x, y, z); g.rotation.y = R(-PI, PI); scene.add(g);
        }
        W.flock = { x: 600, z: -770 };
        for (let i = 0; i < 26; i++) {
          const x = W.flock.x + R(-14, 14), z = W.flock.z + R(-9, 9), y = H(x, z), ry = R(-PI, PI);
          put('vSheep', x, y + 0.6, z, ry, 0.6, 0.55, 1.0, pick(['#e6e0d2', '#e6e0d2', '#d8d0c0', '#3a3430']));
          put('vSheep', x + Math.sin(ry) * 0.6, y + 0.75, z + Math.cos(ry) * 0.6, ry, 0.3, 0.32, 0.35, '#2a2420');
        }
        // three strays for the shepherd's task
        W.strays = [{ x: 700, z: -830 }, { x: 760, z: -700 }, { x: 520, z: -820 }];
      }

      W.walks.push([[548, -660], [530, -730]], [[500, -615], [445, -638]], [[612, -560], [638, -508]], [[520, -690], [600, -704]], [[560, -605], [640, -640]], [[544, -572], [520, -525]]);
      W.poi.paravakar = { x: V.x, z: V.z };
      W.poi.summit = { x: footpath[footpath.length - 1][0] - 2, z: footpath[footpath.length - 1][1] + 4 };
      // summit: cross and cairn
      {
        const [px, pz] = footpath[footpath.length - 1], y = H(px, pz);
        add(new THREE.Mesh(box(0.25, 5, 0.25), col('#5a5a5a')), px, y + 2.5, pz);
        add(new THREE.Mesh(box(2.2, 0.25, 0.25), col('#5a5a5a')), px, y + 3.8, pz);
        for (let i = 0; i < 14; i++) add(new THREE.Mesh(new THREE.DodecahedronGeometry(R(0.25, 0.55), 0), col('#8a8478')), px + R(-1, 1), y + R(0, 0.6), pz + R(-1, 1));
        put('bench', px - 3, y + 0.22, pz + 2, 0.4);
        collider(px, pz, 0.5, 0.5);
      }
      X.pv = { H, minH, slopeAt, near, free, reserve, house, drape, dirtMat, asphV, ah, footpath };
      W.pois.push(
        { name: 'Paravakar', sub: 'Պառավաքար, “the old woman’s stone”: stone houses, vineyards, a church, a school and the kolkhoz farm. About 1,500 people.', ...W.poi.paravakar, r: 70 },
        { name: 'Village church', sub: 'A small single-nave stone church with khachkars in the yard.', ...W.poi.vchurch, r: 14 },
        { name: 'Paravakar school', sub: 'Lessons in coats and hats: there is no heating.', ...W.poi.vschool, r: 14 },
        { name: 'War memorial', sub: 'For the villagers who did not return from the war of 1941–45.', ...W.poi.vmemorial, r: 10 },
        { name: 'Kolkhoz farm', sub: 'The collective farm, half abandoned since 1991. The tractor still runs.', ...W.poi.vfarm, r: 26 },
        { name: 'Village cemetery', sub: 'Khachkars and pines on the slope.', ...W.poi.vcemetery, r: 18 },
        { name: 'The mountain above Paravakar', sub: 'Paravakar, the whole city and the Pambak valley below.', ...W.poi.summit, r: 20 },
      );
    }

    /* ================= SHAMSHADIN (Tavush): Berd, the Tavush fortress, Paravakar and its mountain ================= */
    // A second region far to the east (world x = SX + local x). The geography is compressed and approximate.
    W.regions = [{ cx: 0, cz: 0, name: 'Vanadzor' }];
    {
      const SX = VZ.SX, S = VZ.SH, hS = VZ.heightS;
      const SM = { bldg: [], trails: [], areas: [] };
      const X = (x) => SX + x;
      buildTerrain(SX, 0, 3000, 300, (x, z) => Math.hypot(x - SX - 60, z - 560) < 320);
      const minH = (x, z, w, d) => Math.min(hS(x - w / 2, z - d / 2), hS(x + w / 2, z - d / 2), hS(x - w / 2, z + d / 2), hS(x + w / 2, z + d / 2), hS(x, z));
      const slopeAt = (x, z) => Math.abs(hS(x + 5, z) - hS(x - 5, z)) + Math.abs(hS(x, z + 5) - hS(x, z - 5));
      let lanes = [];
      const nearRoad = (x, z, pad) => {
        for (const R of S.roads) for (let i = 0, r = R.pts; i < r.length - 1; i++) {
          const a = r[i], b = r[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz;
          const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2));
          if (Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < R.w + pad) return true;
        }
        for (const r of lanes) for (let i = 0; i < r.length - 1; i++) {
          const a = r[i], b = r[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz;
          const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2));
          if (Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < 2 + pad) return true;
        }
        return false;
      };

      /* roads follow the (cut and filled) terrain */
      const dirtMat = lam({ map: T.ground, color: '#806a50', roughness: 0.95, bump: 1.4, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const asphS = lam({ map: T.asphalt, roughness: 1, roughnessMap: asphMat.roughnessMap, bump: 0.7, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      function trail(pts, w, mat, foot) {
        const P = [];
        for (let i = 0; i < pts.length - 1; i++) {
          const [ax, az] = pts[i], [bx, bz] = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 3));
          for (let k = 0; k < n; k++) P.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
        }
        P.push(pts[pts.length - 1].slice(0, 2));
        const pos = [], uv = [], idx = [];
        let len = 0;
        for (let i = 0; i < P.length; i++) {
          const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
          let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
          if (i > 0) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
          for (const s of [-1, 1]) {
            const x = P[i][0] - dz * s * w / 2, z = P[i][1] + dx * s * w / 2;
            pos.push(X(x), hS(x, z) + 0.1, z); uv.push(s < 0 ? 0 : 1, len / (foot ? 4 : 16));
          }
          if (i > 0) { const v = i * 2; idx.push(v - 2, v, v - 1, v - 1, v, v + 1); }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        g.setIndex(idx); g.computeVertexNormals();
        const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m);
        SM.trails.push({ pts: pts.map((p) => [p[0], p[1]]), w, foot });
      }
      W.seasonal.dirt = dirtMat;
      S.roads.forEach((R) => trail(R.pts, R.foot ? 2.4 : 7, R.foot ? dirtMat : asphS, R.foot));
      // village lanes (unpaved)

      /* the Tavush river */
      {
        const wp = [], wi = [], wuv = []; let n = 0;
        for (let z = -1500; z <= 1500; z += 8) {
          const rx = S.riverX(z), y = Math.min(hS(rx + 13, z), hS(rx - 13, z)) - 1.3;
          wp.push(X(rx - 9), y, z, X(rx + 9), y, z); wuv.push((rx - 9) / 9, z / 9, (rx + 9) / 9, z / 9);
          if (n) wi.push(n - 2, n, n - 1, n - 1, n, n + 1);
          n += 2;
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(wuv, 2));
        g.setIndex(wi); g.computeVertexNormals();
        const m = new THREE.Mesh(g, W.seasonal.water); m.material.side = THREE.DoubleSide; m.receiveShadow = true; scene.add(m);
        for (let z = -900; z < 900; z += R(12, 22)) for (const sd of [-1, 1]) if (VZ.rng() < 0.55) { const x = S.riverX(z) + sd * R(13, 18); tree(X(x), z, R(1.1, 1.5), hS(x, z)); }
        // bridge on the fortress road
        const bx = S.riverX(486), by = hS(bx + 14, 486) + 0.25;
        add(new THREE.Mesh(texBox(26, 0.7, 8, 4), concrete), X(bx), by - 0.35, 486);
        for (const s of [-1, 1]) { add(new THREE.Mesh(box(26, 0.9, 0.2), col('#6d6a64')), X(bx), by + 0.45, 486 + s * 3.9); W.colliders.push({ minX: X(bx - 13), maxX: X(bx + 13), minZ: 486 + s * 3.9 - 0.1, maxZ: 486 + s * 3.9 + 0.1 }); }
        VZ.bridges.push({ x0: X(bx - 13), x1: X(bx + 13), z0: 482.2, z1: 489.8, y: by });
      }

      /* Berd: a small district town on the valley floor */
      const types = ['khr', 'tuff', 'khr', 'ochre', 'brick'];
      for (const [x, z, f] of [[36, 720, 4], [84, 700, 5], [36, 650, 4], [84, 640, 4], [84, 450, 5], [36, 420, 4], [84, 385, 4], [140, 690, 5], [140, 430, 4]]) {
        const y = minH(x, z, 12, 38) - 0.3;
        apartment(X(x), z, 12, 38, f, pick(types), { y, noMap: true });
        SM.bldg.push([x, z, 12, 38, '#a99c88']);
      }
      // town square, bus station
      {
        const g = new THREE.PlaneGeometry(64, 46); const uv = g.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 16, uv.getY(i) * 11.5);
        g.rotateX(-PI / 2); add(new THREE.Mesh(g, pavMat), X(104), hS(104, 560) + 0.12, 560, false);
        SM.areas.push([104, 560, 64, 46, '#d3c8b4']);
        const y = minH(122, 535, 30, 12) - 0.2;
        apartment(X(122), 532, 30, 11, 2, 'tuff', { y, noMap: true, noPipes: true });
        SM.bldg.push([122, 532, 30, 11, '#c08a6a']);
        sign('ԲԵՐԴ · ԱՎՏՈԿԱՅԱՆ', '#2a2a2a', '#e8d27a', 12, 1.4, X(122), y + 5.4, 537.6, 0, 1024, 96);
        // shelter
        const sy = hS(76, 600);
        add(new THREE.Mesh(box(5, 0.15, 2.2), col('#5a6670')), X(76), sy + 2.5, 600);
        add(new THREE.Mesh(box(5, 2.4, 0.1), col('#8a9aa4')), X(76), sy + 1.2, 601.05);
        put('bench', X(76), sy + 0.22, 600.4);
        sign(['ԻՋԵՎԱՆ · ԴԻԼԻՋԱՆ · ՎԱՆԱՁՈՐ', 'Bus to Vanadzor'], '#f2e6c8', '#2a2a2a', 3.4, 0.8, X(76), sy + 3.0, 598.85, 0, 512, 120);
        const bus = VZ.makeCar('bus', '#d8b23a', false); bus.position.set(X(84), hS(84, 620), 620); scene.add(bus); collider(X(84), 620, 1.3, 3.7);
        const uaz = VZ.makeCar('uaz', '#5b7a52', false); uaz.position.set(X(120), hS(120, 575), 575); uaz.rotation.y = PI / 2; scene.add(uaz); collider(X(120), 575, 2.1, 1);
        W.poi.busS = { x: X(70), z: 600 };
        for (let z = 400; z <= 760; z += 34) for (const s of [-1, 1]) {
          const lx = 60 + s * 6, ly = hS(lx, z);
          put('lampPole', X(lx), ly, z); put('lampArm', X(lx - s), ly + 8, z, PI / 2); put('lampHead', X(lx - s), ly + 7.9, z, PI / 2);
        }
        W.poi.berd = { x: X(60), z: 560 };
      }
      // private houses with gardens: around Berd and in Paravakar
      inst('picket', box(1, 1, 1), col('#5e4632'));
      inst('hay', new THREE.ConeGeometry(1, 1, 8).translate(0, 0.5, 0), col('#b89a52'));
      inst('woodpile', box(1, 1, 1), col('#6a4a2e'));
      inst('sandbag', box(1, 1, 1), col('#8a7a5a'));
      const WALL = ['#ece6d8', '#e0d2b8', '#c99070', '#b8b0a4', '#d8c090', '#f0ece0'];
      const ROOF = ['#8a8e90', '#7a4a32', '#9a9a96', '#6a5040', '#a05a3a', '#5a6a5a'];
      const houses = [];
      function house(x, z, opt = {}) {
        if (!opt.force) {
          if (nearRoad(x, z, 7) || Math.abs(x - S.riverX(z)) < 24 || slopeAt(x, z) > 5) return false;
          for (const [hx, hz] of houses) if (Math.abs(hx - x) < 13 && Math.abs(hz - z) < 13) return false;
        }
        const w = opt.w || R(7, 10), d = opt.d || R(7, 9), h = opt.h || (VZ.rng() < 0.4 ? 6 : 3.4), y = minH(x, z, w, d);
        put('houseBody', X(x), y - 0.6 + (h + 0.6) / 2, z, 0, w, h + 0.6, d, opt.wall || pick(WALL));
        put('houseRoof', X(x), y + h, z, 0, w + 1, R(2, 3), d + 1, opt.roof || pick(ROOF));
        collider(X(x), z, w / 2, d / 2); SM.bldg.push([x, z, w, d, '#b8aa94']);
        houses.push([x, z]);
        W.emitters.push({ x: X(x + w * 0.25), y: y + h + 1.6, z, rate: R(0.4, 0.8), size: 2.6, life: 7, acc: 0 });
        put('chimney', X(x + w * 0.25), y + h, z, 0, 1, 2.1, 1);
        // garden fence and yard
        if (opt.fence !== false && VZ.rng() < 0.75) {
          const fw = w + R(8, 14), fd = d + R(8, 14), fz = z + R(1, 3);
          for (let k = -fw / 2; k <= fw / 2; k += 2) for (const s of [-1, 1]) { if (s > 0 && Math.abs(k) < 1.8) continue; const px = x + k, pz = fz + s * fd / 2; put('picket', X(px), hS(px, pz) + 0.55, pz, 0, 2, 1.1, 0.08); }
          for (let k = -fd / 2; k <= fd / 2; k += 2) for (const s of [-1, 1]) { const px = x + s * fw / 2, pz = fz + k; put('picket', X(px), hS(px, pz) + 0.55, pz, 0, 0.08, 1.1, 2); }
          for (let t = 0; t < RI(1, 4); t++) { const tx = x + R(-fw / 2 + 1, fw / 2 - 1), tz = fz + R(d / 2 + 1, fd / 2 - 1); tree(X(tx), tz, R(0.8, 1.1), hS(tx, tz)); }
          if (VZ.rng() < 0.45) { const hx = x - fw / 2 + 2, hz = fz - fd / 2 + 2; put('hay', X(hx), hS(hx, hz), hz, 0, 1.6, 3, 1.6); }
          if (VZ.rng() < 0.6) { const wx = x + w / 2 + 1, wz = z; put('woodpile', X(wx), hS(wx, wz) + 0.6, wz, 0, 0.9, 1.2, 3); }
        }
        return { x, z, w, d, y, h };
      }
      for (let i = 0; i < 260 && houses.length < 70; i++) {
        const x = R(-40, 320), z = R(360, 800);
        if (Math.abs(x - 60) < 40 && z > 370 && z < 770) continue;
        if (x > 60 && x < 160 && Math.abs(z - 560) < 50) continue;
        if (Math.abs(x - 140) < 14 && (Math.abs(z - 690) < 24 || Math.abs(z - 430) < 24)) continue;
        house(x, z);
      }

      /* the Tavush fortress ruins on the hill west of Berd */
      {
        const f = S.fort, tuffR = lam({ map: T.tuff, color: '#b8a090', bump: 1.6 });
        const N = 9, rad = 24;
        for (let i = 0; i < N; i++) {
          const a0 = (i / N) * PI * 2, a1 = ((i + 1) / N) * PI * 2;
          const x0 = f.x + Math.cos(a0) * rad, z0 = f.z + Math.sin(a0) * rad * 0.8, x1 = f.x + Math.cos(a1) * rad, z1 = f.z + Math.sin(a1) * rad * 0.8;
          const tx = f.x + Math.cos(a0) * rad, tz = f.z + Math.sin(a0) * rad * 0.8, th = R(5, 10);
          if (i % 3 !== 2) { const tw = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.4, th, 12), tuffR); add(tw, X(tx), hS(tx, tz) + th / 2 - 1, tz); collider(X(tx), tz, 2.8, 2.8); }
          if (i === 4) continue; // the gate gap
          const L = Math.hypot(x1 - x0, z1 - z0), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, wh = R(2, 5.5);
          const wall = new THREE.Mesh(texBox(L * R(0.55, 0.95), wh, 1.8, 3), tuffR);
          wall.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
          add(wall, X(mx), hS(mx, mz) + wh / 2 - 0.8, mz);
          collider(X(mx), mz, Math.abs(x1 - x0) / 2 + 0.6, Math.abs(z1 - z0) / 2 + 0.6);
        }
        for (let i = 0; i < 26; i++) { const a = R(0, PI * 2), r2 = R(0, rad + 6), x = f.x + Math.cos(a) * r2, z = f.z + Math.sin(a) * r2; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(R(0.3, 0.8), 0), tuffR); add(st, X(x), hS(x, z) + 0.2, z); }
        SM.bldg.push([f.x, f.z, 50, 40, '#c08a6a']);
        W.poi.fort = { x: X(f.x + 18), z: f.z + 14 };
      }

      /* forests: oak, beech and hornbeam on the slopes, some pine higher up */
      for (let i = 0; i < 12000; i++) {
        const x = R(-1600, 1800), z = R(-1600, 1500), y = hS(x, z);
        if (y < 12 || y > 640) continue;
        if (Math.hypot(x - S.village.x, z - S.village.z) < 230 || Math.hypot(x - S.berd.x, (z - S.berd.z) * 0.8) < 300) continue;
        if (Math.hypot(x - S.fort.x, z - S.fort.z) < 40 || Math.hypot(x - S.peak.x, z - S.peak.z) < 40) continue;
        if (fbm(x / 140 + 4, z / 140, 3) < 0.36 || nearRoad(x, z, 4) || slopeAt(x, z) > 16) continue;
        if (y > 420 || VZ.rng() < 0.15) conifer(X(x), z, R(1, 1.6), y);
        else tree(X(x), z, R(1.6, 2.4), y);
      }

      /* a bus stop in Vanadzor (station square) for the trip to Shamshadin */
      {
        const bx = 64, bz = 150;
        add(new THREE.Mesh(box(5, 0.15, 2.2), col('#5a6670')), bx, 2.55, bz);
        add(new THREE.Mesh(box(5, 2.4, 0.1), col('#8a9aa4')), bx, 1.25, bz - 1.05);
        put('bench', bx, 0.27, bz - 0.4, PI);
        sign(['ԻՋԵՎԱՆ · ԲԵՐԴ', 'Bus to Shamshadin'], '#f2e6c8', '#2a2a2a', 3.4, 0.8, bx, 3.05, bz + 1.15, 0, 512, 120);
        W.poi.busV = { x: bx, z: bz + 4 };
      }

      W.pois.push(
        { name: 'Berd', sub: 'Centre of the Shamshadin district. The name means “fortress”.', ...W.poi.berd, r: 60 },
        { name: 'Bus station', sub: 'Buses to Ijevan, Dilijan and Vanadzor, when there is fuel.', ...W.poi.busS, r: 14 },
        { name: 'Tavush fortress', sub: 'Ruins of a 10th-century fortress above Berd.', ...W.poi.fort, r: 30 },
        { name: 'Tavush river', sub: 'It runs south through Berd.', x: X(S.riverX(300)), z: 300, r: 22 },
        { name: 'Bus to Berd', bus: true, sub: 'Buses to Ijevan and Berd.', ...W.poi.busV, r: 10 },
      );

      VZ.buildExtras(ctx(), 'sh', { SX, S, hS, minH, slopeAt, house, SM, nearRoad, trail, dirtMat, PX: X });

      /* map of the region (800 px over 1600 m, centred on the area of interest) */
      {
        const MX = 250, MZ = 0, Sz = 800, sc = Sz / 1600;
        const [c, g] = VZ.cv(Sz, Sz);
        const P = (v, o) => (v - o + 800) * sc;
        g.fillStyle = '#ddd6c6'; g.fillRect(0, 0, Sz, Sz);
        for (let px = 0; px < Sz; px += 4) for (let py = 0; py < Sz; py += 4) {
          const h = hS(px / sc - 800 + MX, py / sc - 800 + MZ);
          g.fillStyle = `rgba(70,100,55,${Math.min(0.6, 0.08 + h / 600)})`; g.fillRect(px, py, 4, 4);
        }
        for (const [x, z, w, d, cc] of SM.areas) { g.fillStyle = cc; g.fillRect(P(x - w / 2, MX), P(z - d / 2, MZ), w * sc, d * sc); }
        g.strokeStyle = '#7d9fb0'; g.lineWidth = 18 * sc; g.beginPath();
        for (let z = -800; z <= 800; z += 8) g[z === -800 ? 'moveTo' : 'lineTo'](P(S.riverX(z), MX), P(z, MZ));
        g.stroke();
        for (const t of SM.trails) {
          g.strokeStyle = t.foot ? '#8a6a4a' : '#ffffff'; g.lineWidth = t.foot ? 1.5 : (t.w + 3) * sc; g.setLineDash(t.foot ? [4, 3] : []);
          g.beginPath(); t.pts.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](P(x, MX), P(z, MZ))); g.stroke();
        }
        g.setLineDash([]);
        for (const [x, z, w, d, cc] of SM.bldg) { g.fillStyle = cc; g.fillRect(P(x - w / 2, MX), P(z - d / 2, MZ), Math.max(1.5, w * sc), Math.max(1.5, d * sc)); }
        g.fillStyle = '#5a4a3a'; g.beginPath(); g.moveTo(P(S.peak.x, MX), P(S.peak.z, MZ) - 6); g.lineTo(P(S.peak.x, MX) + 6, P(S.peak.z, MZ) + 5); g.lineTo(P(S.peak.x, MX) - 6, P(S.peak.z, MZ) + 5); g.fill();
        W.regions.push({ cx: SX + MX, cz: MZ, name: 'Shamshadin', map: c, scale: sc });
      }
    }

    VZ.buildExtras(ctx(), 'city', {});

    /* ---------- contact shadows at building bases (cheap ambient occlusion) ---------- */
    {
      const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-PI / 2); g.rotateY(PI); g.translate(0, 0, 0.5);
      const m = new THREE.MeshBasicMaterial({ map: VZ.aoTex(), color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
      inst('ao', g, m, false);
      for (const [x, z, w, d, c] of W.map.bldg) {
        if (c === '#b8aa94' || VZ.height(x, z) > 1) continue; // hillside buildings: terrain not flat
        const s = Math.min(4, 1.5 + Math.max(w, d) * 0.04);
        put('ao', x, 0.1, z + d / 2, 0, w + s * 0.5, 1, s);
        put('ao', x, 0.1, z - d / 2, PI, w + s * 0.5, 1, s);
        put('ao', x + w / 2, 0.1, z, PI / 2, d + s * 0.5, 1, s);
        put('ao', x - w / 2, 0.1, z, -PI / 2, d + s * 0.5, 1, s);
      }
    }

    VZ.placeLife(W, scene, IL, collider);
    VZ.buildNoy(ctx());
    W.stops = [{ p: W.poi.busV, to: 1 }, { p: W.poi.busVN, to: 2 }, { p: W.poi.busS, to: 0 }, { p: W.poi.busN, to: 0 }]; // where the buses go
    flush();
    for (const m of IL.ao.meshes || []) { m.renderOrder = 2; m.receiveShadow = false; }
    VZ.trees.build(scene);
    {
      const keep = new Set([...W.flags]), bins = new Map(), v = new THREE.Vector3(), nm = new THREE.Matrix3();
      for (const m of scene.children.slice()) {
        if (!m.isMesh || m.isInstancedMesh || m.isSkinnedMesh || keep.has(m) || m.children.length || m.renderOrder || m.morphTargetInfluences) continue;
        const g = m.geometry, mats = Array.isArray(m.material) ? m.material : [m.material]; if (!g.attributes.uv || g.attributes.color || g.attributes.position.count > 5000 || mats.some((q) => q.transparent)) continue;
        m.updateMatrixWorld(true); nm.getNormalMatrix(m.matrixWorld); if (!g.boundingSphere) g.computeBoundingSphere(); v.copy(g.boundingSphere.center).applyMatrix4(m.matrixWorld);
        if (g.boundingSphere.radius > 200) continue;
        const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, ix = g.index, total = ix ? ix.count : P.count, cell = Math.floor(v.x / 240) + '_' + Math.floor(v.z / 240);
        for (const gr of mats.length > 1 ? g.groups : [{ start: 0, count: total, materialIndex: 0 }]) {
          const mt = mats[gr.materialIndex], id = mt.uuid + cell + m.castShadow + m.receiveShadow; let b = bins.get(id); if (!b) bins.set(id, (b = { mt, c: m.castShadow, r: m.receiveShadow, p: [], n: [], u: [], i: [] }));
          const map = new Map(); for (let i = gr.start; i < Math.min(total, gr.start + gr.count); i++) { const q = ix ? ix.getX(i) : i; let t = map.get(q); if (t === undefined) { t = b.p.length / 3; map.set(q, t); v.fromBufferAttribute(P, q).applyMatrix4(m.matrixWorld); b.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, q).applyMatrix3(nm).normalize(); b.n.push(v.x, v.y, v.z); b.u.push(U.getX(q), U.getY(q)); } b.i.push(t); }
        }
        scene.remove(m); m.matrixAutoUpdate = false; // camera rays still test the originals in W.solids
      }
      for (const b of bins.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setIndex(b.i); g.computeBoundingSphere(); const m = new THREE.Mesh(g, b.mt); m.castShadow = b.c; m.receiveShadow = b.r; scene.add(m); }
      W.batches = bins.size;
      for (const m of scene.children) if (!m.material?.isShaderMaterial && m.name !== 'sky' && (m.isMesh || m === W.terrain)) // the sky dome follows the camera
        m.traverse((q) => { q.updateMatrix(); q.matrixAutoUpdate = false; });
    }
    W.inst = IL;

    /* ---------- static map image ---------- */
    {
      const S = 800, sc = S / 1600;
      const [c, g] = VZ.cv(S, S);
      const MX = 160, MZ = -250;
      const PX = (v) => (v - MX + 800) * sc, PZ = (v) => (v - MZ + 800) * sc;
      g.fillStyle = '#ddd6c6'; g.fillRect(0, 0, S, S);
      for (let px = 0; px < S; px += 4) for (let py = 0; py < S; py += 4) {
        const h = VZ.height(px / sc - 800 + MX, py / sc - 800 + MZ);
        if (h > 6) { g.fillStyle = `rgba(80,100,60,${Math.min(0.5, h / 300)})`; g.fillRect(px, py, 4, 4); }
      }
      for (const [x, z, w, d, cc] of W.map.areas) { g.fillStyle = cc; g.fillRect(PX(x - w / 2), PZ(z - d / 2), w * sc, d * sc); }
      g.strokeStyle = '#7d9fb0'; g.lineWidth = 26 * sc; g.beginPath();
      for (let x = -800; x <= 1000; x += 8) { const fn = x === -800 ? 'moveTo' : 'lineTo'; g[fn](PX(x), PZ(riverZ(x))); }
      g.stroke();
      g.fillStyle = '#7d9fb0'; g.beginPath(); g.arc(PX(VZ.PV.lake.x), PZ(VZ.PV.lake.z), 57 * sc, 0, 7); g.fill();
      if (W.poi.pond) { g.beginPath(); g.ellipse(PX(W.poi.pond.x), PZ(W.poi.pond.z - 13.5), 24 * sc, 10.5 * sc, 0, 0, 7); g.fill(); }
      g.strokeStyle = '#555'; g.setLineDash([4, 3]); g.lineWidth = 2; g.beginPath(); g.moveTo(0, PZ(205)); g.lineTo(S, PZ(205)); g.stroke(); g.setLineDash([]);
      for (const pass of [0, 1]) for (const [x1, z1, x2, z2, w] of W.map.roads) {
        g.strokeStyle = pass ? '#ffffff' : '#9a9286'; g.lineWidth = (w + (pass ? 0 : 4)) * sc;
        g.beginPath(); g.moveTo(PX(x1), PZ(z1)); g.lineTo(PX(x2), PZ(z2)); g.stroke();
      }
      for (const t of W.map.trails) {
        g.strokeStyle = t.foot ? '#8a6a4a' : '#ffffff'; g.lineWidth = t.foot ? 1.5 : (t.w + 3) * sc; g.setLineDash(t.foot ? [4, 3] : []);
        g.beginPath(); t.pts.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](PX(x), PZ(z))); g.stroke();
      }
      g.setLineDash([]);
      for (const [x, z, w, d, cc] of W.map.bldg) { g.fillStyle = cc; g.fillRect(PX(x - w / 2), PZ(z - d / 2), Math.max(1.5, w * sc), Math.max(1.5, d * sc)); }
      W.mapCanvas = c; W.mapScale = sc;
      Object.assign(W.regions[0], { map: c, scale: sc, cx: MX, cz: MZ });
    }

    return W;
  };
})();
