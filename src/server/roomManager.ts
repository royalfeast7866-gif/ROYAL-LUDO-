import crypto from 'node:crypto';
import type {
  ChatMessage,
  GameType,
  OnlineRoomSeat,
  OnlineRoomSnapshot,
  PlayerColor,
  RoomSummary,
  SeatConfig,
} from '../game/types';
import {
  applyMove,
  chooseBestBotMove,
  COLOR_META,
  createPlayersFromSeats,
  getLegalMoves,
  getNextActiveColor,
  PLAYER_ORDER,
} from '../game/ludoEngine';
import {
  applySnakeMove,
  createSnakesPlayersFromSeats,
  getNextSnakesColor,
} from '../game/snakesEngine';
import { getCountryByCode } from '../game/countries';

export interface ServerRoom {
  roomCode: string;
  gameType: GameType;
  isPublic: boolean;
  maxPlayers: number;
  hostColor: PlayerColor;
  status: 'waiting' | 'playing' | 'finished';
  seats: OnlineRoomSeat[];
  seatTokens: Partial<Record<PlayerColor, string>>;
  activeColors: PlayerColor[];
  currentTurnColor: PlayerColor;
  turnPhase: 'waiting_roll' | 'selecting_token' | 'turn_ended';
  diceValue: number;
  consecutiveSixes: number;
  totalTurns: number;
  statusMessage: string;
  winnerColor: PlayerColor | null;
  ludoPlayers: OnlineRoomSnapshot['ludoPlayers'];
  legalMoves: OnlineRoomSnapshot['legalMoves'];
  snakesPlayers: OnlineRoomSnapshot['snakesPlayers'];
  chatMessages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
}

export function sanitizeText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function generateRoomCode(existing: Map<string, ServerRoom>): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += alphabet[crypto.randomInt(0, alphabet.length)];
    }
    if (!existing.has(code)) return code;
  }
  return `R${crypto.randomInt(1000, 9999)}`;
}

function seatOrderForMaxPlayers(maxPlayers: number): PlayerColor[] {
  if (maxPlayers === 2) return ['red', 'yellow'];
  if (maxPlayers === 3) return ['red', 'green', 'yellow'];
  return ['red', 'green', 'yellow', 'blue'];
}

export class RoomManager {
  private rooms = new Map<string, ServerRoom>();

  public getRoom(roomCode: string): ServerRoom | undefined {
    return this.rooms.get(roomCode.toUpperCase());
  }

  public listPublicRooms(): RoomSummary[] {
    const list: RoomSummary[] = [];
    for (const room of this.rooms.values()) {
      if (!room.isPublic || room.status === 'finished') continue;
      const occupiedCount = room.seats.filter((s) => s.occupied && !s.isBot).length;
      if (occupiedCount === 0) continue;
      const host = room.seats.find((s) => s.color === room.hostColor);
      list.push({
        roomCode: room.roomCode,
        gameType: room.gameType,
        hostName: host?.name || 'Host',
        hostCountry: host?.countryCode || 'GL',
        playerCount: room.seats.filter((s) => s.occupied).length,
        maxPlayers: room.maxPlayers,
        status: room.status,
      });
    }
    return list.sort((a, b) => (a.status === 'waiting' ? -1 : 1) - (b.status === 'waiting' ? -1 : 1));
  }

