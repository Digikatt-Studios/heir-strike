// Peer to peer, on PeerJS (WebRTC data channels; its free broker only introduces the browsers),
// with our own /relay/CODE WebSocket for the networks where a direct connection does not work.
//
//   host:   claims `heir-strike-CODE` at the broker AND holds the relay open as host.
//   guest:  tries the peer first, then the relay.
//
// A direct link has two channels: PeerJS's own one is ordered and reliable (joining, events), and a
// second one drops late packets instead of resending them, so one lost packet on bad Wi-Fi never
// holds up the ones behind it (snapshots, inputs).
(() => {
  const PREFIX = 'heir-strike-';
  // Direct P2P only: STUN tells each browser its public address; no TURN relay carries game data.
  // (PeerJS's built-in config includes a TURN fallback; passing our own config drops it.)
  const PEER_OPTS = { config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] } };
  const PING_MS = 1000;
  const SILENT_MS = 8000;
  const LAST_WORDS_MS = 300; // time for a goodbye to get out before the connection is torn down
  const P2P_TIMEOUT = 10000; // usually 2 s, but lost packets while connecting cost a second or more each
  const RELAY_TIMEOUT = 6000;
  const HOST_TIMEOUT = 8000;
  const SECOND_OPINION_MS = 1500; // how long the slower of broker/relay gets to say the code is taken
  const BEAT = '!hb', BEAT_REPLY = '!ok'; // answered by the relay itself (src-worker.js)
  const BEAT_MS = 3000;

  const links = new Set();

  const relayUrl = (code, query = '') =>
    (location.protocol === 'https:' ? 'wss:' : 'ws:') + '//' + location.host + '/relay/' + encodeURIComponent(code) + query;

  function closeSocket(ws) {
    if (ws && ws.readyState < 2) ws.close(1000);
  }

  // A link over any transport. rawSend/rawFast write to it, teardown destroys it.
  function makeLink(via, rawSend, rawFast, teardown) {
    let done = false;
    let heard = Date.now();
    let checked = heard;
    const stop = () => {
      done = true;
      clearInterval(timer);
      links.delete(entry);
    };
    const link = {
      via,
      onmessage: null,
      onclose: null,
      send(raw) { if (!done) rawSend(raw); },
      fast(raw) { if (!done) rawFast(raw); },
      close() {
        if (done) return;
        stop();
        setTimeout(teardown, LAST_WORDS_MS);
      },
    };
    const entry = {
      link,
      receive(raw) {
        if (done) return;
        heard = Date.now();
        if (raw !== '') link.onmessage?.(raw);
      },
      /** The other side is gone. */
      lost() {
        if (done) return;
        stop();
        teardown();
        link.onclose?.();
      },
      /** This page is going away: no time to linger. */
      leave() {
        if (done) return;
        stop();
        teardown();
        // Should the page come back from the back/forward cache, its owner still has to hear of it.
        addEventListener('pageshow', () => link.onclose?.(), { once: true });
      },
    };
    const timer = setInterval(() => {
      const now = Date.now();
      // If this tab was asleep, what the other side sent is still queued: don't call it silent yet.
      if (now - checked > 3 * PING_MS) heard = now;
      checked = now;
      if (now - heard > SILENT_MS) return entry.lost();
      rawSend('');
    }, PING_MS);
    links.add(entry);
    rawSend('');
    return entry;
  }

  addEventListener('pagehide', () => {
    for (const entry of [...links]) entry.leave();
  });

  /** A link over an open PeerJS connection, plus the drop-late-packets channel next to it. */
  function peerLink(conn, teardown) {
    let fast = null;
    const send = (raw) => { if (conn.open) conn.send(raw); };
    const entry = makeLink('p2p', send, (raw) => {
      if (fast?.readyState !== 'open') send(raw);
      else if (fast.bufferedAmount <= 16000) fast.send(raw);
    }, teardown);
    try {
      // Both ends call this with the same id.
      fast = conn.peerConnection.createDataChannel('fast', { negotiated: true, id: 100, ordered: false, maxRetransmits: 0 });
      fast.onmessage = (e) => entry.receive(String(e.data));
    } catch {}
    return entry;
  }

  function watchConnection(conn, data, gone) {
    conn.on('data', (d) => data(String(d)));
    conn.on('close', gone);
    conn.on('error', gone);
    conn.on('iceStateChanged', (state) => {
      if (state === 'failed' || state === 'closed') gone();
    });
  }

  function host(code, handlers) {
    let dead = false;
    let opened = false;
    let peer = null;
    let ws = null;
    let grace = null;
    let peerDelay = 1000;
    let relayDelay = 1000;
    let peerTimer = null;
    let relayTimer = null;
    let beat = null;
    const state = { peer: 'pending', relay: 'pending' }; // pending | ready | failed
    const mine = new Set(); // every link handed to the owner
    const relayed = new Map(); // relay guest id -> entry
    const limit = setTimeout(() => fail('offline'), HOST_TIMEOUT);

    function shut() {
      dead = true;
      clearTimeout(limit);
      clearTimeout(grace);
      clearTimeout(peerTimer);
      clearTimeout(relayTimer);
      clearInterval(beat);
    }
    function fail(reason) {
      if (dead || opened) return;
      shut();
      peer?.destroy();
      closeSocket(ws);
      handlers.onFail(reason);
    }
    function open() {
      if (dead || opened) return;
      opened = true;
      clearTimeout(limit);
      clearTimeout(grace);
      handlers.onOpen();
    }
    function settle(which, result) {
      if (dead || opened) return;
      state[which] = result;
      const other = state[which === 'peer' ? 'relay' : 'peer'];
      if (result === 'ready') {
        if (other !== 'pending') open();
        else grace = setTimeout(open, SECOND_OPINION_MS);
      } else if (other === 'ready') open();
      else if (other === 'failed') fail('offline');
    }

    function accept(entry) {
      if (dead) return entry.link.close();
      mine.add(entry);
      // A guest that connects before we are open proves the code is ours.
      open();
      handlers.onGuest(entry.link);
    }

    // Claim the room code at the broker, and keep it claimed. Open channels don't care if the broker
    // link drops, so just retry.
    function register() {
      if (dead) return;
      if (!globalThis.Peer) return settle('peer', 'failed');
      const p = new globalThis.Peer(PREFIX + code, PEER_OPTS);
      peer = p;
      const retry = () => {
        if (dead || peer !== p || peerTimer) return;
        peerTimer = setTimeout(() => {
          peerTimer = null;
          if (p.destroyed) register();
          else if (p.disconnected) p.reconnect();
        }, peerDelay);
        peerDelay = Math.min(10000, peerDelay * 2);
      };
      p.on('open', () => {
        peerDelay = 1000;
        settle('peer', 'ready');
      });
      p.on('disconnected', () => {
        settle('peer', 'failed');
        retry();
      });
      p.on('error', (e) => {
        if (e.type === 'unavailable-id') fail('taken');
        // Guest-side trouble also lands here; only losing the broker or the code matters.
        if (p.destroyed || p.disconnected) {
          settle('peer', 'failed');
          retry();
        }
      });
      p.on('connection', (conn) => {
        let entry = null;
        const gone = () => {
          mine.delete(entry);
          entry?.lost();
        };
        conn.on('open', () => {
          if (entry || dead) return;
          entry = peerLink(conn, () => conn.close());
          accept(entry);
        });
        watchConnection(conn, (raw) => entry?.receive(raw), gone);
      });
    }

    function relay() {
      if (dead) return;
      let socket;
      try {
        socket = new WebSocket(relayUrl(code, '?host=1'));
      } catch {
        return settle('relay', 'failed');
      }
      ws = socket;
      const write = (data) => { if (socket.readyState === 1) socket.send(data); };
      socket.onopen = () => {
        write(BEAT);
        beat = setInterval(() => write(BEAT), BEAT_MS);
      };
      socket.onmessage = (e) => {
        const data = String(e.data);
        if (data === BEAT_REPLY) {
          relayDelay = 1000;
          settle('relay', 'ready');
        } else if (data[0] === '+') {
          const id = data.slice(1);
          const entry = makeLink('relay', (raw) => write(id + '|' + raw), (raw) => write(id + '|' + raw), () => {
            relayed.delete(id);
            write('-' + id);
          });
          relayed.set(id, entry);
          accept(entry);
        } else if (data[0] === '-') {
          relayed.get(data.slice(1))?.lost();
        } else {
          const bar = data.indexOf('|');
          if (bar > 0) relayed.get(data.slice(0, bar))?.receive(data.slice(bar + 1));
        }
      };
      socket.onclose = (e) => {
        if (ws !== socket) return;
        clearInterval(beat);
        for (const entry of [...relayed.values()]) entry.lost();
        relayed.clear();
        if (dead) return;
        if (e.code === 4009) fail('taken');
        settle('relay', 'failed');
        if (dead) return;
        relayTimer = setTimeout(relay, relayDelay);
        relayDelay = Math.min(10000, relayDelay * 2);
      };
    }

    register();
    relay();

    return {
      close() {
        if (dead) return;
        shut();
        for (const entry of mine) entry.link.close();
        setTimeout(() => {
          peer?.destroy();
          closeSocket(ws);
        }, LAST_WORDS_MS + 100);
      },
    };
  }

  function join(code, handlers) {
    let dead = false;
    let entry = null; // set once a link is open
    let peer = null;
    let ws = null;
    let timer = null;
    let fellBack = false;

    function opened(e) {
      clearTimeout(timer);
      entry = e;
      handlers.onOpen(e.link);
    }
    function fail(reason) {
      if (dead || entry) return;
      dead = true;
      clearTimeout(timer);
      closeSocket(ws);
      handlers.onFail(reason);
    }

    function direct() {
      if (!globalThis.Peer) return relay();
      const p = new globalThis.Peer(PEER_OPTS);
      peer = p;
      const giveUp = () => { if (!entry) relay(); };
      timer = setTimeout(giveUp, P2P_TIMEOUT);
      p.on('error', giveUp);
      p.on('open', () => {
        if (dead || fellBack) return;
        const conn = p.connect(PREFIX + code, { reliable: true });
        let mine = null;
        conn.on('open', () => {
          if (dead || fellBack || entry) return conn.close();
          mine = peerLink(conn, () => {
            conn.close();
            p.destroy();
          });
          opened(mine);
        });
        watchConnection(conn, (raw) => mine?.receive(raw), () => (mine ? mine.lost() : giveUp()));
      });
    }

    function relay() {
      if (dead || fellBack || entry) return;
      fellBack = true;
      clearTimeout(timer);
      peer?.destroy();
      try {
        ws = new WebSocket(relayUrl(code));
      } catch {
        return fail('offline');
      }
      const socket = ws;
      const write = (raw) => { if (socket.readyState === 1) socket.send(raw); };
      let mine = null;
      timer = setTimeout(() => fail('offline'), RELAY_TIMEOUT);
      socket.onmessage = (e) => {
        if (dead) return;
        // The first word from the host (its ping) is what tells us there is one.
        if (!mine) {
          mine = makeLink('relay', write, write, () => closeSocket(socket));
          opened(mine);
        }
        mine.receive(String(e.data));
      };
      socket.onclose = (e) => {
        if (mine) mine.lost();
        else fail(e.code === 4004 ? 'no-room' : 'offline');
      };
    }

    // After the caller has our handle, even when the answer is immediate.
    queueMicrotask(() => { if (!dead) direct(); });

    return {
      close() {
        if (dead) return;
        dead = true;
        clearTimeout(timer);
        if (entry) entry.link.close();
        else {
          peer?.destroy();
          closeSocket(ws);
        }
      },
    };
  }

  globalThis.HeirNet = { host, join };
})();
