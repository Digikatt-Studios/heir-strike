// The rules of a match between players. Uses sim.js. A classic script, like sim.js.
globalThis.HeirRoom = (() => {
  const { PROTOCOL, STEPS_PER_MS, STUN, BOMB, dirs, knock, inBlast, blastPush, facing, spawn, save, step } = globalThis.HeirSim;
  const TICK_MS = 33;       // how often to call step(), which tells everyone where everyone is
  const MAX_BANKED = 60;    // steps a player may catch up after a network stall; also stops a sped-up client
  const IDLE_MS = 1000;     // silent this long: let go of their buttons instead of freezing them mid-swing
  const REWIND_MS = 400;    // furthest back a sword swing may be judged
  const MAX_RUNS = 300;
  const MAX_NAME = 16;
  const AFK = [0, 1], SPARE = 20; // letting go must not use up the steps they need to catch up when they return

  const cleanName = name => typeof name === 'string' ? name.trim().slice(0, MAX_NAME).trim() : '';

  // A room for up to four. It has the last word on hits, deaths and the winner, and runs in the host's browser.
  // It knows nothing about how messages travel: a sock is { send(raw), fast(raw) }, where fast may lose messages.
  class HeirRoom {
    constructor() {
      this.players = new Map();
      this.started = false;
      this.winner = null;
      this.announced = null;
      this.projectiles = [];
      this.bombs = [];
      this.launched = 0;        // arrows and bombs so far, for their ids
      this.last = Date.now();
      this.ticks = 0;
    }

    message(ws, raw) {
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }
      if (!msg) return;
      if (msg.type === 'join') return this.join(ws, msg);
      const p = this.players.get(ws);
      if (!p) return;
      if (msg.type === 'start' && p.id === [...this.players.values()][0]?.id && this.players.size >= 2) {
        if (!this.started || this.winner) this.reset();
        this.started = true;
        this.broadcast();
      }
      if (msg.type === 'rename') this.rename(p, msg);
      if (msg.type === 'cmd') this.command(p, msg);
    }

    join(ws, msg) {
      if (this.players.has(ws)) return;
      const refuse = reason => { ws.send(JSON.stringify({ type: 'reject', reason })); ws.close(); };
      if (msg.v !== PROTOCOL) return refuse('The game was updated. Refresh the page to play.');
      if (this.players.size >= 4) return refuse('This room is full (4/4).');
      const taken = new Set([...this.players.values()].map(p => p.color));
      const color = [0, 1, 2, 3].find(i => !taken.has(i));
      const now = Date.now();
      // t counts every step this player has lived; ack is the last of their own steps we have taken in.
      const p = { ...spawn(color), id: crypto.randomUUID(), name: cleanName(msg.name) || 'Heir', color, hp: 100, lives: 3, slot: 1, hitSet: new Set(), deadUntil: 0, t: 0, ack: 0, seen: {}, trail: [], banked: 0, bankedAt: now, heardAt: now };
      this.players.set(ws, p);
      const host = [...this.players.values()][0].id;
      ws.send(JSON.stringify({ type: 'welcome', id: p.id, host }));
      this.broadcast();
      for (const b of this.bombs) ws.send(bombNews(b)); // already lying there when they came in
    }

    // Only your own name, and not in the middle of a match. An empty one changes nothing.
    rename(p, msg) {
      const name = cleanName(msg.name);
      if (!name || name === p.name || (this.started && !this.winner)) return;
      p.name = name;
      this.broadcast();
    }

    // Same people, fresh match.
    reset() {
      this.winner = null; this.projectiles = []; this.bombs = [];
      for (const p of this.players.values()) Object.assign(p, spawn(p.color), { hp: 100, lives: 3, trail: [], heardAt: Date.now() });
    }

    remove(ws) {
      if (!this.players.delete(ws)) return;
      if (this.players.size < 2) { this.started = false; this.projectiles = []; this.bombs = []; }
      this.broadcast();
    }

    // The host is leaving, and the room goes with them.
    close(reason) {
      for (const ws of this.players.keys()) try { ws.send(JSON.stringify({ type: 'reject', reason })); } catch {}
      this.players.clear();
    }

    // The player's own 1/60 s steps: runs of [count, buttons, slot], ending at their step number seq. Messages may be
    // lost or overtake each other, so each one repeats every step we have not confirmed and we skip those we know.
    command(p, msg) {
      if (!Array.isArray(msg.runs) || msg.runs.length > MAX_RUNS || !Number.isSafeInteger(msg.seq) || msg.seq <= p.ack) return;
      for (const run of msg.runs) if (!Array.isArray(run) || !run.every(Number.isSafeInteger) || run[0] < 1 || run[2] < 1 || run[2] > 4) return;
      let n = msg.seq - msg.runs.reduce((sum, run) => sum + run[0], 0), known = msg.seq - n - (msg.seq - p.ack);
      p.ack = msg.seq;
      p.heardAt = Date.now();
      if (msg.seen && typeof msg.seen === 'object') p.seen = msg.seen;
      if (!this.started || this.winner) return;
      this.bank(p);
      for (const [count, bits, slot] of msg.runs) {
        const fresh = Math.min(count, count - known);
        known = Math.max(0, known - count);
        n += count;
        if (fresh > 0) this.advance(p, fresh, bits, slot, n - fresh);
      }
    }

    // Players earn steps in real time, so nobody can run faster than the clock.
    bank(p) { const now = Date.now(); p.banked = Math.min(MAX_BANKED, p.banked + (now - p.bankedAt) * STEPS_PER_MS); p.bankedAt = now; }

    // n is the player's own number for the step before these, so their page knows its arrow or bomb when it hears of it.
    advance(p, count, bits, slot, n) {
      for (; count > 0 && p.banked >= 1; count--) {
        p.banked--; p.t++; n++; p.slot = slot;
        const event = step(p, bits, slot);
        if (event?.swing) p.hitSet.clear();
        if (event?.shot) { const id = ++this.launched; this.projectiles.push({ id, owner: p.id, by: p.color, ...event.shot }); this.event({ type: 'shot', id, by: p.color, n, shot: event.shot }); }
        if (event?.bomb) { const b = { id: ++this.launched, owner: p.id, by: p.color, n, ...event.bomb, t: BOMB.fuse }; this.bombs.push(b); this.tell(bombNews(b)); }
        if (p.attack > 0 && !p.dead) this.strike(p);
      }
      const now = Date.now();
      p.trail.push({ at: now, t: p.t, x: p.x, y: p.y });
      while (p.trail[0].at < now - REWIND_MS) p.trail.shift();
    }

    // Everyone sees the others slightly in the past, so a swing is judged against where the attacker saw them.
    strike(a) {
      for (const b of this.players.values()) {
        if (a === b || b.dead || a.hitSet.has(b.id)) continue;
        const at = rewind(b, a.seen[b.color]), [dx, dy] = dirs[a.face], rx = at.x - a.x, ry = at.y - a.y, dist = Math.hypot(rx, ry), facing = (rx * dx + ry * dy) / (dist || 1);
        if (dist < 39 && facing > .15) { a.hitSet.add(b.id); this.hit(b, 24, a.color, 'sword', rx, ry, b.guard && b.face === direction(at.x, at.y, a.x, a.y), a); if (this.winner) return; }
      }
    }

    step() {
      const now = Date.now(), dt = Math.min(.25, (now - this.last) / 1000); this.last = now;
      if (!this.started) return;
      const all = [...this.players.values()];
      if (!this.winner) {
        for (const p of all) {
          if (p.dead && p.lives > 0 && now >= p.deadUntil) { p.dead = false; p.hp = 100; p.bombs = BOMB.carried; p.kx = p.ky = p.stun = 0; p.x = 350 + Math.random() * 260; p.y = 170 + Math.random() * 200; p.trail = []; }
          if (now - p.heardAt > IDLE_MS) { this.bank(p); this.advance(p, Math.floor(p.banked) - SPARE, ...AFK); }
        }
        for (const shot of this.projectiles) {
          if (this.winner) break;
          shot.life-=dt;shot.x+=shot.dx*shot.speed*dt;shot.y+=shot.dy*shot.speed*dt;
          for(const b of all)if(b.id!==shot.owner&&!b.dead&&Math.hypot(b.x-shot.x,b.y-shot.y)<16){const towardShooter=direction(b.x,b.y,b.x-shot.dx,b.y-shot.dy);this.hit(b,shot.damage,shot.by,'arrow',shot.dx,shot.dy,b.guard&&b.face===towardShooter);shot.done=true;break;}
          if(shot.life<=0)shot.done=true;
        }
        for(const s of this.projectiles)if(s.done)this.event({type:'gone',id:s.id,x:Math.round(s.x),y:Math.round(s.y)});
        this.projectiles=this.projectiles.filter(s=>!s.done);
        for (const b of this.bombs) { if (this.winner) break; b.t -= dt; if (b.t <= 0) this.explode(b); }
        this.bombs = this.bombs.filter(b => b.t > 0);
        if (!this.winner) this.decide(); // someone may have left
      }
      if (this.winner !== this.announced) this.broadcast(); // a sword may have decided it since the last step
      this.sendTick();
    }

    // Things that happen once, for the pages to draw. Sent on the channel that does not lose messages.
    event(what) { this.tell(JSON.stringify(what)); }
    tell(body) { for (const ws of this.players.keys()) try { ws.send(body); } catch {} }

    // Hits everyone near it, also whoever laid it. They go last, so taking the last rival with you wins the match.
    explode(bomb) {
      this.event({ type: 'boom', id: bomb.id, x: bomb.x, y: bomb.y });
      const near = [...this.players.values()].filter(p => !p.dead && inBlast(bomb, p)).sort((a, b) => (a.id === bomb.owner) - (b.id === bomb.owner));
      for (const p of near) {
        if (this.winner) return;
        const { dx, dy } = blastPush(bomb, p);
        this.hit(p, 100 * BOMB.damage, bomb.by, 'bomb', dx, dy, p.guard && facing(p, bomb));
      }
    }

    // Lands a blow, or shows it stopped by a shield. dx, dy is the way it pushes; only a sword pushes its attacker back.
    hit(victim, damage, by, kind, dx, dy, blocked = false, attacker = null) {
      if (!blocked) { this.damage(victim, damage); victim.stun = STUN; victim.attack = 0; }
      const length = Math.hypot(dx, dy) || 1, to2 = v => Math.round(v / length * 100) / 100;
      const how = blocked ? 'block' : victim.dead || damage >= 35 ? 'heavy' : damage >= 24 ? 'medium' : 'light';
      knock(victim, attacker, dx / length, dy / length, how);
      this.event({ type: 'hit', to: victim.color, by, kind, how, damage, dx: to2(dx), dy: to2(dy) });
      this.decide();
    }

    decide() {
      const alive = [...this.players.values()].filter(p => p.lives > 0);
      if (alive.length === 1) this.winner = alive[0].id;
    }

    damage(victim, amount) {
      victim.hp=Math.max(0,victim.hp-amount);
      if(victim.hp===0){victim.lives--;victim.dead=true;victim.deadUntil=Date.now()+2200;}
    }

    // The room itself: who is here, whether it is running, who won. Only sent when that changes.
    broadcast() {
      this.announced = this.winner;
      const list=[...this.players.values()].map(p=>({id:p.id,name:p.name,color:p.color,x:p.x,y:p.y,face:p.face,hp:p.hp,dead:p.dead}));
      const body=JSON.stringify({type:'state',players:list,started:this.started,host:list[0]?.id||null,winner:this.winner});
      for(const ws of this.players.keys())try{ws.send(body)}catch{}
    }

    // The moving parts, many times a second. Players go by color, which is unique in a room.
    sendTick() {
      this.ticks++;
      const px=v=>Math.round(v*10)/10;
      const all=JSON.stringify([...this.players.values()].map(p=>[p.color,p.t,px(p.x),px(p.y),p.face,p.hp,+(p.attack>0),+p.guard,+p.dead,p.moving+p.sprinting,+(p.dashT>0)]));
      for(const [ws,p] of this.players)try{ws.fast(`{"type":"tick","n":${this.ticks},"all":${all},"ack":${p.ack},"you":${JSON.stringify(save(p))}}`)}catch{}
    }
  }
  HeirRoom.TICK_MS = TICK_MS;

  const bombNews = ({ id, by, n, x, y, t }) => JSON.stringify({ type: 'bomb', id, by, n, x, y, t: Math.round(t * 100) / 100 });

  // Where a player was at their step t, as far back as the trail goes.
  function rewind(p, t) {
    const trail = p.trail;
    if (!Number.isFinite(t) || !trail.length) return p;
    const next = trail.findIndex(s => s.t >= t);
    if (next < 0) return p;
    if (next === 0) return trail[0];
    const a = trail[next - 1], b = trail[next], k = (t - a.t) / (b.t - a.t);
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
  }
  function direction(x1,y1,x2,y2){const dx=x2-x1,dy=y2-y1;return Math.abs(dx)>Math.abs(dy)?(dx>0?1:3):(dy>0?2:0)}

  return HeirRoom;
})();
