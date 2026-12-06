import type {
  BoardCoord,
  LegalMove,
  MoveOutcome,
  PlayerColor,
  PlayerState,
  SeatConfig,
  TokenState,
} from './types';

export const PLAYER_ORDER: PlayerColor[] = ['red', 'green', 'yellow', 'blue'];

export const COLOR_META: Record<
  PlayerColor,
  {
    label: string;
    primary: string;
    dark: string;
    light: string;
    ring: string;
    startTrackIndex: number;
    symbol: string;
  }
> = {
  red: {
    label: 'Crimson',
    primary: '#D93829',
    dark: '#921E14',
    light: '#FCE8E6',
    ring: '#F87171',
    startTrackIndex: 0,
    symbol: '◆',
  },
  green: {
    label: 'Emerald',
    primary: '#1B8A4B',
    dark: '#0F592F',
    light: '#E3F5EB',
    ring: '#4ADE80',
    startTrackIndex: 13,
    symbol: '♣',
  },
  yellow: {
    label: 'Marigold',
    primary: '#DFA00B',
    dark: '#966600',
    light: '#FEF6DC',
    ring: '#FACC15',
    startTrackIndex: 26,
    symbol: '★',
  },
  blue: {
    label: 'Cobalt',
    primary: '#2164D6',
    dark: '#14408F',
    light: '#E6EFFD',
    ring: '#60A5FA',
    startTrackIndex: 39,
    symbol: '●',
  },
};

/**
 * 52-square clockwise outer track in (row, col) on a 15x15 grid.
 * Index 0 is Red's start square (6, 1).
 */
export const MAIN_TRACK_COORDS: BoardCoord[] = [
  // Red arm top row moving right (0..4)
  { row: 6, col: 1 }, // 0: Red start (SAFE)
  { row: 6, col: 2 },
  { row: 6, col: 3 },
  { row: 6, col: 4 },
  { row: 6, col: 5 },
  // Green arm left column moving up (5..10)
  { row: 5, col: 6 },
  { row: 4, col: 6 },
  { row: 3, col: 6 },
  { row: 2, col: 6 }, // 8: Star (SAFE)
  { row: 1, col: 6 },
  { row: 0, col: 6 },
  // Top turn (11)
  { row: 0, col: 7 }, // 11: Green home entry turn
  { row: 0, col: 8 },
  // Green arm right column moving down (13..17)
  { row: 1, col: 8 }, // 13: Green start (SAFE)
  { row: 2, col: 8 },
  { row: 3, col: 8 },
  { row: 4, col: 8 },
  { row: 5, col: 8 },
  // Yellow arm top row moving right (18..23)
  { row: 6, col: 9 },
  { row: 6, col: 10 },
  { row: 6, col: 11 },
  { row: 6, col: 12 }, // 21: Star (SAFE)
  { row: 6, col: 13 },
  { row: 6, col: 14 },
  // Right turn (24)
  { row: 7, col: 14 }, // 24: Yellow home entry turn
  { row: 8, col: 14 },
  // Yellow arm bottom row moving left (26..30)
  { row: 8, col: 13 }, // 26: Yellow start (SAFE)
  { row: 8, col: 12 },
  { row: 8, col: 11 },
  { row: 8, col: 10 },
  { row: 8, col: 9 },
  // Blue arm right column moving down (31..36)
  { row: 9, col: 8 },
  { row: 10, col: 8 },
  { row: 11, col: 8 },
  { row: 12, col: 8 }, // 34: Star (SAFE)
  { row: 13, col: 8 },
  { row: 14, col: 8 },
  // Bottom turn (37)
  { row: 14, col: 7 }, // 37: Blue home entry turn
  { row: 14, col: 6 },
  // Blue arm left column moving up (39..43)
  { row: 13, col: 6 }, // 39: Blue start (SAFE)
  { row: 12, col: 6 },
  { row: 11, col: 6 },
  { row: 10, col: 6 },
  { row: 9, col: 6 },
  // Red arm bottom row moving left (44..49)
  { row: 8, col: 5 },
  { row: 8, col: 4 },
  { row: 8, col: 3 },
  { row: 8, col: 2 }, // 47: Star (SAFE)
  { row: 8, col: 1 },
  { row: 8, col: 0 },
  // Left turn (50..51)
  { row: 7, col: 0 }, // 50: Red home entry turn
  { row: 6, col: 0 },
];

