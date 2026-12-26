const test = require('node:test'), assert = require('node:assert');
require('../public/sim.js');
const { knock, slide, KNOCK } = globalThis.HeirSim;
const HALL = [70, 890, 65, 480];
const settle = p => { for (let i = 0; i < 60; i++) slide(p, 1 / 60, HALL); return p; };

test('a heavier blow pushes further, along the blow, and then it is over', () => {
  const moved = how => { const p = { x: 400, y: 300 }; knock(p, null, 0, -1, how); settle(p); assert.deepEqual([p.x, p.kx, p.ky + 0], [400, 0, 0]); return 300 - p.y; };
  const [light, medium, heavy] = ['light', 'medium', 'heavy'].map(moved);
  assert.ok(light < medium && medium < heavy);
  assert.ok(Math.abs(heavy - KNOCK.heavy / 12) < 2, 'about a twelfth of its speed');
});

test('a sword pushes back at whoever swung it, a little', () => {
  const victim = { x: 400, y: 300 }, attacker = { x: 370, y: 300 };
  knock(victim, attacker, 1, 0, 'medium'); settle(victim); settle(attacker);
  assert.ok(victim.x > 400 && attacker.x < 370);
  assert.ok(victim.x - 400 > 3 * (370 - attacker.x));
});

test('walls stop a push', () => {
  const p = { x: 888, y: 66 };
  knock(p, null, Math.SQRT1_2, -Math.SQRT1_2, 'heavy');
  assert.deepEqual([settle(p).x, p.y], [890, 65]);
});
