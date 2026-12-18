/* Vanadzor '93 — trees: branching 3D trees near the player, impostors baked from the same trees far away */
(function () {
  const PI = Math.PI, { lerp } = VZ, { Kit, T } = VZ.geo;
  let seed = 99173;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const rr = (a, b) => a + (b - a) * rnd();
  const NEAR = 62, POOL = 48, CUT = 0.36;

  /* ---------- foliage card textures (straight alpha, so there is no dark fringe) ---------- */
  function cardTex(S, draw, fill) {
    const [c, g] = VZ.cv(S, S); draw(g, S);
    const src = g.getImageData(0, 0, S, S).data, out = new Uint8Array(S * S * 4), f = new THREE.Color(fill);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4, o = ((S - 1 - y) * S + x) * 4, a = src[i + 3];
      if (a > 8) { out[o] = src[i]; out[o + 1] = src[i + 1]; out[o + 2] = src[i + 2]; } else { out[o] = f.r * 255; out[o + 1] = f.g * 255; out[o + 2] = f.b * 255; }
      out[o + 3] = a;
    }
    void c;
    const t = new THREE.DataTexture(out, S, S, THREE.RGBAFormat);
    t.encoding = THREE.sRGBEncoding; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
  }
  const hsl = (h, s, l) => `hsl(${h},${s}%,${l}%)`;
  function twig(g, S, snow, leaf) { // a spray of twigs growing from the bottom centre
    const pts = [];
    const grow = (x, y, a, len, w, n) => {
      const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
      g.strokeStyle = snow ? '#453f3a' : '#4a3827'; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
      if (snow && Math.abs(Math.cos(a)) > 0.25) { g.strokeStyle = '#e3e9f1'; g.lineWidth = w * 0.6; g.beginPath(); g.moveTo(x, y - w * 0.6); g.lineTo(x2, y2 - w * 0.6); g.stroke(); }
      pts.push([x2, y2]);
      if (n > 0) for (const k of [-1, 1, 0]) if (k || rnd() < 0.8) grow(lerp(x, x2, k ? rr(0.5, 1) : 1), lerp(y, y2, k ? rr(0.5, 1) : 1), a + k * rr(0.35, 0.75) + rr(-0.12, 0.12), len * rr(0.62, 0.82), Math.max(1.6, w * 0.68), n - 1);
    };
    grow(S / 2, S, -PI / 2, S * 0.27, S * 0.022, 4);
    if (leaf) for (const [x, y] of pts) for (let i = 0; i < 5; i++) {
      g.fillStyle = hsl(leaf[0] + rr(-9, 9), leaf[1] + rr(-10, 8), leaf[2] + rr(-11, 12)); g.save(); g.translate(x + rr(-15, 15), y + rr(-15, 15)); g.rotate(rr(0, 6)); g.beginPath(); g.ellipse(0, 0, S * rr(0.016, 0.027), S * rr(0.009, 0.015), 0, 0, 7); g.fill(); g.restore();
    }
  }
  function spruceBranch(g, S, snow) { // a flat spruce bough, tip at the top
    const bough = (x, y, a, len, w) => {
      const n = Math.floor(len / 3.2);
      g.strokeStyle = '#4a3726'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke();
      for (let i = 0; i < n; i++) { const t = i / n, px = x + Math.cos(a) * len * t, py = y + Math.sin(a) * len * t, l = S * 0.045 * (1 - t * 0.5); for (const s of [-1, 1]) { const b = a + s * rr(0.5, 0.95); g.strokeStyle = hsl(snow ? 150 : 128, 24, rr(13, 27)); g.lineWidth = 2.4; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(b) * l, py + Math.sin(b) * l); g.stroke(); } }
      if (snow) for (let i = 2; i < n; i += 2) if (rnd() < 0.72) { const t = i / n; g.fillStyle = rnd() < 0.5 ? '#f1f5f9' : '#dbe3ec'; g.beginPath(); g.ellipse(x + Math.cos(a) * len * t + rr(-3, 3), y + Math.sin(a) * len * t, S * rr(0.012, 0.024), S * rr(0.008, 0.015), a, 0, 7); g.fill(); }
    };
    for (let i = 0; i < 11; i++) { const t = i / 11, y = S * (1 - 0.06 - t * 0.78), l = S * 0.4 * (1 - t * 0.72); for (const s of [-1, 1]) bough(S / 2, y, -PI / 2 + s * rr(0.75, 0.98), l * rr(0.85, 1.05), 2.5); }
    bough(S / 2, S, -PI / 2, S * 0.96, 5);
  }

  /* ---------- tree geometry: unit height 1, root at the origin ---------- */
  const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
  function limb(k, a, b, r0, r1, n, color) {
    const d = b.clone().sub(a), L = d.length(), q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize());
    k.add('bark', new THREE.CylinderGeometry(r1, r0, L, n, 1, true), color, new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, V(1, 1, 1)));
  }
  // cards carry both windings and rounded normals pointing away from the crown centre
  function Cards() {
    const P = [], N = [], U = [], I = [];
    return {
      add(o, dir, side, len, wid, c) {
        const b = P.length / 3, pts = [[-0.5, 0, 0, 0], [0.5, 0, 1, 0], [0.5, 1, 1, 1], [-0.5, 1, 0, 1]];
        for (const [s, t, u, v] of pts) { const p = o.clone().addScaledVector(side, s * wid).addScaledVector(dir, t * len), n = p.clone().sub(c); n.y = Math.abs(n.y) * 0.6 + 0.25; n.normalize(); P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); U.push(u, v); }
        I.push(b, b + 1, b + 2, b, b + 2, b + 3, b, b + 2, b + 1, b, b + 3, b + 2);
      },
      build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g; },
    };
  }
  function deciduous(sp) {
    const k = new Kit(), cards = Cards(), c = V(0, 0.6, 0);
    const grow = (o, d, len, r, lv) => {
      const bend = d.clone().add(V(rr(-0.12, 0.12), 0.05, rr(-0.12, 0.12))).normalize(), m = o.clone().addScaledVector(d, len * 0.5), e = m.clone().addScaledVector(bend, len * 0.5), n = lv > 2 ? 7 : lv > 1 ? 5 : 3;
      limb(k, o, m, r, r * 0.86, n, '#5a4a3e'); limb(k, m, e, r * 0.86, r * 0.68, n, '#5a4a3e');
      const kids = lv >= 4 ? 4 : 3;
      if (lv === 0) { for (let i = 0; i < 2; i++) { const s = V(rr(-1, 1), rr(-0.3, 0.3), rr(-1, 1)).cross(bend).normalize(); cards.add(m, bend.clone().add(V(rr(-0.35, 0.35), 0.1, rr(-0.35, 0.35))).normalize(), s, 0.21, 0.21, c); } return; }
      const a0 = rr(0, 6.28);
      for (let i = 0; i < kids; i++) {
        const a = a0 + (i / kids) * PI * 2 + rr(-0.3, 0.3), sx = V(1, 0, 0).cross(bend).normalize(), sz = sx.clone().cross(bend), tilt = (i === 0 && lv > 1 ? 0.18 : rr(0.5, 0.85)) * sp.spread;
        const nd = bend.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(sx, Math.cos(a) * Math.sin(tilt)).addScaledVector(sz, Math.sin(a) * Math.sin(tilt)); nd.y += 0.08; nd.normalize();
        grow(i ? o.clone().lerp(e, rr(0.72, 1)) : e, nd, len * rr(0.62, 0.8), r * (i ? 0.52 : 0.66), lv - 1);
      }
    };
    grow(V(0, -0.03, 0), V(rr(-0.04, 0.04), 1, rr(-0.04, 0.04)).normalize(), sp.trunk, 0.024, 4);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.28 + 0.3; limb(k, V(Math.cos(a) * 0.04, -0.03, Math.sin(a) * 0.04), V(Math.cos(a) * 0.008, 0.06, Math.sin(a) * 0.008), 0.012, 0.006, 4, '#4d3f35'); } // root flare
    return { bark: k.build().bark, cards: cards.build() };
  }
  function spruce() {
    const k = new Kit(), cards = Cards(); limb(k, V(0, -0.04, 0), V(0, 0.97, 0), 0.02, 0.002, 7, '#4b392c');
    for (let i = 0; i < 17; i++) {
      const t = i / 16, y = 0.1 + 0.84 * t, L = 0.25 * Math.pow(1 - t, 0.85) + 0.025, n = Math.round(lerp(8, 4, t)), a0 = rr(0, 6);
      for (let j = 0; j < n; j++) { const a = a0 + (j / n) * PI * 2 + rr(-0.15, 0.15), dy = lerp(-0.42, 0.45, t * t) + rr(-0.08, 0.08), d = V(Math.cos(a), dy, Math.sin(a)).normalize(), l = L * rr(0.88, 1.12); cards.add(V(0, y, 0), d, V(-Math.sin(a), rr(-0.18, 0.18), Math.cos(a)).normalize(), l, l * 1.05, V(0, y - 0.12, 0)); }
    }
    for (let j = 0; j < 3; j++) { const a = (j / 3) * PI; cards.add(V(0, 0.9, 0), UP, V(Math.cos(a), 0, Math.sin(a)), 0.12, 0.06, V(0, 0.8, 0)); }
    return { bark: k.build().bark, cards: cards.build() };
  }

  /* ---------- species ---------- */
  const SP = [
    { make: () => deciduous({ spread: 1, trunk: 0.27 }), leaf: [41, 62, 44] },
    { make: () => deciduous({ spread: 1.12, trunk: 0.25 }), leaf: [24, 60, 38] },
    { make: () => deciduous({ spread: 0.78, trunk: 0.3 }), leaf: [56, 42, 34] },
    { make: spruce },
    { make: () => deciduous({ spread: 0.34, trunk: 0.2 }), leaf: [50, 58, 42] }, // 4: poplar
    { make: () => deciduous({ spread: 1.3, trunk: 0.15 }), leaf: [30, 55, 36] }, // 5: fruit trees, low and wide
  ];
  const alphaMat = (map) => { const m = VZ.mat({ color: '#fff', roughness: 0.95, alphaTest: CUT, bump: 0 }); m.map = map; return m; };
  const depthMat = (map) => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: CUT });
  // far trees: two upright cards with the side view (left half of the picture) and one level card with the view from above (right half)
  const cross = (w) => {
    const c = Cards(), m = V(0, 0.35, 0); for (const s of [V(1, 0, 0), V(0, 0, 1)]) c.add(V(0, -0.02, 0), UP, s, 1.04, w, m);
    const g = c.build(), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.5);
    const P = [...g.attributes.position.array], Nn = [...g.attributes.normal.array], U = [...uv.array], I = [...g.index.array], b = P.length / 3, h = 0.6, r = 0.52;
    for (const [x, z, u, v] of [[-r, r, 0.5, 0], [r, r, 1, 0], [r, -r, 1, 1], [-r, -r, 0.5, 1]]) { P.push(x, h, z); Nn.push(0, 1, 0); U.push(u, v); }
    I.push(b, b + 1, b + 2, b, b + 2, b + 3, b, b + 2, b + 1, b, b + 3, b + 2);
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); o.setIndex(I); return o;
  };

  // photograph the 3D tree into a texture for use at a distance
  function bake(sp, season) {
    const R = VZ.renderer, S = 512, rt = new THREE.WebGLRenderTarget(S * 2, S, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, encoding: THREE.sRGBEncoding });
    const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-0.52, 0.52, 1.02, -0.02, 0.1, 10); cam.position.set(0, 0, 5);
    sc.add(new THREE.Mesh(sp.geo.bark, new THREE.MeshBasicMaterial({ vertexColors: true })), new THREE.Mesh(sp.geo.cards, new THREE.MeshBasicMaterial({ map: sp.tex[season], alphaTest: 0.3 })));
    const old = R.getRenderTarget(), cc = new THREE.Color(), ca = R.getClearAlpha(), ac = R.autoClear; R.getClearColor(cc);
    R.autoClear = false; rt.viewport.set(0, 0, S * 2, S); R.setRenderTarget(rt); R.setClearColor(sp.leaf ? (season === 'winter' ? '#625e5b' : sp.lf && sp.lf[season] ? hsl(sp.lf[season][0], 45, Math.min(55, sp.lf[season][2])) : hsl(sp.leaf[0], 45, 34)) : '#33453a', 0); R.clear();
    rt.viewport.set(0, 0, S, S); R.setRenderTarget(rt); R.render(sc, cam);
    const top = new THREE.OrthographicCamera(-0.52, 0.52, 0.52, -0.52, 0.1, 10); top.position.set(0, 5, 0); top.up.set(0, 0, -1); top.lookAt(0, 0, 0);
    rt.viewport.set(S, 0, S, S); R.setRenderTarget(rt); R.render(sc, top); rt.viewport.set(0, 0, S * 2, S);
    R.setRenderTarget(old); R.setClearColor(cc, ca); R.autoClear = ac;
    return rt.texture;
  }

  const barkM = VZ.mat({ color: '#ffffff', vertexColors: true, roughness: 1 });
  barkM.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBark;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBark = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBark;\nfloat bh(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }\nfloat bn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(bh(i), bh(i + vec3(1, 0, 0)), f.x), mix(bh(i + vec3(0, 1, 0)), bh(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(bh(i + vec3(0, 0, 1)), bh(i + vec3(1, 0, 1)), f.x), mix(bh(i + vec3(0, 1, 1)), bh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }')
      .replace('#include <color_fragment>', '#include <color_fragment>\n{ float bk = bn(vBark * vec3(230.0, 26.0, 230.0)) * 0.62 + bn(vBark * vec3(640.0, 90.0, 640.0)) * 0.38; diffuseColor.rgb *= 0.5 + 1.0 * bk; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.33, 0.24), 0.35 * smoothstep(0.62, 0.8, bn(vBark * vec3(40.0, 14.0, 40.0)))); }');
  };
  const trees = { list: [], chunks: [], near: [] };
  VZ.trees = trees;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p3 = V(0, 0, 0), s3 = V(0, 0, 0);
  const matOf = (t) => m4.compose(p3.set(t.x, t.y, t.z), q.setFromAxisAngle(UP, t.r), s3.set(t.w, t.h, t.w));
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

  trees.build = function (scene) {
    SP.forEach((sp, i) => {
      sp.geo = sp.make();
      sp.tex = sp.leaf ? { winter: cardTex(256, (g, S) => twig(g, S, true), '#5c5753'), autumn: cardTex(256, (g, S) => twig(g, S, false, sp.leaf), hsl(sp.leaf[0], 50, 34)) }
        : { winter: cardTex(256, (g, S) => spruceBranch(g, S, true), '#3a4a40'), autumn: cardTex(256, (g, S) => spruceBranch(g, S, false), '#22341f') };
      sp.imp = { winter: bake(sp, 'winter'), autumn: bake(sp, 'autumn') };
      sp.farM = alphaMat(sp.imp.winter); sp.farD = depthMat(sp.imp.winter); sp.nearM = alphaMat(sp.tex.winter); sp.nearD = depthMat(sp.tex.winter);
      // far trees, grouped into squares so that only visible squares are drawn
      const far = cross(1.04), cells = new Map();
      for (const t of trees.list) if (t.k === i) { const size = t.x > 12000 || Math.abs(t.z) > 420 || Math.abs(t.x) > 720 ? 480 : 160, id = size + '_' + Math.floor(t.x / size) + '_' + Math.floor(t.z / size); if (!cells.has(id)) cells.set(id, []); cells.get(id).push(t); }
      for (const L of cells.values()) {
        const im = VZ.instances(far, sp.farM, L.length, L.map((t) => [t.x, t.y, t.z, Math.max(t.w, t.h) * 1.2]));
        L.forEach((t, j) => { im.setMatrixAt(j, matOf(t)); t.im = im; t.j = j; }); im.castShadow = im.receiveShadow = true; im.receiveShadow = false; im.customDepthMaterial = sp.farD; scene.add(im);
      }
      const mk = (g, m) => { const im = new THREE.InstancedMesh(g, m, POOL); im.count = 0; im.frustumCulled = false; im.castShadow = true; scene.add(im); return im; };
      const bark = mk(sp.geo.bark, barkM), cards = mk(sp.geo.cards, sp.nearM); bark.receiveShadow = cards.receiveShadow = true; cards.customDepthMaterial = sp.nearD;
      trees.near[i] = { bark, cards, used: [] };
    });
    const G = (trees.grid = new Map()); for (const t of trees.list) { const id = Math.floor(t.x / 64) + '_' + Math.floor(t.z / 64); if (!G.has(id)) G.set(id, []); G.get(id).push(t); }
  };
  trees.season = function (s) {
    SP.forEach((sp, i) => {
      if (!sp.tex[s]) {
        if (!sp.leaf) { sp.tex[s] = sp.tex.autumn; sp.imp[s] = sp.imp.autumn; }
        else { const lf = s === 'spring' ? (i === 5 ? [338, 55, 86] : [86 + (sp.leaf[0] - 40) * 0.3, 60, 46]) : [106 + (sp.leaf[0] - 40) * 0.35, 48, 31]; (sp.lf = sp.lf || {})[s] = lf; sp.tex[s] = cardTex(256, (g, S) => twig(g, S, false, lf), hsl(lf[0], 50, Math.min(60, lf[2]))); sp.imp[s] = bake(sp, s); }
      }
      sp.farM.map = sp.farD.map = sp.imp[s]; sp.nearM.map = sp.nearD.map = sp.tex[s];
    });
  };
  // swap the trees around the camera for detailed ones
  let lx = 1e9, ly = 0, lz = 1e9;
  // how many full trees are drawn near the camera: their leaf cards are the dearest thing on the screen
  trees.detail = { near: NEAR, pool: POOL }; trees.setDetail = (near, pool) => { trees.detail = { near: Math.min(NEAR, near), pool: Math.min(POOL, pool) }; lx = 1e9; };
  trees.update = function (cam) {
    if (Math.hypot(cam.x - lx, cam.y - ly, cam.z - lz) < 5) return; lx = cam.x; ly = cam.y; lz = cam.z;
    const pick = SP.map(() => []), cx = Math.floor(cam.x / 64), cz = Math.floor(cam.z / 64);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const t of trees.grid.get(cx + i + '_' + (cz + j)) || []) { const d = Math.hypot(t.x - cam.x, t.y - cam.y, t.z - cam.z); if (d < trees.detail.near) pick[t.k].push([d, t]); }
    const dirty = new Set();
    pick.forEach((L, k) => {
      const N = trees.near[k], now = new Set(L.sort((a, b) => a[0] - b[0]).slice(0, trees.detail.pool).map((a) => a[1]));
      for (const t of N.used) if (!now.has(t)) { t.im.setMatrixAt(t.j, matOf(t)); dirty.add(t.im); }
      for (const t of now) if (!t.on) { t.im.setMatrixAt(t.j, ZERO); dirty.add(t.im); }
      for (const t of N.used) t.on = false; N.used = [...now];
      N.used.forEach((t, i) => { t.on = true; matOf(t); N.bark.setMatrixAt(i, m4); N.cards.setMatrixAt(i, m4); });
      N.bark.count = N.cards.count = N.used.length; N.bark.instanceMatrix.needsUpdate = N.cards.instanceMatrix.needsUpdate = true;
    });
    for (const im of dirty) im.instanceMatrix.needsUpdate = true;
  };

  /* instanced mesh with its own bounds, so the camera and the shadow pass can skip it. spots: [x, y, z, radius] */
  VZ.instances = function (geo, mat, n, spots) {
    const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index); g.groups = geo.groups;
    const b = new THREE.Box3(), v = V(0, 0, 0); let r = 0; for (const [x, y, z, rad] of spots) { b.expandByPoint(v.set(x, y, z)); r = Math.max(r, rad); }
    const s = new THREE.Sphere(); b.getBoundingSphere(s); s.radius += r; g.boundingSphere = s;
    const im = new THREE.InstancedMesh(g, mat, n); im.frustumCulled = true; return im; // r128 turns culling off for instances by default
  };
  VZ.addTree = (x, y, z, h, k) => { const r = (Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1, u = Math.abs(r); trees.list.push({ x, y, z, h, w: h * (k === 3 ? 0.86 + u * 0.2 : 0.95 + u * 0.3), r: u * 6.28, k: k ?? Math.floor(u * 997) % 3 }); };
})();
