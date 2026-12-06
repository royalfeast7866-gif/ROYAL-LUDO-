import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialSeats } from './ludoEngine';
import {
  applySnakeMove,
  createSnakesPlayersFromSeats,
  getPortalAtSquare,
  getSnakeHopSteps,
  getSnakesBoardCoord,
  SNAKES_AND_LADDERS,
} from './snakesEngine';

test('10x10 boustrophedon coordinates map square 1, 10, 11, 20, and 100 accurately', () => {
  assert.deepEqual(getSnakesBoardCoord(1), { row: 9, col: 0 });
  assert.deepEqual(getSnakesBoardCoord(10), { row: 9, col: 9 });
  assert.deepEqual(getSnakesBoardCoord(11), { row: 8, col: 9 });
  assert.deepEqual(getSnakesBoardCoord(20), { row: 8, col: 0 });
  assert.deepEqual(getSnakesBoardCoord(100), { row: 0, col: 0 });
});

test('all snake and ladder endpoints are unique and do not chain', () => {
  const starts = new Set(SNAKES_AND_LADDERS.map((p) => p.from));
  const ends = new Set(SNAKES_AND_LADDERS.map((p) => p.to));
  assert.equal(starts.size, SNAKES_AND_LADDERS.length);
  for (const end of ends) {
    assert.equal(starts.has(end), false, `Portal destination ${end} chains into another portal`);
  }
});

test('token at square 0 only opens on rolling 1 and stays closed on 2 through 6', () => {
  const { players, activeColors } = createSnakesPlayersFromSeats(createInitialSeats('2p'));

  for (const roll of [2, 3, 4, 5, 6]) {
    const res = applySnakeMove('red', roll, players, activeColors, 0);
    assert.equal(res.fromPosition, 0);
    assert.equal(res.finalPosition, 0);
    assert.equal(res.players.red.position, 0);
    assert.equal(res.grantBonusTurn, false);
    assert.equal(res.nextTurnColor, 'yellow');
    assert.match(res.statusMessage, /needs 1 to open/i);
  }

  const openRes = applySnakeMove('red', 1, players, activeColors, 0);
  assert.equal(openRes.fromPosition, 0);
  assert.equal(openRes.landedPosition, 1);
  assert.equal(openRes.finalPosition, 1);
  assert.equal(openRes.players.red.position, 1);
  assert.equal(openRes.grantBonusTurn, false);
  assert.equal(openRes.nextTurnColor, 'yellow');
  assert.match(openRes.statusMessage, /opened on square 1/i);
});

test('ladder climbs up and snake slides down properly after opening', () => {
  const { players, activeColors } = createSnakesPlayersFromSeats(createInitialSeats('2p'));
  const ladder = getPortalAtSquare(4)!;
  assert.equal(ladder.type, 'ladder');

  // Red opens on 1, then rolls 3 to land on square 4 ladder -> 25
  players.red.position = 1;
  const climbOutcome = applySnakeMove('red', 3, players, activeColors, 0);
  assert.equal(climbOutcome.landedPosition, 4);
  assert.equal(climbOutcome.finalPosition, ladder.to);
  assert.equal(climbOutcome.players.red.laddersClimbed, 1);

  // Move yellow onto snake 27 -> 5
  const players2 = climbOutcome.players;
  players2.yellow.position = 24;
  const snakeOutcome = applySnakeMove('yellow', 3, players2, activeColors, 0);
  assert.equal(snakeOutcome.landedPosition, 27);
  assert.equal(snakeOutcome.finalPosition, 5);
  assert.equal(snakeOutcome.players.yellow.snakesBitten, 1);
});

test('exact 100 required to win and overshoot keeps position', () => {
  const { players, activeColors } = createSnakesPlayersFromSeats(createInitialSeats('2p'));
  players.red.position = 97;

  const overshoot = applySnakeMove('red', 5, players, activeColors, 0);
  assert.equal(overshoot.overshot, true);
  assert.equal(overshoot.finalPosition, 97);
  assert.equal(overshoot.winnerColor, null);

  const win = applySnakeMove('red', 3, players, activeColors, 0);
  assert.equal(win.overshot, false);
  assert.equal(win.finalPosition, 100);
  assert.equal(win.winnerColor, 'red');
});

test('hop steps include intermediate squares plus portal jump', () => {
  assert.deepEqual(getSnakeHopSteps(1, 4, 25), [2, 3, 4, 25]);
  assert.deepEqual(getSnakeHopSteps(0, 1, 1), [1]);
  assert.deepEqual(getSnakeHopSteps(0, 0, 0), []);
});
