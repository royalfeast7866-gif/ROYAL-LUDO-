import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { RoomManager } from './src/server/roomManager';
import type { PlayerColor } from './src/game/types';

interface ClientMeta {
  ws: WebSocket;
  roomCode: string | null;
  seatColor: PlayerColor | null;
  playerToken: string | null;
  peerId: string | null;
  subscribedLobby: boolean;
}

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function bootstrap() {
  const app = express();
  app.use(express.json());

  const roomManager = new RoomManager();
  const clients = new Set<ClientMeta>();
  const botTimers = new Map<string, NodeJS.Timeout>();

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: roomManager.listPublicRooms() });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  function sendJson(ws: WebSocket, payload: unknown) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  function broadcastLobbyList() {
    const rooms = roomManager.listPublicRooms();
    for (const c of clients) {
      if (c.subscribedLobby) {
        sendJson(c.ws, { type: 'lobby:list', rooms });
      }
    }
  }

  function broadcastRoomState(roomCode: string) {
    const room = roomManager.getRoom(roomCode);
    if (!room) return;
    const snapshot = roomManager.toSnapshot(room);
    for (const c of clients) {
      if (c.roomCode === room.roomCode) {
        sendJson(c.ws, { type: 'room:state', snapshot });
      }
    }
    scheduleBotIfNeeded(room.roomCode);
  }

  function broadcastChatMessage(roomCode: string, message: unknown) {
    for (const c of clients) {
      if (c.roomCode === roomCode) {
        sendJson(c.ws, { type: 'chat:message', message });
      }
    }
  }

  function scheduleBotIfNeeded(roomCode: string) {
    const existing = botTimers.get(roomCode);
    if (existing) {
      clearTimeout(existing);
      botTimers.delete(roomCode);
    }

    const room = roomManager.getRoom(roomCode);
    if (!room || room.status !== 'playing') return;
    const turnSeat = room.seats.find((s) => s.color === room.currentTurnColor);
    if (!turnSeat || !turnSeat.isBot) return;

    const delay = room.turnPhase === 'waiting_roll' ? 700 : 520;
    const timer = setTimeout(() => {
      botTimers.delete(roomCode);
      const updated = roomManager.executeBotStep(roomCode);
      if (updated) {
        broadcastRoomState(roomCode);
      }
    }, delay);
    botTimers.set(roomCode, timer);
  }

  wss.on('connection', (ws) => {
    const meta: ClientMeta = {
      ws,
      roomCode: null,
      seatColor: null,
      playerToken: null,
      peerId: null,
      subscribedLobby: true,
    };
    clients.add(meta);

    sendJson(ws, { type: 'lobby:list', rooms: roomManager.listPublicRooms() });

    ws.on('message', (raw) => {
      let data: Record<string, unknown>;
      try {
        data = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        sendJson(ws, { type: 'error', message: 'Invalid message format.' });
        return;
      }

      const eventType = typeof data.type === 'string' ? data.type : '';

      if (eventType === 'lobby:subscribe') {
        meta.subscribedLobby = true;
        sendJson(ws, { type: 'lobby:list', rooms: roomManager.listPublicRooms() });
        return;
      }

      if (eventType === 'room:create') {
        if (meta.roomCode && meta.seatColor) {
          roomManager.leaveSeat(meta.roomCode, meta.seatColor);
          broadcastRoomState(meta.roomCode);
        }

        const created = roomManager.createRoom({
          gameType: data.gameType === 'snakes' ? 'snakes' : 'ludo',
          maxPlayers: Number(data.maxPlayers || 4),
          isPublic: data.isPublic !== false,
          playerName: String(data.playerName || 'Player 1'),
          countryCode: String(data.countryCode || 'IN'),
        });

        meta.roomCode = created.room.roomCode;
        meta.seatColor = created.seatColor;
        meta.playerToken = created.playerToken;
        meta.peerId = created.peerId;

        sendJson(ws, {
          type: 'room:joined',
          roomCode: created.room.roomCode,
          seatColor: created.seatColor,
          playerToken: created.playerToken,
          peerId: created.peerId,
          snapshot: roomManager.toSnapshot(created.room),
        });
        broadcastLobbyList();
        return;
      }

      if (eventType === 'room:join') {
        if (meta.roomCode && meta.seatColor) {
          roomManager.leaveSeat(meta.roomCode, meta.seatColor);
          broadcastRoomState(meta.roomCode);
        }

        const result = roomManager.joinRoom({
          roomCode: String(data.roomCode || ''),
          playerName: String(data.playerName || 'Player'),
          countryCode: String(data.countryCode || 'GL'),
        });

        if ('error' in result) {
          sendJson(ws, { type: 'error', message: result.error });
          return;
        }

        meta.roomCode = result.room.roomCode;
        meta.seatColor = result.seatColor;
        meta.playerToken = result.playerToken;
        meta.peerId = result.peerId;

        sendJson(ws, {
          type: 'room:joined',
          roomCode: result.room.roomCode,
          seatColor: result.seatColor,
          playerToken: result.playerToken,
          peerId: result.peerId,
          snapshot: roomManager.toSnapshot(result.room),
        });
        broadcastRoomState(result.room.roomCode);
        broadcastLobbyList();
        return;
      }

      if (eventType === 'room:leave') {
        if (meta.roomCode && meta.seatColor) {
          const oldCode = meta.roomCode;
          roomManager.leaveSeat(oldCode, meta.seatColor);
          meta.roomCode = null;
          meta.seatColor = null;
          meta.playerToken = null;
          meta.peerId = null;
          broadcastRoomState(oldCode);
          broadcastLobbyList();
        }
        return;
      }

      if (!meta.roomCode || !meta.seatColor || !meta.playerToken) {
        sendJson(ws, { type: 'error', message: 'Not connected to a room.' });
        return;
      }

      if (eventType === 'room:start') {
        const res = roomManager.startMatch(
          meta.roomCode,
          meta.playerToken,
          Boolean(data.fillBots)
        );
        if (res.error) {
          sendJson(ws, { type: 'error', message: res.error });
          return;
        }
        broadcastRoomState(meta.roomCode);
        broadcastLobbyList();
        return;
      }

      if (eventType === 'game:roll') {
        const res = roomManager.rollDice(meta.roomCode, meta.playerToken);
        if (res.error) {
          sendJson(ws, { type: 'error', message: res.error });
          return;
        }
        broadcastRoomState(meta.roomCode);
        return;
      }

      if (eventType === 'game:move') {
        const tokenId = Number(data.tokenId);
        const res = roomManager.moveLudoToken(meta.roomCode, meta.playerToken, tokenId);
        if (res.error) {
          sendJson(ws, { type: 'error', message: res.error });
          return;
        }
        broadcastRoomState(meta.roomCode);
        return;
      }

      if (eventType === 'game:rematch') {
        const res = roomManager.rematch(meta.roomCode, meta.playerToken);
        if (res.error) {
          sendJson(ws, { type: 'error', message: res.error });
          return;
        }
        broadcastRoomState(meta.roomCode);
        return;
      }

      if (eventType === 'chat:send') {
        const msg = roomManager.addChatMessage(
          meta.roomCode,
          meta.seatColor,
          String(data.text || '')
        );
        if (msg) {
          broadcastChatMessage(meta.roomCode, msg);
        }
        return;
      }

      if (eventType === 'rtc:signal') {
        const targetPeerId = typeof data.targetPeerId === 'string' ? data.targetPeerId : '';
        const signalType = typeof data.signalType === 'string' ? data.signalType : '';
        if (!targetPeerId || !signalType) return;

        for (const c of clients) {
          if (c.roomCode === meta.roomCode && c.peerId === targetPeerId) {
            sendJson(c.ws, {
              type: 'rtc:signal',
              fromPeerId: meta.peerId,
              fromName: roomManager
                .getRoom(meta.roomCode)
                ?.seats.find((s) => s.color === meta.seatColor)?.name,
              signalType,
              payload: data.payload,
            });
          }
        }
      }
    });

    ws.on('close', () => {
      clients.delete(meta);
      if (meta.roomCode && meta.seatColor) {
        const oldCode = meta.roomCode;
        roomManager.leaveSeat(oldCode, meta.seatColor);
        broadcastRoomState(oldCode);
        broadcastLobbyList();
      }
    });
  });

  if (isProduction) {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
