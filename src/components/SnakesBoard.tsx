import type { PlayerColor, SnakesPlayerState } from '../game/types';
import { COLOR_META } from '../game/ludoEngine';
import { getCountryByCode } from '../game/countries';
import { getSnakesBoardCoord, SNAKES_AND_LADDERS } from '../game/snakesEngine';

interface SnakesBoardProps {
  players: Record<PlayerColor, SnakesPlayerState>;
  activeColors: PlayerColor[];
  currentTurnColor: PlayerColor;
  hoppingColor: PlayerColor | null;
  previewMode?: boolean;
}

const SNAKE_PALETTES = [
  { body: '#C93B2B', stripe: '#F59E0B' },
  { body: '#1F7A53', stripe: '#A7F3D0' },
  { body: '#7C3AED', stripe: '#FDE68A' },
  { body: '#B45309', stripe: '#FEF3C7' },
];

export function SnakesBoard({
  players,
  activeColors,
  currentTurnColor,
  hoppingColor,
  previewMode = false,
}: SnakesBoardProps) {
  // Build 100 grid cells in visual top-left (row 0, col 0) to bottom-right (row 9, col 9) order
  const cells: Array<{ square: number; row: number; col: number }> = [];
  for (let row = 0; row < 10; row++) {
    const rowFromBottom = 9 - row;
    for (let col = 0; col < 10; col++) {
      const indexInRow = rowFromBottom % 2 === 0 ? col : 9 - col;
      const square = rowFromBottom * 10 + indexInRow + 1;
      cells.push({ square, row, col });
    }
  }

  // Group players sharing the same square for clean token offsets
  const groups = new Map<number, SnakesPlayerState[]>();
  for (const color of activeColors) {
    const p = players[color];
    const key = p.position;
    const arr = groups.get(key) ?? [];
    arr.push(p);
    groups.set(key, arr);
  }

  const getOffset = (idx: number, total: number): { dx: number; dy: number; scale: number } => {
    if (total === 1) return { dx: 0, dy: 0, scale: 1 };
    if (total === 2) {
      return idx === 0
        ? { dx: -16, dy: -8, scale: 0.84 }
        : { dx: 16, dy: 8, scale: 0.84 };
    }
    if (total === 3) {
      const offsets = [
        { dx: 0, dy: -16 },
        { dx: -16, dy: 12 },
        { dx: 16, dy: 12 },
      ];
      return { ...offsets[idx], scale: 0.76 };
    }
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    return { dx: col === 0 ? -15 : 15, dy: row === 0 ? -15 : 15, scale: 0.72 };
  };

  return (
    <div
      data-testid="snakes-board"
      className="relative w-full aspect-square max-w-[660px] mx-auto select-none rounded-2xl p-2 sm:p-3"
      style={{
        background: 'linear-gradient(145deg, #4B2C1B 0%, #2D180E 100%)',
        boxShadow:
          '0 24px 60px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,232,190,0.22), inset 0 0 0 2px #6A4128',
      }}
    >
      <div
        className="relative w-full h-full rounded-xl overflow-hidden"
        style={{
          backgroundColor: '#FAF6EE',
          boxShadow: 'inset 0 0 0 2px #C8A158, 0 0 0 1px #1D0F07',
        }}
      >
        {/* 10x10 Numbered Cells */}
        <div className="grid grid-cols-10 grid-rows-10 w-full h-full">
          {cells.map(({ square, row, col }) => {
            const isEven = (row + col) % 2 === 0;
            const isGoal = square === 100;
            const isStart = square === 1;
            let bg = isEven ? '#FAF6EE' : '#EFE5D2';
            if (isGoal) bg = '#E7C67A';
            if (isStart) bg = '#D9EAD3';

            return (
              <div
                key={square}
                className="relative border-[0.5px] border-[#D5C9B4] flex items-start justify-start p-0.5 sm:p-1"
                style={{ backgroundColor: bg }}
              >
                <span
                  className={`font-mono-num text-[9px] sm:text-xs font-bold leading-none ${
                    isGoal
                      ? 'text-[#3B2214]'
                      : isStart
                      ? 'text-[#11592E]'
                      : 'text-[#5D4E3D]/85'
                  }`}
                >
                  {square}
                </span>
                {isGoal && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 flex items-center justify-center text-sm sm:text-xl text-[#7A5113]/75 pointer-events-none"
                  >
                    ♛
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* SVG Snakes & Ladders Overlay */}
        <svg
          viewBox="0 0 1000 1000"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          {/* Ladders */}
          {SNAKES_AND_LADDERS.filter((p) => p.type === 'ladder').map((ladder, idx) => {
            const start = getSnakesBoardCoord(ladder.from);
            const end = getSnakesBoardCoord(ladder.to);
            const x1 = (start.col + 0.5) * 100;
            const y1 = (start.row + 0.5) * 100;
            const x2 = (end.col + 0.5) * 100;
            const y2 = (end.row + 0.5) * 100;

            const dx = x2 - x1;
            const dy = y2 - y1;
            const len = Math.hypot(dx, dy);
            const nx = (-dy / len) * 14;
            const ny = (dx / len) * 14;
            const rungCount = Math.max(4, Math.floor(len / 34));

            return (
              <g key={`ladder-${idx}`} opacity="0.92">
                {/* Shadow */}
                <line
                  x1={x1 + nx + 2}
                  y1={y1 + ny + 3}
                  x2={x2 + nx + 2}
                  y2={y2 + ny + 3}
                  stroke="rgba(0,0,0,0.22)"
                  strokeWidth="7"
                  strokeLinecap="round"
                />
                <line
                  x1={x1 - nx + 2}
                  y1={y1 - ny + 3}
                  x2={x2 - nx + 2}
                  y2={y2 - ny + 3}
                  stroke="rgba(0,0,0,0.22)"
                  strokeWidth="7"
                  strokeLinecap="round"
                />

                {/* Rungs */}
                {Array.from({ length: rungCount - 1 }).map((_, rIdx) => {
                  const t = (rIdx + 1) / rungCount;
                  const rx = x1 + dx * t;
                  const ry = y1 + dy * t;
                  return (
                    <line
                      key={rIdx}
                      x1={rx - nx}
                      y1={ry - ny}
                      x2={rx + nx}
                      y2={ry + ny}
                      stroke="#A46B33"
                      strokeWidth="6"
                      strokeLinecap="round"
                    />
                  );
                })}

                {/* Side Rails */}
                <line
                  x1={x1 + nx}
                  y1={y1 + ny}
                  x2={x2 + nx}
                  y2={y2 + ny}
                  stroke="#6D411D"
                  strokeWidth="7.5"
                  strokeLinecap="round"
                />
                <line
                  x1={x1 - nx}
                  y1={y1 - ny}
                  x2={x2 - nx}
                  y2={y2 - ny}
                  stroke="#6D411D"
                  strokeWidth="7.5"
                  strokeLinecap="round"
                />
              </g>
            );
          })}

          {/* Snakes */}
          {SNAKES_AND_LADDERS.filter((p) => p.type === 'snake').map((snake, idx) => {
            const head = getSnakesBoardCoord(snake.from);
            const tail = getSnakesBoardCoord(snake.to);
            const hx = (head.col + 0.5) * 100;
            const hy = (head.row + 0.5) * 100;
            const tx = (tail.col + 0.5) * 100;
            const ty = (tail.row + 0.5) * 100;

            const dx = tx - hx;
            const dy = ty - hy;
            const len = Math.hypot(dx, dy);
            const perpX = (-dy / len) * 52;
            const perpY = (dx / len) * 52;

            const c1x = hx + dx * 0.33 + perpX;
            const c1y = hy + dy * 0.33 + perpY;
            const c2x = hx + dx * 0.66 - perpX;
            const c2y = hy + dy * 0.66 - perpY;

            const palette = SNAKE_PALETTES[idx % SNAKE_PALETTES.length];
            const pathD = `M ${hx} ${hy} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${tx} ${ty}`;

            return (
              <g key={`snake-${idx}`} opacity="0.9">
                <path
                  d={pathD}
                  fill="none"
                  stroke="rgba(0,0,0,0.22)"
                  strokeWidth="16"
                  strokeLinecap="round"
                  transform="translate(2, 3)"
                />
                <path
                  d={pathD}
                  fill="none"
                  stroke={palette.body}
                  strokeWidth="14"
                  strokeLinecap="round"
                />
                <path
                  d={pathD}
                  fill="none"
                  stroke={palette.stripe}
                  strokeWidth="5"
                  strokeDasharray="10 14"
                  strokeLinecap="round"
                />
                {/* Snake Head */}
                <circle cx={hx} cy={hy} r="13" fill={palette.body} stroke="#FAF6EE" strokeWidth="2" />
                <circle cx={hx - 4} cy={hy - 3} r="2.3" fill="#FFFFFF" />
                <circle cx={hx + 4} cy={hy - 3} r="2.3" fill="#FFFFFF" />
                <circle cx={hx - 4} cy={hy - 3} r="1" fill="#111111" />
                <circle cx={hx + 4} cy={hy - 3} r="1" fill="#111111" />
              </g>
            );
          })}
        </svg>

        {/* Player Tokens */}
        {Array.from(groups.entries()).map(([squarePos, groupPlayers]) =>
          groupPlayers.map((player, idx) => {
            const coord =
              squarePos <= 0
                ? { row: 8.94, col: 0.18 + idx * 0.44 }
                : getSnakesBoardCoord(squarePos);
            const { dx, dy, scale } =
              squarePos <= 0
                ? { dx: 0, dy: 0, scale: 0.78 }
                : getOffset(idx, groupPlayers.length);

            const meta = COLOR_META[player.color];
            const country = getCountryByCode(player.countryCode);
            const isTurn = player.color === currentTurnColor && !previewMode;
            const isHopping = hoppingColor === player.color;

            return (
              <div
                key={player.color}
                data-testid={`snakes-token-${player.color}`}
                data-square={squarePos}
                aria-label={`${player.name} (${country.name}) on square ${squarePos}`}
                className={`absolute flex items-center justify-center rounded-full transition-[top,left,transform] duration-150 ease-out ${
                  isTurn ? 'z-30' : 'z-20'
                }`}
                style={{
                  top: `${(coord.row + 0.5) * 10}%`,
                  left: `${(coord.col + 0.5) * 10}%`,
                  width: '7.2%',
                  height: '7.2%',
                  transform: `translate(calc(-50% + ${dx}%), calc(-50% + ${dy}%)) scale(${
                    isHopping ? scale * 1.24 : isTurn ? scale * 1.1 : scale
                  })`,
                }}
              >
                <span
                  className="w-full h-full rounded-full border-2 border-white flex items-center justify-center text-white font-bold shadow-lg"
                  style={{
                    background: `radial-gradient(circle at 32% 30%, ${meta.ring}, ${meta.primary} 58%, ${meta.dark} 100%)`,
                    boxShadow: isTurn
                      ? '0 0 0 2.5px #FFF9E6, 0 6px 14px rgba(0,0,0,0.45)'
                      : '0 3px 6px rgba(0,0,0,0.4)',
                  }}
                >
                  <span className="text-[11px] sm:text-sm leading-none">{country.flag}</span>
                </span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
