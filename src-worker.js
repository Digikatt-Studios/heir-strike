export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/ws/')) return env.ASSETS.fetch(request);
    const room = decodeURIComponent(url.pathname.slice(4)).toUpperCase();
    if (!/^[A-Z0-9]{4,8}$/.test(room)) return new Response('Invalid room code', { status: 400 });
    const id = env.ROOMS.idFromName(room);
    return env.ROOMS.get(id).fetch(request);
  }
};

export class GameRoom {
  constructor(ctx) {
    this.ctx = ctx;
    this.players = new Map();
    this.started = false;
    this.winner = null;
    this.projectiles = [];
    this.last = Date.now();
    this.tick = setInterval(() => this.step(), 50);
  }

  async fetch(request) {
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket required', { status: 426 });
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();
    server.addEventListener('message', event => this.message(server, event.data));
    server.addEventListener('close', () => this.remove(server));
    server.addEventListener('error', () => this.remove(server));
    return new Response(null, { status: 101, webSocket: client });
  }

  message(ws, raw) {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    if (msg.type === 'join') {
      if (this.players.has(ws)) return;
      if (this.players.size >= 4) { ws.send(JSON.stringify({ type: 'reject', reason: 'This room is full (4/4).' })); ws.close(1008, 'Room full'); return; }
      const taken = new Set([...this.players.values()].map(p => p.color));
      const color = [0, 1, 2, 3].find(i => !taken.has(i));
      const id = crypto.randomUUID();
      const p = { id, name: String(msg.name || 'Heir').slice(0, 16), color, x: [350, 610, 350, 610][color], y: [210, 210, 330, 330][color], face: color % 2 ? 3 : 1, hp: 100, lives: 3, stamina: 100, mana: 20, guard: false, attack: 0, attackFace: 0, bow: 0, dashT: 0, dashCd: 0, frame: 1, cd: 0, input: {}, prevAttack: false, prevDash: false, hitSet: new Set(), deadUntil: 0 };
      this.players.set(ws, p);
      const host = [...this.players.values()][0].id;
      ws.send(JSON.stringify({ type: 'welcome', id, host }));
      this.broadcast();
      return;
    }
    const p = this.players.get(ws);
    if (!p) return;
    if (msg.type === 'start' && p.id === [...this.players.values()][0]?.id && this.players.size >= 2) {
      this.started = true;
      this.broadcast();
    }
    if (msg.type === 'input') {
      const i = msg.input || {};
      p.input = { up:!!i.up, down:!!i.down, left:!!i.left, right:!!i.right, sprint:!!i.sprint, dash:!!i.dash, guard:!!i.guard, slot:Math.max(1,Math.min(4,Number(i.slot)||1)), attack:!!i.attack };
    }
  }

  remove(ws) { this.players.delete(ws); if (this.players.size < 2) this.started = false; this.broadcast(); }

