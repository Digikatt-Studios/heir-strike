// The game runs in the host's browser (peer to peer). All that is left here is a dumb relay
// for the phones that cannot connect directly: /relay/CODE?host=1 and /relay/CODE.
//
//   relay -> host:  '+ID' guest arrived, '-ID' guest left, 'ID|raw' data from a guest
//   host -> relay:  'ID|raw' data to one guest, '-ID' drop that guest
//   guests:         bare raw, both ways
const MAX_GUESTS = 8;
const MAX_MESSAGE = 16 * 1024;
// The host sends this every 3 s. The runtime answers it by itself and remembers when, so a host
// whose network vanished without a close frame can be told apart from a live one.
const BEAT = '!hb', BEAT_REPLY = '!ok';
const HOST_STALE_MS = 10_000;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const [, kind, code, extra] = url.pathname.split('/');
    if (kind !== 'relay' && kind !== 'ws') return env.ASSETS.fetch(request);
    const room = String(code || '').toUpperCase();
    if (extra !== undefined || !/^[A-Z0-9]{4,8}$/.test(room)) return new Response('Invalid room code', { status: 400 });
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket required', { status: 426 });
    if (kind === 'ws') return outdated();
    return env.ROOMS.get(env.ROOMS.idFromName(room)).fetch(request);
  }
};

// Pages opened before the update still knock on /ws/CODE: tell them to refresh.
function outdated() {
  const [client, server] = Object.values(new WebSocketPair());
  server.accept();
  server.addEventListener('message', () => {
    server.send(JSON.stringify({ type: 'reject', reason: 'The game was updated. Refresh the page to play.' }));
    server.close(1008, 'Outdated');
  });
  return new Response(null, { status: 101, webSocket: client });
}

// No fields and no timers: everything is read back from the sockets, so the object can hibernate.
export class GameRoom {
  constructor(ctx) {
    this.ctx = ctx;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(BEAT, BEAT_REPLY));
  }

  async fetch(request) {
    const [client, server] = Object.values(new WebSocketPair());
    const response = new Response(null, { status: 101, webSocket: client });
    const refuse = (code, reason) => { server.accept(); server.close(code, reason); return response; };
    let host = this.sockets('host')[0];

    if (new URL(request.url).searchParams.get('host') === '1') {
      if (host) {
        const heard = this.ctx.getWebSocketAutoResponseTimestamp(host)?.getTime() ?? host.deserializeAttachment().at;
        if (Date.now() - heard < HOST_STALE_MS) return refuse(4009, 'Code taken');
        this.drop(host, 4009, 'Replaced');
        this.dropGuests();
      }
      this.ctx.acceptWebSocket(server, ['host']);
      server.serializeAttachment({ role: 'host', at: Date.now() });
      return response;
    }

    if (!host) return refuse(4004, 'No such room');
    if (this.sockets('guest').length >= MAX_GUESTS) return refuse(4001, 'Room full');
    const id = crypto.randomUUID().slice(0, 8);
    this.ctx.acceptWebSocket(server, ['guest', id]);
    server.serializeAttachment({ role: 'guest', id });
    send(host, '+' + id);
    return response;
  }

  webSocketMessage(ws, message) {
    const me = ws.deserializeAttachment();
    if (me.gone || typeof message !== 'string' || message.length > MAX_MESSAGE) return;
    if (me.role === 'guest') return send(this.sockets('host')[0], me.id + '|' + message);
    if (message[0] === '-') {
      const guest = this.sockets(message.slice(1))[0];
      if (guest) this.drop(guest, 1000, 'Dropped by host');
      return;
    }
    const bar = message.indexOf('|');
    if (bar > 0) send(this.sockets(message.slice(0, bar))[0], message.slice(bar + 1));
  }

  webSocketClose(ws) { this.left(ws); }
  webSocketError(ws) { this.left(ws); }

  left(ws) {
    const me = ws.deserializeAttachment();
    if (me.gone) return;
    this.drop(ws, 1000, 'Bye');
    if (me.role === 'host') this.dropGuests();
    else send(this.sockets('host')[0], '-' + me.id);
  }

  // Open sockets with this tag that we have not already let go of.
  sockets(tag) {
    return this.ctx.getWebSockets(tag).filter(ws => ws.readyState === WebSocket.OPEN && !ws.deserializeAttachment().gone);
  }

  drop(ws, code, reason) {
    ws.serializeAttachment({ ...ws.deserializeAttachment(), gone: true });
    try { ws.close(code, reason); } catch {}
  }

  dropGuests() {
    for (const guest of this.sockets('guest')) this.drop(guest, 4000, 'Host left');
  }
}

function send(ws, data) {
  try { ws?.send(data); } catch {}
}
