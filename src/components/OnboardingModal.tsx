import { ArrowRight, Check, Sparkles, Users, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CelebrationSettings, DrawMode, Participant } from '../types/raffle';
import { OCCASION_TEMPLATES, OccasionTemplate } from '../utils/occasions';
import { createId } from '../utils/storage';

interface OnboardingModalProps {
  onSelectOccasion: (patch: Partial<CelebrationSettings>) => void;
  onComplete: (options: {
    participants?: Participant[];
    drawMode?: DrawMode;
    winnerCount?: number;
  }) => void;
  onSkip: () => void;
}

export function OnboardingModal({
  onSelectOccasion,
  onComplete,
  onSkip,
}: OnboardingModalProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [selectedId, setSelectedId] = useState<string>('classroom');
  const [namesText, setNamesText] = useState('');
  const [drawMode, setDrawMode] = useState<DrawMode>('wheel');
  const [winnerCount, setWinnerCount] = useState(1);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onSkip();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onSkip]);

  const handlePickTemplate = (tpl: OccasionTemplate) => {
    setSelectedId(tpl.id);
    onSelectOccasion(tpl.settings);
  };

  const handleFinish = () => {
    const lines = namesText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    let parsed: Participant[] | undefined;
    if (lines.length > 0) {
      parsed = lines.map((line) => {
        const sep = line.includes('\t')
          ? '\t'
          : line.includes(' - ')
            ? ' - '
            : line.includes(',')
              ? ','
              : null;
        if (sep) {
          const [namePart, ...rest] = line.split(sep);
          return {
            id: createId('entry'),
            name: namePart.trim(),
            department: rest.join(sep).trim(),
            active: true,
          };
        }
        return { id: createId('entry'), name: line, department: '', active: true };
      });
    }

    onComplete({
      participants: parsed,
      drawMode,
      winnerCount: Math.max(1, winnerCount),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <div className="gala-panel relative w-full max-w-2xl max-h-[92dvh] flex flex-col overflow-hidden rounded-2xl shadow-2xl">
        <button
          type="button"
          onClick={onSkip}
          aria-label="Skip quick setup"
          className="absolute top-3.5 right-3.5 z-10 p-2 rounded-lg text-[#C9AEB7] hover:text-[var(--text-main)] hover:bg-white/10 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="shrink-0 px-5 sm:px-7 pt-5 sm:pt-6 pb-3 pr-12">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[var(--stage-gold)]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Quick Setup · Step {step} of 2</span>
          </div>

          {step === 1 ? (
            <>
              <h2
                id="onboarding-title"
                className="mt-2 font-serif text-2xl sm:text-3xl font-bold text-[var(--text-main)]"
              >
                What&apos;s the occasion?
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-[#C9AEB7]">
                Pick a starting look — it sets light/dark mode, fonts, race style, and labels. You can
                customize everything anytime.
              </p>
            </>
          ) : (
            <>
              <h2
                id="onboarding-title"
                className="mt-2 font-serif text-2xl sm:text-3xl font-bold text-[var(--text-main)]"
              >
                Paste your participants
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-[#C9AEB7]">
                One name per line (optional group after a comma or dash, e.g.{' '}
                <span className="font-mono text-[var(--text-main)]">Alex Rivera - Section A</span>).
                Leave blank to try with sample names.
              </p>
            </>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-2">
          {step === 1 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pb-2">
              {OCCASION_TEMPLATES.map((tpl) => {
                const active = selectedId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handlePickTemplate(tpl)}
                    className={`text-left p-3.5 rounded-xl border transition-all ${
                      active
                        ? 'border-[var(--stage-gold)] bg-white/10 ring-1 ring-[var(--stage-gold)]/50'
                        : 'border-white/14 bg-black/25 hover:border-white/30'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[var(--text-main)]">
                        {tpl.label}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/10 text-[#C9AEB7]">
                          {tpl.badge}
                        </span>
                        {active && <Check className="w-4 h-4 text-[var(--stage-gold)]" />}
                      </div>
                    </div>
                    <p className="mt-1 text-xs text-[#C9AEB7] leading-snug">{tpl.tagline}</p>
                    <div className="mt-2.5 flex items-center gap-1.5">
                      {tpl.swatch.map((hex, i) => (
                        <span
                          key={i}
                          className="w-4 h-4 rounded-full border border-white/25"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3 pb-2">
              <textarea
                rows={6}
                value={namesText}
                onChange={(e) => setNamesText(e.target.value)}
                placeholder={'Alex Rivera\nSam Taylor\nJamie Chen\nMorgan Lee'}
                aria-label="Paste participant names, one per line"
                className="w-full p-3 rounded-xl bg-black/35 border border-white/15 text-sm text-[var(--text-main)] placeholder:text-[#C9AEB7]/45 focus:outline-none focus:border-[var(--stage-gold)]"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <span className="block text-xs font-medium text-[#C9AEB7]">Draw style</span>
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/35 border border-white/14">
                    <button
                      type="button"
                      onClick={() => setDrawMode('wheel')}
                      className={`py-2 rounded-lg text-xs font-medium transition-colors ${
                        drawMode === 'wheel'
                          ? 'gala-primary-btn'
                          : 'text-[#C9AEB7] hover:text-[var(--text-main)]'
                      }`}
                    >
                      Spin the Wheel
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawMode('reindeer')}
                      className={`py-2 rounded-lg text-xs font-medium transition-colors ${
                        drawMode === 'reindeer'
                          ? 'gala-primary-btn'
                          : 'text-[#C9AEB7] hover:text-[var(--text-main)]'
                      }`}
                    >
                      3D Race
                    </button>
                  </div>
                </div>

                <label className="space-y-1 block">
                  <span className="flex items-center gap-1.5 text-xs font-medium text-[#C9AEB7]">
                    <Users className="w-3.5 h-3.5" />
                    Winners per draw
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={winnerCount}
                    onChange={(e) => setWinnerCount(Math.max(1, Math.floor(Number(e.target.value) || 1)))}
                    className="w-full px-3 py-2.5 rounded-xl bg-black/35 border border-white/14 text-xs font-mono text-[var(--text-main)] focus:outline-none focus:border-[var(--stage-gold)]"
                  />
                </label>
              </div>
            </div>
          )}
        </div>

        <div className="shrink-0 px-5 sm:px-7 py-4 border-t gala-hairline flex items-center justify-between gap-3">
          {step === 1 ? (
            <>
              <button
                type="button"
                onClick={onSkip}
                className="min-h-[38px] px-2 text-xs text-[#C9AEB7] hover:text-[var(--text-main)] transition-colors"
              >
                Skip setup
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl gala-primary-btn text-sm font-semibold"
              >
                Next: Add Names
                <ArrowRight className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="min-h-[38px] px-2 text-xs text-[#C9AEB7] hover:text-[var(--text-main)] transition-colors"
              >
                ← Back
              </button>
              <button
                type="button"
                onClick={handleFinish}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl gala-primary-btn text-sm font-semibold"
              >
                <Check className="w-4 h-4" />
                Launch Stage
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
