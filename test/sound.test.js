const test = require('node:test');
const assert = require('node:assert');
const path = require.resolve('../public/sound.js');
require(path);
const { roomSounds } = globalThis.HeirSound;

const news = (ids, more) => ({ players: [...ids].map(id => ({ id })), started: false, winner: null, ...more });

test('getting into a room sounds once, whoever is already there', () => {
  assert.deepEqual(roomSounds(null, news('a')), ['room']);
  assert.deepEqual(roomSounds(null, news('abc')), ['room']);
});
test('an heir arriving or leaving is heard once, and other room news is silent', () => {
  assert.deepEqual(roomSounds(news('a'), news('ab')), ['join']);
  assert.deepEqual(roomSounds(news('ab'), news('ab')), []);
  assert.deepEqual(roomSounds(news('abc'), news('ac')), ['leave']);
});
test('a match starting is heard, also a rematch, but not its end', () => {
  const on = news('ab', { started: true }), won = news('ab', { started: true, winner: 'a' });
  assert.deepEqual(roomSounds(news('ab'), on), ['start']);
  assert.deepEqual(roomSounds(on, won), []);
  assert.deepEqual(roomSounds(won, won), []);
  assert.deepEqual(roomSounds(won, on), ['start']);
});

// The page around sound.js, with just enough of a browser to count what would be heard.
function page() {
  const heard = { starts: 0, contexts: 0 }, on = {}, slider = { value: '60' };
  const param = () => ({ setValueAtTime() {}, exponentialRampToValueAtTime() {}, value: 0 });
  const node = () => ({ gain: param(), frequency: param(), connect: next => next, start() { heard.starts++; }, stop() {} });
  const saved = {}, fakes = {
    document: { getElementById: () => slider },
    addEventListener: (type, fn) => (on[type] ||= []).push(fn),
    AudioContext: class {
      constructor() { heard.contexts++; this.state = 'suspended'; this.currentTime = 0; this.sampleRate = 8000; }
      resume() { this.state = 'running'; return Promise.resolve(); }
      createGain() { return node(); } createOscillator() { return node(); } createBufferSource() { return node(); } createBiquadFilter() { return node(); }
      createBuffer(_, length) { return { getChannelData: () => new Float32Array(length) }; }
    },
  };
  for (const key in fakes) { saved[key] = globalThis[key]; globalThis[key] = fakes[key]; }
  delete require.cache[path];
  require(path);
  const sound = globalThis.HeirSound;
  return { sound, heard, slider, tap: () => on.pointerup.forEach(fn => fn({})), leave() { Object.assign(globalThis, saved); } };
}

test('nothing sounds or piles up before the first tap', () => {
  const p = page();
  try {
    assert.equal(p.sound.play('join'), false);
    assert.equal(p.heard.contexts, 0);
    p.tap();
    assert.equal(p.heard.starts, 0);
    assert.equal(p.sound.play('join'), true);
  } finally { p.leave(); }
});
test('volume at 0 is silent, for menus and fighting alike', () => {
  const p = page();
  try {
    p.tap();
    p.slider.value = '0';
    for (const name in p.sound.SOUNDS) p.sound.play(name);
    p.sound.tone('sine', 100, 50, .1, 1);
    p.sound.noise(500, .1, 1);
    assert.equal(p.heard.starts, 0);
  } finally { p.leave(); }
});
test('the same sound twice in a moment is heard once', () => {
  const p = page();
  try {
    p.tap();
    assert.equal(p.sound.play('tick'), true);
    assert.equal(p.sound.play('tick'), false);
    assert.equal(p.sound.play('press'), true);
  } finally { p.leave(); }
});
