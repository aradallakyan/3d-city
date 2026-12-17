/* Vanadzor '93 — extras: landmarks and 1993 details placed after the base world is laid out.
   Real places follow OpenStreetMap (names, what stands next to what); positions are fitted to the game's stylised grid. */
(function () {
  const PI = Math.PI;
  let seed = 77031;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const rr = (a, b) => a + (b - a) * rnd();
  const pk = (a) => a[Math.floor(rnd() * a.length)];
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const one = (f) => { const { Kit, T } = VZ.geo, k = new Kit(); f((g, col, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => k.add('a', g, col, T(x, y, z, rx, ry, rz))); return k.build().a; };
  let tint = null;
  const tintMat = () => tint || (tint = VZ.mat({ color: '#fff', vertexColors: true, roughness: 0.75, metalness: 0.1 }));

  VZ.buildExtras = function (c, part, o) {
    if (!c.IL.fbar) c.inst('fbar', one((a) => { a(new THREE.CylinderGeometry(0.3, 0.27, 0.85, 12, 1, true), '#3b2a22', 0, 0.425, 0); a(new THREE.CylinderGeometry(0.31, 0.31, 0.04, 12, 1, true), '#5a4030', 0, 0.84, 0); a(new THREE.CylinderGeometry(0.26, 0.26, 0.02, 10), '#1a1210', 0, 0.55, 0); }), VZ.modelMat.trim);
    if (part === 'sh') shamshadin(c, o);
    else { city(c); paravakar(c); }
  };

  /* remove trees, outskirts houses and their colliders from a rectangle */
  function clear(c, x0, x1, z0, z1) {
    const W = c.W, inR = (x, z) => x > x0 && x < x1 && z > z0 && z < z1;
    VZ.trees.list = VZ.trees.list.filter((t) => !inR(t.x, t.z));
    for (const k of ['houseBody', 'houseRoof']) c.IL[k].list = c.IL[k].list.filter((a) => !inR(a[0], a[2]));
    W.colliders = W.colliders.filter((q) => !(q.maxX - q.minX < 14 && q.maxZ - q.minZ < 14 && inR((q.minX + q.maxX) / 2, (q.minZ + q.maxZ) / 2)));
    W.map.bldg = W.map.bldg.filter((b) => !inR(b[0], b[1]));
  }
  const lowest = (x, z, w, d) => Math.min(VZ.height(x - w / 2, z - d / 2), VZ.height(x + w / 2, z - d / 2), VZ.height(x - w / 2, z + d / 2), VZ.height(x + w / 2, z + d / 2), VZ.height(x, z));

  /* overhead wires with a little sag */
  function Wires(scene) {
    const P = [];
    return {
      span(a, b, sag = 0.7) { for (let i = 0; i < 6; i++) { const t0 = i / 6, t1 = (i + 1) / 6, y = (t) => a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t); P.push(a[0] + (b[0] - a[0]) * t0, y(t0), a[2] + (b[2] - a[2]) * t0, a[0] + (b[0] - a[0]) * t1, y(t1), a[2] + (b[2] - a[2]) * t1); } },
      done() { if (!P.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); scene.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x15151a }))); },
    };
  }
  // wooden poles along a polyline, two wires between them
  function poleLine(c, wires, pts, step = 34) {
    let prev = null;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), ry = Math.atan2(bz - az, bx - ax) + PI / 2;
      for (let s = 0; s <= L - 1; s += step) {
        const x = ax + ((bx - ax) * s) / L, z = az + ((bz - az) * s) / L, y = VZ.height(x, z);
        c.put('vPole', x, y, z, 0, 1, 8, 1); c.put('xbar', x, y + 7.6, z, ry);
        const ox = Math.cos(ry) * 0.6, oz = -Math.sin(ry) * 0.6;
        if (prev) for (const k of [-1, 1]) wires.span([prev[0] + ox * k, prev[1] + 7.62, prev[2] + oz * k], [x + ox * k, y + 7.62, z + oz * k]);
        prev = [x, y, z];
      }
    }
  }

  /* a stone church: nave along z, door on the +z side. dome: 'cone' (Armenian) or 'onion' (Russian) */
  function church(c, x, y, z, o) {
    const { w, L, h } = o, rh = o.rh || w * 0.38, wall = o.mat, roof = c.col(o.roof), gold = c.col('#d9c070'), dark = c.col('#1c1a18');
    c.add(new THREE.Mesh(c.texBox(w, h, L, 3), wall), x, y + h / 2, z); c.collider(x, z, w / 2, L / 2);
    const pr = new THREE.CylinderGeometry(1, 1, L + 0.6, 3); pr.rotateX(PI / 2);
    const rf = new THREE.Mesh(pr, roof); rf.rotation.z = PI; rf.scale.set((w + 0.8) / 1.732, rh / 1.5, 1);
    c.add(rf, x, y + h + 0.5 * (rh / 1.5) - 0.2, z);
    c.add(new THREE.Mesh(new THREE.CylinderGeometry(w * 0.36, w * 0.36, h * 0.86, 10), wall), x, y + h * 0.43, z - L / 2); // apse
    c.add(new THREE.Mesh(new THREE.ConeGeometry(w * 0.4, w * 0.3, 10), roof), x, y + h * 0.86 + w * 0.15, z - L / 2);
    const dz = z - L * 0.12, dr = w * 0.25, dh = o.drum || w * 0.42, dy = y + h + rh * 0.55;
    c.add(new THREE.Mesh(new THREE.CylinderGeometry(dr, dr, dh, o.dome === 'onion' ? 12 : 8), wall), x, dy + dh / 2, dz);
    let top;
    if (o.dome === 'onion') {
      const on = new THREE.Mesh(new THREE.SphereGeometry(dr * 1.25, 14, 10), c.lam({ color: o.domeCol || '#3f6a52', roughness: 0.4, metalness: 0.5 })); on.scale.y = 1.2;
      c.add(on, x, dy + dh + dr * 1.0, dz); c.add(new THREE.Mesh(new THREE.ConeGeometry(dr * 0.5, dr * 1.1, 10), on.material), x, dy + dh + dr * 2.6, dz); top = dy + dh + dr * 3.1;
    } else { const ch = w * 0.44; c.add(new THREE.Mesh(new THREE.ConeGeometry(dr * 1.22, ch, 8), roof), x, dy + dh + ch / 2, dz); top = dy + dh + ch; }
    c.add(new THREE.Mesh(B(0.16, 1.5, 0.16), gold), x, top + 0.7, dz); c.add(new THREE.Mesh(B(0.8, 0.16, 0.16), gold), x, top + 0.95, dz);
    for (const s of [-1, 1]) for (let i = -1; i <= 1; i++) c.add(new THREE.Mesh(B(0.1, h * 0.3, 0.55), dark), x + s * (w / 2 + 0.01), y + h * 0.6, z + (i * L) / 3.4, false);
    if (o.tower) { // bell tower over the entrance
      const tw = w * 0.42, th = h + rh + 4.5, tz = z + L / 2 + tw / 2 - 0.3;
      c.add(new THREE.Mesh(c.texBox(tw, th, tw, 3), wall), x, y + th / 2, tz); c.collider(x, tz, tw / 2, tw / 2);
      for (const s of [-1, 1]) c.add(new THREE.Mesh(B(0.1, 1.6, tw * 0.4), dark), x + s * (tw / 2 + 0.01), y + th - 1.6, tz, false);
      c.add(new THREE.Mesh(B(tw * 0.4, 1.6, 0.1), dark), x, y + th - 1.6, tz + tw / 2 + 0.01, false);
      c.add(new THREE.Mesh(new THREE.ConeGeometry(tw * 0.78, 3.6, 4).rotateY(PI / 4), roof), x, y + th + 1.8, tz);
      c.add(new THREE.Mesh(B(0.14, 1.2, 0.14), gold), x, y + th + 4.1, tz); c.add(new THREE.Mesh(B(0.6, 0.14, 0.14), gold), x, y + th + 4.3, tz);
      c.add(new THREE.Mesh(B(1.5, 2.6, 0.16), c.col('#3a2418')), x, y + 1.3, tz + tw / 2 + 0.03);
    } else c.add(new THREE.Mesh(B(1.6, 2.7, 0.18), c.col('#3a2418')), x, y + 1.35, z + L / 2 + 0.04);
  }

  VZ.xt = { church, Wires, poleLine }; // also used by noyemberyan.js

  /* ======================= the city ======================= */
  function city(c) {
    const W = c.W, wires = Wires(c.scene);
    const fire = (x, z, y = VZ.height(x, z)) => { c.put('fbar', x, y, z, rr(0, 3)); c.collider(x, z, 0.32, 0.32); W.fires.push({ x, y: y + 0.95, z }); };
    const warm = (x, z, n, o = {}) => { fire(x, z); for (let i = 0; i < n; i++) { const a = rr(0, 6.28) + i * 2.1, r = rr(1, 1.3); W.idlers.push({ x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, ry: Math.atan2(-Math.cos(a), -Math.sin(a)), warm: true, ...o }); } };

    /* --- the hospital, on the northern edge of the centre --- */
    {
      const x = -150, z = -340, w = 62, d = 14;
      clear(c, x - 44, x + 44, -362, -311.5);
      const y = lowest(x, z, w, d) - 0.3;
      c.apartment(x, z, w, d, 4, 'khr', { y, noPipes: true });
      const fg = new THREE.PlaneGeometry(74, 21); const uv = fg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 18, uv.getY(i) * 5);
      c.add(new THREE.Mesh(fg.rotateX(-PI / 2), c.pavMat), x, 0.16, -322, false);
      c.sign('ՀԻՎԱՆԴԱՆՈՑ', '#f4f0e4', '#b02a20', 15, 1.6, x, y + 14.2, z + d / 2 - 0.4, 0, 1024, 110);
      const red = c.lam({ color: '#c0281e', roughness: 0.5 });
      c.add(new THREE.Mesh(B(2.2, 0.7, 0.12), red), x - 11, y + 14.2, z + d / 2 - 0.4, false); c.add(new THREE.Mesh(B(0.7, 2.2, 0.12), red), x - 11, y + 14.2, z + d / 2 - 0.4, false);
      const amb = VZ.makeCar('raf', '#efeee8', false, { snow: true }); amb.position.set(x + 24, 0.16, -321); amb.rotation.y = PI / 2; c.scene.add(amb); VZ.lod.push({ o: amb, d: 260 }); c.collider(x + 24, -321, 2.4, 1.1);
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) c.put('bench', x + s * (9 + i * 7), 0.38, -330.5, 0);
      warm(x - 30, -318, 2);
      W.poi.hospital = { x, z: -322 };
      W.pois.push({ name: 'City hospital', sub: 'Operations by generator light. Relatives bring the firewood and the bandages.', ...W.poi.hospital, r: 30 });
    }

    /* --- an unfinished block and its crane: rebuilding after the 1988 earthquake stopped when the Union fell apart --- */
    {
      const x = 150, z = -342, w = 36, d = 12, nx = 7, nz = 3, fl = 5;
      clear(c, x - 34, x + 34, -366, -311.5);
      const y = lowest(x, z, w, d) - 0.2, grey = c.concrete;
      c.inst('skCol', B(0.5, 1, 0.5), grey, true, { cell: 200, maxD: 420 });
      for (let f = 0; f < fl; f++) {
        const part = f === fl - 1 ? 0.5 : 1; // the top floor was never finished
        for (let i = 0; i < Math.ceil(nx * part); i++) for (let j = 0; j < nz; j++) c.put('skCol', x - w / 2 + (i * w) / (nx - 1), y + f * 3 + 1.5, z - d / 2 + (j * d) / (nz - 1), 0, 1, 3, 1);
        if (f) c.add(new THREE.Mesh(B(w * (f === fl - 1 ? 0.56 : 1) + 0.8, 0.28, d + 0.8), grey), x - (f === fl - 1 ? w * 0.22 : 0), y + f * 3, z);
      }
      c.add(new THREE.Mesh(B(w + 0.8, 0.5, d + 0.8), grey), x, y + 0.1, z);
      c.add(new THREE.Mesh(c.texBox(4, fl * 3 + 1.5, 5, 3), c.lam({ map: c.T.paving, color: '#a8a49c' })), x - 6, y + (fl * 3 + 1.5) / 2, z); // stair core
      for (let i = 0; i < 14; i++) c.put('skCol', x - w / 2 + rr(1, w * 0.5), y + fl * 3 + 0.9, z + rr(-d / 2, d / 2), 0, 0.12, 1.8, 0.12); // rusting rebar
      c.collider(x, z, w / 2 + 0.4, d / 2 + 0.4); c.mapB(x, z, w, d, '#9a9a96');
      // tower crane
      const cx = x + 4, cz = z - 11, H = 34, yel = '#c39a24';
      const crane = new THREE.Mesh(one((a) => {
        for (const sx of [-0.7, 0.7]) for (const sz of [-0.7, 0.7]) a(B(0.16, H, 0.16), yel, sx, H / 2, sz);
        for (let h = 1.5; h < H; h += 3) for (const s of [-0.7, 0.7]) { a(B(1.4, 0.1, 0.1), yel, 0, h, s); a(B(0.1, 0.1, 1.4), yel, s, h, 0); a(B(1.98, 0.08, 0.08), yel, 0, h + 1.5, s, 0, 0, s > 0 ? 0.785 : -0.785); }
        a(B(2.2, 2, 2.2), '#8f7420', 0, H + 1, 0); a(B(1.5, 1.6, 1.4), '#d8d2c0', 1.5, H - 1.2, 0.2);
        for (const sz of [-0.5, 0.5]) a(B(40, 0.14, 0.14), yel, 9, H + 0.6, sz); a(B(40, 0.14, 0.14), yel, 9, H + 1.9, 0);
        for (let q = -10; q <= 28; q += 2) { a(B(0.08, 1.4, 0.08), yel, q, H + 1.25, 0.25, 0.37); a(B(0.08, 1.4, 0.08), yel, q, H + 1.25, -0.25, -0.37); }
        a(B(3, 2, 1.8), '#5a5a58', -9.5, H - 0.2, 0); a(B(0.1, 6, 0.1), yel, 0, H + 5, 0); a(B(0.05, 14, 0.05), '#222', 20, H - 6.4, 0); a(B(0.5, 0.6, 0.3), '#333', 20, H - 13.6, 0);
        a(B(4, 0.5, 4), '#6f6b64', 0, 0.25, 0);
      }), VZ.modelMat.semi);
      crane.rotation.y = 0.35; c.add(crane, cx, y, cz); c.collider(cx, cz, 1.2, 1.2);
      for (let i = 0; i < 4; i++) c.add(new THREE.Mesh(B(6, 0.22, 3), grey), x - 25, 0.2 + i * 0.26, -324 + (i % 2) * 0.3); // wall panels that were never hung
      c.collider(x - 25, -324, 3, 1.6);
      W.poi.skeleton = { x, z: -328 };
      W.pois.push({ name: 'Unfinished block', sub: 'Homes promised after the earthquake of 7 December 1988. The builders left in 1991; the crane stayed.', ...W.poi.skeleton, r: 24 });
    }

    /* --- the domiks: metal huts where earthquake families still live --- */
    {
      clear(c, -722, -372, 104, 196);
      c.road(-360, 120, -712, 120, 9);
      const geo = one((a) => {
        for (const s of [-0.9, 0.9]) a(B(5.7, 0.26, 0.2), '#333', 0, 0.13, s);
        a(B(6, 2.3, 2.5), '#fff', 0, 1.41, 0); a(B(6.25, 0.14, 2.8), '#cfcfca', 0, 2.63, 0);
        for (let i = 0; i < 16; i++) for (const s of [-1, 1]) a(B(0.05, 2.2, 0.03), '#dcdcdc', -2.85 + i * 0.38, 1.41, s * 1.26);
        for (const wx of [-1.9, 0.1]) { a(B(0.95, 0.75, 0.07), '#e8e4d8', wx, 1.7, 1.27); a(B(0.8, 0.6, 0.09), '#151a20', wx, 1.7, 1.27); a(B(0.04, 0.6, 0.1), '#e8e4d8', wx, 1.7, 1.28); }
        a(B(0.85, 1.85, 0.08), '#3d2c20', 2.2, 1.2, 1.27); a(B(1.2, 0.22, 0.7), '#77736c', 2.2, 0.16, 1.6);
        a(new THREE.CylinderGeometry(0.07, 0.07, 0.7, 6), '#222', -2.55, 2.1, 1.5, PI / 2); a(new THREE.CylinderGeometry(0.07, 0.07, 1.5, 6), '#222', -2.55, 2.8, 1.82);
      });
      c.inst('domik', geo, tintMat(), true, { cell: 200, maxD: 420 });
      const COL = ['#8a9aa0', '#9a8f7a', '#6f8a78', '#a8a39a', '#8a6a52', '#8898a8', '#b0a890', '#7a8a6a', '#a05a40'];
      let n = 0;
      for (const z of [140, 157, 174]) for (let x = -696; x <= -392; x += 10.5) {
        if (rnd() < 0.14) continue;
        const dx = x + rr(-0.8, 0.8), dz = z + rr(-0.6, 0.6);
        c.put('domik', dx, 0, dz, 0, 1, 1, 1, pk(COL)); c.collider(dx, dz, 3.05, 1.3); c.mapB(dx, dz, 6, 2.5, '#8f958f'); n++;
        c.put('snowPad', dx, 2.76, dz, 0, 6.1, 0.16, 2.7);
        if (rnd() < 0.8) W.emitters.push({ x: dx - 2.55, y: 3.6, z: dz + 1.82, rate: rr(0.5, 0.9), size: 2.2, life: 6, acc: 0 });
        if (rnd() < 0.5) c.put('vWood', dx + rr(-1, 1.5), 0.45, dz - 1.75, 0, 2.2, 0.9, 0.7);
        if (rnd() < 0.3) c.put('barrel', dx + 3.5, 0, dz + rr(-0.5, 0.5));
      }
      for (const z of [148.5, 165.5]) for (let x = -690; x < -400; x += 42) { c.put('post', x, 0, z, 0, 1, 2.3, 1); c.put('post', x + 7, 0, z, 0, 1, 2.3, 1); W.liners.push([x, z, x + 7, z]); wires.span([x, 2.25, z], [x + 7, 2.25, z], 0.18); for (let k = 0; k < 5; k++) c.put('bCloth', x + 1 + k * 1.25, 2.2, z, 0, 1.3, rr(0.9, 1.6), 1, pk(['#f2f2ee', '#b8473c', '#4a6ea8', '#d8b64a', '#e8e4dc'])); }
      poleLine(c, wires, [[-705, 128.5], [-372, 128.5]], 37);
      c.sign(['ԺԱՄԱՆԱԿԱՎՈՐ ԱՎԱՆ', 'временный посёлок'], '#e8e0d0', '#2a2a2a', 3.6, 1.1, -380, 2.5, 127.2, 0, 512, 160); c.put('post', -380, 0, 127.3, 0, 1.4, 2, 1.4);
      warm(-545, 131, 3); warm(-460, 149, 2, { child: true });
      W.poi.domik = { x: -545, z: 134 };
      W.map.areas.push([-544, 157, 320, 56, '#cfcabb']);
      W.pois.push({ name: 'The domiks', sub: ['Metal huts meant for one winter after the 1988 earthquake. Five winters on, {0} families are still here.', n], ...W.poi.domik, r: 40 });
    }

    /* --- the Russian church beside the station (Nativity of the Blessed Virgin, 1890s) --- */
    {
      const x = -86, z = 150;
      church(c, x, 0.05, z, { w: 8.5, L: 15, h: 7, mat: c.lam({ map: c.T.tuff, color: '#9c9aa0', bump: 1.2 }), roof: '#3f5f4c', dome: 'onion', domeCol: '#3f6a52', tower: true });
      c.mapB(x, z, 8.5, 15, '#9ab0a0');
      for (const [tx, tz] of [[-100, 138], [-100, 162], [-72, 138], [-72, 166], [-108, 150]]) c.tree(tx, tz, 1.1);
      for (const tz of [141, 159]) c.put('bench', x + 8, 0.27, tz, PI / 2);
      W.poi.rchurch = { x: x + 2, z: z + 13 };
      W.pois.push({ name: 'Russian church', sub: 'Orthodox church of the Nativity of the Blessed Virgin, built in the 1890s. It stands in the Railway Workers’ Park.', ...W.poi.rchurch, r: 16 });
      // the old station name, never taken down on the platform side
      c.sign('КИРОВАКАН', '#cfc6b0', '#6a3a2a', 12, 1.5, 0, 7.6, 192.07, 0, 1024, 128);
      warm(30, 168, 3);
    }

    /* --- the city pond in the park, frozen over; stumps where trees were cut for firewood --- */
    {
      const px = -248, pz = -73, rx = 24, rz = 10.5;
      VZ.trees.list = VZ.trees.list.filter((t) => ((t.x - px) / (rx + 3)) ** 2 + ((t.z - pz) / (rz + 3)) ** 2 > 1);
      c.IL.bench.list = c.IL.bench.list.filter((a) => ((a[0] - px) / (rx + 2)) ** 2 + ((a[2] - pz) / (rz + 2)) ** 2 > 1);
      const ice = c.lam({ color: '#6f8fa3', roughness: 0.38, normalMap: W.seasonal.water.normalMap }); ice.normalScale.set(0.12, 0.12); W.ice.push(ice);
      const g = new THREE.CircleGeometry(1, 40); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 5, uv.getY(i) * 2.4);
      const m = new THREE.Mesh(g.rotateX(-PI / 2), ice); m.scale.set(rx, 1, rz); c.add(m, px, 0.1, pz, false);
      const rim = new THREE.Mesh(new THREE.RingGeometry(1, 1.07, 40).rotateX(-PI / 2), c.col('#8e877c')); rim.scale.set(rx, 1, rz * 1.02); c.add(rim, px, 0.12, pz, false);
      W.poi.pond = { x: px, z: pz + rz + 3 };
      W.pois.push({ name: 'City pond', sub: 'Rowing boats in summer, a slide for the children in winter.', ...W.poi.pond, r: 14 });
      c.inst('stump', one((a) => { a(new THREE.CylinderGeometry(0.24, 0.33, 0.42, 9), '#54463b', 0, 0.21, 0); a(new THREE.CylinderGeometry(0.23, 0.23, 0.02, 9), '#c9a877', 0, 0.43, 0); }), VZ.modelMat.trim, true, { cell: 200, maxD: 150 });
      for (let i = 0; i < 46; i++) {
        const x = rr(-348, -132), z = rr(-91, -9);
        if (Math.abs(z + 50) < 4 || Math.abs(x + 180) < 7 || Math.hypot(x + 300, z + 50) < 18 || ((x - px) / (rx + 2)) ** 2 + ((z - pz) / (rz + 2)) ** 2 < 1) continue;
        c.put('stump', x, 0, z, rr(0, 6), rr(0.7, 1.3), rr(0.6, 1.2), rr(0.7, 1.3));
      }
      W.pois.find((p) => p.k === 'park').sub = 'Half the trees are stumps now: they went into the stoves. The Ferris wheel turns only when the power is on.';
    }

    /* --- fires in oil drums where people wait --- */
    warm(-47, -106.6, 2); warm(187, -9.5, 3); warm(-412, -188, 1, { soldier: true });

    /* --- street names (the real ones, fitted to this grid) --- */
    {
      const NS = { '-360': ['ՆԱՐԵԿԱՑՈՒ Փ.', 'Narekatsi St.'], '-240': ['ՀԱԼԱԲՅԱՆ Փ.', 'Halabyan St.'], '-120': ['ՆԵՐՍԻՍՅԱՆ Փ.', 'Nersisyan St.'], 0: ['ՏԻԳՐԱՆ ՄԵԾԻ ՊՈՂ.', 'Tigran Mets Ave.'], 120: ['ԻՍԱՀԱԿՅԱՆ Փ.', 'Isahakyan St.'], 240: ['ԶՈՐ. ԱՆԴՐԱՆԻԿԻ Փ.', 'Zoravar Andranik St.'], 360: ['ԼՈՌՎԱ ԽՃՈՒՂԻ', 'Lori Ave.'] };
      const EW = { '-300': ['ՇԻՐԱԿԱՑՈՒ Փ.', 'Shirakatsi St.'], '-200': ['ԱՂԱՅԱՆ Փ.', 'Aghayan St.'], '-100': ['ԽՈՐԵՆԱՑՈՒ Փ.', 'Khorenatsi St.'], 0: ['ԲԱՂՐԱՄՅԱՆԻ ՊՈՂ.', 'Baghramyan Ave.'], 120: ['ԹՈՒՄԱՆՅԱՆ Փ.', 'Tumanyan St.'] };
      const plate = (txt, x, y, z, ry) => { for (const k of [0, 1]) c.sign(txt, '#1f3f7c', '#ffffff', 2.5, 0.5, x + Math.sin(ry + k * PI) * 0.03, y, z + Math.cos(ry + k * PI) * 0.03, ry + k * PI, 512, 104); };
      for (const [x, z] of [[0, -300], [0, -200], [0, -100], [0, 0], [0, 120], [-240, -200], [240, -200], [-240, 0], [240, 0], [-120, -100], [120, -100], [360, -300], [-360, 0]]) {
        const hw = x === 0 ? 9 : 6, px = x + hw + 2.6, pz = z - (z === 0 ? 7 : 6) - 2.6;
        if (W.colliders.some((q) => px > q.minX - 0.5 && px < q.maxX + 0.5 && pz > q.minZ - 0.5 && pz < q.maxZ + 0.5)) continue;
        c.put('post', px, 0, pz, 0, 1.3, 3.5, 1.3);
        plate(EW[z][0], px, 3.25, pz, 0); plate(NS[x][0], px, 2.7, pz, PI / 2);
      }
      for (const x in NS) W.streets.push({ n: NS[x][1], x: +x, z: -250, v: true });
      for (const z in EW) W.streets.push({ n: EW[z][1], x: z === '0' ? -300 : 180, z: +z });
      W.streets.push({ n: 'Yerevan highway', x: -600, z: 0 });
    }

    /* --- wooden poles and wires along the western highway --- */
    poleLine(c, wires, [[-742, -12.5], [-372, -12.5]], 36);
    wires.done();

    /* --- snow shovelled into banks along the kerbs (winter only) --- */
    {
      c.inst('bank', VZ.geo.rbox(1, 1, 1, 0.34), VZ.snowMat, false, { cell: 130, maxD: 190, winter: true });
      const roads = W.map.roads, onRoad = (x, z, skip) => roads.some((r) => r !== skip && x > Math.min(r[0], r[2]) - r[4] / 2 - 6 && x < Math.max(r[0], r[2]) + r[4] / 2 + 6 && z > Math.min(r[1], r[3]) - r[4] / 2 - 6 && z < Math.max(r[1], r[3]) + r[4] / 2 + 6);
      for (const r of roads) {
        const [x1, z1, x2, z2, w] = r, L = Math.hypot(x2 - x1, z2 - z1), dx = (x2 - x1) / L, dz = (z2 - z1) / L, al = Math.abs(dx) > 0.5;
        for (let s = 5; s < L - 4; s += 9) for (const sd of [-1, 1]) {
          const x = x1 + dx * s - dz * sd * (w / 2 + 0.8), z = z1 + dz * s + dx * sd * (w / 2 + 0.8);
          if (rnd() < 0.12 || onRoad(x, z, r) || Math.abs(z - VZ.riverZ(x)) < 19 || Math.abs(VZ.height(x, z)) > 0.5) continue;
          const len = rr(6.5, 8.8), hh = rr(0.4, 0.75), ww = rr(1.1, 1.6);
          c.put('bank', x, hh * 0.3, z, 0, al ? len : ww, hh, al ? ww : len, rnd() < 0.5 ? '#ffffff' : '#d9d6d0');
        }
      }
    }

    /* --- districts, as the map names them --- */
    W.pois.push(
      { name: 'Dimats', sub: '“The other side”: private houses climbing the slope east of the centre.', x: 412, z: -200, r: 30 },
      { name: 'Bazum', sub: 'The northern edge of town, under the Bazum range.', x: 250, z: -420, r: 40 },
    );
  }

  /* ======================= Paravakar ======================= */
  function paravakar(c) {
    const W = c.W, P = c.X.pv, H = P.H, LK = VZ.PV.lake;
    const spot = (cands, r) => cands.find(([x, z]) => P.free(x, z, r) && !P.near(x, z, 3) && P.slopeAt(x, z) < 5) || cands[0];

    /* the reservoir below the village, its dam and sluice tower */
    {
      const ice = c.lam({ color: '#6f8fa3', roughness: 0.38, normalMap: W.seasonal.water.normalMap }); ice.normalScale.set(0.12, 0.12); W.ice.push(ice);
      const g = new THREE.CircleGeometry(LK.r + 3, 48); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 12, uv.getY(i) * 12);
      const m = new THREE.Mesh(g.rotateX(-PI / 2), ice); m.receiveShadow = true; m.position.set(LK.x, LK.y, LK.z); m.renderOrder = 1; c.scene.add(m); // kept out of the merged batches: it changes with the season
      let a = 0, low = 1e9; for (let k = 0; k < 48; k++) { const t = (k / 48) * PI * 2, h = VZ.height(LK.x + Math.cos(t) * 105, LK.z + Math.sin(t) * 105); if (h < low) { low = h; a = t; } }
      const ca = Math.cos(a), sa = Math.sin(a);
      const crest = new THREE.Mesh(c.texBox(54, 1.3, 3.4, 3), c.concrete); crest.rotation.y = -a - PI / 2; c.add(crest, LK.x + ca * 60.5, LK.y + 1.5, LK.z + sa * 60.5);
      c.add(new THREE.Mesh(c.texBox(2.8, 7, 2.8, 2), c.concrete), LK.x + ca * 49, LK.y + 1.5, LK.z + sa * 49); c.collider(LK.x + ca * 49, LK.z + sa * 49, 1.4, 1.4);
      c.add(new THREE.Mesh(B(3.2, 0.2, 3.2), c.roofMat), LK.x + ca * 49, LK.y + 5.1, LK.z + sa * 49);
      const walk = new THREE.Mesh(B(10, 0.16, 1), c.col('#5c6468')); walk.rotation.y = -a; c.add(walk, LK.x + ca * 55, LK.y + 2.3, LK.z + sa * 55);
      const bx = LK.x - ca * 57, bz = LK.z - sa * 57, boat = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6, 0, PI * 2, 0, PI / 2), c.col('#4a6a7a')); boat.scale.set(0.75, 0.5, 2.1); boat.rotation.y = a + 0.5; c.add(boat, bx, VZ.height(bx, bz) + 0.05, bz); // a boat turned over for the winter
      W.idlers.push({ x: LK.x - sa * 59, z: LK.z + ca * 59, ry: Math.atan2(sa, -ca), o: { coat: '#4a4036', hat: 'ushanka' } });
      W.poi.lake = { x: LK.x - 0.77 * 63, z: LK.z - 0.64 * 63 };
      W.pois.push({ name: 'Paravakar reservoir', sub: 'Water for the vineyards and tobacco fields below the dam. In January the boys fish through the ice.', ...W.poi.lake, r: 26 });
    }

    /* vineyards on the terrace: bare vines on wires, the pride of Shamshadin */
    {
      c.inst('vine', one((a) => {
        a(B(0.08, 1.5, 0.08), '#6b5c4a', 0, 0.75, -1.55); a(B(0.014, 0.014, 3.2), '#4a4a4a', 0, 1.25, 0); a(B(0.014, 0.014, 3.2), '#4a4a4a', 0, 0.8, 0);
        for (const z of [-0.6, 0.9]) { a(new THREE.CylinderGeometry(0.03, 0.05, 0.85, 5), '#3b2e26', 0, 0.42, z, 0.1); a(B(0.03, 0.03, 1.3), '#3b2e26', 0, 0.84, z, 0.12); a(B(0.025, 0.025, 0.9), '#3b2e26', 0.02, 1.2, z + 0.2, -0.2); }
      }), VZ.modelMat.trim, true, { cell: 90, maxD: 210 });
      c.inst('vineLeaf', B(0.45, 0.55, 3.1), W.seasonal.crown, false, { cell: 90, maxD: 210 });
      let n = 0, sx = 0, sz = 0;
      for (let x = 590; x <= 702; x += 2.6) for (let z = -528; z <= -476; z += 3.2) {
        if (P.near(x, z, 3.5) || !P.free(x, z, 2) || P.slopeAt(x, z) > 4.5 || Math.hypot(x - LK.x, z - LK.z) < 74) continue;
        const y = H(x, z); c.put('vine', x, y, z); c.put('vineLeaf', x, y + 1.05, z, 0, 1, 1, 1, '#667a34'); n++; sx += x; sz += z;
      }
      if (n) { W.poi.vineyard = { x: sx / n, z: sz / n }; W.pois.push({ name: 'Vineyards', sub: 'Grapes for wine and for every cellar in the village. Pruned and tied down for the winter.', ...W.poi.vineyard, r: 22 }); }
    }

    /* the border post: the frontier is a few kilometres east of the village */
    {
      const [x, z] = spot([[735, -664], [748, -652], [728, -678], [752, -674], [720, -692]], 9), y = H(x, z);
      P.reserve(x, z, 12);
      for (let k = 0; k < 3; k++) for (let i = 0; i < 17; i++) {
        const t = ((i + (k % 2) * 0.5) / 17) * PI * 2; if (Math.abs(t - PI) < 0.42) continue; // the way in faces the village
        const bx = x + Math.cos(t) * 4.3, bz = z + Math.sin(t) * 4.3; c.put('sandbag', bx, H(bx, bz) + 0.17 + k * 0.33, bz, -t + PI / 2, 1.55, 0.34, 0.62, k % 2 ? '#ffffff' : '#e6dcc8');
      }
      for (let i = 0; i < 12; i++) { const t = (i / 12) * PI * 2; if (Math.abs(t - PI) < 0.5) continue; c.collider(x + Math.cos(t) * 4.3, z + Math.sin(t) * 4.3, 0.6, 0.6); }
      for (const [px, pz] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) c.put('vPole', x + px, y, z + pz, 0, 1, 6.6, 1);
      c.add(new THREE.Mesh(B(3.1, 0.16, 3.1), c.col('#6a4a2e')), x, y + 4.5, z); c.add(new THREE.Mesh(B(3.6, 0.14, 3.6), c.col('#55603e')), x, y + 6.65, z);
      for (const s of [-1, 1]) { c.add(new THREE.Mesh(B(3.1, 0.9, 0.08), c.col('#6a4a2e')), x, y + 5.05, z + s * 1.5); c.add(new THREE.Mesh(B(0.08, 0.9, 3.1), c.col('#6a4a2e')), x + s * 1.5, y + 5.05, z); }
      const dx = x - 9, dz = z + 4, dy = H(dx, dz);
      c.add(new THREE.Mesh(B(5.2, 1.5, 4), c.col('#6a5f4c')), dx, dy + 0.6, dz); c.collider(dx, dz, 2.6, 2);
      for (let i = 0; i < 9; i++) c.add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 4.6, 6).rotateX(PI / 2), c.col('#5e4632')), dx - 2.4 + i * 0.6, dy + 1.5, dz);
      c.add(new THREE.Mesh(B(1, 1.2, 0.1), c.col('#1c1a18')), dx, dy + 0.75, dz + 2.01, false);
      c.put('post', x - 5.5, H(x - 5.5, z - 4), z - 4, 0, 1.4, 8.5, 1.4); c.flagAt(x - 5.5, H(x - 5.5, z - 4) + 7.5, z - 4);
      const uaz = VZ.makeCar('uaz', '#55603e', false, { snow: true }); uaz.position.set(x - 10, H(x - 10, z - 5), z - 5); uaz.rotation.y = 0.5; c.scene.add(uaz); VZ.lod.push({ o: uaz, d: 260 }); c.collider(x - 10, z - 5, 1.6, 1.9);
      W.idlers.push({ x: x - 6.2, z: z + 0.6, ry: -PI / 2, soldier: true }, { x: x + 0.4, z: z + 0.3, ry: PI / 2, soldier: true });
      W.fires.push({ x: x - 7.5, y: H(x - 7.5, z - 1.5) + 0.95, z: z - 1.5 }); c.put('fbar', x - 7.5, H(x - 7.5, z - 1.5), z - 1.5);
      W.poi.post = { x: x - 6.5, z: z + 2 };
      W.pois.push({ name: 'Border post', sub: 'Sandbags, a dugout and a watchtower. The frontier runs a few kilometres to the east; the villages of Shamshadin have been under fire since 1991.', ...W.poi.post, r: 16 });
    }

    /* the old woman's stone that gave the village its name */
    {
      const [x, z] = spot([[428, -652], [432, -626], [418, -640], [446, -660]], 6), y = H(x, z), rock = c.lam({ map: c.T.sidewalk, color: '#a39d94', bump: 2 });
      P.reserve(x, z, 8);
      for (const [r, ox, oy, oz, sy] of [[1.7, 0, 0.9, 0, 1], [1.35, 0.25, 2.6, 0.1, 1.25], [1.0, 0.45, 4.3, 0.15, 1.1], [0.7, 0.75, 5.5, 0.2, 0.95], [1.1, -1.9, 0.5, 0.8, 0.8], [0.8, 1.6, 0.4, -1.2, 0.7]]) {
        const g = new THREE.DodecahedronGeometry(r, 1); g.computeVertexNormals(); const m = new THREE.Mesh(g, rock); m.scale.y = sy; m.rotation.set(ox * 2, oy, oz * 3); c.add(m, x + ox, y + oy, z + oz);
      }
      c.collider(x, z, 1.5, 1.5);
      W.poi.stone = { x: x + 3, z: z + 3 };
      W.pois.push({ name: 'The old woman’s stone', sub: '“Parav” is an old woman, “kar” a stone: the village takes its name from a rock like this one.', ...W.poi.stone, r: 10 });
    }

    /* persimmons still hang on the bare trees in aunt Anahit's garden */
    {
      const ah = P.ah, z0 = ah.fz - ah.fd / 2 + 1.6, z1 = ah.z - ah.d / 2 - 1.4;
      W.persimmons = [-6.5, -4, -1.5, 1.5, 4, 6.5].map((dx, i) => ({ x: ah.x + dx, z: z0 + (z1 - z0) * ((i * 0.37) % 1) }));
    }
  }

  /* ======================= Shamshadin: Varagavan and the monastery of Nor Varagavank ======================= */
  function shamshadin(c, o) {
    const W = c.W, X = (x) => o.SX + x, S = o.S, hS = o.hS;
    // the monastery stands on the flattest free spot of the terrace, south-west of the village (as on the map)
    const flat = (x, z) => Math.max(o.slopeAt(x, z), o.slopeAt(x - 13, z - 2), o.slopeAt(x + 8, z + 8), o.slopeAt(x - 8, z - 10)) + (o.nearRoad(x, z, 16) ? 50 : 0);
    const [mx, mz] = [[188, -166], [200, -156], [176, -180], [214, -150], [168, -150], [150, -170], [230, -175], [205, -140]].sort((a, b) => flat(...a) - flat(...b))[0];
    let n = 0;
    for (let i = 0; i < 160 && n < 15; i++) { const x = S.village.x + rr(-150, 120), z = S.village.z + rr(-120, 120); if (Math.hypot(x - mx, z - mz) < 36) continue; if (o.house(x, z)) n++; }
    const sy = hS(226, -226);
    c.sign(['ՎԱՐԱԳԱՎԱՆ', 'Varagavan'], '#e8e0d0', '#1d3a7a', 3.4, 1.2, X(226), sy + 2.4, -226, -PI / 4, 512, 160); c.put('post', X(226.5), sy, -225.5, 0, 1.3, 1.9, 1.3);
    // the monastery: main church, a chapel, broken walls, khachkars
    const my = o.minH(mx, mz, 10, 18) - 0.2, stone = c.lam({ map: c.T.tuff, color: '#c9b08e', bump: 1.4 });
    church(c, X(mx), my, mz, { w: 9, L: 14, h: 7.5, mat: stone, roof: '#7a6a5c', dome: 'cone', drum: 4.2 });
    const cy = o.minH(mx - 13, mz - 2, 6, 8) - 0.2; church(c, X(mx - 13), cy, mz - 2, { w: 5, L: 7.5, h: 4.4, mat: stone, roof: '#7a6a5c', dome: 'cone', drum: 2 });
    for (const [wx, wz, ww, wd, wh] of [[mx + 10, mz + 4, 1.2, 16, 2.6], [mx - 2, mz - 14, 18, 1.2, 1.8], [mx - 22, mz + 2, 1.2, 12, 2.2], [mx - 12, mz + 13, 10, 1.2, 1.4]]) { c.add(new THREE.Mesh(c.texBox(ww, wh + 1.5, wd, 2), stone), X(wx), hS(wx, wz) + wh / 2 - 0.75, wz); c.collider(X(wx), wz, ww / 2, wd / 2); }
    for (let i = 0; i < 7; i++) { const kx = mx - 9 + i * 2.6, kz = mz + 10.5 + (i % 2), ky = hS(kx, kz); c.put('vKhach', X(kx), ky + 1, kz, rr(-0.15, 0.15), 1, 2, 0.3); }
    for (let i = 0; i < 9; i++) { const a = rr(0, 6.28), r = rr(24, 34), x = mx + Math.cos(a) * r, z = mz + Math.sin(a) * r; if (!o.nearRoad(x, z, 5)) c.tree(X(x), z, rr(1.5, 2.2), hS(x, z)); }
    o.SM.bldg.push([mx, mz, 9, 14, '#c08a6a'], [mx - 13, mz - 2, 5, 7.5, '#c08a6a']);
    W.poi.monastery = { x: X(mx), z: mz + 11 };
    W.poi.varagavan = { x: X(S.village.x), z: S.village.z };
    W.poi.hrach = { x: X(122), z: 541.5 };
    W.idlers.push({ x: X(124.6), z: 539.4, ry: 0, o: { coat: '#4a4036', hat: 'cap', woman: false } }, { x: X(mx + 3), z: mz + 10, ry: 0.4, o: { coat: '#1c1a1c', pants: '#1c1a1c', hat: 'none', woman: false } });
    W.fires.push({ x: X(96), y: hS(96, 566) + 0.95, z: 566 }); c.put('fbar', X(96), hS(96, 566), 566); c.collider(X(96), 566, 0.32, 0.32);
    W.pois.push(
      { name: 'Varagavan', sub: 'A village on the terrace above the Tavush valley. Paravakar is its neighbour to the north-east.', ...W.poi.varagavan, r: 60 },
      { name: 'Nor Varagavank', sub: '“New Varagavank”: a monastery of the 12th–13th centuries in the oak woods above the village.', ...W.poi.monastery, r: 22 },
    );
  }
})();
