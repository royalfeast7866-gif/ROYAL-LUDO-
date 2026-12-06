import type {
  BoardCoord,
  PlayerColor,
  SeatConfig,
  SnakeOrLadderPortal,
  SnakesMoveOutcome,
  SnakesPlayerState,
} from './types';
import { PLAYER_ORDER } from './ludoEngine';

export const SNAKES_AND_LADDERS: SnakeOrLadderPortal[] = [
  // Ladders (Climb Up)
  { from: 4, to: 25, type: 'ladder' },
  { from: 13, to: 46, type: 'ladder' },
  { from: 33, to: 49, type: 'ladder' },
  { from: 42, to: 63, type: 'ladder' },
  { from: 50, to: 69, type: 'ladder' },
  { from: 62, to: 81, type: 'ladder' },
  { from: 74, to: 92, type: 'ladder' },

  // Snakes (Slide Down)
  { from: 27, to: 5, type: 'snake' },
  { from: 40, to: 3, type: 'snake' },
  { from: 43, to: 18, type: 'snake' },
  { from: 54, to: 31, type: 'snake' },
  { from: 66, to: 45, type: 'snake' },
  { from: 76, to: 58, type: 'snake' },
  { from: 89, to: 53, type: 'snake' },
  { from: 99, to: 41, type: 'snake' },
];

const PORTAL_BY_START = new Map<number, SnakeOrLadderPortal>(
  SNAKES_AND_LADDERS.map((p) => [p.from, p])
);

export function getPortalAtSquare(square: number): SnakeOrLadderPortal | null {
  return PORTAL_BY_START.get(square) ?? null;
}

/**
 * Converts square 1..100 on a classic 10x10 boustrophedon board into (row 0..9, col 0..9).
 * Square 1 is bottom-left (row 9, col 0); Square 10 is (row 9, col 9);
 * Square 11 is (row 8, col 9); Square 100 is top-left (row 0, col 0).
 */
export function getSnakesBoardCoord(square: number): BoardCoord {
  const clamped = Math.max(1, Math.min(100, square));
  const zeroBased = clamped - 1;
  const rowFromBottom = Math.floor(zeroBased / 10); // 0..9
  const row = 9 - rowFromBottom;
  const indexInRow = zeroBased % 10;
  const col = rowFromBottom % 2 === 0 ? indexInRow : 9 - indexInRow;
  return { row, col };
}

export function createSnakesPlayersFromSeats(seats: SeatConfig[]): {
  players: Record<PlayerColor, SnakesPlayerState>;
  activeColors: PlayerColor[];
} {
  const activeColors: PlayerColor[] = [];
  const players = {} as Record<PlayerColor, SnakesPlayerState>;

  for (const color of PLAYER_ORDER) {
    const seat = seats.find((s) => s.color === color);
    const control = seat && seat.control !== 'off' ? seat.control : 'bot';
    if (seat && seat.control !== 'off') {
      activeColors.push(color);
    }
    players[color] = {
      color,
      name: seat?.name.trim() || color,
      control,
      countryCode: seat?.countryCode || 'IN',
      position: 0,
      laddersClimbed: 0,
      snakesBitten: 0,
      sixesRolled: 0,
      turnsTaken: 0,
    };
  }

  return { players, activeColors };
}

export function cloneSnakesPlayers(
  players: Record<PlayerColor, SnakesPlayerState>
): Record<PlayerColor, SnakesPlayerState> {
  const copy = {} as Record<PlayerColor, SnakesPlayerState>;
  for (const color of PLAYER_ORDER) {
    copy[color] = { ...players[color] };
  }
  return copy;
}

export function getNextSnakesColor(
  currentColor: PlayerColor,
  activeColors: PlayerColor[]
): PlayerColor {
  const idx = activeColors.indexOf(currentColor);
  if (idx === -1) return activeColors[0];
  return activeColors[(idx + 1) % activeColors.length];
}

