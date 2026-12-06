import { useMemo, useState } from 'react';
import { Globe, Monitor } from 'lucide-react';
import type {
  GameType,
  PlayerColor,
  PlayMode,
  RoomSummary,
  SeatConfig,
  SeatControl,
} from '../game/types';
import { COLOR_META, createPlayersFromSeats, PLAYER_ORDER } from '../game/ludoEngine';
import { createSnakesPlayersFromSeats } from '../game/snakesEngine';
import { COUNTRIES, getCountryByCode } from '../game/countries';
import { LudoBoard } from './LudoBoard';
import { SnakesBoard } from './SnakesBoard';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleStageProps {
  gameType: GameType;
  playMode: PlayMode;
  seats: SeatConfig[];
  onlineName: string;
  onlineCountry: string;
  publicRooms: RoomSummary[];
  onlineError: string | null;
  onChangeGameType: (game: GameType) => void;
  onChangePlayMode: (mode: PlayMode) => void;
  onApplyPreset: (preset: '2p' | '3p' | '4p') => void;
  onUpdateSeat: (color: PlayerColor, patch: Partial<SeatConfig>) => void;
  onStartOfflineMatch: () => void;
  onChangeOnlineProfile: (patch: { name?: string; countryCode?: string }) => void;
  onCreateOnlineRoom: (params: { maxPlayers: number; isPublic: boolean }) => void;
  onJoinOnlineRoom: (roomCode: string) => void;
  onRefreshLobby: () => void;
  onOpenRules: () => void;
}

