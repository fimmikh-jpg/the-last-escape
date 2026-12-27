import { Flame } from 'lucide-react';

interface CandleStripProps {
  candles: number;
  maxCandles?: number;
  compact?: boolean;
}

export function getCandleAtmosphereLabel(candles: number): string {
  switch (candles) {
    case 7:
      return 'Calm night';
    case 6:
      return 'Strange whispers';
    case 5:
      return 'Lights flickering';
    case 4:
      return 'Ghost shadow visible';
    case 3:
      return 'Apparition approaching';
    case 2:
      return 'Danger close';
    case 1:
      return 'Final flame';
    default:
      return 'Darkness falls';
  }
}

export function CandleStrip({
  candles,
  maxCandles = 7,
  compact = false,
}: CandleStripProps) {
  const tensionLabel = getCandleAtmosphereLabel(candles);

  return (
    <div className="flex items-center gap-3">
      <div
        className="flex items-center gap-1"
        role="status"
        aria-label={`${candles} of ${maxCandles} candles remaining. ${tensionLabel}`}
      >
        {Array.from({ length: maxCandles }).map((_, idx) => {
          const lit = idx < candles;
          return (
            <Flame
              key={idx}
              className={`${compact ? 'h-4 w-4' : 'h-5 w-5'} transition-opacity duration-300 ${
                lit
                  ? candles <= 2
                    ? 'text-[#f06449] candle-flame-anim'
                    : 'text-[#e6a94b] candle-flame-anim'
                  : 'text-[#2b303d] opacity-55'
              }`}
              fill={lit ? 'currentColor' : 'none'}
            />
          );
        })}
      </div>
      {!compact && (
        <span className="hidden text-xs text-[#969ba6] sm:inline whitespace-nowrap tabular-nums">
          {candles}/{maxCandles} · {tensionLabel}
        </span>
      )}
    </div>
  );
}