export function applySnakeMove(
  color: PlayerColor,
  diceValue: number,
  players: Record<PlayerColor, SnakesPlayerState>,
  activeColors: PlayerColor[],
  consecutiveSixes = 0
): SnakesMoveOutcome {
  const nextPlayers = cloneSnakesPlayers(players);
  const actor = nextPlayers[color];
  actor.turnsTaken += 1;
  if (diceValue === 6) {
    actor.sixesRolled += 1;
  }

  const fromPosition = actor.position;

  // Classic Saap Sidhi rule: token must roll 1 to open onto square 1
  if (fromPosition === 0) {
    if (diceValue !== 1) {
      const nextTurnColor = getNextSnakesColor(color, activeColors);
      return {
        players: nextPlayers,
        fromPosition: 0,
        landedPosition: 0,
        finalPosition: 0,
        portalTriggered: null,
        overshot: false,
        grantBonusTurn: false,
        nextTurnColor,
        winnerColor: null,
        statusMessage: `${actor.name} rolled ${diceValue} — needs 1 to open!`,
      };
    }

    actor.position = 1;
    const nextTurnColor = getNextSnakesColor(color, activeColors);
    return {
      players: nextPlayers,
      fromPosition: 0,
      landedPosition: 1,
      finalPosition: 1,
      portalTriggered: null,
      overshot: false,
      grantBonusTurn: false,
      nextTurnColor,
      winnerColor: null,
      statusMessage: `${actor.name} rolled 1 and opened on square 1!`,
    };
  }

  const target = fromPosition + diceValue;

  // Overshoot 100: stay at current position
  if (target > 100) {
    const needed = 100 - fromPosition;
    const nextTurnColor = getNextSnakesColor(color, activeColors);
    return {
      players: nextPlayers,
      fromPosition,
      landedPosition: fromPosition,
      finalPosition: fromPosition,
      portalTriggered: null,
      overshot: true,
      grantBonusTurn: false,
      nextTurnColor,
      winnerColor: null,
      statusMessage: `${actor.name} rolled ${diceValue} — needs exact ${needed} to win`,
    };
  }

  const portal = getPortalAtSquare(target);
  const finalPosition = portal ? portal.to : target;
  actor.position = finalPosition;

  if (portal?.type === 'ladder') {
    actor.laddersClimbed += 1;
  } else if (portal?.type === 'snake') {
    actor.snakesBitten += 1;
  }

  const won = finalPosition === 100;
  const grantBonusTurn = !won && diceValue === 6 && consecutiveSixes < 2;
  const nextTurnColor = won
    ? color
    : grantBonusTurn
    ? color
    : getNextSnakesColor(color, activeColors);

  let statusMessage = `${actor.name} moved to square ${finalPosition}`;
  if (won) {
    statusMessage = `${actor.name} reached square 100 and won!`;
  } else if (portal?.type === 'ladder') {
    statusMessage = `${actor.name} climbed a ladder: ${target} → ${finalPosition}!`;
  } else if (portal?.type === 'snake') {
    statusMessage = `${actor.name} slid down a snake: ${target} → ${finalPosition}!`;
  } else if (grantBonusTurn) {
    statusMessage = `${actor.name} rolled a 6 to square ${finalPosition} — bonus roll!`;
  }

  return {
    players: nextPlayers,
    fromPosition,
    landedPosition: target,
    finalPosition,
    portalTriggered: portal,
    overshot: false,
    grantBonusTurn,
    nextTurnColor,
    winnerColor: won ? color : null,
    statusMessage,
  };
}

export function getSnakeHopSteps(
  fromPos: number,
  landedPos: number,
  finalPos: number
): number[] {
  const steps: number[] = [];
  for (let p = Math.max(1, fromPos + 1); p <= landedPos; p++) {
    steps.push(p);
  }
  if (finalPos !== landedPos) {
    steps.push(finalPos);
  }
  return steps;
}
