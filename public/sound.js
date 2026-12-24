// Every sound effect in the game, made from oscillators and noise as it is needed: there are no sound files.
// The page and ui.js say what happened; this decides what that sounds like. A classic script, like sim.js.
globalThis.HeirSound = (() => {
  // Menu and lobby sounds: wood, stone and a little steel, kept under the fighting. Each is a few layers:
  //   ['noise', start, centre Hz, seconds, gain]   or   [wave, start, from Hz, to Hz, seconds, gain]
  const D4 = 294, G4 = 392, A4 = 440, D5 = 587, B5 = 988, E6 = 1319;
  const note = (at, hz, dur, gain) => [['triangle', at, hz, hz, dur, gain], ['square', at, hz, hz, dur * .7, gain * .22]];
  const SOUNDS = {
    tick: [['noise', 0, 2600, .022, .2], ['triangle', 0, 1300, 900, .03, .06]],
    press: [['noise', 0, 1500, .035, .3], ['triangle', 0, 340, 170, .07, .19]],
    main: [['noise', 0, 900, .045, .3], ['triangle', 0, 220, 90, .11, .24], ['noise', .05, 1900, .025, .16]],
    open: [['noise', 0, 520, .07, .22], ['triangle', 0, 160, 310, .09, .12], ['noise', .07, 1600, .025, .16]],
    close: [['noise', 0, 1400, .025, .14], ['triangle', 0, 310, 140, .1, .12], ['noise', .06, 480, .05, .24]],
    pick: [['noise', 0, 2100, .025, .18], ['triangle', 0, 780, 720, .07, .1], ['square', 0, 1560, 1440, .04, .02]],
    error: [['triangle', .04, 150, 95, .09, .22], ['noise', .04, 350, .05, .25], ['triangle', .15, 130, 80, .11, .22], ['noise', .15, 300, .06, .25]],
    copy: [...note(.06, B5, .07, .09), ...note(.13, E6, .14, .09)],
    room: [['noise', 0, 420, .09, .3], ['triangle', 0, 130, 65, .14, .2], ...note(.07, D4, .12, .12), ...note(.16, G4, .12, .12), ...note(.25, D5, .22, .13)],
    join: [['noise', 0, 700, .045, .24], ...note(.03, G4, .1, .12), ...note(.12, D5, .18, .13)],
    leave: [...note(0, D5, .1, .1), ...note(.09, G4, .18, .11), ['noise', .2, 380, .07, .28]],
    // Two drums and a horn. Starts after the clack of the button that caused it.
    start: [['triangle', .09, 120, 50, .16, .3], ['noise', .09, 320, .1, .32], ['triangle', .27, 120, 50, .16, .3], ['noise', .27, 320, .1, .32], ...note(.42, D4, .34, .12), ...note(.42, A4, .34, .11)],
  };
  const GAP_MS = 45; // the same sound again sooner than this is dropped

  // What changed in the room, as sounds. before is null for the first news after getting in, so nobody who was
  // already there counts as arriving. Room news: { players: [{ id }], started, winner }.
  function roomSounds(before, now) {
    const playing = s => !!s && s.started && !s.winner, has = (s, p) => s.players.some(q => q.id === p.id), heard = [];
    if (!before) heard.push('room');
    else {
      if (now.players.some(p => !has(before, p))) heard.push('join');
      if (before.players.some(p => !has(now, p))) heard.push('leave');
    }
    if (playing(now) && !playing(before)) heard.push('start');
    return heard;
  }

  const api = { SOUNDS, roomSounds };
  if (typeof document === 'undefined') return api;

  // --- One audio context for the page ------------------------------------------------------------------------
  // Browsers keep it asleep until the first finished tap, click or key. Until then sounds are dropped, not saved up.
  const WAKING_MS = 400; // the tap that wakes it may still be heard
  let ac = null, wokenAt = -Infinity;
  api.audio = () => ac;
  function wake() {
    if (navigator.userActivation && !navigator.userActivation.isActive) return;
    if (ac?.state === 'running') return;
    ac = ac || new AudioContext();
    wokenAt = performance.now();
    ac.resume().catch(() => {});
  }
  for (const type of ['pointerup', 'click', 'keydown']) addEventListener(type, wake, true);

  // --- Effects -----------------------------------------------------------------------------------------------
  const volume = () => Number(document.getElementById('fx-vol').value) / 100;
  const canPlay = () => !!ac && volume() > 0 && (ac.state === 'running' || performance.now() - wokenAt < WAKING_MS);
  // Fades node out from gain over dur seconds, through the effects volume.
  function fade(source, node, gain, dur, at) {
    const g = ac.createGain();
    g.gain.setValueAtTime(Math.max(.0001, gain * volume()), at);
    g.gain.exponentialRampToValueAtTime(.0001, at + dur);
    node.connect(g).connect(ac.destination);
    source.start(at);
    source.stop(at + dur);
  }
  // wait is seconds from now; pitch defaults to a little different every time.
  api.tone = (type, from, to, dur, gain, wait = 0, pitch = .9 + Math.random() * .2) => {
    if (!canPlay()) return;
    const at = ac.currentTime + wait, o = ac.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from * pitch, at);
    o.frequency.exponentialRampToValueAtTime(to * pitch, at + dur);
    fade(o, o, gain, dur, at);
  };
  api.noise = (freq, dur, gain, wait = 0) => {
    if (!canPlay()) return;
    const b = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = ac.createBufferSource(), q = ac.createBiquadFilter();
    n.buffer = b;
    q.type = 'bandpass';
    q.frequency.value = freq * (.85 + Math.random() * .3);
    n.connect(q);
    fade(n, q, gain, dur, ac.currentTime + wait);
  };

  const last = {};
  api.play = name => {
    const now = performance.now();
    if (!canPlay() || now - (last[name] ?? -Infinity) < GAP_MS) return false;
    last[name] = now;
    const pitch = .97 + Math.random() * .06; // the whole sound shifts together, so its notes stay in tune
    for (const [kind, wait, ...rest] of SOUNDS[name]) kind === 'noise' ? api.noise(...rest, wait) : api.tone(kind, ...rest, wait, pitch);
    return true;
  };

  // --- Buttons -----------------------------------------------------------------------------------------------
  // The pack, its items and the gear make their own sound when something really opens, closes or is picked.
  const MENUS = '.menu, .options, .pack-panel', OWN = '#items button, .pack-button, .pack-close, .open-options, .pad button';
  addEventListener('click', e => {
    const button = e.target.closest?.('button');
    if (button && !button.matches(OWN)) api.play(button.matches('.main') ? 'main' : 'press');
  }, true);
  const tick = el => { if (el?.closest(MENUS)) api.play('tick'); };
  // Only when the mouse went there: a button that appears under a resting mouse stays quiet.
  let mouseAt = '';
  for (const type of ['pointerover', 'pointermove', 'pointerdown']) addEventListener(type, e => {
    const at = e.clientX + ',' + e.clientY, moved = at !== mouseAt, button = e.target.closest?.('button:enabled');
    mouseAt = at;
    if (type === 'pointerover' && moved && e.pointerType === 'mouse' && button && !button.contains(e.relatedTarget)) tick(button);
  }, true);
  let tabbedAt = -Infinity;
  addEventListener('keydown', e => { if (e.code === 'Tab') tabbedAt = performance.now(); }, true);
  addEventListener('focusin', e => { if (performance.now() - tabbedAt < 50) tick(e.target); });
  // Letting go of the volume slider lets you hear what you chose.
  addEventListener('change', e => { if (e.target.id === 'fx-vol') api.play('press'); });
  return api;
})();