  step() {
    const now = Date.now(), dt = Math.min(.05, (now - this.last) / 1000); this.last = now;
    const all = [...this.players.values()];
    for (const p of all) {
      const i = p.input || {}, attack = i.attack;
      p.cd = Math.max(0, p.cd - dt); p.attack = Math.max(0, p.attack - dt); p.dashCd = Math.max(0, p.dashCd - dt); p.dashT = Math.max(0, p.dashT - dt); p.mana = Math.min(20, p.mana + 2 * dt); p.guard = !!i.guard && i.slot === 2 && !p.deadUntil;
      if (p.deadUntil) { if (now >= p.deadUntil && p.lives > 0) { p.deadUntil = 0; p.hp = 100; p.x = 350 + Math.random()*260; p.y = 170 + Math.random()*200; } continue; }
      if (p.lives <= 0) continue;
      if (this.started && !this.winner) {
        let vx = (i.right?1:0)-(i.left?1:0), vy=(i.down?1:0)-(i.up?1:0), length=Math.hypot(vx,vy)||1;
        if (vx || vy) { if (!p.guard && !(i.slot === 3 && attack)) p.face = Math.abs(vx)>Math.abs(vy) ? (vx>0?1:3) : (vy>0?2:0); }
        const dashPressed = !!i.dash && !p.prevDash;
        if (dashPressed && p.dashCd === 0 && p.stamina >= 25 && !p.guard && !(i.slot === 3 && attack)) { p.stamina -= 25; p.dashT = .22; p.dashCd = .65; if (!vx && !vy) [vx,vy] = dirs[p.face]; length = Math.hypot(vx,vy)||1; }
        p.prevDash = !!i.dash;
        const charging = i.slot === 3 && attack;
        const sprinting = !!i.sprint && (vx||vy) && !p.guard && !charging && p.dashT <= 0 && p.stamina > 0;
        if (sprinting) p.stamina = Math.max(0, p.stamina - 36 * dt);
        else if (charging) p.stamina = Math.max(0, p.stamina - 18 * dt);
        else p.stamina = Math.min(100, p.stamina + (p.guard ? 8 : 22) * dt);
        if (vx || vy) { const speed = p.dashT > 0 ? 255 : p.guard ? 62 : charging ? 64 : sprinting ? 180 : 112; p.x = clamp(p.x + vx/length*speed*dt,70,890); p.y = clamp(p.y + vy/length*speed*dt,65,480); }
        const pressed = attack && !p.prevAttack;
        if (i.slot === 1 && pressed && p.cd === 0) { p.attack=.27; p.attackFace=p.face; p.cd=.48; p.hitSet.clear(); }
        if (i.slot === 3) {
          if (attack && p.bow < 1.2 && p.stamina > 0) { const charge=Math.min(dt,p.stamina/18,1.2-p.bow);p.bow+=charge;p.stamina-=charge*18; }
          if (!attack && p.prevAttack && p.bow > .08) { const charge=p.bow; const [dx,dy]=dirs[p.face]; this.projectiles.push({ owner:p.id,x:p.x+dx*15,y:p.y-2+dy*12,dx,dy,life:1.6,speed:240+charge*200,damage:10+Math.round(charge*25) }); p.cd=.55; p.bow=0; }
        } else p.bow=0;
        if (i.slot === 4 && pressed && p.cd === 0) { const [dx,dy]=dirs[p.face];this.projectiles.push({owner:p.id,x:p.x+dx*15,y:p.y-2+dy*12,dx,dy,life:.8,speed:145,damage:45,bomb:true});p.cd=1.2; }
        p.prevAttack = attack;
      }
      p.frame = (p.input && (p.input.up||p.input.down||p.input.left||p.input.right)) ? 3 + Math.floor((now/90)%10) : (p.face===2?0:p.face===0?2:1);
    }
    if (this.started && !this.winner) {
      for (const a of all) if (a.attack > 0 && !a.deadUntil && a.lives > 0) for (const b of all) {
        if (a===b || b.deadUntil || b.lives<=0 || a.hitSet.has(b.id)) continue;
        const [dx,dy]=dirs[a.face], rx=b.x-a.x, ry=b.y-a.y, dist=Math.hypot(rx,ry), facing=(rx*dx+ry*dy)/(dist||1);
        if (dist<39 && facing>.15) { a.hitSet.add(b.id); const towardAttacker = direction(b.x, b.y, a.x, a.y); if (b.guard && b.face === towardAttacker) continue; this.damage(b,a.id,24); }
      }
      for (const shot of this.projectiles) {
        shot.life-=dt;shot.x+=shot.dx*shot.speed*dt;shot.y+=shot.dy*shot.speed*dt;
        if (shot.bomb && shot.life<=0) { for(const b of all)if(b.id!==shot.owner&&b.lives>0&&!b.deadUntil&&Math.hypot(b.x-shot.x,b.y-shot.y)<58)this.damage(b,shot.owner,shot.damage);shot.done=true;continue; }
        for(const b of all)if(b.id!==shot.owner&&b.lives>0&&!b.deadUntil&&Math.hypot(b.x-shot.x,b.y-shot.y)<16){const towardShooter=direction(b.x,b.y,b.x-shot.dx,b.y-shot.dy);if(!(b.guard&&b.input.slot===2&&b.face===towardShooter))this.damage(b,shot.owner,shot.damage);shot.done=true;break;}
        if(shot.life<=0)shot.done=true;
      }
      this.projectiles=this.projectiles.filter(s=>!s.done);
      const alive=all.filter(p=>p.lives>0);if(alive.length===1)this.winner=alive[0].id;
    }
    if (now % 100 < 50) this.broadcast();
  }

  damage(victim, attacker, amount) {
    victim.hp=Math.max(0,victim.hp-amount);
    if(victim.hp===0){victim.lives--;victim.deadUntil=Date.now()+2200;victim.hp=0;}
  }

  broadcast() {
    const list=[...this.players.values()].map(p=>({id:p.id,name:p.name,color:p.color,x:p.x,y:p.y,face:p.face,hp:p.hp,lives:p.lives,stamina:p.stamina,mana:p.mana,guard:p.guard,attack:p.attack,attackFace:p.attackFace,bow:p.bow,dashT:p.dashT,frame:p.frame,dead:!!p.deadUntil}));
    const host=list[0]?.id||null, body=JSON.stringify({type:'state',players:list,started:this.started,host,winner:this.winner});
    for(const ws of this.players.keys())try{ws.send(body)}catch{}
  }
}
const dirs=[[0,-1],[1,0],[0,1],[-1,0]];
function direction(x1,y1,x2,y2){const dx=x2-x1,dy=y2-y1;return Math.abs(dx)>Math.abs(dy)?(dx>0?1:3):(dy>0?2:0)}
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
