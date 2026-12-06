import type { GameType, PlayerState, SnakesPlayerState } from '../game/types';
import { COLOR_META } from '../game/ludoEngine';
import { getCountryByCode } from '../game/countries';

interface PlayerSeatCardProps {
  gameType: GameType;
  player: PlayerState | SnakesPlayerState;
  isActive: boolean;
  isTurn: boolean;
  turnLabel: string;
  compact?: boolean;
}

export function PlayerSeatCard({
  gameType,
  player,
  isActive,
  isTurn,
  turnLabel,
  compact = false,
}: PlayerSeatCardProps) {
  const meta = COLOR_META[player.color];
  const country = getCountryByCode(player.countryCode);

  const isLudo = gameType === 'ludo';
  const ludoPlayer = isLudo ? (player as PlayerState) : null;
  const snakesPlayer = !isLudo ? (player as SnakesPlayerState) : null;

  const finishedCount = ludoPlayer
    ? ludoPlayer.tokens.filter((t) => t.progress === 56).length
    : 0;
  const secondaryMetric = ludoPlayer
    ? `${ludoPlayer.stats.captures} cap`
    : `Sq ${snakesPlayer?.position ?? 0}/100`;

  if (!isActive) {
    return (
      <div
        className={`rounded-xl border border-white/10 bg-[#0F261D]/60 opacity-45 ${
          compact ? 'px-3 py-2' : 'p-3.5'
        }`}
      >
        <div className="flex items-center justify-between gap-2 text-xs text-emerald-100/60">
          <span className="flex items-center gap-2 font-medium truncate">
            <span
              aria-hidden="true"
              className="inline-flex w-3.5 h-3.5 rounded-full shrink-0"
              style={{ backgroundColor: meta.primary }}
            />
            {meta.label}
          </span>
          <span>Inactive</span>
        </div>
      </div>
    );
  }

  if (compact) {
    return (
      <div
        data-testid={`seat-${player.color}`}
        data-active-turn={isTurn ? 'true' : 'false'}
        className={`rounded-xl border transition-all duration-200 px-3 py-2 ${
          isTurn
            ? 'bg-[#17392B] border-[#E7C67A] shadow-lg'
            : 'bg-[#10291F] border-white/12'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              aria-hidden="true"
              className="inline-flex items-center justify-center w-5 h-5 rounded-full text-[11px] font-bold text-white shrink-0 border border-white/50"
              style={{ backgroundColor: meta.primary }}
            >
              {meta.symbol}
            </span>
            <span className="text-xs font-semibold text-[#FAF6EE] truncate">
              {country.flag} {player.name}
            </span>
          </div>
          <span className="text-[11px] text-emerald-100/65 whitespace-nowrap shrink-0">
            {player.control === 'human' ? 'Human' : 'Bot'}
          </span>
        </div>

        <div className="mt-1.5 flex items-center justify-between gap-2">
          {ludoPlayer ? (
            <>
              <div
                className="flex items-center gap-1 shrink-0"
                aria-label={`${finishedCount} of 4 tokens home`}
              >
                {[0, 1, 2, 3].map((idx) => {
                  const isHome = idx < finishedCount;
                  return (
                    <span
                      key={idx}
                      className="w-2 h-2 rounded-full border"
                      style={{
                        backgroundColor: isHome ? meta.primary : 'rgba(255,255,255,0.08)',
                        borderColor: isHome ? '#FAF6EE' : 'rgba(255,255,255,0.28)',
                      }}
                    />
                  );
                })}
              </div>
              <span className="font-mono-num text-[11px] text-emerald-100/75 whitespace-nowrap">
                {finishedCount}/4 · {ludoPlayer.stats.captures} cap
              </span>
            </>
          ) : (
            <>
              <span className="text-[11px] text-emerald-100/65 truncate">
                {country.name}
              </span>
              <span className="font-mono-num text-[11px] text-amber-200/90 whitespace-nowrap">
                {secondaryMetric}
              </span>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid={`seat-${player.color}`}
      data-active-turn={isTurn ? 'true' : 'false'}
      className={`rounded-xl border transition-all duration-200 p-3.5 ${
        isTurn
          ? 'bg-[#17392B] border-[#E7C67A] shadow-lg'
          : 'bg-[#10291F] border-white/12'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            aria-hidden="true"
            className="inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold text-white shrink-0 border border-white/50"
            style={{ backgroundColor: meta.primary }}
          >
            {meta.symbol}
          </span>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[#FAF6EE] truncate leading-tight">
              {country.flag} {player.name}
            </div>
            <div className="text-xs text-emerald-100/65 flex items-center gap-1.5 leading-tight mt-0.5 whitespace-nowrap">
              <span>{player.control === 'human' ? 'Human' : 'Bot'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">{secondaryMetric}</span>
            </div>
          </div>
        </div>

        {ludoPlayer ? (
          <div
            className="flex items-center gap-1 shrink-0"
            aria-label={`${finishedCount} of 4 tokens home`}
          >
            {[0, 1, 2, 3].map((idx) => {
              const isHome = idx < finishedCount;
              return (
                <span
                  key={idx}
                  className="w-2.5 h-2.5 rounded-full border transition-transform duration-150"
                  style={{
                    backgroundColor: isHome ? meta.primary : 'rgba(255,255,255,0.08)',
                    borderColor: isHome ? '#FAF6EE' : 'rgba(255,255,255,0.28)',
                  }}
                />
              );
            })}
          </div>
        ) : (
          <span className="font-mono-num text-xs font-bold text-amber-200/90 shrink-0">
            {snakesPlayer?.position ?? 0}%
          </span>
        )}
      </div>

      {/* Explicit non-hue-only state line */}
      <div className="mt-2.5 pt-2 border-t border-white/10 flex items-center justify-between text-xs">
        <span className={isTurn ? 'font-semibold text-amber-300' : 'text-emerald-100/50'}>
          {isTurn ? turnLabel : 'Waiting'}
        </span>
        <span className="font-mono-num text-emerald-100/70 whitespace-nowrap">
          {ludoPlayer
            ? `${finishedCount}/4 Home`
            : `${snakesPlayer?.laddersClimbed ?? 0}L · ${snakesPlayer?.snakesBitten ?? 0}S`}
        </span>
      </div>
    </div>
  );
}