export const HOME_COLUMN_COORDS: Record<PlayerColor, BoardCoord[]> = {
  red: [
    { row: 7, col: 1 },
    { row: 7, col: 2 },
    { row: 7, col: 3 },
    { row: 7, col: 4 },
    { row: 7, col: 5 },
  ],
  green: [
    { row: 1, col: 7 },
    { row: 2, col: 7 },
    { row: 3, col: 7 },
    { row: 4, col: 7 },
    { row: 5, col: 7 },
  ],
  yellow: [
    { row: 7, col: 13 },
    { row: 7, col: 12 },
    { row: 7, col: 11 },
    { row: 7, col: 10 },
    { row: 7, col: 9 },
  ],
  blue: [
    { row: 13, col: 7 },
    { row: 12, col: 7 },
    { row: 11, col: 7 },
    { row: 10, col: 7 },
    { row: 9, col: 7 },
  ],
};

/** Center pocket coordinates for finished tokens (progress === 56) inside the 3x3 center crown */
export const FINISHED_GOAL_COORDS: Record<PlayerColor, BoardCoord> = {
  red: { row: 7, col: 6.15 },
  green: { row: 6.15, col: 7 },
  yellow: { row: 7, col: 7.85 },
  blue: { row: 7.85, col: 7 },
};

/** Yard circle positions in 15x15 grid cell-index coordinates (rendered at coord + 0.5) */
export const YARD_SLOT_COORDS: Record<PlayerColor, BoardCoord[]> = {
  red: [
    { row: 1.56, col: 1.56 },
    { row: 1.56, col: 3.44 },
    { row: 3.44, col: 1.56 },
    { row: 3.44, col: 3.44 },
  ],
  green: [
    { row: 1.56, col: 10.56 },
    { row: 1.56, col: 12.44 },
    { row: 3.44, col: 10.56 },
    { row: 3.44, col: 12.44 },
  ],
  yellow: [
    { row: 10.56, col: 10.56 },
    { row: 10.56, col: 12.44 },
    { row: 12.44, col: 10.56 },
    { row: 12.44, col: 12.44 },
  ],
  blue: [
    { row: 10.56, col: 1.56 },
    { row: 10.56, col: 3.44 },
    { row: 12.44, col: 1.56 },
    { row: 12.44, col: 3.44 },
  ],
};

/** Indices on MAIN_TRACK_COORDS that cannot be captured */
export const SAFE_TRACK_INDICES = new Set<number>([0, 8, 13, 21, 26, 34, 39, 47]);
export const STAR_TRACK_INDICES = new Set<number>([8, 21, 34, 47]);
export const START_TRACK_INDICES: Record<PlayerColor, number> = {
  red: 0,
  green: 13,
  yellow: 26,
  blue: 39,
};

export function createInitialSeats(preset: '2p' | '3p' | '4p' = '4p'): SeatConfig[] {
  if (preset === '2p') {
    return [
      { color: 'red', name: 'Player 1', control: 'human', countryCode: 'IN' },
      { color: 'green', name: 'Emerald Bot', control: 'off', countryCode: 'GB' },
      { color: 'yellow', name: 'Marigold Bot', control: 'bot', countryCode: 'US' },
      { color: 'blue', name: 'Cobalt Bot', control: 'off', countryCode: 'JP' },
    ];
  }
  if (preset === '3p') {
    return [
      { color: 'red', name: 'Player 1', control: 'human', countryCode: 'IN' },
      { color: 'green', name: 'Emerald Bot', control: 'bot', countryCode: 'AE' },
      { color: 'yellow', name: 'Marigold Bot', control: 'bot', countryCode: 'US' },
      { color: 'blue', name: 'Cobalt Bot', control: 'off', countryCode: 'GB' },
    ];
  }
  return [
    { color: 'red', name: 'Player 1', control: 'human', countryCode: 'IN' },
    { color: 'green', name: 'Emerald Bot', control: 'bot', countryCode: 'AE' },
    { color: 'yellow', name: 'Marigold Bot', control: 'bot', countryCode: 'US' },
    { color: 'blue', name: 'Cobalt Bot', control: 'bot', countryCode: 'GB' },
  ];
}