export function TitleStage({
  gameType,
  playMode,
  seats,
  onlineName,
  onlineCountry,
  publicRooms,
  onlineError,
  onChangeGameType,
  onChangePlayMode,
  onApplyPreset,
  onUpdateSeat,
  onStartOfflineMatch,
  onChangeOnlineProfile,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onRefreshLobby,
  onOpenRules,
}: TitleStageProps) {
  const [joinCode, setJoinCode] = useState('');
  const [onlineMaxPlayers, setOnlineMaxPlayers] = useState(4);
  const [isPublicRoom, setIsPublicRoom] = useState(true);

  const activeSeatCount = seats.filter((s) => s.control !== 'off').length;

  const ludoPreview = useMemo(() => {
    const base = createPlayersFromSeats(seats);
    base.players.red.tokens[0].progress = 4;
    base.players.red.tokens[1].progress = 14;
    base.players.green.tokens[0].progress = 8;
    base.players.yellow.tokens[0].progress = 12;
    base.players.yellow.tokens[1].progress = 52;
    base.players.blue.tokens[0].progress = 6;
    return base;
  }, [seats]);

  const snakesPreview = useMemo(() => {
    const base = createSnakesPlayersFromSeats(seats);
    base.players.red.position = 25;
    base.players.green.position = 46;
    base.players.yellow.position = 63;
    base.players.blue.position = 81;
    return base;
  }, [seats]);

  const currentPreset =
    activeSeatCount === 2 &&
    seats.find((s) => s.color === 'green')?.control === 'off' &&
    seats.find((s) => s.color === 'blue')?.control === 'off'
      ? '2p'
      : activeSeatCount === 3 && seats.find((s) => s.color === 'blue')?.control === 'off'
      ? '3p'
      : activeSeatCount === 4
      ? '4p'
      : null;

  return (
    <main className="min-h-screen w-full flex flex-col justify-center px-4 py-6 sm:px-8 lg:px-12 bg-[radial-gradient(ellipse_at_top,#174030_0%,#0B2219_65%,#07150F_100%)]">
      <div className="max-w-[1240px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* Left Zone: Title Crest + Game/Mode Selector + Setup */}
        <section className="lg:col-span-5 flex flex-col gap-5">
          {/* Custom Inline SVG Emblem & Title Lockup */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <svg viewBox="0 0 56 56" className="w-12 h-12 shrink-0" aria-hidden="true">
                  <rect
                    x="2"
                    y="2"
                    width="52"
                    height="52"
                    rx="12"
                    fill="#3B2214"
                    stroke="#C8A158"
                    strokeWidth="2.5"
                  />
                  <polygon points="10,10 28,28 10,46" fill="#D93829" />
                  <polygon points="10,10 46,10 28,28" fill="#1B8A4B" />
                  <polygon points="46,10 46,46 28,28" fill="#DFA00B" />
                  <polygon points="10,46 46,46 28,28" fill="#2164D6" />
                  <circle cx="28" cy="28" r="8" fill="#FAF6EE" stroke="#C8A158" strokeWidth="2" />
                </svg>
                <div className="min-w-0">
                  <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#FAF6EE] leading-none">
                    {gameType === 'ludo' ? 'Royal Ludo' : 'Saap Sidhi'}
                  </h1>
                </div>
              </div>
              <PWAInstallButton />
            </div>
            <p className="text-sm text-emerald-100/80 max-w-md leading-relaxed">
              {gameType === 'ludo'
                ? 'Classic four-corner Ludo tabletop. Play offline with bots or host an online global room with live chat and voice talk.'
                : 'Classic 100-square Snakes & Ladders. Climb wooden ladders, dodge serpents, and play offline or online with players worldwide.'}
            </p>
          </div>

          {/* Game & Online/Offline Segmented Switchers */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div
              role="group"
              aria-label="Choose game"
              className="flex items-center gap-1 p-1 rounded-xl bg-[#091A13] border border-white/12"
            >
              <button
                type="button"
                onClick={() => onChangeGameType('ludo')}
                className={`flex-1 py-2 px-2.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  gameType === 'ludo'
                    ? 'bg-[#E2B866] text-[#1A120B]'
                    : 'text-emerald-100/75 hover:text-white'
                }`}
              >
                Royal Ludo
              </button>
              <button
                type="button"
                onClick={() => onChangeGameType('snakes')}
                className={`flex-1 py-2 px-2.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  gameType === 'snakes'
                    ? 'bg-[#E2B866] text-[#1A120B]'
                    : 'text-emerald-100/75 hover:text-white'
                }`}
              >
                Saap Sidhi
              </button>
            </div>

            <div
              role="group"
              aria-label="Play mode"
              className="flex items-center gap-1 p-1 rounded-xl bg-[#091A13] border border-white/12"
            >
              <button
                type="button"
                onClick={() => onChangePlayMode('offline')}
                className={`flex-1 py-2 px-2.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  playMode === 'offline'
                    ? 'bg-[#FAF6EE] text-[#1A120B]'
                    : 'text-emerald-100/75 hover:text-white'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>Offline</span>
              </button>
              <button
                type="button"
                onClick={() => onChangePlayMode('online')}
                className={`flex-1 py-2 px-2.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  playMode === 'online'
                    ? 'bg-[#FAF6EE] text-[#1A120B]'
                    : 'text-emerald-100/75 hover:text-white'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Online Global</span>
              </button>
            </div>
          </div>

          {playMode === 'offline' ? (
            /* Offline Setup Panel */
            <div className="rounded-2xl border border-[#C8A158]/30 bg-[#10291F]/90 p-5 flex flex-col gap-4 shadow-xl">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-semibold text-amber-200/90">Players</span>
                <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#091A13] border border-white/10">
                  {(['2p', '3p', '4p'] as const).map((preset) => {
                    const label =
                      preset === '2p' ? '2 Players' : preset === '3p' ? '3 Players' : '4 Players';
                    const active = currentPreset === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => onApplyPreset(preset)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-[#C8A158] text-[#1A120B]'
                            : 'text-emerald-100/75 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                {PLAYER_ORDER.map((color) => {
                  const seat = seats.find((s) => s.color === color)!;
                  const meta = COLOR_META[color];
                  const isOff = seat.control === 'off';
                  return (
                    <div
                      key={color}
                      className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 border transition-opacity ${
                        isOff
                          ? 'bg-[#0B1D16]/60 border-white/5 opacity-60'
                          : 'bg-[#153528] border-white/12'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span
                          aria-hidden="true"
                          className="inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold text-white shrink-0 border border-white/50"
                          style={{ backgroundColor: meta.primary }}
                        >
                          {meta.symbol}
                        </span>
                        <label htmlFor={`country-${color}`} className="sr-only">
                          {meta.label} country
                        </label>
                        <select
                          id={`country-${color}`}
                          value={seat.countryCode}
                          disabled={isOff}
                          onChange={(e) => onUpdateSeat(color, { countryCode: e.target.value })}
                          className="bg-[#091A13] text-xs rounded-md px-1.5 py-1 border border-white/10 text-[#FAF6EE] cursor-pointer disabled:cursor-not-allowed"
                        >
                          {COUNTRIES.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.flag} {c.code}
                            </option>
                          ))}
                        </select>
                        <label htmlFor={`name-${color}`} className="sr-only">
                          {meta.label} player name
                        </label>
                        <input
                          id={`name-${color}`}
                          type="text"
                          maxLength={16}
                          value={seat.name}
                          disabled={isOff}
                          onChange={(e) => onUpdateSeat(color, { name: e.target.value })}
                          className="w-full min-w-0 bg-transparent text-sm font-medium text-[#FAF6EE] placeholder:text-emerald-100/40 focus:outline-none focus:underline disabled:cursor-not-allowed"
                        />
                      </div>

                      <div
                        className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[#091A13] border border-white/10 shrink-0"
                        role="group"
                        aria-label={`${meta.label} seat control`}
                      >
                        {(['human', 'bot', 'off'] as SeatControl[]).map((mode) => {
                          const selected = seat.control === mode;
                          const wouldLeaveTooFew =
                            mode === 'off' && seat.control !== 'off' && activeSeatCount <= 2;
                          const label =
                            mode === 'human' ? 'Human' : mode === 'bot' ? 'Bot' : 'Off';
                          return (
                            <button
                              key={mode}
                              type="button"
                              disabled={wouldLeaveTooFew}
                              onClick={() => onUpdateSeat(color, { control: mode })}
                              className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                                selected
                                  ? 'bg-[#FAF6EE] text-[#1A120B]'
                                  : 'text-emerald-100/70 hover:text-white'
                              } ${
                                wouldLeaveTooFew
                                  ? 'opacity-35 cursor-not-allowed'
                                  : 'cursor-pointer'
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                <button
                  type="button"
                  data-start="true"
                  disabled={activeSeatCount < 2}
                  onClick={onStartOfflineMatch}
                  className="flex-1 py-3 px-6 rounded-xl font-semibold text-base text-[#1A120B] bg-[#E2B866] hover:bg-[#ECC77D] active:scale-[0.99] transition-all shadow-lg cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
                >
                  Start Offline Match
                </button>
                <button
                  type="button"
                  onClick={onOpenRules}
                  className="py-3 px-4 rounded-xl font-medium text-sm text-[#FAF6EE] bg-[#16382A] hover:bg-[#1E4A38] border border-white/15 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  How to Play
                </button>
              </div>
            </div>
          ) : (
            /* Online Global Lobby Panel */
            <div className="rounded-2xl border border-[#C8A158]/30 bg-[#10291F]/90 p-5 flex flex-col gap-4 shadow-xl">
              {onlineError && (
                <div
                  role="alert"
                  className="rounded-xl px-3 py-2 bg-red-950/70 border border-red-400/40 text-xs text-red-100"
                >
                  {onlineError}
                </div>
              )}

              {/* Player Profile & Country */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="online-player-name"
                    className="block text-xs text-emerald-100/75 mb-1"
                  >
                    Your Name
                  </label>
                  <input
                    id="online-player-name"
                    type="text"
                    maxLength={16}
                    value={onlineName}
                    onChange={(e) => onChangeOnlineProfile({ name: e.target.value })}
                    placeholder="Enter name"
                    className="w-full px-3 py-2 rounded-lg bg-[#091A13] border border-white/15 text-sm text-[#FAF6EE] focus:outline-none focus:border-[#E2B866]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="online-country"
                    className="block text-xs text-emerald-100/75 mb-1"
                  >
                    Your Country
                  </label>
                  <select
                    id="online-country"
                    value={onlineCountry}
                    onChange={(e) => onChangeOnlineProfile({ countryCode: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#091A13] border border-white/15 text-sm text-[#FAF6EE] focus:outline-none focus:border-[#E2B866] cursor-pointer"
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.flag} {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Create Room Controls */}
              <div className="rounded-xl bg-[#0B1E16] border border-white/10 p-3.5 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-amber-200/90">
                    Create Global Room ({gameType === 'ludo' ? 'Royal Ludo' : 'Saap Sidhi'})
                  </span>
                  <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[#091A13] border border-white/10">
                    {[2, 3, 4].map((count) => (
                      <button
                        key={count}
                        type="button"
                        onClick={() => setOnlineMaxPlayers(count)}
                        className={`px-2 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                          onlineMaxPlayers === count
                            ? 'bg-[#C8A158] text-[#1A120B]'
                            : 'text-emerald-100/70 hover:text-white'
                        }`}
                      >
                        {count}P
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 text-xs text-emerald-100/80 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isPublicRoom}
                      onChange={(e) => setIsPublicRoom(e.target.checked)}
                      className="w-4 h-4 accent-[#E2B866]"
                    />
                    <span>List in Public Global Lobby</span>
                  </label>
                  <button
                    type="button"
                    data-testid="create-room-btn"
                    onClick={() =>
                      onCreateOnlineRoom({
                        maxPlayers: onlineMaxPlayers,
                        isPublic: isPublicRoom,
                      })
                    }
                    className="py-2 px-4 rounded-xl font-semibold text-xs text-[#1A120B] bg-[#E2B866] hover:bg-[#ECC77D] cursor-pointer whitespace-nowrap"
                  >
                    Create Room
                  </button>
                </div>
              </div>

              {/* Join by Code */}
              <div className="flex items-center gap-2">
                <label htmlFor="join-room-code" className="sr-only">
                  Room code
                </label>
                <input
                  id="join-room-code"
                  type="text"
                  maxLength={8}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Enter room code (e.g. AB12C)"
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#091A13] border border-white/15 text-sm font-mono-num uppercase text-[#FAF6EE] placeholder:normal-case placeholder:text-emerald-100/40 focus:outline-none focus:border-[#E2B866]"
                />
                <button
                  type="button"
                  disabled={!joinCode.trim()}
                  onClick={() => onJoinOnlineRoom(joinCode.trim())}
                  className="py-2 px-4 rounded-xl font-semibold text-sm text-[#FAF6EE] bg-[#1A4332] hover:bg-[#235742] border border-white/15 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                >
                  Join Code
                </button>
              </div>

              {/* Live Public Global Rooms */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs text-emerald-100/70">
                  <span>Live Global Rooms</span>
                  <button
                    type="button"
                    onClick={onRefreshLobby}
                    className="text-amber-300 hover:underline cursor-pointer"
                  >
                    Refresh
                  </button>
                </div>
                <div className="max-h-32 overflow-y-auto flex flex-col gap-1.5">
                  {publicRooms.length === 0 ? (
                    <div className="rounded-xl bg-[#091A13]/70 border border-white/8 px-3 py-3 text-xs text-emerald-100/55 text-center">
                      No open rooms yet — create one to play worldwide!
                    </div>
                  ) : (
                    publicRooms.map((room) => {
                      const hostCountry = getCountryByCode(room.hostCountry);
                      return (
                        <div
                          key={room.roomCode}
                          className="flex items-center justify-between gap-2 rounded-xl bg-[#143326] border border-white/12 px-3 py-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#FAF6EE] truncate">
                              {hostCountry.flag} {room.hostName} ·{' '}
                              {room.gameType === 'ludo' ? 'Royal Ludo' : 'Saap Sidhi'}
                            </div>
                            <div className="text-[11px] text-emerald-100/60 font-mono-num">
                              Code {room.roomCode} · {room.playerCount}/{room.maxPlayers} players
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={room.status !== 'waiting' || room.playerCount >= room.maxPlayers}
                            onClick={() => onJoinOnlineRoom(room.roomCode)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#E2B866] text-[#1A120B] hover:bg-[#ECC77D] disabled:opacity-40 cursor-pointer shrink-0"
                          >
                            {room.status === 'waiting' ? 'Join' : 'In Game'}
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Flat 1-line control hint */}
          <p className="text-xs text-emerald-100/55 tracking-wide">
            Space Roll · 1–4 Select Token · Esc Pause · M Mute
          </p>
        </section>

        {/* Right Zone: Hero Board Showcase */}
        <section className="lg:col-span-7 flex items-center justify-center">
          <div className="w-full max-w-[580px]">
            {gameType === 'ludo' ? (
              <LudoBoard
                players={ludoPreview.players}
                activeColors={ludoPreview.activeColors}
                currentTurnColor="red"
                legalMoves={[]}
                canSelectToken={false}
                hoppingTokenKey={null}
                onSelectToken={() => {}}
                previewMode
              />
            ) : (
              <SnakesBoard
                players={snakesPreview.players}
                activeColors={snakesPreview.activeColors}
                currentTurnColor="red"
                hoppingColor={null}
                previewMode
              />
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
