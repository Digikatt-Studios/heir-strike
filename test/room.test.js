const test = require('node:test'), assert = require('node:assert');
require('../public/sim.js'); require('../public/room.js');
const { BITS, PROTOCOL } = globalThis.HeirSim;

// A clock the test moves, and players whose messages can be lost.
function setup(t, count = 2) {
  t.mock.timers.enable({ apis: ['Date'], now: 1e6 });
  const room = new globalThis.HeirRoom();
  const heirs = Array.from({ length: count }, (_, i) => {
    const h = { seq: 0, pending: [], got: [], send: raw => h.got.push(JSON.parse(raw)), fast: raw => { h.tick = JSON.parse(raw); }, close() { h.closed = true; } };
    room.message(h, JSON.stringify({ type: 'join', v: PROTOCOL, name: 'H' + i }));
    return h;
  });
  const start = () => room.message(heirs[0], '{"type":"start"}');
  const play = (h, steps, bits = 0, slot = 1, { lose = false, seen } = {}) => {
    for (let i = 0; i < steps; i++) h.pending.push([1, bits, slot]);
    h.seq += steps;
    if (!lose) room.message(h, JSON.stringify({ type: 'cmd', seq: h.seq, runs: h.pending, seen }));
  };
  const wait = ms => { t.mock.timers.tick(ms); room.step(); for (const h of heirs) if (h.tick) h.pending = h.pending.slice(h.pending.length - (h.seq - h.tick.ack)); };
  const me = h => room.players.get(h);
  return { room, heirs, start, play, wait, me };
}

test('a lost message costs no steps, and a repeated one adds none', t => {
  const { heirs: [a], room, start, play, wait, me } = setup(t);
  start(); wait(500);
  const x = me(a).x;
  play(a, 6, BITS.right, 1, { lose: true });
  play(a, 6, BITS.right);
  assert.ok(Math.abs(me(a).x - x - 112 * 12 / 60) < 1e-6);
  room.message(a, JSON.stringify({ type: 'cmd', seq: a.seq, runs: a.pending }));
  assert.ok(Math.abs(me(a).x - x - 112 * 12 / 60) < 1e-6);
});

test('nobody outruns the clock', t => {
  const { heirs: [a], start, play, wait, me } = setup(t);
  start(); wait(2000);
  const x = me(a).x;
  for (let i = 0; i < 10; i++) play(a, 60, BITS.right);
  assert.ok(me(a).x - x <= 112 + 1e-6);
});

test('a swing is judged where the attacker saw the other', t => {
  const { heirs: [a, b], start, play, wait, me } = setup(t);
  start(); wait(500);
  Object.assign(me(a), { x: 300, y: 200, face: 1 }); Object.assign(me(b), { x: 330, y: 200 });
  play(b, 1); const seen = { 1: me(b).t };
  wait(200); play(b, 12, BITS.right | BITS.sprint); // now 66 px away
  assert.ok(me(b).x - me(a).x > 39);
  play(a, 2, BITS.attack, 1, { seen });
  assert.equal(me(b).hp, 76);
  play(a, 2, BITS.attack, 1, { seen });
  assert.equal(me(b).hp, 76, 'one swing hits once');
});

test('a match runs to a winner and the host can start another', t => {
  const { heirs: [a, b], start, play, wait, me } = setup(t);
  start(); wait(100);
  for (let i = 0; i < 400 && !a.tick?.over; i++) {
    if (!me(b).dead) Object.assign(me(a), { x: 300, y: 200, face: 1 }), Object.assign(me(b), { x: 325, y: 200 });
    play(a, 6, i % 6 ? 0 : BITS.attack); play(b, 6); wait(100);
    if (a.got.at(-1).winner) break;
  }
  assert.equal(b.got.at(-1).winner, me(a).id);
  start();
  const state = b.got.at(-1);
  assert.equal(state.winner, null); assert.equal(state.started, true);
  assert.deepEqual(state.players.map(p => p.hp), [100, 100]);
});