export function createPlayersFromSeats(seats: SeatConfig[]): {
  players: Record<PlayerColor, PlayerState>;
  activeColors: PlayerColor[];
} {
  const activeColors: PlayerColor[] = [];
  const players = {} as Record<PlayerColor, PlayerState>;

  for (const color of PLAYER_ORDER) {
    const seat = seats.find((s) => s.color === color);
    const control = seat && seat.control !== 'off' ? seat.control : 'bot';
    const isActive = Boolean(seat && seat.control !== 'off');
    if (isActive) {
      activeColors.push(color);
    }
    const tokens: TokenState[] = [0, 1, 2, 3].map((id) => ({
      id,
      color,
      progress: -1,
    }));
    players[color] = {
      color,
      name: seat?.name.trim() || COLOR_META[color].label,
      control,
      countryCode: seat?.countryCode || 'IN',
      tokens,
      stats: {
        captures: 0,
        sixesRolled: 0,
        turnsTaken: 0,
        finishedOrder: null,
      },
    };
  }

  return { players, activeColors };
}

/**
 * Converts a player's relative progress (0..50) to global 52-square track index (0..51).
 * Returns null if token is in yard (-1), home column (51..55), or finished (56).
 */
export function getGlobalTrackIndex(color: PlayerColor, progress: number): number | null {
  if (progress < 0 || progress > 50) return null;
  return (START_TRACK_INDICES[color] + progress) % 52;
}

/** Returns exact (row, col) center coordinate for rendering a token */
export function getTokenBoardCoord(token: TokenState): BoardCoord {
  if (token.progress < 0) {
    return YARD_SLOT_COORDS[token.color][token.id];
  }
  if (token.progress <= 50) {
    const trackIdx = getGlobalTrackIndex(token.color, token.progress)!;
    return MAIN_TRACK_COORDS[trackIdx];
  }
  if (token.progress <= 55) {
    return HOME_COLUMN_COORDS[token.color][token.progress - 51];
  }
  return FINISHED_GOAL_COORDS[token.color];
}

/** Returns the sequence of intermediate progress values when hopping from `from` to `to` */
export function getHopPath(fromProgress: number, toProgress: number): number[] {
  if (fromProgress < 0 && toProgress === 0) {
    return [0];
  }
  const steps: number[] = [];
  for (let p = fromProgress + 1; p <= toProgress; p++) {
    steps.push(p);
  }
  return steps;
}

export function getLegalMoves(
  color: PlayerColor,
  diceValue: number,
  players: Record<PlayerColor, PlayerState>,
  activeColors: PlayerColor[]
): LegalMove[] {
  const player = players[color];
  if (!player || diceValue < 1 || diceValue > 6) return [];

  const moves: LegalMove[] = [];

  for (const token of player.tokens) {
    if (token.progress === 56) continue;

    // In yard: only 6 can deploy to progress 0
    if (token.progress === -1) {
      if (diceValue === 6) {
        const startIdx = START_TRACK_INDICES[color];
        moves.push({
          tokenId: token.id,
          fromProgress: -1,
          toProgress: 0,
          isDeploy: true,
          isHomeFinish: false,
          captures: [], // Start squares are safe
          landsOnSafe: SAFE_TRACK_INDICES.has(startIdx),
        });
      }
      continue;
    }

    const target = token.progress + diceValue;
    if (target > 56) continue;

    let captures: Array<{ color: PlayerColor; tokenId: number }> = [];
    let landsOnSafe = false;

    if (target <= 50) {
      const targetTrackIdx = getGlobalTrackIndex(color, target)!;
      landsOnSafe = SAFE_TRACK_INDICES.has(targetTrackIdx);

      if (!landsOnSafe) {
        for (const oppColor of activeColors) {
          if (oppColor === color) continue;
          for (const oppToken of players[oppColor].tokens) {
            const oppTrackIdx = getGlobalTrackIndex(oppColor, oppToken.progress);
            if (oppTrackIdx === targetTrackIdx) {
              captures.push({ color: oppColor, tokenId: oppToken.id });
            }
          }
        }
      }
    } else {
      landsOnSafe = true; // Home column and center goal are always safe
    }

    moves.push({
      tokenId: token.id,
      fromProgress: token.progress,
      toProgress: target,
      isDeploy: false,
      isHomeFinish: target === 56,
      captures,
      landsOnSafe,
    });
  }

  return moves;
}

