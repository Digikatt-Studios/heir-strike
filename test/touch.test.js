const test = require('node:test');
const assert = require('node:assert');
require('../public/touch.js');
const { steer, keysFor } = globalThis.HeirTouch;

const at = (degrees, reach = 40) => [Math.cos(degrees * Math.PI / 180) * reach, Math.sin(degrees * Math.PI / 180) * reach];
const keys = (degrees, reach) => keysFor(steer(...at(degrees, reach))).sort().join('+');

test('the stick presses the keys for all eight directions', () => {
  assert.deepEqual([0, 45, 90, 135, 180, 225, 270, 315].map(d => keys(d)),
    ['KeyD', 'KeyD+KeyS', 'KeyS', 'KeyA+KeyS', 'KeyA', 'KeyA+KeyW', 'KeyW', 'KeyD+KeyW']);
});
test('a resting thumb presses nothing', () => assert.equal(keys(200, 8), ''));
test('pushing far sprints, and easing back a little does not stop it', () => {
  assert.equal(keys(0, 70), 'KeyD+KeyZ');
  const far = steer(...at(0, 70));
  assert.equal(steer(...at(0, 56), far).sprint, true);
  assert.equal(steer(...at(0, 45), far).sprint, false);
});
test('a thumb wobbling on the edge between two directions does not flicker', () => {
  for (const edge of [22.5, 157.5, 202.5, 337.5]) {
    const first = steer(...at(edge - 2)), wobble = steer(...at(edge + 2), first);
    assert.equal(wobble.way, first.way, `at ${edge}`);
  }
  assert.equal(steer(...at(60), steer(...at(0))).way, 1);
  assert.equal(steer(...at(1), steer(...at(-1))).way, 0);
});