  public createRoom(params: {
    gameType: GameType;
    maxPlayers: number;
    isPublic: boolean;
    playerName: string;
    countryCode: string;
  }): {
    room: ServerRoom;
    seatColor: PlayerColor;
    playerToken: string;
    peerId: string;
  } {
    const maxPlayers = Math.max(2, Math.min(4, Math.floor(params.maxPlayers || 4)));
    const gameType: GameType = params.gameType === 'snakes' ? 'snakes' : 'ludo';
    const roomCode = generateRoomCode(this.rooms);
    const allowedColors = seatOrderForMaxPlayers(maxPlayers);
    const cleanName = sanitizeText(params.playerName, 16) || 'Player 1';
    const country = getCountryByCode(params.countryCode).code;
    const playerToken = crypto.randomUUID();
    const peerId = crypto.randomUUID().slice(0, 8);

    const seats: OnlineRoomSeat[] = PLAYER_ORDER.map((color) => {
      if (color === allowedColors[0]) {
        return {
          color,
          name: cleanName,
          countryCode: country,
          occupied: true,
          isBot: false,
          connected: true,
          peerId,
        };
      }
      return {
        color,
        name: COLOR_META[color].label,
        countryCode: 'GL',
        occupied: false,
        isBot: false,
        connected: false,
        peerId: null,
      };
    });

    const countryMeta = getCountryByCode(country);
    const room: ServerRoom = {
      roomCode,
      gameType,
      isPublic: Boolean(params.isPublic),
      maxPlayers,
      hostColor: allowedColors[0],
      status: 'waiting',
      seats,
      seatTokens: { [allowedColors[0]]: playerToken },
      activeColors: [allowedColors[0]],
      currentTurnColor: allowedColors[0],
      turnPhase: 'waiting_roll',
      diceValue: 6,
      consecutiveSixes: 0,
      totalTurns: 0,
      statusMessage: `Waiting for players to join room ${roomCode}`,
      winnerColor: null,
      ludoPlayers: null,
      legalMoves: [],
      snakesPlayers: null,
      chatMessages: [
        {
          id: crypto.randomUUID(),
          senderName: 'Table Host',
          senderColor: 'system',
          countryCode: country,
          text: `${countryMeta.flag} ${cleanName} created a ${
            gameType === 'ludo' ? 'Royal Ludo' : 'Saap Sidhi'
          } room (${roomCode}).`,
          timestamp: Date.now(),
        },
      ],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    this.rooms.set(roomCode, room);
    return { room, seatColor: allowedColors[0], playerToken, peerId };
  }

  public joinRoom(params: {
    roomCode: string;
    playerName: string;
    countryCode: string;
  }): {
    room: ServerRoom;
    seatColor: PlayerColor;
    playerToken: string;
    peerId: string;
  } | { error: string } {
    const code = sanitizeText(params.roomCode, 8).toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { error: `Room "${code}" not found.` };
    }
    if (room.status !== 'waiting') {
      return { error: 'This match has already started.' };
    }

    const allowedColors = seatOrderForMaxPlayers(room.maxPlayers);
    const openSeat = room.seats.find(
      (s) => allowedColors.includes(s.color) && !s.occupied
    );
    if (!openSeat) {
      return { error: 'Room is already full.' };
    }

    const cleanName = sanitizeText(params.playerName, 16) || COLOR_META[openSeat.color].label;
    const country = getCountryByCode(params.countryCode).code;
    const playerToken = crypto.randomUUID();
    const peerId = crypto.randomUUID().slice(0, 8);

    openSeat.name = cleanName;
    openSeat.countryCode = country;
    openSeat.occupied = true;
    openSeat.isBot = false;
    openSeat.connected = true;
    openSeat.peerId = peerId;
    room.seatTokens[openSeat.color] = playerToken;
    room.activeColors = allowedColors.filter(
      (c) => room.seats.find((s) => s.color === c)?.occupied
    );
    room.updatedAt = Date.now();

    const countryMeta = getCountryByCode(country);
    this.pushChat(room, {
      senderName: 'Table Host',
      senderColor: 'system',
      countryCode: country,
      text: `${countryMeta.flag} ${cleanName} joined from ${countryMeta.name}.`,
    });

    return { room, seatColor: openSeat.color, playerToken, peerId };
  }

  public leaveSeat(roomCode: string, seatColor: PlayerColor): ServerRoom | null {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room) return null;

    const seat = room.seats.find((s) => s.color === seatColor);
    if (!seat || !seat.occupied) return room;

    const departingName = seat.name;
    const departingCountry = seat.countryCode;

