const test = require('node:test');
const assert = require('node:assert');
require('../public/ui.js');
const { quarters } = globalThis.HeirUI;

test('health fills five hearts from the left, a quarter at a time', () => {
  assert.deepEqual(quarters(1), [4, 4, 4, 4, 4]);
  assert.deepEqual(quarters(.5), [4, 4, 2, 0, 0]);
  assert.deepEqual(quarters(16 / 20), [4, 4, 4, 4, 0]);
  assert.deepEqual(quarters(0), [0, 0, 0, 0, 0]);
});
test('an heir still standing always shows some heart', () => {
  assert.deepEqual(quarters(.01), [1, 0, 0, 0, 0]);
  assert.deepEqual(quarters(.96), [4, 4, 4, 4, 4]);
});
