import type { PlayerColor } from '../game/types';
import { COLOR_META } from '../game/ludoEngine';

interface DiceProps {
  value: number;
  rolling: boolean;
  canRoll: boolean;
  activeColor: PlayerColor;
  onRoll: () => void;
  size?: 'md' | 'lg';
}

const PIP_POSITIONS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

export function Dice({ value, rolling, canRoll, activeColor, onRoll, size = 'lg' }: DiceProps) {
  const pips = PIP_POSITIONS[value] ?? PIP_POSITIONS[1];
  const meta = COLOR_META[activeColor];
  const dim = size === 'lg' ? 'w-16 h-16' : 'w-12 h-12';

  return (
    <button
      type="button"
      onClick={onRoll}
      disabled={!canRoll || rolling}
      aria-label={canRoll ? `Roll dice for ${meta.label}` : `Dice showing ${value}`}
      data-testid="roll-dice-btn"
      className={`group relative inline-flex items-center justify-center rounded-2xl transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-300 ${dim} ${
        canRoll && !rolling
          ? 'cursor-pointer hover:scale-105 active:scale-95'
          : 'cursor-default opacity-90'
      } ${rolling ? 'animate-dice-tumble' : ''}`}
      style={{
        background: 'linear-gradient(145deg, #FFFDF8 0%, #EFE6D5 100%)',
        boxShadow: canRoll
          ? `0 8px 20px rgba(0,0,0,0.45), 0 0 0 3px ${meta.primary}, inset 0 -3px 0 #D5C7AE`
          : '0 4px 10px rgba(0,0,0,0.35), inset 0 -3px 0 #D5C7AE',
      }}
    >
      <svg viewBox="0 0 100 100" className="w-full h-full p-2" aria-hidden="true">
        {pips.map(([cx, cy], idx) => (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r={value === 1 ? 12 : 9.2}
            fill={value === 1 || value === 6 ? meta.primary : '#1F1A17'}
          />
        ))}
      </svg>
    </button>
  );
}
