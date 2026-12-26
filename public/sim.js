// One player's movement and item rules, shared by the room server (src-worker.js) and the browser (index.html).
// The browser runs these rules at once for its own player and the server runs the same steps when the inputs
// arrive, so both must come to the same answer: no clocks, no randomness, nothing about other players in here.
// A classic script on purpose: the page still opens straight from disk for solo practice.
globalThis.HeirSim = (() => {
  const PROTOCOL = 4; // raise when the messages change, so an old open tab is told to refresh
  const STEP = 1 / 60, STEPS_PER_MS = 60 / 1000;
  const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const BITS = { up: 1, down: 2, left: 4, right: 8, sprint: 16, dash: 32, guard: 64, attack: 128 };
  const pack = input => Object.entries(BITS).reduce((bits, [key, bit]) => input[key] ? bits | bit : bits, 0);

  // Being hit: a push that fades, and a moment in which you cannot act. Solo practice and online play share these.
  // The push depends on how heavy the blow is, in pixels a second; it carries you about a twelfth of that.
  const KNOCK = { light: 70, medium: 120, heavy: 190, block: 60 };
  const KNOCK_FADE = 12, RECOIL = .3, STUN = .14;
  // dx, dy is one long. Only a sword pushes back at whoever swung it: leave the attacker out otherwise.
  function knock(victim, attacker, dx, dy, how) {
    victim.kx = dx * KNOCK[how]; victim.ky = dy * KNOCK[how];
    if (attacker) { attacker.kx = -victim.kx * RECOIL; attacker.ky = -victim.ky * RECOIL; }
  }
  function slide(p, dt, [left, right, top, bottom]) {
    if (!p.kx && !p.ky) return;
    p.x = clamp(p.x + p.kx * dt, left, right); p.y = clamp(p.y + p.ky * dt, top, bottom);
    const fade = v => Math.abs(v *= Math.exp(-KNOCK_FADE * dt)) < 1 ? 0 : v;
    p.kx = fade(p.kx); p.ky = fade(p.ky);
  }

  // A bomb lies on the floor tile under your feet and goes off over that tile and the eight around it, whoever is there.
  // damage is a share of full health; carried is how many you have per life.
  const BOMB = { fuse: 2, reach: 48, cooldown: .4, carried: 8, damage: .4 };
  const FEET = 8, WALL = 54, TILE = 32;
  const tile = v => WALL + Math.floor((v - WALL) / TILE) * TILE + TILE / 2;
  const bombSpot = p => ({ x: tile(p.x), y: tile(p.y + FEET) });
  const inBlast = (bomb, p) => Math.abs(p.x - bomb.x) <= BOMB.reach && Math.abs(p.y + FEET - bomb.y) <= BOMB.reach;
  const blastPush = (bomb, p) => ({ dx: (p.x - bomb.x) || 1, dy: p.y - bomb.y });
  // Whether p looks towards a spot, closely enough for a shield to stop what comes from there.
  function facing(p, at) {
    const dx = at.x - p.x, dy = at.y - p.y, [fx, fy] = dirs[p.face];
    return (dx * fx + dy * fy) / Math.max(1, Math.hypot(dx, dy)) > .15;
  }

  const HALL = [70, 890, 65, 480]; // how far everyone can walk: left, right, top, bottom

  const spawn = color => ({ x: [350, 610, 350, 610][color], y: [210, 210, 330, 330][color], face: color % 2 ? 3 : 1, stamina: 100, mana: 20, cd: 0, attack: 0, dashT: 0, dashCd: 0, bow: 0, guard: false, prevAttack: false, prevDash: false, moving: false, sprinting: false, dead: false, kx: 0, ky: 0, stun: 0, bombs: BOMB.carried });

  // Everything step() reads or writes, in a fixed order, so it travels as a short array.
  const FIELDS = Object.keys(spawn(0));
  const save = p => FIELDS.map(key => typeof p[key] === 'boolean' ? +p[key] : Math.round(p[key] * 1e4) / 1e4);
  const FLAGS = new Set(FIELDS.filter(key => typeof spawn(0)[key] === 'boolean'));
  const load = saved => Object.fromEntries(FIELDS.map((key, i) => [key, FLAGS.has(key) ? !!saved[i] : saved[i]]));

  // Advances one player by 1/60 s. Returns what they set off: { swing }, { shot } or { bomb }, else null.
  function step(p, bits, slot) {
    const dt = STEP, held = key => (bits & BITS[key]) !== 0, attack = held('attack');
    p.cd = Math.max(0, p.cd - dt); p.attack = Math.max(0, p.attack - dt); p.dashCd = Math.max(0, p.dashCd - dt); p.dashT = Math.max(0, p.dashT - dt); p.mana = Math.min(20, p.mana + 2 * dt); p.stun = Math.max(0, p.stun - dt);
    slide(p, dt, HALL);
    const stunned = p.stun > 0;
    p.guard = held('guard') && slot === 2 && !p.dead && !stunned;
    p.moving = p.sprinting = false;
    if (p.dead) return null;
    let event = null;
    let vx = held('right') - held('left'), vy = held('down') - held('up');
    p.moving = !!(vx || vy);
    const charging = slot === 3 && attack;
    if (p.moving && !p.guard && !charging) p.face = Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 1 : 3) : (vy > 0 ? 2 : 0);
    if (held('dash') && !p.prevDash && !stunned && p.dashCd === 0 && p.stamina >= 25 && !p.guard && !charging) { p.stamina -= 25; p.dashT = .22; p.dashCd = .65; if (!vx && !vy) [vx, vy] = dirs[p.face]; }
    if (!stunned) p.prevDash = held('dash'); // still held afterwards, it counts then
    const sprinting = held('sprint') && !stunned && (vx || vy) && !p.guard && !charging && p.dashT <= 0 && p.stamina > 0;
    p.sprinting = !!sprinting;
    if (sprinting) p.stamina = Math.max(0, p.stamina - 36 * dt);
    else if (charging) p.stamina = Math.max(0, p.stamina - 18 * dt);
    else p.stamina = Math.min(100, p.stamina + (p.guard ? 8 : 22) * dt);
    if ((vx || vy) && !stunned) { const length = Math.hypot(vx, vy), speed = p.dashT > 0 ? 255 : p.guard ? 62 : charging ? 64 : sprinting ? 180 : 112; p.x = clamp(p.x + vx / length * speed * dt, HALL[0], HALL[1]); p.y = clamp(p.y + vy / length * speed * dt, HALL[2], HALL[3]); }
    const pressed = attack && !p.prevAttack && !stunned, [dx, dy] = dirs[p.face], muzzle = { x: p.x + dx * 15, y: p.y - 2 + dy * 12, dx, dy };
    if (slot === 1 && pressed && p.cd === 0) { p.attack = .27; p.cd = .48; event = { swing: true }; }
    if (slot === 3) {
      if (attack && p.bow < 1.2 && p.stamina > 0) { const charge = Math.min(dt, p.stamina / 18, 1.2 - p.bow); p.bow += charge; p.stamina -= charge * 18; }
      if (!attack && p.prevAttack && stunned) p.bow = 0;
      if (!attack && p.prevAttack && p.bow > .08) { event = { shot: { ...muzzle, life: 1.6, speed: 240 + p.bow * 200, damage: 10 + Math.round(p.bow * 25) } }; p.cd = .55; p.bow = 0; }
    } else p.bow = 0;
    if (slot === 4 && pressed && p.cd === 0 && p.bombs > 0) { event = { bomb: bombSpot(p) }; p.cd = BOMB.cooldown; p.bombs--; }
    p.prevAttack = attack;
    return event;
  }

  return { PROTOCOL, STEP, STEPS_PER_MS, dirs, clamp, BITS, pack, KNOCK, STUN, knock, slide, BOMB, bombSpot, inBlast, blastPush, facing, spawn, save, load, step };
})();
