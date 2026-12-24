const test = require('node:test'), assert = require('node:assert');
require('../public/pose.js');
const { frame, SWING, DASH } = globalThis.HeirPose;
const [UP, RIGHT, DOWN, LEFT] = [0, 1, 2, 3];

test('walking, swinging and dashing each have their own pictures per direction', () => {
  const all = [UP, LEFT, DOWN].flatMap(face => [{ moving: true }, { swingLeft: SWING / 2 }, { dashLeft: DASH / 2 }, {}].map(doing => frame({ face, ...doing })));
  assert.equal(new Set(all).size, all.length);
  assert.equal(frame({ face: LEFT, moving: true }), frame({ face: RIGHT, moving: true })); // mirrored when drawn
});

test('a swing or dash stays within its row to the end', () => {
  assert.equal(frame({ face: DOWN, swingLeft: SWING }), 33);
  assert.equal(frame({ face: DOWN, swingLeft: 1e-9 }), 38);
  assert.equal(frame({ face: UP, dashLeft: DASH }), 66);
  assert.equal(frame({ face: UP, dashLeft: 1e-9 }), 80);
});
