/* Vanadzor '93 — screen layout: on a phone the game is always horizontal.
   Where the browser can lock the orientation (Android, full screen) it does; everywhere else (iPhone) the whole page (#stage)
   is turned by 90° while the phone is held upright. Positions from touch events go through pt() / rect() to stage coordinates. */
(function () {
  const any = (q) => matchMedia(q).matches, root = document.documentElement;
  const S = (VZ.screen = { touch: any('(pointer: coarse)') || (navigator.maxTouchPoints > 0 && !any('(any-pointer: fine)')), w: innerWidth, h: innerHeight, rot: false });
  S.pt = (x, y) => (S.rot ? [y, innerWidth - x] : [x, y]);
  S.rect = (el) => {
    const r = el.getBoundingClientRect(); if (!S.rot) return { left: r.left, top: r.top, width: r.width, height: r.height };
    return { left: r.top, top: innerWidth - r.right, width: r.height, height: r.width };
  };
  function layout() {
    S.rot = S.touch && innerHeight > innerWidth;
    S.w = S.rot ? innerHeight : innerWidth; S.h = S.rot ? innerWidth : innerHeight;
    root.classList.toggle('touch', S.touch); root.classList.toggle('rot', S.rot); root.classList.toggle('small', S.w < 700);
    root.style.setProperty('--w', S.w + 'px'); root.style.setProperty('--h', S.h + 'px');
    root.style.setProperty('--k', VZ.clamp(Math.min(S.h / 390, S.w / 760), 0.82, 1.4).toFixed(3)); // size of the controls
  }
  layout();
  addEventListener('resize', layout); // registered before the renderer's own handler
  addEventListener('orientationchange', () => [120, 450].forEach((t) => setTimeout(() => dispatchEvent(new Event('resize')), t))); // Safari reports the new size late
  S.isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  S.leave = () => { const f = document.exitFullscreen || document.webkitExitFullscreen; if (f) Promise.resolve(f.call(document)).catch(() => {}); };
  S.full = () => {
    if (S.isFull()) return;
    const f = root.requestFullscreen || root.webkitRequestFullscreen; if (!f) return;
    try { Promise.resolve(f.call(root, { navigationUI: 'hide' })).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => {}); } catch (e) { /* not allowed here: the page is turned instead */ }
  };
  S.canFull = !!(root.requestFullscreen || root.webkitRequestFullscreen);
  // an iPhone has no full screen for pages, only for pages opened from the home screen: say so on the title
  if (S.touch && !S.canFull && !navigator.standalone && !any('(display-mode: fullscreen)') && !any('(display-mode: standalone)')) root.classList.add('nofull');
  if (S.touch) for (const n of ['gesturestart', 'dblclick', 'contextmenu']) addEventListener(n, (e) => e.preventDefault(), { passive: false });
})();