test('a fifth player and an old page are turned away', t => {
  const { room } = setup(t, 4);
  for (const join of [{ v: PROTOCOL }, {}]) {
    const got = []; let closed = false;
    room.message({ send: raw => got.push(JSON.parse(raw)), close() { closed = true; } }, JSON.stringify({ type: 'join', ...join }));
    assert.equal(got[0].type, 'reject'); assert.ok(closed);
  }
});

test('a match with a new rival starts at full health', t => {
  const { room, heirs: [a, b], start, wait, me } = setup(t);
  start(); wait(100);
  Object.assign(me(a), { hp: 4, lives: 1 });
  room.remove(b);
  room.message({ send() {}, fast() {}, close() {} }, JSON.stringify({ type: 'join', v: PROTOCOL }));
  start();
  assert.deepEqual([me(a).hp, me(a).lives], [100, 3]);
});

test('steps held up on the way still count after a wait in the lobby', t => {
  const { heirs: [a], start, play, wait, me } = setup(t);
  wait(5000); start(); wait(33); wait(150);
  const x = me(a).x;
  play(a, 12, BITS.right); play(a, 12, BITS.right);
  assert.ok(Math.abs(me(a).x - x - 112 * 24 / 60) < 1e-6);
});

test('pages are told once about each shot, blow and block', t => {
  const { heirs: [a, b], start, play, wait, me } = setup(t);
  start(); wait(500);
  Object.assign(me(a), { x: 300, y: 200, face: 1 }); Object.assign(me(b), { x: 330, y: 200, face: 3 });
  const told = type => b.got.filter(m => m.type === type);
  play(b, 2); play(a, 20, BITS.attack);
  assert.deepEqual(told('hit'), [{ type: 'hit', to: 1, by: 0, kind: 'sword', how: 'medium', damage: 24, dx: 1, dy: 0 }]);
  Object.assign(me(b), { x: 330, kx: 0, stun: 0 }); // back in reach, and over the blow
  play(b, 2, BITS.guard, 2); play(a, 10); wait(400); play(b, 2, BITS.guard, 2); play(a, 10, BITS.attack);
  assert.equal(told('hit').at(-1).how, 'block');
  assert.equal(me(b).hp, 76);
  wait(500); play(a, 20, BITS.attack, 3); play(a, 1, 0, 3);
  const [shot] = told('shot');
  assert.deepEqual([shot.by, shot.shot.dx], [0, 1]);
  wait(100); wait(100);
  assert.deepEqual(told('gone').map(m => m.id), [shot.id]);
});

const names = room => [...room.players.values()].map(p => p.name);
const rename = (room, who, name, extra = {}) => room.message(who, JSON.stringify({ type: 'rename', name, ...extra }));

test('a player can change their own name, and everyone hears', t => {
  const { heirs: [a, b], room, me } = setup(t);
  rename(room, b, '  Robin  ');
  assert.deepEqual(names(room), ['H0', 'Robin']);
  assert.equal(a.got.at(-1).players[1].name, 'Robin');
  assert.equal(b.got.at(-1).players[1].name, 'Robin');
  rename(room, b, 'Mine', { id: me(a).id });
  assert.deepEqual(names(room), ['H0', 'Mine']);
});
test('a new name follows the rules for joining: 16 characters at most, and it may be taken', t => {
  const { heirs: [a, b], room } = setup(t);
  rename(room, a, 'x'.repeat(40));
  rename(room, b, 'x'.repeat(16));
  assert.deepEqual(names(room), ['x'.repeat(16), 'x'.repeat(16)]);
});
test('an empty or broken name keeps the old one, and tells nobody', t => {
  const { heirs: [a], room } = setup(t), heard = a.got.length;
  for (const bad of ['', '   ', null, 7, ['a'], { a: 1 }]) rename(room, a, bad);
  rename(room, { send() {}, close() {} }, 'Stranger');
  assert.deepEqual(names(room), ['H0', 'H1']);
  assert.equal(a.got.length, heard);
});
test('names are fixed during a match and open again once it is won', t => {
  const { heirs: [a], room, start } = setup(t);
  start();
  rename(room, a, 'Sneaky');
  assert.equal(names(room)[0], 'H0');
  room.winner = room.players.get(a).id;
  rename(room, a, 'Champion');
  assert.equal(names(room)[0], 'Champion');
});

