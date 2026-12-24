const test = require('node:test');
const assert = require('node:assert');
require('../public/music.js');
const { PIECES, readBars, readChords, score, director } = globalThis.HeirMusic;

test('every tune fills its bars and lasts as long as its chords', () => {
  for (const [name, piece] of Object.entries(PIECES)) for (const part of [piece.intro, ...piece.sections].filter(Boolean)) for (const [voice, notes] of part.tunes) {
    const bars = readBars(notes);
    assert.equal(bars.length, readChords(part.chords).length, `${name} ${voice}`);
    bars.forEach((bar, i) => assert.equal(bar.reduce((sum, note) => sum + note.length, 0), 8, `${name} ${voice} bar ${i + 1}`));
  }
});
test('the lobby and match stay in D dorian, but for the C sharp that leads home', () => {
  for (const name of ['lobby', 'match']) for (const { pitch } of score(name).sounds) if (pitch) assert.ok([0, 1, 2, 4, 5, 7, 9, 11].includes(pitch % 12), name + ' ' + pitch);
});
test('loops run 45 to 90 seconds and endings are short', () => {
  for (const name of ['lobby', 'match']) { const { from, to, once } = score(name); assert.ok(!once && to - from >= 45 && to - from <= 90, name); }
  for (const name of ['win', 'lose']) assert.ok(score(name).once && score(name).to < 10, name);
});

const lobby = { front: true, result: false }, arena = { front: false, result: false }, result = { front: false, result: true };
test('the match theme plays from the start of a match until it is decided', () => {
  const stage = director();
  assert.equal(stage.pages(lobby), 'lobby');
  assert.equal(stage.pages(arena), 'match');
  assert.equal(stage.end(true), 'win');
  assert.equal(stage.pages(arena), 'win', 'the result screen takes a moment to appear');
  assert.equal(stage.pages(result), 'win');
  assert.equal(stage.rest(), 'lobby');
  assert.equal(stage.pages(result), 'lobby');
  assert.equal(stage.pages(arena), 'match', 'a rematch');
});
test('a rematch or a trip back to the room cuts an ending short', () => {
  const stage = director();
  stage.pages(arena); stage.end(false); stage.pages(result);
  assert.equal(stage.now, 'lose');
  assert.equal(stage.pages(arena), 'match');
  stage.end(false); stage.pages(result);
  assert.equal(stage.pages(lobby), 'lobby');
  assert.equal(stage.pages(arena), 'match');
});
test('losing the host in a match brings the lobby theme back', () => {
  const stage = director();
  stage.pages(arena);
  assert.equal(stage.pages(lobby), 'lobby');
});