export function getNextActiveColor(
  currentColor: PlayerColor,
  activeColors: PlayerColor[],
  players: Record<PlayerColor, PlayerState>
): PlayerColor {
  const idx = activeColors.indexOf(currentColor);
  if (idx === -1) return activeColors[0];
  for (let offset = 1; offset <= activeColors.length; offset++) {
    const candidate = activeColors[(idx + offset) % activeColors.length];
    const allDone = players[candidate].tokens.every((t) => t.progress === 56);
    if (!allDone) return candidate;
  }
  return currentColor;
}

export function clonePlayers(
  players: Record<PlayerColor, PlayerState>
): Record<PlayerColor, PlayerState> {
  const next = {} as Record<PlayerColor, PlayerState>;
  for (const color of PLAYER_ORDER) {
    const p = players[color];
    next[color] = {
      ...p,
      tokens: p.tokens.map((t) => ({ ...t })),
      stats: { ...p.stats },
    };
  }
  return next;
}

export function applyMove(
  color: PlayerColor,
  tokenId: number,
  diceValue: number,
  players: Record<PlayerColor, PlayerState>,
  activeColors: PlayerColor[]
): MoveOutcome {
  const legalMoves = getLegalMoves(color, diceValue, players, activeColors);
  const chosen = legalMoves.find((m) => m.tokenId === tokenId);
  if (!chosen) {
    throw new Error(`Illegal move for ${color} token ${tokenId} with dice ${diceValue}`);
  }

  const nextPlayers = clonePlayers(players);
  const actingPlayer = nextPlayers[color];
  const token = actingPlayer.tokens[tokenId];
  const fromProgress = token.progress;
  token.progress = chosen.toProgress;

  // Apply captures
  for (const cap of chosen.captures) {
    nextPlayers[cap.color].tokens[cap.tokenId].progress = -1;
  }
  if (chosen.captures.length > 0) {
    actingPlayer.stats.captures += chosen.captures.length;
  }

  const playerFinishedAll = actingPlayer.tokens.every((t) => t.progress === 56);
  let winnerColor: PlayerColor | null = null;
  if (playerFinishedAll) {
    actingPlayer.stats.finishedOrder = 1;
    winnerColor = color;
  }

  // Bonus turn on rolling 6, capturing an opponent, or finishing a token home (unless game won)
  const grantBonusTurn =
    !playerFinishedAll &&
    (diceValue === 6 || chosen.captures.length > 0 || chosen.isHomeFinish);

  const nextTurnColor = grantBonusTurn
    ? color
    : getNextActiveColor(color, activeColors, nextPlayers);

  let statusMessage = `${actingPlayer.name} moved token ${tokenId + 1}`;
  if (playerFinishedAll) {
    statusMessage = `${actingPlayer.name} brought all tokens home!`;
  } else if (chosen.captures.length > 0) {
    const victimName = nextPlayers[chosen.captures[0].color].name;
    statusMessage = `${actingPlayer.name} captured ${victimName}! Bonus roll!`;
  } else if (chosen.isHomeFinish) {
    statusMessage = `${actingPlayer.name} reached home! Bonus roll!`;
  } else if (chosen.isDeploy) {
    statusMessage = `${actingPlayer.name} entered the board!`;
  } else if (diceValue === 6) {
    statusMessage = `${actingPlayer.name} rolled a 6 — bonus roll!`;
  }

  return {
    players: nextPlayers,
    movedTokenId: tokenId,
    fromProgress,
    toProgress: chosen.toProgress,
    capturedTokens: chosen.captures,
    reachedHome: chosen.isHomeFinish,
    playerFinishedAll,
    grantBonusTurn,
    nextTurnColor,
    winnerColor,
    statusMessage,
  };
}

/** Checks if a token on the main track has an enemy within 1..6 steps behind it */
function isTokenThreatened(
  color: PlayerColor,
  progress: number,
  players: Record<PlayerColor, PlayerState>,
  activeColors: PlayerColor[]
): boolean {
  if (progress < 0 || progress > 50) return false;
  const trackIdx = getGlobalTrackIndex(color, progress)!;
  if (SAFE_TRACK_INDICES.has(trackIdx)) return false;

  for (const oppColor of activeColors) {
    if (oppColor === color) continue;
    for (const oppToken of players[oppColor].tokens) {
      if (oppToken.progress < 0 || oppToken.progress > 50) continue;
      const oppIdx = getGlobalTrackIndex(oppColor, oppToken.progress)!;
      const dist = (trackIdx - oppIdx + 52) % 52;
      if (dist >= 1 && dist <= 6 && oppToken.progress + dist <= 50) {
        return true;
      }
    }
  }
  return false;
}