    if (room.status === 'waiting') {
      seat.occupied = false;
      seat.connected = false;
      seat.isBot = false;
      seat.peerId = null;
      seat.name = COLOR_META[seatColor].label;
      delete room.seatTokens[seatColor];

      const remainingHumans = room.seats.filter((s) => s.occupied && !s.isBot);
      if (remainingHumans.length === 0) {
        this.rooms.delete(room.roomCode);
        return null;
      }
      if (room.hostColor === seatColor) {
        room.hostColor = remainingHumans[0].color;
      }
      room.activeColors = seatOrderForMaxPlayers(room.maxPlayers).filter(
        (c) => room.seats.find((s) => s.color === c)?.occupied
      );
    } else {
      // Mid-match disconnect converts seat to Bot so match never deadlocks
      seat.connected = false;
      seat.isBot = true;
      seat.peerId = null;
      if (!seat.name.includes('(Bot)')) {
        seat.name = `${seat.name} (Bot)`;
      }
      if (room.ludoPlayers && room.ludoPlayers[seatColor]) {
        room.ludoPlayers[seatColor].control = 'bot';
        room.ludoPlayers[seatColor].name = seat.name;
      }
      if (room.snakesPlayers && room.snakesPlayers[seatColor]) {
        room.snakesPlayers[seatColor].control = 'bot';
        room.snakesPlayers[seatColor].name = seat.name;
      }
      const remainingHumans = room.seats.filter((s) => s.occupied && !s.isBot && s.connected);
      if (remainingHumans.length === 0) {
        this.rooms.delete(room.roomCode);
        return null;
      }
      if (room.hostColor === seatColor) {
        room.hostColor = remainingHumans[0].color;
      }
    }

