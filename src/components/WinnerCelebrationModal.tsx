import { Check, Edit3, RotateCcw, UserMinus, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { RaceThemeType, WinnerRecord } from '../types/raffle';
import { getSampleIconUrl } from '../utils/sampleIcons';
import { hasDepartmentValue, hexToRgba } from '../utils/storage';

interface WinnerCelebrationModalProps {
  winner: WinnerRecord;
  logoUrl?: string;
  congratsHeading?: string;
  raceTheme?: RaceThemeType;
  primaryColor?: string;
  accentSoft?: string;
  goldColor?: string;
  bgMid?: string;
  bgBase?: string;
  onKeepInPool: () => void;
  onRemoveFromPool: () => void;
  onVoidAbsentDraw: () => void;
  onUpdateMessage?: (message: string) => void;
  /** Multi-winner batch progress (1-based index of the current winner) */
  batchIndex?: number;
  batchTotal?: number;
  onEndBatch?: () => void;
}

export function WinnerCelebrationModal({
  winner,
  logoUrl,
  congratsHeading = 'Congratulations!',
  raceTheme = 'reindeer',
  primaryColor = '#B51A3E',
  accentSoft = '#F2A7BE',
  goldColor = '#E5C17B',
  bgMid = '#3C0E1E',
  bgBase = '#12090E',
  onKeepInPool,
  onRemoveFromPool,
  onVoidAbsentDraw,
  onUpdateMessage,
  batchIndex = 1,
  batchTotal = 1,
  onEndBatch,
}: WinnerCelebrationModalProps) {
  const [isEditingMessage, setIsEditingMessage] = useState(false);
  const [draftMessage, setDraftMessage] = useState(winner.celebrationMessage);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isEditingMessage) onKeepInPool();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isEditingMessage, onKeepInPool]);

  const resolvedLogo = logoUrl || getSampleIconUrl(undefined);
  const showDepartment = hasDepartmentValue(winner.department);
  const formattedTime = new Date(winner.drawnAt).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  const inBatch = batchTotal > 1;
  const hasMore = inBatch && batchIndex < batchTotal;

  const modeLabel =
    winner.mode === 'wheel'
      ? 'Spin the Wheel'
      : raceTheme === 'ducks'
        ? '3D Rubber Duck Race'
        : raceTheme === 'cars' || raceTheme === 'comets' ? '3D Car Race' : raceTheme === 'marbles' ? '3D Marble Race' : '3D Reindeer Race';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#070408]/80 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="winner-modal-title"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        style={{
          borderColor: hexToRgba(goldColor, 0.38),
          background: `linear-gradient(180deg, ${bgMid} 0%, ${bgBase} 100%)`,
        }}
        className="relative w-full max-w-2xl max-h-[92dvh] overflow-y-auto rounded-2xl border shadow-[0_32px_90px_rgba(0,0,0,0.75)]"
      >
        {/* Top gold hairline sheen */}
        <div
          style={{
            background: `linear-gradient(90deg, transparent 0%, ${goldColor} 50%, transparent 100%)`,
          }}
          className="h-[2px] w-full"
        />

        {/* Subtle close button (defaults to keeping winner in pool) */}
        <button
          type="button"
          onClick={onKeepInPool}
          aria-label="Close celebration overlay"
          className="absolute top-4 right-4 p-2 rounded-lg text-[#C9AEB7] hover:text-[var(--text-main)] hover:bg-white/5 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="px-6 py-8 sm:px-12 sm:py-10 text-center">
          {/* Dynamic Event Emblem Crest */}
          <div className="mx-auto mb-5 w-16 h-16 rounded-full p-1 bg-gradient-to-br from-[#F5DDA4] via-[#C99C4E] to-[#8C6426] shadow-lg">
            <div className="w-full h-full rounded-full bg-[#FAF6F7] flex items-center justify-center overflow-hidden p-0.5">
              <img
                src={resolvedLogo}
                alt="Event Emblem"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover rounded-full"
              />
            </div>
          </div>

          {/* Unboxed ceremonial metadata line */}
          <div
            style={{ color: hexToRgba(goldColor, 0.92) }}
            className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs font-mono tabular-nums tracking-wide"
          >
            {inBatch && (
              <>
                <span className="font-bold">Winner {batchIndex} of {batchTotal}</span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span>Draw #{winner.drawNumber}</span>
            <span aria-hidden="true">·</span>
            <span>{modeLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{formattedTime}</span>
          </div>

          {/* Dynamic Editorial Italic Congratulations Heading */}
          <p
            style={{ color: accentSoft }}
            className="mt-3 font-serif italic text-3xl sm:text-4xl tracking-tight"
          >
            {congratsHeading.trim() || 'Congratulations!'}
          </p>

          {/* Winner Full Name (LED big-screen scale) */}
          <h2
            id="winner-modal-title"
            className="mt-3 font-serif text-4xl sm:text-5xl lg:text-[3.5rem] font-bold leading-tight text-[var(--text-main)] [text-wrap:balance] drop-shadow-[0_2px_14px_rgba(0,0,0,0.65)]"
          >
            {winner.name}
          </h2>

          {/* Winner Department (omitted cleanly when participant has no department/team) */}
          {showDepartment && (
            <p
              style={{ color: goldColor }}
              className="mt-2.5 text-base sm:text-xl font-medium tracking-wide"
            >
              {winner.department}
            </p>
          )}

          {/* Delicate hairline divider */}
          <div
            style={{
              background: `linear-gradient(90deg, transparent 0%, ${hexToRgba(goldColor, 0.45)} 50%, transparent 100%)`,
            }}
            className="my-6 h-px w-32 mx-auto"
          />

          {/* Custom Celebration Message (still editable inline) */}
          {isEditingMessage ? (
            <div className="mx-auto max-w-md space-y-2.5 text-left">
              <textarea
                rows={3}
                value={draftMessage}
                onChange={(e) => setDraftMessage(e.target.value)}
                aria-label="Edit celebration message"
                className="w-full p-3 rounded-lg bg-black/45 border border-white/20 text-sm text-[var(--text-main)] leading-relaxed focus:outline-none focus:border-[#E5C17B]"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDraftMessage(winner.celebrationMessage);
                    setIsEditingMessage(false);
                  }}
                  className="px-3 py-1.5 rounded-md text-xs text-[#C9AEB7] hover:text-[var(--text-main)] hover:bg-white/5 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!draftMessage.trim()}
                  onClick={() => {
                    onUpdateMessage?.(draftMessage);
                    setIsEditingMessage(false);
                  }}
                  style={{ backgroundColor: primaryColor }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold text-[var(--text-main)] hover:brightness-110 disabled:opacity-40 transition-all"
                >
                  <Check className="w-3.5 h-3.5" />
                  Save Message
                </button>
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-md space-y-2">
              <p className="text-sm sm:text-base leading-relaxed text-[#EADCE1]">
                {winner.celebrationMessage}
              </p>
              {onUpdateMessage && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftMessage(winner.celebrationMessage);
                    setIsEditingMessage(true);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] text-[#C9AEB7]/65 hover:text-[var(--text-main)] transition-colors"
                >
                  <Edit3 className="w-3 h-3" />
                  Edit message
                </button>
              )}
            </div>
          )}

          {/* Explicit Manual Winner Removal Choices */}
          <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
            <button
              type="button"
              onClick={onKeepInPool}
              style={{ backgroundColor: primaryColor }}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg hover:brightness-110 text-white text-sm font-semibold transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C17B]"
            >
              <Check className="w-4 h-4" />
              {hasMore ? `Next Winner (${batchIndex + 1} of ${batchTotal})` : inBatch ? 'Finish' : 'Keep in Pool & Continue'}
            </button>

            <button
              type="button"
              onClick={onRemoveFromPool}
              style={{
                borderColor: hexToRgba(goldColor, 0.42),
                backgroundColor: hexToRgba(bgBase, 0.65),
              }}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg border hover:bg-white/10 text-[var(--text-main)] text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C17B]"
            >
              <UserMinus style={{ color: goldColor }} className="w-4 h-4" />
              {hasMore ? 'Remove from Pool & Next' : 'Remove Winner from Pool'}
            </button>
          </div>

          <div className="mt-4 flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={onVoidAbsentDraw}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C9AEB7] hover:text-[var(--text-main)] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {inBatch ? 'Winner Absent? Void & Redraw this spot' : 'Winner Absent or Wrong Draw? Void & Keep in Pool'}
            </button>
            {hasMore && onEndBatch && (
              <button
                type="button"
                onClick={onEndBatch}
                className="text-xs text-[#C9AEB7]/70 hover:text-[var(--text-main)] transition-colors"
              >
                Stop here (skip remaining {batchTotal - batchIndex})
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
