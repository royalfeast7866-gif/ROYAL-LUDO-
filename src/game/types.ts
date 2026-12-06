export type GameType = 'ludo' | 'snakes';

export type PlayMode = 'offline' | 'online';

export type PlayerColor = 'red' | 'green' | 'yellow' | 'blue';

export type SeatControl = 'human' | 'bot' | 'off';

export type GameScreenState = 'title' | 'lobby' | 'playing' | 'paused' | 'gameover';

export type TurnPhase = 'waiting_roll' | 'rolling' | 'selecting_token' | 'animating_move' | 'turn_ended';

export interface CountryOption {
  code: string;
  name: string;
  flag: string;
}

export interface SeatConfig {
  color: PlayerColor;
  name: string;
  control: SeatControl;
  countryCode: string;
}

export interface TokenState {
  id: number; // 0..3
  color: PlayerColor;
  /** -1 = in yard, 0..50 = main track relative to player's start, 51..55 = home column, 56 = finished */
  progress: number;
}

export interface PlayerStats {
  captures: number;
  sixesRolled: number;
  turnsTaken: number;
  finishedOrder: number | null; // 1 for winner, etc.
}

export interface PlayerState {
  color: PlayerColor;
  name: string;
  control: Exclude<SeatControl, 'off'>;
  countryCode: string;
  tokens: TokenState[];
  stats: PlayerStats;
}

export interface LegalMove {
  tokenId: number;
  fromProgress: number;
  toProgress: number;
  isDeploy: boolean;
  isHomeFinish: boolean;
  captures: Array<{ color: PlayerColor; tokenId: number }>;
  landsOnSafe: boolean;
}

export interface MoveOutcome {
  players: Record<PlayerColor, PlayerState>;
  movedTokenId: number;
  fromProgress: number;
  toProgress: number;
  capturedTokens: Array<{ color: PlayerColor; tokenId: number }>;
  reachedHome: boolean;
  playerFinishedAll: boolean;
  grantBonusTurn: boolean;
  nextTurnColor: PlayerColor;
  winnerColor: PlayerColor | null;
  statusMessage: string;
}

export interface BoardCoord {
  row: number;
  col: number;
}

// --- Saap Sidhi (Snakes & Ladders) Types ---

export interface SnakeOrLadderPortal {
  from: number;
  to: number;
  type: 'ladder' | 'snake';
}

export interface SnakesPlayerState {
  color: PlayerColor;
  name: string;
  control: Exclude<SeatControl, 'off'>;
  countryCode: string;
  /** 0 = off-board start, 1..100 = square number */
  position: number;
  laddersClimbed: number;
  snakesBitten: number;
  sixesRolled: number;
  turnsTaken: number;
}

export interface SnakesMoveOutcome {
  players: Record<PlayerColor, SnakesPlayerState>;
  fromPosition: number;
  landedPosition: number;
  finalPosition: number;
  portalTriggered: SnakeOrLadderPortal | null;
  overshot: boolean;
  grantBonusTurn: boolean;
  nextTurnColor: PlayerColor;
  winnerColor: PlayerColor | null;
  statusMessage: string;
}

// --- Online Multiplayer & Room Chat Types ---

export interface ChatMessage {
  id: string;
  senderName: string;
  senderColor: PlayerColor | 'system';
  countryCode: string;
  text: string;
  timestamp: number;
}

export interface OnlineRoomSeat {
  color: PlayerColor;
  name: string;
  countryCode: string;
  occupied: boolean;
  isBot: boolean;
  connected: boolean;
  peerId: string | null;
}

export interface RoomSummary {
  roomCode: string;
  gameType: GameType;
  hostName: string;
  hostCountry: string;
  playerCount: number;
  maxPlayers: number;
  status: 'waiting' | 'playing' | 'finished';
}

export interface OnlineRoomSnapshot {
  roomCode: string;
  gameType: GameType;
  isPublic: boolean;
  maxPlayers: number;
  hostColor: PlayerColor;
  status: 'waiting' | 'playing' | 'finished';
  seats: OnlineRoomSeat[];
  activeColors: PlayerColor[];
  currentTurnColor: PlayerColor;
  turnPhase: TurnPhase;
  diceValue: number;
  consecutiveSixes: number;
  totalTurns: number;
  statusMessage: string;
  winnerColor: PlayerColor | null;
  ludoPlayers: Record<PlayerColor, PlayerState> | null;
  legalMoves: LegalMove[];
  snakesPlayers: Record<PlayerColor, SnakesPlayerState> | null;
  chatMessages: ChatMessage[];
}
