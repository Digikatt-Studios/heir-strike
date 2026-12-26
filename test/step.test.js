const test = require('node:test'), assert = require('node:assert');
require('../public/sim.js');
const { BITS, STUN, BOMB, spawn, save, load, step, knock } = globalThis.HeirSim;
const heir = more => ({ ...spawn(0), x: 400, y: 300, ...more });
const run = (p, steps, bits = 0, slot = 1) => { const events = []; for (let i = 0; i < steps; i++) events.push(step(p, bits, slot)); return events.filter(Boolean); };

test('while stunned nothing you press works, and afterwards it does', () => {
  const p = heir({ stun: STUN });
  assert.deepEqual(run(p, 5, BITS.right | BITS.sprint | BITS.guard, 2), []);
  assert.deepEqual([p.x, p.guard, p.sprinting, p.stamina], [400, false, false, 100]);
  run(p, 5, BITS.right);
  assert.ok(p.x > 400);
});

test('a dash held through a stun starts when it ends; a swing pressed then is lost', () => {
  const p = heir({ stun: STUN });
  const events = run(p, 12, BITS.dash | BITS.attack);
  assert.deepEqual(events, []);
  assert.ok(p.dashT > 0);
});

test('an arrow let go while stunned is lost', () => {
  const p = heir();
  run(p, 30, BITS.attack, 3); p.stun = STUN;
  assert.deepEqual(run(p, 1, 0, 3), []);
  assert.equal(p.bow, 0);
});

test('the fallen still slide from the last blow', () => {
  const p = heir({ dead: true });
  knock(p, null, 1, 0, 'heavy'); run(p, 60);
  assert.ok(p.x > 414);
});

test('a page that replays its steps from what the host sent ends up in the same place', () => {
  const host = heir(); knock(host, null, .6, -.8, 'heavy'); host.stun = STUN;
  run(host, 4, BITS.left);
  const page = load(JSON.parse(JSON.stringify(save(host))));
  for (const p of [host, page]) run(p, 40, BITS.left | BITS.down);
  assert.ok(Math.hypot(host.x - page.x, host.y - page.y) < .01);
  assert.deepEqual([page.bombs, page.stun, page.kx], [host.bombs, host.stun, host.kx]);
});

test('an empty pack drops no bomb', () => {
  const p = heir({ bombs: 1 });
  assert.equal(run(p, 1, BITS.attack, 4).length, 1);
  run(p, 60);
  assert.equal(run(p, 1, BITS.attack, 4).length, 0);
  assert.equal(BOMB.carried, spawn(0).bombs);
});