/** Smart heuristic bot AI that evaluates all legal moves */
export function chooseBestBotMove(
  color: PlayerColor,
  diceValue: number,
  players: Record<PlayerColor, PlayerState>,
  activeColors: PlayerColor[]
): LegalMove | null {
  const moves = getLegalMoves(color, diceValue, players, activeColors);
  if (moves.length === 0) return null;
  if (moves.length === 1) return moves[0];

  const myTokens = players[color].tokens;
  const activeOnBoardCount = myTokens.filter((t) => t.progress >= 0 && t.progress < 56).length;

  let bestMove = moves[0];
  let bestScore = -Infinity;

  for (const move of moves) {
    let score = 0;

    // 1. Reaching exact home is huge
    if (move.isHomeFinish) {
      score += 220;
    }

    // 2. Capturing an opponent (prefer capturing opponents further along)
    if (move.captures.length > 0) {
      const oppMaxProgress = Math.max(
        ...move.captures.map((c) => players[c.color].tokens[c.tokenId].progress)
      );
      score += 180 + oppMaxProgress * 2;
    }

    // 3. Deploying from yard on a 6
    if (move.isDeploy) {
      score += activeOnBoardCount === 0 ? 150 : activeOnBoardCount === 1 ? 95 : 55;
    }

    // 4. Escaping threat
    const currentlyThreatened = isTokenThreatened(color, move.fromProgress, players, activeColors);
    const willBeThreatened = isTokenThreatened(color, move.toProgress, players, activeColors);
    if (currentlyThreatened && !willBeThreatened) {
      score += 75;
    }
    if (!currentlyThreatened && willBeThreatened) {
      score -= 45;
    }

    // 5. Entering safe square or home column
    if (move.toProgress >= 51 && move.fromProgress <= 50) {
      score += 85;
    } else if (move.landsOnSafe && !move.isDeploy) {
      score += 50;
    }

    // 6. Mild preference for advancing further tokens safely
    score += move.toProgress * 0.6;

    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }

  return bestMove;
}

/** Groups tokens that share identical board coordinates so stacked tokens can be neatly offset */
export function getTokenStackLayout(
  tokens: TokenState[]
): Map<string, Array<{ token: TokenState; offsetX: number; offsetY: number; scale: number }>> {
  const groups = new Map<string, TokenState[]>();

  for (const token of tokens) {
    const coord = getTokenBoardCoord(token);
    const key = `${coord.row.toFixed(2)},${coord.col.toFixed(2)}`;
    const list = groups.get(key) ?? [];
    list.push(token);
    groups.set(key, list);
  }

  const result = new Map<
    string,
    Array<{ token: TokenState; offsetX: number; offsetY: number; scale: number }>
  >();

  for (const [key, list] of groups.entries()) {
    if (list.length === 1) {
      result.set(key, [{ token: list[0], offsetX: 0, offsetY: 0, scale: 1 }]);
    } else if (list.length === 2) {
      result.set(key, [
        { token: list[0], offsetX: -14, offsetY: -6, scale: 0.8 },
        { token: list[1], offsetX: 14, offsetY: 6, scale: 0.8 },
      ]);
    } else if (list.length === 3) {
      result.set(key, [
        { token: list[0], offsetX: 0, offsetY: -14, scale: 0.72 },
        { token: list[1], offsetX: -14, offsetY: 10, scale: 0.72 },
        { token: list[2], offsetX: 14, offsetY: 10, scale: 0.72 },
      ]);
    } else {
      result.set(
        key,
        list.map((token, idx) => {
          const row = Math.floor(idx / 2);
          const col = idx % 2;
          return {
            token,
            offsetX: col === 0 ? -13 : 13,
            offsetY: row === 0 ? -13 : 13,
            scale: 0.68,
          };
        })
      );
    }
  }

  return result;
}
