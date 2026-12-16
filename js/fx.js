/* Vanadzor '93 — rendering: HDR pipeline, bloom, light shafts, ACES tone mapping, grading, height fog, sky lighting */
(function () {
  const FX = (VZ.FX = {});

  /* ---------- world-space height fog (replaces three's fog chunks for every material) ---------- */
  THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogW;\n#endif\n';
  THREE.ShaderChunk.fog_vertex = [
    '#ifdef USE_FOG',
    ' vFogW = vec3(dot(viewMatrix[0].xyz, mvPosition.xyz), dot(viewMatrix[1].xyz, mvPosition.xyz), dot(viewMatrix[2].xyz, mvPosition.xyz));',
    '#endif', '',
  ].join('\n');
  THREE.ShaderChunk.fog_pars_fragment = [
    '#ifdef USE_FOG',
    ' uniform vec3 fogColor; varying vec3 vFogW;',
    ' #ifdef FOG_EXP2', '  uniform float fogDensity;', ' #else', '  uniform float fogNear; uniform float fogFar;', ' #endif',
    '#endif', '',
  ].join('\n');
  THREE.ShaderChunk.fog_fragment = [
    '#ifdef USE_FOG',
    ' float fogDist = length(vFogW);',
    ' #ifdef FOG_EXP2',
    '  const float fogFall = 0.0065;',
    '  float fogK = fogFall * vFogW.y;',
    '  float fogAmt = fogDensity * exp(-fogFall * max(cameraPosition.y, 0.0)) * fogDist * (abs(fogK) > 0.0001 ? (1.0 - exp(-fogK)) / fogK : 1.0);',
    '  float fogFactor = 1.0 - exp(-fogAmt);',
    ' #else',
    '  float fogFactor = smoothstep(fogNear, fogFar, fogDist);',
    ' #endif',
    ' gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, clamp(fogFactor, 0.0, 1.0));',
    '#endif', '',
  ].join('\n');

  /* ---------- post-processing ---------- */
  let R, T = {}, M = {}, qs, qc, quad, w = 1, h = 1, opt = { msaa: 0 }, floatType;
  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const pass = (fs, uniforms, extra) =>
    new THREE.ShaderMaterial(Object.assign({ uniforms, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false }, extra || {}));

  const FS = {
    bright: [
      'uniform sampler2D t; uniform vec2 px; uniform float th; varying vec2 vUv;',
      'vec3 s(vec2 o){ return min(texture2D(t, vUv + o * px).rgb, vec3(48.0)); }',
      'void main(){',
      ' vec3 c = (s(vec2(-1.0,-1.0)) + s(vec2(1.0,-1.0)) + s(vec2(-1.0,1.0)) + s(vec2(1.0,1.0))) * 0.25;',
      ' float l = max(c.r, max(c.g, c.b)); float knee = th * 0.5;',
      ' float sw = clamp(l - th + knee, 0.0, 2.0 * knee); sw = sw * sw / (4.0 * knee + 1e-4);',
      ' gl_FragColor = vec4(c * max(sw, l - th) / max(l, 1e-4), 1.0); }',
    ].join('\n'),
    down: [
      'uniform sampler2D t; uniform vec2 px; varying vec2 vUv;',
      'vec3 s(float x, float y){ return texture2D(t, vUv + vec2(x, y) * px).rgb; }',
      'void main(){',
      ' vec3 r = s(0.0,0.0) * 0.125;',
      ' r += (s(-2.0,2.0) + s(2.0,2.0) + s(-2.0,-2.0) + s(2.0,-2.0)) * 0.03125;',
      ' r += (s(0.0,2.0) + s(-2.0,0.0) + s(2.0,0.0) + s(0.0,-2.0)) * 0.0625;',
      ' r += (s(-1.0,1.0) + s(1.0,1.0) + s(-1.0,-1.0) + s(1.0,-1.0)) * 0.125;',
      ' gl_FragColor = vec4(r, 1.0); }',
    ].join('\n'),
    up: [
      'uniform sampler2D t; uniform vec2 px; uniform float k; varying vec2 vUv;',
      'vec3 s(float x, float y){ return texture2D(t, vUv + vec2(x, y) * px).rgb; }',
      'void main(){',
      ' vec3 r = s(0.0,0.0) * 4.0 + (s(-1.0,0.0) + s(1.0,0.0) + s(0.0,1.0) + s(0.0,-1.0)) * 2.0 + s(-1.0,-1.0) + s(1.0,-1.0) + s(-1.0,1.0) + s(1.0,1.0);',
      ' gl_FragColor = vec4(r / 16.0 * k, 1.0); }',
    ].join('\n'),
    sunMask: [
      'uniform sampler2D t; uniform vec2 sun; uniform float aspect; varying vec2 vUv;',
      'void main(){ vec4 s = texture2D(t, vUv); vec3 c = min(s.rgb, vec3(30.0)) * (1.0 - s.a); float l = max(c.r, max(c.g, c.b));',
      ' vec2 d = vUv - sun; d.x *= aspect; float f = exp(-dot(d, d) * 10.0);',
      ' gl_FragColor = vec4(c * smoothstep(1.2, 5.0, l) * f, 1.0); }',
    ].join('\n'),
    rays: [
      'uniform sampler2D t; uniform vec2 sun; varying vec2 vUv;',
      'void main(){ vec2 d = (sun - vUv) * (0.95 / 40.0);',
      ' float j = fract(sin(dot(vUv, vec2(12.9898, 78.233))) * 43758.5453);',
      ' vec2 uv = vUv + d * j; float wgt = 1.0; vec3 acc = vec3(0.0);',
      ' for (int i = 0; i < 40; i++) { acc += texture2D(t, uv).rgb * wgt; wgt *= 0.955; uv += d; }',
      ' gl_FragColor = vec4(acc / 20.0, 1.0); }',
    ].join('\n'),
    comp: [
      'uniform sampler2D tS; uniform sampler2D tB; uniform sampler2D tR;',
      'uniform float exposure; uniform float bloom; uniform float time; uniform float grain; uniform float vig; uniform float sat; uniform float ca;',
      'uniform vec3 rayCol; uniform vec3 lift; uniform vec3 gain; uniform vec2 res;',
      'varying vec2 vUv;',
      'vec3 fit(vec3 v){ vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }',
      'vec3 aces(vec3 c){',
      ' const mat3 I = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));',
      ' const mat3 O = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));',
      ' return clamp(O * fit(I * c), 0.0, 1.0); }',
      'vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c)); }',
      'float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }',
      'void main(){',
      ' vec2 d = vUv - 0.5; float r2 = dot(d, d);',
      ' vec3 c = vec3(texture2D(tS, vUv - d * ca * r2).r, texture2D(tS, vUv).g, texture2D(tS, vUv + d * ca * r2).b);',
      ' c += texture2D(tB, vUv).rgb * bloom;',
      ' c += texture2D(tR, vUv).rgb * rayCol;',
      ' c = aces(c * exposure);',
      ' c = srgb(c);',
      ' float l = dot(c, vec3(0.2126, 0.7152, 0.0722));',
      ' c = mix(vec3(l), c, sat);',
      ' c = c * gain + lift * (1.0 - c);',
      ' vec2 v = d * vec2(res.x / res.y, 1.0);',
      ' c *= mix(1.0, smoothstep(1.05, 0.25, length(v)), vig);',
      ' c += (hash(vUv * res + fract(time) * 91.0) - 0.5) * grain;',
      ' gl_FragColor = vec4(c, 1.0); }',
    ].join('\n'),
    // edge smoothing on the finished picture: far cheaper than multisampling on integrated graphics
    fxaa: [
      'uniform sampler2D t; uniform vec2 px; uniform float time; uniform float grain; varying vec2 vUv;',
      'float L(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }',
      'float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }',
      'void main(){',
      ' vec3 m = texture2D(t, vUv).rgb; float lm = L(m);',
      ' float a = L(texture2D(t, vUv + vec2(-1.0, -1.0) * px).rgb), b = L(texture2D(t, vUv + vec2(1.0, -1.0) * px).rgb);',
      ' float c = L(texture2D(t, vUv + vec2(-1.0, 1.0) * px).rgb), e = L(texture2D(t, vUv + vec2(1.0, 1.0) * px).rgb);',
      ' float lo = min(lm, min(min(a, b), min(c, e))), hi = max(lm, max(max(a, b), max(c, e)));',
      ' vec3 o = m;',
      ' if (hi - lo > max(0.035, hi * 0.11)) {',
      '  vec2 d = vec2(-((a + b) - (c + e)), (a + c) - (b + e));',
      '  float r = max((a + b + c + e) * 0.03125, 0.0078125);',
      '  d = clamp(d / (min(abs(d.x), abs(d.y)) + r), -8.0, 8.0) * px;',
      '  vec3 p = 0.5 * (texture2D(t, vUv - d * 0.16667).rgb + texture2D(t, vUv + d * 0.16667).rgb);',
      '  vec3 q = p * 0.5 + 0.25 * (texture2D(t, vUv - d * 0.5).rgb + texture2D(t, vUv + d * 0.5).rgb);',
      '  float lq = L(q); o = (lq < lo || lq > hi) ? p : q;',
      ' }',
      ' gl_FragColor = vec4(o + (hash(vUv / px + fract(time) * 91.0) - 0.5) * grain, 1.0); }',
    ].join('\n'),
  };

  const NM = 6; // bloom mip levels
  function mkRT(ww, hh, depth) {
    return new THREE.WebGLRenderTarget(ww, hh, {
      type: floatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
      depthBuffer: !!depth, stencilBuffer: !!depth,
    });
  }

  FX.init = function (renderer) {
    R = renderer;
    const gl = R.getContext();
    const half = R.capabilities.isWebGL2 ? !!R.extensions.get('EXT_color_buffer_float') : !!(R.extensions.get('OES_texture_half_float') && R.extensions.get('EXT_color_buffer_half_float'));
    floatType = half ? THREE.HalfFloatType : THREE.UnsignedByteType;
    FX.hdr = half;
    FX.maxAniso = R.capabilities.getMaxAnisotropy();
    qs = new THREE.Scene(); qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; qs.add(quad);
    M.bright = pass(FS.bright, { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 1.0 } });
    M.down = pass(FS.down, { t: { value: null }, px: { value: new THREE.Vector2() } });
    M.up = pass(FS.up, { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, { blending: THREE.AdditiveBlending, transparent: true });
    M.sunMask = pass(FS.sunMask, { t: { value: null }, sun: { value: new THREE.Vector2() }, aspect: { value: 1 } });
    M.rays = pass(FS.rays, { t: { value: null }, sun: { value: new THREE.Vector2() } });
    M.comp = pass(FS.comp, {
      tS: { value: null }, tB: { value: null }, tR: { value: null },
      exposure: { value: 1 }, bloom: { value: 0.6 }, time: { value: 0 }, grain: { value: 0.03 }, vig: { value: 0.55 }, sat: { value: 1.0 }, ca: { value: 0.012 },
      rayCol: { value: new THREE.Vector3() }, lift: { value: new THREE.Vector3(0.012, 0.018, 0.032) }, gain: { value: new THREE.Vector3(1.03, 1.0, 0.96) },
      res: { value: new THREE.Vector2(1, 1) },
    });
    M.fxaa = pass(FS.fxaa, { t: { value: null }, px: { value: new THREE.Vector2() }, time: { value: 0 }, grain: { value: 0 } });
    T.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, THREE.RGBAFormat); T.black.needsUpdate = true;
    if (gl && !half) console.warn('No half-float render targets: HDR disabled');
  };

  FX.setSize = function (ww, hh, msaa) {
    w = Math.max(2, Math.floor(ww)); h = Math.max(2, Math.floor(hh));
    for (const k of ['scene', 'sunMask', 'rays', 'ldr']) if (T[k]) T[k].dispose();
    (T.mips || []).forEach((m) => m.dispose());
    const canMS = R.capabilities.isWebGL2 && THREE.WebGLMultisampleRenderTarget && msaa > 0;
    if (canMS) {
      T.scene = new THREE.WebGLMultisampleRenderTarget(w, h, { type: floatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, stencilBuffer: true });
      T.scene.samples = msaa;
    } else T.scene = mkRT(w, h, true);
    T.ldr = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    FX.smooth = !canMS;
    T.mips = [];
    let mw = w, mh = h;
    for (let i = 0; i < NM; i++) { mw = Math.max(1, Math.floor(mw / 2)); mh = Math.max(1, Math.floor(mh / 2)); T.mips.push(mkRT(mw, mh)); }
    T.sunMask = mkRT(Math.max(1, w >> 2), Math.max(1, h >> 2));
    T.rays = mkRT(Math.max(1, w >> 2), Math.max(1, h >> 2));
    M.comp.uniforms.res.value.set(w, h);
    M.sunMask.uniforms.aspect.value = w / h;
  };

  function blit(mat, target) { quad.material = mat; R.setRenderTarget(target); R.render(qs, qc); }

  /* p: { exposure, bloom, rays (strength), sun: {x,y} uv, rayCol: THREE.Color, time, retro } */
  FX.render = function (scene, camera, p) {
    R.setRenderTarget(T.scene); R.clear(); R.render(scene, camera);
    const src = T.scene.texture;
    // bloom: bright pass → down chain → up chain (additive)
    M.bright.uniforms.t.value = src; M.bright.uniforms.px.value.set(1 / w, 1 / h); M.bright.uniforms.th.value = p.threshold || 1.0;
    blit(M.bright, T.mips[0]);
    for (let i = 1; i < NM; i++) {
      const s = T.mips[i - 1];
      M.down.uniforms.t.value = s.texture; M.down.uniforms.px.value.set(1 / s.width, 1 / s.height);
      blit(M.down, T.mips[i]);
    }
    for (let i = NM - 1; i > 0; i--) {
      const s = T.mips[i];
      M.up.uniforms.t.value = s.texture; M.up.uniforms.px.value.set(1 / s.width, 1 / s.height); M.up.uniforms.k.value = 0.85;
      blit(M.up, T.mips[i - 1]);
    }
    // light shafts from the sun
    let rays = T.black;
    if (p.rays > 0.01) {
      M.sunMask.uniforms.t.value = src; M.sunMask.uniforms.sun.value.set(p.sun.x, p.sun.y);
      blit(M.sunMask, T.sunMask);
      M.rays.uniforms.t.value = T.sunMask.texture; M.rays.uniforms.sun.value.set(p.sun.x, p.sun.y);
      blit(M.rays, T.rays);
      rays = T.rays.texture;
    }
    const u = M.comp.uniforms;
    u.tS.value = src; u.tB.value = T.mips[0].texture; u.tR.value = rays;
    u.exposure.value = p.exposure; u.bloom.value = p.bloom; u.time.value = p.time;
    u.rayCol.value.set(p.rayCol.r * p.rays, p.rayCol.g * p.rays, p.rayCol.b * p.rays);
    u.grain.value = p.retro ? 0.05 : 0.028; u.ca.value = p.retro ? 0.03 : 0.012;
    u.sat.value = p.sat ?? 1.0;
    if (FX.smooth && !p.retro) {
      M.fxaa.uniforms.grain.value = u.grain.value; u.grain.value = 0; M.fxaa.uniforms.time.value = p.time;
      M.fxaa.uniforms.t.value = T.ldr.texture; M.fxaa.uniforms.px.value.set(1 / w, 1 / h);
      blit(M.comp, T.ldr); blit(M.fxaa, null);
    } else blit(M.comp, null);
  };

  /* ---------- sky light: the sky shader rendered into a prefiltered environment map ---------- */
  let pmrem, envScene, envRT;
  FX.initEnv = function (skyMaterial) {
    pmrem = new THREE.PMREMGenerator(R);
    envScene = new THREE.Scene();
    const m = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), skyMaterial);
    m.frustumCulled = false; envScene.add(m);
  };
  FX.updateEnv = function (scene) {
    const rt = pmrem.fromScene(envScene, 0, 0.1, 50);
    if (envRT) envRT.dispose();
    envRT = rt; scene.environment = rt.texture;
  };

  /* raise texture filtering quality everywhere */
  FX.polish = function (scene) {
    const a = Math.min(16, FX.maxAniso || 1);
    const seen = new Set();
    scene.traverse((o) => {
      if (!o.material) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (seen.has(m)) continue; seen.add(m);
        for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap']) if (m[k]) m[k].anisotropy = a;
      }
    });
  };
})();
