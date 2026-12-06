import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyMove,
  chooseBestBotMove,
  createInitialSeats,
  createPlayersFromSeats,
  getGlobalTrackIndex,
  getHopPath,
  getLegalMoves,
  getTokenBoardCoord,
  HOME_COLUMN_COORDS,
  MAIN_TRACK_COORDS,
  SAFE_TRACK_INDICES,
} from './ludoEngine';

test('board geometry has 52 contiguous main track cells and 5 home column cells per color', () => {
  assert.equal(MAIN_TRACK_COORDS.length, 52);

  // Verify every consecutive step on main track is adjacent (Manhattan 1 or corner diagonal 2 with dx=1,dy=1)
  for (let i = 0; i < 52; i++) {
    const a = MAIN_TRACK_COORDS[i];
    const b = MAIN_TRACK_COORDS[(i + 1) % 52];
    const dr = Math.abs(a.row - b.row);
    const dc = Math.abs(a.col - b.col);
    assert.ok(dr <= 1 && dc <= 1 && dr + dc >= 1, `Track discontinuity between ${i} and ${(i + 1) % 52}`);
  }

  for (const color of ['red', 'green', 'yellow', 'blue'] as const) {
    assert.equal(HOME_COLUMN_COORDS[color].length, 5);
    // Progress 50 must sit directly adjacent to progress 51 (first home column square)
    const entryTrackIdx = getGlobalTrackIndex(color, 50)!;
    const entryCoord = MAIN_TRACK_COORDS[entryTrackIdx];
    const firstHome = HOME_COLUMN_COORDS[color][0];
    const dist = Math.abs(entryCoord.row - firstHome.row) + Math.abs(entryCoord.col - firstHome.col);
    assert.equal(dist, 1, `${color} progress 50 does not connect cleanly to home column`);
  }
});

test('tokens in yard can only deploy on a 6', () => {
  const { players, activeColors } = createPlayersFromSeats(createInitialSeats('4p'));
  assert.equal(getLegalMoves('red', 5, players, activeColors).length, 0);
  const movesOn6 = getLegalMoves('red', 6, players, activeColors);
  assert.equal(movesOn6.length, 4);
  assert.equal(movesOn6[0].toProgress, 0);
  assert.equal(movesOn6[0].isDeploy, true);
});

test('cannot overshoot finish square 56', () => {
  const { players, activeColors } = createPlayersFromSeats(createInitialSeats('2p'));
  players.red.tokens[0].progress = 54;
  assert.equal(getLegalMoves('red', 3, players, activeColors).length, 0);
  const exactMoves = getLegalMoves('red', 2, players, activeColors);
  assert.equal(exactMoves.length, 1);
  assert.equal(exactMoves[0].isHomeFinish, true);
  assert.equal(exactMoves[0].toProgress, 56);
});

test('capturing opponent on non-safe square resets victim to yard and grants bonus turn', () => {
  const { players, activeColors } = createPlayersFromSeats(createInitialSeats('2p'));
  // Place yellow at progress 10 => global (26 + 10) % 52 = 36 (not safe)
  players.yellow.tokens[0].progress = 10;
  // Place red at progress 33 => global 33; rolling 3 lands on 36!
  players.red.tokens[0].progress = 33;

  const outcome = applyMove('red', 0, 3, players, activeColors);
  assert.equal(outcome.capturedTokens.length, 1);
  assert.equal(outcome.capturedTokens[0].color, 'yellow');
  assert.equal(outcome.players.yellow.tokens[0].progress, -1);
  assert.equal(outcome.players.red.stats.captures, 1);
  assert.equal(outcome.grantBonusTurn, true);
  assert.equal(outcome.nextTurnColor, 'red');
});

test('safe star and start squares protect opponents from capture', () => {
  const { players, activeColors } = createPlayersFromSeats(createInitialSeats('2p'));
  // Global index 34 is a Star safe square; Yellow progress 8 => (26 + 8) = 34
  assert.ok(SAFE_TRACK_INDICES.has(34));
  players.yellow.tokens[0].progress = 8;
  players.red.tokens[0].progress = 31;

  const outcome = applyMove('red', 0, 3, players, activeColors);
  assert.equal(outcome.capturedTokens.length, 0);
  assert.equal(outcome.players.yellow.tokens[0].progress, 8);
  assert.equal(outcome.grantBonusTurn, false);
  assert.equal(outcome.nextTurnColor, 'yellow');
});

test('finishing all 4 tokens declares winner', () => {
  const { players, activeColors } = createPlayersFromSeats(createInitialSeats('2p'));
  players.red.tokens[0].progress = 56;
  players.red.tokens[1].progress = 56;
  players.red.tokens[2].progress = 56;
  players.red.tokens[3].progress = 53;

  const outcome = applyMove('red', 3, 3, players, activeColors);
  assert.equal(outcome.playerFinishedAll, true);
  assert.equal(outcome.winnerColor, 'red');
  assert.equal(outcome.grantBonusTurn, false);
});

test('bot AI prioritizes home finish and captures over passive advances', () => {
  const { players, activeColors } = createPlayersFromSeats(createInitialSeats('2p'));
  // Token 0 can capture yellow on global 36
  players.yellow.tokens[0].progress = 10; // global 36
  players.red.tokens[0].progress = 32; // +4 => 36 (capture!)
  players.red.tokens[1].progress = 12; // +4 => 16 (passive)

  const chosenCapture = chooseBestBotMove('red', 4, players, activeColors);
  assert.equal(chosenCapture?.tokenId, 0);

  // Token 1 can reach exact home 56
  players.red.tokens[1].progress = 52; // +4 => 56 (home finish!)
  const chosenHome = chooseBestBotMove('red', 4, players, activeColors);
  assert.equal(chosenHome?.tokenId, 1);
});

test('hop path and token coords generate valid coordinates for all stages', () => {
  assert.deepEqual(getHopPath(-1, 0), [0]);
  assert.deepEqual(getHopPath(5, 9), [6, 7, 8, 9]);
  const yardCoord = getTokenBoardCoord({ id: 0, color: 'blue', progress: -1 });
  assert.ok(yardCoord.row > 9 && yardCoord.col < 6);
  const homeCoord = getTokenBoardCoord({ id: 0, color: 'green', progress: 56 });
  assert.ok(homeCoord.row >= 6 && homeCoord.row <= 8);
});
