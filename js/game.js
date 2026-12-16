/* Vanadzor '93 — game: player, car, traffic, day/night, power cuts, quests, HUD */
(function () {
  const { R, pick, ss, clamp, lerp } = VZ;
  const PI = Math.PI;
  const $ = (id) => document.getElementById(id);
  const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

  /* ---------- renderer / scene ---------- */
  const renderer = new THREE.WebGLRenderer({ antialias: false, stencil: false, powerPreference: 'high-performance' });
  renderer.autoClear = false; VZ.renderer = renderer;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  $('app').appendChild(renderer.domElement);
  VZ.FX.init(renderer);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.4, 9000);
  // graphics presets (P cycles them)
  const QUAL = {
    high: { name: 'High', pr: 1.5, msaa: 0, shadow: 4096, span: 95, rays: true },
    medium: { name: 'Medium', pr: 0.85, msaa: 0, shadow: 2048, span: 85, rays: true },
    low: { name: 'Low', pr: 0.7, msaa: 0, shadow: 1024, span: 70, rays: false },
    retro: { name: 'Retro pixels', pr: 0.4, msaa: 0, shadow: 1024, span: 70, rays: false, retro: true },
  };
  const QORDER = ['high', 'medium', 'low', 'retro'];
  let quality = 'high';
  try { quality = localStorage.getItem('vanadzor93-quality') || 'high'; } catch (e) { /* storage off */ }
  if (!QUAL[quality]) quality = 'high';
  let qualityPinned = false;
  try { qualityPinned = !!localStorage.getItem('vanadzor93-quality'); } catch (e) { /* storage off */ }
  const smokeU = { map: { value: VZ.smokeSprite() }, color: { value: new THREE.Color(1, 1, 1) }, scale: { value: 400 } };
  let resScale = 1; // dynamic resolution: lowered while the frame rate is too low
  function resize() {
    const q = QUAL[quality], dpr = Math.min(devicePixelRatio || 1, 2);
    const pr = q.retro ? Math.max(0.35, dpr * 0.4) : Math.min(dpr, q.pr) * resScale;
    renderer.setPixelRatio(pr);
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    const v = new THREE.Vector2(); renderer.getDrawingBufferSize(v);
    VZ.FX.setSize(v.x, v.y, q.msaa);
    smokeU.scale.value = innerHeight * pr * 0.87;
    renderer.domElement.classList.toggle('retro', !!q.retro);
  }
  function applyQuality() {
    const q = QUAL[quality];
    resize();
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
    const spots = [...Object.values(W.poi), ...W.logs, ...W.tapes, C].filter((p) => p && p.x !== undefined);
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
    if (o.x > 12000) { o.x = clamp(o.x, VZ.SX - 2600, VZ.SX + 2600); o.z = clamp(o.z, -2600, 2600); }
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
  let yaw = 0.3, pitch = 0.35, camDist = 7, lastMouse = -9;
  const inv = { bread: 0, wood: 0, kero: 0, water: 0, med: 0, socks: 0, petrol: 0, flour: 0 };
  const ITEMS = { bread: 'Bread', wood: 'Firewood', kero: 'Kerosene', water: 'Water canister', med: 'Medicine', socks: 'Wool socks', petrol: 'Petrol', flour: 'Sack of flour' };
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
    { k: 'flour', ch: 3, title: 'Flour for aunt Anahit', desc: 'Aunt Anahit in Paravakar, the village on the hills above the city, has run out of flour. Buy a sack from the flour trader at the market (by the blue barrels). Press E.',
      target: () => W.poi.kerosene, r: 5, hint: 'E — buy a sack of flour',
      act: () => startWait('Weighing the flour…', 2.5, 0.4, () => { inv.flour = 1; pickupSnd(); toast('A sack of flour', 'Iranian flour, 25 kg. Heavy. The Zhiguli would help.'); advance(); }) },
    { k: 'aunt', ch: 3, title: 'Paravakar', desc: 'Take the road from the north-east corner of the city up into the hills to Paravakar. Aunt Anahit’s house is next to the school, with a blue gate and a walnut tree. Press E at the gate.',
      target: () => W.poi.aunt, r: 5, car: true, hint: 'E — knock on aunt Anahit’s gate',
      act: () => { inv.flour = 0; pickupSnd(); toast('Aunt Anahit', '“Flour! Now I can bake lavash. Before you go: the shepherd lost three sheep up on the slopes. Can you find them?”', 7000); advance(); } },
    { k: 'sheep', ch: 3, title: 'Lost sheep', desc: 'Three sheep wandered off from the flock above the village. Find them on the slopes and walk up to each one to send it back to the flock.', target: () => nearestStray() },
    { k: 'summit', ch: 3, title: 'The mountain above Paravakar', desc: 'Follow the footpath from the east end of the village up the mountain to the cross on the summit.', target: () => W.poi.summit, arrive: 6,
      done: () => { doneSnd(); toast('On the summit', 'Paravakar below, the whole city and the Pambak valley beyond. On a clear day, the mountains of Lori.', 7000); advance(); } },
    { k: 'free', ch: 4, title: 'Free roam', desc: 'All errands done. Explore Vanadzor and Paravakar, find the 8 cassette tapes, or take the bus to Berd in Shamshadin (E at the bus stop on the station square).', target: () => null },
  ];
  const NTASK = QUESTS.length - 1;
  let fuel = 0.3, startInS = false;

  /* ---------- save ---------- */
  const SAVE = 'vanadzor93-save';
  function save() {
    try { localStorage.setItem(SAVE, JSON.stringify({ qi, inv, tapesGot, season, tod, fuel, sh: inS() })); } catch (e) { /* storage off */ }
  }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE) || 'null');
      if (!s) return false;
      qi = s.qi || 0; Object.assign(inv, s.inv || {}); tapesGot = s.tapesGot || []; season = s.season || 'winter'; tod = s.tod ?? tod; fuel = s.fuel ?? fuel; startInS = !!s.sh;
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
    $('toast').querySelector('b').textContent = title;
    $('toast').querySelector('span').textContent = sub;
    $('toast').classList.add('on');
    toastT = ms / 1000;
  }
  const fmt = (t) => String(Math.floor(t)).padStart(2, '0') + ':' + String(Math.floor((t % 1) * 60)).padStart(2, '0');
  function nextPower() { return tod < 7 ? 7 : tod < 19 ? 19 : 7; }
  function renderQuest() {
    const q = QUESTS[qi];
    $('qstep').textContent = qi < NTASK ? `Chapter ${q.ch} · Task ${qi + 1} of ${NTASK}` : 'All tasks done';
    $('qtitle').textContent = q.k === 'wood' ? `${q.title} (${inv.wood}/5)` : q.k === 'sheep' && strays.length ? `${q.title} (${strays.filter((s) => s.got).length}/3)` : q.title;
    $('qdesc').textContent = q.desc;
    const items = Object.keys(ITEMS).filter((k) => inv[k] > 0);
    $('inv').innerHTML = items.length ? items.map((k) => `<li class="got">${ITEMS[k]}<b>${inv[k]}</b></li>`).join('') : '<li>Empty hands</li>';
    $('tapes').textContent = `Cassettes ${tapesGot.length}/8`;
  }
  function setQuest(i) {
    qi = Math.min(i, QUESTS.length - 1);
    renderQuest();
    if (QUESTS[qi].k === 'wood') spawnLogs();
    if (QUESTS[qi].k === 'evening' && !cousin) spawnCousin();
    if (QUESTS[qi].k === 'sheep') spawnStrays();
    save();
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
      if (!left) { toast('All three sheep are back', 'The shepherd waves his stick from across the slope. Aunt Anahit will hear about this.'); advance(); }
      else { toast('Baa!', `The sheep trots back to the flock. ${left} to go.`); renderQuest(); }
    }
  }

  function startWait(label, secs, hours, done) {
    busy = { t: 0, secs, hours, done };
    $('bar').querySelector('span').textContent = label;
    $('bar').classList.add('on');
  }
  /* ---------- travel between Vanadzor and Shamshadin ---------- */
  const inS = () => VZ.inShamshadin(P.inCar ? C.x : P.x);
  function travel(to, after) {
    const f = $('fade');
    f.classList.add('on');
    busy = { t: 0, secs: 1e9, hours: 0, done: () => {} };
    setTimeout(() => {
      const dest = to === 1 ? W.poi.busS : W.poi.busV;
      const dx = dest.x + (to === 1 ? 4 : 0), dz = dest.z + (to === 1 ? 0 : 3);
      if (P.inCar) { C.x = dx + 3; C.z = dz; C.v = 0; C.h = to === 1 ? 0 : PI / 2; car.position.set(C.x, VZ.ground(C.x, C.z), C.z); }
      P.x = dx; P.z = dz; P.y = VZ.ground(P.x, P.z);
      hero.g.position.set(P.x, P.y, P.z);
      camera.position.set(P.x, P.y + 6, P.z + 8);
      tod += 3.5; if (tod >= 24) { tod -= 24; dayN++; }
      envDirty = true;
      busy = null;
      setTimeout(() => f.classList.remove('on'), 400);
      if (after) after();
      save();
    }, 1100);
  }
  function busStopNear() {
    const o = P.inCar ? C : P;
    const s = inS() ? W.poi.busS : W.poi.busV;
    return Math.hypot(s.x - o.x, s.z - o.z) < 6;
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
    if (busStopNear()) {
      if (P.inCar && Math.abs(C.v) > 2) { toast('Stop the car first', ''); return; }
      const to = inS() ? 0 : 1;
      travel(to, () => toast(to ? 'Berd, Shamshadin' : 'Vanadzor', to ? 'The bus winds down through the forests of Tavush.' : 'Back over the pass to Vanadzor.'));
      return;
    }
    if (P.inCar) { exitCar(); return; }
    if (Math.hypot(C.x - P.x, C.z - P.z) < 4.5) { enterCar(); return; }
  }
  /* cousin Gayane follows you on foot after the train */
  function spawnCousin() {
    if (cousin) return;
    const p = VZ.makePerson({ coat: '#7a2a3a', pants: '#2a2a40', hat: 'scarf' });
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
  function enterCar() {
    P.inCar = true; hero.g.visible = false; car.userData.driver.g.visible = true;
    toast('Zhiguli 2106', 'W/S drive · A/D steer · Space brake · R radio · E get out', 3000);
    VZ.Radio.setCar(true);
    if (!radioUsed) { radioUsed = true; VZ.Radio.turnOn(); }
    $('radio').classList.add('on');
  }
  function exitCar() {
    if (Math.abs(C.v) > 3) { toast('Slow down first', ''); return; }
    const lx = C.x + Math.cos(C.h) * 1.8, lz = C.z - Math.sin(C.h) * 1.8;
    P.x = lx; P.z = lz; collide(P, 0.4); P.y = VZ.ground(P.x, P.z);
    P.inCar = false; hero.g.visible = !firstPerson; C.v = 0; car.userData.driver.g.visible = false;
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
    const at = q.arrive && q.target();
    if (at && !busy && Math.hypot(at.x - o.x, at.z - o.z) < q.arrive) {
      if (P.inCar) { if (Math.abs(C.v) < 2) { exitCar(); } else return; }
      if (q.k === 'evening' && cousin && Math.hypot(cousin.p.g.position.x - P.x, cousin.p.g.position.z - P.z) > 8) return;
      q.done();
    }
    for (const t of tapes) if (!t.got && Math.hypot(t.p.x - o.x, t.p.z - o.z) < 2) {
      t.got = true; scene.remove(t.m); tapesGot.push(t.i); pickupSnd();
      toast(`Cassette ${tapesGot.length}/8`, pick(['Bootleg mix — Armenian estrada', 'Russian rock, copied ten times', 'Charles Aznavour, side B', 'Modern Talking, hand-written label', 'Kino — Gruppa krovi', 'Arthur Meschian, live']));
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
    switch (e.code) {
      case 'KeyE': case 'KeyF': action(); break;
      case 'KeyM': toggleMap(); break;
      case 'KeyT': fast = !fast; toast(fast ? 'Time ×20' : 'Normal time', ''); break;
      case 'KeyP': setQuality(QORDER[(QORDER.indexOf(quality) + 1) % QORDER.length], true); toast('Graphics: ' + QUAL[quality].name, 'Press P to change'); break;
      case 'KeyO': season = season === 'winter' ? 'autumn' : 'winter'; applySeason(); toast(season === 'winter' ? 'Winter' : 'Autumn', ''); save(); break;
      case 'KeyV': firstPerson = !firstPerson; hero.g.visible = !firstPerson && !P.inCar; break;
      case 'KeyN': AU.on = !AU.on; if (AU.master) AU.master.gain.value = AU.on ? 0.55 : 0; toast(AU.on ? 'Sound on' : 'Sound off', ''); break;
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
    yaw -= dx * 0.0026;
    pitch = clamp(pitch + dy * 0.0022, firstPerson ? -1.2 : -0.25, firstPerson ? 1.2 : 1.25);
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
    if (document.pointerLockElement === cvs) look(e.movementX, e.movementY);
    else if (dragging && (e.buttons & 1)) look(e.movementX * 1.4, e.movementY * 1.4);
    else if (dragging) { dragging = false; cvs.classList.remove('dragging'); }
  });
  cvs.addEventListener('wheel', (e) => { camDist = clamp(camDist + Math.sign(e.deltaY) * 0.8, 3, 16); e.preventDefault(); }, { passive: false });
  let unlockedAt = -9;
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === cvs) { lockedOnce = true; toast('Mouse captured', 'Press Esc or L to free the mouse', 2500); }
    else if (started && lockedOnce) { unlockedAt = performance.now(); toast('Mouse free', 'Hold the left button and drag to look', 2500); }
  });

  /* touch controls */
  if (isTouch) {
    const jz = $('joy'), knob = $('knob');
    let jid = null, lid = null, lx = 0, ly = 0;
    const jr = () => jz.getBoundingClientRect();
    jz.addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; jid = t.identifier; joy.active = true; e.preventDefault(); }, { passive: false });
    cvs.addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; lid = t.identifier; lx = t.clientX; ly = t.clientY; }, { passive: true });
    addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === jid) {
          const r = jr(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
          let dx = (t.clientX - cx) / (r.width / 2), dy = (t.clientY - cy) / (r.height / 2);
          const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
          joy.x = dx; joy.y = -dy;
          knob.style.transform = `translate(${dx * 38}px,${dy * 38}px)`;
        } else if (t.identifier === lid && started) {
          look((t.clientX - lx) * 2.2, (t.clientY - ly) * 2.2); lx = t.clientX; ly = t.clientY;
        }
      }
    }, { passive: true });
    addEventListener('touchend', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === jid) { jid = null; joy.x = joy.y = 0; joy.active = false; knob.style.transform = ''; }
        if (t.identifier === lid) lid = null;
      }
    });
    const hold = (id, on, off) => { const b = $(id); b.addEventListener('touchstart', (e) => { e.preventDefault(); on(); }, { passive: false }); b.addEventListener('touchend', (e) => { e.preventDefault(); off && off(); }); };
    hold('tE', action);
    hold('tRun', () => { touchRun = true; keys.Space = P.inCar; }, () => { touchRun = false; keys.Space = false; });
    hold('tJump', () => { touchJump = true; }, () => { touchJump = false; });
    hold('tMap', toggleMap);
  }

  function togglePause(force) {
    if (!started) return;
    paused = force ?? !paused;
    if (paused && document.pointerLockElement) document.exitPointerLock();
    $('pause').classList.toggle('on', paused);
  }
  $('resume').addEventListener('click', () => {
    togglePause(false);
  });
  $('restart').addEventListener('click', () => {
    try { localStorage.removeItem(SAVE); } catch (e) { /* ignore */ }
    location.reload();
  });

  /* ---------- big map ---------- */
  function toggleMap() {
    const on = !$('bigmap').classList.contains('on');
    $('bigmap').classList.toggle('on', on);
    if (on && document.pointerLockElement) document.exitPointerLock();
    if (on) { drawBigMap(); $('mapcap').textContent = `${inS() ? 'Shamshadin (Tavush)' : 'Vanadzor'}, 1993 · press M or click to close`; }
  }
  $('bigmap').addEventListener('click', toggleMap);
  function drawBigMap() {
    const c = $('bigc'), g = c.getContext('2d'), S = c.width;
    // show the city core: x/z in [-560, 760] → crop of the 1600m map
    const rg = W.regions[inS() ? 1 : 0], ms = rg.scale;
    const span = inS() ? 1600 : 1560, x0 = rg.cx - span / 2, z0 = rg.cz - span / 2, sc = S / span;
    g.imageSmoothingEnabled = true;
    g.fillStyle = '#ddd6c6'; g.fillRect(0, 0, S, S);
    g.drawImage(rg.map, (x0 - rg.cx + 800) * ms, (z0 - rg.cz + 800) * ms, span * ms, span * ms, 0, 0, S, S);
    const PX = (x) => (x - x0) * sc, PZ = (z) => (z - z0) * sc;
    g.font = '600 12px "PT Sans", sans-serif'; g.textAlign = 'center';
    for (const p of W.pois) {
      if (VZ.inShamshadin(p.x) !== inS()) continue;
      g.fillStyle = '#1d1a17'; g.beginPath(); g.arc(PX(p.x), PZ(p.z), 3, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,250,240,0.85)'; const w = g.measureText(p.name).width + 8;
      g.fillRect(PX(p.x) - w / 2, PZ(p.z) - 21, w, 15);
      g.fillStyle = '#1d1a17'; g.fillText(p.name, PX(p.x), PZ(p.z) - 10);
    }
    let t = QUESTS[qi].target();
    if (t && VZ.inShamshadin(t.x) !== inS()) t = inS() ? W.poi.busS : W.poi.busV;
    if (t) { g.fillStyle = '#e8562f'; g.beginPath(); g.arc(PX(t.x), PZ(t.z), 7, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); }
    const o = P.inCar ? C : P;
    drawArrow(g, PX(o.x), PZ(o.z), P.inCar ? C.h : P.face, 9);
  }
  function drawArrow(g, x, y, h, s) {
    g.save(); g.translate(x, y); g.rotate(-h + PI);
    g.fillStyle = '#e8562f'; g.strokeStyle = '#fff'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.7, s * 0.8); g.lineTo(0, s * 0.35); g.lineTo(-s * 0.7, s * 0.8); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }
  const mini = $('mini'), mg = mini.getContext('2d');
  function drawMini() {
    const S = mini.width, o = P.inCar ? C : P, rg = W.regions[inS() ? 1 : 0], ms = rg.scale;
    const viewM = P.inCar ? 360 : 220; // metres across
    mg.imageSmoothingEnabled = false;
    mg.fillStyle = '#ddd6c6'; mg.fillRect(0, 0, S, S);
    mg.drawImage(rg.map, (o.x - rg.cx - viewM / 2 + 800) * ms, (o.z - rg.cz - viewM / 2 + 800) * ms, viewM * ms, viewM * ms, 0, 0, S, S);
    let t = QUESTS[qi].target();
    if (t && VZ.inShamshadin(t.x) !== inS()) t = inS() ? W.poi.busS : W.poi.busV;
    if (t) {
      let dx = ((t.x - o.x) / viewM) * S, dz = ((t.z - o.z) / viewM) * S;
      const lim = S / 2 - 8, m = Math.max(Math.abs(dx), Math.abs(dz));
      if (m > lim) { dx *= lim / m; dz *= lim / m; }
      mg.fillStyle = '#e8562f'; mg.strokeStyle = '#fff'; mg.lineWidth = 2;
      mg.beginPath(); mg.arc(S / 2 + dx, S / 2 + dz, 6, 0, 7); mg.fill(); mg.stroke();
    }
    drawArrow(mg, S / 2, S / 2, P.inCar ? C.h : P.face, 8);
  }

  /* ---------- season / environment ---------- */
  const tmpC = new THREE.Color(), tmpC2 = new THREE.Color();
  const CL = (h) => new THREE.Color(h);
  const SKY = {
    winter: { top: CL('#6f8aa6'), hor: CL('#c3ccd4'), dens: 0.0026, cover: 0.62, lit: CL('#e8eaee'), dark: CL('#8a929e') },
    autumn: { top: CL('#4f86bf'), hor: CL('#cdd8e0'), dens: 0.0012, cover: 0.42, lit: CL('#ffffff'), dark: CL('#9aa4b0') },
    nTop: CL('#03050a'), nHor: CL('#121826'), dTop: CL('#3d4a6a'), dHor: CL('#f08a50'),
  };
  function applySeason() {
    const wn = season === 'winter';
    W.paintTerrain(season);
    const rm = W.seasonal.roof;
    rm.map = wn ? null : W.seasonal.roofMap; VZ.setLin(rm.color, wn ? '#e4e8ec' : '#ffffff'); rm.roughness = wn ? 0.75 : 0.85; rm.needsUpdate = true;
    VZ.trees.season(season);
    VZ.setLin(W.seasonal.water.color, wn ? '#5a6a70' : '#3a4c52');
    // winter: bare branches read as grey-brown masses
    VZ.setLin(W.seasonal.crown.color, wn ? '#7a6e66' : '#ffffff'); W.seasonal.crown.transparent = wn; W.seasonal.crown.opacity = wn ? 0.55 : 1; W.seasonal.crown.depthWrite = !wn; W.seasonal.crown.needsUpdate = true;
    for (const k of ['dirt', 'dirtV']) if (W.seasonal[k]) VZ.setLin(W.seasonal[k].color, wn ? '#c4c0b8' : '#806a50');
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
    scene.fog.density = S.dens * lerp(1.5, 1, dayF);
    // sun by day, moon by night
    const L = dayF > 0.02 ? sd : moon;
    sun.intensity = dayF > 0.02 ? dayF * (wn ? 2.6 : 3.2) * (1 - dusk * 0.35) : (1 - dayF) * 0.22;
    VZ.setLin(sun.color, dayF > 0.02 ? '#fff0dc' : '#9fb4e0');
    if (dayF > 0.02) sun.color.lerp(CL('#ff9850').convertSRGBToLinear(), dusk * 0.7);
    // shadow camera follows the player, snapped to shadow-map texels so edges do not shimmer
    const focus = P.inCar ? C : P;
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
      toast(power ? 'The electricity is on' : 'Power cut', power ? 'Two hours. Everyone rushes to charge, cook and watch TV.' : `Back to candles and kerosene lamps. Next power at ${String(nextPower()).padStart(2, '0')}:00.`);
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
      const path = buildPath(offsetPath(pd.pts, 3));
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
    const soldier = () => VZ.makePerson({ coat: '#4b5537', pants: '#4b5537', hat: 'ushanka', hatColor: '#3a4130', woman: false, belt: true, star: true, clean: true });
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
    }
    for (const w of walkers) {
      const p = w.p;
      if (w.idle) {
        w.ph += dt;
        p.aL.rotation.x = Math.sin(w.ph * 0.8) * 0.08; p.g.position.y = Math.sin(w.ph * 1.3) * 0.01;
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
    if (joy.active) { ix += joy.x; iz += joy.y; }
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
  let shake = 0;
  function driveCar(dt) {
    let [ix, iz] = inputVec();
    const th = iz, st = -ix;
    if (th > 0) C.v += (C.v < 0 ? 16 : 7.5) * th * dt;
    else if (th < 0) C.v += (C.v > 0 ? 16 : 5) * th * dt;
    else C.v -= Math.sign(C.v) * Math.min(Math.abs(C.v), 2.5 * dt);
    if (keys.Space) C.v -= Math.sign(C.v) * Math.min(Math.abs(C.v), 22 * dt);
    C.v = clamp(C.v, -7, 27);
    fuel = Math.max(0, fuel - Math.abs(C.v) * dt * 0.00004);
    const g0 = VZ.ground(C.x, C.z);
    if (g0 < -0.5) C.v = clamp(C.v, -2.5, 2.5);
    C.steer = lerp(C.steer, st * 0.55, Math.min(1, dt * 5));
    C.h += (C.steer * C.v * dt) / 2.5;
    const sx = Math.sin(C.h), sz = Math.cos(C.h);
    C.x += sx * C.v * dt; C.z += sz * C.v * dt;
    let hit = false;
    for (const k of [1.3, -1.3]) {
      const o = { x: C.x + sx * k, z: C.z + sz * k };
      if (collide(o, 0.95)) { hit = true; C.x = o.x - sx * k; C.z = o.z - sz * k; }
    }
    for (const t of traffic) {
      const dx = C.x - t.m.position.x, dz = C.z - t.m.position.z, d = Math.hypot(dx, dz);
      const rr = t.m.userData.len > 6 ? 4.2 : 2.6;
      if (d < rr && d > 0.01) { C.x = t.m.position.x + (dx / d) * rr; C.z = t.m.position.z + (dz / d) * rr; hit = true; }
    }
    if (hit) {
      if (Math.abs(C.v) > 6) { shake = Math.min(1, Math.abs(C.v) / 20); beep(90, 0.25, 'sawtooth', 0.2); beep(60, 0.3, 'square', 0.15); }
      C.v *= -0.25;
    }
    const gf = VZ.ground(C.x + sx * 1.3, C.z + sz * 1.3), gb = VZ.ground(C.x - sx * 1.3, C.z - sz * 1.3);
    const gy = Math.max(gf, gb, VZ.ground(C.x, C.z));
    car.position.set(C.x, gy, C.z);
    car.rotation.set(-Math.atan2(gf - gb, 2.6), C.h, Math.sin(clock.elapsedTime * 30) * 0.004 * Math.min(1, Math.abs(C.v)));
    VZ.spinWheels(car, C.v * dt, C.steer);
    if (AU.engG) {
      AU.engG.gain.value = AU.on ? 0.06 + Math.min(0.08, Math.abs(C.v) * 0.004) : 0;
      AU.eng.frequency.value = 38 + Math.abs(C.v) * 4.5 + (iz !== 0 ? 8 : 0);
      AU.eng2.frequency.value = AU.eng.frequency.value / 2;
    }
  }

  /* ---------- camera ---------- */
  const ray = new THREE.Raycaster();
  const tgt = new THREE.Vector3(), want = new THREE.Vector3(), dirV = new THREE.Vector3();
  function updateCamera(dt) {
    if (!started) {
      const t = clock.elapsedTime * 0.05;
      camera.position.set(Math.sin(t) * 300, 120, -60 + Math.cos(t) * 300);
      camera.lookAt(0, 10, -40);
      return;
    }
    if (P.inCar) {
      tgt.set(C.x, car.position.y + 1.7, C.z);
      if (clock.elapsedTime - lastMouse > 1.6) {
        yaw = angLerp(yaw, C.h + PI, dt * 2.5);
        pitch = lerp(pitch, 0.22, dt * 2);
      }
    } else tgt.set(P.x, P.y + 1.6, P.z);
    if (firstPerson && !P.inCar) {
      camera.position.set(P.x, P.y + 1.68, P.z);
      dirV.set(-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
      camera.lookAt(camera.position.clone().add(dirV));
      P.face = yaw + PI;
      return;
    }
    const dist = P.inCar ? camDist + 3 : camDist;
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
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('on'); }
    if (hudT < 0.15) return;
    hudT = 0;
    $('clock').textContent = fmt(tod);
    $('date').textContent = `${inS() ? 'Shamshadin' : 'Vanadzor'} · ${season === 'winter' ? 'January' : 'October'} 1993 · day ${dayN}`;
    $('power').className = power ? 'on' : '';
    $('power').querySelector('span').textContent = power ? 'Electricity on' : `No electricity · next ${String(nextPower()).padStart(2, '0')}:00`;
    const o = P.inCar ? C : P;
    const q = QUESTS[qi], t = q.target();
    let hint = '';
    if (busy) hint = '';
    else if (questNear()) hint = questNear().hint;
    else if (busStopNear()) hint = inS() ? 'E — bus to Vanadzor' : 'E — bus to Shamshadin';
    else if (P.inCar) hint = 'E — get out · R — radio · [ ] — change song · H — horn';
    else if (Math.hypot(C.x - P.x, C.z - P.z) < 4.5) hint = 'E — drive the Zhiguli';
    $('hint').textContent = hint;
    $('hint').classList.toggle('on', !!hint);
    $('dist').textContent = !t ? '' : VZ.inShamshadin(t.x) !== inS() ? 'by bus' : `${Math.round(Math.hypot(t.x - o.x, t.z - o.z))} m`;
    for (const p of W.pois) {
      const d = Math.hypot(p.x - o.x, p.z - o.z);
      if (d < (p.r || 28) && (!poiSeen[p.name] || clock.elapsedTime - poiSeen[p.name] > 90)) {
        poiSeen[p.name] = clock.elapsedTime;
        if (toastT <= 0.5) { $('place').querySelector('b').textContent = p.name; $('place').querySelector('span').textContent = p.sub; $('place').classList.add('on'); placeT = 5; }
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
  let aqT = 0, aqN = 0, aqWait = 2, aqCeil = 1, aqLow = 0;
  function autoQuality(dt) {
    if (!started || paused || document.hidden) return;
    aqWait -= dt; if (aqWait > 0) return;
    aqT += dt; aqN++;
    if (aqT < 1.2) return;
    const fps = aqN / aqT; aqT = 0; aqN = 0;
    if (QUAL[quality].retro) return;
    aqCeil = Math.min(1, aqCeil + 0.01); // forget old slow spots little by little
    if (fps < 31 && resScale > 0.7) { aqCeil = resScale * 0.97; resScale = Math.max(0.7, resScale * clamp(Math.sqrt(fps / 36), 0.85, 0.96)); resize(); aqWait = 0.6; aqLow = 0; }
    else if (fps > 42 && resScale < aqCeil) { resScale = Math.min(aqCeil, resScale * 1.06); resize(); aqWait = 1.5; }
    else if (fps < 24 && ++aqLow > 3 && !qualityPinned) {
      const i = QORDER.indexOf(quality); aqLow = 0;
      if (i < 2) { setQuality(QORDER[i + 1], false); aqCeil = 1; aqWait = 2; toast('Graphics: ' + QUAL[quality].name, `Lowered automatically (${Math.round(fps)} fps). Press P to choose.`); }
    }
  }

  /* ---------- main loop ---------- */
  const clock = new THREE.Clock(); let shadowTick = 0;
  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, clock.getDelta());
    const active = started && !paused;
    if (active) {
      tod += (dt / 60) * (fast ? 20 : 1);
      if (busy) {
        busy.t += dt;
        tod += (busy.hours * dt) / busy.secs;
        $('bar').querySelector('div').style.width = `${Math.min(100, (busy.t / busy.secs) * 100)}%`;
        if (busy.t >= busy.secs) { const d = busy.done; busy = null; $('bar').classList.remove('on'); d(); }
      } else if (P.inCar) driveCar(dt);
      else movePlayer(dt);
      if (!P.inCar && AU.engG) AU.engG.gain.value = 0;
      if (tod >= 24) { tod -= 24; dayN++; }
      questTick();
    }
    if (!P.inCar) { car.position.y = VZ.ground(C.x, C.z); }
    updateTraffic(dt);
    VZ.updateLife(dt, camera.position, tod, season);
    updateSquads(dt);
    updateCousin(dt);
    updateStrays(dt);
    updateLampLights(dt);
    updateTrain(dt);
    updateEnv(dt);
    updateSmoke(dt);
    updateSnow(dt);
    // marker
    let t = started ? QUESTS[qi].target() : null;
    if (t && VZ.inShamshadin(t.x) !== inS()) t = inS() ? W.poi.busS : W.poi.busV;
    marker.visible = !!t;
    if (t) { marker.position.set(t.x, VZ.ground(t.x, t.z), t.z); marker.userData.ring.scale.setScalar(1 + Math.sin(clock.elapsedTime * 3) * 0.12); }
    for (const l of logs) if (!l.got) { l.m.rotation.y += dt; l.m.position.y = 0.2 + Math.sin(clock.elapsedTime * 2 + l.p.x) * 0.12; }
    for (const tp of tapes) if (!tp.got) { tp.m.rotation.y += dt * 1.5; tp.m.position.y = VZ.ground(tp.p.x, tp.p.z) + 1 + Math.sin(clock.elapsedTime * 2.2 + tp.i) * 0.15; }
    if (W.wheel && power) { W.wheel.g.rotation.z += dt * 0.06; for (const c of W.wheel.cabs) c.rotation.z = -W.wheel.g.rotation.z; }
    for (const fl of W.flags) {
      const pa = fl.geometry.attributes.position, et = clock.elapsedTime;
      for (let i = 0; i < pa.count; i++) { const x = pa.getX(i); pa.setZ(i, Math.sin(x * 2.2 + et * (2 + wind * 3)) * 0.18 * ((1.8 - x) / 3.6)); }
      pa.needsUpdate = true;
    }
    updateCamera(dt);
    if (started) { drawMini(); hudTick(dt); if (placeT > 0) { placeT -= dt; if (placeT <= 0) $('place').classList.remove('on'); } }
    renderer.shadowMap.autoUpdate = false; if (shadowTick++ % 2 === 0) renderer.shadowMap.needsUpdate = true; // sun shadows every other frame
    VZ.FX.render(scene, camera, { exposure, bloom: 0.55, threshold: 1.1, rays: sunRay.k, sun: sunScreen, rayCol: sunRay.col, time: clock.elapsedTime, retro: !!QUAL[quality].retro });
    autoQuality(dt);
  }

  /* ---------- car radio panel ---------- */
  VZ.Radio.onChange((s) => {
    $('rTitle').textContent = s.title;
    $('rSub').textContent = s.sub;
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
    toast(n ? `${n} song${n > 1 ? 's' : ''} added` : 'No audio files found', n ? 'Playing on the Zhiguli tape deck' : 'Choose MP3 or other audio files');
    e.target.value = ''; e.target.blur();
  });

  VZ.debug = { P, get W() { return W; }, finishWait() { if (busy) busy.t = busy.secs; }, get cousin() { return !!cousin; }, setQuality, get quality() { return quality; }, get resScale() { return resScale; }, get C() { return C; }, get tod() { return tod; }, set tod(v) { tod = v; }, setQuest, get qi() { return qi; }, inv, look(y, p) { yaw = y; pitch = p; } };

  /* ---------- boot ---------- */
  function boot() {
    W = VZ.buildWorld(scene);
    W.seasonal.roofMap = W.seasonal.roof.map;
    buildGrid();
    scene.add(hero.g);
    car = VZ.makeCar('vaz2106', '#c9b98a', true, { steer: true, driver: true }); car.userData.driver.g.visible = false;
    car.rotation.order = 'YXZ';
    scene.add(car);
    spot = new THREE.SpotLight(0xfff0c8, 0, 60, 0.55, 0.6, 1.2);
    spot.position.set(0, 0.9, 2.1); car.add(spot);
    const st = new THREE.Object3D(); st.position.set(0, -0.5, 12); car.add(st); spot.target = st;
    C = { x: W.carSpawn.x, z: W.carSpawn.z, h: W.carSpawn.h, v: 0, steer: 0 };
    car.position.set(C.x, 0, C.z); car.rotation.y = C.h;
    setupTraffic();
    const had = load();
    W.tapes.forEach((p, i) => {
      if (tapesGot.includes(i)) return;
      const m = tapeMesh(); m.position.set(p.x, 1, p.z); scene.add(m); tapes.push({ m, p, i, got: false });
    });
    if (qi >= QUESTS.length) qi = QUESTS.length - 1;
    applySeason();
    renderQuest();
    if (QUESTS[qi].k === 'wood') spawnLogs();
    if (QUESTS[qi].k === 'evening') spawnCousin();
    if (QUESTS[qi].k === 'sheep') spawnStrays();
    VZ.FX.polish(scene);
    if (startInS) { P.x = W.poi.busS.x + 4; P.z = W.poi.busS.z; }
    hero.g.position.set(P.x, VZ.ground(P.x, P.z), P.z);
    hero.g.rotation.y = 0;
    $('start').disabled = false;
    $('start').textContent = had && qi > 0 ? 'Continue' : 'Start';
    clock.start();
    frame();
  }
  $('start').addEventListener('click', () => {
    if ($('start').disabled) return;
    started = true;
    $('title').classList.add('off');
    $('hud').classList.add('on');
    if (isTouch) $('touch').classList.add('on');
    initAudio();
    yaw = PI; pitch = 0.3; P.face = 0;
    P.y = VZ.ground(P.x, P.z);
    camera.position.set(P.x, P.y + 8, P.z - 6);
    const q = QUESTS[qi];
    toast(q.title, qi === 0 ? 'Winter, 1993. The power is on two hours a day.' : 'Welcome back.', 4500);
  });
  setTimeout(() => {
    try { boot(); }
    catch (e) { console.error(e); $('start').textContent = 'Could not start: ' + e.message; }
  }, 30);
})();
