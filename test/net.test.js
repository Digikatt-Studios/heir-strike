const test = require('node:test'), assert = require('node:assert');

// A broker and a relay that answer only when the test says so.
const sockets = [], peers = [];
globalThis.location = { protocol: 'https:', host: 'game.test' };
globalThis.addEventListener = () => {};
globalThis.WebSocket = class { constructor(url) { this.url = url; this.readyState = 0; this.sent = []; sockets.push(this); } send(d) { this.sent.push(d); } close() { this.readyState = 3; this.onclose?.({ code: 1000 }); } open() { this.readyState = 1; this.onopen?.(); } };
globalThis.Peer = class { constructor(id) { this.id = id; this.on_ = {}; peers.push(this); } on(type, fn) { this.on_[type] = fn; } say(type, what) { this.on_[type]?.(what); } destroy() { this.destroyed = true; } };
require('../public/net.js');
const { host, join } = globalThis.HeirNet;

function setup(t) {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
  sockets.length = peers.length = 0;
  const heard = [];
  return { heard, handlers: { onOpen: () => heard.push('open'), onFail: why => heard.push(why), onGuest: () => heard.push('guest') } };
}

test('a room opens once broker and relay have both answered', t => {
  const { heard, handlers } = setup(t);
  host('ABCDE', handlers);
  peers[0].say('open'); assert.deepEqual(heard, []);
  sockets[0].open(); sockets[0].onmessage({ data: '!ok' });
  assert.deepEqual(heard, ['open']);
});
test('a room given up while connecting never opens, and lets go of its code', t => {
  const { heard, handlers } = setup(t);
  host('ABCDE', handlers).close();
  sockets[0].open(); sockets[0].onmessage({ data: '!ok' }); peers[0].say('open');
  t.mock.timers.tick(60000);
  assert.deepEqual(heard, []);
  assert.ok(peers[0].destroyed); assert.equal(sockets[0].readyState, 3);
  assert.equal(peers.length + sockets.length, 2);
});
test('joining given up while connecting stays given up', async t => {
  const { heard, handlers } = setup(t);
  const attempt = join('ABCDE', handlers);
  await null;
  attempt.close();
  peers[0].say('open'); peers[0].say('error', { type: 'network' });
  t.mock.timers.tick(60000);
  assert.deepEqual(heard, []);
  assert.ok(peers[0].destroyed); assert.equal(sockets.length, 0);
});
test('a server that never answers is an error, not an endless wait', async t => {
  const { heard, handlers } = setup(t);
  host('ABCDE', handlers); t.mock.timers.tick(8000);
  join('ABCDE', handlers); await null; t.mock.timers.tick(10000); t.mock.timers.tick(6000);
  assert.deepEqual(heard, ['offline', 'offline']);
});
