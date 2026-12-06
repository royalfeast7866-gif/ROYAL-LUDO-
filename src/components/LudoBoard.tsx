import type { LegalMove, PlayerColor, PlayerState, TokenState } from '../game/types';
import {
  COLOR_META,
  getTokenBoardCoord,
  getTokenStackLayout,
  HOME_COLUMN_COORDS,
  MAIN_TRACK_COORDS,
  PLAYER_ORDER,
  STAR_TRACK_INDICES,
  START_TRACK_INDICES,
} from '../game/ludoEngine';

interface LudoBoardProps {
  players: Record<PlayerColor, PlayerState>;
  activeColors: PlayerColor[];
  currentTurnColor: PlayerColor;
  legalMoves: LegalMove[];
  canSelectToken: boolean;
  hoppingTokenKey: string | null;
  onSelectToken: (tokenId: number) => void;
  previewMode?: boolean;
}

const CELL_PCT = 100 / 15;

function StarIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12 2.2l2.85 6.08 6.65.82-4.9 4.58 1.28 6.57L12 17.02l-5.88 3.23 1.28-6.57-4.9-4.58 6.65-.82L12 2.2z" />
    </svg>
  );
}

function HomeCrownArrow({ direction }: { direction: 'right' | 'down' | 'left' | 'up' }) {
  const rotation =
    direction === 'right' ? 0 : direction === 'down' ? 90 : direction === 'left' ? 180 : 270;
  return (
    <svg
      viewBox="0 0 24 24"
      className="w-4 h-4 opacity-80"
      style={{ transform: `rotate(${rotation}deg)` }}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function getTrackCellStyling(trackIndex: number): {
  bg: string;
  textColor: string;
  isStar: boolean;
  startColor: PlayerColor | null;
  entryArrow: 'right' | 'down' | 'left' | 'up' | null;
} {
  for (const color of PLAYER_ORDER) {
    if (START_TRACK_INDICES[color] === trackIndex) {
      return {
        bg: COLOR_META[color].primary,
        textColor: '#FFFFFF',
        isStar: true,
        startColor: color,
        entryArrow: null,
      };
    }
  }

  // Entry turn squares leading into home columns
  let entryArrow: 'right' | 'down' | 'left' | 'up' | null = null;
  let textColor = '#786B59';
  if (trackIndex === 50) {
    entryArrow = 'right';
    textColor = COLOR_META.red.primary;
  } else if (trackIndex === 11) {
    entryArrow = 'down';
    textColor = COLOR_META.green.primary;
  } else if (trackIndex === 24) {
    entryArrow = 'left';
    textColor = COLOR_META.yellow.primary;
  } else if (trackIndex === 37) {
    entryArrow = 'up';
    textColor = COLOR_META.blue.primary;
  }

  const isStar = STAR_TRACK_INDICES.has(trackIndex);
  return {
    bg: isStar ? '#F2EAD9' : '#FAF6EE',
    textColor: isStar ? '#8A6F42' : textColor,
    isStar,
    startColor: null,
    entryArrow,
  };
}

export function LudoBoard({
  players,
  activeColors,
  currentTurnColor,
  legalMoves,
  canSelectToken,
  hoppingTokenKey,
  onSelectToken,
  previewMode = false,
}: LudoBoardProps) {
  // Gather all active tokens across active seats
  const allTokens: TokenState[] = [];
  for (const color of activeColors) {
    allTokens.push(...players[color].tokens);
  }

  const stackMap = getTokenStackLayout(allTokens);
  const legalByTokenId = new Map<number, LegalMove>();
  if (canSelectToken) {
    for (const m of legalMoves) {
      legalByTokenId.set(m.tokenId, m);
    }
  }

  // Build home column cell list
  const homeCells: Array<{ row: number; col: number; color: PlayerColor }> = [];
  for (const color of PLAYER_ORDER) {
    for (const coord of HOME_COLUMN_COORDS[color]) {
      homeCells.push({ row: coord.row, col: coord.col, color });
    }
  }

  const yardQuadrants: Array<{
    color: PlayerColor;
    rowStart: number;
    colStart: number;
  }> = [
    { color: 'red', rowStart: 0, colStart: 0 },
    { color: 'green', rowStart: 0, colStart: 9 },
    { color: 'yellow', rowStart: 9, colStart: 9 },
    { color: 'blue', rowStart: 9, colStart: 0 },
  ];

  return (
    <div
      data-testid="ludo-board"
      className="relative w-full aspect-square max-w-[660px] mx-auto select-none rounded-2xl p-2 sm:p-3"
      style={{
        background: 'linear-gradient(145deg, #4B2C1B 0%, #2D180E 100%)',
        boxShadow:
          '0 24px 60px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,232,190,0.22), inset 0 0 0 2px #6A4128',
      }}
    >
      {/* Brass inner frame */}
      <div
        className="relative w-full h-full rounded-xl overflow-hidden"
        style={{
          backgroundColor: '#FAF6EE',
          boxShadow: 'inset 0 0 0 2px #C8A158, 0 0 0 1px #1D0F07',
        }}
      >
        {/* 4 Corner Home Yards (6x6 each) */}
        {yardQuadrants.map(({ color, rowStart, colStart }) => {
          const meta = COLOR_META[color];
          const isSeatActive = activeColors.includes(color);
          const isTurn = currentTurnColor === color && !previewMode;
          return (
            <div
              key={color}
              className="absolute transition-opacity duration-200"
              style={{
                top: `${rowStart * CELL_PCT}%`,
                left: `${colStart * CELL_PCT}%`,
                width: `${6 * CELL_PCT}%`,
                height: `${6 * CELL_PCT}%`,
                backgroundColor: meta.primary,
                opacity: isSeatActive ? 1 : 0.48,
                boxShadow: isTurn
                  ? `inset 0 0 0 4px #FFF7E0`
                  : 'inset 0 0 0 1px rgba(0,0,0,0.18)',
              }}
            >
              {/* Inner Ivory Yard Card */}
              <div
                className="absolute inset-[16%] rounded-xl"
                style={{
                  backgroundColor: '#FAF6EE',
                  boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.12), 0 2px 6px rgba(0,0,0,0.18)',
                }}
              >
                {[
                  { top: '26.96%', left: '26.96%' },
                  { top: '26.96%', left: '73.04%' },
                  { top: '73.04%', left: '26.96%' },
                  { top: '73.04%', left: '73.04%' },
                ].map((pos, slotIdx) => (
                  <div
                    key={slotIdx}
                    className="absolute w-[33%] aspect-square rounded-full border-2 -translate-x-1/2 -translate-y-1/2"
                    style={{
                      top: pos.top,
                      left: pos.left,
                      backgroundColor: meta.light,
                      borderColor: `${meta.primary}66`,
                    }}
                  />
                ))}
              </div>

              {/* Subtle seat symbol watermark in yard corner */}
              <span
                aria-hidden="true"
                className="absolute bottom-1.5 right-2 text-xs font-bold text-white/75 leading-none"
              >
                {meta.symbol}
              </span>
            </div>
          );
        })}

        {/* 52 Main Track Cells */}
        {MAIN_TRACK_COORDS.map((coord, idx) => {
          const style = getTrackCellStyling(idx);
          return (
            <div
              key={`track-${idx}`}
              className="absolute flex items-center justify-center border-[0.5px] border-[#D5C9B4]"
              style={{
                top: `${coord.row * CELL_PCT}%`,
                left: `${coord.col * CELL_PCT}%`,
                width: `${CELL_PCT}%`,
                height: `${CELL_PCT}%`,
                backgroundColor: style.bg,
                color: style.textColor,
              }}
            >
              {style.isStar && <StarIcon className="w-[54%] h-[54%]" />}
              {style.entryArrow && !style.isStar && <HomeCrownArrow direction={style.entryArrow} />}
            </div>
          );
        })}

        {/* 4x5 Home Columns */}
        {homeCells.map((cell, idx) => {
          const meta = COLOR_META[cell.color];
          return (
            <div
              key={`home-${idx}`}
              className="absolute border-[0.5px] border-black/15"
              style={{
                top: `${cell.row * CELL_PCT}%`,
                left: `${cell.col * CELL_PCT}%`,
                width: `${CELL_PCT}%`,
                height: `${CELL_PCT}%`,
                backgroundColor: meta.primary,
              }}
            />
          );
        })}

        {/* Center 3x3 Home Goal Triangles */}
        <div
          className="absolute overflow-hidden border border-[#C8A158]"
          style={{
            top: `${6 * CELL_PCT}%`,
            left: `${6 * CELL_PCT}%`,
            width: `${3 * CELL_PCT}%`,
            height: `${3 * CELL_PCT}%`,
          }}
        >
          <svg viewBox="0 0 100 100" className="w-full h-full block" aria-hidden="true">
            {/* Red (Left) */}
            <polygon points="0,0 50,50 0,100" fill={COLOR_META.red.primary} stroke="#FAF6EE" strokeWidth="1.5" />
            {/* Green (Top) */}
            <polygon points="0,0 100,0 50,50" fill={COLOR_META.green.primary} stroke="#FAF6EE" strokeWidth="1.5" />
            {/* Yellow (Right) */}
            <polygon points="100,0 100,100 50,50" fill={COLOR_META.yellow.primary} stroke="#FAF6EE" strokeWidth="1.5" />
            {/* Blue (Bottom) */}
            <polygon points="0,100 100,100 50,50" fill={COLOR_META.blue.primary} stroke="#FAF6EE" strokeWidth="1.5" />
            {/* Center Gold Medallion */}
            <circle cx="50" cy="50" r="16" fill="#FAF6EE" stroke="#C8A158" strokeWidth="2.5" />
            <path
              d="M50 40l2.8 5.8 6.4.8-4.7 4.4 1.2 6.3L50 54.2l-5.7 3.1 1.2-6.3-4.7-4.4 6.4-.8z"
              fill="#C8A158"
            />
          </svg>
        </div>

        {/* Interactive Tokens Layer */}
        {Array.from(stackMap.entries()).map(([, stackItems]) =>
          stackItems.map(({ token, offsetX, offsetY, scale }) => {
            const coord = getTokenBoardCoord(token);
            const meta = COLOR_META[token.color];
            const isCurrentPlayer = token.color === currentTurnColor;
            const moveOption = isCurrentPlayer ? legalByTokenId.get(token.id) : undefined;
            const isMovable = Boolean(moveOption) && !previewMode;
            const tokenKey = `${token.color}-${token.id}`;
            const isHopping = hoppingTokenKey === tokenKey;

            const topPct = (coord.row + 0.5) * CELL_PCT;
            const leftPct = (coord.col + 0.5) * CELL_PCT;

            // Accessible status label for screen readers & Playwright verification
            const locationText =
              token.progress < 0
                ? 'in yard'
                : token.progress === 56
                ? 'finished home'
                : `step ${token.progress}`;
            const captureHint =
              moveOption && moveOption.captures.length > 0
                ? `, captures ${COLOR_META[moveOption.captures[0].color].label}`
                : '';

            return (
              <button
                key={tokenKey}
                type="button"
                disabled={!isMovable}
                onClick={() => isMovable && onSelectToken(token.id)}
                data-testid={`token-${token.color}-${token.id}`}
                data-movable={isMovable ? 'true' : 'false'}
                data-progress={token.progress}
                aria-label={`${players[token.color].name} token ${token.id + 1}, ${locationText}${
                  isMovable ? `, ready to move${captureHint}` : ''
                }`}
                className={`absolute flex items-center justify-center rounded-full transition-[top,left] duration-100 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                  isMovable ? 'cursor-pointer z-30' : 'cursor-default z-20'
                } ${isHopping ? 'z-40' : ''}`}
                style={{
                  top: `${topPct}%`,
                  left: `${leftPct}%`,
                  width: `${CELL_PCT * 0.84}%`,
                  height: `${CELL_PCT * 0.84}%`,
                  transform: `translate(calc(-50% + ${offsetX}%), calc(-50% + ${offsetY}%)) scale(${
                    isHopping ? scale * 1.22 : isMovable ? scale * 1.1 : scale
                  })`,
                }}
              >
                {/* Pulsing selection halo for movable tokens */}
                {isMovable && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-[-22%] rounded-full border-2 border-white bg-white/30 animate-ping"
                    style={{ animationDuration: '1.25s' }}
                  />
                )}

                {/* Tactile Token Pawn Disc */}
                <span
                  className="relative flex items-center justify-center w-full h-full rounded-full border-2 border-white text-white font-bold shadow-md"
                  style={{
                    background: `radial-gradient(circle at 32% 30%, ${meta.ring}, ${meta.primary} 55%, ${meta.dark} 100%)`,
                    boxShadow: isMovable
                      ? `0 0 0 2.5px #FFF9E6, 0 6px 12px rgba(0,0,0,0.45)`
                      : '0 3px 6px rgba(0,0,0,0.4), inset 0 1px 1px rgba(255,255,255,0.45)',
                  }}
                >
                  <span className="text-[10px] sm:text-xs leading-none drop-shadow-sm">
                    {isMovable ? token.id + 1 : meta.symbol}
                  </span>
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
