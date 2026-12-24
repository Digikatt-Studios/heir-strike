// Which picture of the character sheet to show. Shared by solo practice and online play. A classic script, like sim.js.
globalThis.HeirPose = (() => {
  const SWING = .28, DASH = .22; // seconds
  const UP = 0, DOWN = 2;        // faces, as in sim.js; the sheet draws left, and right is left mirrored
  const pick = (face, up, side, down) => face === UP ? up : face === DOWN ? down : side;

  // Each row is [first picture, how many].
  const idle = face => pick(face, [2, 1], [1, 1], [0, 1]);
  const walk = face => pick(face, [23, 10], [13, 10], [3, 10]);
  const swing = face => pick(face, [44, 5], [39, 5], [33, 6]);
  const dash = face => pick(face, [66, 15], [57, 9], [49, 8]);
  const at = ([first, count], done) => first + Math.min(count - 1, Math.floor(Math.min(1, done) * count));

  // swingLeft and dashLeft are the seconds they still have to run; walkFrame counts 0 to 9 while moving.
  function frame({ face, swingLeft = 0, dashLeft = 0, moving = false, walkFrame = 0 }) {
    if (swingLeft > 0) return at(swing(face), (SWING - swingLeft) / SWING);
    if (dashLeft > 0) return at(dash(face), (DASH - dashLeft) / DASH);
    return moving ? walk(face)[0] + walkFrame : idle(face)[0];
  }

  // Where the sword's arc goes, relative to the character.
  const slash = ([dx, dy], face) => ({ x: dx * 22, y: dy * 22 - 3, flip: face === 3, turn: pick(face, -Math.PI / 2, 0, Math.PI / 2) });

  return { SWING, DASH, frame, slash };
})();
