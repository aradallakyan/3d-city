/* Vanadzor '93 — game: player, car, traffic, day/night, power cuts, quests, HUD */
(function () {
  const { R, pick, ss, clamp, lerp } = VZ;
  const PI = Math.PI;
  const $ = (id) => document.getElementById(id);
  const isTouch = VZ.screen.touch;

  /* ---------- renderer / scene ---------- */
  const renderer = new THREE.WebGLRenderer({ antialias: false, stencil: false, powerPreference: 'high-performance' });
  renderer.autoClear = false; VZ.renderer = renderer;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // the soft filter reads the shadow map four times as often per pixel
  $('app').appendChild(renderer.domElement);
  VZ.FX.init(renderer);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.4, 9000);
  // graphics presets (P cycles them)
  const QUAL = {
    high: { name: 'High', trees: [62, 48], pr: 1.5, px: 2.1e6, msaa: 0, shadow: 4096, span: 95, rays: true },
    medium: { name: 'Medium', trees: [34, 14], pr: 0.85, px: 1.3e6, msaa: 0, shadow: 2048, span: 85, rays: true },
    low: { name: 'Low', trees: [20, 5], pr: 0.7, px: 0.8e6, msaa: 0, shadow: 1024, span: 70, rays: false },
    retro: { name: 'Retro pixels', pr: 0.4, msaa: 0, shadow: 1024, span: 70, rays: false, retro: true },
  };
  const QORDER = ['high', 'medium', 'low', 'retro'];
  let quality = isTouch ? 'medium' : 'high';
  try { quality = localStorage.getItem('vanadzor93-quality') || quality; } catch (e) { /* storage off */ }
  if (!QUAL[quality]) quality = 'medium';
  let qualityPinned = false;
  try { qualityPinned = !!localStorage.getItem('vanadzor93-quality'); } catch (e) { /* storage off */ }
  const smokeU = { map: { value: VZ.smokeSprite() }, color: { value: new THREE.Color(1, 1, 1) }, scale: { value: 400 } };
  let resScale = 1; // dynamic resolution: lowered while the frame rate is too low
  function resize() {
    const q = QUAL[quality], dpr = Math.min(devicePixelRatio || 1, 2);
    const pr = q.retro ? Math.max(0.35, dpr * 0.4) : Math.min(dpr, q.pr, Math.sqrt(q.px / Math.max(1, VZ.screen.w * VZ.screen.h))) * resScale; // px: the most pixels this setting may draw
    renderer.setPixelRatio(pr);
    renderer.setSize(VZ.screen.w, VZ.screen.h);
    camera.aspect = VZ.screen.w / VZ.screen.h;
    camera.updateProjectionMatrix();
    const v = new THREE.Vector2(); renderer.getDrawingBufferSize(v);
    VZ.FX.setSize(v.x, v.y, q.msaa);
    smokeU.scale.value = VZ.screen.h * pr * 0.87;
    renderer.domElement.classList.toggle('retro', !!q.retro);
  }
  function applyQuality() {
    const q = QUAL[quality];
    resize(); VZ.trees.setDetail(...(q.trees || [0, 0]));
    if (sun.shadow.mapSize.x !== q.shadow) {
      sun.shadow.mapSize.set(q.shadow, q.shadow);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    }
    Object.assign(sun.shadow.camera, { left: -q.span, right: q.span, top: q.span, bottom: -q.span });
    sun.shadow.camera.updateProjectionMatrix();
  }
  function setQuality(k, pin) {
    quality = k; resScale = 1; applyQuality();
    if (pin) { qualityPinned = true; try { localStorage.setItem('vanadzor93-quality', k); } catch (e) { /* storage off */ } }
  }
  addEventListener('resize', resize);

  const hemi = new THREE.HemisphereLight(0xdde6f0, 0x5a5048, 0.2);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0dd, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 1, far: 1200 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  sun.shadow.radius = 2.5;
  scene.add(sun, sun.target);
  scene.fog = new THREE.FogExp2(0x9aa6b0, 0.003);
  applyQuality();

  /* sky dome: gradient + sun & moon discs + drifting cloud deck (also feeds the reflection map) */
  const skyU = {
    top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, bot: { value: new THREE.Color() },
    sunDir: { value: new THREE.Vector3(0, 1, 0) }, moonDir: { value: new THREE.Vector3(0, -1, 0) },
    sunCol: { value: new THREE.Color(1, 0.9, 0.8) }, sunI: { value: 40 }, moonI: { value: 2 },
    cover: { value: 0.55 }, cloudLit: { value: new THREE.Color() }, cloudDark: { value: new THREE.Color() }, time: { value: 0 }, boost: { value: 1.35 },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: [
      'uniform vec3 top; uniform vec3 hor; uniform vec3 bot; uniform vec3 sunDir; uniform vec3 moonDir; uniform vec3 sunCol;',
      'uniform float sunI; uniform float moonI; uniform float cover; uniform vec3 cloudLit; uniform vec3 cloudDark; uniform float time; uniform float boost;',
      'varying vec3 vP;',
      'vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }',
      'float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
      'float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);',
      ' return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }',
      'float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }',
      'void main(){',
      ' vec3 d = normalize(vP); float h = d.y;',
      ' vec3 c = h > 0.0 ? mix(hor, top, pow(smoothstep(0.0, 0.55, h), 0.75)) : mix(hor, bot, smoothstep(0.0, -0.12, h));',
      ' c = lin(c) * boost;',
      ' float sd = max(dot(d, sunDir), 0.0);',
      ' vec3 sc = lin(sunCol);',
      ' c += sc * (pow(sd, 6.0) * 0.25 + pow(sd, 60.0) * 0.7) * smoothstep(-0.1, 0.05, sunDir.y) * boost;',
      ' if (h > 0.0) {',
      '  vec2 uv = d.xz / (h + 0.12) * 1.6 + vec2(time * 0.012, time * 0.004);',
      '  float n = fbm(uv);',
      '  float cl = smoothstep(1.0 - cover, 1.0 - cover + 0.32, n) * smoothstep(0.0, 0.12, h);',
      '  float th = fbm(uv * 1.3 + vec2(0.3, 0.7) + sunDir.xz * 0.08);',
      '  vec3 ccol = mix(lin(cloudLit), lin(cloudDark), clamp(th * 1.3 - 0.2, 0.0, 1.0)) * boost;',
      '  ccol += sc * pow(sd, 10.0) * 0.6 * (1.0 - cl);',
      '  float disc = smoothstep(0.99955, 0.99975, sd);',
      '  c += sc * disc * sunI * (1.0 - cl * 0.92);',
      '  float md = smoothstep(0.99965, 0.9998, max(dot(d, moonDir), 0.0));',
      '  c += vec3(0.8, 0.85, 1.0) * md * moonI * (1.0 - cl * 0.8);',
      '  c = mix(c, ccol, cl * 0.92);',
      ' }',
      ' gl_FragColor = vec4(c, 0.0);', // alpha 0 marks sky pixels for the light-shaft pass
      ' #include <encodings_fragment>',
      '}',
    ].join('\n'),
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 48, 24), skyMat);
  sky.renderOrder = -10; sky.frustumCulled = false;
  scene.add(sky);
  VZ.FX.initEnv(skyMat);
  const starG = new THREE.BufferGeometry();
  {
    const a = [];
    for (let i = 0; i < 1400; i++) {
      const t = Math.random() * PI * 2, p = Math.acos(Math.random() * 0.95);
      a.push(Math.sin(p) * Math.cos(t) * 1400, Math.cos(p) * 1400, Math.sin(p) * Math.sin(t) * 1400);
    }
    starG.setAttribute('position', new THREE.Float32BufferAttribute(a, 3));
  }
  const starM = new THREE.PointsMaterial({ color: 0xffffff, size: 1.5, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false });
  const stars = new THREE.Points(starG, starM);
  stars.frustumCulled = false; stars.renderOrder = -9;
  scene.add(stars);

  /* ---------- build the city ---------- */
  let W;
  R(0, 1); R(0, 1); // keeps the seeded city layout stable
  const hero = VZ.makePerson({ woman: false, clean: true, hair: '#1b1410', coat: '#3b2c24', pants: '#1f2430', hat: 'ushanka' });
  const P = { x: 300, y: 0, z: -245, vy: 0, face: 0, anim: 0, ground: true, inCar: false };
  let car, C, traffic = [], walkers = [], squads = [], spot;

  /* collision grid */
  const CELL = 40, grid = new Map();
  const gk = (i, j) => i * 100000 + j;
  function buildGrid() {
    // tree trunks are solid, except right next to task spots, firewood, cassettes and the parked Zhiguli
    const spots = [...Object.values(W.poi), ...W.logs, ...W.tapes, ...(W.persimmons || []), ...W.strays, C].filter((p) => p && p.x !== undefined);
    const trunks = VZ.trees.list.filter((t) => !spots.some((p) => Math.hypot(p.x - t.x, p.z - t.z) < 3.5)).map((t) => { const r = t.h * 0.02; return { minX: t.x - r, maxX: t.x + r, minZ: t.z - r, maxZ: t.z + r }; });
    for (const c of W.colliders.concat(trunks)) {
      for (let i = Math.floor(c.minX / CELL); i <= Math.floor(c.maxX / CELL); i++)
        for (let j = Math.floor(c.minZ / CELL); j <= Math.floor(c.maxZ / CELL); j++) {
          const k = gk(i, j);
          if (!grid.has(k)) grid.set(k, []);
          grid.get(k).push(c);
        }
    }
  }
  const seen = new Set();
  function collide(o, r) {
    let hit = false;
    seen.clear();
    for (const [ox, oz] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
      const cell = grid.get(gk(Math.floor((o.x + ox) / CELL), Math.floor((o.z + oz) / CELL)));
      if (!cell) continue;
      for (const c of cell) {
        if (seen.has(c)) continue;
        seen.add(c);
        const cx = clamp(o.x, c.minX, c.maxX), cz = clamp(o.z, c.minZ, c.maxZ);
        const dx = o.x - cx, dz = o.z - cz, d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        hit = true;
        if (d2 > 1e-8) { const d = Math.sqrt(d2); o.x = cx + (dx / d) * r; o.z = cz + (dz / d) * r; }
        else {
          const l = o.x - c.minX, rr = c.maxX - o.x, t = o.z - c.minZ, b = c.maxZ - o.z, m = Math.min(l, rr, t, b);
          if (m === l) o.x = c.minX - r; else if (m === rr) o.x = c.maxX + r; else if (m === t) o.z = c.minZ - r; else o.z = c.maxZ + r;
        }
      }
    }
    // the train
    if (W.train && Math.abs(o.z - 205) < 1.8 + r) {
      const tx = W.train.position.x, dir = trainState.dir;
      const a = dir > 0 ? tx - 124.5 : tx - 8.5, b = dir > 0 ? tx + 8.5 : tx + 124.5;
      if (o.x > a - r && o.x < b + r) { o.z = o.z < 205 ? 205 - 1.8 - r : 205 + 1.8 + r; hit = true; }
    }
    if (o.x > 12000) { o.x = clamp(o.x, VZ.SX - VZ.PAR.bx, VZ.SX + VZ.PAR.bx); o.z = clamp(o.z, -VZ.PAR.bz, VZ.PAR.bz); }
    else if (o.x < -12000) { o.x = clamp(o.x, VZ.NX - 1200, VZ.NX + 1200); o.z = clamp(o.z, -1200, 1200); }
    else { o.x = clamp(o.x, -1250, 1250); o.z = clamp(o.z, -1250, 1250); }
    return hit;
  }

  /* ---------- smoke (stove pipes + chimneys) ---------- */
  const SN = 2200;
  const sPos = new Float32Array(SN * 3), sSize = new Float32Array(SN), sAlpha = new Float32Array(SN);
  const sVel = new Float32Array(SN * 3), sAge = new Float32Array(SN), sLife = new Float32Array(SN).fill(1), sBase = new Float32Array(SN), sBig = new Uint8Array(SN);
  sAge.fill(9);
  let sHead = 0;
  const smokeG = new THREE.BufferGeometry();
  smokeG.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  smokeG.setAttribute('size', new THREE.BufferAttribute(sSize, 1));
  smokeG.setAttribute('alpha', new THREE.BufferAttribute(sAlpha, 1));
  const smoke = new THREE.Points(smokeG, new THREE.ShaderMaterial({
    uniforms: smokeU, transparent: true, depthWrite: false,
    vertexShader: [
      'attribute float size; attribute float alpha; uniform float scale; varying float vA;',
      '#include <common>', '#include <logdepthbuf_pars_vertex>',
      'void main(){ vA = alpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv;',
      '#include <logdepthbuf_vertex>', '}',
    ].join('\n'),
    fragmentShader: [
      'uniform sampler2D map; uniform vec3 color; varying float vA;',
      '#include <common>', '#include <logdepthbuf_pars_fragment>',
      'void main(){', '#include <logdepthbuf_fragment>',
      ' vec4 t = texture2D(map, gl_PointCoord); float a = t.a * vA; if (a < 0.01) discard; gl_FragColor = vec4(color, a); }',
    ].join('\n'),
  }));
  smoke.frustumCulled = false;
  scene.add(smoke);
  let wind = 0.6;
  function emit(e) {
    const i = sHead; sHead = (sHead + 1) % SN;
    sPos[i * 3] = e.x + R(-0.2, 0.2); sPos[i * 3 + 1] = e.y; sPos[i * 3 + 2] = e.z + R(-0.2, 0.2);
    const up = e.big ? R(2.5, 4) : R(0.7, 1.2);
    sVel[i * 3] = R(-0.3, 0.3) + wind * 0.4; sVel[i * 3 + 1] = up; sVel[i * 3 + 2] = R(-0.3, 0.3);
    sAge[i] = 0; sLife[i] = e.life * R(0.7, 1.1); sBase[i] = e.size * R(0.6, 1); sBig[i] = e.big ? 1 : 0;
  }
  function updateSmoke(dt) {
    const cx = camera.position.x, cz = camera.position.z;
    const stoves = season === 'winter' ? 1 : 0.15;
    for (const e of W.emitters) {
      if (!e.big && (Math.abs(e.x - cx) > 260 || Math.abs(e.z - cz) > 260)) continue;
      e.acc += e.rate * dt * (e.big ? 1 : stoves);
      while (e.acc >= 1) { e.acc -= 1; emit(e); }
    }
    for (let i = 0; i < SN; i++) {
      if (sAge[i] >= sLife[i]) { sAlpha[i] = 0; continue; }
      sAge[i] += dt;
      sVel[i * 3] += wind * dt * 0.25;
      sPos[i * 3] += sVel[i * 3] * dt; sPos[i * 3 + 1] += sVel[i * 3 + 1] * dt; sPos[i * 3 + 2] += sVel[i * 3 + 2] * dt;
      const t = sAge[i] / sLife[i];
      sSize[i] = sBase[i] * (0.35 + 1.8 * t);
      sAlpha[i] = (1 - t) * Math.min(1, t * 6) * (sBig[i] ? 0.45 : 0.55);
    }
    smokeG.attributes.position.needsUpdate = true;
    smokeG.attributes.size.needsUpdate = true;
    smokeG.attributes.alpha.needsUpdate = true;
  }

  /* ---------- snow ---------- */
  const NS = 5000, snowBox = 120;
  const snowP = new Float32Array(NS * 3);
  for (let i = 0; i < NS; i++) { snowP[i * 3] = R(-60, 60); snowP[i * 3 + 1] = R(0, 60); snowP[i * 3 + 2] = R(-60, 60); }
  const snowG = new THREE.BufferGeometry();
  snowG.setAttribute('position', new THREE.BufferAttribute(snowP, 3));
  const snow = new THREE.Points(snowG, new THREE.PointsMaterial({ color: 0xffffff, size: 0.11, map: smokeU.map.value, transparent: true, opacity: 0.9, depthWrite: false }));
  snow.frustumCulled = false;
  scene.add(snow);
  let snowT = 0;
  function updateSnow(dt) {
    if (!snow.visible) return;
    snowT += dt;
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    for (let i = 0; i < NS; i++) {
      let x = snowP[i * 3], y = snowP[i * 3 + 1], z = snowP[i * 3 + 2];
      y -= dt * (1.4 + (i % 7) * 0.12);
      x += dt * (wind * 0.8 + Math.sin(snowT + i) * 0.3);
      if (y < cy - 25) y += 55;
      if (y > cy + 30) y -= 55;
      x = cx + ((((x - cx + 60) % snowBox) + snowBox) % snowBox) - 60;
      z = cz + ((((z - cz + 60) % snowBox) + snowBox) % snowBox) - 60;
      snowP[i * 3] = x; snowP[i * 3 + 1] = y; snowP[i * 3 + 2] = z;
    }
    snowG.attributes.position.needsUpdate = true;
  }

  /* ---------- pickups, marker ---------- */
  const marker = new THREE.Group();
  {
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 70, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffb547, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
    beam.position.y = 35; marker.add(beam);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.2, 24).rotateX(-PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffb547, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
    ring.position.y = 0.15; marker.add(ring);
    marker.userData.ring = ring;
  }
  scene.add(marker);
  function logBundle() {
    const g = new THREE.Group();
    const lg = new THREE.CylinderGeometry(0.16, 0.16, 1.1, 7).rotateZ(PI / 2);
    [[0, 0.17, 0], [0.3, 0.17, 0.02], [0.15, 0.44, 0]].forEach(([x, y, z]) => {
      const m = new THREE.Mesh(lg, VZ.col('#7a5434')); m.position.set(x - 0.15, y, z); m.castShadow = true; g.add(m);
    });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.03, 4, 12), VZ.col('#c8a050')); band.rotation.y = PI / 2; band.position.y = 0.3; g.add(band);
    return g;
  }
  function tapeMesh() {
    const g = new THREE.Group();
    const [c, x] = VZ.cv(64, 40);
    x.fillStyle = '#222'; x.fillRect(0, 0, 64, 40);
    x.fillStyle = pick(['#e8d24a', '#e86a4a', '#4ac0e8', '#f0f0f0']); x.fillRect(4, 4, 56, 18);
    x.fillStyle = '#111'; x.beginPath(); x.arc(20, 28, 5, 0, 7); x.arc(44, 28, 5, 0, 7); x.fill();
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.4, 0.1), [VZ.col('#222'), VZ.col('#222'), VZ.col('#222'), VZ.col('#222'), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) }), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) })]);
    g.add(m);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeU.map.value, color: 0xffd070, transparent: true, opacity: 0.5, depthWrite: false }));
    glow.scale.set(1.6, 1.6, 1); g.add(glow);
    return g;
  }
  let logs = [], tapes = [];

  /* ---------- state ---------- */
  let season = 'winter';
  let tod = 16.4, dayN = 1, fast = false, power = false;
  let started = false, paused = false, firstPerson = false;
  let yaw = 0.3, pitch = 0.35, camDist = 7, lastMouse = -9, zoomDir = 0;
  let viewer = null; // view mode: a free camera over the town, the game stands still: { x, z, y, dist }
  const VMIN = 4, VMAX = 1800;
  /* camera settings the player can change in the menu; kept between sessions */
  const CAM0 = { tilt: 0.22, fov: 60, sens: 1, follow: true }, CAM = { ...CAM0 }, CAMKEY = 'vanadzor93-cam', ZMIN = 2.5, ZMAX = 40;
  try { const s = JSON.parse(localStorage.getItem(CAMKEY)); if (s) { for (const k in CAM0) if (typeof s[k] === typeof CAM0[k]) CAM[k] = s[k]; if (isFinite(s.dist)) camDist = Math.min(ZMAX, Math.max(ZMIN, s.dist)); } } catch (e) { /* defaults */ }
  const saveCam = () => { try { localStorage.setItem(CAMKEY, JSON.stringify({ ...CAM, dist: Math.round(camDist * 10) / 10 })); } catch (e) { /* storage off */ } };
  const inv = { bread: 0, wood: 0, kero: 0, water: 0, med: 0, socks: 0, petrol: 0, flour: 0, persimmon: 0, lavash: 0, aid: 0, parcel: 0, honey: 0, books: 0, letters: 0, flags: 0, flowers: 0, jam: 0 };
  const ITEMS = { bread: 'Bread', wood: 'Firewood', kero: 'Kerosene', water: 'Water canister', med: 'Medicine', socks: 'Wool socks', petrol: 'Petrol', flour: 'Sack of flour', persimmon: 'Persimmons', lavash: 'Warm lavash', aid: 'Aid box', parcel: 'Parcel for Berd', honey: 'Jar of honey', books: 'Box of books', letters: 'Letters delivered', flags: 'Flags', flowers: 'Carnations', jam: 'Jar of fig jam' };
  let tapesGot = [];
  let qi = 0, busy = null, cousin = null;
  const advance = () => setQuest(qi + 1);
  const hoursUntil = (h) => ((h - tod) % 24 + 24) % 24;

  // Each task: target() for the marker; r + hint + act() for an E interaction; car: E works from the car too.
  const QUESTS = [
    { k: 'bread', ch: 1, title: 'The bread line', desc: 'Bread comes by ration coupon. Go to the bakery (the sign says ՀԱՑ) and stand in line. Press E at the door.',
      target: () => W.poi.bakery, r: 6, hint: 'E — join the bread line',
      act: () => startWait('Waiting in the bread line…', 3.5, 1.5, () => { inv.bread = 1; pickupSnd(); toast('One loaf of bread', 'Still warm. Do not eat it on the way.'); advance(); }) },
    { k: 'wood', ch: 1, title: 'Firewood', desc: 'The flat is freezing and the radiators are dead. Gather 5 bundles of firewood in the city park.', target: () => nearestLog() },
    { k: 'kero', ch: 1, title: 'Kerosene', desc: 'Buy a can of kerosene for the lamp. Find the blue barrels (ՆԱՎԹ) at the market and press E.',
      target: () => W.poi.kerosene, r: 5, hint: 'E — buy kerosene',
      act: () => startWait('Haggling over kerosene…', 2.5, 0.5, () => { inv.kero = 1; pickupSnd(); toast('A can of kerosene', 'Enough for the lamp for a week.'); advance(); }) },
    { k: 'home', ch: 1, title: 'Home before dark', desc: 'Carry everything home to building 12. Father’s Zhiguli is parked outside. Press E near it to drive.', target: () => W.poi.home, arrive: 5,
      done: () => { doneSnd(); toast('You made it home', 'Bread, firewood and kerosene. Tonight the family stays warm.', 6500); inv.bread = inv.wood = inv.kero = 0; advance(); } },
    { k: 'water', ch: 2, title: 'Water for the kettle', desc: 'The taps run dry by day. Fill the canister at the pulpulak, the little stone drinking fountain on the central square. Press E.',
      target: () => W.poi.water, r: 3.5, hint: 'E — fill the canister',
      act: () => startWait('Filling the canister…', 2.5, 0.2, () => { inv.water = 1; pickupSnd(); toast('Twenty litres of spring water', 'Ice-cold. Your fingers ache.'); advance(); }) },
    { k: 'med', ch: 2, title: 'Medicine for grandmother', desc: 'Grandma Siranush has a bad cough. Buy medicine at the pharmacy (ԴԵՂԱՏՈՒՆ) on the central square. Press E.',
      target: () => W.poi.pharmacy, r: 4.5, hint: 'E — ask the pharmacist',
      act: () => startWait('The pharmacist counts out pills…', 3, 0.6, () => { inv.med = 1; pickupSnd(); toast('Cough syrup and aspirin', 'Humanitarian aid, the label is in German.'); advance(); }) },
    { k: 'grandma', ch: 2, title: 'Visit grandmother', desc: 'She is lighting candles at the Holy Mother of God church by the river. Bring her the medicine and press E.',
      target: () => W.poi.church, r: 5, hint: 'E — talk to grandma Siranush',
      act: () => { inv.med = 0; inv.socks = 1; pickupSnd(); toast('Grandma Siranush', '“Bless you, child. Take these socks I knitted to your uncle Armen at ԴՈՒՑ.”', 6000); advance(); } },
    { k: 'petrol', ch: 2, title: 'Petrol', desc: 'The Zhiguli is running on fumes. Drive to the roadside sellers on the western highway: petrol in glass jars (ԲԵՆԶԻՆ). Press E.',
      target: () => W.poi.petrol, r: 8, car: true, hint: 'E — buy petrol',
      act: () => startWait('Pouring petrol from jars through a funnel…', 3, 0.4, () => { inv.petrol = 1; fuel = 1; pickupSnd(); toast('Twenty litres of petrol', 'It smells a little of diesel. It will do.'); advance(); }) },
    { k: 'duc', ch: 2, title: 'Uncle Armen', desc: 'Uncle Armen serves at ԴՈՒՑ, the military town. Hand the wool socks to the sentry at the gate (press E).',
      target: () => W.poi.duc, r: 8, car: true, hint: 'E — talk to the sentry',
      act: () => { inv.socks = 0; pickupSnd(); toast('The sentry', '“I will pass them to Armen. He says: drive carefully, the roads are icy.”', 6000); advance(); } },
    { k: 'train', ch: 2, title: 'The Yerevan train', desc: 'Cousin Gayane is coming from Yerevan. Meet her on the railway station platform and press E.',
      target: () => W.poi.station, r: 8, car: true, hint: 'E — wait for the train',
      act: () => startWait('Waiting for the delayed train…', 4, 1.2, () => { spawnCousin(); doneSnd(); toast('Cousin Gayane', '“The train stopped four times. At least there was no shooting near Ijevan.”', 6000); advance(); }) },
    { k: 'evening', ch: 2, title: 'The evening news', desc: 'Bring Gayane home to building 12. When the electricity comes on at 19:00 the whole family gathers around the TV.', target: () => W.poi.home, arrive: 5,
      done: () => {
        const fin = () => { doneSnd(); toast('The electricity is on', 'Everyone crowds around the TV: news, then a Brazilian soap opera. A good day.', 7000); removeCousin(); inv.water = inv.petrol = 0; advance(); };
        if (power) fin();
        else { const hh = hoursUntil(tod < 19 && tod >= 9 ? 19 : 7); startWait('Waiting for the electricity by candlelight…', 4, hh, fin); }
      } },
    { k: 'flour', ch: 3, title: 'Flour for aunt Anahit', desc: 'Aunt Anahit in Paravakar, a border village in Tavush, has run out of flour. Buy a sack from the flour trader at the market (by the blue barrels). Press E.',
      target: () => W.poi.kerosene, r: 5, hint: 'E — buy a sack of flour',
      act: () => startWait('Weighing the flour…', 2.5, 0.4, () => { inv.flour = 1; pickupSnd(); toast('A sack of flour', 'Iranian flour, 25 kg. Heavy. The Zhiguli would help.'); advance(); }) },
    { k: 'pbus', ch: 3, title: 'The bus to Paravakar', desc: 'Paravakar is a border village in Tavush, a long way to the east. Take the sack of flour there by bus: it leaves from the stop on the station square (press E there). Or open the map, choose Paravakar and press “Go by bus”.',
      target: () => W.poi.busV, tick: () => { if (reg() === 1 && !busy) advance(); } },
    { k: 'aunt', ch: 3, title: 'Paravakar', desc: 'You have come to Paravakar with a sack of flour for aunt Anahit. Her house is near the school (ԴՊՐՈՑ), with a blue gate and a big walnut tree. Press E at the gate.',
      target: () => W.poi.aunt, r: 5, car: true, hint: 'E — knock on aunt Anahit’s gate',
      act: () => { inv.flour = 0; pickupSnd(); toast('Aunt Anahit', '“Flour! Now I can bake lavash. While the tonir heats up, pick the last persimmons in the garden for your grandmother.”', 7000); advance(); } },
    { k: 'persimmon', ch: 3, title: 'Winter persimmons', desc: 'The persimmons stay on the bare trees until the frost makes them sweet. Pick 6 in the garden behind aunt Anahit’s house.',
      collect: { list: () => W.persimmons, n: 6, r: 1.7, item: 'persimmon', mk: fruitMesh }, target: () => nearestPick(),
      done: () => { toast('Six persimmons', '“Sweet as honey after the frost. Now: the shepherd lost three sheep up on the slopes. Can you find them?”', 6500); advance(); } },
    { k: 'sheep', ch: 3, title: 'Lost sheep', desc: 'Three sheep wandered off from the flock above the village. Find them on the slopes and walk up to each one to send it back to the flock.', target: () => nearestStray() },
    { k: 'post', ch: 3, title: 'Lavash for the post', desc: 'The village boys keep watch at the border post on the east edge of Paravakar: sandbags, a watchtower and a flag. Bring them aunt Anahit’s lavash (press E).',
      target: () => W.poi.post, r: 6, hint: 'E — hand over the lavash',
      act: () => { inv.lavash = 0; pickupSnd(); toast('The sentry', '“Lavash! Tell Anahit we kiss her hands. Quiet today: only the dogs barking across the valley.”', 6500); advance(); } },
    { k: 'stone', ch: 3, title: 'The old woman’s stone', desc: 'Paravakar means “the old woman’s stone”. The rock stands on the west side of the village. Go and see it.', target: () => W.poi.stone, arrive: 6,
      done: () => { pickupSnd(); toast('Պառավաքար', 'Seen from the lane, the rock does look like a bent old woman in a shawl.', 6000); advance(); } },
    { k: 'summit', ch: 3, title: 'The mountain above Paravakar', desc: 'Climb the hill above the village to the wooden cross on the top. The marker shows the way; it is a long walk up.', target: () => W.poi.summit, arrive: 6,
      done: () => { doneSnd(); toast('On the summit', 'Paravakar lies below, and beyond it the hills of the border. Somewhere down there the dogs are barking.', 7000); advance(); } },
    { k: 'pback', ch: 3, title: 'Home from Paravakar', desc: 'Aunt Anahit has wrapped the persimmons for grandmother. Take the bus back to Vanadzor from the village bus stop (press E at the shelter).',
      target: () => W.poi.busV, tick: () => { if (reg() === 0 && !busy) { doneSnd(); toast('Home again', 'The persimmons go on the windowsill to ripen, and everyone asks about the village.', 7000); advance(); } } },
    { k: 'aid', ch: 4, title: 'Humanitarian aid', desc: 'Back in the city. Aid boxes are being handed out by list at the Palace of Culture on Hayk Square: one per family. Join the queue at the steps (press E).',
      target: () => W.poi.palace, r: 8, hint: 'E — queue for the aid box',
      act: () => startWait('They are reading the list, building by building…', 4, 1.4, () => { inv.aid = 1; inv.persimmon = 0; pickupSnd(); toast('One aid box', 'Powdered milk, rice, vegetable oil and a packet of candles.'); advance(); }) },
    { k: 'domik', ch: 4, title: 'The domiks', desc: 'Mother says half the box goes to her friend Seda. Her family lost their flat in the earthquake of 1988 and still lives in a domik, a metal hut, in the row beyond the last bridge in the south-west. Find the fire by the huts and press E.',
      target: () => W.poi.domik, r: 8, car: true, hint: 'E — give Seda the aid box',
      act: () => { inv.aid = 0; pickupSnd(); toast('Seda', '“Five winters in this tin box. But come in, come in: the stove is hot and there is tea.”', 6500); advance(); } },
    { k: 'neighbour', ch: 4, title: 'A knock on the door', desc: 'Go home to building 12. The neighbour, Mrs Varduhi, has had a fever for three days and the ambulance has no petrol. Knock on her door (press E).',
      target: () => W.poi.home, r: 6, hint: 'E — knock on Mrs Varduhi’s door',
      act: () => { toast('Mrs Varduhi', '“I can walk, child, I can walk… just slowly.” She cannot. Get her to the hospital.', 5000); advance(); } },
    { k: 'hospital', ch: 4, title: 'To the hospital!', desc: 'Drive Mrs Varduhi to the city hospital (ՀԻՎԱՆԴԱՆՈՑ) on Shirakatsi street, north of the centre, before the clock runs out. The Zhiguli is parked outside.',
      target: () => W.poi.hospital, r: 26, car: true, hint: 'E — help her inside', limit: 95,
      act: () => { removeCousin(); doneSnd(); toast('In good hands', 'The doctor nods: “You came in time.”', 7000); advance(); },
      fail: () => { removeCousin(); beep(160, 0.5, 'sawtooth', 0.12); toast('Too slow', 'A neighbour’s Moskvich took her in the end. Go back to building 12 and try again.', 6000); setQuest(QUESTS.findIndex((x) => x.k === 'neighbour')); } },
    { k: 'nbus', ch: 5, title: 'The bus to Noyemberyan', desc: 'Cousin Gayane has found work as a teacher in Noyemberyan, a border town in the north of Tavush. Take her box of books there. The bus leaves from the village bus stop (press E at the shelter).',
      target: () => W.poi.busS, tick: () => { if (reg() === 2 && !busy) advance(); } },
    { k: 'nschool', ch: 5, title: 'Books for School No. 2', desc: 'Carry the books to School No. 2 on Dprotsakanneri street, uphill from the bus station. Press E at the door.',
      target: () => W.poi.nschool, r: 6, car: true, hint: 'E — hand over the books',
      act: () => { inv.books = 0; pickupSnd(); toast('The headmistress', '“Books! We teach three classes around one stove. Tell Gayane we start on Monday. And could you look in at the post office? The postman is ill.”', 7000); advance(); } },
    { k: 'npost', ch: 5, title: 'The postman is ill', desc: 'Go to the post office (ՓՈՍՏ) on November 29 street, the main street of the town, and ask how you can help (press E).',
      target: () => W.poi.npost, r: 6, car: true, hint: 'E — ask about the letters',
      act: () => { pickupSnd(); toast('The postmistress', '“Five letters from the soldiers at the front. Their mothers have been waiting for three weeks. Take them round, please.”', 6500); advance(); } },
    { k: 'nletters', ch: 5, title: 'Letters from the front', desc: 'Deliver the 5 letters on foot, one to each street. The marker shows the nearest address; the street names are on blue plates.',
      collect: { list: () => W.letters, n: 5, r: 2.6, item: 'letters', mk: letterMesh }, target: () => nearestPick(),
      done: () => { inv.letters = 0; doneSnd(); toast('All five delivered', 'At the last gate a woman reads her letter standing in the snow, then reads it aloud to the whole street.', 7000); advance(); } },
    { k: 'nrace', ch: 5, title: 'The boys at the stadium', desc: 'There is shouting from the town stadium. Go and see what the boys are up to (press E).',
      target: () => W.poi.nstad, r: 7, hint: 'E — talk to the boys',
      act: () => { pickupSnd(); toast('The boys', '“From Paravakar? They say the village boys run like goats. One lap, eight flags. Ready?”', 5000); advance(); } },
    { k: 'nlap', ch: 5, title: 'One lap in the snow', desc: 'Run round the pitch and touch all 8 flags before the time is up. Hold Shift to run.', descT: 'Run round the pitch and touch all 8 flags before the time is up. Push the stick past its edge to run.', limit: 60,
      collect: { list: () => W.nflags, n: 8, r: 2.4, item: 'flags', mk: flagMesh }, target: () => nearestPick(),
      done: () => { inv.flags = 0; doneSnd(); toast('A new record', '“Not bad for someone from the city!” They let you take the first penalty.', 6000); advance(); },
      fail: () => { inv.flags = 0; beep(160, 0.5, 'sawtooth', 0.12); toast('Out of breath', 'The boys are laughing. Talk to them to try again.', 5000); setQuest(QUESTS.findIndex((x) => x.k === 'nrace')); } },
    { k: 'nsargis', ch: 5, title: 'The salty biscuit', desc: 'The feast of Saint Sargis is near. The young eat a salty biscuit and go to bed thirsty: whoever brings water in the dream is the one they will marry. Light a candle at Surb Sargis church, east of the main street (press E at the door).',
      target: () => W.poi.nsargis, r: 6, car: true, hint: 'E — light a candle',
      act: () => startWait('Lighting a candle…', 3, 0.4, () => { inv.flowers = 2; doneSnd(); toast('Surb Sargis', 'An old woman presses a biscuit and two carnations into your hand: “The biscuit is for you. The flowers are for my father, up at the memorial. My legs will not carry me.”', 8000); advance(); }) },
    { k: 'nmem', ch: 5, title: 'Two carnations', desc: 'The memorial to the fallen of 1941–45 stands above the main street, a kilometre to the north. Lay the flowers there (press E).',
      target: () => W.poi.nmem, r: 6, car: true, hint: 'E — lay the flowers',
      act: () => { inv.flowers = 0; inv.jam = 1; doneSnd(); toast('At the memorial', 'The snow is quiet here. On the way down somebody’s grandmother stops you and gives you a jar of fig jam “for the road”.', 7000); advance(); } },
    { k: 'nback', ch: 5, title: 'Back to Paravakar', desc: 'It is getting late. Take the bus back to the village from the Noyemberyan bus station, beside the park (press E at the shelter).',
      target: () => W.poi.busN, tick: () => { if (reg() === 1 && !busy) { inv.jam = 0; doneSnd(); toast('Fig jam and tea', 'The lamp is lit, the kettle sings, and aunt Anahit asks about every street of the town.', 7000); advance(); } } },
    { k: 'free', ch: 6, title: 'Free roam', desc: 'All errands done. Explore Paravakar and Noyemberyan. The buses leave from the bus stops.', target: () => null },
  ];
  { // Vanadzor is gone: only the tasks of Paravakar and Noyemberyan remain
    const gone = new Set(['flour', 'pbus', 'pback']), CH = { 3: 1, 5: 2, 6: 3 };
    for (let i = QUESTS.length - 1; i >= 0; i--) { const q = QUESTS[i]; if (!CH[q.ch] || gone.has(q.k)) QUESTS.splice(i, 1); else q.ch = CH[q.ch]; }
  }
  const OLD_KEYS = ['bread', 'wood', 'kero', 'home', 'water', 'med', 'grandma', 'petrol', 'duc', 'train', 'evening', 'flour', 'aunt', 'sheep', 'summit', 'aid'];
  const NTASK = QUESTS.length - 1;
  let fuel = 0.3, startR = 1, startYaw = null; // a new game begins in Paravakar, at the entrance arch

  /* ---------- save ---------- */
  const SAVE = 'vanadzor93-save';
  function save() {
    try { localStorage.setItem(SAVE, JSON.stringify({ qk: QUESTS[qi].k, inv, tapesGot, season, tod, fuel, v: 2, rg: reg(), marks })); } catch (e) { /* storage off */ }
  }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE) || 'null');
      if (!s) return false;
      const key = s.qk === 'free' && !(s.v >= 2) ? 'nbus' : (['bus', 'parcel', 'fort', 'monastery', 'back'].includes(s.qk) ? 'nbus' : s.qk) || OLD_KEYS[s.qi | 0] || 'bread'; // games finished before Noyemberyan was added go on to it; older saves stored a position in the (shorter) task list
      qi = Math.max(0, QUESTS.findIndex((q) => q.k === key)); Object.assign(inv, s.inv || {}); tapesGot = s.tapesGot || []; marks = (wipeMarks ? [] : s.marks || []).filter((m) => m && isFinite(m.x) && isFinite(m.z)).slice(0, MAXMARK * 2); season = ['winter', 'spring', 'summer', 'autumn'].includes(s.season) ? s.season : 'winter'; tod = s.tod ?? tod; fuel = s.fuel ?? fuel; startR = s.rg === 2 ? 2 : 1;
      return true;
    } catch (e) { return false; }
  }

  /* ---------- audio ---------- */
  const AU = { ctx: null, on: true };
  function initAudio() {
    if (AU.ctx) return;
    try {
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      AU.ctx = ac;
      const master = ac.createGain(); master.gain.value = 0.55; master.connect(ac.destination); AU.master = master;
      const buf = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
      const d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < d.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
      const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500;
      const wg = ac.createGain(); wg.gain.value = 0.3;
      src.connect(lp); lp.connect(wg); wg.connect(master); src.start();
      AU.wind = wg; AU.windF = lp;
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 40;
      const o2 = ac.createOscillator(); o2.type = 'square'; o2.frequency.value = 20;
      const elp = ac.createBiquadFilter(); elp.type = 'lowpass'; elp.frequency.value = 380;
      const eg = ac.createGain(); eg.gain.value = 0;
      o.connect(elp); o2.connect(elp); elp.connect(eg); eg.connect(master); o.start(); o2.start();
      { const sg = ac.createGain(), bp = ac.createBiquadFilter(), ns = ac.createBufferSource(); ns.buffer = buf; ns.loop = true; bp.type = 'bandpass'; bp.frequency.value = 950; bp.Q.value = 2.5; sg.gain.value = 0; ns.connect(bp); bp.connect(sg); sg.connect(master); ns.start(); AU.skidG = sg; } // tyres
      AU.eng = o; AU.eng2 = o2; AU.engG = eg;
      VZ.Radio.init(ac, master);
    } catch (e) { AU.ctx = null; }
  }
  function beep(f, dur, type = 'square', vol = 0.12, delay = 0) {
    if (!AU.ctx || !AU.on) return;
    const ac = AU.ctx, t = ac.currentTime + delay;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(AU.master); o.start(t); o.stop(t + dur + 0.02);
  }
  const honk = () => { beep(392, 0.35, 'square', 0.06); beep(494, 0.35, 'square', 0.05); };
  const pickupSnd = () => { beep(660, 0.12, 'triangle', 0.2); beep(990, 0.18, 'triangle', 0.18, 0.1); };
  const doneSnd = () => { [523, 659, 784, 1046].forEach((f, i) => beep(f, 0.25, 'triangle', 0.18, i * 0.12)); };

  /* ---------- HUD ---------- */
  let toastT = 0;
  function toast(title, sub = '', ms = 3800) {
    $('toast').querySelector('b').textContent = VZ.t(title);
    $('toast').querySelector('span').textContent = VZ.t(sub);
    $('toast').classList.add('on');
    toastT = ms / 1000;
  }
  const fmt = (t) => String(Math.floor(t)).padStart(2, '0') + ':' + String(Math.floor((t % 1) * 60)).padStart(2, '0');
  function nextPower() { return tod < 7 ? 7 : tod < 19 ? 19 : 7; }
  function renderQuest() {
    const q = QUESTS[qi];
    $('qstep').textContent = VZ.t(qi < NTASK ? ['Chapter {0} · Task {1} of {2}', q.ch, qi + 1, NTASK] : 'All tasks done');
    const ttl = VZ.t(q.title);
    $('qtitle').textContent = q.k === 'wood' ? `${ttl} (${inv.wood}/5)` : q.collect ? `${ttl} (${inv[q.collect.item]}/${q.collect.n})` : q.k === 'sheep' && strays.length ? `${ttl} (${strays.filter((s) => s.got).length}/3)` : ttl;
    $('qdesc').textContent = VZ.t((isTouch && q.descT) || q.desc);
    const items = Object.keys(ITEMS).filter((k) => inv[k] > 0);
    $('inv').innerHTML = items.length ? items.map((k) => `<li class="got">${VZ.t(ITEMS[k])}<b>${inv[k]}</b></li>`).join('') : `<li>${VZ.t('Empty hands')}</li>`;
    $('tapes').textContent = VZ.t(['Cassettes {0}/8', tapesGot.length]);
  }
  function setQuest(i) {
    qi = Math.min(i, QUESTS.length - 1);
    enterQuest();
    renderQuest();
    questT = 12;
    save();
  }
  // set up whatever the current task needs in the world (also after loading a save)
  function enterQuest() {
    const q = QUESTS[qi];
    qTimer = q.limit || 0;
    if (q.k === 'wood') spawnLogs();
    if (q.k === 'evening' && !cousin) spawnCousin();
    if (q.k === 'hospital') { removeCousin(); spawnCousin({ coat: '#3a3038', pants: '#2a2a2e', hat: 'scarf', woman: true }); }
    if (q.k === 'sheep') spawnStrays();
    if (q.collect) spawnPicks(q.collect); else clearPicks();
  }
  /* things to gather on foot */
  let picks = [], qTimer = 0;
  function clearPicks() { picks.forEach((p) => scene.remove(p.m)); picks = []; }
  function spawnPicks(cfg) {
    clearPicks(); inv[cfg.item] = 0;
    picks = cfg.list().map((p) => { const m = cfg.mk(); m.position.set(p.x, VZ.ground(p.x, p.z) + 1.25, p.z); scene.add(m); return { m, p, got: false }; });
  }
  function nearestPick() {
    let best = null, bd = 1e9; const o = P.inCar ? C : P;
    for (const s of picks) if (!s.got) { const d = Math.hypot(s.p.x - o.x, s.p.z - o.z); if (d < bd) { bd = d; best = s.p; } }
    return best;
  }
  function fruitMesh() {
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 9), VZ.mat({ color: '#e8742a', roughness: 0.45, emissive: '#7a2a05', emissiveIntensity: 0.6 })); m.scale.y = 0.86; g.add(m);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.03, 6), VZ.col('#5a6a32')); cap.position.y = 0.14; g.add(cap);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeU.map.value, color: 0xffa040, transparent: true, opacity: 0.45, depthWrite: false })); glow.scale.set(1.1, 1.1, 1); g.add(glow);
    return g;
  }

  function glowOn(g, color, s) { const w = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeU.map.value, color, transparent: true, opacity: 0.45, depthWrite: false })); w.scale.set(s, s, 1); g.add(w); return g; }
  function letterMesh() {
    const g = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.03), VZ.mat({ color: '#efe6d0', roughness: 0.8, emissive: '#6a6048', emissiveIntensity: 0.5 })); g.add(m);
    for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.01), VZ.col('#b8473c')); st.position.set(0.22 * s, 0.11, 0.02 * s); g.add(st); }
    return glowOn(g, 0xfff0c0, 1.5);
  }
  function flagMesh() {
    const g = new THREE.Group(), p = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.7, 6), VZ.col('#d8d0c0')); p.position.y = -0.35; g.add(p);
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.36, 0.02), VZ.mat({ color: '#e0402c', roughness: 0.7, emissive: '#7a1808', emissiveIntensity: 0.6 })); f.position.set(0.28, 0.3, 0); g.add(f);
    return glowOn(g, 0xff7050, 1.5);
  }

  /* ---------- quest logic ---------- */
  function spawnLogs() {
    logs.forEach((l) => scene.remove(l.m));
    logs = W.logs.map((p) => {
      const m = logBundle(); m.position.set(p.x, 0, p.z); scene.add(m); return { m, p, got: false };
    });
  }
  function nearestLog() {
    let best = null, bd = 1e9;
    const o = P.inCar ? C : P;
    for (const l of logs) if (!l.got) { const d = Math.hypot(l.p.x - o.x, l.p.z - o.z); if (d < bd) { bd = d; best = l.p; } }
    return best;
  }
  let strays = [];
  function spawnStrays() {
    strays.forEach((s) => scene.remove(s.g));
    strays = W.strays.map((p) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.55, 1.0), VZ.col('#e6e0d2')); body.position.y = 0.6; body.castShadow = true; g.add(body);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, 0.35), VZ.col('#2a2420')); head.position.set(0, 0.75, 0.6); g.add(head);
      for (const [lx, lz] of [[-0.2, -0.35], [0.2, -0.35], [-0.2, 0.35], [0.2, 0.35]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.4, 0.1), VZ.col('#2a2420')); l.position.set(lx, 0.2, lz); g.add(l); }
      g.position.set(p.x, VZ.ground(p.x, p.z), p.z); scene.add(g);
      return { g, p: { x: p.x, z: p.z }, got: false, run: 0 };
    });
  }
  function nearestStray() {
    let best = null, bd = 1e9; const o = P.inCar ? C : P;
    for (const s of strays) if (!s.got) { const d = Math.hypot(s.p.x - o.x, s.p.z - o.z); if (d < bd) { bd = d; best = s.p; } }
    return best;
  }
  function updateStrays(dt) {
    for (const s of strays) {
      if (s.got && s.run > 0) {
        s.run -= dt;
        const dx = W.flock.x - s.g.position.x, dz = W.flock.z - s.g.position.z, d = Math.hypot(dx, dz);
        if (d > 6) { s.g.position.x += (dx / d) * 6 * dt; s.g.position.z += (dz / d) * 6 * dt; s.g.rotation.y = Math.atan2(dx, dz); }
        s.g.position.y = VZ.ground(s.g.position.x, s.g.position.z) + Math.abs(Math.sin(clock.elapsedTime * 12)) * 0.15;
        if (s.run <= 0 || d <= 6) { scene.remove(s.g); s.run = 0; }
      } else if (!s.got) s.g.rotation.y += Math.sin(clock.elapsedTime * 0.5 + s.p.x) * dt * 0.3;
    }
    if (QUESTS[qi].k === 'sheep' && !P.inCar) for (const s of strays) if (!s.got && Math.hypot(s.p.x - P.x, s.p.z - P.z) < 3) {
      s.got = true; s.run = 20; pickupSnd();
      const left = strays.filter((x) => !x.got).length;
      if (!left) { inv.lavash = 1; toast('All three sheep are back', 'The shepherd waves his stick. Aunt Anahit hands you a stack of lavash: “For the boys at the post, while it is warm.”', 6500); advance(); }
      else { toast('Baa!', ['The sheep trots back to the flock. {0} to go.', left]); renderQuest(); }
    }
  }

  function startWait(label, secs, hours, done) {
    busy = { t: 0, secs, hours, done, label };
    $('bar').querySelector('span').textContent = VZ.t(label);
    $('bar').classList.add('on');
  }
  /* ---------- travel between Vanadzor, Paravakar and Noyemberyan ---------- */
  const reg = () => VZ.region(P.inCar ? C.x : P.x), inS = () => reg() === 1, REGION = ['Paravakar', 'Paravakar', 'Noyemberyan'];
  const stopIn = (r) => W.stops.find((s) => VZ.region(s.p.x) === r).p;
  // the stop to walk to when the target is in another region: the right bus from Vanadzor, or the one back to it
  const stopFor = () => stopIn(reg() || 1);
  function travel(to, after) {
    const f = $('fade');
    f.classList.add('on');
    busy = { t: 0, secs: 1e9, hours: 0, done: () => {} };
    setTimeout(() => {
      const dest = stopIn(to || 1);
      const dx = dest.x + (to === 1 ? 4 : 0), dz = dest.z + (to === 1 ? 0 : 3);
      if (P.inCar) { settleCar(); C.y = undefined; C.x = dx + 3; C.z = dz; C.h = to === 1 ? 0 : PI / 2; car.position.set(C.x, VZ.ground(C.x, C.z), C.z); }
      P.x = dx; P.z = dz; P.y = VZ.ground(P.x, P.z);
      hero.g.position.set(P.x, P.y, P.z);
      if (cousin) cousin.p.g.position.set(P.x + 1.5, P.y, P.z + 1.5);
      camera.position.set(P.x, P.y + 6, P.z + 8);
      tod += 3.5; if (tod >= 24) { tod -= 24; dayN++; }
      envDirty = true;
      busy = null;
      setTimeout(() => f.classList.remove('on'), 400);
      if (after) after();
      save();
    }, 1100);
  }
  function ride(to) {
    if (to === 2 && QUESTS[qi].k === 'nbus') inv.books = 1;
    travel(to, () => toast(['Paravakar', 'Paravakar', 'Noyemberyan'][to], ['', 'The bus winds down through the forests of Tavush.', 'Along the border road through the hills of Tavush to Noyemberyan.'][to]));
  }
  function busStopNear() {
    const o = P.inCar ? C : P;
    return W.stops.find((s) => Math.hypot(s.p.x - o.x, s.p.z - o.z) < 9);
  }

  function petrolNear() {
    const o = P.inCar ? C : P, s = W.poi.petrol;
    return fuel < 0.85 && Math.hypot(C.x - s.x, C.z - s.z) < 14 && Math.hypot(s.x - o.x, s.z - o.z) < 9;
  }
  function questNear() {
    const q = QUESTS[qi];
    if (!q.act || (P.inCar && !q.car)) return null;
    const t = q.target(), o = P.inCar ? C : P;
    return t && Math.hypot(t.x - o.x, t.z - o.z) < q.r ? q : null;
  }
  function action() {
    if (busy || !started) return;
    const q = questNear();
    if (q) { if (P.inCar && Math.abs(C.v) > 2) { toast('Stop the car first', ''); return; } C.v = 0; q.act(); return; }
    if (petrolNear()) {
      if (P.inCar && Math.abs(C.v) > 2) { toast('Stop the car first', ''); return; }
      C.v = 0; startWait('Pouring petrol from jars through a funnel…', 2.5, 0.3, () => { fuel = 1; pickupSnd(); toast('The tank is full', 'It costs half of father’s salary.'); save(); });
      return;
    }
    if (carFirst()) { enterCar(carFirst()); return; }
    if (!P.inCar && busStopNear()) { // in a car E always means getting out; the map button takes the car along
      ride(busStopNear().to);
      return;
    }
    if (P.inCar) { exitCar(); return; }
    if (carNear()) enterCar(carNear());
  }
  /* cousin Gayane follows you on foot after the train */
  function spawnCousin(look) {
    if (cousin) return;
    const p = VZ.makePerson(look || { coat: '#7a2a3a', pants: '#2a2a40', hat: 'scarf' });
    const o = P.inCar ? C : P;
    p.g.position.set(o.x + 1.5, VZ.ground(o.x + 1.5, o.z), o.z + 1.5); scene.add(p.g);
    cousin = { p, ph: 0 };
  }
  function removeCousin() { if (cousin) { scene.remove(cousin.p.g); cousin = null; } }
  function updateCousin(dt) {
    if (!cousin) return;
    const g = cousin.p.g;
    g.visible = !P.inCar;
    if (P.inCar) { g.position.set(C.x, VZ.ground(C.x, C.z), C.z); return; }
    const dx = P.x - g.position.x, dz = P.z - g.position.z, d = Math.hypot(dx, dz);
    let sp = 0;
    if (d > 2.2) {
      sp = Math.min(9, (d - 2.2) * 2.5);
      const o = { x: g.position.x + (dx / d) * sp * dt, z: g.position.z + (dz / d) * sp * dt };
      collide(o, 0.35);
      g.position.x = o.x; g.position.z = o.z;
      g.rotation.y = angLerp(g.rotation.y, Math.atan2(dx, dz), dt * 8);
    }
    if (d > 40) { g.position.x = P.x - Math.sin(P.face) * 2; g.position.z = P.z - Math.cos(P.face) * 2; }
    g.position.y = VZ.ground(g.position.x, g.position.z);
    cousin.ph += dt * sp * 1.7;
    VZ.poseWalk(cousin.p, cousin.ph, sp > 0.3 ? 0.55 : 0);
  }
  let radioUsed = false;
  /* cars to borrow: one near each important place, in every town. The one last driven is `car` / `C`. */
  const fleet = [];
  function setupFleet() {
    const arrow = new THREE.ConeGeometry(0.28, 0.55, 4).rotateX(PI), am = new THREE.MeshBasicMaterial({ color: 0xffcf6b, transparent: true, opacity: 0.9 });
    const add = (m, c, name) => { const a = new THREE.Mesh(arrow, am); a.position.y = 2.7;
      const u = m.userData, b = new THREE.Group(), keep = new Set([...u.wheels, ...u.steer, spot, spot.target]); // the body rocks on its springs, the wheels stay on the road
      for (const q of [...m.children]) if (!keep.has(q)) b.add(q); m.add(b, a); u.body = b; fleet.push({ m, C: c, name, a }); };
    add(car, C, 'Zhiguli 2106');
    const segs = []; for (const p of W.paths) for (let i = 0; i < p.pts.length; i++) { const a = p.pts[i], b = p.pts[(i + 1) % p.pts.length]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 900) segs.push([a[0], a[1], b[0], b[1]]); }
    const toRoad = (x, z, near) => { let best = 1e9, h = 0; for (const [ax, az, bx, bz] of near) { const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < best) { best = d; h = Math.atan2(dx, dz); } } return [best, h]; };
    for (const [k, type, color, name] of [['busN', 'niva', '#a02a20', 'Niva'], ['nschool', 'vaz2101', '#7fa2b8', 'Zhiguli 2101'], ['nhosp', 'volga', '#2c3c62', 'Volga'], ['busS', 'niva', '#4f6b48', 'Niva'], ['post', 'uaz', '#5b7a52', 'UAZ'], ['aunt', 'vaz2101', '#a02a20', 'Zhiguli 2101'], ['station', 'vaz2107', '#e8e2d0', 'Zhiguli 2107']]) {
      const p = W.poi[k]; if (!p) continue;
      const near = segs.filter((s) => Math.min(Math.hypot(s[0] - p.x, s[1] - p.z), Math.hypot(s[2] - p.x, s[3] - p.z)) < 500);
      let best = null;
      for (let r = 10; r < 75; r += 3) for (let a = 0; a < 24; a++) { // free, level ground beside the road and clear of the bus stop
        const x = p.x + Math.cos((a * PI) / 12) * r, z = p.z + Math.sin((a * PI) / 12) * r, [rd, h0] = near.length ? toRoad(x, z, near) : [8, 0];
        if (rd < 5.5 || collide({ x, z }, 3) || W.stops.some((s) => Math.hypot(s.p.x - x, s.p.z - z) < 13) || fleet.some((f) => Math.hypot(f.C.x - x, f.C.z - z) < 8)) continue;
        const h = [h0, h0 + PI].find((q) => [4, 7, 10, 13, 16, 19].every((d) => !collide({ x: x + Math.sin(q) * d, z: z + Math.cos(q) * d }, 1.4))); if (h === undefined) continue; // room to drive off
        const ys = [[2, 0], [-2, 0], [0, 2], [0, -2]].map(([i, j]) => VZ.ground(x + i, z + j)), slope = Math.max(...ys) - Math.min(...ys), score = r + Math.min(60, rd - 5.5) * 1.5 + slope * 25;
        if (!best || score < best.score) best = { score, x, z, h };
      }
      if (!best) continue;
      const m = VZ.makeCar(type, color, true, { steer: true, driver: true }), c = { x: best.x, z: best.z, h: best.h, v: 0, steer: 0 }, sx = Math.sin(c.h) * 1.3, sz = Math.cos(c.h) * 1.3;
      if (m.userData.driver) m.userData.driver.g.visible = false; m.userData.detail = null; // the distance detail would put the driver back
      m.rotation.order = 'YXZ'; m.position.set(c.x, VZ.ground(c.x, c.z), c.z); m.rotation.set(-Math.atan2(VZ.ground(c.x + sx, c.z + sz) - VZ.ground(c.x - sx, c.z - sz), 2.6), c.h, 0);
      scene.add(m); VZ.lod.push({ o: m, d: 450 }); add(m, c, name);
    }
  }
  const carDist = (f) => Math.hypot(f.C.x - P.x, f.C.z - P.z);
  function carNear() { const f = fleet.reduce((a, b) => (carDist(b) < carDist(a) ? b : a)); return carDist(f) < 4.5 ? f : null; }
  // on foot, right beside a car at a bus stop: E means the car
  function carFirst() { const f = !P.inCar && carNear(), s = f && busStopNear(); return s && carDist(f) < Math.hypot(s.p.x - P.x, s.p.z - P.z) ? f : null; }
  const driver = (on) => { if (car.userData.driver) car.userData.driver.g.visible = on; for (const f of fleet) f.a.visible = !(on && f.m === car); };
  function drawCars(g, PX, PZ, s, S) {
    for (const f of fleet) {
      if (P.inCar && f.C === C) continue; const x = PX(f.C.x), y = PZ(f.C.z); if (x < 0 || y < 0 || x > S || y > S) continue;
      g.fillStyle = '#1d1a17'; g.fillRect(x - s - 1, y - s * 0.6 - 1, s * 2 + 2, s * 1.2 + 2); g.fillStyle = '#ffc233'; g.fillRect(x - s, y - s * 0.6, s * 2, s * 1.2); g.fillStyle = '#1d1a17'; g.fillRect(x - s * 0.4, y - s * 0.6, s * 0.8, s * 1.2);
    }
  }
  function enterCar(f) {
    if (f.m !== car) { car = f.m; C = f.C; car.add(spot, spot.target); } // the headlights go with the driver
    releaseStick(); settleCar(); P.inCar = true; hero.g.visible = false; driver(true);
    toast(f.name, isTouch ? 'Forward and reverse on the right, the steering wheel on the left.' : 'W/S drive · A/D steer · Space handbrake · R radio · E get out', 3000);
    VZ.Radio.setCar(true);
    if (!radioUsed) { radioUsed = true; VZ.Radio.turnOn(); }
    $('radio').classList.add('on');
  }
  function exitCar() {
    if (Math.abs(C.v) > 3) { toast('Slow down first', ''); return; }
    const lx = C.x + Math.cos(C.h) * 1.8, lz = C.z - Math.sin(C.h) * 1.8;
    P.x = lx; P.z = lz; collide(P, 0.4); P.y = VZ.ground(P.x, P.z);
    releaseStick(); P.inCar = false; hero.g.visible = !firstPerson; settleCar(); if (car.userData.body) car.userData.body.rotation.set(0, 0, 0); driver(false);
    VZ.Radio.setCar(false);
    $('radio').classList.remove('on');
  }
  function questTick() {
    const q = QUESTS[qi];
    const o = P.inCar ? C : P;
    if (q.k === 'wood' && !P.inCar) {
      for (const l of logs) if (!l.got && Math.hypot(l.p.x - P.x, l.p.z - P.z) < 1.6) {
        l.got = true; scene.remove(l.m); inv.wood++; pickupSnd();
        if (inv.wood >= 5) { toast('Five bundles of firewood', 'Heavy, but it will keep the stove going.'); logs.forEach((x) => scene.remove(x.m)); advance(); }
        else renderQuest();
      }
    }
    if (q.collect && !P.inCar) for (const s of picks) if (!s.got && Math.hypot(s.p.x - P.x, s.p.z - P.z) < q.collect.r) {
      s.got = true; scene.remove(s.m); inv[q.collect.item]++; pickupSnd();
      if (inv[q.collect.item] >= q.collect.n) { clearPicks(); q.done(); return; }
      renderQuest();
    }
    if (q.tick) { q.tick(); if (QUESTS[qi] !== q) return; }
    const at = q.arrive && q.target();
    if (at && !busy && Math.hypot(at.x - o.x, at.z - o.z) < q.arrive) {
      if (P.inCar) { if (Math.abs(C.v) < 2) { exitCar(); } else return; }
      if (q.k === 'evening' && cousin && Math.hypot(cousin.p.g.position.x - P.x, cousin.p.g.position.z - P.z) > 8) return;
      q.done();
    }
    for (const t of tapes) if (!t.got && Math.hypot(t.p.x - o.x, t.p.z - o.z) < 2) {
      t.got = true; scene.remove(t.m); tapesGot.push(t.i); pickupSnd();
      toast(['Cassette {0}/8', tapesGot.length], pick(['Bootleg mix — Armenian estrada', 'Russian rock, copied ten times', 'Charles Aznavour, side B', 'Modern Talking, hand-written label', 'Kino — Gruppa krovi', 'Arthur Meschian, live']));
      renderQuest(); save();
      if (tapesGot.length === 8) setTimeout(() => toast('All 8 cassettes found', 'The whole courtyard will hear these.'), 2600);
    }
  }

  /* ---------- input ---------- */
  const keys = {};
  const joy = { x: 0, y: 0, active: false };
  let touchRun = false, touchJump = false;
  addEventListener('keydown', (e) => {
    if (e.repeat) { keys[e.code] = true; return; }
    keys[e.code] = true;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (!started) return;
    if (viewer) { // in view mode only the keys that change what is seen
      if (e.code === 'KeyK' || e.code === 'Escape') toggleViewer(false);
      else if (e.code === 'KeyT') fast = !fast; else if (e.code === 'KeyO') changeSeason(); else if (e.code === 'KeyP') changeQuality(); else if (e.code === 'KeyG') VZ.setLang(VZ.getLang() === 'hy' ? 'en' : 'hy'); else if (e.code === 'KeyN') changeSound(); else if (e.code === 'KeyL') toggleMouseLock();
      return;
    }
    switch (e.code) {
      case 'KeyK': toggleViewer(true); break;
      case 'KeyE': case 'KeyF': action(); break;
      case 'KeyM': toggleMap(); break;
      case 'KeyB': { const o = P.inCar ? C : P; addNote(o.x, o.z, [-Math.sin(yaw), -Math.cos(yaw)]); break; }
      case 'Equal': case 'NumpadAdd': if ($('bigmap').classList.contains('on')) mapZoom(1.5); break;
      case 'Minus': case 'NumpadSubtract': if ($('bigmap').classList.contains('on')) mapZoom(1 / 1.5); break;
      case 'KeyT': fast = !fast; toast(fast ? 'Time ×20' : 'Normal time', ''); break;
      case 'KeyP': changeQuality(); toast(['Graphics: {0}', QUAL[quality].name], 'Press P to change'); break;
      case 'KeyO': changeSeason(); toast(SNAME[season], ''); break;
      case 'KeyV': changeView(); break;
      case 'KeyG': VZ.setLang(VZ.getLang() === 'hy' ? 'en' : 'hy'); break;
      case 'KeyN': changeSound(); toast(AU.on ? 'Sound on' : 'Sound off', ''); break;
      case 'KeyH': if (P.inCar) honk(); break;
      case 'KeyR': if (P.inCar) VZ.Radio.toggle(); break;
      case 'BracketRight': case 'Period': if (P.inCar) VZ.Radio.next(); break;
      case 'BracketLeft': case 'Comma': if (P.inCar) VZ.Radio.prev(); break;
      case 'Escape': if (!document.pointerLockElement && performance.now() - unlockedAt > 400) togglePause(); break;
      case 'KeyL': toggleMouseLock(); break;
    }
  });
  addEventListener('keyup', (e) => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

  const cvs = renderer.domElement;
  let dragging = false, lockedOnce = false;
  function look(dx, dy) {
    yaw -= dx * 0.0026 * CAM.sens;
    pitch = clamp(pitch + dy * 0.0022 * CAM.sens, viewer ? 0.03 : firstPerson ? -1.2 : -0.25, viewer ? 1.53 : firstPerson ? 1.2 : 1.25);
    lastMouse = clock.elapsedTime;
  }
  // Mouse stays free: hold the left button and drag to look. L captures it, Esc frees it.
  function toggleMouseLock() {
    if (isTouch) return;
    if (document.pointerLockElement === cvs) { document.exitPointerLock(); return; }
    try { const p = cvs.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* drag to look */ }
  }
  cvs.addEventListener('mousedown', (e) => { if (e.button === 0) { dragging = true; cvs.classList.add('dragging'); } });
  addEventListener('mouseup', () => { dragging = false; cvs.classList.remove('dragging'); });
  addEventListener('mousemove', (e) => {
    if (!started || paused) return;
    if (viewer && document.pointerLockElement !== cvs) { if (e.buttons & 2 || (e.buttons & 1 && e.shiftKey)) look(e.movementX * 1.4, e.movementY * 1.4); else if (e.buttons & 1) viewPan(e.movementX, e.movementY, innerHeight); return; }
    if (document.pointerLockElement === cvs) look(e.movementX, e.movementY);
    else if (dragging && (e.buttons & 1)) look(e.movementX * 1.4, e.movementY * 1.4);
    else if (dragging) { dragging = false; cvs.classList.remove('dragging'); }
  });
  const zoomBy = (k) => { if (viewer) viewer.dist = clamp(viewer.dist * k, VMIN, VMAX); else camDist = clamp(camDist * k, ZMIN, ZMAX); };
  cvs.addEventListener('wheel', (e) => { zoomBy(e.deltaY > 0 ? (viewer ? 1.18 : 1.1) : 1 / (viewer ? 1.18 : 1.1)); if (!viewer) saveCam(); e.preventDefault(); }, { passive: false });
  cvs.addEventListener('contextmenu', (e) => { if (viewer) e.preventDefault(); });
  function viewPan(dx, dy, h) { // drag the ground like a map: the spot under the finger stays under it
    const k = (2 * viewer.dist * Math.tan((camera.fov * PI) / 360)) / Math.max(200, h), ky = k / Math.max(0.35, Math.sin(pitch)); dy *= ky / k;
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    viewer.x -= (cs * dx + sn * dy) * k; viewer.z -= (-sn * dx + cs * dy) * k;
  }
  let unlockedAt = -9;
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === cvs) { lockedOnce = true; toast('Mouse captured', 'Press Esc or L to free the mouse', 2500); }
    else if (started && lockedOnce) { unlockedAt = performance.now(); toast('Mouse free', 'Hold the left button and drag to look', 2500); }
  });

  /* touch controls: the left thumb walks (the stick appears where it lands), the right thumb looks, two fingers zoom */
  let releaseStick = () => {}; // let go of the stick or wheel when getting in or out
  let questPin = false, questT = 0; // the task text is open on a phone: pinned by a tap, or for a few seconds after it changes
  if (isTouch) {
    const SC = VZ.screen, jy = $('joy'), knob = $('knob'), wheel = $('wheel'), eyes = new Map();
    // in the car the left thumb turns a steering wheel instead: it follows the finger round and springs back when let go
    let wheeling = false, wa = 0, wp = [0, 0];
    const FULL = 110; // degrees of wheel for full lock
    const wheelTo = (x, y) => {
      const r = SC.rect(wheel), R = r.width / 2, cx = r.left + R, cy = r.top + R, px = wp[0] - cx, py = wp[1] - cy, qx = x - cx, qy = y - cy;
      let d = (Math.atan2(qy, qx) - Math.atan2(py, px)) * (180 / PI); if (d > 180) d -= 360; else if (d < -180) d += 360;
      if (Math.min(Math.hypot(px, py), Math.hypot(qx, qy)) < R * 0.4) d = ((x - wp[0]) / R) * 70; // near the hub an angle means nothing: slide sideways
      wa = clamp(wa + d, -FULL - 20, FULL + 20); wp = [x, y]; joy.x = clamp(wa / FULL, -1, 1); joy.y = 0;
      wheel.firstElementChild.style.transform = `rotate(${wa}deg)`;
    };
    let jid = null, jc = [0, 0], pinch = 0, twist = null;
    const stickAt = (x, y) => { jy.style.left = x + 'px'; jy.style.top = y + 'px'; jy.style.bottom = 'auto'; };
    const stickHome = () => { jid = null; joy.x = joy.y = 0; joy.active = touchRun = false; knob.style.transform = jy.style.left = jy.style.top = jy.style.bottom = ''; jy.classList.remove('held', 'run'); wheeling = false; wa = 0; wheel.firstElementChild.style.transform = ''; wheel.classList.remove('held'); };
    releaseStick = stickHome;
    const stickTo = (x, y) => {
      const R = jy.offsetWidth / 2; let dx = (x - jc[0]) / R, dy = (y - jc[1]) / R; const l = Math.hypot(dx, dy);
      touchRun = !P.inCar && l > 1.12; jy.classList.toggle('run', touchRun);
      if (l > 1) { dx /= l; dy /= l; }
      joy.x = l < 0.12 ? 0 : dx; joy.y = l < 0.12 ? 0 : -dy;
      knob.style.transform = `translate(${dx * R * 0.62}px,${dy * R * 0.62}px)`;
    };
    $('joyzone').addEventListener('touchstart', (e) => {
      if (e.cancelable) e.preventDefault(); if (jid !== null) return;
      const t = e.changedTouches[0], z = SC.rect($('joyzone')), R = jy.offsetWidth / 2, [x, y] = SC.pt(t.clientX, t.clientY);
      if (P.inCar && !viewer) { jid = t.identifier; wheeling = joy.active = true; wp = [x, y]; wheel.classList.add('held'); return; }
      jid = t.identifier; jc = [Math.max(R + 6, x), clamp(y, z.top + R * 0.6, SC.h - R - 6)]; stickAt(jc[0] - R, jc[1] - R);
      joy.active = true; jy.classList.add('held'); stickTo(x, y);
    }, { passive: false });
    cvs.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); for (const t of e.changedTouches) eyes.set(t.identifier, SC.pt(t.clientX, t.clientY)); pinch = 0; twist = null; }, { passive: false });
    addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        const [x, y] = SC.pt(t.clientX, t.clientY), p = eyes.get(t.identifier);
        if (t.identifier === jid) { if (wheeling) wheelTo(x, y); else stickTo(x, y); }
        else if (p) { if (eyes.size === 1 && started && !paused) { if (viewer) viewPan(x - p[0], y - p[1], SC.h); else look((x - p[0]) * 2.2, (y - p[1]) * 2.2); } p[0] = x; p[1] = y; }
      }
      if (eyes.size === 2) { const [m, n] = [...eyes.values()], d = Math.hypot(m[0] - n[0], m[1] - n[1]); if (pinch) zoomBy(pinch / d); pinch = d; const a = Math.atan2(n[1] - m[1], n[0] - m[0]); if (viewer && twist !== null) { let da = a - twist; if (da > PI) da -= 2 * PI; else if (da < -PI) da += 2 * PI; yaw += da; } twist = a; }
    }, { passive: true });
    const lift = (e) => { for (const t of e.changedTouches) { if (t.identifier === jid) stickHome(); eyes.delete(t.identifier); pinch = 0; twist = null; } };
    addEventListener('touchend', lift); addEventListener('touchcancel', lift);
    const hold = (id, on, off) => {
      const b = $(id), up = (e) => { if (e.cancelable) e.preventDefault(); b.classList.remove('down'); if (off) off(); };
      b.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); b.classList.add('down'); on(); }, { passive: false });
      b.addEventListener('touchend', up); b.addEventListener('touchcancel', up);
    };
    hold('tE', () => action()); hold('tJump', () => { touchJump = true; }, () => { touchJump = false; });
    hold('tGas', () => { keys.KeyW = true; }, () => { keys.KeyW = false; }); hold('tBrake', () => { keys.KeyS = true; }, () => { keys.KeyS = false; });
    hold('tZin', () => { zoomDir = -1; }, () => { zoomDir = 0; if (!viewer) saveCam(); }); hold('tZout', () => { zoomDir = 1; }, () => { zoomDir = 0; if (!viewer) saveCam(); });
    hold('tHorn', () => honk()); hold('tHand', () => { keys.Space = true; }, () => { keys.Space = false; });
    const tap = (id, f) => $(id).addEventListener('click', (e) => { e.stopPropagation(); f(); });
    tap('tRadio', () => { if (P.inCar) radioUI(!$('radio').classList.contains('show')); });
    tap('tMenu', () => togglePause(true)); tap('mini', () => toggleMap()); tap('hint', () => action());
    tap('quest', () => { radioUI(false); const open = $('quest').classList.contains('open'); questPin = !open; questT = 0; $('quest').classList.toggle('open', !open); });
    tap('status', () => $('status').classList.toggle('open'));
    // leaving the app: let go of everything and stop the clock
    document.addEventListener('visibilitychange', () => { if (!document.hidden) return; stickHome(); eyes.clear(); touchJump = false; for (const k in keys) keys[k] = false; document.querySelectorAll('#touch .down').forEach((b) => b.classList.remove('down')); if (started) togglePause(true); });
  }
  function radioUI(on) { $('radio').classList.toggle('show', on); $('tRadio').classList.toggle('lit', on); $('hud').classList.toggle('radio', on); }
  function touchTick() {
    if (!P.inCar && $('hud').classList.contains('radio')) radioUI(false);
    $('quest').classList.toggle('open', toastT <= 0 && (questPin || questT > 0) && !$('hud').classList.contains('radio'));
    $('touch').classList.toggle('car', P.inCar); $('hud').classList.toggle('car', P.inCar);
    $('tE').querySelector('span').textContent = VZ.t(P.inCar ? 'Get out' : 'Use'); $('tE').classList.toggle('lit', $('hint').classList.contains('on'));
  }

  /* settings in the pause menu: the same things the keys do, for phones and for those who do not read key lists */
  const changeQuality = () => setQuality(QORDER[(QORDER.indexOf(quality) + 1) % QORDER.length], true);
  const SEASONS = ['winter', 'spring', 'summer', 'autumn'], SNAME = { winter: 'Winter', spring: 'Spring', summer: 'Summer', autumn: 'Autumn' }, SDATE = { winter: '{0} · January 1993 · day {1}', spring: '{0} · April 1993 · day {1}', summer: '{0} · July 1993 · day {1}', autumn: '{0} · October 1993 · day {1}' };
  const changeSeason = () => { season = SEASONS[(SEASONS.indexOf(season) + 1) % 4]; applySeason(); save(); };
  const changeView = () => { firstPerson = !firstPerson; hero.g.visible = !firstPerson && !P.inCar; };
  function toggleViewer(on) {
    if (on === !!viewer || (on && busy)) return;
    releaseStick(); for (const k in keys) keys[k] = false; zoomDir = 0;
    if (on) { const o = P.inCar ? C : P; viewer = { x: o.x, z: o.z, y: null, dist: 160 }; pitch = 1.05; if (AU.engG) AU.engG.gain.value = 0; if (AU.skidG) AU.skidG.gain.value = 0; }
    else { viewer = null; pitch = P.inCar ? CAM.tilt : 0.35; }
    document.body.classList.toggle('viewer', !!viewer); paintViewbar();
  }
  // a click or tap in view mode works like a tap on the big map, on the ground under it
  const vray = new THREE.Raycaster();
  function viewTap(cx, cy) {
    const [x, y] = VZ.screen.pt(cx, cy); vray.setFromCamera({ x: (x / VZ.screen.w) * 2 - 1, y: -((y / VZ.screen.h) * 2 - 1) }, camera);
    const o = vray.ray.origin, d = vray.ray.direction, under = (t) => o.y + d.y * t <= VZ.ground(o.x + d.x * t, o.z + d.z * t);
    let a = 0, b = 0; for (let t = 1; t < 6000; t += Math.max(1, t * 0.01)) { if (under(t)) { b = t; break; } a = t; } if (!b) return;
    for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (under(m)) b = m; else a = m; }
    toggleMark(o.x + d.x * b, o.z + d.z * b, Math.max(2, viewer.dist * 0.04));
  }
  {
    let down = null;
    cvs.addEventListener('mousedown', (e) => { down = viewer && e.button === 0 && !e.shiftKey ? [e.clientX, e.clientY] : null; });
    addEventListener('mouseup', (e) => { if (down && viewer && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) viewTap(e.clientX, e.clientY); down = null; });
    let tdown = null;
    cvs.addEventListener('touchstart', (e) => { tdown = viewer && e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY, performance.now()] : null; }, { passive: true });
    cvs.addEventListener('touchmove', (e) => { if (tdown && (e.touches.length > 1 || Math.hypot(e.touches[0].clientX - tdown[0], e.touches[0].clientY - tdown[1]) > 10)) tdown = null; }, { passive: true });
    cvs.addEventListener('touchend', (e) => { const t = e.changedTouches[0]; if (tdown && viewer && performance.now() - tdown[2] < 450 && Math.hypot(t.clientX - tdown[0], t.clientY - tdown[1]) < 10) viewTap(t.clientX, t.clientY); tdown = null; });
  }
  function paintViewbar() { $('viewtxt').textContent = VZ.t(isTouch ? 'View mode · one finger moves the town, two fingers zoom and turn, the left thumb turns and tilts' : 'View mode · drag to move the town · right-drag to turn and tilt · wheel zooms · WASD move · Q/E turn · K or Esc to leave'); $('viewExit').textContent = VZ.t('Leave view mode'); }
  $('viewExit').addEventListener('click', (e) => { e.stopPropagation(); toggleViewer(false); });
  const changeSound = () => { AU.on = !AU.on; if (AU.master) AU.master.gain.value = AU.on ? 0.55 : 0; };
  const OPTS = [
    [() => ['Graphics: {0}', QUAL[quality].name], changeQuality], [() => SNAME[season], changeSeason], [() => (AU.on ? 'Sound on' : 'Sound off'), changeSound],
    [() => 'View mode: look at the town from above', () => { togglePause(false); toggleViewer(true); }],
    [() => (firstPerson ? 'First-person view' : 'Third-person view'), changeView], [() => (fast ? 'Time ×20' : 'Normal time'), () => { fast = !fast; }],
  ];
  if (VZ.screen.canFull) { OPTS.push([() => (VZ.screen.isFull() ? 'Leave full screen' : 'Full screen'), () => (VZ.screen.isFull() ? VZ.screen.leave() : VZ.screen.full())]); for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, () => paintOpts()); }
  const optB = OPTS.map(([, f]) => { const b = document.createElement('button'); b.addEventListener('click', () => { f(); paintOpts(); }); $('opts').append(b); return b; });
  const CAMROWS = [ // label, less, more
    [() => ['Camera distance: {0} m', camDist.toFixed(1)], () => { camDist = clamp(camDist / 1.15, ZMIN, ZMAX); }, () => { camDist = clamp(camDist * 1.15, ZMIN, ZMAX); }],
    [() => ['Camera height in the car: {0}°', Math.round((CAM.tilt * 180) / PI)], () => { CAM.tilt = clamp(CAM.tilt - 0.05, 0.05, 1.1); }, () => { CAM.tilt = clamp(CAM.tilt + 0.05, 0.05, 1.1); }],
    [() => ['Field of view: {0}°', CAM.fov], () => { CAM.fov = clamp(CAM.fov - 5, 40, 90); }, () => { CAM.fov = clamp(CAM.fov + 5, 40, 90); }],
    [() => ['Look speed: {0}%', Math.round(CAM.sens * 100)], () => { CAM.sens = clamp(Math.round((CAM.sens - 0.1) * 10) / 10, 0.3, 3); }, () => { CAM.sens = clamp(Math.round((CAM.sens + 0.1) * 10) / 10, 0.3, 3); }],
  ];
  const camL = CAMROWS.map(([, less, more]) => {
    const row = document.createElement('div'), a = document.createElement('button'), l = document.createElement('span'), b = document.createElement('button');
    a.textContent = '−'; b.textContent = '+'; row.append(a, l, b); $('camopts').append(row);
    a.addEventListener('click', () => { less(); saveCam(); paintOpts(); }); b.addEventListener('click', () => { more(); saveCam(); paintOpts(); }); return l;
  });
  const camB = [[() => (CAM.follow ? 'Car camera: follows the car' : 'Car camera: free'), () => { CAM.follow = !CAM.follow; }], [() => 'Reset camera', () => { Object.assign(CAM, CAM0); camDist = 7; }]].map(([l, f]) => {
    const b = document.createElement('button'); b.addEventListener('click', () => { f(); saveCam(); paintOpts(); }); $('camopts').append(b); return [b, l];
  });
  function paintOpts() { paintViewbar(); OPTS.forEach(([l], i) => { optB[i].textContent = VZ.t(l()); }); CAMROWS.forEach(([l], i) => { camL[i].textContent = VZ.t(l()); }); camB.forEach(([b, l]) => { b.textContent = VZ.t(l()); }); }

  function togglePause(force) {
    if (!started) return;
    paused = force ?? !paused;
    if (paused && document.pointerLockElement) document.exitPointerLock();
    $('pause').classList.toggle('on', paused); armed = false; $('restart').textContent = VZ.t('New game'); paintOpts();
  }
  $('resume').addEventListener('click', () => {
    if (isTouch) VZ.screen.full(); // a phone leaves full screen whenever the app is switched
    togglePause(false);
  });
  let armed = false; // a new game wipes the saved one, so it takes two presses
  $('restart').addEventListener('click', () => {
    if (!armed) { armed = true; $('restart').textContent = VZ.t('Erase the saved game? Press again'); return; }
    try { localStorage.removeItem(SAVE); } catch (e) { /* ignore */ }
    location.reload();
  });

  /* ---------- big map ---------- */
  let mapR = null; // the town chosen on the map; null: the one the player is in
  const mreg = () => mapR ?? reg();
  const BUS = ['', 'Paravakar: press “Go by bus”, or walk to the green ring at the Noyemberyan bus station.', 'Noyemberyan: press “Go by bus”, or walk to the green ring at the village bus stop.'];
  const mapCap = () => VZ.t(mreg() !== reg() ? BUS[mreg()] : [isTouch ? '{0}, 1993 · pinch to zoom, drag to move, tap to mark' : '{0}, 1993 · wheel zooms, drag moves, click sets or removes a mark · M closes', ['Vanadzor', 'Paravakar (Tavush)', 'Noyemberyan (Tavush)'][reg()]]);
  function toggleMap() {
    const on = !$('bigmap').classList.contains('on');
    $('bigmap').classList.toggle('on', on);
    if (on && document.pointerLockElement) document.exitPointerLock();
    if (on) { mapR = null; MV.rg = -1; paintTabs(); drawBigMap(); $('mapcap').textContent = mapCap(); }
  }
  $('bigmap').addEventListener('click', (e) => { if (e.target === $('bigmap')) toggleMap(); });
  /* the big map can be zoomed and dragged; clicking it drops a mark that also shows on the minimap and as a blue beam in the world */
  const MV = { zoom: 1, cx: 0, cz: 0, rg: -1 }, MAXMARK = 6;
  let marks = [];
  function mapView() {
    const ri = mreg(), rg = W.regions[ri], half = rg.half || 800;
    if (MV.rg !== ri) { MV.rg = ri; MV.zoom = 1; MV.cx = rg.cx; MV.cz = rg.cz; }
    const span = (ri ? 2 * half : 1560) / MV.zoom, lim = half - span / 2;
    MV.cx = clamp(MV.cx, rg.cx - lim, rg.cx + lim); MV.cz = clamp(MV.cz, rg.cz - lim, rg.cz + lim);
    return { rg, span, x0: MV.cx - span / 2, z0: MV.cz - span / 2 };
  }
  function mapZoom(f, wx = MV.cx, wz = MV.cz) {
    const nz = clamp(MV.zoom * f, 1, mreg() ? 8 : 5), k = MV.zoom / nz;
    MV.cx = wx + (MV.cx - wx) * k; MV.cz = wz + (MV.cz - wz) * k; MV.zoom = nz; drawBigMap();
  }
  /* notes: numbered red points the player leaves to say "change something here"; they stay until deleted */
  let notes = [], tapMode = 'mark', mapLayer = 'full'; const NOTES = 'vanadzor93-notes', MAXNOTE = 60;
  try { notes = (JSON.parse(localStorage.getItem(NOTES)) || []).filter((m) => m && isFinite(m.x) && isFinite(m.z)).slice(0, MAXNOTE); } catch (e) { /* none */ }
  const saveNotes = () => { try { localStorage.setItem(NOTES, JSON.stringify(notes)); } catch (e) { /* storage off */ } };
  let wipeMarks = false; try { if (!localStorage.getItem('vanadzor93-wipe1')) { wipeMarks = true; notes = []; saveNotes(); localStorage.setItem('vanadzor93-wipe1', '1'); } } catch (e) { /* storage off */ } // asked for once: the old notes and map marks are cleared
  // a road under a tap: the nearest piece of road in the map data, in the region's own coordinates
  const roadNear = (rg, x, z) => { let best = null; (rg.roads || []).forEach((r, i) => { for (let j = 0; j + 1 < r.pts.length; j++) { const [a, b] = [r.pts[j], r.pts[j + 1]], ex = b[0] - a[0], ez = b[1] - a[1], L2 = ex * ex + ez * ez; if (L2 < 0.5) continue; const t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / L2, 0, 1), px = a[0] + ex * t, pz = a[1] + ez * t, d = Math.hypot(x - px, z - pz); if (!best || d < best.d) best = { i, r, d, px, pz, ux: ex / Math.sqrt(L2), uz: ez / Math.sqrt(L2) }; } }); return best; };
  const compass = (ux, uz) => Math.round(((Math.atan2(ux, -uz) * 180) / Math.PI + 360) % 360); // 0 = north, 90 = east
  const roadInfo = (rg, m) => { const r = rg.roads && rg.roads[m.road]; if (!r) return ''; const n = roadNear({ roads: [r] }, m.x - rg.cx, m.z - rg.cz);
    return ' | ROAD #' + m.road + ' class ' + r.k + (r.name ? ' "' + r.name + '"' : '') + ' width ' + r.w + ' m ' + (r.paved ? 'asphalt' : 'dirt') + ' | nearest point x=' + Math.round(n.px) + ' z=' + Math.round(n.pz) + ' heading ' + compass(n.ux, n.uz) + '/' + compass(-n.ux, -n.uz) + ' deg | points ' + r.pts.map((p) => Math.round(p[0]) + ',' + Math.round(p[1])).join(' ') + (() => { if (m.x2 == null) return ''; const P = roadPart(r, m.x - rg.cx, m.z - rg.cz, m.x2 - rg.cx, m.z2 - rg.cz); if (!P) return ''; const a = P.pts[0], b = P.pts[P.pts.length - 1], hy = (p) => Math.round(VZ.ground(rg.cx + p[0], rg.cz + p[1]) * 10) / 10; return ' | PART ONLY from x=' + Math.round(a[0]) + ' z=' + Math.round(a[1]) + ' to x=' + Math.round(b[0]) + ' z=' + Math.round(b[1]) + ' length ' + Math.round(P.len) + ' m, height ' + hy(a) + ' -> ' + hy(b) + ' m, straight heading ' + compass(b[0] - a[0], b[1] - a[1]) + ' deg | part points ' + P.pts.map((p) => Math.round(p[0]) + ',' + Math.round(p[1])).join(' '); })(); };
  const roadPart = (r, ax, az, bx, bz) => { const at = (x, z) => { let b = null; for (let j = 0; j + 1 < r.pts.length; j++) { const p = r.pts[j], q = r.pts[j + 1], ex = q[0] - p[0], ez = q[1] - p[1], L2 = ex * ex + ez * ez; if (L2 < 0.01) continue; const t = clamp(((x - p[0]) * ex + (z - p[1]) * ez) / L2, 0, 1), px = p[0] + ex * t, pz = p[1] + ez * t, d = Math.hypot(x - px, z - pz); if (!b || d < b.d) b = { d, j, t, p: [px, pz] }; } return b; };
    let A = at(ax, az), B = at(bx, bz); if (!A || !B) return null; if (B.j + B.t < A.j + A.t) [A, B] = [B, A];
    const pts = [A.p]; for (let j = A.j + 1; j <= B.j; j++) pts.push(r.pts[j]); pts.push(B.p); let len = 0; for (let j = 1; j < pts.length; j++) len += Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]); return { pts, len }; };
  let partA = null; // the first end of a road part, waiting for the second tap
  const noteLine = (m, i) => { const ri = VZ.region(m.x), rg = W.regions[ri], x = Math.round(m.x - rg.cx), z = Math.round(m.z - rg.cz); return '#' + (i + 1) + ' ' + rg.name + ' x=' + x + ' z=' + z + (ri === 1 && VZ.PAR.info ? ' ' + VZ.PAR.info(m.x - rg.cx, m.z - rg.cz, m.f) : '') + (m.road != null ? roadInfo(rg, m) : ''); };
  const archLine = () => { const A = VZ.PAR.arch && VZ.PAR.arch.get(); return A ? 'ARCH Paravakar x=' + A.x.toFixed(1) + ' z=' + A.z.toFixed(1) + ' road heading ' + compass(Math.sin(A.a), Math.cos(A.a)) + ' deg (a=' + A.a.toFixed(3) + ') posts ' + (A.half * 2).toFixed(1) + ' m apart' + (VZ.PAR.info ? ' ' + VZ.PAR.info(A.x, A.z) : '') : ''; };
  function addNote(wx, wz, f, road) {
    if (notes.length >= MAXNOTE) { toast('Too many notes', 'Delete some first.'); return; }
    notes.push({ x: Math.round(wx * 10) / 10, z: Math.round(wz * 10) / 10, f, road }); saveNotes(); beep(990, 0.08, 'triangle', 0.12);
    const rg = W.regions[VZ.region(wx)]; toast(['Note {0}', notes.length], ['x {0} · z {1}', Math.round(wx - rg.cx), Math.round(wz - rg.cz)], 2600);
  }
  function toggleNote(wx, wz, pick) {
    const i = notes.findIndex((m) => Math.hypot(m.x - wx, m.z - wz) < pick);
    if (i >= 0) { notes.splice(i, 1); saveNotes(); beep(330, 0.08, 'triangle', 0.1); } else addNote(wx, wz);
    drawBigMap();
  }
  function notesText() { const o = P.inCar ? C : P; return (notes.length ? notes.map(noteLine).join('\n') : noteLine(o, -1).replace('#0', 'me')) + (archLine() ? '\n' + archLine() : ''); }
  const noteBeams = [];
  function updateNotes() {
    const here = reg(); let k = 0;
    for (const m of notes) {
      if (VZ.region(m.x) !== here) continue;
      let b = noteBeams[k++]; if (!b) { b = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 24, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xff4a3a, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, fog: false })); scene.add(b); noteBeams.push(b); }
      b.visible = true; b.position.set(m.x, VZ.ground(m.x, m.z) + 12, m.z);
    }
    for (; k < noteBeams.length; k++) noteBeams[k].visible = false;
  }
  function drawNotes(g, PX, PZ, r, S) {
    const here = S ? reg() : mreg(), rg = W.regions[here], r0 = r;
    g.lineCap = g.lineJoin = 'round';
    for (const m of notes) { const r = m.road != null && VZ.region(m.x) === here && rg.roads && rg.roads[m.road]; if (!r) continue; // picked roads, drawn over the map; a marked part alone in orange
      const P = m.x2 != null && roadPart(r, m.x - rg.cx, m.z - rg.cz, m.x2 - rg.cx, m.z2 - rg.cz), pts = P ? P.pts : r.pts;
      g.strokeStyle = P ? '#3a1500' : '#06232e'; g.lineWidth = S ? 4 : P ? 9 : 7; g.beginPath(); pts.forEach((p, j) => g[j ? 'lineTo' : 'moveTo'](PX(rg.cx + p[0]), PZ(rg.cz + p[1]))); g.stroke(); g.strokeStyle = P ? '#ff9a1f' : '#2fd6ff'; g.lineWidth = S ? 2 : P ? 5 : 4; g.stroke();
      if (P && !S) { const e = pts[pts.length - 1] === undefined ? null : [m.x2, m.z2]; g.fillStyle = '#ff9a1f'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(PX(e[0]), PZ(e[1]), r0 * 0.8, 0, 7); g.fill(); g.stroke(); } }
    if (partA && VZ.region(partA.x) === here) { g.fillStyle = '#ff9a1f'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(PX(partA.x), PZ(partA.z), r0, 0, 7); g.fill(); g.stroke(); }
    const A = here === 1 && VZ.PAR.arch && VZ.PAR.arch.get(); // the arch: a white bar across the road
    if (A) { const rx = -Math.cos(A.a), rz = Math.sin(A.a), e = A.half + 0.3, p = [PX(rg.cx + A.x - rx * e), PZ(rg.cz + A.z - rz * e), PX(rg.cx + A.x + rx * e), PZ(rg.cz + A.z + rz * e)], k = Math.max(1, (S ? 4 : 9) / Math.hypot(p[2] - p[0], p[3] - p[1])), mx = (p[0] + p[2]) / 2, my = (p[1] + p[3]) / 2;
      g.strokeStyle = '#111'; g.lineWidth = S ? 4 : 6; g.beginPath(); g.moveTo(mx + (p[0] - mx) * k, my + (p[1] - my) * k); g.lineTo(mx + (p[2] - mx) * k, my + (p[3] - my) * k); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = S ? 2 : 3; g.stroke(); }
    notes.forEach((m, i) => {
      if (VZ.region(m.x) !== here) return; const x = PX(m.x), y = PZ(m.z); if (S && (x < 0 || y < 0 || x > S || y > S)) return;
      g.fillStyle = '#e0392b'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke();
      if (!S) { g.fillStyle = '#fff'; g.font = '700 10px "PT Sans", "Noto Sans Armenian", sans-serif'; g.textAlign = 'center'; g.fillText(String(i + 1), x, y + 3.5); }
    });
  }
  function pickRoad(wx, wz, pick) {
    const i = notes.findIndex((m) => Math.hypot(m.x - wx, m.z - wz) < pick); if (i >= 0) { notes.splice(i, 1); saveNotes(); beep(330, 0.08, 'triangle', 0.1); drawBigMap(); return; }
    const rg = W.regions[VZ.region(wx)]; if (!rg.roads) { toast('No road data here', 'Roads can be picked in Paravakar and Noyemberyan.'); return; }
    const n = roadNear(rg, wx - rg.cx, wz - rg.cz); if (!n || n.d > 40) { toast('No road here', 'Tap closer to a road.'); return; }
    addNote(wx, wz, null, n.i); toast(['Road {0}', n.i], ['class {0} · width {1} m · Copy notes sends it', n.r.k, n.r.w], 3200); drawBigMap();
  }
  function pickPart(wx, wz, pick) { // two taps on one road: where the part starts and where it ends
    const i = notes.findIndex((m) => Math.hypot(m.x - wx, m.z - wz) < pick || (m.x2 != null && Math.hypot(m.x2 - wx, m.z2 - wz) < pick)); if (i >= 0 && !partA) { notes.splice(i, 1); saveNotes(); beep(330, 0.08, 'triangle', 0.1); drawBigMap(); return; }
    const rg = W.regions[VZ.region(wx)]; if (!rg.roads) { toast('No road data here', 'Roads can be picked in Paravakar and Noyemberyan.'); return; }
    if (partA && VZ.region(partA.x) !== VZ.region(wx)) partA = null;
    const n = roadNear(partA ? { roads: [rg.roads[partA.i]] } : rg, wx - rg.cx, wz - rg.cz); if (!n || n.d > (partA ? 120 : 40)) { toast('No road here', 'Tap closer to a road.'); return; }
    if (!partA) { partA = { i: n.i, x: rg.cx + n.px, z: rg.cz + n.pz }; beep(880, 0.08, 'triangle', 0.12); toast(['Road {0}: start of the part', n.i], 'Now tap where the part ends, on the same road.', 4200); drawBigMap(); return; }
    const a = partA; partA = null; if (Math.hypot(a.x - rg.cx - n.px, a.z - rg.cz - n.pz) < 2) { toast('Part too short', 'Tap the start again, then the end.'); drawBigMap(); return; }
    if (notes.length >= MAXNOTE) { toast('Too many notes', 'Delete some first.'); return; }
    const m = { x: Math.round(a.x * 10) / 10, z: Math.round(a.z * 10) / 10, road: a.i, x2: Math.round((rg.cx + n.px) * 10) / 10, z2: Math.round((rg.cz + n.pz) * 10) / 10 }; notes.push(m); saveNotes(); beep(990, 0.08, 'triangle', 0.12);
    const P = roadPart(rg.roads[a.i], m.x - rg.cx, m.z - rg.cz, m.x2 - rg.cx, m.z2 - rg.cz); toast(['Road {0}: part marked', a.i], ['{0} m · Copy notes sends it', Math.round(P ? P.len : 0)], 3600); drawBigMap();
  }
  function putArch(wx, wz) {
    if (VZ.region(wx) !== 1 || !VZ.PAR.arch) { toast('The arch is in Paravakar', 'Open the Paravakar tab.'); return; }
    const rg = W.regions[1], r = VZ.PAR.arch.place(wx - rg.cx, wz - rg.cz); if (!r) return; beep(990, 0.08, 'triangle', 0.12);
    toast('Arch moved', r.onRoad ? ['Across road {0} · x {1} · z {2}', r.road, Math.round(r.x), Math.round(r.z)] : ['x {0} · z {1}', Math.round(r.x), Math.round(r.z)], 3200); drawBigMap();
  }
  function toggleMark(wx, wz, pick) {
    if (tapMode === 'note') return toggleNote(wx, wz, pick);
    if (tapMode === 'road') return pickRoad(wx, wz, pick);
    if (tapMode === 'part') return pickPart(wx, wz, pick);
    if (tapMode === 'arch') return putArch(wx, wz);
    const i = marks.findIndex((m) => Math.hypot(m.x - wx, m.z - wz) < pick);
    if (i >= 0) { marks.splice(i, 1); beep(330, 0.08, 'triangle', 0.1); }
    else { if (marks.filter((m) => VZ.region(m.x) === VZ.region(wx)).length >= MAXMARK) marks.splice(marks.findIndex((m) => VZ.region(m.x) === VZ.region(wx)), 1); marks.push({ x: Math.round(wx), z: Math.round(wz) }); beep(880, 0.08, 'triangle', 0.12); }
    save(); drawBigMap();
  }
  {
    const c = $('bigc'), pts = new Map();
    let moved = 0, pinch = 0;
    const SC = VZ.screen, at = (e) => { const r = SC.rect(c), v = mapView(), [x, y] = SC.pt(e.clientX, e.clientY); return [v.x0 + ((x - r.left) / r.width) * v.span, v.z0 + ((y - r.top) / r.height) * v.span, v.span / r.width]; };
    c.addEventListener('wheel', (e) => { e.preventDefault(); const [wx, wz] = at(e); mapZoom(e.deltaY < 0 ? 1.25 : 0.8, wx, wz); }, { passive: false });
    c.addEventListener('pointerdown', (e) => { if (e.button > 0) return; try { c.setPointerCapture(e.pointerId); } catch (er) { /* fine */ } pts.set(e.pointerId, SC.pt(e.clientX, e.clientY)); if (pts.size === 1) moved = 0; else moved = 99; pinch = 0; });
    c.addEventListener('pointermove', (e) => {
      const p = pts.get(e.pointerId); if (!p) return;
      const m = at(e)[2], [x, y] = SC.pt(e.clientX, e.clientY), dx = x - p[0], dy = y - p[1];
      p[0] = x; p[1] = y;
      if (pts.size === 1) { moved += Math.abs(dx) + Math.abs(dy); if (moved > (isTouch ? 10 : 5)) { MV.cx -= dx * m; MV.cz -= dy * m; c.classList.add('drag'); drawBigMap(); } }
      else if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) mapZoom(d / pinch); pinch = d; }
    });
    const up = (e) => {
      if (!pts.has(e.pointerId)) return;
      const one = pts.size === 1; pts.delete(e.pointerId); c.classList.remove('drag'); pinch = 0;
      if (one && moved <= (isTouch ? 10 : 5) && e.type === 'pointerup') { const [wx, wz, m] = at(e); toggleMark(wx, wz, (isTouch ? 22 : 12) * m); }
    };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    const btn = (id, f) => $(id).addEventListener('click', (e) => { e.stopPropagation(); f(); e.currentTarget.blur(); });
    btn('mzIn', () => mapZoom(1.5)); btn('mzOut', () => mapZoom(1 / 1.5));
    btn('mzMe', () => { if (mreg() !== reg()) showRegion(null); const o = P.inCar ? C : P; MV.cx = o.x; MV.cz = o.z; if (MV.zoom < 2) MV.zoom = 2.5; drawBigMap(); });
    btn('mzClear', () => { marks = marks.filter((m) => VZ.region(m.x) !== mreg()); save(); drawBigMap(); });
    btn('mzClose', toggleMap);
    const TAPS = { mark: 'Tap adds: mark', note: 'Tap adds: note', road: 'Tap picks: road', part: 'Tap marks: road part', arch: 'Tap puts: arch' };
    const tapText = () => { $('mzTap').textContent = VZ.t(TAPS[tapMode]); $('mzTap').classList.toggle('on', tapMode !== 'mark'); $('mzTurn').hidden = $('viewTurn').hidden = tapMode !== 'arch'; $('viewTap').textContent = VZ.t(TAPS[tapMode]); $('viewTap').classList.toggle('on', tapMode !== 'mark'); };
    btn('mzNote', () => { const o = P.inCar ? C : P; if (mreg() !== reg()) showRegion(null); addNote(o.x, o.z, [-Math.sin(yaw), -Math.cos(yaw)]); drawBigMap(); });
    btn('viewTap', () => $('mzTap').click()); btn('viewTurn', () => $('mzTurn').click());
    btn('mzTap', () => { const ms = ['mark', 'note', 'road', 'part', 'arch']; tapMode = ms[(ms.indexOf(tapMode) + 1) % ms.length]; partA = null; tapText(); if (tapMode === 'arch' && mreg() !== 1) toast('The arch is in Paravakar', 'Open the Paravakar tab.'); });
    const LAYERS = { full: 'Map: full', houses: 'Map: houses and roads', roads: 'Map: roads only' }, layerText = () => { $('mzLayer').textContent = VZ.t(LAYERS[mapLayer]); };
    btn('mzLayer', () => { const ls = Object.keys(LAYERS); mapLayer = ls[(ls.indexOf(mapLayer) + 1) % ls.length]; layerText(); if (mapLayer !== 'full' && !W.regions[mreg()].roads) toast('No road data here', 'Roads can be picked in Paravakar and Noyemberyan.'); drawBigMap(); });
    btn('mzTurn', () => { if (VZ.PAR.arch) { VZ.PAR.arch.turn(Math.PI / 12); drawBigMap(); } });
    btn('mzCopy', () => {
      const t = notesText(), box = $('notesbox'), ta = $('notesout'); ta.value = t; box.hidden = false; ta.focus(); ta.select();
      const ok = () => { $('notesmsg').textContent = VZ.t('Copied. Paste it into the chat.'); }, no = () => { $('notesmsg').textContent = VZ.t('Select the text and copy it.'); };
      try { navigator.clipboard.writeText(t).then(ok, () => { try { document.execCommand('copy') ? ok() : no(); } catch (e) { no(); } }); } catch (e) { try { document.execCommand('copy') ? ok() : no(); } catch (e2) { no(); } }
    });
    btn('notesDel', () => { notes = []; saveNotes(); $('notesbox').hidden = true; drawBigMap(); });
    btn('notesClose', () => { $('notesbox').hidden = true; });
    $('notesbox').addEventListener('click', (e) => e.stopPropagation()); VZ.noteTapText = () => { tapText(); $('mzLayer').textContent = VZ.t({ full: 'Map: full', houses: 'Map: houses and roads', roads: 'Map: roads only' }[mapLayer]); };
    btn('mzGo', () => { // by bus, straight from the map
      const to = mreg(), o = P.inCar ? C : P; if (busy || to === reg()) return;
      toggleMap();
      if (P.inCar && Math.abs(C.v) > 2) { toast('Stop the car first', ''); return; }
      if (!P.inCar && !P.ground) P.y = VZ.ground(o.x, o.z);
      ride(to);
    });
  }
  function paintTabs() { $('mzGo').hidden = mreg() === reg(); [...$('maptabs').children].forEach((b, i) => b.classList.toggle('sel', i === mreg())); }
  function showRegion(r) { mapR = r === reg() ? null : r; paintTabs(); drawBigMap(); $('mapcap').textContent = mapCap(); }
  [...$('maptabs').children].forEach((b, i) => b.addEventListener('click', (e) => { e.stopPropagation(); showRegion(i); b.blur(); }));
  const markBeams = [];
  function updateMarks() {
    updateNotes();
    const o = P.inCar ? C : P, here = reg();
    while (markBeams.length < MAXMARK) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 60, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0x4aa8ff, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
      b.visible = false; scene.add(b); markBeams.push(b);
    }
    let k = 0;
    for (let i = marks.length - 1; i >= 0; i--) {
      const m = marks[i]; if (VZ.region(m.x) !== here) continue;
      if (started && !paused && Math.hypot(m.x - o.x, m.z - o.z) < 5) { marks.splice(i, 1); pickupSnd(); toast('Mark reached', '', 2200); save(); continue; }
      const b = markBeams[k++]; if (!b) break; b.visible = true; b.position.set(m.x, VZ.ground(m.x, m.z) + 30, m.z);
    }
    for (; k < markBeams.length; k++) markBeams[k].visible = false;
  }
  function drawMarks(g, PX, PZ, r, S) {
    drawNotes(g, PX, PZ, r, S);
    const here = S ? reg() : mreg(); let n = 0;
    for (const m of marks) {
      if (VZ.region(m.x) !== here) continue; n++;
      let x = PX(m.x), y = PZ(m.z);
      if (S) { const lim = S / 2 - 7, dx = x - S / 2, dy = y - S / 2, q = Math.max(Math.abs(dx), Math.abs(dy)); if (q > lim) { x = S / 2 + (dx * lim) / q; y = S / 2 + (dy * lim) / q; } }
      g.fillStyle = '#1f7ae0'; g.strokeStyle = '#fff'; g.lineWidth = 2;
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke();
      if (!S) { g.fillStyle = '#fff'; g.font = '700 10px "PT Sans", "Noto Sans Armenian", sans-serif'; g.textAlign = 'center'; g.fillText(String(n), x, y + 3.5); }
    }
  }
  function drawBigMap() {
    const c = $('bigc'), g = c.getContext('2d'), dp = isTouch ? 2 : 1, S = isTouch ? Math.round(VZ.screen.rect(c).height) || 340 : 640; // on a phone drawn at its real size, so the names stay readable
    if (c.width !== S * dp) c.width = c.height = S * dp;
    g.setTransform(dp, 0, 0, dp, 0, 0);
    const { rg, span, x0, z0 } = mapView(), ms = rg.scale, sc = S / span;
    g.imageSmoothingEnabled = true;
    g.fillStyle = '#ddd6c6'; g.fillRect(0, 0, S, S);
    g.drawImage(rg.map, (x0 - rg.cx + (rg.half || 800)) * ms, (z0 - rg.cz + (rg.half || 800)) * ms, span * ms, span * ms, 0, 0, S, S);
    const PX = (x) => (x - x0) * sc, PZ = (z) => (z - z0) * sc;
    if (mapLayer !== 'full' && rg.roads) { // a plain map: only the roads, or the roads and the numbered houses
      g.fillStyle = '#f3efe6'; g.fillRect(0, 0, S, S); g.lineCap = g.lineJoin = 'round';
      for (const pass of [0, 1]) for (const r of rg.roads) { g.strokeStyle = pass ? (r.paved ? '#ffffff' : '#efe2c4') : r.paved ? '#6f6a62' : '#a8957a'; g.lineWidth = Math.max(pass ? 1.5 : 3, (r.w + (pass ? 0 : 1.6)) * sc); g.beginPath(); r.pts.forEach((p, j) => g[j ? 'lineTo' : 'moveTo'](PX(rg.cx + p[0]), PZ(rg.cz + p[1]))); g.stroke(); }
      if (sc > 0.9) { g.font = '600 10px "PT Sans", sans-serif'; g.textAlign = 'center'; g.fillStyle = '#1f5f7a'; rg.roads.forEach((r, i) => { const p = r.pts[Math.floor(r.pts.length / 2)], x = PX(rg.cx + p[0]), y = PZ(rg.cz + p[1]); if (x > 0 && x < S && y > 0 && y < S) g.fillText('road ' + i, x, y - 4); }); }
      if (mapLayer === 'houses' && rg.houses) rg.houses.forEach((p, i) => {
        g.fillStyle = '#c9b49a'; g.strokeStyle = '#5c4a38'; g.lineWidth = 1; g.beginPath(); p.forEach(([x, z], j) => g[j ? 'lineTo' : 'moveTo'](PX(rg.cx + x), PZ(rg.cz + z))); g.closePath(); g.fill(); g.stroke();
        if (sc > 1.6) { let cx = 0, cz = 0; for (const q of p) { cx += q[0]; cz += q[1]; } const x = PX(rg.cx + cx / p.length), y = PZ(rg.cz + cz / p.length); if (x > 0 && x < S && y > 0 && y < S) { g.font = '700 10px "PT Sans", sans-serif'; g.textAlign = 'center'; g.fillStyle = '#2a1d12'; g.fillText(String(i), x, y + 3.5); } }
      });
    }
    g.font = '600 12px "PT Sans", "Noto Sans Armenian", sans-serif'; g.textAlign = 'center';
    // a name that would cover another one is left out (its dot stays); zooming in makes room for it
    const used = [], fits = (x, y, w, h) => { if (used.some((u) => x < u[0] + u[2] && x + w > u[0] && y < u[1] + u[3] && y + h > u[1])) return false; used.push([x, y, w, h]); return true; };
    for (const p of [...W.pois].sort((a, b) => !!b.bus - !!a.bus)) { // the bus stops get their labels first
      const x = PX(p.x), y = PZ(p.z);
      if (VZ.region(p.x) !== mreg() || x < 0 || x > S || y < 0 || y > S) continue;
      g.fillStyle = '#1d1a17'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill();
      const name = VZ.t(p.name), w = g.measureText(name).width + 8, lx = clamp(x - w / 2, 2, S - w - 2), ly = y < 24 || p.below ? y + 6 : y - 21;
      if (!fits(lx, ly, w, 15)) continue;
      g.fillStyle = 'rgba(255,250,240,0.85)'; g.fillRect(lx, ly, w, 15);
      g.fillStyle = '#1d1a17'; g.fillText(name, lx + w / 2, ly + 11);
    }
    {
      g.font = 'italic 600 10px "PT Sans", "Noto Sans Armenian", sans-serif'; g.fillStyle = '#7a6e60';
      for (const st of W.streets) {
        if (VZ.region(st.x) !== mreg()) continue;
        const x = PX(st.x), y = PZ(st.z), name = VZ.t(st.n), w = g.measureText(name).width;
        if (!(st.v ? fits(x - 6, y - w / 2, 12, w) : fits(x - w / 2, y - 6, w, 12))) continue;
        g.save(); g.translate(x, y); if (st.v) g.rotate(-PI / 2); g.fillText(name, 0, 3.5); g.restore();
      }
    }
    let t = QUESTS[qi].target();
    if (t && VZ.region(t.x) !== mreg()) t = mreg() === reg() ? stopFor(t) : null;
    if (t) { g.fillStyle = '#e8562f'; g.beginPath(); g.arc(PX(t.x), PZ(t.z), 7, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); }
    drawCars(g, PX, PZ, 6, S); drawMarks(g, PX, PZ, 8);
    const o = P.inCar ? C : P;
    if (mreg() === reg()) drawArrow(g, PX(o.x), PZ(o.z), P.inCar ? C.h : P.face, 9);
    // scale bar
    const bar = [1000, 500, 200, 100, 50, 20].find((b) => b * sc < 150) || 20;
    g.fillStyle = 'rgba(255,250,240,0.85)'; g.fillRect(12, S - 30, bar * sc + 12, 20); g.fillStyle = '#1d1a17'; g.fillRect(18, S - 16, bar * sc, 2); g.fillRect(18, S - 20, 2, 6); g.fillRect(16 + bar * sc, S - 20, 2, 6);
    g.font = '600 10px "PT Sans", "Noto Sans Armenian", sans-serif'; g.textAlign = 'left'; g.fillText(VZ.t(bar >= 1000 ? '1 km' : ['{0} m', bar]), 22, S - 19);
  }
  function drawArrow(g, x, y, h, s) {
    g.save(); g.translate(x, y); g.rotate(-h + PI);
    g.fillStyle = '#e8562f'; g.strokeStyle = '#fff'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.7, s * 0.8); g.lineTo(0, s * 0.35); g.lineTo(-s * 0.7, s * 0.8); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }
  const mini = $('mini'), mg = mini.getContext('2d');
  function drawMini() {
    const S = mini.width, o = P.inCar ? C : P, rg = W.regions[reg()], ms = rg.scale, half = rg.half || 800;
    const viewM = P.inCar ? 360 : 220; // metres across
    mg.imageSmoothingEnabled = false;
    mg.fillStyle = '#ddd6c6'; mg.fillRect(0, 0, S, S);
    mg.drawImage(rg.map, (o.x - rg.cx - viewM / 2 + half) * ms, (o.z - rg.cz - viewM / 2 + half) * ms, viewM * ms, viewM * ms, 0, 0, S, S);
    let t = QUESTS[qi].target();
    if (t && VZ.region(t.x) !== reg()) t = stopFor(t);
    if (t) {
      let dx = ((t.x - o.x) / viewM) * S, dz = ((t.z - o.z) / viewM) * S;
      const lim = S / 2 - 8, m = Math.max(Math.abs(dx), Math.abs(dz));
      if (m > lim) { dx *= lim / m; dz *= lim / m; }
      mg.fillStyle = '#e8562f'; mg.strokeStyle = '#fff'; mg.lineWidth = 2;
      mg.beginPath(); mg.arc(S / 2 + dx, S / 2 + dz, 6, 0, 7); mg.fill(); mg.stroke();
    }
    drawCars(mg, (x) => S / 2 + ((x - o.x) / viewM) * S, (z) => S / 2 + ((z - o.z) / viewM) * S, 6, S);
    drawMarks(mg, (x) => S / 2 + ((x - o.x) / viewM) * S, (z) => S / 2 + ((z - o.z) / viewM) * S, 5, S);
    drawArrow(mg, S / 2, S / 2, P.inCar ? C.h : P.face, 8);
  }

  /* ---------- season / environment ---------- */
  const tmpC = new THREE.Color(), tmpC2 = new THREE.Color();
  const CL = (h) => new THREE.Color(h);
  const SKY = {
    winter: { top: CL('#6f8aa6'), hor: CL('#c3ccd4'), dens: 0.0021, cover: 0.62, lit: CL('#e8eaee'), dark: CL('#8a929e') },
    autumn: { top: CL('#4f86bf'), hor: CL('#cdd8e0'), dens: 0.0012, cover: 0.42, lit: CL('#ffffff'), dark: CL('#9aa4b0') },
    spring: { top: CL('#4a8fd0'), hor: CL('#cfe0ea'), dens: 0.0011, cover: 0.5, lit: CL('#ffffff'), dark: CL('#93a0b0') },
    summer: { top: CL('#3f84d6'), hor: CL('#d6e2ea'), dens: 0.0009, cover: 0.24, lit: CL('#ffffff'), dark: CL('#a4adb8') },
    nTop: CL('#03050a'), nHor: CL('#121826'), dTop: CL('#3d4a6a'), dHor: CL('#f08a50'),
  };
  function applySeason() {
    const wn = season === 'winter';
    W.paintTerrain(season);
    for (const f of W.onSeason || []) f(season);
    const rm = W.seasonal.roof;
    rm.map = wn ? null : W.seasonal.roofMap; VZ.setLin(rm.color, wn ? '#e4e8ec' : '#ffffff'); rm.roughness = wn ? 0.75 : 0.85; rm.needsUpdate = true;
    VZ.trees.season(season);
    VZ.setLin(W.seasonal.water.color, wn ? '#5a6a70' : '#3a4c52');
    // winter: bare branches read as grey-brown masses
    VZ.setLin(W.seasonal.crown.color, wn ? '#7a6e66' : '#ffffff'); W.seasonal.crown.transparent = wn; W.seasonal.crown.opacity = wn ? 0.55 : 1; W.seasonal.crown.depthWrite = !wn; W.seasonal.crown.needsUpdate = true;
    for (const k of ['dirt', 'dirtV']) if (W.seasonal[k]) VZ.setLin(W.seasonal[k].color, wn ? '#c4c0b8' : '#806a50');
    const sd = W.seasonal.side; sd.map = wn ? null : W.seasonal.sideMap; VZ.setLin(sd.color, wn ? '#d3d7da' : '#ffffff'); sd.needsUpdate = true; // trodden snow on the pavements
    VZ.lakeIce = wn;
    for (const m of W.ice) { VZ.setLin(m.color, wn ? '#6f8fa3' : '#3a4c52'); m.roughness = wn ? 0.38 : 0.06; m.normalScale.setScalar(wn ? 0.12 : 0.35); }
    snow.visible = wn;
    wind = wn ? 0.8 : 0.3;
    envDirty = true;
  }
  let nightF = 0, lastPower = null, envDirty = true, envT = 0, lastEnvDay = -1, exposure = 1;
  const sunV = new THREE.Vector3(), lr = new THREE.Vector3(), lu = new THREE.Vector3(), lf = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const sunScreen = { x: 0.5, y: 0.5 }, sunRay = { k: 0, col: new THREE.Color() };
  function updateEnv(dt) {
    const wn = season === 'winter';
    const rise = wn ? 7.6 : 6.4, set = wn ? 17.1 : 18.4;
    let a;
    if (tod >= rise && tod <= set) a = ((tod - rise) / (set - rise)) * PI;
    else a = PI + (((tod - set + 24) % 24) / (24 - (set - rise))) * PI;
    const maxEl = wn ? 0.5 : 0.78;
    const sy = Math.sin(a) * maxEl;
    const sd = sunV.set(Math.cos(a), sy, 0.45).normalize();
    const dayF = ss(-0.06, 0.18, sy);
    const dusk = (1 - ss(0.0, 0.22, Math.abs(sy))) * (sy > -0.15 ? 1 : 0);
    const S = SKY[season];
    tmpC.copy(SKY.nTop).lerp(S.top, dayF).lerp(SKY.dTop, dusk * 0.45);
    tmpC2.copy(SKY.nHor).lerp(S.hor, dayF).lerp(SKY.dHor, dusk * 0.5);
    skyU.top.value.copy(tmpC); skyU.hor.value.copy(tmpC2); skyU.bot.value.copy(tmpC2).multiplyScalar(wn ? 0.8 : 0.6);
    skyU.sunDir.value.copy(sd);
    const moon = new THREE.Vector3(-sd.x, -sd.y, 0.3).normalize();
    skyU.moonDir.value.copy(moon);
    skyU.sunCol.value.set('#fff1dc').lerp(CL('#ff9a50'), dusk * 0.85);
    skyU.sunI.value = 60 * ss(-0.05, 0.05, sy);
    skyU.moonI.value = 1.6 * (1 - dayF);
    skyU.cover.value = S.cover;
    skyU.cloudLit.value.copy(S.lit).lerp(CL('#ffb880'), dusk * 0.7).multiplyScalar(0.06 + 0.94 * dayF);
    skyU.cloudDark.value.copy(S.dark).lerp(CL('#6a5a70'), dusk * 0.5).multiplyScalar(0.05 + 0.95 * dayF);
    skyU.time.value = clock.elapsedTime + dayN * 1000;
    // fog matches the horizon as the sky shader draws it (linear, boosted)
    scene.fog.color.copy(tmpC2).convertSRGBToLinear().multiplyScalar(skyU.boost.value);
    scene.fog.density = S.dens * lerp(1.5, 1, dayF) * (viewer ? clamp(90 / viewer.dist, 0.22, 1) : 1);
    // sun by day, moon by night
    const L = dayF > 0.02 ? sd : moon;
    sun.intensity = dayF > 0.02 ? dayF * (wn ? 2.6 : 3.2) * (1 - dusk * 0.35) : (1 - dayF) * 0.22;
    VZ.setLin(sun.color, dayF > 0.02 ? '#fff0dc' : '#9fb4e0');
    if (dayF > 0.02) sun.color.lerp(CL('#ff9850').convertSRGBToLinear(), dusk * 0.7);
    // shadow camera follows the player, snapped to shadow-map texels so edges do not shimmer
    const focus = viewer || (P.inCar ? C : P);
    lf.copy(L).normalize(); lr.crossVectors(UP, lf).normalize(); lu.crossVectors(lf, lr);
    const span = QUAL[quality].span, tex = (span * 2) / sun.shadow.mapSize.x;
    let ax = focus.x * lr.x + focus.z * lr.z, ay = focus.x * lu.x + focus.z * lu.z;
    const az = focus.x * lf.x + focus.z * lf.z;
    ax = Math.round(ax / tex) * tex; ay = Math.round(ay / tex) * tex;
    const tx = lr.x * ax + lu.x * ay + lf.x * az, ty = lr.y * ax + lu.y * ay + lf.y * az, tz = lr.z * ax + lu.z * ay + lf.z * az;
    sun.target.position.set(tx, ty, tz);
    sun.position.set(tx + lf.x * 500, ty + lf.y * 500, tz + lf.z * 500);
    if (sun.position.y < ty + 30) sun.position.y = ty + 30;
    hemi.intensity = 0.06 + dayF * 0.14;
    VZ.setLin(hemi.color, '#5a6a90'); hemi.color.lerp(CL('#dfe6ee').convertSRGBToLinear(), dayF);
    VZ.setLin(hemi.groundColor, wn ? '#8a8a90' : '#5a5048');
    starM.opacity = (1 - ss(0, 0.6, dayF)) * (1 - S.cover * 0.6);
    const cp = camera.position;
    sky.position.copy(cp); stars.position.copy(cp);
    // reflections / sky light: re-bake when the light has changed enough
    envT += dt;
    if (envDirty || (Math.abs(dayF - lastEnvDay) > 0.025 && envT > 0.4) || envT > 30) {
      VZ.FX.updateEnv(scene); envDirty = false; envT = 0; lastEnvDay = dayF;
    }
    // eye adaptation
    const wantExp = lerp(2.6, wn ? 0.78 : 0.72, dayF) * (1 + dusk * 0.25);
    exposure = lerp(exposure, wantExp, Math.min(1, dt * 1.5));
    // light shafts: where is the sun on screen?
    camera.getWorldDirection(lr);
    const facing = lr.dot(sd);
    sunRay.k = 0;
    if (QUAL[quality].rays && facing > 0.2 && sy > -0.02) {
      lu.copy(cp).addScaledVector(sd, 1000).project(camera);
      sunScreen.x = lu.x * 0.5 + 0.5; sunScreen.y = lu.y * 0.5 + 0.5;
      const edge = ss(1.4, 0.9, Math.max(Math.abs(lu.x), Math.abs(lu.y)));
      sunRay.k = edge * ss(0.2, 0.6, facing) * ss(-0.02, 0.1, sy) * (wn ? 0.8 : 1.0);
      sunRay.col.copy(sun.color).multiplyScalar(0.9);
    }
    // power schedule: two hours morning, two hours evening
    power = (tod >= 7 && tod < 9) || (tod >= 19 && tod < 21);
    if (lastPower !== null && power !== lastPower && started) {
      toast(power ? 'The electricity is on' : 'Power cut', power ? 'Two hours. Everyone rushes to charge, cook and watch TV.' : ['Back to candles and kerosene lamps. Next power at {0}:00.', String(nextPower()).padStart(2, '0')]);
      beep(power ? 880 : 220, 0.2, 'triangle', 0.12);
    }
    lastPower = power;
    const nf = 1 - ss(-0.05, 0.12, sy);
    nightF = nf;
    const wi = nf * (power ? 2.6 : 0.4) + (1 - nf) * 0.08;
    for (const m of W.winMats) m.emissiveIntensity = wi;
    W.lampMat.emissiveIntensity = power && nf > 0.4 ? 9 : 0;
    if (W.crossMat) W.crossMat.emissiveIntensity = power ? 3 : 0;
    VZ.headMat.emissiveIntensity = nf > 0.3 ? 9 : 0;
    VZ.tailMat.emissiveIntensity = nf > 0.3 ? 4 : 0.2;
    if (spot) spot.intensity = P.inCar && nf > 0.3 ? 12 : 0;
    VZ.setLin(W.seasonal.houseRoof.emissive, wn ? '#b8bec4' : '#000000'); W.seasonal.houseRoof.emissive.multiplyScalar(0.12 + 0.25 * dayF);
    smokeU.color.value.set('#33363a').lerp(CL('#d6d6d4'), 0.15 + dayF * 0.75).convertSRGBToLinear().multiplyScalar(0.4 + dayF * 1.6);
    const wm = W.seasonal.water;
    if (wm.normalMap) { wm.normalMap.offset.x = clock.elapsedTime * 0.05; wm.normalMap.offset.y = Math.sin(clock.elapsedTime * 0.1) * 0.2; }
    if (AU.wind) {
      AU.wind.gain.value = (wn ? 0.32 : 0.16) * (0.6 + 0.4 * Math.sin(clock.elapsedTime * 0.3) ** 2);
      AU.windF.frequency.value = 350 + 250 * Math.sin(clock.elapsedTime * 0.17) ** 2;
    }
    return dayF;
  }

  /* ---------- traffic, walkers, train ---------- */
  function offsetPath(pts, off) {
    if (pts.length === 2) {
      const [a, b] = pts, dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
      const rx = (-dz / L) * off, rz = (dx / L) * off;
      return [[a[0] + rx, a[1] + rz], [b[0] + rx, b[1] + rz], [b[0] - rx, b[1] - rz], [a[0] - rx, a[1] - rz]];
    }
    const n = pts.length;
    return pts.map((cur, i) => {
      const pv = pts[(i - 1 + n) % n], nx = pts[(i + 1) % n];
      let d1x = cur[0] - pv[0], d1z = cur[1] - pv[1]; const l1 = Math.hypot(d1x, d1z); d1x /= l1; d1z /= l1;
      let d2x = nx[0] - cur[0], d2z = nx[1] - cur[1]; const l2 = Math.hypot(d2x, d2z); d2x /= l2; d2z /= l2;
      const r1x = -d1z, r1z = d1x, r2x = -d2z, r2z = d2x;
      const k = off / (1 + r1x * r2x + r1z * r2z);
      return [cur[0] + (r1x + r2x) * k, cur[1] + (r1z + r2z) * k];
    });
  }
  function buildPath(pts) {
    const segs = []; let total = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      segs.push({ a, b, len, s0: total }); total += len;
    }
    return { segs, total };
  }
  function pathAt(p, s) {
    s = ((s % p.total) + p.total) % p.total;
    let sg = p.segs[0];
    for (const x of p.segs) if (s >= x.s0) sg = x;
    const t = (s - sg.s0) / sg.len;
    return { x: lerp(sg.a[0], sg.b[0], t), z: lerp(sg.a[1], sg.b[1], t), h: Math.atan2(sg.b[0] - sg.a[0], sg.b[1] - sg.a[1]) };
  }
  const angLerp = (a, b, t) => { let d = ((b - a + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; return a + d * Math.min(1, t); };

  function setupTraffic() {
    W.paths.forEach((pd, pi) => {
      const path = buildPath(pd.raw ? pd.pts : offsetPath(pd.pts, 3));
      for (let i = 0; i < pd.cars; i++) {
        const type = pd.bus && i === 0 ? 'bus' : pick(VZ.CAR_TYPES);
        const color = type === 'bus' ? '#d8b23a' : pick(VZ.CAR_COLORS);
        const m = VZ.makeCar(type, color, true, { driver: true, rack: VZ.mrnd.rnd() < 0.15 }); scene.add(m); VZ.lod.push({ o: m, d: 450 });
        traffic.push({ m, path, pi, s: (path.total / pd.cars) * i + R(0, 20), v: 0, vmax: type === 'bus' ? 9 : R(10, 14), h: 0, honked: 0 });
      }
    });
    W.walks.forEach(([A, B], i) => {
      // every third walk is schoolchildren, in pairs; some adults take a child along
      const school = i % 3 === 0, p = VZ.makePerson(school ? { child: true, bag: true } : {}); scene.add(p.g);
      walkers.push({ p, A, B, t: R(0, 1), dir: 1, len: Math.hypot(B[0] - A[0], B[1] - A[1]), sp: R(1.1, 1.6), ph: R(0, 6) });
      if (school || i % 4 === 1) { const a = walkers[walkers.length - 1], q = VZ.makePerson({ child: true, bag: school }); scene.add(q.g); walkers.push({ ...a, p: q, ph: a.ph + 1, side: 0.62 }); }
    });
    // the bread line
    for (let i = 0; i < 9; i++) {
      const p = VZ.makePerson({ hat: pick(['scarf', 'ushanka', 'scarf', 'cap']) });
      p.g.position.set(-56 + i * 0.95, 0, -109.4 + R(-0.15, 0.15)); p.g.rotation.y = -PI / 2 + R(-0.3, 0.3); scene.add(p.g);
      walkers.push({ p, idle: true, ph: R(0, 6) });
    }
    // ԴՈՒՑ: a marching squad and sentries at the gate
    const SOLDIER = { coat: '#4b5537', pants: '#4b5537', hat: 'ushanka', hatColor: '#3a4130', woman: false, belt: true, star: true, clean: true };
    const soldier = () => VZ.makePerson(SOLDIER);
    for (const sq of W.squads || []) {
      const men = [];
      for (let r = 0; r < sq.rows; r++) for (let c = 0; c < sq.cols; c++) { const p = soldier(); scene.add(p.g); men.push({ p, r, c }); }
      squads.push({ ...sq, men, t: 0, dir: 1, ph: 0 });
    }
    for (const s of W.sentries || []) { const p = soldier(); p.g.position.set(s.x, 0, s.z); p.g.rotation.y = s.ry; scene.add(p.g); walkers.push({ p, idle: true, ph: R(0, 6) }); }
    // grandma Siranush at the church gate, the petrol seller on the highway
    const gm = VZ.makePerson({ coat: '#2a2a2e', pants: '#2a2a2e', hat: 'scarf' });
    gm.g.position.set(W.poi.church.x + 1.5, 0, W.poi.church.z + 2); gm.g.rotation.y = -PI / 2; scene.add(gm.g);
    walkers.push({ p: gm, idle: true, ph: 1 });
    if (W.petrolSeller) {
      const ps = VZ.makePerson({ coat: '#4a4036', hat: 'cap' });
      ps.g.position.set(W.petrolSeller.x, 0, W.petrolSeller.z); scene.add(ps.g);
      walkers.push({ p: ps, idle: true, ph: 2 });
    }
    // Paravakar villagers: old men by the shop, aunt Anahit at her gate, the shepherd, a woman at the spring
    const idle = (o, x, z, ry) => { const p = VZ.makePerson(o); p.g.position.set(x, VZ.ground(x, z), z); p.g.rotation.y = ry; scene.add(p.g); walkers.push({ p, idle: true, ph: R(0, 6) }); return p; };
    for (const m of W.benchMen || []) idle({ coat: pick(['#3a3a3a', '#4a4036', '#2e3a4a']), hat: 'cap' }, m.x, m.z, PI);
    if (W.poi.aunt) idle({ coat: '#5a2a3a', pants: '#2a2a2e', hat: 'scarf' }, W.poi.aunt.x + 1.5, W.poi.aunt.z - 1, PI);
    if (W.flock) {
      const sh = idle({ coat: '#5a4a36', hat: 'ushanka' }, W.flock.x + 16, W.flock.z + 4, -PI / 2);
      const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.9, 5), VZ.col('#5a4030')); staff.position.set(0.05, -0.25, 0.1); sh.aR.add(staff);
      const dog = new THREE.Group(), dm = VZ.col('#d8c8a8');
      const db = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.4, 0.9), dm); db.position.y = 0.55; dog.add(db);
      const dh = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.35), dm); dh.position.set(0, 0.8, 0.55); dog.add(dh);
      for (const [lx, lz] of [[-0.12, -0.3], [0.12, -0.3], [-0.12, 0.3], [0.12, 0.3]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.4, 0.09), dm); l.position.set(lx, 0.2, lz); dog.add(l); }
      dog.traverse((m) => { if (m.isMesh) m.castShadow = true; });
      dog.position.set(W.flock.x + 13, VZ.ground(W.flock.x + 13, W.flock.z + 6), W.flock.z + 6); dog.rotation.y = -PI / 2.5; scene.add(dog);
    }
    if (W.poi.vspring) idle({ coat: '#3a4a3a', hat: 'scarf' }, W.poi.vspring.x + 1.2, W.poi.vspring.z - 1.2, PI);
    // people from extras.js: at the fires, the border post, the reservoir, in Berd
    for (const d of W.idlers) { idle(d.soldier ? SOLDIER : d.child ? { child: true } : d.o || {}, d.x, d.z, d.ry); if (d.warm) walkers[walkers.length - 1].warm = true; }
    setupFires();
    // market people
    const seller = VZ.makePerson({ coat: '#2e3a4a', hat: 'cap' });
    seller.g.position.set(212.5, 0, -33.2); seller.g.rotation.y = 0; scene.add(seller.g);
    walkers.push({ p: seller, idle: true, ph: 0 });
    for (let i = 0; i < 10; i++) {
      const p = VZ.makePerson({ hat: pick(['scarf', 'ushanka', 'none']) });
      p.g.position.set(R(140, 220), 0, pick([-80.5, -62.5, -44.5]) + R(1.2, 2.4)); p.g.rotation.y = R(-PI, PI); scene.add(p.g);
      walkers.push({ p, idle: true, ph: R(0, 6) });
    }
  }
  /* fires in oil drums: a flame sprite each, smoke, and two real lights that follow the player to the nearest fires */
  const fires = [], fireLights = [];
  let fireT = 0;
  function setupFires() {
    for (const f of W.fires) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeU.map.value, color: new THREE.Color(5, 1.9, 0.45), transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      s.position.set(f.x, f.y + 0.1, f.z); scene.add(s); fires.push({ s, f, ph: R(0, 6) });
      W.emitters.push({ x: f.x, y: f.y + 0.4, z: f.z, rate: 1.1, size: 1.1, life: 2.6, acc: 0 });
    }
    for (let i = 0; i < 2; i++) { const l = new THREE.PointLight(0xff8a3a, 0, 13, 1.7); VZ.lin(l.color); scene.add(l); fireLights.push(l); }
  }
  function updateFires(dt) {
    const o = P.inCar ? C : P, t = clock.elapsedTime;
    fireT -= dt;
    if (fireT <= 0) {
      fireT = 0.5;
      for (const f of fires) { f.d = Math.hypot(f.f.x - o.x, f.f.z - o.z); f.s.visible = f.d < 160; }
      const near = fires.filter((f) => f.d < 60).sort((a, b) => a.d - b.d);
      fireLights.forEach((l, i) => { l.userData.on = !!near[i]; if (near[i]) l.position.set(near[i].f.x, near[i].f.y + 0.5, near[i].f.z); });
    }
    for (const f of fires) if (f.s.visible) { const k = 0.75 + 0.25 * Math.sin(t * 11 + f.ph) * Math.sin(t * 7.3 + f.ph * 2); f.s.scale.set(0.75 * k, 1.15 * k, 1); f.s.position.y = f.f.y + 0.1 + 0.12 * k; }
    for (const l of fireLights) l.intensity = l.userData.on ? (2.2 + nightF * 5) * (0.8 + 0.2 * Math.sin(t * 13 + l.position.x)) : 0;
  }
  function updateTraffic(dt) {
    if (!VZ.lodPeople) { VZ.lodPeople = true; for (const w of walkers) VZ.lod.push({ o: w.p.g, d: 200 }); for (const q of squads) for (const m of q.men) VZ.lod.push({ o: m.p.g, d: 220 }); }
    const o = P.inCar ? C : P;
    for (const c of traffic) {
      const here = pathAt(c.path, c.s), ahead = pathAt(c.path, c.s + 6);
      let block = false;
      const fx = Math.sin(here.h), fz = Math.cos(here.h);
      const dx = o.x - here.x, dz = o.z - here.z, fwd = dx * fx + dz * fz, lat = Math.abs(dx * fz - dz * fx);
      if (fwd > 0 && fwd < 11 && lat < 2.6) block = true;
      for (const c2 of traffic) {
        if (c2 === c || c2.pi !== c.pi) continue;
        let ds = c2.s - c.s; ds = ((ds % c.path.total) + c.path.total) % c.path.total;
        if (ds > 0 && ds < 10) { block = true; break; }
      }
      const turn = Math.abs(((ahead.h - here.h + PI * 3) % (PI * 2)) - PI);
      const target = block ? 0 : c.vmax * (turn > 0.3 ? 0.45 : 1);
      c.v = lerp(c.v, target, Math.min(1, dt * (block ? 4 : 1.2)));
      if (block && fwd > 0 && fwd < 11 && lat < 2.6 && c.honked <= 0 && Math.hypot(dx, dz) < 30) { honk(); c.honked = 4; }
      c.honked -= dt;
      c.s += c.v * dt;
      const p = pathAt(c.path, c.s);
      c.h = angLerp(c.h, p.h, dt * 6);
      c.m.position.set(p.x, Math.max(0, VZ.ground(p.x, p.z)), p.z);
      c.m.rotation.y = c.h; VZ.spinWheels(c.m, c.v * dt);
      if (Math.abs(p.x) > 12000) { const sx = Math.sin(c.h) * 1.3, sz = Math.cos(c.h) * 1.3; c.m.rotation.order = 'YXZ'; c.m.rotation.x = -Math.atan2(VZ.ground(p.x + sx, p.z + sz) - VZ.ground(p.x - sx, p.z - sz), 2.6); c.m.position.y += 0.12; } // hilly streets
    }
    for (const w of walkers) {
      const p = w.p;
      if (w.idle) {
        w.ph += dt;
        if (w.y0 === undefined) w.y0 = p.g.position.y;
        if (w.warm) { p.aL.rotation.x = p.aR.rotation.x = -1.05 + Math.sin(w.ph * 0.9) * 0.06; p.eL.rotation.x = p.eR.rotation.x = -0.45; }
        else p.aL.rotation.x = Math.sin(w.ph * 0.8) * 0.08;
        p.g.position.y = w.y0 + Math.sin(w.ph * 1.3) * 0.01;
        continue;
      }
      w.t += (w.dir * w.sp * dt) / w.len;
      if (w.t > 1) { w.t = 1; w.dir = -1; } else if (w.t < 0) { w.t = 0; w.dir = 1; }
      const sx = ((w.B[1] - w.A[1]) / w.len) * (w.side || 0), sz = (-(w.B[0] - w.A[0]) / w.len) * (w.side || 0);
      const x = lerp(w.A[0], w.B[0], w.t) + sx, z = lerp(w.A[1], w.B[1], w.t) + sz;
      p.g.position.set(x, VZ.ground(x, z), z);
      p.g.rotation.y = Math.atan2((w.B[0] - w.A[0]) * w.dir, (w.B[1] - w.A[1]) * w.dir);
      w.ph += dt * w.sp * (p.kid ? 5.6 : 4);
      VZ.poseWalk(p, w.ph, 0.48);
    }
  }
  function updateSquads(dt) {
    for (const s of squads) {
      const len = s.x1 - s.x0;
      s.t += (s.dir * 1.5 * dt) / len;
      if (s.t > 1) { s.t = 1; s.dir = -1; } else if (s.t < 0) { s.t = 0; s.dir = 1; }
      s.ph += dt * 7;
      const lead = s.x0 + len * s.t, ph = s.ph;
      for (const m of s.men) {
        const p = m.p;
        p.g.position.set(lead - s.dir * m.r * 1.6, 0, s.z + (m.c - (s.cols - 1) / 2) * 1.3);
        p.g.rotation.y = s.dir > 0 ? PI / 2 : -PI / 2;
        VZ.poseWalk(p, ph, 0.6);
      }
    }
  }
  const trainState = { dir: 1, wait: 0, stopped: false, horn: false };
  function updateTrain(dt) {
    const T = W.train, ts = trainState;
    if (ts.wait > 0) { ts.wait -= dt; return; }
    const stopX = ts.dir > 0 ? 62 : -62;
    const dToStop = (stopX - T.position.x) * ts.dir;
    let v = 15;
    if (!ts.stopped && dToStop > 0 && dToStop < 120) v = Math.max(1.5, dToStop * 0.14);
    if (!ts.stopped && dToStop > 0 && dToStop < 0.6) { ts.stopped = true; ts.wait = 18; if (Math.abs(P.x) < 300 && Math.abs(P.z - 200) < 200) { beep(233, 1.1, 'sawtooth', 0.05); beep(294, 1.1, 'sawtooth', 0.04); } return; }
    T.position.x += v * dt * ts.dir;
    if (T.position.x > 900 && ts.dir > 0) { ts.dir = -1; ts.stopped = false; ts.wait = 25; T.rotation.y = -PI / 2; }
    if (T.position.x < -900 && ts.dir < 0) { ts.dir = 1; ts.stopped = false; ts.wait = 25; T.rotation.y = PI / 2; }
  }

  /* ---------- player & car ---------- */
  function inputVec() {
    let ix = 0, iz = 0;
    if (keys.KeyW || keys.ArrowUp) iz += 1;
    if (keys.KeyS || keys.ArrowDown) iz -= 1;
    if (keys.KeyA || keys.ArrowLeft) ix -= 1;
    if (keys.KeyD || keys.ArrowRight) ix += 1;
    if (joy.active) { ix += joy.x; if (!P.inCar) iz += joy.y; else if (!keys.KeyW && !keys.KeyS && Math.abs(joy.y) > 0.5) iz += joy.y; } // in the car the stick steers, and drives only when pushed well forward or back
    return [clamp(ix, -1, 1), clamp(iz, -1, 1)];
  }
  let waterWarned = 0;
  function movePlayer(dt) {
    let [ix, iz] = inputVec();
    const l = Math.hypot(ix, iz); if (l > 1) { ix /= l; iz /= l; }
    const run = keys.ShiftLeft || keys.ShiftRight || touchRun;
    const wading = P.y < -0.4;
    const sp = (run ? 8.5 : 4.2) * (wading ? 0.45 : 1);
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const mx = (fx * iz + rx * ix) * sp, mz = (fz * iz + rz * ix) * sp;
    P.x += mx * dt; P.z += mz * dt;
    collide(P, 0.4);
    const g = VZ.ground(P.x, P.z);
    if ((keys.Space || touchJump) && P.ground) { P.vy = 6.5; P.ground = false; }
    P.vy -= 20 * dt; P.y += P.vy * dt;
    if (P.y <= g) { P.y = g; P.vy = 0; P.ground = true; }
    if (wading && clock.elapsedTime - waterWarned > 20) { waterWarned = clock.elapsedTime; toast('Brr!', 'The Pambak is ice-cold. Use a bridge.'); }
    const moving = l > 0.05;
    if (moving) {
      P.face = angLerp(P.face, Math.atan2(mx, mz), dt * 10);
      P.anim += dt * sp * 1.7;
    }
    P.stride = lerp(P.stride || 0, moving ? (run ? 0.85 : 0.5) : 0, Math.min(1, dt * 12));
    VZ.poseWalk(hero, P.anim, P.stride);
    hero.g.position.set(P.x, P.y, P.z);
    hero.g.rotation.y = P.face;
  }
  let shake = 0, fuelWarned = -99;
  /* Driving. The car has momentum of its own: C.v forward and C.lat sideways speed, C.w turning speed.
     The front wheels ask for a turn, the tyres can only give so much of it, and what they cannot hold becomes a slide. */
  const WB = 2.45, GEARS = [0, 6.5, 12, 18.5, 30];
  const toward = (v, t, d) => (v < t ? Math.min(t, v + d) : Math.max(t, v - d));
  // an obstacle pushed the car along (nx, nz): lose the speed into it, keep the speed along it, and swing round if a corner was hit
  function bump(nx, nz, arm) {
    const l = Math.hypot(nx, nz); if (l < 1e-5) return; nx /= l; nz /= l;
    const sx = Math.sin(C.h), sz = Math.cos(C.h), vx = sx * C.v + sz * C.lat, vz = sz * C.v - sx * C.lat, into = vx * nx + vz * nz;
    if (into >= 0) return;
    const j = -into * 1.22, ux = (vx + nx * j) * 0.985, uz = (vz + nz * j) * 0.985;
    C.v = ux * sx + uz * sz; C.lat = ux * sz - uz * sx;
    C.w = clamp(C.w + arm * (nx * sz - nz * sx) * Math.min(j, 10) * 0.14, -2.2, 2.2);
    if (-into > 3.5 && clock.elapsedTime - (C.banged || 0) > 0.25) { C.banged = clock.elapsedTime; shake = Math.min(1, -into / 16); beep(90, 0.25, 'sawtooth', Math.min(0.2, -into * 0.018)); beep(60, 0.3, 'square', Math.min(0.15, -into * 0.013)); }
  }
  function driveStep(dt, th, st, hand, wet) {
    const sp = Math.abs(C.v), fwd = C.v > 0.3, back = C.v < -0.3;
    // engine: strong pull at low speed, little left near the top; the pedal against the motion is the brake
    let acc = 0;
    if (hand) acc = -Math.sign(C.v) * Math.min(5, sp / dt);
    else if (th > 0) acc = back ? 13 * th : 6.4 * th * Math.max(0, 1 - Math.pow(Math.max(0, C.v) / 27, 1.7));
    else if (th < 0) acc = fwd ? 12 * th : 4.2 * th * Math.max(0, 1 - sp / 7.5);
    acc -= C.v * 0.035 + Math.sign(C.v) * Math.min(th ? 0.25 : 1.3, sp / dt); // air and rolling drag, engine braking
    acc -= Math.sin(C.pitch || 0) * (th || sp > 0.6 ? 7 : 0); // slopes; a standing car stays where it is
    C.v += acc * dt; if (!th && Math.abs(C.v) < 0.08) C.v = 0;
    // steering: the wheels take time to turn, and turn less the faster the car goes
    C.si = toward(C.si || 0, st, dt * (Math.sign(st) !== Math.sign(C.si || 0) || Math.abs(st) < Math.abs(C.si) ? 8 : 4.6));
    const slide = hand && sp > 4, hold = (wet ? 16 : 19) * (slide ? 1.4 : 1), lock = Math.min(0.5, Math.atan((WB * hold) / Math.max(1, C.v * C.v)));
    const turn = (C.v * Math.tan(C.si * lock)) / WB;
    C.w = (C.w || 0) + (clamp(turn * (slide ? 1.3 : 1), -2.8, 2.8) - (C.w || 0)) * Math.min(1, dt * (slide ? 5 : 9));
    // the body turns, the momentum does not: part of the speed becomes sideways and the tyres bring it back
    const dh = C.w * dt, c = Math.cos(dh), s = Math.sin(dh), v = C.v, lat = C.lat || 0;
    C.h += dh; C.v = v * c + lat * s; C.lat = lat * c - v * s;
    const grip = (slide ? 1.1 : Math.abs(C.lat) > 4.5 ? 4.5 : 9) * (wet ? 0.72 : 1), keep = Math.exp(-grip * dt), lost = Math.abs(C.lat) * (1 - keep);
    C.lat *= keep; if (!slide && C.v > 1) C.v += lost * 0.35; // a car coming out of a slide keeps some of its speed
    C.v = clamp(C.v, -7.5, 28); C.acc = acc;
    const sx = Math.sin(C.h), sz = Math.cos(C.h);
    C.x += (sx * C.v + sz * C.lat) * dt; C.z += (sz * C.v - sx * C.lat) * dt;
    for (const k of [1.3, -1.3]) {
      const x = C.x + sx * k, z = C.z + sz * k, o = { x, z };
      if (collide(o, 0.95)) { C.x += o.x - x; C.z += o.z - z; bump(o.x - x, o.z - z, k); }
    }
    const other = (x, z, r) => {
      for (const k of [1.2, -1.2]) { const dx = C.x + sx * k - x, dz = C.z + sz * k - z, d = Math.hypot(dx, dz); if (d < r && d > 0.01) { C.x += (dx / d) * (r - d); C.z += (dz / d) * (r - d); bump(dx, dz, k); } }
    };
    for (const t of traffic) { const p = t.m.position; if (Math.abs(p.x - C.x) > 9 || Math.abs(p.z - C.z) > 9) continue; const n = t.m.userData.len > 6 ? [2.4, 0, -2.4] : [1.1, -1.1]; for (const k of n) other(p.x + Math.sin(t.h) * k, p.z + Math.cos(t.h) * k, 1.85); }
    for (const f of fleet) if (f.C !== C && Math.abs(f.C.x - C.x) < 8 && Math.abs(f.C.z - C.z) < 8) for (const k of [1.1, -1.1]) other(f.C.x + Math.sin(f.C.h) * k, f.C.z + Math.cos(f.C.h) * k, 1.8);
  }
  // black tyre marks (dark tracks in the snow), the oldest replaced by the newest
  const marksN = 500; let skid = null, skidI = 0, skidAt = [0, 0];
  function skidMark(x, z, h) {
    if (!skid) {
      skid = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.2, 0.75).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0x15130f, transparent: true, opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), marksN);
      skid.frustumCulled = false; const z0 = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < marksN; i++) skid.setMatrixAt(i, z0); scene.add(skid);
    }
    const o = skidMark.o || (skidMark.o = new THREE.Object3D()); o.rotation.order = 'YXZ';
    const fx = Math.sin(h) * 0.5, fz = Math.cos(h) * 0.5;
    o.position.set(x, VZ.ground(x, z) + (VZ.region(x) === 2 ? 0.2 : 0.07), z); // just above the road surface
    o.rotation.set(-Math.atan2(VZ.ground(x + fx, z + fz) - VZ.ground(x - fx, z - fz), 1), h, 0); o.updateMatrix();
    skid.setMatrixAt(skidI = (skidI + 1) % marksN, o.matrix); skid.instanceMatrix.needsUpdate = true;
  }
  const settleCar = () => { Object.assign(C, { v: 0, lat: 0, w: 0, si: 0, acc: 0, roll: 0, rollV: 0, dip: 0, dipV: 0 }); };
  function driveCar(dt) {
    const [ix, iz] = inputVec(), hand = !!keys.Space, wet = season === 'winter';
    const st = -Math.sign(ix) * Math.pow(Math.abs(ix), 1.35); // small movements of the wheel are small corrections
    const n = Math.max(1, Math.ceil(dt / 0.0125)); for (let i = 0; i < n; i++) driveStep(dt / n, iz, st, hand, wet);
    fuel = 1; // the tank never runs dry
    if (fuel <= 0) {
      C.v = clamp(C.v, -2, 3.5);
      if (clock.elapsedTime - fuelWarned > 25) { fuelWarned = clock.elapsedTime; toast('Out of petrol', 'The Zhiguli crawls on fumes. The roadside sellers are on the western highway.', 5000); }
    }
    if (VZ.ground(C.x, C.z) < -0.5) { C.v = clamp(C.v, -2.5, 2.5); C.lat *= 0.9; }
    const sx = Math.sin(C.h), sz = Math.cos(C.h), gf = VZ.ground(C.x + sx * 1.3, C.z + sz * 1.3), gb = VZ.ground(C.x - sx * 1.3, C.z - sz * 1.3), gl = VZ.ground(C.x + sz * 0.7, C.z - sx * 0.7), gr = VZ.ground(C.x - sz * 0.7, C.z + sx * 0.7);
    const gy = Math.max((gf + gb) / 2, VZ.ground(C.x, C.z)), ease = Math.min(1, dt * 14);
    C.y = C.y === undefined || Math.abs(C.y - gy) > 1.5 ? gy : lerp(C.y, gy, Math.min(1, dt * 22));
    C.pitch = lerp(C.pitch || 0, Math.atan2(gf - gb, 2.6), ease); C.bank = lerp(C.bank || 0, Math.atan2(gl - gr, 1.4), ease);
    car.position.set(C.x, C.y, C.z); car.rotation.set(-C.pitch, C.h, C.bank);
    // the body leans out of the bend and dips under braking, on soft springs
    const spring = (k, goal) => { const kv = k + 'V'; C[kv] = (C[kv] || 0) + ((goal - (C[k] || 0)) * 90 - (C[kv] || 0) * 11) * dt; C[k] = clamp((C[k] || 0) + C[kv] * dt, -0.12, 0.12); };
    spring('roll', clamp(C.v * C.w * 0.0085, -0.085, 0.085)); spring('dip', clamp(-C.acc * 0.0042, -0.045, 0.06));
    const u = car.userData; if (u.body) u.body.rotation.set(C.dip, 0, C.roll + Math.sin(clock.elapsedTime * 31) * 0.0022);
    VZ.spinWheels(car, C.v * dt, C.si * lerp(0.56, 0.2, Math.min(1, Math.abs(C.v) / 20)));
    const slip = Math.abs(C.lat) + (hand && Math.abs(C.v) > 3 ? 2 : 0);
    if (slip > 2.2 && Math.hypot(C.x - skidAt[0], C.z - skidAt[1]) > 0.55) { const dir = Math.atan2(sx * C.v + sz * C.lat, sz * C.v - sx * C.lat); for (const s of [-0.65, 0.65]) skidMark(C.x - sx * 1.2 + sz * s, C.z - sz * 1.2 - sx * s, dir); skidAt = [C.x, C.z]; }
    if (AU.engG) {
      const sp = Math.abs(C.v), g = Math.max(1, GEARS.findIndex((q) => sp < q)), rev = (sp - GEARS[g - 1] * 0.62) / (GEARS[g] - GEARS[g - 1] * 0.62); // the note climbs, then drops with each gear
      C.rev = lerp(C.rev || 0, clamp(rev, 0, 1) + (iz ? 0.12 : 0), Math.min(1, dt * 7));
      AU.engG.gain.value = AU.on ? 0.05 + C.rev * 0.05 + (iz ? 0.025 : 0) : 0;
      AU.eng.frequency.value = 36 + C.rev * 62; AU.eng2.frequency.value = AU.eng.frequency.value / 2;
      if (AU.skidG) AU.skidG.gain.value = lerp(AU.skidG.gain.value, AU.on && slip > 2.2 ? Math.min(0.16, (slip - 1.5) * 0.04) * (wet ? 0.6 : 1) : 0, Math.min(1, dt * 10));
    }
  }

  /* ---------- camera ---------- */
  const ray = new THREE.Raycaster();
  const tgt = new THREE.Vector3(), want = new THREE.Vector3(), dirV = new THREE.Vector3();
  function viewMove(dt) {
    const k = (a, b) => (keys[a] || keys[b] ? 1 : 0), f = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown'), s = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft');
    if (joy.active) { yaw -= joy.x * dt * 1.6; pitch = clamp(pitch + joy.y * dt * 0.9, 0.03, 1.53); }
    const sp = Math.max(8, viewer.dist) * 0.9 * (keys.ShiftLeft || keys.ShiftRight || touchRun ? 2.6 : 1) * dt, cs = Math.cos(yaw), sn = Math.sin(yaw);
    viewer.x += (-sn * f + cs * s) * sp; viewer.z += (-cs * f - sn * s) * sp;
    yaw += (k('KeyE', 'KeyE') - k('KeyQ', 'KeyQ')) * dt * 1.3;
    const zi = k('Equal', 'NumpadAdd') || k('PageUp', 'KeyR'), zo = k('Minus', 'NumpadSubtract') || k('PageDown', 'KeyF'); if (zi || zo) viewer.dist = clamp(viewer.dist * Math.exp((zo - zi) * dt * 1.6), VMIN, VMAX);
    const cx = [0, VZ.SX, VZ.NX][VZ.region(viewer.x)] || 0; viewer.x = clamp(viewer.x, cx - 3400, cx + 3400); viewer.z = clamp(viewer.z, -3400, 3400);
  }
  function updateCamera(dt) {
    if (viewer && started) {
      if (zoomDir) viewer.dist = clamp(viewer.dist * Math.exp(zoomDir * dt * 1.6), VMIN, VMAX);
      const gy = VZ.ground(viewer.x, viewer.z); viewer.y = viewer.y === null ? gy : lerp(viewer.y, gy, Math.min(1, dt * 4));
      tgt.set(viewer.x, viewer.y + 1.5, viewer.z);
      dirV.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      want.copy(tgt).addScaledVector(dirV, viewer.dist); want.y = Math.max(want.y, VZ.ground(want.x, want.z) + 2);
      camera.position.lerp(want, Math.min(1, dt * 10)); camera.lookAt(tgt);
      if (Math.abs(camera.fov - CAM.fov) > 0.05) { camera.fov = lerp(camera.fov, CAM.fov, Math.min(1, dt * 3)); camera.updateProjectionMatrix(); }
      return;
    }
    if (!started) {
      const t = clock.elapsedTime * 0.05;
      camera.position.set(Math.sin(t) * 300, 120, -60 + Math.cos(t) * 300);
      camera.lookAt(0, 10, -40);
      return;
    }
    if (P.inCar) {
      tgt.set(C.x, car.position.y + 1.7, C.z);
      if (CAM.follow && clock.elapsedTime - lastMouse > 1.6) {
        // follows where the car is going, not where its nose points, so a slide can be seen; a little behind, like a tail
        const drift = C.v > 4 ? clamp(Math.atan2(C.lat || 0, C.v), -0.5, 0.5) * 0.6 : 0;
        yaw = angLerp(yaw, C.h + drift + PI, Math.min(1, dt * (1.2 + Math.min(2, Math.abs(C.v) * 0.14))));
        pitch = lerp(pitch, CAM.tilt, dt * 2);
      }
    } else tgt.set(P.x, P.y + 1.6, P.z);
    if (firstPerson && !P.inCar) {
      camera.position.set(P.x, P.y + 1.68, P.z);
      dirV.set(-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
      camera.lookAt(camera.position.clone().add(dirV));
      P.face = yaw + PI;
      return;
    }
    const rush = P.inCar ? Math.min(1, Math.abs(C.v) / 26) : 0, fov = CAM.fov + rush * 11; // speed is felt: the view widens and drops back
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = lerp(camera.fov, fov, Math.min(1, dt * 3)); camera.updateProjectionMatrix(); }
    if (zoomDir) camDist = clamp(camDist * Math.exp(zoomDir * dt * 0.8), ZMIN, ZMAX);
    const dist = P.inCar ? camDist + 3 + rush * 1.6 : camDist;
    dirV.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    ray.set(tgt, dirV); ray.far = dist;
    const hits = ray.intersectObjects(W.solids, false);
    const d = hits.length ? Math.max(1.2, hits[0].distance - 0.4) : dist;
    want.copy(tgt).addScaledVector(dirV, d);
    want.y = Math.max(want.y, VZ.ground(want.x, want.z) + 0.6);
    camera.position.lerp(want, Math.min(1, dt * 12));
    if (shake > 0) { camera.position.x += R(-1, 1) * shake * 0.4; camera.position.y += R(-1, 1) * shake * 0.4; shake = Math.max(0, shake - dt * 2.5); }
    camera.lookAt(tgt);
  }

  /* ---------- HUD tick ---------- */
  let hudT = 0, poiSeen = {};
  function hudTick(dt) {
    hudT += dt;
    if (isTouch) { if (toastT <= 0 && questT > 0) questT -= dt; touchTick(); }
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('on'); }
    if (hudT < 0.15) return;
    hudT = 0;
    $('clock').textContent = fmt(tod);
    $('date').textContent = VZ.t([SDATE[season], REGION[reg()], dayN]);
    $('power').className = power ? 'on' : '';
    $('power').querySelector('span').textContent = VZ.t(power ? 'Electricity on' : ['No electricity · next {0}:00', String(nextPower()).padStart(2, '0')]);
    const o = P.inCar ? C : P;
    const q = QUESTS[qi], t = q.target();
    let hint = '';
    if (busy) hint = '';
    else if (questNear()) hint = questNear().hint;
    else if (petrolNear()) hint = 'E — fill the tank';
    else if (carFirst()) hint = carFirst() === fleet[0] ? 'E — drive the Zhiguli' : 'E — get in the car';
    else if (!P.inCar && busStopNear()) hint = ['', 'E — bus to Paravakar', 'E — bus to Noyemberyan'][busStopNear().to];
    else if (P.inCar) hint = 'E — get out · R — radio · [ ] — change song · H — horn';
    else if (carNear()) hint = carNear() === fleet[0] ? 'E — drive the Zhiguli' : 'E — get in the car';
    $('fuel').querySelector('b').style.width = `${Math.round(fuel * 100)}%`;
    $('fuel').classList.toggle('low', fuel < 0.12);
    $('timer').textContent = qTimer > 0 ? `${Math.floor(qTimer / 60)}:${String(Math.floor(qTimer % 60)).padStart(2, '0')}` : '';
    $('timer').classList.toggle('on', qTimer > 0); $('timer').classList.toggle('late', qTimer > 0 && qTimer < 20);
    if (isTouch && hint.startsWith('E — get out')) hint = ''; // the buttons say it
    $('hint').textContent = isTouch ? VZ.t(hint).replace(/^E — /, '') : VZ.t(hint);
    $('hint').classList.toggle('on', !!hint);
    const md = marks.filter((m) => VZ.region(m.x) === reg()).map((m) => Math.hypot(m.x - o.x, m.z - o.z)).sort((a, b) => a - b)[0];
    $('dist').textContent = (!t ? '' : VZ.region(t.x) !== reg() ? VZ.t('by bus') : VZ.t(['{0} m', Math.round(Math.hypot(t.x - o.x, t.z - o.z))])) + (md !== undefined ? (t ? ' · ' : '') + VZ.t(['mark {0} m', Math.round(md)]) : '');
    for (const p of W.pois) {
      const d = Math.hypot(p.x - o.x, p.z - o.z);
      if (d < (p.r || 28) && (!poiSeen[p.name] || clock.elapsedTime - poiSeen[p.name] > 90)) {
        poiSeen[p.name] = clock.elapsedTime;
        if (toastT <= 0.5) { $('place').querySelector('b').textContent = VZ.t(p.name); $('place').querySelector('span').textContent = VZ.t(p.sub); $('place').classList.add('on'); placeT = 5; }
      }
    }
    if ($('bigmap').classList.contains('on')) drawBigMap();
  }
  let placeT = 0;

  /* ---------- street lamps: a small pool of real lights follows the player to the nearest lamps ---------- */
  const lampLights = [];
  let lampT = 0;
  function updateLampLights(dt) {
    if (!lampLights.length) {
      for (let i = 0; i < 6; i++) { const l = new THREE.PointLight(0xffc27a, 0, 26, 1.6); scene.add(l); lampLights.push(l); }
      VZ.lin(lampLights[0].color); for (const l of lampLights) l.color.copy(lampLights[0].color);
    }
    const on = power && nightF > 0.4;
    lampT -= dt;
    if (on && lampT <= 0) {
      lampT = 0.4;
      const o = P.inCar ? C : P, list = W.inst.lampHead.list;
      const best = list.map((a) => [(a[0] - o.x) ** 2 + (a[2] - o.z) ** 2, a]).sort((a, b) => a[0] - b[0]).slice(0, lampLights.length);
      best.forEach(([, a], i) => lampLights[i].position.set(a[0], a[1] - 0.4, a[2]));
    }
    for (const l of lampLights) l.intensity = on ? 4.5 : 0;
  }

  /* ---------- automatic quality: step down if the frame rate is too low ---------- */
  let aqT = 0, aqN = 0, aqWait = 2, aqCeil = 1, aqLow = 0, aqResize = false, aqUp = 0;
  function autoQuality(dt) {
    if (!started || paused || document.hidden) return;
    aqWait -= dt; if (aqWait > 0) return;
    aqT += dt; aqN++;
    if (aqT < 1.2) return;
    const fps = aqN / aqT; aqT = 0; aqN = 0;
    if (QUAL[quality].retro) return;
    aqCeil = Math.min(1, aqCeil + 0.002); aqUp += 1.2; // forget old slow spots, slowly
    if (fps < 34 && resScale > 0.55) { aqCeil = resScale * 0.97; resScale = Math.max(0.55, resScale * clamp(Math.sqrt(fps / 40), 0.8, 0.95)); aqResize = true; aqWait = 2; aqLow = 0; aqUp = 0; }
    else if (fps > 50 && resScale < aqCeil - 0.03 && aqUp > 20) { resScale = Math.min(aqCeil, resScale * 1.06); aqResize = true; aqWait = 2; aqUp = 0; } // back up only after 20 calm seconds
    else if (fps < 24 && ++aqLow > 3 && !qualityPinned) {
      const i = QORDER.indexOf(quality); aqLow = 0;
      if (i < 2) { setQuality(QORDER[i + 1], false); aqCeil = 1; aqWait = 2; toast(['Graphics: {0}', QUAL[quality].name], [isTouch ? 'Lowered automatically ({0} fps). Choose it in the menu.' : 'Lowered automatically ({0} fps). Press P to choose.', Math.round(fps)]); }
    }
  }

  /* ---------- main loop ---------- */
  const clock = new THREE.Clock(); let shadowTick = 0;
  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, clock.getDelta());
    const active = started && !paused;
    if (paused) { draw(); return; } // the whole world stands still while paused
    if (active && viewer) { tod += (dt / 60) * (fast ? 20 : 1); if (tod >= 24) { tod -= 24; dayN++; } viewMove(dt); }
    else if (active) {
      if (qTimer > 0 && !busy) { qTimer -= dt; if (qTimer <= 0) { qTimer = 0; QUESTS[qi].fail(); } }
      tod += (dt / 60) * (fast ? 20 : 1);
      if (busy) {
        busy.t += dt;
        tod += (busy.hours * dt) / busy.secs;
        $('bar').querySelector('div').style.width = `${Math.min(100, (busy.t / busy.secs) * 100)}%`;
        if (busy.t >= busy.secs) { const d = busy.done; busy = null; $('bar').classList.remove('on'); d(); }
      } else if (P.inCar) driveCar(dt);
      else movePlayer(dt);
      if (!P.inCar && AU.engG) { AU.engG.gain.value = 0; if (AU.skidG) AU.skidG.gain.value = 0; }
      if (tod >= 24) { tod -= 24; dayN++; }
      questTick();
    }
    if (!P.inCar) { car.position.y = VZ.ground(C.x, C.z); }
    updateTraffic(dt);
    VZ.updateLife(dt, camera.position, tod, season);
    { const o = viewer || (P.inCar ? C : P); VZ.PAR.update(o.x, o.z, viewer && viewer.dist > 160 ? 'low' : quality); }
    updateSquads(dt);
    updateCousin(dt);
    updateStrays(dt);
    updateLampLights(dt);
    updateFires(dt);
    updateTrain(dt);
    updateEnv(dt);
    updateSmoke(dt);
    updateSnow(dt);
    // marker
    let t = started ? QUESTS[qi].target() : null;
    if (t && VZ.region(t.x) !== reg()) t = stopFor(t);
    marker.visible = !!t;
    updateMarks();
    if (t) { marker.position.set(t.x, VZ.ground(t.x, t.z), t.z); marker.userData.ring.scale.setScalar(1 + Math.sin(clock.elapsedTime * 3) * 0.12); }
    for (const l of logs) if (!l.got) { l.m.rotation.y += dt; l.m.position.y = 0.2 + Math.sin(clock.elapsedTime * 2 + l.p.x) * 0.12; }
    for (const pk of picks) if (!pk.got) { pk.m.rotation.y += dt * 1.2; pk.m.position.y = VZ.ground(pk.p.x, pk.p.z) + 1.25 + Math.sin(clock.elapsedTime * 2 + pk.p.x) * 0.1; }
    for (const tp of tapes) if (!tp.got) { tp.m.rotation.y += dt * 1.5; tp.m.position.y = VZ.ground(tp.p.x, tp.p.z) + 1 + Math.sin(clock.elapsedTime * 2.2 + tp.i) * 0.15; }
    if (W.wheel && power) { W.wheel.g.rotation.z += dt * 0.06; for (const c of W.wheel.cabs) c.rotation.z = -W.wheel.g.rotation.z; }
    for (const fl of W.flags) {
      const pa = fl.geometry.attributes.position, et = clock.elapsedTime;
      for (let i = 0; i < pa.count; i++) { const x = pa.getX(i); pa.setZ(i, Math.sin(x * 2.2 + et * (2 + wind * 3)) * 0.18 * ((1.8 - x) / 3.6)); }
      pa.needsUpdate = true;
    }
    updateCamera(dt);
    if (started) { drawMini(); hudTick(dt); if (placeT > 0) { placeT -= dt; if (placeT <= 0) $('place').classList.remove('on'); } }
    draw();
    autoQuality(dt);
  }
  function draw() {
    renderer.shadowMap.autoUpdate = false; if (shadowTick++ % 2 === 0) renderer.shadowMap.needsUpdate = true; // sun shadows every other frame
    if (aqResize) { aqResize = false; resize(); }
    VZ.FX.render(scene, camera, { exposure, bloom: 0.55, threshold: 1.1, rays: sunRay.k, sun: sunScreen, rayCol: sunRay.col, time: clock.elapsedTime, retro: !!QUAL[quality].retro });
  }

  /* ---------- car radio panel ---------- */
  VZ.Radio.onChange((s) => {
    $('rTitle').textContent = Array.isArray(s.sub) ? s.title : VZ.t(s.title); // the player's own file names stay as they are
    $('rSub').textContent = VZ.t(s.sub);
    $('rPlay').classList.toggle('lit', s.on);
    $('rClear').hidden = !s.count;
  });
  const rbtn = (id, f) => $(id).addEventListener('click', (e) => { f(); e.currentTarget.blur(); });
  rbtn('rPlay', () => VZ.Radio.toggle());
  rbtn('rNext', () => VZ.Radio.next());
  rbtn('rPrev', () => VZ.Radio.prev());
  rbtn('rClear', () => { VZ.Radio.clearSongs(); toast('Cassettes removed', ''); });
  $('rFile').addEventListener('change', async (e) => {
    const n = await VZ.Radio.addFiles(e.target.files);
    toast(n ? (n > 1 ? ['{0} songs added', n] : '1 song added') : 'No audio files found', n ? 'Playing on the Zhiguli tape deck' : 'Choose MP3 or other audio files');
    e.target.value = ''; e.target.blur();
  });

  VZ.debug = { P, fleet, get W() { return W; }, finishWait() { if (busy) busy.t = busy.secs; }, get cousin() { return !!cousin; }, setQuality, get quality() { return quality; }, get resScale() { return resScale; }, get C() { return C; }, get tod() { return tod; }, set tod(v) { tod = v; }, setQuest, get qi() { return qi; }, inv, look(y, p) { yaw = y; pitch = p; }, get fuel() { return fuel; }, set fuel(v) { fuel = v; }, get timer() { return qTimer; }, set timer(v) { qTimer = v; }, QUESTS, act: () => action(), pause: (v) => togglePause(v), get walkers() { return walkers; }, get marks() { return marks; }, MV, season(s) { season = s; applySeason(); }, viewer: (on) => toggleViewer(on), get view() { return viewer; }, notesText: () => notesText(), tap: (x, z) => toggleMark(x, z, 3), get notes() { return notes; }, get scene() { return scene; } };

  /* ---------- language: repaint what is not refreshed on every tick ---------- */
  let startKey = 'Building the city…';
  const paintStart = () => { $('start').textContent = VZ.t(startKey); };
  paintStart();
  VZ.onLang(() => {
    paintStart(); paintOpts();
    if (!W) return;
    renderQuest(); VZ.Radio.refresh();
    $('place').classList.remove('on'); placeT = 0;
    if (busy) $('bar').querySelector('span').textContent = VZ.t(busy.label);
    if ($('bigmap').classList.contains('on')) { drawBigMap(); $('mapcap').textContent = mapCap(); }
    if (started) { hudTick(0); toast('Language: English', isTouch ? '' : 'Press G to change', 2200); }
  });

  /* ---------- boot ---------- */
  function boot() {
    W = VZ.buildWorld(scene);
    { // Vanadzor is no longer part of the game: everything that stands wholly in it leaves the scene, so it costs nothing each frame
      const v = new THREE.Vector3(), m4 = new THREE.Matrix4(), inV = (x) => Math.abs(x) < 12000;
      const whole = (o) => { // true: all of it lies in the old city
        if (o.isLight || o.isCamera || o.frustumCulled === false) return false;
        if (o.isInstancedMesh) { if (!o.count) return false; for (let i = 0; i < o.count; i += Math.max(1, Math.floor(o.count / 40))) { o.getMatrixAt(i, m4); v.setFromMatrixPosition(m4).applyMatrix4(o.matrixWorld); if (!inV(v.x)) return false; } return true; }
        if (o.isMesh || o.isLine || o.isPoints) { const g = o.geometry; if (!g) return false; if (!g.boundingSphere) g.computeBoundingSphere(); const b = g.boundingSphere; if (!b || !(b.radius < 9000)) return false; v.copy(b.center).applyMatrix4(o.matrixWorld); return inV(v.x - b.radius) && inV(v.x + b.radius) && o.children.every(whole); }
        if (o.children.length) return inV(v.setFromMatrixPosition(o.matrixWorld).x) && o.children.every(whole);
        return false;
      };
      scene.updateMatrixWorld(true); let gone = 0;
      for (const o of [...scene.children]) if (whole(o)) { scene.remove(o); gone++; }
      VZ.lod = VZ.lod.filter((l) => l.o.parent || !inV(l.x ?? l.o.position.x)); W.goneV = gone;
    }
    W.seasonal.roofMap = W.seasonal.roof.map; W.seasonal.sideMap = W.seasonal.side.map; W.seasonal.noyMap = W.seasonal.noyWalk.map;
    buildGrid();
    scene.add(hero.g);
    car = VZ.makeCar('vaz2106', '#ed9224', true, { steer: true, driver: true, plate: '59 SL 868' }); // the orange 2106 car.userData.driver.g.visible = false;
    car.rotation.order = 'YXZ';
    scene.add(car);
    spot = new THREE.SpotLight(0xfff0c8, 0, 60, 0.55, 0.6, 1.2);
    spot.position.set(0, 0.9, 2.1); car.add(spot);
    const st = new THREE.Object3D(); st.position.set(0, -0.5, 12); car.add(st); spot.target = st;
    C = { x: W.carSpawn.x, z: W.carSpawn.z, h: W.carSpawn.h, v: 0, steer: 0 };
    car.position.set(C.x, 0, C.z); car.rotation.y = C.h;
    setupTraffic(); setupFleet();
    const had = load();
    W.tapes.forEach((p, i) => {
      if (tapesGot.includes(i)) return;
      const m = tapeMesh(); m.position.set(p.x, 1, p.z); scene.add(m); tapes.push({ m, p, i, got: false });
    });
    if (qi >= QUESTS.length) qi = QUESTS.length - 1;
    applySeason();
    renderQuest();
    { const keep = { ...inv }; enterQuest(); if (QUESTS[qi].k === 'wood') Object.assign(inv, keep); renderQuest(); }
    VZ.FX.polish(scene);
    for (const s of W.stops) { // a green ring and beam where each bus leaves
      const y = VZ.ground(s.p.x, s.p.z), g = (o) => new THREE.MeshBasicMaterial({ color: 0x5fe08a, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(new THREE.RingGeometry(2.1, 2.6, 40).rotateX(-PI / 2), g(0.75)), beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 26, 10, 1, true), g(0.35));
      ring.position.set(s.p.x, y + 0.25, s.p.z); beam.position.set(s.p.x, y + 13, s.p.z); scene.add(ring, beam);
    }
    const A0 = startR === 1 && VZ.PAR.arch && VZ.PAR.arch.get();
    if (A0) { // outside the village, 16 m before the arch, looking at it: the side of the arch that is farther from the middle of the village
      const ux = Math.sin(A0.a), uz = Math.cos(A0.a), hs = W.regions[1].houses || [], n = hs.length || 1; let mx = 0, mz = 0; for (const p of hs) { mx += p[0][0] / n; mz += p[0][1] / n; }
      const sd = (mx - A0.x) * ux + (mz - A0.z) * uz > 0 ? -1 : 1, dx = -ux * sd, dz = -uz * sd; // (dx, dz): from the player towards the arch
      P.x = VZ.SX + A0.x + ux * sd * 16; P.z = A0.z + uz * sd * 16; yaw = startYaw = Math.atan2(-dx, -dz); pitch = 0.1; camDist = Math.max(camDist, 8); A0.face = Math.atan2(dx, dz);
      C.x = P.x + dz * 3.2 - dx * 1.5; C.z = P.z - dx * 3.2 - dz * 1.5; C.h = A0.face; C.y = undefined; car.position.set(C.x, VZ.ground(C.x, C.z), C.z); car.rotation.set(0, C.h, 0); } // the car waits beside the player, nose to the arch
    else if (startR) { const s = stopIn(startR); P.x = s.x + (startR === 1 ? 4 : 0); P.z = s.z + (startR === 1 ? 0 : 2); }
    hero.g.position.set(P.x, VZ.ground(P.x, P.z), P.z);
    hero.g.rotation.y = A0 ? A0.face : 0;
    $('start').disabled = false;
    startKey = had && qi > 0 ? 'Continue' : 'Start'; paintStart();
    clock.start();
    frame();
  }
  $('start').addEventListener('click', () => {
    if ($('start').disabled) return;
    started = true; questT = 12;
    VZ.screen.full();
    $('title').classList.add('off');
    $('hud').classList.add('on');
    if (isTouch) $('touch').classList.add('on');
    initAudio();
    yaw = startYaw === null ? PI : startYaw; pitch = startYaw === null ? 0.3 : 0.1; P.face = 0;
    P.y = VZ.ground(P.x, P.z);
    camera.position.set(P.x, P.y + 8, P.z - 6);
    const q = QUESTS[qi];
    toast(q.title, qi === 0 ? 'Winter, 1993. The power is on two hours a day.' : 'Welcome back.', 4500);
  });
  setTimeout(() => {
    try { boot(); }
    catch (e) { console.error(e); startKey = ['Could not start: {0}', e.message]; paintStart(); }
  }, 30);
})();
