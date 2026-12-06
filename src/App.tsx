import { useCallback, useEffect, useRef, useState } from 'react';
import { HelpCircle, Maximize2, MessageSquare, Minimize2, Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type {
  ChatMessage,
  GameScreenState,
  GameType,
  LegalMove,
  OnlineRoomSnapshot,
  PlayerColor,
  PlayerState,
  PlayMode,
  RoomSummary,
  SeatConfig,
  SnakesPlayerState,
  TurnPhase,
} from './game/types';
import {
  applyMove,
  chooseBestBotMove,
  COLOR_META,
  createInitialSeats,
  createPlayersFromSeats,
  getHopPath,
  getLegalMoves,
  getNextActiveColor,
} from './game/ludoEngine';
import {
  applySnakeMove,
  createSnakesPlayersFromSeats,
  getNextSnakesColor,
  getSnakeHopSteps,
} from './game/snakesEngine';
import { getCountryByCode } from './game/countries';
import { OnlineGameClient } from './game/onlineClient';
import { soundEngine } from './game/sound';
import { LudoBoard } from './components/LudoBoard';
import { SnakesBoard } from './components/SnakesBoard';
import { Dice } from './components/Dice';
import { PlayerSeatCard } from './components/PlayerSeatCard';
import { TitleStage } from './components/TitleStage';
import { OnlineLobbyStage } from './components/OnlineLobbyStage';
import { ChatTalkPanel } from './components/ChatTalkPanel';
import { PauseModal, RulesModal, VictoryModal } from './components/Modals';
import { OfflineIndicator } from './components/OfflineIndicator';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export default function App() {
  const [gameType, setGameType] = useState<GameType>('ludo');
  const [playMode, setPlayMode] = useState<PlayMode>('offline');
  const [seats, setSeats] = useState<SeatConfig[]>(() => createInitialSeats('4p'));

  const [screen, setScreen] = useState<GameScreenState>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return 'playing';
    }
    return 'title';
  });

  // Offline Ludo & Saap Sidhi state
  const initialLudo = useRef(createPlayersFromSeats(createInitialSeats('4p')));
  const initialSnakes = useRef(createSnakesPlayersFromSeats(createInitialSeats('4p')));

  const [ludoPlayers, setLudoPlayers] = useState<Record<PlayerColor, PlayerState>>(
    () => initialLudo.current.players
  );
  const [snakesPlayers, setSnakesPlayers] = useState<Record<PlayerColor, SnakesPlayerState>>(
    () => initialSnakes.current.players
  );
  const [activeColors, setActiveColors] = useState<PlayerColor[]>(
    () => initialLudo.current.activeColors
  );
  const [currentTurnColor, setCurrentTurnColor] = useState<PlayerColor>('red');
  const [turnPhase, setTurnPhase] = useState<TurnPhase>('waiting_roll');
  const [diceValue, setDiceValue] = useState<number>(6);
  const [consecutiveSixes, setConsecutiveSixes] = useState<number>(0);
  const [legalMoves, setLegalMoves] = useState<LegalMove[]>([]);
  const [hoppingTokenKey, setHoppingTokenKey] = useState<string | null>(null);
  const [hoppingSnakesColor, setHoppingSnakesColor] = useState<PlayerColor | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('Crimson to roll the dice');
  const [winnerColor, setWinnerColor] = useState<PlayerColor | null>(null);
  const [totalTurns, setTotalTurns] = useState<number>(0);

  // Audio & UI state
  const [muted, setMuted] = useState<boolean>(false);
  const [showRules, setShowRules] = useState<boolean>(false);
  const [showMobileChat, setShowMobileChat] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Online multiplayer & talk state
  const [onlineName, setOnlineName] = useState<string>('Player 1');
  const [onlineCountry, setOnlineCountry] = useState<string>('IN');
  const [publicRooms, setPublicRooms] = useState<RoomSummary[]>([]);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [onlineSnapshot, setOnlineSnapshot] = useState<OnlineRoomSnapshot | null>(null);
  const [mySeatColor, setMySeatColor] = useState<PlayerColor>('red');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  // WebRTC Voice Talk state
  const [micActive, setMicActive] = useState<boolean>(false);
  const [micStatusText, setMicStatusText] = useState<string>('Text chat ready · Click Talk for voice');
  const localStreamRef = useRef<MediaStream | null>(null);
  const peerConnsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const remoteAudioRefs = useRef<Map<string, HTMLAudioElement>>(new Map());

  const onlineClientRef = useRef<OnlineGameClient | null>(null);
  const matchEpochRef = useRef<number>(1);
  const screenRef = useRef<GameScreenState>(screen);
  screenRef.current = screen;
  const playModeRef = useRef<PlayMode>(playMode);
  playModeRef.current = playMode;

  useEffect(() => {
    document.body.dataset.state = screen;
  }, [screen]);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // Ignore fullscreen denial in restricted iframes
    }
  }, []);

  const stopVoiceTalk = useCallback(() => {
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    for (const pc of peerConnsRef.current.values()) {
      pc.close();
    }
    peerConnsRef.current.clear();
    for (const audio of remoteAudioRefs.current.values()) {
      audio.srcObject = null;
      audio.remove();
    }
    remoteAudioRefs.current.clear();
    setMicActive(false);
    setMicStatusText('Text chat ready · Click Talk for voice');
  }, []);

  const createPeerConnection = useCallback(
    (targetPeerId: string, initiator: boolean) => {
      const existing = peerConnsRef.current.get(targetPeerId);
      if (existing) return existing;

      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      });
      peerConnsRef.current.set(targetPeerId, pc);

      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          pc.addTrack(track, localStreamRef.current);
        }
      }

      pc.onicecandidate = (e) => {
        if (e.candidate) {
          onlineClientRef.current?.sendRtcSignal(targetPeerId, 'ice', e.candidate);
        }
      };

      pc.ontrack = (e) => {
        const [stream] = e.streams;
        if (!stream) return;
        let audio = remoteAudioRefs.current.get(targetPeerId);
        if (!audio) {
          audio = document.createElement('audio');
          audio.autoplay = true;
          remoteAudioRefs.current.set(targetPeerId, audio);
        }
        audio.srcObject = stream;
      };

      if (initiator) {
        pc.createOffer()
          .then((offer) => pc.setLocalDescription(offer).then(() => offer))
          .then((offer) => {
            onlineClientRef.current?.sendRtcSignal(targetPeerId, 'offer', offer);
          })
          .catch(() => {});
      }

      return pc;
    },
    []
  );

  const toggleMic = useCallback(async () => {
    if (micActive) {
      stopVoiceTalk();
      return;
    }
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setMicStatusText('Voice mic unavailable on this browser — use chat');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      localStreamRef.current = stream;
      setMicActive(true);
      setMicStatusText('Voice live with room players');

      // Initiate offers to other connected peers in the room
      if (onlineSnapshot) {
        for (const seat of onlineSnapshot.seats) {
          if (
            seat.occupied &&
            !seat.isBot &&
            seat.connected &&
            seat.peerId &&
            seat.color !== mySeatColor
          ) {
            createPeerConnection(seat.peerId, true);
          }
        }
      }
    } catch {
      setMicActive(false);
      setMicStatusText('Microphone permission unavailable — use room chat');
    }
  }, [createPeerConnection, micActive, mySeatColor, onlineSnapshot, stopVoiceTalk]);

  // Connect WebSocket client on mount for live lobby & online rooms
  useEffect(() => {
    const client = new OnlineGameClient();
    onlineClientRef.current = client;
    client.connect();

    const unsubscribe = client.subscribe(async (event) => {
      if (event.type === 'lobby:list') {
        setPublicRooms(event.rooms);
        return;
      }

      if (event.type === 'error') {
        setOnlineError(event.message);
        return;
      }

      if (event.type === 'room:joined') {
        setOnlineError(null);
        setPlayMode('online');
        setGameType(event.snapshot.gameType);
        setMySeatColor(event.seatColor);
        setOnlineSnapshot(event.snapshot);
        setChatMessages(event.snapshot.chatMessages);
        setScreen(event.snapshot.status === 'waiting' ? 'lobby' : 'playing');
        return;
      }

      if (event.type === 'room:state') {
        const snap = event.snapshot;
        setOnlineSnapshot(snap);
        setChatMessages(snap.chatMessages);
        setGameType(snap.gameType);
        setActiveColors(snap.activeColors);
        setCurrentTurnColor(snap.currentTurnColor);
        setTurnPhase(snap.turnPhase);
        setDiceValue(snap.diceValue);
        setTotalTurns(snap.totalTurns);
        setStatusMessage(snap.statusMessage);
        setLegalMoves(snap.legalMoves);

        if (snap.ludoPlayers) setLudoPlayers(snap.ludoPlayers);
        if (snap.snakesPlayers) setSnakesPlayers(snap.snakesPlayers);

        if (snap.status === 'waiting') {
          setScreen('lobby');
        } else if (snap.status === 'playing') {
          setWinnerColor(null);
          setScreen('playing');
        } else if (snap.status === 'finished' && snap.winnerColor) {
          setWinnerColor(snap.winnerColor);
          soundEngine.playVictory();
          setScreen('gameover');
        }
        return;
      }

      if (event.type === 'chat:message') {
        setChatMessages((prev) => [...prev.slice(-49), event.message]);
        if (event.message.senderColor !== 'system') {
          soundEngine.playChatPing();
        }
        return;
      }

      if (event.type === 'rtc:signal') {
        const pc = createPeerConnection(event.fromPeerId, false);
        if (event.signalType === 'offer') {
          await pc.setRemoteDescription(
            new RTCSessionDescription(event.payload as RTCSessionDescriptionInit)
          );
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          client.sendRtcSignal(event.fromPeerId, 'answer', answer);
        } else if (event.signalType === 'answer') {
          await pc.setRemoteDescription(
            new RTCSessionDescription(event.payload as RTCSessionDescriptionInit)
          );
        } else if (event.signalType === 'ice') {
          await pc.addIceCandidate(
            new RTCIceCandidate(event.payload as RTCIceCandidateInit)
          );
        }
      }
    });

    return () => {
      unsubscribe();
      stopVoiceTalk();
      client.disconnect();
    };
  }, [createPeerConnection, stopVoiceTalk]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  const startOfflineMatch = useCallback(
    (customSeats?: SeatConfig[], customGame?: GameType) => {
      matchEpochRef.current += 1;
      const targetSeats = customSeats ?? seats;
      const targetGame = customGame ?? gameType;
      setPlayMode('offline');

      if (targetGame === 'ludo') {
        const { players: freshPlayers, activeColors: freshActive } =
          createPlayersFromSeats(targetSeats);
        const firstColor = freshActive[0] ?? 'red';
        setLudoPlayers(freshPlayers);
        setActiveColors(freshActive);
        setCurrentTurnColor(firstColor);
        setStatusMessage(`${freshPlayers[firstColor].name} to roll`);
      } else {
        const { players: freshPlayers, activeColors: freshActive } =
          createSnakesPlayersFromSeats(targetSeats);
        const firstColor = freshActive[0] ?? 'red';
        setSnakesPlayers(freshPlayers);
        setActiveColors(freshActive);
        setCurrentTurnColor(firstColor);
        setStatusMessage(`${freshPlayers[firstColor].name} to roll (1 opens)`);
      }

      setTurnPhase('waiting_roll');
      setDiceValue(6);
      setConsecutiveSixes(0);
      setLegalMoves([]);
      setHoppingTokenKey(null);
      setHoppingSnakesColor(null);
      setWinnerColor(null);
      setTotalTurns(0);
      setShowRules(false);
      setScreen('playing');
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    },
    [gameType, seats]
  );

  const handleApplyPreset = useCallback((preset: '2p' | '3p' | '4p') => {
    setSeats(createInitialSeats(preset));
  }, []);

  const handleUpdateSeat = useCallback((color: PlayerColor, patch: Partial<SeatConfig>) => {
    setSeats((prev) => prev.map((s) => (s.color === color ? { ...s, ...patch } : s)));
  }, []);

  const executeOfflineLudoMove = useCallback(
    async (
      actingColor: PlayerColor,
      tokenId: number,
      rolledValue: number,
      currentPlayers: Record<PlayerColor, PlayerState>,
      currentActiveColors: PlayerColor[],
      epoch: number
    ) => {
      setTurnPhase('animating_move');
      setLegalMoves([]);

      const outcome = applyMove(
        actingColor,
        tokenId,
        rolledValue,
        currentPlayers,
        currentActiveColors
      );

      const hops = getHopPath(outcome.fromProgress, outcome.toProgress);
      const tokenKey = `${actingColor}-${tokenId}`;

      if (outcome.fromProgress < 0 && outcome.toProgress === 0) {
        soundEngine.playDeploy();
      }

      for (let i = 0; i < hops.length; i++) {
        if (matchEpochRef.current !== epoch) return;
        const stepProgress = hops[i];
        setHoppingTokenKey(tokenKey);
        setLudoPlayers((prev) => {
          const updated = { ...prev };
          updated[actingColor] = {
            ...prev[actingColor],
            tokens: prev[actingColor].tokens.map((t) =>
              t.id === tokenId ? { ...t, progress: stepProgress } : t
            ),
          };
          return updated;
        });
        if (outcome.fromProgress >= 0) {
          soundEngine.playHop(i);
        }
        await sleep(105);
      }

      if (matchEpochRef.current !== epoch) return;
      setHoppingTokenKey(null);
      setLudoPlayers(outcome.players);
      setStatusMessage(outcome.statusMessage);

      if (outcome.capturedTokens.length > 0) {
        soundEngine.playCapture();
      } else if (outcome.reachedHome && !outcome.playerFinishedAll) {
        soundEngine.playHomeFinish();
      }

      if (outcome.winnerColor) {
        soundEngine.playVictory();
        setWinnerColor(outcome.winnerColor);
        setTurnPhase('turn_ended');
        setScreen('gameover');
        return;
      }

      await sleep(220);
      if (matchEpochRef.current !== epoch) return;

      if (!outcome.grantBonusTurn) {
        setConsecutiveSixes(0);
      }
      setCurrentTurnColor(outcome.nextTurnColor);
      setTurnPhase('waiting_roll');
    },
    []
  );

  const executeOfflineSnakesMove = useCallback(
    async (
      actingColor: PlayerColor,
      rolledValue: number,
      currentPlayers: Record<PlayerColor, SnakesPlayerState>,
      currentActiveColors: PlayerColor[],
      prevSixes: number,
      epoch: number
    ) => {
      setTurnPhase('animating_move');
      const outcome = applySnakeMove(
        actingColor,
        rolledValue,
        currentPlayers,
        currentActiveColors,
        prevSixes
      );

      if (!outcome.overshot) {
        const steps = getSnakeHopSteps(
          outcome.fromPosition,
          outcome.landedPosition,
          outcome.finalPosition
        );
        const justOpened = outcome.fromPosition === 0 && outcome.finalPosition === 1;
        for (let i = 0; i < steps.length; i++) {
          if (matchEpochRef.current !== epoch) return;
          const sq = steps[i];
          const isPortalStep =
            outcome.portalTriggered && i === steps.length - 1 && sq === outcome.finalPosition;
          setHoppingSnakesColor(actingColor);
          setSnakesPlayers((prev) => ({
            ...prev,
            [actingColor]: { ...prev[actingColor], position: sq },
          }));

          if (justOpened) {
            soundEngine.playDeploy();
            await sleep(170);
          } else if (isPortalStep && outcome.portalTriggered?.type === 'ladder') {
            soundEngine.playLadderClimb();
            await sleep(260);
          } else if (isPortalStep && outcome.portalTriggered?.type === 'snake') {
            soundEngine.playSnakeSlide();
            await sleep(280);
          } else {
            soundEngine.playHop(i);
            await sleep(110);
          }
        }
      }

      if (matchEpochRef.current !== epoch) return;
      setHoppingSnakesColor(null);
      setSnakesPlayers(outcome.players);
      setStatusMessage(outcome.statusMessage);

      if (outcome.winnerColor) {
        soundEngine.playVictory();
        setWinnerColor(outcome.winnerColor);
        setTurnPhase('turn_ended');
        setScreen('gameover');
        return;
      }

      const stayedClosed = outcome.fromPosition === 0 && outcome.finalPosition === 0;
      await sleep(stayedClosed || outcome.overshot ? 450 : 220);
      if (matchEpochRef.current !== epoch) return;

      if (!outcome.grantBonusTurn) {
        setConsecutiveSixes(0);
      }
      setCurrentTurnColor(outcome.nextTurnColor);
      setTurnPhase('waiting_roll');
    },
    []
  );

  const performDiceRoll = useCallback(async () => {
    if (screenRef.current !== 'playing') return;

    if (playModeRef.current === 'online') {
      if (turnPhase !== 'waiting_roll' || currentTurnColor !== mySeatColor) return;
      soundEngine.playDiceRoll();
      onlineClientRef.current?.rollDice();
      return;
    }

    if (turnPhase !== 'waiting_roll') return;
    const epoch = matchEpochRef.current;
    const actingColor = currentTurnColor;

    setTurnPhase('rolling');
    soundEngine.playDiceRoll();

    for (let i = 0; i < 4; i++) {
      if (matchEpochRef.current !== epoch) return;
      setDiceValue(Math.floor(Math.random() * 6) + 1);
      await sleep(75);
    }
    if (matchEpochRef.current !== epoch) return;

    const finalRoll = Math.floor(Math.random() * 6) + 1;
    setDiceValue(finalRoll);
    soundEngine.playDiceLand(finalRoll);

    const nextSixCount = finalRoll === 6 ? consecutiveSixes + 1 : 0;
    setConsecutiveSixes(nextSixCount);
    setTotalTurns((t) => t + 1);

    if (gameType === 'snakes') {
      if (nextSixCount >= 3) {
        const actor = snakesPlayers[actingColor];
        setStatusMessage(`${actor.name} rolled three 6s — turn passed!`);
        setTurnPhase('turn_ended');
        await sleep(800);
        if (matchEpochRef.current !== epoch) return;
        const nextColor = getNextSnakesColor(actingColor, activeColors);
        setConsecutiveSixes(0);
        setCurrentTurnColor(nextColor);
        setTurnPhase('waiting_roll');
        setStatusMessage(`${snakesPlayers[nextColor].name} to roll`);
        return;
      }

      await executeOfflineSnakesMove(
        actingColor,
        finalRoll,
        snakesPlayers,
        activeColors,
        consecutiveSixes,
        epoch
      );
      return;
    }

    // Offline Ludo
    const updatedPlayers: Record<PlayerColor, PlayerState> = {
      ...ludoPlayers,
      [actingColor]: {
        ...ludoPlayers[actingColor],
        stats: {
          ...ludoPlayers[actingColor].stats,
          turnsTaken: ludoPlayers[actingColor].stats.turnsTaken + 1,
          sixesRolled:
            ludoPlayers[actingColor].stats.sixesRolled + (finalRoll === 6 ? 1 : 0),
        },
      },
    };
    setLudoPlayers(updatedPlayers);

    if (nextSixCount >= 3) {
      setStatusMessage(`${updatedPlayers[actingColor].name} rolled three 6s — turn forfeited!`);
      setTurnPhase('turn_ended');
      await sleep(850);
      if (matchEpochRef.current !== epoch) return;
      const nextColor = getNextActiveColor(actingColor, activeColors, updatedPlayers);
      setConsecutiveSixes(0);
      setCurrentTurnColor(nextColor);
      setTurnPhase('waiting_roll');
      setStatusMessage(`${updatedPlayers[nextColor].name} to roll`);
      return;
    }

    const moves = getLegalMoves(actingColor, finalRoll, updatedPlayers, activeColors);
    if (moves.length === 0) {
      setStatusMessage(`${updatedPlayers[actingColor].name} rolled ${finalRoll} — no legal moves`);
      setTurnPhase('turn_ended');
      await sleep(700);
      if (matchEpochRef.current !== epoch) return;
      const nextColor = getNextActiveColor(actingColor, activeColors, updatedPlayers);
      setConsecutiveSixes(0);
      setCurrentTurnColor(nextColor);
      setTurnPhase('waiting_roll');
      setStatusMessage(`${updatedPlayers[nextColor].name} to roll`);
      return;
    }

    const actingPlayer = updatedPlayers[actingColor];

    if (actingPlayer.control === 'bot') {
      setLegalMoves(moves);
      setStatusMessage(`${actingPlayer.name} rolled ${finalRoll}`);
      await sleep(420);
      if (matchEpochRef.current !== epoch) return;
      const chosen = chooseBestBotMove(actingColor, finalRoll, updatedPlayers, activeColors);
      if (chosen) {
        await executeOfflineLudoMove(
          actingColor,
          chosen.tokenId,
          finalRoll,
          updatedPlayers,
          activeColors,
          epoch
        );
      }
      return;
    }

    setLegalMoves(moves);
    setTurnPhase('selecting_token');
    setStatusMessage(
      moves.length === 1
        ? `${actingPlayer.name} rolled ${finalRoll} — click token ${moves[0].tokenId + 1} (or press ${moves[0].tokenId + 1})`
        : `${actingPlayer.name} rolled ${finalRoll} — choose a token`
    );
  }, [
    activeColors,
    consecutiveSixes,
    currentTurnColor,
    executeOfflineLudoMove,
    executeOfflineSnakesMove,
    gameType,
    ludoPlayers,
    mySeatColor,
    snakesPlayers,
    turnPhase,
  ]);

  const handleHumanSelectToken = useCallback(
    (tokenId: number) => {
      if (screenRef.current !== 'playing' || turnPhase !== 'selecting_token') return;

      if (playModeRef.current === 'online') {
        if (currentTurnColor !== mySeatColor) return;
        soundEngine.playHop(0);
        onlineClientRef.current?.moveLudoToken(tokenId);
        return;
      }

      if (ludoPlayers[currentTurnColor].control !== 'human') return;
      if (!legalMoves.some((m) => m.tokenId === tokenId)) return;
      executeOfflineLudoMove(
        currentTurnColor,
        tokenId,
        diceValue,
        ludoPlayers,
        activeColors,
        matchEpochRef.current
      );
    },
    [
      activeColors,
      currentTurnColor,
      diceValue,
      executeOfflineLudoMove,
      legalMoves,
      ludoPlayers,
      mySeatColor,
      turnPhase,
    ]
  );

  // Offline Bot Turn Trigger
  useEffect(() => {
    if (playMode !== 'offline' || screen !== 'playing' || turnPhase !== 'waiting_roll') return;
    const activeBot =
      gameType === 'ludo'
        ? ludoPlayers[currentTurnColor]?.control === 'bot'
        : snakesPlayers[currentTurnColor]?.control === 'bot';
    if (!activeBot) return;

    const timer = window.setTimeout(() => {
      performDiceRoll();
    }, 520);
    return () => window.clearTimeout(timer);
  }, [currentTurnColor, gameType, ludoPlayers, performDiceRoll, playMode, screen, snakesPlayers, turnPhase]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement instanceof HTMLInputElement ||
        document.activeElement instanceof HTMLTextAreaElement ||
        document.activeElement instanceof HTMLSelectElement
      ) {
        return;
      }

      if (screen === 'title' && playMode === 'offline') {
        if ((e.key === 'Enter' || e.key === ' ') && !showRules) {
          e.preventDefault();
          startOfflineMatch();
        }
        return;
      }

      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        toggleMute();
        return;
      }

      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        if (showRules) {
          setShowRules(false);
          return;
        }
        if (screen === 'playing') {
          e.preventDefault();
          setScreen('paused');
        } else if (screen === 'paused') {
          e.preventDefault();
          setScreen('playing');
        }
        return;
      }

      if (screen !== 'playing' || showRules) return;

      if ((e.key === 'r' || e.key === 'R') && playMode === 'offline') {
        e.preventDefault();
        startOfflineMatch();
        return;
      }

      const isHumanTurn =
        playMode === 'online'
          ? currentTurnColor === mySeatColor
          : gameType === 'ludo'
          ? ludoPlayers[currentTurnColor]?.control === 'human'
          : snakesPlayers[currentTurnColor]?.control === 'human';

      if (!isHumanTurn) return;

      if (e.key === ' ' || e.key === 'Enter') {
        if (turnPhase === 'waiting_roll') {
          e.preventDefault();
          performDiceRoll();
        } else if (
          gameType === 'ludo' &&
          turnPhase === 'selecting_token' &&
          legalMoves.length === 1
        ) {
          e.preventDefault();
          handleHumanSelectToken(legalMoves[0].tokenId);
        }
      } else if (
        gameType === 'ludo' &&
        turnPhase === 'selecting_token' &&
        ['1', '2', '3', '4'].includes(e.key)
      ) {
        const idx = Number(e.key) - 1;
        if (legalMoves.some((m) => m.tokenId === idx)) {
          e.preventDefault();
          handleHumanSelectToken(idx);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    currentTurnColor,
    gameType,
    handleHumanSelectToken,
    legalMoves,
    ludoPlayers,
    mySeatColor,
    performDiceRoll,
    playMode,
    screen,
    showRules,
    snakesPlayers,
    startOfflineMatch,
    toggleMute,
    turnPhase,
  ]);

  const leaveToTitle = useCallback(() => {
    matchEpochRef.current += 1;
    if (playModeRef.current === 'online') {
      onlineClientRef.current?.leaveRoom();
      stopVoiceTalk();
      setOnlineSnapshot(null);
    }
    setScreen('title');
  }, [stopVoiceTalk]);

  if (screen === 'title') {
    return (
      <>
        <TitleStage
          gameType={gameType}
          playMode={playMode}
          seats={seats}
          onlineName={onlineName}
          onlineCountry={onlineCountry}
          publicRooms={publicRooms}
          onlineError={onlineError}
          onChangeGameType={setGameType}
          onChangePlayMode={(mode) => {
            setPlayMode(mode);
            setOnlineError(null);
            if (mode === 'online') {
              onlineClientRef.current?.requestLobby();
            }
          }}
          onApplyPreset={handleApplyPreset}
          onUpdateSeat={handleUpdateSeat}
          onStartOfflineMatch={() => startOfflineMatch()}
          onChangeOnlineProfile={(patch) => {
            if (patch.name !== undefined) setOnlineName(patch.name);
            if (patch.countryCode !== undefined) setOnlineCountry(patch.countryCode);
          }}
          onCreateOnlineRoom={({ maxPlayers, isPublic }) => {
            setOnlineError(null);
            onlineClientRef.current?.createRoom({
              gameType,
              maxPlayers,
              isPublic,
              playerName: onlineName.trim() || 'Player 1',
              countryCode: onlineCountry,
            });
          }}
          onJoinOnlineRoom={(roomCode) => {
            setOnlineError(null);
            onlineClientRef.current?.joinRoom({
              roomCode,
              playerName: onlineName.trim() || 'Guest',
              countryCode: onlineCountry,
            });
          }}
          onRefreshLobby={() => onlineClientRef.current?.requestLobby()}
          onOpenRules={() => setShowRules(true)}
        />
        {showRules && <RulesModal gameType={gameType} onClose={() => setShowRules(false)} />}
        <OfflineIndicator />
      </>
    );
  }

  if (screen === 'lobby' && onlineSnapshot) {
    return (
      <>
        <OnlineLobbyStage
          snapshot={onlineSnapshot}
          mySeatColor={mySeatColor}
          messages={chatMessages}
          micActive={micActive}
          micStatusText={micStatusText}
          errorBanner={onlineError}
          onToggleMic={toggleMic}
          onSendChat={(text) => onlineClientRef.current?.sendChat(text)}
          onStartMatch={(fillBots) => onlineClientRef.current?.startMatch(fillBots)}
          onLeaveRoom={leaveToTitle}
        />
        <OfflineIndicator />
      </>
    );
  }

  const activePlayersMap = gameType === 'ludo' ? ludoPlayers : snakesPlayers;
  const activePlayer = activePlayersMap[currentTurnColor];
  const isHumanActive =
    playMode === 'online'
      ? currentTurnColor === mySeatColor
      : activePlayer?.control === 'human';

  const canRollDice = screen === 'playing' && turnPhase === 'waiting_roll' && isHumanActive;
  const canSelectToken =
    gameType === 'ludo' &&
    screen === 'playing' &&
    turnPhase === 'selecting_token' &&
    isHumanActive;

  const activeMeta = COLOR_META[currentTurnColor];
  const activeCountry = getCountryByCode(activePlayer?.countryCode);
  const isOnlineHost =
    playMode === 'online' && onlineSnapshot?.hostColor === mySeatColor;

  const getSeatTurnLabel = (color: PlayerColor) => {
    if (color !== currentTurnColor) return 'Waiting';
    const p = activePlayersMap[color];
    const needsOneToOpen =
      gameType === 'snakes' &&
      turnPhase === 'waiting_roll' &&
      snakesPlayers[color]?.position === 0;
    if (playMode === 'online') {
      if (color !== mySeatColor) {
        return p.control === 'bot' ? 'Bot Moving' : `${p.name}'s Turn`;
      }
      if (turnPhase === 'waiting_roll') return needsOneToOpen ? 'Roll 1 to Open' : 'Your Turn';
      if (turnPhase === 'selecting_token') return `Rolled ${diceValue} · Pick Token`;
      return 'Moving...';
    }
    if (p.control === 'bot') {
      return turnPhase === 'rolling' ? 'Rolling...' : 'Bot Moving';
    }
    if (turnPhase === 'waiting_roll') return needsOneToOpen ? 'Roll 1 to Open' : 'Your Turn';
    if (turnPhase === 'rolling') return 'Rolling...';
    if (turnPhase === 'selecting_token') return `Rolled ${diceValue} · Pick Token`;
    return 'Moving...';
  };

  return (
    <div className="min-h-screen w-full flex flex-col bg-[radial-gradient(ellipse_at_top,#174030_0%,#0B2219_65%,#07150F_100%)] text-[#FAF6EE]">
      {/* Compact Game Shell Utility Bar */}
      <header className="w-full max-w-[1340px] mx-auto px-4 pt-3 pb-2 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            aria-hidden="true"
            className="w-3.5 h-3.5 rounded-full border border-white/60 shrink-0"
            style={{ backgroundColor: activeMeta.primary }}
          />
          <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#FAF6EE] whitespace-nowrap">
            {gameType === 'ludo' ? 'Royal Ludo' : 'Saap Sidhi'}
          </span>
          {playMode === 'online' && onlineSnapshot && (
            <span className="font-mono-num text-xs text-amber-300/90 whitespace-nowrap">
              · Room {onlineSnapshot.roomCode}
            </span>
          )}
          <span aria-hidden="true" className="text-emerald-100/30 hidden sm:inline">
            ·
          </span>
          <span
            data-testid="turn-status"
            className="text-xs sm:text-sm text-emerald-100/80 truncate hidden sm:inline"
          >
            {statusMessage}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {playMode === 'online' && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setShowMobileChat((prev) => !prev);
              }}
              aria-label="Toggle table chat"
              className="lg:hidden w-9 h-9 rounded-lg flex items-center justify-center bg-[#123024] hover:bg-[#194232] border border-white/12 text-amber-300 transition-colors cursor-pointer"
            >
              <MessageSquare className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              toggleMute();
            }}
            aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            title="Sound (M)"
            className="w-9 h-9 rounded-lg flex items-center justify-center bg-[#123024] hover:bg-[#194232] border border-white/12 text-emerald-100 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              setShowRules(true);
            }}
            aria-label="Game rules"
            title="Rules"
            className="w-9 h-9 rounded-lg flex items-center justify-center bg-[#123024] hover:bg-[#194232] border border-white/12 text-emerald-100 transition-colors cursor-pointer"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
          {playMode === 'offline' && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                startOfflineMatch();
              }}
              aria-label="Restart match"
              title="Restart (R)"
              className="w-9 h-9 rounded-lg flex items-center justify-center bg-[#123024] hover:bg-[#194232] border border-white/12 text-emerald-100 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
          {typeof document !== 'undefined' && document.fullscreenEnabled && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                toggleFullscreen();
              }}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen mode'}
              title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen mode'}
              className="w-9 h-9 rounded-lg flex items-center justify-center bg-[#123024] hover:bg-[#194232] border border-white/12 text-emerald-100 transition-colors cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              setScreen('paused');
            }}
            aria-label="Pause match"
            title="Pause (P)"
            className="w-9 h-9 rounded-lg flex items-center justify-center bg-[#123024] hover:bg-[#194232] border border-white/12 text-emerald-100 transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Arena Layout */}
      <main className="flex-1 w-full max-w-[1340px] mx-auto px-3 sm:px-6 pb-4 flex flex-col lg:grid lg:grid-cols-[252px_minmax(0,1fr)_286px] gap-3 sm:gap-5 items-center lg:items-stretch justify-center">
        {/* Mobile Compact Seats Row */}
        <div className="w-full max-w-[660px] grid grid-cols-2 gap-2 lg:hidden">
          {activeColors.map((color) => (
            <PlayerSeatCard
              key={color}
              gameType={gameType}
              player={activePlayersMap[color]}
              isActive
              isTurn={color === currentTurnColor}
              turnLabel={getSeatTurnLabel(color)}
              compact
            />
          ))}
        </div>

        {/* Desktop Left Column: Red & Blue Seats + Match Feed */}
        <aside className="hidden lg:flex flex-col justify-between gap-4 py-2">
          <PlayerSeatCard
            gameType={gameType}
            player={activePlayersMap.red}
            isActive={activeColors.includes('red')}
            isTurn={currentTurnColor === 'red'}
            turnLabel={getSeatTurnLabel('red')}
          />

          <div className="rounded-xl border border-white/10 bg-[#0E251C]/85 p-4 flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs text-emerald-100/60">
              <span>Turn Counter</span>
              <span className="font-mono-num text-[#FAF6EE] font-semibold">
                {totalTurns}
              </span>
            </div>
            <p className="text-sm text-[#FAF6EE] leading-snug min-h-[2.5rem]">
              {statusMessage}
            </p>
            <p className="text-xs text-emerald-100/50 pt-1 border-t border-white/10">
              {gameType === 'ludo'
                ? 'Space to roll · Keys 1–4 move'
                : 'Space to roll · 1 to open · Exact 100 wins'}
            </p>
          </div>

          <PlayerSeatCard
            gameType={gameType}
            player={activePlayersMap.blue}
            isActive={activeColors.includes('blue')}
            isTurn={currentTurnColor === 'blue'}
            turnLabel={getSeatTurnLabel('blue')}
          />
        </aside>

        {/* Center Board Zone */}
        <section className="w-full flex items-center justify-center">
          {gameType === 'ludo' ? (
            <LudoBoard
              players={ludoPlayers}
              activeColors={activeColors}
              currentTurnColor={currentTurnColor}
              legalMoves={legalMoves}
              canSelectToken={canSelectToken}
              hoppingTokenKey={hoppingTokenKey}
              onSelectToken={handleHumanSelectToken}
            />
          ) : (
            <SnakesBoard
              players={snakesPlayers}
              activeColors={activeColors}
              currentTurnColor={currentTurnColor}
              hoppingColor={hoppingSnakesColor}
            />
          )}
        </section>

        {/* Desktop Right Column / Mobile Bottom Dock */}
        <aside className="w-full max-w-[660px] lg:max-w-none flex flex-col justify-between gap-3 lg:py-2">
          <div className="hidden lg:block">
            <PlayerSeatCard
              gameType={gameType}
              player={activePlayersMap.green}
              isActive={activeColors.includes('green')}
              isTurn={currentTurnColor === 'green'}
              turnLabel={getSeatTurnLabel('green')}
            />
          </div>

          {/* Unified Dice & Action Dock */}
          <div
            data-testid="dice-dock"
            className="rounded-2xl border border-[#C8A158]/35 bg-[#10291F] p-4 shadow-xl flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs text-emerald-100/65">Active Turn</div>
                <div className="text-base font-bold text-[#FAF6EE] flex items-center gap-2 truncate">
                  <span aria-hidden="true">{activeCountry.flag}</span>
                  <span className="truncate">{activePlayer.name}</span>
                </div>
                <div className="text-xs text-amber-300 mt-0.5 font-medium">
                  {getSeatTurnLabel(currentTurnColor)}
                </div>
              </div>

              <Dice
                value={diceValue}
                rolling={turnPhase === 'rolling'}
                canRoll={canRollDice}
                activeColor={currentTurnColor}
                onRoll={performDiceRoll}
              />
            </div>

            {canRollDice && (
              <button
                type="button"
                onClick={performDiceRoll}
                className="w-full py-2.5 px-4 rounded-xl font-semibold text-sm text-[#1A120B] bg-[#E2B866] hover:bg-[#ECC77D] active:scale-[0.99] transition-all cursor-pointer"
              >
                Roll Dice
              </button>
            )}

            {canSelectToken && (
              <div className="flex flex-col gap-1.5">
                <span className="text-xs text-emerald-100/70">
                  Select a highlighted token on the board:
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {legalMoves.map((move) => (
                    <button
                      key={move.tokenId}
                      type="button"
                      onClick={() => handleHumanSelectToken(move.tokenId)}
                      className="py-1.5 px-2.5 rounded-lg text-xs font-semibold text-[#FAF6EE] bg-[#183C2D] hover:bg-[#235440] border border-[#E2B866]/45 transition-colors cursor-pointer text-left truncate"
                    >
                      Token {move.tokenId + 1}
                      {move.isDeploy
                        ? ' · Deploy'
                        : move.captures.length > 0
                        ? ' · Capture!'
                        : move.isHomeFinish
                        ? ' · Home!'
                        : ''}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!canRollDice && !canSelectToken && (
              <div className="text-xs text-emerald-100/75 py-0.5 lg:hidden">
                {statusMessage}
              </div>
            )}
          </div>

          {/* Live Room Chat & Talk (Online Mode) */}
          {playMode === 'online' && (
            <div className={`${showMobileChat ? 'block' : 'hidden lg:block'}`}>
              <ChatTalkPanel
                messages={chatMessages}
                onSendMessage={(text) => onlineClientRef.current?.sendChat(text)}
                micActive={micActive}
                micStatusText={micStatusText}
                onToggleMic={toggleMic}
              />
            </div>
          )}

          <div className="hidden lg:block">
            <PlayerSeatCard
              gameType={gameType}
              player={activePlayersMap.yellow}
              isActive={activeColors.includes('yellow')}
              isTurn={currentTurnColor === 'yellow'}
              turnLabel={getSeatTurnLabel('yellow')}
            />
          </div>
        </aside>
      </main>

      {screen === 'paused' && (
        <PauseModal
          isOnline={playMode === 'online'}
          onResume={() => setScreen('playing')}
          onRestart={() => startOfflineMatch()}
          onBackToTitle={leaveToTitle}
        />
      )}

      {showRules && <RulesModal gameType={gameType} onClose={() => setShowRules(false)} />}

      {screen === 'gameover' && winnerColor && (
        <VictoryModal
          gameType={gameType}
          winnerColor={winnerColor}
          ludoPlayers={ludoPlayers}
          snakesPlayers={snakesPlayers}
          activeColors={activeColors}
          totalTurns={totalTurns}
          isOnline={playMode === 'online'}
          isHost={isOnlineHost}
          onPlayAgain={() => {
            if (playMode === 'online') {
              onlineClientRef.current?.rematch();
            } else {
              startOfflineMatch();
            }
          }}
          onBackToTitle={leaveToTitle}
        />
      )}
      <OfflineIndicator />
    </div>
  );
}
