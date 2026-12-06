import type { GameType, PlayerColor, PlayerState, SnakesPlayerState } from '../game/types';
import { COLOR_META } from '../game/ludoEngine';
import { getCountryByCode } from '../game/countries';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onBackToTitle: () => void;
  isOnline?: boolean;
}

export function PauseModal({
  onResume,
  onRestart,
  onBackToTitle,
  isOnline = false,
}: PauseModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
    >
      <div className="w-full max-w-sm rounded-2xl border border-[#C8A158]/40 bg-[#10291F] p-6 shadow-2xl flex flex-col gap-5">
        <div>
          <h2 id="pause-title" className="font-display text-2xl font-bold text-[#FAF6EE]">
            {isOnline ? 'Match Menu' : 'Match Paused'}
          </h2>
          <p className="text-sm text-emerald-100/70 mt-1">
            {isOnline
              ? 'Online match continues in real time for other players.'
              : 'Take a breather or adjust your game.'}
          </p>
        </div>
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 px-4 rounded-xl font-semibold text-sm text-[#1A120B] bg-[#E2B866] hover:bg-[#ECC77D] transition-colors cursor-pointer"
          >
            Resume Match
          </button>
          {!isOnline && (
            <button
              type="button"
              onClick={onRestart}
              className="w-full py-2.5 px-4 rounded-xl font-medium text-sm text-[#FAF6EE] bg-[#183B2D] hover:bg-[#204E3B] border border-white/12 transition-colors cursor-pointer"
            >
              Restart Match
            </button>
          )}
          <button
            type="button"
            onClick={onBackToTitle}
            className="w-full py-2.5 px-4 rounded-xl font-medium text-sm text-emerald-100/80 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            {isOnline ? 'Leave Online Room' : 'Match Setup'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface RulesModalProps {
  gameType: GameType;
  onClose: () => void;
}

export function RulesModal({ gameType, onClose }: RulesModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#C8A158]/40 bg-[#10291F] p-6 shadow-2xl flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 id="rules-title" className="font-display text-2xl font-bold text-[#FAF6EE]">
            {gameType === 'ludo' ? 'Royal Ludo Rules' : 'Saap Sidhi Rules'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rules"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-emerald-100/75 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {gameType === 'ludo' ? (
          <ul className="flex flex-col gap-2.5 text-sm text-emerald-100/85 leading-relaxed">
            <li>
              <strong className="text-[#FAF6EE]">Deploy on 6:</strong> Roll a 6 to move a token out of your corner yard onto your colored start square.
            </li>
            <li>
              <strong className="text-[#FAF6EE]">Bonus Rolls:</strong> Rolling a 6, capturing an opponent, or reaching the center home awards an extra roll. Three consecutive 6s forfeit your turn.
            </li>
            <li>
              <strong className="text-[#FAF6EE]">Captures &amp; Safe Stars:</strong> Landing on an opponent sends them back to their yard—unless they rest on a Star or colored Start square.
            </li>
            <li>
              <strong className="text-[#FAF6EE]">Exact Finish:</strong> Travel clockwise around the track, turn up your colored home column, and roll the exact number needed to enter the center crown.
            </li>
          </ul>
        ) : (
          <ul className="flex flex-col gap-2.5 text-sm text-emerald-100/85 leading-relaxed">
            <li>
              <strong className="text-[#FAF6EE]">Open on 1:</strong> Roll a 1 to open your token onto square 1 before moving forward.
            </li>
            <li>
              <strong className="text-[#FAF6EE]">Climb Ladders:</strong> Land at the base of a wooden ladder to climb straight up to a higher square.
            </li>
            <li>
              <strong className="text-[#FAF6EE]">Dodge Snakes:</strong> Landing on a snake head slides you down to its tail square.
            </li>
            <li>
              <strong className="text-[#FAF6EE]">Bonus on 6:</strong> Once opened, rolling a 6 grants an extra roll (up to two consecutive sixes).
            </li>
            <li>
              <strong className="text-[#FAF6EE]">Exact 100 Wins:</strong> You must roll the exact number to land on square 100. Rolling higher keeps your token in place.
            </li>
          </ul>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-1 w-full py-2.5 px-4 rounded-xl font-semibold text-sm text-[#1A120B] bg-[#E2B866] hover:bg-[#ECC77D] transition-colors cursor-pointer"
        >
          Got It
        </button>
      </div>
    </div>
  );
}

interface VictoryModalProps {
  gameType: GameType;
  winnerColor: PlayerColor;
  ludoPlayers: Record<PlayerColor, PlayerState>;
  snakesPlayers: Record<PlayerColor, SnakesPlayerState>;
  activeColors: PlayerColor[];
  totalTurns: number;
  isOnline: boolean;
  isHost: boolean;
  onPlayAgain: () => void;
  onBackToTitle: () => void;
}

export function VictoryModal({
  gameType,
  winnerColor,
  ludoPlayers,
  snakesPlayers,
  activeColors,
  totalTurns,
  isOnline,
  isHost,
  onPlayAgain,
  onBackToTitle,
}: VictoryModalProps) {
  const isLudo = gameType === 'ludo';
  const winner = isLudo ? ludoPlayers[winnerColor] : snakesPlayers[winnerColor];
  const winnerCountry = getCountryByCode(winner.countryCode);
  const meta = COLOR_META[winnerColor];

  const sortedStandings = [...activeColors].sort((a, b) => {
    if (a === winnerColor) return -1;
    if (b === winnerColor) return 1;
    if (isLudo) {
      const homeA = ludoPlayers[a].tokens.filter((t) => t.progress === 56).length;
      const homeB = ludoPlayers[b].tokens.filter((t) => t.progress === 56).length;
      if (homeB !== homeA) return homeB - homeA;
      const sumA = ludoPlayers[a].tokens.reduce((acc, t) => acc + Math.max(0, t.progress), 0);
      const sumB = ludoPlayers[b].tokens.reduce((acc, t) => acc + Math.max(0, t.progress), 0);
      return sumB - sumA;
    }
    return snakesPlayers[b].position - snakesPlayers[a].position;
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="victory-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E2B866]/50 bg-[#10291F] p-6 shadow-2xl flex flex-col gap-5">
        <div className="flex items-center gap-3.5">
          <span
            aria-hidden="true"
            className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl text-white border-2 border-[#FAF6EE] shadow-md shrink-0"
            style={{ backgroundColor: meta.primary }}
          >
            {winnerCountry.flag}
          </span>
          <div>
            <h2 id="victory-title" className="font-display text-2xl sm:text-3xl font-bold text-[#FAF6EE]">
              {winner.name} Wins!
            </h2>
            <p className="text-sm text-emerald-100/75 mt-0.5 font-mono-num">
              {isLudo ? 'All 4 tokens home' : 'Reached square 100'} · {totalTurns} turns
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#0A1D15] overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs text-emerald-100/60">
                <th className="py-2 px-3 font-medium">Player</th>
                <th className="py-2 px-3 font-medium text-right">
                  {isLudo ? 'Home' : 'Square'}
                </th>
                <th className="py-2 px-3 font-medium text-right">
                  {isLudo ? 'Captures' : 'Ladders'}
                </th>
                <th className="py-2 px-3 font-medium text-right">
                  {isLudo ? 'Sixes' : 'Snakes'}
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedStandings.map((color, idx) => {
                const p = isLudo ? ludoPlayers[color] : snakesPlayers[color];
                const cCountry = getCountryByCode(p.countryCode);
                const cMeta = COLOR_META[color];
                return (
                  <tr key={color} className="border-b border-white/5 last:border-none">
                    <td className="py-2.5 px-3 flex items-center gap-2 font-medium text-[#FAF6EE]">
                      <span className="font-mono-num text-xs text-emerald-100/50 w-4">
                        {idx + 1}.
                      </span>
                      <span
                        aria-hidden="true"
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: cMeta.primary }}
                      />
                      <span className="truncate">
                        {cCountry.flag} {p.name}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num text-emerald-100/85">
                      {isLudo
                        ? `${ludoPlayers[color].tokens.filter((t) => t.progress === 56).length}/4`
                        : `${snakesPlayers[color].position}/100`}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num text-emerald-100/85">
                      {isLudo
                        ? ludoPlayers[color].stats.captures
                        : snakesPlayers[color].laddersClimbed}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num text-emerald-100/85">
                      {isLudo
                        ? ludoPlayers[color].stats.sixesRolled
                        : snakesPlayers[color].snakesBitten}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          {(!isOnline || isHost) && (
            <button
              type="button"
              data-start="true"
              onClick={onPlayAgain}
              className="flex-1 py-2.5 px-4 rounded-xl font-semibold text-sm text-[#1A120B] bg-[#E2B866] hover:bg-[#ECC77D] transition-colors cursor-pointer"
            >
              Play Again
            </button>
          )}
          <button
            type="button"
            onClick={onBackToTitle}
            className="py-2.5 px-4 rounded-xl font-medium text-sm text-[#FAF6EE] bg-[#183B2D] hover:bg-[#204E3B] border border-white/12 transition-colors cursor-pointer"
          >
            {isOnline ? 'Leave Room' : 'Match Setup'}
          </button>
        </div>
      </div>
    </div>
  );
}