test('a host who leaves tells everyone, and the room is empty', t => {
  const { heirs, room } = setup(t, 3);
  room.close('Closed.');
  for (const h of heirs) assert.deepEqual(h.got.at(-1), { type: 'reject', reason: 'Closed.' });
  assert.equal(room.players.size, 0);
});

const near = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const place = (p, x, y, more = {}) => Object.assign(p, { x, y, ...more });

test('a sword pushes its victim back, stuns them for a moment, and rocks the attacker', t => {
  const { heirs: [a, b], start, play, wait, me } = setup(t);
  start(); wait(500);
  place(me(a), 300, 200, { face: 1 }); place(me(b), 330, 200, { face: 3 });
  play(b, 1); play(a, 2, BITS.attack);
  play(b, 5, BITS.right);
  const pushed = me(b).x; // five steps of walking would be 9 px, but they cannot walk yet
  assert.ok(pushed > 335 && pushed < 338.5, String(pushed));
  wait(500); play(b, 30); play(a, 30);
  near(me(b).x, 330 + 120 / 12, 1.2);
  near(me(a).x, 300 - 36 / 12, .5);
});

test('a hit stops the swing of whoever is hit', t => {
  const { heirs: [a, b], start, play, wait, me } = setup(t);
  start(); wait(500);
  place(me(a), 300, 200, { face: 1 }); place(me(b), 330, 200, { face: 3 });
  play(b, 1); play(a, 1, BITS.attack); play(b, 6, BITS.attack);
  assert.deepEqual([me(a).hp, me(b).hp], [100, 76]);
});

test('a shield stops the blow but still gives way a little, without a stun', t => {
  const { heirs: [a, b], start, play, wait, me } = setup(t);
  start(); wait(500);
  place(me(a), 300, 200, { face: 1 }); place(me(b), 330, 200, { face: 3 });
  play(b, 2, BITS.guard, 2); play(a, 1, BITS.attack);
  assert.equal(me(b).stun, 0);
  wait(500); play(b, 30, BITS.guard, 2);
  assert.equal(me(b).hp, 100); near(me(b).x, 335, .7);
});

test('the wall stops a push online too', t => {
  const { heirs: [a, b], start, play, wait, me } = setup(t);
  start(); wait(500);
  place(me(a), 862, 200, { face: 1 }); place(me(b), 889, 200);
  play(b, 1); play(a, 1, BITS.attack); wait(500); play(b, 30);
  assert.equal(me(b).x, 890);
});

// Lays a bomb with this heir at a spot, and says where it went.
const lay = (s, h, x, y) => { place(s.me(h), x, y); s.play(h, 1, BITS.attack, 4); s.play(h, 1, 0, 4); return s.room.bombs.at(-1); };
const fuse = s => { for (let i = 0; i < 61; i++) s.wait(33); };

test('a bomb lies where it was dropped for two seconds and then hits whoever is near, its owner too', t => {
  const s = setup(t, 3), { heirs: [a, b, c], room, me } = s;
  s.start(); s.wait(500);
  const bomb = lay(s, a, 300, 200);
  assert.deepEqual([bomb.x, bomb.y], [294, 198]);
  place(me(b), 330, 230); place(me(c), 360, 200);
  for (let i = 0; i < 59; i++) s.wait(33);
  assert.deepEqual([a, b, c].map(h => me(h).hp), [100, 100, 100]);
  s.wait(33); s.wait(33);
  assert.deepEqual([a, b, c].map(h => me(h).hp), [60, 60, 100]);
  assert.equal(room.bombs.length, 0);
  const told = c.got.filter(m => ['bomb', 'boom', 'hit'].includes(m.type));
  assert.deepEqual(told.map(m => m.type), ['bomb', 'boom', 'hit', 'hit']);
  assert.deepEqual(told.slice(2).map(m => [m.to, m.kind, m.how, m.damage]), [[1, 'bomb', 'heavy', 40], [0, 'bomb', 'heavy', 40]]);
  s.play(b, 1); assert.ok(me(b).kx > 0 && me(b).ky > 0, 'pushed away from the bomb');
});

