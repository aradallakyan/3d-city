/* Vanadzor '93 — car radio.
   Built-in station: original tunes generated live in the style of 90s Armenian music
   (duduk, zurna and dhol, kanon, estrada synth). "Your cassettes": audio files the
   player adds from their own computer, remembered in this browser. */
(function () {
  const Radio = (VZ.Radio = {});
  let ac = null, out = null, speaker = null, on = false, inCar = false, idx = 0;
  let songs = [], audio = null, mediaSrc = null, seq = null, timer = null;
  let listeners = [];
  const emit = () => listeners.forEach((f) => f(Radio.state()));

  const SCALES = {
    hijaz: [0, 1, 4, 5, 7, 8, 10], hung: [0, 2, 3, 6, 7, 8, 11], aeol: [0, 2, 3, 5, 7, 8, 10],
    dor: [0, 2, 3, 5, 7, 9, 10], maj: [0, 2, 4, 5, 7, 9, 11],
  };
  const TUNES = [
    { title: 'Lori Winter', style: 'duduk', bpm: 66, scale: 'aeol', root: 62, seed: 11, meter: 8 },
    { title: 'Pambak Kef', style: 'zurna', bpm: 132, scale: 'hijaz', root: 64, seed: 23, meter: 6 },
    { title: 'Kirovakan Disco ’91', style: 'disco', bpm: 118, scale: 'aeol', root: 57, seed: 37, meter: 8 },
    { title: 'Tandzut Night', style: 'kanon', bpm: 92, scale: 'hung', root: 60, seed: 41, meter: 8 },
    { title: 'Wedding in Bazum', style: 'zurna', bpm: 140, scale: 'dor', root: 62, seed: 53, meter: 8 },
    { title: 'Taxi to Spitak', style: 'rabiz', bpm: 104, scale: 'hijaz', root: 59, seed: 67, meter: 8 },
    { title: 'Mountains above Lori', style: 'duduk', bpm: 58, scale: 'hijaz', root: 60, seed: 71, meter: 8 },
    { title: 'Courtyard Love Song', style: 'disco', bpm: 100, scale: 'maj', root: 60, seed: 83, meter: 8 },
  ];
  const STATION = 'Radio Kirovakan · FM 101.5';
  const freq = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function rng(seed) {
    let a = seed;
    return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  /* ---------- composition ---------- */
  function motif(r, steps, style, start) {
    const durs = style === 'duduk' ? [4, 2, 2, 6, 3, 1, 4] : style === 'zurna' ? [1, 1, 2, 1, 1, 2, 3] : [1, 2, 1, 2, 2, 4, 1];
    const notes = []; let t = 0, deg = start;
    while (t < steps) {
      const d = Math.min(durs[Math.floor(r() * durs.length)], steps - t);
      const x = r();
      deg += x < 0.38 ? 1 : x < 0.74 ? -1 : x < 0.84 ? 2 : x < 0.94 ? -2 : 0;
      deg = Math.max(-2, Math.min(9, deg));
      notes.push([t, d, style !== 'duduk' && r() < 0.1 ? null : deg]);
      t += d;
    }
    return notes;
  }
  function compose(tune) {
    const r = rng(tune.seed), S = tune.meter;
    const m1 = motif(r, S, tune.style, 2), m2 = motif(r, S, tune.style, 4), m3 = motif(r, S, tune.style, 5), m4 = motif(r, S, tune.style, 7);
    const vary = (m) => m.map(([t, d, g]) => [t, d, g === null ? g : g + (r() < 0.3 ? (r() < 0.5 ? 1 : -1) : 0)]);
    const cad = (lift) => [[0, Math.floor(S / 2), 2 + lift], [Math.floor(S / 2), S - Math.floor(S / 2), lift]];
    const A = [m1, m2, vary(m1), cad(0)], A2 = [m1, vary(m2), m1, cad(0)];
    const B = [m3, m4, vary(m3), cad(4)].map((bar) => bar.map(([t, d, g]) => [t, d, g]));
    const form = [A, A2, B, A];
    const reps = tune.bpm > 100 ? 3 : 2;
    const prog = { disco: [0, 5, 3, 4], rabiz: [0, 6, 5, 0], kanon: [0, 3, 4, 0], zurna: [0, 0, 6, 0], duduk: [0, 0, 0, 0] }[tune.style];
    const bars = [];
    for (let k = 0; k < reps; k++) for (const sec of form) sec.forEach((mel, i) => bars.push({ mel, chord: prog[i] }));
    return bars;
  }
  const midiOf = (tune, deg) => {
    const sc = SCALES[tune.scale], o = Math.floor(deg / 7), i = ((deg % 7) + 7) % 7;
    return tune.root + 12 * o + sc[i];
  };

  /* ---------- instruments ---------- */
  let noiseBuf = null;
  function noise() {
    if (!noiseBuf) {
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = ac.createBufferSource(); s.buffer = noiseBuf; return s;
  }
  function env(g, t, a, peak, hold, rel) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + a + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + rel);
  }
  function lead(dest, kind, t, m, dur) {
    const g = ac.createGain(), f = ac.createBiquadFilter();
    const types = { duduk: ['sawtooth', 'sawtooth'], zurna: ['square', 'sawtooth'], disco: ['square', 'square'], rabiz: ['sawtooth', 'square'], kanon: ['triangle', 'sine'] }[kind];
    const oscs = types.map((ty, i) => {
      const o = ac.createOscillator(); o.type = ty; o.frequency.value = freq(m) * (kind === 'kanon' && i ? 2 : 1);
      o.detune.value = i ? 7 : -5; o.connect(f); return o;
    });
    if (kind === 'duduk') { f.type = 'lowpass'; f.frequency.value = 1100; f.Q.value = 3; }
    else if (kind === 'zurna') { f.type = 'bandpass'; f.frequency.value = 1700; f.Q.value = 0.8; }
    else if (kind === 'kanon') { f.type = 'lowpass'; f.frequency.value = 3000; }
    else { f.type = 'lowpass'; f.frequency.value = kind === 'rabiz' ? 2200 : 2600; f.Q.value = 2; }
    f.connect(g); g.connect(dest);
    const vibF = kind === 'zurna' ? 6.5 : 5.2, vibD = kind === 'kanon' || kind === 'disco' ? 0 : kind === 'zurna' ? 14 : 10;
    if (vibD) {
      const lfo = ac.createOscillator(), lg = ac.createGain();
      lfo.frequency.value = vibF; lg.gain.value = 0;
      lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(vibD, t + Math.min(0.35, dur * 0.6));
      lfo.connect(lg); oscs.forEach((o) => lg.connect(o.detune));
      lfo.start(t); lfo.stop(t + dur + 0.4);
    }
    if (kind === 'duduk' || kind === 'zurna') oscs.forEach((o) => { o.detune.setValueAtTime(-60, t); o.detune.linearRampToValueAtTime(0, t + 0.09); });
    const vol = { duduk: 0.14, zurna: 0.12, disco: 0.07, rabiz: 0.08, kanon: 0.16 }[kind];
    if (kind === 'kanon') env(g, t, 0.005, vol, 0, Math.min(1.2, dur + 0.5));
    else env(g, t, kind === 'duduk' ? 0.07 : 0.02, vol, Math.max(0, dur - 0.08), kind === 'duduk' ? 0.25 : 0.1);
    oscs.forEach((o) => { o.start(t); o.stop(t + dur + 1.4); });
  }
  function bass(dest, t, m, dur, kind) {
    const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
    o.type = kind === 'drone' ? 'sawtooth' : 'triangle'; o.frequency.value = freq(m);
    f.type = 'lowpass'; f.frequency.value = kind === 'drone' ? 420 : 600;
    o.connect(f); f.connect(g); g.connect(dest);
    env(g, t, kind === 'drone' ? 0.3 : 0.01, kind === 'drone' ? 0.07 : 0.2, Math.max(0, dur - 0.1), kind === 'drone' ? 0.4 : 0.12);
    o.start(t); o.stop(t + dur + 0.6);
  }
  function pad(dest, t, ms, dur) {
    ms.forEach((m) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'triangle'; o.frequency.value = freq(m); o.connect(g); g.connect(dest);
      env(g, t, 0.15, 0.035, Math.max(0, dur - 0.3), 0.3);
      o.start(t); o.stop(t + dur + 0.4);
    });
  }
  function drum(dest, t, kind) {
    if (kind === 'boom' || kind === 'kick') {
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.setValueAtTime(kind === 'boom' ? 120 : 150, t); o.frequency.exponentialRampToValueAtTime(kind === 'boom' ? 48 : 42, t + 0.14);
      o.connect(g); g.connect(dest); env(g, t, 0.003, kind === 'boom' ? 0.5 : 0.6, 0.02, 0.28);
      o.start(t); o.stop(t + 0.4);
      return;
    }
    const n = noise(), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = kind === 'hat' ? 'highpass' : 'bandpass';
    f.frequency.value = kind === 'hat' ? 7000 : kind === 'snare' ? 1800 : 2600;
    n.connect(f); f.connect(g); g.connect(dest);
    env(g, t, 0.002, kind === 'hat' ? 0.07 : kind === 'snare' ? 0.25 : 0.2, 0, kind === 'hat' ? 0.04 : kind === 'snare' ? 0.16 : 0.06);
    n.start(t, Math.random() * 0.5); n.stop(t + 0.3);
  }
  const DRUMS = {
    zurna6: { boom: [0, 3], tak: [2, 4, 5] },
    zurna8: { boom: [0, 3, 6], tak: [2, 4, 5, 7] },
    disco: { kick: [0, 2, 4, 6], snare: [2, 6], hat: [1, 3, 5, 7] },
    rabiz: { kick: [0, 3, 4], snare: [2, 6], tak: [5, 7], hat: [0, 1, 2, 3, 4, 5, 6, 7] },
    kanon: { boom: [0], tak: [4, 6] },
    duduk: {},
  };

  /* ---------- sequencer ---------- */
  function startTune(i) {
    const tune = TUNES[i];
    const bars = compose(tune);
    const g = ac.createGain(); g.gain.value = 1; g.connect(out);
    seq = { tune, bars, bar: 0, step: 0, stepDur: 60 / tune.bpm / 2, t: ac.currentTime + 0.15, g };
  }
  function stopTune() {
    if (!seq) return;
    const g = seq.g, t = ac.currentTime;
    g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + 0.15);
    setTimeout(() => g.disconnect(), 2500);
    seq = null;
  }
  function tick() {
    if (!seq || !ac) return;
    const s = seq, tune = s.tune, S = tune.meter;
    while (s.t < ac.currentTime + 0.3) {
      if (s.bar >= s.bars.length) { seqEnded(); return; }
      const b = s.bars[s.bar], t = s.t, st = s.step;
      for (const [t0, d, deg] of b.mel) if (t0 === st && deg !== null) lead(s.g, tune.style, t, midiOf(tune, deg), d * s.stepDur);
      const rootM = midiOf(tune, b.chord) - 24;
      if (st === 0) {
        if (tune.style === 'duduk' || tune.style === 'zurna') bass(s.g, t, midiOf(tune, 0) - 24, S * s.stepDur, 'drone');
        if (tune.style === 'disco' || tune.style === 'kanon' || tune.style === 'rabiz')
          pad(s.g, t, [midiOf(tune, b.chord) - 12, midiOf(tune, b.chord + 2) - 12, midiOf(tune, b.chord + 4) - 12], S * s.stepDur);
      }
      if ((tune.style === 'disco' && st % 2 === 0) || (tune.style === 'rabiz' && (st === 0 || st === 3 || st === 4)) || (tune.style === 'kanon' && st % 4 === 0))
        bass(s.g, t, rootM + (tune.style === 'disco' && st % 4 === 2 ? 12 : 0), s.stepDur * 1.6, 'bass');
      const pat = DRUMS[tune.style === 'zurna' ? (S === 6 ? 'zurna6' : 'zurna8') : tune.style];
      for (const k in pat) if (pat[k].includes(st)) drum(s.g, t, k);
      s.t += s.stepDur; s.step++;
      if (s.step >= S) { s.step = 0; s.bar++; }
    }
  }
  function seqEnded() { stopTune(); fuzz(); setTimeout(() => { if (on && inCar) { idx = (idx + 1) % total(); play(); } }, 600); }
  function fuzz() {
    if (!ac) return;
    const n = noise(), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 0.6;
    n.connect(f); f.connect(g); g.connect(out);
    const t = ac.currentTime; env(g, t, 0.01, 0.08, 0.35, 0.15);
    n.start(t); n.stop(t + 0.6);
  }

  /* ---------- your cassettes (files) ---------- */
  function ensureAudio() {
    if (audio) return;
    audio = new Audio();
    audio.addEventListener('ended', () => { if (on && inCar) { idx = (idx + 1) % total(); play(); } });
    try { mediaSrc = ac.createMediaElementSource(audio); mediaSrc.connect(out); } catch (e) { mediaSrc = null; }
  }
  const total = () => TUNES.length + songs.length;
  function play() {
    stopTune();
    if (audio) audio.pause();
    if (!on || !inCar || !ac) { emit(); return; }
    if (idx < TUNES.length) { startTune(idx); }
    else {
      ensureAudio();
      const s = songs[idx - TUNES.length];
      if (!s.url) s.url = URL.createObjectURL(s.blob);
      if (audio.src !== s.url) audio.src = s.url;
      const p = audio.play(); if (p && p.catch) p.catch(() => {});
    }
    emit();
  }

  /* IndexedDB: remember added songs in this browser */
  const DB = 'vanadzor93', STORE = 'songs';
  function db() {
    return new Promise((res, rej) => {
      try {
        const rq = indexedDB.open(DB, 1);
        rq.onupgradeneeded = () => rq.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
        rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error);
      } catch (e) { rej(e); }
    });
  }
  async function loadSongs() {
    try {
      const d = await db();
      const all = await new Promise((res, rej) => { const rq = d.transaction(STORE).objectStore(STORE).getAll(); rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); });
      songs = all.map((s) => ({ id: s.id, name: s.name, blob: s.blob }));
      emit();
    } catch (e) { /* storage unavailable: songs last for this visit only */ }
  }
  async function storeSong(s) {
    try {
      const d = await db();
      await new Promise((res, rej) => { const tx = d.transaction(STORE, 'readwrite'); tx.objectStore(STORE).add({ name: s.name, blob: s.blob }); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
    } catch (e) { /* not remembered */ }
  }
  async function clearSongs() {
    try { const d = await db(); d.transaction(STORE, 'readwrite').objectStore(STORE).clear(); } catch (e) { /* ignore */ }
  }

  /* ---------- public ---------- */
  Radio.init = function (ctx, master) {
    if (ac) return;
    ac = ctx;
    out = ac.createGain(); out.gain.value = 0.8;
    speaker = ac.createBiquadFilter(); speaker.type = 'lowpass'; speaker.frequency.value = 5200;
    out.connect(speaker); speaker.connect(master);
    timer = setInterval(tick, 60);
    loadSongs();
  };
  Radio.state = () => {
    const isTune = idx < TUNES.length;
    const name = isTune ? TUNES[idx].title : (songs[idx - TUNES.length] || {}).name || '';
    return { on, inCar, title: on ? name : 'Radio off', sub: on ? (isTune ? STATION : ['Your cassettes · {0} of {1}', idx - TUNES.length + 1, songs.length]) : VZ.screen.touch ? 'Press On/Off' : 'Press R or the power button', count: songs.length };
  };
  Radio.onChange = (f) => { listeners.push(f); f(Radio.state()); };
  Radio.refresh = emit;
  Radio.setCar = (v) => { inCar = v; if (v && on) play(); else { stopTune(); if (audio) audio.pause(); emit(); } };
  Radio.toggle = () => { on = !on; if (on) fuzz(); play(); };
  Radio.turnOn = () => { if (!on) Radio.toggle(); };
  Radio.next = () => { idx = (idx + 1) % total(); fuzz(); play(); };
  Radio.prev = () => { idx = (idx - 1 + total()) % total(); fuzz(); play(); };
  Radio.addFiles = async (files) => {
    const list = [...files].filter((f) => f.type.startsWith('audio/') || /\.(mp3|ogg|wav|m4a|aac|flac|opus|webm)$/i.test(f.name));
    if (!list.length) return 0;
    const first = TUNES.length + songs.length;
    for (const f of list) {
      const s = { name: f.name.replace(/\.[^.]+$/, ''), blob: f };
      songs.push(s); storeSong(s);
    }
    idx = first; on = true;
    play();
    return list.length;
  };
  Radio.clearSongs = () => {
    songs.forEach((s) => s.url && URL.revokeObjectURL(s.url));
    songs = []; clearSongs();
    if (idx >= TUNES.length) idx = 0;
    play();
  };
})();
