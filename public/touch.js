// Touch controls: a stick for the left thumb, buttons for the right. They press the same keys a keyboard would, so
// movement, prediction and the network never know the difference. Loaded in the head, so phones get the phone layout
// from the first paint. Turns on at the first touch and off again when a key or mouse is used.
globalThis.HeirTouch = (() => {
  const DEAD = 12, SPRINT_ON = 62, SPRINT_OFF = 52, KNOB_MAX = 50; // px from where the thumb landed
  const SECTOR = Math.PI / 4, STICKY = .12;  // eight ways; the current one is held a little past its edge
  const MIN_TAP_MS = 60;                     // a dash tap must outlast one frame, also on a slow phone
  const WAYS = [['KeyD'], ['KeyD', 'KeyS'], ['KeyS'], ['KeyS', 'KeyA'], ['KeyA'], ['KeyA', 'KeyW'], ['KeyW'], ['KeyW', 'KeyD']];

  // Thumb offset to a direction (0-7 clockwise from right, -1 for none) and whether to sprint.
  function steer(dx, dy, was = { way: -1, sprint: false }) {
    const reach = Math.hypot(dx, dy);
    if (reach < DEAD) return { way: -1, sprint: false };
    const turn = Math.atan2(dy, dx) / SECTOR, off = Math.abs(turn - was.way), gap = Math.min(off % 8, 8 - off % 8);
    const way = was.way >= 0 && gap < .5 + STICKY ? was.way : (Math.round(turn) + 8) % 8;
    return { way, sprint: reach >= (was.sprint ? SPRINT_OFF : SPRINT_ON) };
  }
  const keysFor = ({ way, sprint }) => way < 0 ? [] : [...WAYS[way], ...(sprint ? ['KeyZ'] : [])];

  const api = { steer, keysFor, bind() {}, show() {}, coarse: false };
  if (typeof document === 'undefined') return api;

  const root = document.documentElement, $ = id => document.getElementById(id);
  api.coarse = matchMedia('(pointer:coarse)').matches;
  if (api.coarse) root.classList.add('touchable', 'touch');

  const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ICONS = {
    sword: svg('<path d="M20 4 9 15M20 4h-4L7 13M20 4v4l-9 9M5 12l7 7M8 16l-4 4"/>'),
    shield: svg('<path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6zM12 7v9M9 11h6"/>'),
    bow: svg('<path d="M6 3c9 1 14 6 15 15M6 3l15 15M4 20 16 8M12 8h4v4M4 16v4h4"/>'),
    bomb: svg('<circle cx="10" cy="14" r="6.5" fill="currentColor"/><path d="m15 9 2-2c1-2 3-1 4-3"/>'),
    trap: svg('<circle cx="12" cy="12" r="8"/><path d="M12 4v5M12 20v-5M4 12h5M20 12h-5M6 6l4 4M18 18l-4-4M18 6l-4 4M6 18l4-4"/>'),
    dash: svg('<path d="m5 5 7 7-7 7M12 5l7 7-7 7"/>'),
    pack: svg('<path d="M5 9h14v11H5zM8 9V7a4 4 0 0 1 8 0v2M9 14h6"/>'),
    full: svg('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'),
  };
  const BUTTONS = [['act0', 'KeyJ'], ['act1', 'KeyK'], ['dash', 'Space', 'DASH'], ['swap2', 'Digit3'], ['swap3', 'Digit4'], ['pack', '', 'PACK'], ['full', '', 'Full screen']];

  // key(code, down) is the page's own keyboard handling; onLayout(playing) hears when the arena takes over the screen.
  api.bind = (key, onLayout) => {
    const pad = document.createElement('div');
    pad.className = 'pad';
    pad.innerHTML = '<p>TURN SIDEWAYS FOR A BIGGER VIEW</p><div class="stick"><i></i></div>' + BUTTONS.map(([name, , text]) => `<button type="button" class="${name}" tabindex="-1" aria-label="${text || ''}">${ICONS[name] || '<span class="art"></span>'}${name === 'dash' || name === 'pack' ? `<b>${text}</b>` : '<b></b>'}</button>`).join('');
    document.querySelector('.shell').append(pad);
    const stick = pad.querySelector('.stick'), knob = stick.firstChild, fx = document.querySelector('.fx'), fxHome = fx.nextSibling, pages = ['lobby', 'room', 'result'].map($);
    const shown = el => el.classList.contains('show'), packOpen = () => shown($('pack-overlay'));
    let thumb = null, going = { way: -1, sprint: false }, down = [];
    const fingers = new Map(); // pointer id -> what letting go does

    function go(next) {
      const want = keysFor(next);
      going = next;
      for (const code of want) if (!down.includes(code)) key(code, true);
      for (const code of down) if (!want.includes(code)) key(code, false);
      down = want;
      stick.classList.toggle('sprint', next.sprint);
    }
    function dropStick() { thumb = null; go({ way: -1, sprint: false }); knob.style.transform = stick.style.transform = ''; stick.classList.remove('held'); }
    function letGo() { for (const end of [...fingers.values()]) end(true); fingers.clear(); if (thumb) dropStick(); }

    pad.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') return;
      const button = e.target.closest('button');
      if (button) return pressButton(button, e.pointerId);
      if (thumb || e.clientX > innerWidth / 2) return;
      pad.setPointerCapture(e.pointerId);
      const rest = stick.getBoundingClientRect();
      thumb = { id: e.pointerId, x: e.clientX, y: e.clientY };
      stick.style.transform = `translate(${e.clientX - rest.left - rest.width / 2}px,${e.clientY - rest.top - rest.height / 2}px)`;
      stick.classList.add('held');
    });
    pad.addEventListener('pointermove', e => {
      if (e.pointerId !== thumb?.id) return;
      const dx = e.clientX - thumb.x, dy = e.clientY - thumb.y, k = Math.min(1, KNOB_MAX / (Math.hypot(dx, dy) || 1));
      knob.style.transform = `translate(${dx * k}px,${dy * k}px)`;
      const next = steer(dx, dy, going);
      if (next.way !== going.way || next.sprint !== going.sprint) go(next);
    });
    // Capture sends these here even when the finger has slid off or the system took the touch away.
    const lift = e => { if (e.pointerId === thumb?.id) dropStick(); const end = fingers.get(e.pointerId); fingers.delete(e.pointerId); end?.(); };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(type, lift);

    function pressButton(button, id) {
      const [name, code] = BUTTONS.find(([name]) => button.classList.contains(name));
      if (button.classList.contains('held')) return;
      button.setPointerCapture(id);
      button.classList.add('held');
      const since = performance.now();
      if (name === 'pack') key('KeyV', !packOpen());
      else if (code) { if (packOpen()) key('KeyV', false); key(code, true); }
      fingers.set(id, now => {
        const wait = name === 'dash' && !now ? MIN_TAP_MS - (performance.now() - since) : 0;
        const up = () => { button.classList.remove('held'); if (code) key(code, false); };
        if (wait > 0) setTimeout(up, wait); else up();
      });
    }

    // Full screen needs a finished tap. Where the phone allows it, this also turns the game sideways.
    const full = pad.querySelector('.full');
    full.hidden = !document.fullscreenEnabled;
    full.addEventListener('pointerup', async () => {
      try { if (document.fullscreenElement) return await document.exitFullscreen(); await root.requestFullscreen(); await screen.orientation.lock('landscape'); } catch {}
    });

    // The page's own gestures: no scrolling, zooming, selecting or long-press menu over the controls.
    for (const type of ['touchstart', 'touchmove']) pad.addEventListener(type, e => e.preventDefault(), { passive: false });
    pad.addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('gesturestart', e => { if (root.classList.contains('playing')) e.preventDefault(); });

    function refresh() {
      const touch = root.classList.contains('touch'), inArena = !shown(pages[0]) && !shown(pages[1]), before = root.className;
      root.classList.toggle('playing', touch && inArena);
      root.classList.toggle('pad-on', touch && inArena && !shown(pages[2]));
      if (!root.classList.contains('pad-on')) letGo();
      if (root.className === before) return;
      // Shake, flash and volume have no room on a phone, so they live in the pack there.
      if (root.classList.contains('playing')) { if (document.activeElement !== document.body) document.activeElement?.blur(); document.querySelector('.pack-panel').append(fx); scrollTo(0, 0); }
      else fxHome.before(fx);
      onLayout(root.classList.contains('playing'));
    }
    const use = touch => { if (touch) root.classList.add('touchable'); if (root.classList.contains('touch') === touch) return; root.classList.toggle('touch', touch); refresh(); };
    addEventListener('pointerdown', e => use(e.pointerType !== 'mouse'), true);
    addEventListener('keydown', e => { if (e.isTrusted && root.classList.contains('playing') && !e.target.matches?.('input')) use(false); }, true);
    for (const page of pages) new MutationObserver(refresh).observe(page, { attributes: true, attributeFilter: ['class'] });
    addEventListener('blur', letGo);
    document.addEventListener('visibilitychange', letGo);
    matchMedia('(orientation:portrait)').addEventListener('change', letGo);

    // Which item each button holds.
    api.show = (hand, label) => hand.forEach((item, i) => {
      const button = pad.querySelector(i < 2 ? '.act' + i : '.swap' + i), text = label(item);
      button.querySelector('.art').innerHTML = ICONS[item];
      button.querySelector('b').textContent = text;
      button.setAttribute('aria-label', i < 2 ? text : 'Swap to ' + text);
    });
    refresh();
  };
  return api;
})();