test('a shield towards the bomb stops the blast', t => {
  const s = setup(t), { heirs: [a, b], me } = s;
  s.start(); s.wait(500);
  lay(s, a, 300, 200); place(me(a), 500, 400);
  place(me(b), 330, 200, { face: 3 });
  for (let i = 0; i < 61; i++) { s.play(b, 2, BITS.guard, 2); s.wait(33); }
  assert.equal(me(b).hp, 100);
  assert.equal(a.got.findLast(m => m.type === 'hit').how, 'block');
});

test('eight bombs a life, no faster than two and a half a second', t => {
  const s = setup(t), { heirs: [a, b], room, me } = s;
  s.start(); s.wait(500); place(me(b), 800, 400);
  s.play(a, 1, BITS.attack, 4); s.play(a, 1, 0, 4); s.play(a, 1, BITS.attack, 4); s.play(a, 1, 0, 4);
  assert.equal(room.bombs.length, 1);
  for (let i = 0; i < 12; i++) { place(me(a), 200 + i * 5, 400); me(a).cd = 0; s.wait(33); s.play(a, 1, BITS.attack, 4); s.play(a, 1, 0, 4); }
  assert.equal(room.bombs.length, 8); assert.equal(me(a).bombs, 0);
  place(me(a), 100, 100, { hp: 1 }); me(a).lives = 2; room.hit(me(a), 40, 1, 'bomb', 1, 0);
  for (let i = 0; i < 80; i++) s.wait(33);
  assert.deepEqual([me(a).dead, me(a).bombs, me(a).stun], [false, 8, 0]);
});

test('taking the last rival with you wins, and the match still ends', t => {
  const s = setup(t), { heirs: [a, b], me } = s;
  s.start(); s.wait(500); lay(s, a, 300, 200);
  for (const h of [a, b]) place(me(h), 300, 200, { hp: 10, lives: 1 });
  fuse(s);
  assert.equal(b.got.at(-1).winner, me(a).id);
  assert.equal(b.got.filter(m => m.type === 'state' && m.winner).length, 1, 'said once');
});

test('a bomb still goes off when its owner has left', t => {
  const s = setup(t, 3), { heirs: [a, b, c], room, me } = s;
  s.start(); s.wait(500); lay(s, c, 300, 200); place(me(b), 300, 200); place(me(a), 700, 400);
  room.remove(c); fuse(s);
  assert.equal(me(b).hp, 60);
});

test('bombs do not wait in the lobby for the next match', t => {
  const s = setup(t), { heirs: [a, b], room } = s;
  s.start(); s.wait(500); lay(s, a, 300, 200);
  room.remove(b);
  assert.equal(room.bombs.length, 0);
});

test('someone who joins a match hears of the bombs lying there, with the fuse they have left', t => {
  const s = setup(t), { heirs: [a], room } = s, got = [];
  s.start(); s.wait(500); lay(s, a, 300, 200); s.wait(250); s.wait(250);
  room.message({ send: raw => got.push(JSON.parse(raw)), fast() {}, close() {} }, JSON.stringify({ type: 'join', v: PROTOCOL }));
  assert.equal(got[0].type, 'welcome');
  assert.deepEqual([got.at(-1).type, got.at(-1).t], ['bomb', 1.5]);
});

test('a page can tell its own bomb by the step that dropped it', t => {
  const s = setup(t), { heirs: [a], room } = s;
  s.start(); s.wait(500);
  s.play(a, 7, 0, 4, { lose: true }); s.play(a, 1, BITS.attack, 4, { lose: true }); s.play(a, 3, BITS.attack, 4);
  assert.equal(room.bombs[0].n, 8);
});
