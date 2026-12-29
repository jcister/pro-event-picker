import { Check, Trophy, UserMinus, RotateCcw } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect } from 'react';
import { WinnerRecord } from '../types/raffle';
import { hasDepartmentValue, hexToRgba } from '../utils/storage';

interface PlacementModalProps {
  /** Records ordered 1st → last */
  placements: WinnerRecord[];
  heading?: string;
  primaryColor?: string;
  accentSoft?: string;
  goldColor?: string;
  bgMid?: string;
  bgBase?: string;
  onKeepAll: () => void;
  onRemoveAll: () => void;
  onToggleVoid: (winnerRecordId: string) => void;
}

const ordinal = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

export function PlacementModal({
  placements,
  heading = 'Final Placements',
  primaryColor = '#B51A3E',
  accentSoft = '#F2A7BE',
  goldColor = '#E5C17B',
  bgMid = '#3C0E1E',
  bgBase = '#12090E',
  onKeepAll,
  onRemoveAll,
  onToggleVoid,
}: PlacementModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onKeepAll();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onKeepAll]);

  const medal = ['#F5C84B', '#CFD4DC', '#D08A4A'];
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#070408]/80 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="placement-title"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.28 }}
        style={{
          borderColor: hexToRgba(goldColor, 0.38),
          background: `linear-gradient(180deg, ${bgMid} 0%, ${bgBase} 100%)`,
        }}
        className="w-full max-w-xl max-h-[92dvh] flex flex-col rounded-2xl border shadow-[0_32px_90px_rgba(0,0,0,0.75)]"
      >
        <div className="px-6 pt-6 pb-3 text-center">
          <Trophy style={{ color: goldColor }} className="mx-auto w-8 h-8" />
          <h2 id="placement-title" style={{ color: accentSoft }} className="mt-2 font-serif italic text-3xl">
            {heading}
          </h2>
          <p className="text-xs text-[#C9AEB7] mt-1">
            {placements.length} winners from a single race
          </p>
        </div>

        <ol className="flex-1 overflow-y-auto px-5 pb-2 space-y-2">
          {placements.map((w, i) => {
            const voided = w.status === 'absent_voided';
            return (
              <motion.li
                key={w.id}
                initial={{ opacity: 0, x: -18 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: Math.min(0.9, (placements.length - i) * 0.05) }}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 border ${
                  i === 0 ? 'bg-white/10 border-white/25' : 'bg-black/25 border-white/10'
                } ${voided ? 'opacity-45' : ''}`}
              >
                <span
                  style={{ backgroundColor: medal[i] ?? 'rgba(255,255,255,0.12)', color: i < 3 ? '#1a1208' : '#FAF6F7' }}
                  className="w-9 h-9 shrink-0 rounded-full flex items-center justify-center text-xs font-bold font-mono"
                >
                  {ordinal(i + 1)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`truncate font-serif ${i === 0 ? 'text-2xl font-bold' : 'text-lg font-semibold'} text-[var(--text-main)] ${voided ? 'line-through' : ''}`}>
                    {w.name}
                  </p>
                  {hasDepartmentValue(w.department) && (
                    <p style={{ color: goldColor }} className="text-xs truncate">{w.department}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onToggleVoid(w.id)}
                  title={voided ? 'Restore this winner' : 'Mark absent / void'}
                  className="shrink-0 p-1.5 rounded-md text-[#C9AEB7] hover:text-[var(--text-main)] hover:bg-white/10"
                  aria-label={voided ? `Restore ${w.name}` : `Void ${w.name}`}
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </motion.li>
            );
          })}
        </ol>

        <div className="px-5 py-4 flex flex-col sm:flex-row gap-2.5 justify-center">
          <button
            type="button"
            onClick={onKeepAll}
            style={{ backgroundColor: primaryColor }}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg hover:brightness-110 text-white text-sm font-semibold"
          >
            <Check className="w-4 h-4" /> Keep all in Pool &amp; Continue
          </button>
          <button
            type="button"
            onClick={onRemoveAll}
            style={{ borderColor: hexToRgba(goldColor, 0.42), backgroundColor: hexToRgba(bgBase, 0.65) }}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg border hover:bg-white/10 text-[var(--text-main)] text-sm font-medium"
          >
            <UserMinus style={{ color: goldColor }} className="w-4 h-4" /> Remove all winners from Pool
          </button>
        </div>
      </motion.div>
    </div>
  );
}
