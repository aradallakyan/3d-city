/* Vanadzor '93 — courtyard playgrounds, playing children, pedal cars, extra parked cars, distance culling */
(function () {
  const PI = Math.PI, { lerp } = VZ, { Kit, T, cyl, sph, rbox, loft, stack, bar } = VZ.geo, rnd = VZ.mrnd;
  const RED = '#a8382a', BLUE = '#2f6496', YEL = '#cf9f2c', GRN = '#3f7a4c', STEEL = '#8d9294', WOOD = '#8a6238';
  // layout inside a playground (local metres, x along the long side)
  const AT = { swing: [-6.4, -2.6], slide: [-1.4, -3.2], carousel: [3.2, -2.9], seesaw: [7.2, -2.4], sand: [-6.6, 3.4], dome: [7, 3.4] };
  const HW = 10, HD = 5.6;
  const SEAT_Y = 0.48, SWING_L = 1.85;
  const M = VZ.modelMat;

  /* static equipment, one merged mesh shared by every playground */
  let GEO = null;
  function geometry() {
    if (GEO) return GEO;
    const k = new Kit(), S = 'semi', C = 'trim';
    { // swings: A-frames of steel tube with curved feet
      const [x, z] = AT.swing;
      for (const s of [-1.75, 1.75]) {
        bar(k, S, [[x + s, 0, z - 0.95], [x + s, 2.38, z], [x + s, 0, z + 0.95]], 0.04, RED, 12); bar(k, S, [[x + s, 0.85, z - 0.61], [x + s, 0.85, z + 0.61]], 0.025, RED);
        for (const d of [-0.95, 0.95]) k.add(C, cyl(0.12, 0.15, 0.08, 12), '#7d7a74', T(x + s, 0.03, z + d));
      }
      bar(k, S, [[x - 1.95, 2.38, z], [x + 1.95, 2.38, z]], 0.045, YEL, 12);
    }
    { // slide: ladder, platform with rails, curved chute towards +z
      const [x, z] = AT.slide, chute = (t) => { const u = t * t * (3 - 2 * t); return [z + 0.35 + t * 3.1, lerp(1.72, 0.24, lerp(t, u, 0.75))]; };
      for (const s of [-0.3, 0.3]) { bar(k, S, [[x + s, 0, z - 1.15], [x + s, 1.7, z - 0.4], [x + s, 2.35, z - 0.3], [x + s, 2.35, z + 0.2], [x + s, 1.75, z + 0.38]], 0.024, BLUE, 10); bar(k, S, [[x + s, 0, z + 0.3], [x + s, 1.7, z + 0.3]], 0.03, BLUE, 10); bar(k, S, [[x + s, 0, z + 2.55], [x + s, 0.55, z + 2.55]], 0.025, BLUE); }
      for (let i = 1; i <= 6; i++) { const t = i / 6.4; bar(k, S, [[x - 0.3, 1.7 * t, z - 1.15 + 0.75 * t], [x + 0.3, 1.7 * t, z - 1.15 + 0.75 * t]], 0.018, STEEL); }
      k.add(C, rbox(0.62, 0.05, 0.74, 0.015), WOOD, T(x, 1.7, z));
      const prof = [[-0.29, 0.17], [-0.27, 0.17], [-0.25, 0.02], [-0.2, 0], [0, -0.01], [0.2, 0], [0.25, 0.02], [0.27, 0.17], [0.29, 0.17]], rows = [];
      for (let i = 0; i <= 22; i++) { const [zz, y] = chute(i / 22); rows.push(prof.map(([px, py]) => [x - px, y + py, zz])); }
      k.add('chromeish', loft(rows), '#b4babd');
      for (const s of [-0.28, 0.28]) bar(k, S, rows.map((r, i) => { const [zz, y] = chute(i / 22); return [x + s, y + 0.17, zz]; }), 0.018, RED, 8, false);
      geometry.chute = chute;
    }
    { // sandbox with a toadstool canopy
      const [x, z] = AT.sand;
      for (const [w, d, dx, dz, c] of [[2.6, 0.22, 0, -1.2, YEL], [2.6, 0.22, 0, 1.2, BLUE], [0.22, 2.2, -1.2, 0, RED], [0.22, 2.2, 1.2, 0, GRN]]) k.add(C, rbox(w, 0.26, d, 0.03), c, T(x + dx, 0.13, z + dz));
      const sand = new THREE.PlaneGeometry(2.3, 2.3, 14, 14).rotateX(-PI / 2), p = sand.attributes.position;
      for (let i = 0; i < p.count; i++) p.setY(i, 0.1 + 0.16 * VZ.fbm(p.getX(i) * 1.6 + 9, p.getZ(i) * 1.6, 3)); sand.computeVertexNormals();
      k.add(C, sand, '#b59a68', T(x, 0, z)); k.add(C, stack([[0, 0.085, 0.085, '#e8e2d2'], [1.9, 0.065, 0.065, '#e8e2d2']], 14), '#fff', T(x, 0, z));
      k.add(C, stack([[1.74, 0.07, 0.07, '#d8d0bc'], [1.7, 1.2, 1.2, '#d8d0bc'], [1.74, 1.27, 1.27, RED], [1.9, 1.12, 1.12, RED], [2.08, 0.78, 0.78, RED], [2.2, 0.36, 0.36, RED], [2.24, 0.05, 0.05, RED]], 28), RED, T(x, 0, z));
      for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 0.2 + (i / 11) * 0.82, y = 2.2 - 0.36 * Math.pow(r / 1.15, 2.2); k.add(C, sph(1, 12, 6), '#efeadd', T(x + Math.cos(a) * r, y + 0.015, z + Math.sin(a) * r, 0, 0, 0, 0.11, 0.035, 0.11)); }
    }
    { // climbing dome from steel hoops
      const [x, z] = AT.dome, r = 1.5;
      for (let i = 0; i < 4; i++) { const a = (i / 4) * PI, pts = []; for (let j = 0; j <= 18; j++) { const t = (j / 18) * PI; pts.push([x + Math.cos(t) * r * Math.cos(a), Math.sin(t) * r, z + Math.cos(t) * r * Math.sin(a)]); } bar(k, S, pts, 0.024, [RED, YEL, BLUE, GRN][i], 8, false); }
      for (const h of [0.45, 0.9, 1.28]) { const q = Math.sqrt(r * r - h * h), pts = []; for (let j = 0; j <= 28; j++) { const t = (j / 28) * PI * 2; pts.push([x + Math.cos(t) * q, h, z + Math.sin(t) * q]); } bar(k, S, pts, 0.02, STEEL, 7, false); }
    }
    { const [x, z] = AT.carousel; k.add(C, cyl(0.09, 0.14, 0.3, 14), '#4a4d4e', T(x, 0.13, z)); }
    { const [x, z] = AT.seesaw; for (const s of [-0.22, 0.22]) bar(k, S, [[x + s, 0, z - 0.3], [x + s, 0.56, z], [x + s, 0, z + 0.3]], 0.032, BLUE, 10); bar(k, S, [[x - 0.26, 0.56, z], [x + 0.26, 0.56, z]], 0.03, BLUE, 10); }
    for (const x of [-2.6, 2.4]) { // park benches: cast legs, wooden slats
      const z = 5.05;
      for (const s of [-0.72, 0.72]) bar(k, S, [[x + s, 0, z - 0.2], [x + s, 0.42, z - 0.2], [x + s, 0.42, z + 0.2], [x + s, 0.92, z + 0.32]], 0.025, '#2f3432', 8);
      for (let i = 0; i < 4; i++) k.add(C, rbox(1.8, 0.03, 0.085, 0.01), WOOD, T(x, 0.455, z - 0.17 + i * 0.11));
      for (let i = 0; i < 3; i++) k.add(C, rbox(1.8, 0.085, 0.028, 0.01), WOOD, T(x, 0.6 + i * 0.12, z + 0.225 + i * 0.03, 0.24));
    }
    const out = k.build();

    const sw = new Kit(); // swing: pivot at the crossbar
    for (const s of [-0.22, 0.22]) bar(sw, S, [[s, 0, 0], [s, -SWING_L, 0]], 0.009, STEEL, 6, false);
    sw.add(C, rbox(0.5, 0.035, 0.2, 0.012), WOOD, T(0, -SWING_L, 0));
    const ss2 = new Kit(); // seesaw plank along z, pivot in the middle
    ss2.add(C, rbox(0.24, 0.05, 3.2, 0.018), YEL, T(0, 0.04, 0));
    for (const s of [-1, 1]) { bar(ss2, S, [[-0.14, 0.06, s * 1.02], [-0.14, 0.34, s * 1.02], [0.14, 0.34, s * 1.02], [0.14, 0.06, s * 1.02]], 0.016, STEEL, 8); ss2.add(C, rbox(0.3, 0.04, 0.34, 0.015), RED, T(0, 0.085, s * 1.38)); }
    const ca = new Kit(); // carousel: deck, centre wheel, rails and seats
    ca.add(C, cyl(1.15, 1.15, 0.05, 32), '#7a5a3a', T(0, 0.27, 0)); ca.add(S, new THREE.TorusGeometry(1.15, 0.035, 8, 40).rotateX(PI / 2), RED, T(0, 0.27, 0)); bar(ca, S, [[0, 0.2, 0], [0, 0.95, 0]], 0.04, BLUE, 12);
    ca.add(S, new THREE.TorusGeometry(0.28, 0.022, 8, 28).rotateX(PI / 2), YEL, T(0, 0.95, 0));
    for (let i = 0; i < 4; i++) { const a = (i / 4) * PI * 2, c = Math.cos(a), s = Math.sin(a), b = a + PI / 4; bar(ca, S, [[c * 0.04, 0.95, s * 0.04], [c * 0.28, 0.95, s * 0.28], [c * 1.1, 0.95, s * 1.1], [c * 1.1, 0.27, s * 1.1]], 0.02, BLUE, 8); ca.add(C, rbox(0.5, 0.04, 0.28, 0.015), [RED, GRN, YEL, BLUE][i], T(Math.cos(b) * 0.82, 0.5, Math.sin(b) * 0.82, 0, PI / 2 - b)); bar(ca, S, [[Math.cos(b) * 0.82, 0.27, Math.sin(b) * 0.82], [Math.cos(b) * 0.82, 0.5, Math.sin(b) * 0.82]], 0.03, STEEL, 8, false); }
    const sl = new Kit(); // sled: bent runners and slats
    for (const s of [-0.17, 0.17]) { bar(sl, S, [[s, 0.01, -0.4], [s, 0.01, 0.32], [s, 0.06, 0.44], [s, 0.16, 0.5], [s, 0.2, 0.42]], 0.011, STEEL, 6); for (const z of [-0.28, 0.2]) bar(sl, S, [[s, 0.01, z], [s * 0.85, 0.18, z]], 0.01, STEEL, 6); }
    for (let i = 0; i < 5; i++) sl.add(C, rbox(0.065, 0.02, 0.8, 0.007), [RED, WOOD, YEL, WOOD, RED][i], T(-0.16 + i * 0.08, 0.2, 0));
    bar(sl, C, [[0, 0.16, 0.48], [0, 0.4, 1.0], [0, 0.62, 1.45]], 0.006, '#5a4a36', 5, false);
    GEO = { base: out, swing: sw.build(), seesaw: ss2.build(), carousel: ca.build(), sled: sl.build(), chute: geometry.chute };
    return GEO;
  }
  const slideMat = VZ.mat({ color: '#fff', vertexColors: true, roughness: 0.3, metalness: 0.75, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide });
  const group = (geos) => { const g = new THREE.Group(); for (const k in geos) { const m = new THREE.Mesh(geos[k], k === 'chromeish' ? slideMat : M[k]); m.castShadow = m.receiveShadow = true; g.add(m); } return g; };

  /* ---------------- placing things: called from buildWorld before instances are flushed ---------------- */
  const grounds = [];
  VZ.lod = []; // { o, d }: objects hidden beyond distance d
  VZ.placeLife = function (W, scene, IL, collider) {
    const hit = (x, z, hw, hd, pad) => {
      for (const c of W.colliders) if (x + hw + pad > c.minX && x - hw - pad < c.maxX && z + hd + pad > c.minZ && z - hd - pad < c.maxZ) return true;
      for (const [x1, z1, x2, z2, w] of W.map.roads) { const q = w / 2 + 2.5; if (x + hw > Math.min(x1, x2) - q && x - hw < Math.max(x1, x2) + q && z + hd > Math.min(z1, z2) - q && z - hd < Math.max(z1, z2) + q) return true; }
      for (const [a, b, c2, d] of W.liners) if (x + hw > a - 0.5 && x - hw < c2 + 0.5 && Math.abs(b - z) < hd + 0.5) return true;
      return Math.abs(VZ.height(x, z)) > 0.4 || Math.abs(VZ.height(x + hw, z + hd)) > 0.4 || Math.abs(VZ.height(x - hw, z - hd)) > 0.4;
    };
    const clearIn = (x, z, hw, hd) => { const out = (px, pz) => Math.abs(px - x) > hw + 1 || Math.abs(pz - z) > hd + 1; VZ.trees.list = VZ.trees.list.filter((t) => out(t.x, t.z)); IL.bench.list = IL.bench.list.filter((a) => out(a[0], a[2])); };
    function tryPlace(cx, cz, reach) {
      for (let r = 0; r <= reach; r += 2) for (let a = 0; a < (r ? 8 : 1); a++) for (const rot of [0, 1]) {
        const x = cx + Math.cos((a * PI) / 4) * r, z = cz + Math.sin((a * PI) / 4) * r, hw = rot ? HD : HW, hd = rot ? HW : HD;
        if (grounds.some((p) => Math.hypot(p.x - x, p.z - z) < 45) || hit(x, z, hw, hd, 0.8)) continue;
        clearIn(x, z, hw, hd); buildGround(W, scene, collider, x, z, rot); return true;
      }
      return false;
    }
    tryPlace(322, -243, 10); // outside building 12
    for (const [x, z] of W.playSites) { if (grounds.length >= 9) break; tryPlace(x, z, 14); }

    /* more cars at the kerbs */
    const near = (x, z) => grounds.some((p) => Math.abs(p.x - x) < HW + 3 && Math.abs(p.z - z) < HW + 3);
    let n = 0;
    const park = (type, color, x, z, ry, o) => {
      const al = Math.abs(Math.sin(ry)) > 0.5, c = VZ.makeCar(type, color, false, o); c.position.set(x, VZ.ground(x, z), z); c.rotation.y = ry; scene.add(c);
      const L = c.userData.len / 2, wd = c.userData.wid / 2; collider(x, z, al ? L : wd, al ? wd : L); VZ.lod.push({ o: c, d: 260 }); n++;
    };
    const free = (x, z, al) => { // kerb spots: only other roads and buildings matter
      const hw = al ? 2.5 : 1.1, hd = al ? 1.1 : 2.5;
      for (const c of W.colliders) if (x + hw + 0.6 > c.minX && x - hw - 0.6 < c.maxX && z + hd + 0.6 > c.minZ && z - hd - 0.6 < c.maxZ) return false;
      let on = 0; for (const [x1, z1, x2, z2, w] of W.map.roads) { const q = w / 2 + 2; if (x > Math.min(x1, x2) - q && x < Math.max(x1, x2) + q && z > Math.min(z1, z2) - q && z < Math.max(z1, z2) + q) on++; }
      return on === 1 && !near(x, z) && Math.abs(VZ.height(x, z)) < 0.4;
    };
    const roads = W.map.roads.filter(([x1, z1, x2, z2, w]) => w >= 8 && Math.max(Math.abs(x1), Math.abs(x2), Math.abs(z1), Math.abs(z2)) < 460);
    for (let i = 0; i < 600 && n < 34 && roads.length; i++) {
      const [x1, z1, x2, z2, w] = rnd.pick(roads), L = Math.hypot(x2 - x1, z2 - z1), t = rnd.rnd(), sd = rnd.rnd() < 0.5 ? -1 : 1, dx = (x2 - x1) / L, dz = (z2 - z1) / L, off = w / 2 - 0.75;
      const x = x1 + dx * L * t - dz * sd * off, z = z1 + dz * L * t + dx * sd * off;
      if (free(x, z, Math.abs(dx) > 0.5)) park(rnd.pick(VZ.CAR_TYPES), rnd.pick(VZ.CAR_COLORS), x, z, Math.atan2(dx, dz) + (sd > 0 ? 0 : PI), { snow: true, rack: rnd.rnd() < 0.15 });
    }
    // neighbours' Zhigulis outside building 12
    for (const [x, t, c] of [[262, 'vaz2101', '#a02a20'], [267, 'vaz2107', '#e8e2d0'], [290, 'vaz2106', '#7fa2b8']]) if (!W.colliders.some((q) => x + 1.2 > q.minX && x - 1.2 < q.maxX && -238 > q.minZ && -244 < q.maxZ) && !near(x, -241)) { clearIn(x, -241, 1.5, 3); park(t, c, x, -241, 0, { snow: true }); }
    VZ.lifeInfo = { grounds: grounds.length, parked: n };
  };

  function buildGround(W, scene, collider, x, z, rot) {
    const G = geometry(), g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot ? PI / 2 : 0; scene.add(g); g.add(group(G.base));
    const toW = (lx, lz) => (rot ? [x + lz, z - lx] : [x + lx, z + lz]);
    const solid = (lx, lz, hw, hd) => { const [wx, wz] = toW(lx, lz); collider(wx, wz, rot ? hd : hw, rot ? hw : hd); };
    for (const s of [-1.75, 1.75]) solid(AT.swing[0] + s, AT.swing[1], 0.1, 1); solid(AT.slide[0], AT.slide[1] + 1, 0.35, 2.2); solid(AT.sand[0], AT.sand[1], 0.15, 0.15); solid(...AT.dome, 1.2, 1.2); solid(...AT.carousel, 1, 1); solid(...AT.seesaw, 0.25, 1.5); solid(-2.6, 5.05, 0.9, 0.3); solid(2.4, 5.05, 0.9, 0.3);
    W.map.areas.push([x, z, rot ? HD * 2 : HW * 2, rot ? HW * 2 : HD * 2, '#c9d2a4']);
    const kidsRoot = new THREE.Group(); g.add(kidsRoot);
    const kid = (o = {}, par = kidsRoot) => { const p = VZ.makePerson({ child: true, ...o }); par.add(p.g); return p; };
    const P = { x, z, g, kidsRoot, t: rnd.R(0, 20), upd: [] };
    const on = (f) => P.upd.push(f);

    for (const [i, s] of [-0.8, 0.8].entries()) { // swings
      const sw = group(G.swing); sw.position.set(AT.swing[0] + s, 2.38, AT.swing[1]); g.add(sw);
      const p = kid({ size: rnd.R(0.85, 1) }, sw), ph = i * 1.9, rate = 2.25 + i * 0.12; p.g.position.set(0, -SWING_L + 0.1 - p.hip * p.size, 0); p.aL.rotation.z = -0.25; p.aR.rotation.z = 0.25;
      P.upd.push((t, dt, live) => { const a = live ? Math.sin(t * rate + ph) * 0.62 : 0, v = Math.cos(t * rate + ph); sw.rotation.x = a; p.g.visible = live; p.lL.rotation.x = p.lR.rotation.x = -1.4; p.kL.rotation.x = p.kR.rotation.x = 0.85 + v * 0.65; p.aL.rotation.x = p.aR.rotation.x = -0.5; p.eL.rotation.x = p.eR.rotation.x = -1.75; });
    }
    { // seesaw
      const b = group(G.seesaw); b.position.set(AT.seesaw[0], 0.58, AT.seesaw[1]); g.add(b);
      const two = [-1, 1].map((s) => { const p = kid({ size: 0.88 }, b); p.g.position.set(0, 0.16 - p.hip * p.size, s * 1.4); p.g.rotation.y = s > 0 ? PI : 0; p.aL.rotation.x = p.aR.rotation.x = -0.75; p.eL.rotation.x = p.eR.rotation.x = -0.6; p.aL.rotation.z = p.aR.rotation.z = 0; return p; });
      P.upd.push((t, dt, live) => { const a = live ? Math.sin(t * 1.7) * 0.24 : 0.24; b.rotation.x = a; two.forEach((p, i) => { const s = i ? -1 : 1, low = Math.max(0, a * s * -4); p.g.visible = live; p.lL.rotation.x = p.lR.rotation.x = -1.15 - low * 0.2; p.kL.rotation.x = p.kR.rotation.x = 0.85 + low * 0.7; }); });
    }
    { // carousel
      const c = group(G.carousel); c.position.set(AT.carousel[0], 0, AT.carousel[1]); g.add(c);
      const ks = [0, 2, 3].map((i) => { const b = (i / 4) * PI * 2 + PI / 4, p = kid({ size: 0.88 }, c); p.g.position.set(Math.cos(b) * 0.84, 0.6 - p.hip * p.size, Math.sin(b) * 0.84); p.g.rotation.y = -b - PI / 2; VZ.poseSit(p, -1.2, 1.1); p.aL.rotation.x = p.aR.rotation.x = -0.9; p.eL.rotation.x = p.eR.rotation.x = -0.4; return p; });
      let sp = 0; P.upd.push((t, dt, live) => { sp = lerp(sp, live ? 0.9 + Math.sin(t * 0.21) * 0.8 : 0, dt); c.rotation.y += sp * dt; for (const p of ks) p.g.visible = live; });
    }
    { // slide: climb, sit, slide down, run round to the ladder
      const [sx, sz] = AT.slide, p = kid({ size: 0.92 }), hip = p.hip * p.size, len = 9.5;
      P.upd.push((t) => {
        const u = (t * 1 + 3) % len, set = (xx, y, zz, ry) => { p.g.position.set(xx, y, zz); p.g.rotation.set(0, ry, 0); };
        if (u < 3) { const q = u / 3; set(sx, 1.72 * q, sz - 1.3 + 0.95 * q, 0); VZ.poseWalk(p, t * 6, 0.55); p.aL.rotation.x = -1.5 + Math.sin(t * 6) * 0.3; p.aR.rotation.x = -1.5 - Math.sin(t * 6) * 0.3; }
        else if (u < 4) { const q = u - 3; set(sx, lerp(1.72, 1.84 - hip, q), lerp(sz - 0.35, sz + 0.4, q), 0); VZ.poseSit(p, -1.45 * q, 0.1); p.aL.rotation.x = p.aR.rotation.x = -0.5; p.eL.rotation.x = p.eR.rotation.x = -0.4; }
        else if (u < 5.5) { const q = (u - 4) / 1.5, [zz, y] = G.chute(q * q * 0.35 + q * 0.65); set(sx, y + 0.1 - hip, zz, 0); VZ.poseSit(p, -1.35 + (1 - q) * 0.3, 0.1); p.aL.rotation.x = p.aR.rotation.x = -2.5; p.eL.rotation.x = p.eR.rotation.x = -0.3; }
        else { const q = (u - 5.5) / 4, pts = [[sx, sz + 3.6], [sx + 1.15, sz + 3], [sx + 1.15, sz - 1.1], [sx, sz - 1.7], [sx, sz - 1.3]], L = [0, 1.3, 5.4, 6.7, 7.1], d = q * 7.1; let i = 0; while (i < 3 && d > L[i + 1]) i++; const f = (d - L[i]) / (L[i + 1] - L[i]), A = pts[i], B = pts[i + 1]; set(lerp(A[0], B[0], f), 0, lerp(A[1], B[1], f), Math.atan2(B[0] - A[0], B[1] - A[1])); VZ.poseWalk(p, d * 4.6, 0.7); }
      });
    }
    { // tag: two children chase each other along a wandering loop in the open middle
      const loop = (a) => [0.8 + Math.cos(a) * (3.4 + Math.sin(a * 2) * 0.5), 2.2 + Math.sin(a) * (1.35 + Math.cos(a * 3) * 0.15)];
      for (const d of [0, 0.55]) { const p = kid(); on((t) => { const a = t * 0.85 - d * (1 + 0.35 * Math.sin(t * 0.6)), [x0, z0] = loop(a), [x1, z1] = loop(a + 0.05); p.g.position.set(x0, Math.abs(Math.sin(t * 6.2 + d * 5)) * 0.05, z0); p.g.rotation.y = Math.atan2(x1 - x0, z1 - z0); VZ.poseWalk(p, t * 12.4 + d * 10, 0.85); if (d) p.aR.rotation.x = -1.5; }); }
    }
    for (const [i, c] of [['#b02a22'], ['#2d5f9a']].entries()) { // pedal cars circling the playground
      const car = VZ.makeCar('pedal', c[0], false), p = kid({ size: 0.82 }, car); kidsRoot.add(car); VZ.poseSit(p, -1.5, 0.5); p.g.position.set(0, 0.36 - p.hip * p.size, -0.16); p.aL.rotation.x = p.aR.rotation.x = -0.6; p.eL.rotation.x = p.eR.rotation.x = -0.7; VZ.hideLegs(p);
      const loop = (a) => { const ca = Math.cos(a), sa = Math.sin(a), e = 0.55; return [0.6 + Math.sign(ca) * Math.pow(Math.abs(ca), e) * (4.7 - i * 0.2), 2.1 + Math.sign(sa) * Math.pow(Math.abs(sa), e) * (2.15 - i * 0.1)]; };
      let a = i * PI, h = 0, px = null; on((t, dt) => { // constant ground speed on a rounded rectangle
        const v = 1.25 + i * 0.1; let [x0, z0] = loop(a); let go = v * dt, guard = 0; while (go > 0 && guard++ < 40) { a += 0.004; const [x1, z1] = loop(a), d = Math.hypot(x1 - x0, z1 - z0); go -= d; x0 = x1; z0 = z1; }
        if (px) { const dx = x0 - px[0], dz = z0 - px[1]; if (Math.hypot(dx, dz) > 1e-4) { let dh = Math.atan2(dx, dz) - h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); h += dh * Math.min(1, dt * 6); } } px = [x0, z0]; car.position.set(x0, 0.02, z0); car.rotation.y = h; VZ.spinWheels(car, v * dt); });
    }
    { // digging in the sandbox, a grandmother on the bench
      const p = kid({ size: 0.84 }), [sx, sz] = AT.sand; p.g.position.set(sx + 0.65, 0.26 - p.hip * p.size, sz + 0.35); p.g.rotation.y = -2.2; VZ.poseSit(p, -1.4, 0.25); on((t) => { p.aR.rotation.x = -0.9 + Math.sin(t * 3) * 0.35; p.eR.rotation.x = -0.5; p.aL.rotation.x = -0.7; });
      const gr = VZ.makePerson({ hat: 'scarf', woman: false, short: true, clean: true, coat: '#4a3a44', pants: '#2c2828' }); kidsRoot.add(gr.g); gr.g.position.set(-2.9, 0.56 - gr.hip, 5.0); gr.g.rotation.y = PI; VZ.poseSit(gr, -1.35, 1.35); gr.aL.rotation.x = gr.aR.rotation.x = -0.45; gr.eL.rotation.x = gr.eR.rotation.x = -0.9;
    }
    { // pulling a little one on a sled (winter only)
      const s = new THREE.Group(); s.add(group(G.sled)); kidsRoot.add(s); const p = kid({ size: 1.1 }, s), q = kid({ size: 0.82 }, s); q.g.position.set(0, 0.28 - q.hip * q.size, -0.12); VZ.poseSit(q, -1.35, 0.6); q.aL.rotation.x = q.aR.rotation.x = -0.4; p.g.position.set(0, 0, 1.6);
      on((t, dt, live, winter) => { s.visible = winter; const L = 30, u = (t * 1.15) % L, w = HW - 1; let x0, h; if (u < 15) { x0 = -w + (u / 15) * 2 * w; h = PI / 2; } else { x0 = w - ((u - 15) / 15) * 2 * w; h = -PI / 2; } s.position.set(x0, 0.02, u < 15 ? -5.45 : -5.05); s.rotation.y = h; VZ.poseWalk(p, t * 5.5, 0.55); p.aR.rotation.x = 0.5; p.eR.rotation.x = -0.1; });
    }
    grounds.push(P); return P;
  }

  let lodT = 0;
  VZ.updateLife = function (dt, cam, tod, season) {
    lodT -= dt;
    if (lodT <= 0) { lodT = 0.4; const wn = season === 'winter'; for (const l of VZ.lod) l.o.visible = Math.hypot((l.x ?? l.o.position.x) - cam.x, (l.z ?? l.o.position.z) - cam.z) < l.d && (wn || !l.winter); for (const l of VZ.lod) if (l.o.visible && l.o.userData.detail) l.o.userData.detail(Math.hypot(l.o.position.x - cam.x, l.o.position.z - cam.z) < 75); VZ.trees.update(cam); for (const s of VZ.snowCaps) s.visible = season === 'winter'; }
    const live = tod > 7.5 && tod < 19.8; // children go home at night
    for (const P of grounds) {
      const d = Math.hypot(P.x - cam.x, P.z - cam.z); P.g.visible = d < 280; P.kidsRoot.visible = live && d < 170;
      if (d > 170) continue;
      P.t += dt; for (const f of P.upd) f(P.t, dt, live, season === 'winter');
    }
  };
  VZ.playgrounds = grounds;
})();
