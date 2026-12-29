import {
  Archive,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  FileJson,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import {
  CelebrationSettings,
  Participant,
  RaffleSessionRecord,
  WinnerRecord,
} from '../types/raffle';
import {
  exportAllSessionsToJson,
  exportSessionToJson,
  parseImportedSessionsJson,
} from '../utils/offlineDb';
import { exportWinnersToCSV, exportWinnersToExcel } from '../utils/spreadsheet';
import { hasDepartmentValue } from '../utils/storage';

interface HistoryPanelProps {
  sessions: RaffleSessionRecord[];
  currentParticipants: Participant[];
  currentWinners: WinnerRecord[];
  settings: CelebrationSettings;
  isBusy: boolean;
  onSaveSession: (name: string) => Promise<void>;
  onRestoreSession: (session: RaffleSessionRecord) => void;
  onDeleteSession: (id: string) => Promise<void>;
  onImportSessions: (sessions: RaffleSessionRecord[]) => Promise<void>;
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function HistoryPanel({
  sessions,
  currentParticipants,
  currentWinners,
  settings,
  isBusy,
  onSaveSession,
  onRestoreSession,
  onDeleteSession,
  onImportSessions,
}: HistoryPanelProps) {
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const [sessionName, setSessionName] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmRestoreId, setConfirmRestoreId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeParticipantCount = currentParticipants.filter((p) => p.active).length;

  const defaultSuggestedName = () => {
    const base =
      settings.eventHeading.trim() || settings.institutionTitle.trim() || 'Raffle Session';
    const shortDate = new Date().toLocaleDateString([], { month: 'short', day: 'numeric' });
    return `${base} · ${shortDate}`;
  };

  const handleSaveSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (currentParticipants.length === 0 && currentWinners.length === 0) return;
    const finalName = sessionName.trim() || defaultSuggestedName();
    await onSaveSession(finalName);
    setSessionName('');
    setError(null);
    setNotice(
      `Saved "${finalName}" (${currentParticipants.length} entries, ${currentWinners.length} winners) offline.`
    );
  };

  const handleImportFile = async (file: File) => {
    setError(null);
    setNotice(null);
    try {
      const text = await file.text();
      const imported = parseImportedSessionsJson(text);
      await onImportSessions(imported);
      setNotice(
        `Imported ${imported.length} archived ${imported.length === 1 ? 'session' : 'sessions'} into History.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to read that history backup file.'
      );
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <input
        ref={importInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleImportFile(file);
          e.target.value = '';
        }}
      />

      {/* Top Save Snapshot & Backup Controls */}
      <div className="p-4 border-b gala-hairline space-y-3">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[var(--text-main)]">Save Raffle Snapshot</span>
          <span className="font-mono tabular-nums text-[11px] text-[#C9AEB7]">
            {activeParticipantCount}/{currentParticipants.length} entries · {currentWinners.length}{' '}
            {currentWinners.length === 1 ? 'winner' : 'winners'}
          </span>
        </div>

        <form onSubmit={handleSaveSnapshot} className="space-y-2">
          <input
            type="text"
            value={sessionName}
            onChange={(e) => setSessionName(e.target.value)}
            disabled={isBusy}
            placeholder={defaultSuggestedName()}
            aria-label="Raffle session archive name"
            className="w-full px-3 py-2 rounded-lg bg-black/35 border border-white/15 text-xs text-[var(--text-main)] placeholder:text-[#C9AEB7]/50 focus:outline-none focus:border-[var(--stage-gold)]"
          />

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={isBusy || (currentParticipants.length === 0 && currentWinners.length === 0)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg gala-primary-btn disabled:opacity-40 text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Archive className="w-3.5 h-3.5" />
              Save Current Session
            </button>

            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              title="Import saved sessions from a .json backup"
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-black/30 hover:bg-white/[0.08] border border-white/12 text-xs font-medium text-[#C9AEB7] hover:text-[var(--text-main)] transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              Import
            </button>

            {sessions.length > 0 && (
              <button
                type="button"
                onClick={() => exportAllSessionsToJson(sessions)}
                title="Download all archived sessions as a portable .json backup"
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-black/30 hover:bg-white/[0.08] border border-white/12 text-xs font-medium text-[#C9AEB7] hover:text-[var(--text-main)] transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-[var(--stage-gold)]" />
                Backup
              </button>
            )}
          </div>
        </form>

        {notice && (
          <div className="p-2.5 rounded-lg bg-black/40 border border-[var(--stage-gold)]/35 flex items-center justify-between gap-2 text-[11px] text-[#EADCE1]">
            <div className="flex items-center gap-2 min-w-0">
              <Check className="w-3.5 h-3.5 text-[var(--stage-gold)] shrink-0" />
              <span className="leading-snug">{notice}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss history notice"
              className="text-[#C9AEB7] hover:text-[var(--text-main)] shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {error && (
          <div className="p-2.5 rounded-lg bg-[#6E132B]/40 border border-[#F2A7BE]/30 flex items-center justify-between gap-2 text-[11px] text-[var(--text-main)]">
            <span className="leading-snug">{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="Dismiss history error"
              className="text-[#F2A7BE] hover:text-white shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Scrollable Saved Sessions List */}
      <div className="flex-1 overflow-y-auto divide-y divide-white/[0.08] px-4">
        {sessions.length === 0 ? (
          <div className="py-14 text-center space-y-2">
            <p className="font-serif text-lg text-[var(--text-main)]">No saved sessions yet</p>
            <p className="text-xs text-[#C9AEB7] max-w-[260px] mx-auto leading-relaxed">
              Archive your participant roster and winner history here for offline record-keeping,
              multi-day resumption, or JSON backups.
            </p>
          </div>
        ) : (
          sessions.map((session) => {
            const isExpanded = expandedId === session.id;
            const confirmedWinners = session.winners.filter(
              (w) => w.status !== 'absent_voided'
            ).length;
            const voidedWinners = session.winners.length - confirmedWinners;
            const activeInSession = session.participants.filter((p) => p.active).length;

            return (
              <div key={session.id} className="py-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[var(--text-main)] truncate">{session.name}</p>
                    <p className="mt-0.5 text-[11px] font-mono tabular-nums text-[#C9AEB7] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      <span>{formatDateTime(session.savedAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{session.participants.length} entries</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[var(--stage-gold)]">
                        {session.winners.length}{' '}
                        {session.winners.length === 1 ? 'winner' : 'winners'}
                      </span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : session.id)}
                    aria-expanded={isExpanded}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] text-[#C9AEB7] hover:text-[var(--text-main)] hover:bg-white/5 transition-colors whitespace-nowrap shrink-0"
                  >
                    {isExpanded ? (
                      <>
                        Hide
                        <ChevronUp className="w-3.5 h-3.5" />
                      </>
                    ) : (
                      <>
                        Inspect
                        <ChevronDown className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                </div>

                {/* Expanded Audit Preview */}
                {isExpanded && (
                  <div className="p-2.5 rounded-lg bg-black/35 border border-white/10 space-y-2 text-[11px]">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[#C9AEB7] font-mono tabular-nums">
                      <span>Active pool: {activeInSession}</span>
                      <span aria-hidden="true">·</span>
                      <span>Confirmed: {confirmedWinners}</span>
                      {voidedWinners > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[var(--stage-accent-soft)]">
                            Voided: {voidedWinners}
                          </span>
                        </>
                      )}
                    </div>

                    {session.winners.length === 0 ? (
                      <p className="text-[#C9AEB7]/75">
                        Roster snapshot only — no winners recorded yet in this session.
                      </p>
                    ) : (
                      <div className="max-h-36 overflow-y-auto divide-y divide-white/[0.06] pr-1">
                        {session.winners.map((w) => (
                          <div
                            key={w.id}
                            className="py-1.5 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <span className="font-mono tabular-nums text-[var(--stage-gold)] mr-1.5">
                                #{w.drawNumber}
                              </span>
                              <span
                                className={
                                  w.status === 'absent_voided'
                                    ? 'text-[#C9AEB7] line-through'
                                    : 'text-[var(--text-main)] font-medium'
                                }
                              >
                                {w.name}
                              </span>
                              {hasDepartmentValue(w.department) && (
                                <span className="text-[#C9AEB7] ml-1.5">· {w.department}</span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Inline Restore / Delete Confirmation or Action Row */}
                {confirmRestoreId === session.id ? (
                  <div className="p-2 rounded-lg bg-black/45 border border-[var(--stage-gold)]/35 flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-[var(--text-main)]">Replace current roster &amp; winners?</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          onRestoreSession(session);
                          setConfirmRestoreId(null);
                          setNotice(
                            `Restored "${session.name}" (${session.participants.length} entries, ${session.winners.length} winners).`
                          );
                        }}
                        className="text-[var(--stage-gold)] font-semibold hover:underline whitespace-nowrap"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRestoreId(null)}
                        className="text-[#C9AEB7] hover:text-white whitespace-nowrap"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : confirmDeleteId === session.id ? (
                  <div className="p-2 rounded-lg bg-black/45 border border-[var(--stage-accent-soft)]/35 flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-[var(--text-main)]">Delete this saved session?</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          await onDeleteSession(session.id);
                          setConfirmDeleteId(null);
                          setNotice(`Deleted archived session "${session.name}".`);
                        }}
                        className="text-[var(--stage-accent-soft)] font-semibold hover:underline whitespace-nowrap"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="text-[#C9AEB7] hover:text-white whitespace-nowrap"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setConfirmDeleteId(null);
                        setConfirmRestoreId(session.id);
                      }}
                      className="inline-flex items-center gap-1 text-[var(--stage-gold)] hover:brightness-110 font-semibold transition-colors whitespace-nowrap disabled:opacity-40"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Restore Session
                    </button>

                    <div className="flex items-center gap-2.5">
                      {session.winners.length > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={() => exportWinnersToExcel(session.winners, session.name)}
                            className="text-[#C9AEB7] hover:text-[var(--text-main)] transition-colors whitespace-nowrap"
                          >
                            Excel
                          </button>
                          <button
                            type="button"
                            onClick={() => exportWinnersToCSV(session.winners, session.name)}
                            className="text-[#C9AEB7] hover:text-[var(--text-main)] transition-colors whitespace-nowrap"
                          >
                            CSV
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => exportSessionToJson(session)}
                        title="Export full session (participants & winners) as .json"
                        className="inline-flex items-center gap-1 text-[#C9AEB7] hover:text-[var(--text-main)] transition-colors whitespace-nowrap"
                      >
                        <FileJson className="w-3 h-3" />
                        JSON
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmRestoreId(null);
                          setConfirmDeleteId(session.id);
                        }}
                        title="Delete archived session"
                        aria-label={`Delete session ${session.name}`}
                        className="min-w-[34px] min-h-[34px] sm:min-w-0 sm:min-h-0 p-1.5 sm:p-1 rounded flex items-center justify-center text-[#C9AEB7]/70 hover:text-[var(--stage-accent-soft)] hover:bg-white/5 transition-colors"
                      >
                        <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Quiet Offline Storage Footer */}
      <div className="px-4 py-3 border-t gala-hairline bg-black/25 flex items-center justify-between text-xs text-[#C9AEB7]/75">
        <span>Offline local archive (IndexedDB)</span>
        <span className="font-mono tabular-nums">
          {sessions.length} {sessions.length === 1 ? 'session' : 'sessions'}
        </span>
      </div>
    </div>
  );
}
