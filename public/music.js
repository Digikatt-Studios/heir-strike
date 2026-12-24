// The score, written as notes and played live with Web Audio: one theme, calm in the lobby and driving in a match, and a
// short ending for a win and a loss. Each player hears their own; nothing goes over the network. A classic script, like sim.js.
globalThis.HeirMusic = (() => {
  // --- The score ----------------------------------------------------------------------------------------------
  // A note is pitch:length in eighths, - is a rest, | ends a bar of eight. D dorian, but for the C# that leads back home.
  const THEME = 'D4:3 A4:1 A4:2 G4:1 A4:1 | C5:3 B4:1 G4:4 | A4:2 F4:1 G4:1 A4:1 C5:1 A4:2 | G4:3 F4:1 E4:4 |' +
    'D4:3 A4:1 A4:2 C5:1 D5:1 | E5:3 D5:1 B4:4 | C5:2 A4:1 B4:1 C5:1 B4:1 A4:1 G4:1 | F4:1 E4:1 D4:6';
  const THEME_TURNS = 'D4:3 A4:1 A4:1 B4:.5 A4:.5 G4:1 A4:1 | C5:2 E5:1 D5:1 B4:3 A4:.5 B4:.5 | A4:1 C5:1 A4:1 G4:1 F4:1 G4:1 A4:2 | G4:2 F4:1 E4:3 C4:1 E4:1 |' +
    'D4:2 F4:1 A4:1 D5:2 C5:1 D5:1 | E5:3 D5:1 B4:2 G4:1 B4:1 | C5:1 D5:1 C5:1 B4:1 A4:1 B4:1 C5:1 E5:1 | D5:6 -:2';
  const THEME_CHORDS = 'Dm | C G | F | C | Dm | C G | Am C | Dm';
  const THEME_RETURNS = 'Dm | C G | F | Am | F | C G | Am C | Dm'; // the same tune in a darker light, for its last time round
  const BRIDGE = 'F5:3 E5:1 C5:2 A4:2 | E5:3 D5:1 B4:2 G4:2 | D5:3 C5:1 A4:2 F4:2 | E4:2 A4:2 C5:2 B4:2 |' +
    'A4:1 C5:1 F5:4 E5:2 | D5:1 B4:1 G5:4 D5:2 | E5:2 C5:1 D5:1 E5:2 A5:2 | D5:4 C#5:4';
  const BRIDGE_CHORDS = 'F | Em | Dm | Am | F | G | Am | Asus A';
  const ANSWER = 'F5:4 A5:4 | G5:4 D5:4 | C5:4 F5:4 | E5:6 -:2 | F5:4 A5:4 | G5:4 B5:4 | E5:4 G5:4 | F5:2 A5:4 -:2'; // sung over the theme
  const CHARGE = 'D4:1 D4:1 F4:1 D4:1 G4:1 F4:1 D4:1 C4:1 | D4:1 D4:1 F4:1 G4:1 A4:4 | D4:1 D4:1 F4:1 D4:1 G4:1 F4:1 D4:1 C4:1 | D4:1 F4:1 G4:1 A4:1 C5:2 A4:2 |' +
    'A4:1 A4:1 C5:1 A4:1 D5:1 C5:1 A4:1 G4:1 | B4:1 B4:1 D5:1 B4:1 E5:1 D5:1 B4:1 A4:1 | C5:1 B4:1 A4:1 B4:1 C5:1 D5:1 E5:1 G5:1 | E5:4 C#5:2 A4:2';
  const CHARGE_CHORDS = 'Dm | Dm | Dm | Dm | F | G | Am | A';

  // Each section: chords, then who plays what. A tune is [voice, notes, loudness, options]; the rest are patterns below.
  const PIECES = {
    lobby: { bpm: 92, sections: [
      { chords: THEME_CHORDS, tunes: [['lute', THEME, 1]], drone: .8, strum: .5 },
      { chords: THEME_CHORDS, tunes: [['whistle', THEME_TURNS, .9, { up: 12 }]], pluck: .55, bass: 'walk', drums: 'frame' },
      { chords: BRIDGE_CHORDS, tunes: [['whistle', BRIDGE, 1], ['lute', BRIDGE, .45, { under: true }]], pad: .8, pluck: .5, bass: 'walk', drums: 'dance' },
      { chords: THEME_RETURNS, tunes: [['lute', THEME, 1], ['whistle', ANSWER, .5]], drone: .6, strum: .45, bass: 'walk', drums: 'frame' },
    ] },
    match: { bpm: 148, intro: { chords: 'Dm', tunes: [['horn', 'D3:2 D3:1 D3:1 A3:2 C4:2', 1]], bass: 'hold', drums: 'roll' }, sections: [
      { chords: THEME_CHORDS, tunes: [['pulse', THEME, 1]], stabs: .7, bass: 'gallop', drums: 'march' },
      { chords: THEME_CHORDS, tunes: [['pulse', THEME_TURNS, 1], ['pulse', THEME_TURNS, .45, { under: true }]], arp: .7, bass: 'gallop', drums: 'drive' },
      { chords: BRIDGE_CHORDS, tunes: [['whistle', BRIDGE, 1], ['pulse', BRIDGE, .5, { under: true }]], pad: 1, arp: .6, bass: 'gallop', drums: 'march' },
      { chords: CHARGE_CHORDS, tunes: [['lute', CHARGE, 1.1], ['horn', CHARGE, .55, { up: -12 }]], bass: 'hold', drums: 'toms' },
      { chords: THEME_RETURNS, tunes: [['pulse', THEME, 1], ['horn', THEME, .5, { up: -12 }], ['whistle', ANSWER, .6]], arp: .5, stabs: .6, bass: 'gallop', drums: 'drive' },
    ] },
    // The theme's first call, ending in the major; and the same call sinking.
    win: { bpm: 132, once: true, sections: [{ chords: 'D | G A | D', tunes: [['pulse', 'D4:1 A4:1 A4:1 B4:1 A4:1 B4:1 C#5:1 D5:1 | D5:2 B4:1 D5:1 E5:2 C#5:2 | F#5:6 -:2', 1], ['horn', 'D3:2 F#3:2 A3:4 | G3:4 A3:4 | D4:6 -:2', .8]], strum: .8, pad: .7, bass: 'hold', drums: 'fanfare' }] },
    lose: { bpm: 84, once: true, sections: [{ chords: 'Dm | Gm Am | Dm', tunes: [['lute', 'A4:3 G4:1 F4:2 A4:1 F4:1 | G4:2 D4:2 E4:3 C4:1 | D4:6 -:2', 1], ['horn', 'D3:8 | G3:4 E3:4 | D3:6 -:2', .6]], strum: .5, pad: .6, bass: 'hold', drums: 'knell' }] },
  };

  // --- From score to a list of sounds ---------------------------------------------------------------------------
  const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const pitch = name => STEP[name[0]] + (name[1] === '#' ? 1 : 0) + 12 * (Number(name.at(-1)) + 1);
  const SHAPES = { '': [0, 4, 7], m: [0, 3, 7], sus: [0, 5, 7] };
  const chordOf = name => { const [, root, kind] = /^([A-G])(m|sus|)$/.exec(name), base = STEP[root]; return { root: base, tones: SHAPES[kind].map(n => (base + n) % 12) }; };
  const tonesIn = (chord, low, high) => { const out = []; for (let n = low; n <= high; n++) if (chord.tones.includes(n % 12)) out.push(n); return out; };
  const above = (tone, low) => low + ((tone - low) % 12 + 12) % 12;
  const readBars = text => text.split('|').map(bar => bar.trim().split(/\s+/).map(note => { const [name, length] = note.split(':'); return { pitch: name === '-' ? 0 : pitch(name), length: Number(length) }; }));
  const readChords = text => text.split('|').map(bar => { const names = bar.trim().split(/\s+/).map(chordOf); return names.length === 1 ? [names[0], names[0]] : names; });

  // Drums, sixteen steps to a bar: digits are loudness. The second line, where there is one, ends a section.
  const DRUMS = {
    frame: { boom: ['7.....3.6.......', '7.....3.6...3.4.'], tick: ['....2.......3...'] },
    dance: { boom: ['7.....4.7.4.....', '7.....4.7.4.5.6.'], tick: ['2.2.4.2.2.2.4.22'] },
    march: { boom: ['8.....5.8...5...', '8.....5.8.8.....'], snare: ['....6..2....6.22', '....6..2..6.6678'], tick: ['4.2.3.2.4.2.3.2.'] },
    drive: { boom: ['8.....8.4.8.....', '8.....8.8.8.8...'], snare: ['....7..3....7.23', '....7..34567.788'], tick: ['4.324.324.324.32'] },
    toms: { boom: ['8..8..8.8..8..8.', '8..8..8.8.8.8.8.'], tom: ['..6..4..6..4.6..', '..6..4..6.6.6688'], tick: ['3...3...3...3...'] },
    roll: { boom: ['8.......8...8...'], snare: ['2233344455566778'] },
    fanfare: { boom: ['8...6...8...6...', '9...............'], snare: ['6.446.446.446688', '7...............'] },
    knell: { boom: ['7...............', '6...............'] },
  };

  // Every sound of a piece as { at, voice, pitch, length, gain } in seconds, earliest first.
  function compile(piece) {
    const eighth = 30 / piece.bpm, sounds = [];
    let bar = 0;
    const add = (voice, bars, step, length, note, gain) => sounds.push({ at: (bars * 8 + step) * eighth, voice, pitch: note, length: length * eighth, gain });
    const play = part => {
      const chords = readChords(part.chords), last = chords.length - 1, chordAt = (b, step) => chords[b][step < 4 ? 0 : 1];
      for (const [voice, notes, gain, { up = 0, under = false } = {}] of part.tunes) readBars(notes).forEach((line, b) => {
        let step = 0;
        for (const { pitch: note, length } of line) {
          // "under" is a second voice on the nearest chord note below, so it always agrees with the harmony.
          const at = under ? tonesIn(chordAt(b, step), 36, note - 3).at(-1) : note + up;
          if (note && !(under && length < 1)) add(voice, bar + b, step, length, at, gain * (step % 4 ? .85 : 1));
          step += length;
        }
      });
      chords.forEach((pair, b) => {
        const here = bar + b, next = (chords[b + 1] ?? chords[0])[0], split = pair[0] !== pair[1], halves = split ? [[0, 4, pair[0]], [4, 4, pair[1]]] : [[0, 8, pair[0]]];
        if (part.drone) { add('drone', here, 0, 8, 50, part.drone); add('drone', here, 0, 8, 57, part.drone * .6); }
        for (const [step, length, chord] of halves) {
          if (part.pad) for (const note of tonesIn(chord, 53, 64).slice(0, 3)) add('horn', here, step, length * .97, note, part.pad * .4);
          if (part.strum) tonesIn(chord, 48, 64).forEach((note, i) => add('harp', here, step + i * .12, length - 1, note, part.strum * (.8 - i * .06)));
        }
        if (part.pluck) for (let step = 0; step < 8; step++) { const chord = chordAt(b, step), notes = tonesIn(chord, 52, 72); add('harp', here, step, Math.min(3, 4 - step % 4), notes[[0, 2, 3, 4, 3, 2, 4, 2][step]] ?? notes[0], part.pluck * (step % 4 ? .7 : 1)); }
        if (part.arp) for (let step = 0; step < 16; step++) { const notes = tonesIn(chordAt(b, step / 2), 62, 79); add('chip', here, step / 2, .45, notes[[0, 1, 2, 3, 2, 1, 2, 1][step % 8]], part.arp * (step % 4 ? .7 : 1)); }
        if (part.stabs) for (const step of [2, 5, 6]) for (const note of tonesIn(chordAt(b, step), 57, 68).slice(0, 3)) add('chip', here, step, .7, note, part.stabs);
        const low = step => above(chordAt(b, step).root, 38), fifth = step => above((chordAt(b, step).root + 7) % 12, 38), lead = above(next.root, 38);
        // One scale step from the next bar's root, from whichever side is nearer.
        const approach = [lead - 2, lead - 1, lead + 1, lead + 2].filter(n => [0, 2, 4, 5, 7, 9, 11].includes(n % 12)).sort((x, y) => Math.abs(x - low(6)) - Math.abs(y - low(6)))[0];
        if (part.bass === 'hold') for (const [step, length, chord] of halves) add('bass', here, step, length * .95, above(chord.root, 38), 1);
        if (part.bass === 'walk') { add('bass', here, 0, 2.8, low(0), 1); add('bass', here, 3, .9, fifth(3), .7); add('bass', here, 4, 2.8, split ? low(4) : fifth(4), .9); add('bass', here, 7, .9, approach, .7); }
        if (part.bass === 'gallop') [[0, 1, low], [1, .5, low], [1.5, .5, low], [2, 1, fifth], [3, .5, low], [3.5, .5, low], [4, 1, low], [5, .5, low], [5.5, .5, low], [6, 1, fifth]].forEach(([step, length, note]) => add('bass', here, step, length * .85, note(step), step % 2 ? .75 : 1));
        if (part.bass === 'gallop') add('bass', here, 7, .85, approach, .85);
        for (const [drum, lines] of Object.entries(DRUMS[part.drums] ?? {})) [...(b === last && lines[1] || lines[0])].forEach((hit, step) => { if (hit !== '.') add(drum, here, step / 2, 1, 0, Number(hit) / 8); });
      });
      bar += chords.length;
    };
    if (piece.intro) play(piece.intro);
    const from = bar * 8 * eighth;
    piece.sections.forEach(play);
    return { sounds: sounds.sort((a, b) => a.at - b.at), from, to: bar * 8 * eighth, once: !!piece.once };
  }
  const compiled = {}, score = name => compiled[name] ??= compile(PIECES[name]);

  // --- Which piece ------------------------------------------------------------------------------------------------
  // The page says which screens are up and when a match is decided; this answers with the piece that belongs there.
  function director() {
    let now = 'lobby', resultSeen = false;
    return {
      get now() { return now; },
      pages({ front, result }) {
        if (front) { now = 'lobby'; resultSeen = false; }
        else if (now === 'match' || now === 'lobby' && !resultSeen || resultSeen && !result) { now = 'match'; resultSeen = false; }
        else resultSeen ||= result;
        return now;
      },
      end(won) { resultSeen = false; return now = won ? 'win' : 'lose'; },
      // The ending has played out: back to the calm theme until the next match.
      rest() { resultSeen = true; return now = 'lobby'; },
    };
  }

  // --- The players ------------------------------------------------------------------------------------------------
  // voice: [loudness, left-right, how much echo]
  const MIX = { lute: [.34, -.12, .3], harp: [.17, .3, .3], whistle: [.12, .15, .4], pulse: [.085, -.08, .25], chip: [.03, .35, .15], horn: [.1, -.25, .15], drone: [.07, 0, 0], bass: [.24, 0, 0], boom: [.3, 0, 0], tom: [.26, -.2, .1], snare: [.13, .1, .05], tick: [.045, -.3, 0] };

  // Everything one AudioContext needs, live or offline. begin() starts a piece and returns { fill(until), stop(when, fade) }.
  function band(ctx, out) {
    const wave = duty => { const n = 24, re = new Float32Array(n), im = new Float32Array(n); for (let k = 1; k < n; k++) im[k] = 2 / (k * Math.PI) * Math.sin(k * Math.PI * duty) * (1 - k / n); return ctx.createPeriodicWave(re, im); };
    const waves = { pulse: wave(.25), chip: wave(.125), horn: wave(.42) }, strings = new Map(), rate = ctx.sampleRate;
    let seed = 7;
    const random = () => (seed = seed * 16807 % 2147483647) / 1073741823.5 - 1;
    const hiss = ctx.createBuffer(1, rate, rate);
    { const data = hiss.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = random(); }
    const echo = ctx.createDelay(1), again = ctx.createGain(), dull = ctx.createBiquadFilter();
    echo.delayTime.value = .29; again.gain.value = .32; dull.type = 'lowpass'; dull.frequency.value = 2200;
    echo.connect(dull).connect(again).connect(echo); dull.connect(out);

    // A plucked string: a burst of noise going round a loop one wave long, losing its edge each time (Karplus-Strong).
    function string(note, bright) {
      const key = note + (bright ? 'b' : ''), hz = 440 * 2 ** ((note - 69) / 12);
      if (!strings.has(key)) {
        const size = Math.round(rate / hz), length = Math.ceil(rate * 1.8), buffer = ctx.createBuffer(1, length, rate), data = buffer.getChannelData(0), keep = .5 ** (1 / (hz * (bright ? .5 : .36)));
        let soft = 0, mean = 0;
        for (let i = 0; i < size; i++) { soft += (random() - soft) * (bright ? .55 : .3); data[i] = soft; mean += soft / size; }
        let top = 0;
        for (let i = 0; i < size; i++) { data[i] -= mean; top = Math.max(top, Math.abs(data[i])); }
        for (let i = 0; i < size; i++) data[i] /= top;
        for (let i = size; i < length; i++) data[i] = keep * (.5 * data[i - size] + .5 * data[i - size + (i > size ? -1 : 0)]);
        // Averaging two neighbours makes the loop half a sample longer.
        strings.set(key, { buffer, speed: hz * (size + .5) / rate });
      }
      return strings.get(key);
    }

    function sound({ voice, pitch: note, length, gain }, at, desk) {
      const env = ctx.createGain(), g = env.gain, hz = 440 * 2 ** ((note - 69) / 12), end = at + length;
      let source, last = end;
      env.connect(desk[voice]);
      const osc = (type, freq = hz) => { const o = ctx.createOscillator(); if (waves[type]) o.setPeriodicWave(waves[type]); else o.type = type; o.frequency.setValueAtTime(freq, at); return o; };
      const strike = (peak, decay) => { g.setValueAtTime(0, at); g.linearRampToValueAtTime(peak, at + .002); g.exponentialRampToValueAtTime(.0005, last = at + decay); g.linearRampToValueAtTime(0, last += .01); };
      const hold = (attack, sustain, release) => { const top = Math.min(at + attack, end); g.setValueAtTime(0, at); g.linearRampToValueAtTime(gain, top); g.setTargetAtTime(gain * sustain, top, .12); g.setTargetAtTime(0, end, release / 4); last = end + release * 1.6; };
      const filtered = (from, type, hzs) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = hzs; from.connect(f).connect(env); };
      const noise = (type, freq, decay) => { source = ctx.createBufferSource(); source.buffer = hiss; filtered(source, type, freq); strike(gain, decay); source.start(at, (at * 7.3) % .5); source.stop(last); };
      if (voice === 'tick') return noise('highpass', 7000, .045);
      if (voice === 'snare') {
        noise('bandpass', 1900, .13);
        const skin = osc('triangle', 210); skin.frequency.exponentialRampToValueAtTime(150, at + .08);
        const body = ctx.createGain(); body.gain.value = .7; skin.connect(body).connect(env); skin.start(at); skin.stop(last);
        return;
      }
      if (voice === 'boom' || voice === 'tom') {
        const top = voice === 'boom' ? 118 : 210;
        source = osc('sine', top); source.frequency.exponentialRampToValueAtTime(top * .48, at + .11); strike(gain, voice === 'boom' ? .3 : .22); source.connect(env);
      } else if (voice === 'lute' || voice === 'harp') {
        const { buffer, speed } = string(note, voice === 'lute');
        source = ctx.createBufferSource(); source.buffer = buffer; source.playbackRate.value = speed; source.connect(env);
        const ring = Math.max(length, .5); g.setValueAtTime(gain, at); g.setTargetAtTime(0, at + ring, .09); last = Math.min(at + ring + .55, at + 1.75 / speed);
      } else {
        source = osc({ whistle: 'triangle', bass: 'triangle', drone: 'horn' }[voice] ?? voice);
        if (voice === 'whistle' || voice === 'pulse') {
          hold(voice === 'whistle' ? .035 : .008, .72, .09);
          if (length > .35) { // long notes start to sing
            const shake = ctx.createOscillator(), depth = ctx.createGain();
            shake.frequency.value = 5.4; depth.gain.setValueAtTime(0, at + .18); depth.gain.linearRampToValueAtTime(voice === 'whistle' ? 14 : 9, at + .5);
            shake.connect(depth).connect(source.detune); shake.start(at); shake.stop(last);
          }
          source.connect(env);
        } else if (voice === 'horn' || voice === 'drone') { hold(voice === 'drone' ? .35 : .05, .8, .2); filtered(source, 'lowpass', voice === 'drone' ? 420 : 950); }
        else if (voice === 'bass') { hold(.006, .7, .05); source.connect(env); }
        else { hold(.004, .4, .04); source.connect(env); }
      }
      source.start(at); source.stop(last);
    }

    return {
      begin(name, begins, skip = 0) {
        const { sounds, from, to, once } = score(name), bus = ctx.createGain(), desk = {}, at = begins - skip; // skip: seconds already heard
        for (const [voice, [level, side, wet]] of Object.entries(MIX)) {
          const channel = desk[voice] = ctx.createGain(), pan = ctx.createStereoPanner(), send = ctx.createGain();
          channel.gain.value = level; pan.pan.value = side; send.gain.value = wet;
          channel.connect(pan).connect(bus); if (wet) channel.connect(send).connect(bus.echo ??= ctx.createGain());
        }
        bus.connect(out); bus.echo.connect(echo);
        let i = 0, turn = 0, first = sounds.findIndex(s => s.at >= from - 1e-6);
        return {
          name, ends: once ? at + to : Infinity,
          // Hands over every sound that starts before "until", going round and round.
          fill(until) {
            for (;;) {
              if (i === sounds.length) { if (once) return; i = first; turn++; }
              const when = at + sounds[i].at + turn * (to - from);
              if (when >= until) return;
              // After a long hitch, skip what was missed instead of playing it all at once.
              if (when > ctx.currentTime - .05) sound(sounds[i], Math.max(when, ctx.currentTime), desk);
              i++;
            }
          },
          fadeIn(length) { for (const { gain } of [bus, bus.echo]) { gain.setValueAtTime(0, begins); gain.linearRampToValueAtTime(1, begins + length); } },
          played: () => Math.max(0, ctx.currentTime - at),
          stop(length) {
            const now = ctx.currentTime;
            for (const { gain } of [bus, bus.echo]) { gain.cancelScheduledValues(now); gain.setTargetAtTime(0, now, length / 4); }
            setTimeout(() => { bus.disconnect(); bus.echo.disconnect(); }, length * 1500 + 200);
          },
        };
      },
    };
  }

  const api = { PIECES, readBars, readChords, score, director, band, end() {} };
  if (typeof document === 'undefined') return api;

  // --- On the page --------------------------------------------------------------------------------------------------
  // Shares the page's one audio context (sound.js), which wakes at the first tap or key. With the slider at 0 or the
  // tab hidden nothing is played at all, and the tune picks up where it was.
  const AHEAD = 1, EVERY_MS = 200, NAP = .4;
  const stage = director(), $ = id => document.getElementById(id);
  let ctx, master, players, current = null, paused = null, timer = 0, awake = false, resting = 0;
  const level = () => { const v = Number($('fx-music').value) / 100; return v * v; };

  function start(fadeOut, fadeIn, skip = 0) {
    current?.stop(fadeOut);
    current = players.begin(stage.now, ctx.currentTime + .06, skip);
    if (fadeIn) current.fadeIn(fadeIn);
    current.fill(ctx.currentTime + AHEAD);
  }
  function follow() {
    if (!awake || current?.name === stage.now) return;
    // Into a match and into an ending on the spot; back to the calm theme gently.
    if (stage.now === 'lobby') start(1, 1.2); else start(stage.now === 'match' ? .5 : .25, 0);
  }
  function pump() {
    current.fill(ctx.currentTime + AHEAD);
    if (ctx.currentTime > current.ends) { stage.rest(); follow(); }
  }
  function wake() {
    const want = !!HeirSound.audio() && !document.hidden && level() > 0;
    if (want && !ctx) { ctx = HeirSound.audio(); master = ctx.createGain(); master.gain.value = level(); players = band(ctx, master); }
    if (want) master.gain.setTargetAtTime(level(), ctx.currentTime, .05);
    if (want === awake) return;
    awake = want;
    if (want) {
      clearTimeout(resting);
      master.connect(ctx.destination);
      // An ending that was cut off, or that nobody was there to hear, is over by now.
      if (score(stage.now).once) stage.rest();
      if (paused?.name === stage.now) start(0, .3, paused.played); else start(0, 0);
      timer = setInterval(pump, EVERY_MS);
    } else {
      clearInterval(timer);
      paused = { name: current.name, played: current.played() };
      current.stop(NAP); current = null;
      resting = setTimeout(() => master.disconnect(), NAP * 1500 + 200);
    }
  }
  Object.defineProperty(api, 'playing', { get: () => awake && ctx.state === 'running' ? current.name : null });
  api.end = won => { stage.end(won); follow(); };
  addEventListener('DOMContentLoaded', () => {
    const shown = id => $(id).classList.contains('show'), look = () => { stage.pages({ front: shown('lobby') || shown('room'), result: shown('result') }); follow(); };
    const watch = new MutationObserver(look);
    for (const id of ['lobby', 'room', 'result']) watch.observe($(id), { attributes: true, attributeFilter: ['class'] });
    $('fx-music').addEventListener('input', wake);
    // Browsers keep sound off until the first tap or key; phones only count a finished tap. sound.js hears these first.
    for (const type of ['pointerup', 'click', 'keydown']) addEventListener(type, wake, true);
    document.addEventListener('visibilitychange', wake);
  });
  return api;
})();
