import type {
  ChatMessage,
  GameType,
  OnlineRoomSnapshot,
  PlayerColor,
  RoomSummary,
} from './types';

export type ServerEvent =
  | { type: 'lobby:list'; rooms: RoomSummary[] }
  | {
      type: 'room:joined';
      roomCode: string;
      seatColor: PlayerColor;
      playerToken: string;
      peerId: string;
      snapshot: OnlineRoomSnapshot;
    }
  | { type: 'room:state'; snapshot: OnlineRoomSnapshot }
  | { type: 'chat:message'; message: ChatMessage }
  | {
      type: 'rtc:signal';
      fromPeerId: string;
      fromName?: string;
      signalType: string;
      payload: unknown;
    }
  | { type: 'error'; message: string };

export class OnlineGameClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<(event: ServerEvent) => void>();
  private reconnectTimer: number | null = null;
  private closedManually = false;

  public connect() {
    if (typeof window === 'undefined') return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.closedManually = false;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;
    const socket = new WebSocket(url);
    this.ws = socket;

    socket.onopen = () => {
      this.send({ type: 'lobby:subscribe' });
    };

    socket.onmessage = (e) => {
      try {
        const parsed = JSON.parse(String(e.data)) as ServerEvent;
        for (const fn of this.listeners) {
          fn(parsed);
        }
      } catch {
        // ignore malformed frames
      }
    };

    socket.onclose = () => {
      this.ws = null;
      if (!this.closedManually) {
        this.reconnectTimer = window.setTimeout(() => {
          this.connect();
        }, 1500);
      }
    };
  }

  public disconnect() {
    this.closedManually = true;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
  }

  public subscribe(fn: (event: ServerEvent) => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private send(payload: Record<string, unknown>) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  public requestLobby() {
    this.send({ type: 'lobby:subscribe' });
  }

  public createRoom(params: {
    gameType: GameType;
    maxPlayers: number;
    isPublic: boolean;
    playerName: string;
    countryCode: string;
  }) {
    this.send({ type: 'room:create', ...params });
  }

  public joinRoom(params: { roomCode: string; playerName: string; countryCode: string }) {
    this.send({ type: 'room:join', ...params });
  }

  public leaveRoom() {
    this.send({ type: 'room:leave' });
  }

  public startMatch(fillBots: boolean) {
    this.send({ type: 'room:start', fillBots });
  }

  public rollDice() {
    this.send({ type: 'game:roll' });
  }

  public moveLudoToken(tokenId: number) {
    this.send({ type: 'game:move', tokenId });
  }

  public rematch() {
    this.send({ type: 'game:rematch' });
  }

  public sendChat(text: string) {
    this.send({ type: 'chat:send', text });
  }

  public sendRtcSignal(targetPeerId: string, signalType: string, payload: unknown) {
    this.send({ type: 'rtc:signal', targetPeerId, signalType, payload });
  }
}