    this.pushChat(room, {
      senderName: 'Table Host',
      senderColor: 'system',
      countryCode: departingCountry,
      text: `${departingName} left the room.`,
    });
    room.updatedAt = Date.now();
    return room;
  }

  public startMatch(
    roomCode: string,
    playerToken: string,
    fillBots: boolean
  ): { room?: ServerRoom; error?: string } {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room) return { error: 'Room not found.' };

    if (room.seatTokens[room.hostColor] !== playerToken) {
      return { error: 'Only the room host can start the match.' };
    }

    const allowedColors = seatOrderForMaxPlayers(room.maxPlayers);
    const botFlags = ['AE', 'US', 'GB', 'JP'];
    if (fillBots) {
      allowedColors.forEach((color, idx) => {
        const seat = room.seats.find((s) => s.color === color)!;
        if (!seat.occupied) {
          seat.occupied = true;
          seat.isBot = true;
          seat.connected = true;
          seat.name = `${COLOR_META[color].label} Bot`;
          seat.countryCode = botFlags[idx % botFlags.length];
        }
      });
    }

    const active = allowedColors.filter(
      (c) => room.seats.find((s) => s.color === c)?.occupied
    );
    if (active.length < 2) {
      return { error: 'Need at least 2 players (or enable Fill with Bots).' };
    }

    const seatConfigs: SeatConfig[] = room.seats.map((s) => ({
      color: s.color,
      name: s.name,
      control: !s.occupied ? 'off' : s.isBot ? 'bot' : 'human',
      countryCode: s.countryCode,
    }));

    room.status = 'playing';
    room.activeColors = active;
    room.currentTurnColor = active[0];
    room.turnPhase = 'waiting_roll';
    room.diceValue = 6;
    room.consecutiveSixes = 0;
    room.totalTurns = 0;
    room.winnerColor = null;
    room.legalMoves = [];

    if (room.gameType === 'ludo') {
      const { players } = createPlayersFromSeats(seatConfigs);
      room.ludoPlayers = players;
      room.snakesPlayers = null;
    } else {
      const { players } = createSnakesPlayersFromSeats(seatConfigs);
      room.snakesPlayers = players;
      room.ludoPlayers = null;
    }

    const firstSeat = room.seats.find((s) => s.color === active[0])!;
    room.statusMessage =
      room.gameType === 'snakes'
        ? `${firstSeat.name} to roll (1 opens)`
        : `${firstSeat.name} to roll`;
    room.updatedAt = Date.now();
    return { room };
  }

  public rollDice(
    roomCode: string,
    playerToken: string | null,
    forcedRoll?: number
  ): { room?: ServerRoom; error?: string; botNeedsMove?: boolean } {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room || room.status !== 'playing') return { error: 'Match is not active.' };
    if (room.turnPhase !== 'waiting_roll') return { error: 'Not waiting for roll.' };

    const turnSeat = room.seats.find((s) => s.color === room.currentTurnColor);
    if (!turnSeat) return { error: 'Invalid turn seat.' };

    if (!turnSeat.isBot && room.seatTokens[room.currentTurnColor] !== playerToken) {
      return { error: 'It is not your turn.' };
    }

    const roll =
      forcedRoll && forcedRoll >= 1 && forcedRoll <= 6
        ? forcedRoll
        : crypto.randomInt(1, 7);

    room.diceValue = roll;
    room.totalTurns += 1;
    const nextSixCount = roll === 6 ? room.consecutiveSixes + 1 : 0;
    room.consecutiveSixes = nextSixCount;
    room.updatedAt = Date.now();

    if (room.gameType === 'snakes' && room.snakesPlayers) {
      if (nextSixCount >= 3) {
        const nextColor = getNextSnakesColor(room.currentTurnColor, room.activeColors);
        room.statusMessage = `${turnSeat.name} rolled three 6s — turn passed!`;
        room.consecutiveSixes = 0;
        room.currentTurnColor = nextColor;
        room.turnPhase = 'waiting_roll';
        return { room };
      }

      const outcome = applySnakeMove(
        room.currentTurnColor,
        roll,
        room.snakesPlayers,
        room.activeColors,
        nextSixCount - (roll === 6 ? 1 : 0)
      );
      room.snakesPlayers = outcome.players;
      room.statusMessage = outcome.statusMessage;

      if (outcome.winnerColor) {
        room.winnerColor = outcome.winnerColor;
        room.status = 'finished';
        room.turnPhase = 'turn_ended';
        return { room };
      }

      if (!outcome.grantBonusTurn) {
        room.consecutiveSixes = 0;
      }
      room.currentTurnColor = outcome.nextTurnColor;
      room.turnPhase = 'waiting_roll';
      return { room };
    }

    // Ludo
    if (room.ludoPlayers) {
      const p = room.ludoPlayers[room.currentTurnColor];
      p.stats.turnsTaken += 1;
      if (roll === 6) p.stats.sixesRolled += 1;

      if (nextSixCount >= 3) {
        const nextColor = getNextActiveColor(
          room.currentTurnColor,
          room.activeColors,
          room.ludoPlayers
        );
        room.statusMessage = `${turnSeat.name} rolled three 6s — turn forfeited!`;
        room.consecutiveSixes = 0;
        room.currentTurnColor = nextColor;
        room.turnPhase = 'waiting_roll';
        room.legalMoves = [];
        return { room };
      }

      const moves = getLegalMoves(
        room.currentTurnColor,
        roll,
        room.ludoPlayers,
        room.activeColors
      );
      if (moves.length === 0) {
        const nextColor = getNextActiveColor(
          room.currentTurnColor,
          room.activeColors,
          room.ludoPlayers
        );
        room.statusMessage = `${turnSeat.name} rolled ${roll} — no legal moves`;
        room.consecutiveSixes = 0;
        room.currentTurnColor = nextColor;
        room.turnPhase = 'waiting_roll';
        room.legalMoves = [];
        return { room };
      }

      room.legalMoves = moves;
      room.turnPhase = 'selecting_token';
      room.statusMessage = `${turnSeat.name} rolled ${roll} — choose a token`;
      return { room, botNeedsMove: turnSeat.isBot };
    }

    return { room };
  }

  public moveLudoToken(
    roomCode: string,
    playerToken: string | null,
    tokenId: number
  ): { room?: ServerRoom; error?: string } {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room || room.status !== 'playing' || room.gameType !== 'ludo' || !room.ludoPlayers) {
      return { error: 'Ludo match is not active.' };
    }
    if (room.turnPhase !== 'selecting_token') {
      return { error: 'Not waiting for token selection.' };
    }

    const turnSeat = room.seats.find((s) => s.color === room.currentTurnColor);
    if (!turnSeat) return { error: 'Invalid turn seat.' };
    if (!turnSeat.isBot && room.seatTokens[room.currentTurnColor] !== playerToken) {
      return { error: 'It is not your turn.' };
    }

    try {
      const outcome = applyMove(
        room.currentTurnColor,
        tokenId,
        room.diceValue,
        room.ludoPlayers,
        room.activeColors
      );
      room.ludoPlayers = outcome.players;
      room.legalMoves = [];
      room.statusMessage = outcome.statusMessage;
      room.updatedAt = Date.now();

      if (outcome.winnerColor) {
        room.winnerColor = outcome.winnerColor;
        room.status = 'finished';
        room.turnPhase = 'turn_ended';
        return { room };
      }

      if (!outcome.grantBonusTurn) {
        room.consecutiveSixes = 0;
      }
      room.currentTurnColor = outcome.nextTurnColor;
      room.turnPhase = 'waiting_roll';
      return { room };
    } catch {
      return { error: 'Illegal token move.' };
    }
  }

  public executeBotStep(roomCode: string): ServerRoom | null {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room || room.status !== 'playing') return null;

    const turnSeat = room.seats.find((s) => s.color === room.currentTurnColor);
    if (!turnSeat || !turnSeat.isBot) return null;

    if (room.turnPhase === 'waiting_roll') {
      const res = this.rollDice(roomCode, null);
      return res.room ?? null;
    }

    if (room.gameType === 'ludo' && room.turnPhase === 'selecting_token' && room.ludoPlayers) {
      const best = chooseBestBotMove(
        room.currentTurnColor,
        room.diceValue,
        room.ludoPlayers,
        room.activeColors
      );
      if (best) {
        const res = this.moveLudoToken(roomCode, null, best.tokenId);
        return res.room ?? null;
      }
    }

    return null;
  }

  public rematch(roomCode: string, playerToken: string): { room?: ServerRoom; error?: string } {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room) return { error: 'Room not found.' };
    if (room.seatTokens[room.hostColor] !== playerToken) {
      return { error: 'Only host can restart.' };
    }
    return this.startMatch(roomCode, playerToken, false);
  }

  public addChatMessage(
    roomCode: string,
    seatColor: PlayerColor,
    rawText: string
  ): ChatMessage | null {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room) return null;
    const seat = room.seats.find((s) => s.color === seatColor);
    if (!seat) return null;
    const text = sanitizeText(rawText, 240);
    if (!text) return null;

    const msg = this.pushChat(room, {
      senderName: seat.name,
      senderColor: seatColor,
      countryCode: seat.countryCode,
      text,
    });
    room.updatedAt = Date.now();
    return msg;
  }

  private pushChat(
    room: ServerRoom,
    partial: Omit<ChatMessage, 'id' | 'timestamp'>
  ): ChatMessage {
    const msg: ChatMessage = {
      id: crypto.randomUUID(),
      timestamp: Date.now(),
      ...partial,
    };
    room.chatMessages = [...room.chatMessages.slice(-49), msg];
    return msg;
  }

  public toSnapshot(room: ServerRoom): OnlineRoomSnapshot {
    return {
      roomCode: room.roomCode,
      gameType: room.gameType,
      isPublic: room.isPublic,
      maxPlayers: room.maxPlayers,
      hostColor: room.hostColor,
      status: room.status,
      seats: room.seats.map((s) => ({ ...s })),
      activeColors: [...room.activeColors],
      currentTurnColor: room.currentTurnColor,
      turnPhase: room.turnPhase,
      diceValue: room.diceValue,
      consecutiveSixes: room.consecutiveSixes,
      totalTurns: room.totalTurns,
      statusMessage: room.statusMessage,
      winnerColor: room.winnerColor,
      ludoPlayers: room.ludoPlayers,
      legalMoves: room.legalMoves,
      snakesPlayers: room.snakesPlayers,
      chatMessages: room.chatMessages,
    };
  }
}
