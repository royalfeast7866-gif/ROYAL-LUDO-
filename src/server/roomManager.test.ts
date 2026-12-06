import test from 'node:test';
import assert from 'node:assert/strict';
import { RoomManager } from './roomManager';

test('online room creation, joining from another country, and chat messaging work end-to-end', () => {
  const manager = new RoomManager();
  const created = manager.createRoom({
    gameType: 'snakes',
    maxPlayers: 4,
    isPublic: true,
    playerName: 'Aarav',
    countryCode: 'IN',
  });

  assert.equal(created.seatColor, 'red');
  assert.equal(manager.listPublicRooms().length, 1);

  const joined = manager.joinRoom({
    roomCode: created.room.roomCode,
    playerName: 'Liam',
    countryCode: 'GB',
  });
  assert.ok('room' in joined);
  assert.equal(joined.seatColor, 'green');
  assert.equal(joined.room.activeColors.length, 2);

  const chat = manager.addChatMessage(created.room.roomCode, 'green', 'Hello from London!');
  assert.ok(chat);
  assert.equal(chat.countryCode, 'GB');
  assert.equal(chat.text, 'Hello from London!');
});

test('server enforces turn ownership and advances Saap Sidhi turns cleanly', () => {
  const manager = new RoomManager();
  const created = manager.createRoom({
    gameType: 'snakes',
    maxPlayers: 2,
    isPublic: false,
    playerName: 'Host',
    countryCode: 'IN',
  });
  const joined = manager.joinRoom({
    roomCode: created.room.roomCode,
    playerName: 'Guest',
    countryCode: 'US',
  });
  assert.ok('room' in joined);

  const started = manager.startMatch(created.room.roomCode, created.playerToken, false);
  assert.ok(started.room);
  assert.equal(started.room.status, 'playing');
  assert.equal(started.room.currentTurnColor, 'red');

  // Guest tries to roll out of turn -> rejected
  const badRoll = manager.rollDice(created.room.roomCode, joined.playerToken, 4);
  assert.ok(badRoll.error);

  // Host rolls 4 at square 0 -> stays at 0 until rolling 1
  const closedRoll = manager.rollDice(created.room.roomCode, created.playerToken, 4);
  assert.ok(closedRoll.room);
  assert.equal(closedRoll.room.snakesPlayers?.red.position, 0);
  assert.equal(closedRoll.room.currentTurnColor, 'yellow');

  // Guest rolls 1 -> opens on square 1 and advances turn back to red
  const openYellow = manager.rollDice(created.room.roomCode, joined.playerToken, 1);
  assert.ok(openYellow.room);
  assert.equal(openYellow.room.snakesPlayers?.yellow.position, 1);
  assert.equal(openYellow.room.currentTurnColor, 'red');

  // Host rolls 1 -> opens on square 1
  const openRed = manager.rollDice(created.room.roomCode, created.playerToken, 1);
  assert.ok(openRed.room);
  assert.equal(openRed.room.snakesPlayers?.red.position, 1);
  assert.equal(openRed.room.currentTurnColor, 'yellow');

  // Guest rolls 3 -> climbs ladder 4->25
  const climbYellow = manager.rollDice(created.room.roomCode, joined.playerToken, 3);
  assert.ok(climbYellow.room);
  assert.equal(climbYellow.room.snakesPlayers?.yellow.position, 25);
  assert.equal(climbYellow.room.currentTurnColor, 'red');
});

test('server Ludo match fills bots and executes bot turn step cleanly', () => {
  const manager = new RoomManager();
  const created = manager.createRoom({
    gameType: 'ludo',
    maxPlayers: 2,
    isPublic: true,
    playerName: 'SoloHost',
    countryCode: 'PK',
  });

  const started = manager.startMatch(created.room.roomCode, created.playerToken, true);
  assert.ok(started.room);
  assert.equal(started.room.activeColors.length, 2);

  // Roll a 5 (no legal moves for red -> passes to yellow bot)
  const rollRes = manager.rollDice(created.room.roomCode, created.playerToken, 5);
  assert.ok(rollRes.room);
  assert.equal(rollRes.room.currentTurnColor, 'yellow');

  // Execute bot step
  const botUpdated = manager.executeBotStep(created.room.roomCode);
  assert.ok(botUpdated);
});
