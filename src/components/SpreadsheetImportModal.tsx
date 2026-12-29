import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, FileSpreadsheet, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ParsedSpreadsheetData, Participant } from '../types/raffle';
import { analyzeImportDuplicates, extractParticipantsFromSheet } from '../utils/spreadsheet';

interface SpreadsheetImportModalProps {
  data: ParsedSpreadsheetData;
  existingParticipants: Participant[];
  onConfirmImport: (imported: Participant[], mode: 'replace' | 'append') => void;
  onCancel: () => void;
}

export function SpreadsheetImportModal({
  data,
  existingParticipants,
  onConfirmImport,
  onCancel,
}: SpreadsheetImportModalProps) {
  const [nameCol, setNameCol] = useState<number>(data.detectedNameIndex);
  const [deptCol, setDeptCol] = useState<number>(data.detectedDeptIndex);
  const [importMode, setImportMode] = useState<'replace' | 'append'>('replace');
  const [skipDuplicates, setSkipDuplicates] = useState<boolean>(true);
  const [showDuplicateList, setShowDuplicateList] = useState<boolean>(false);

  const rawExtracted = useMemo(
    () => extractParticipantsFromSheet(data, nameCol, deptCol),
    [data, nameCol, deptCol]
  );

  const duplicateAnalysis = useMemo(
    () => analyzeImportDuplicates(rawExtracted, existingParticipants, importMode),
    [rawExtracted, existingParticipants, importMode]
  );

  const finalToImport = skipDuplicates
    ? duplicateAnalysis.uniqueParticipants
    : rawExtracted;

  const previewRows = finalToImport.slice(0, 6);
  const hasDuplicates = duplicateAnalysis.duplicates.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#0B0508]/80 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[92dvh] flex flex-col rounded-2xl border border-[#F2A7BE]/20 bg-[#1B0E15] shadow-[0_28px_80px_rgba(0,0,0,0.7)] overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[#F2A7BE]/14 shrink-0">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#E5C17B] font-medium">
              <FileSpreadsheet className="w-4 h-4" />
              <span>Spreadsheet Column &amp; Duplicate Check</span>
            </div>
            <h2
              id="import-modal-title"
              className="mt-1 font-serif text-2xl text-[var(--text-main)] font-semibold"
            >
              Confirm Roster Mapping
            </h2>
            <p className="mt-1 text-xs text-[#C9AEB7] flex flex-wrap items-center gap-2">
              <span className="truncate max-w-[260px]">{data.fileName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{rawExtracted.length} rows found</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close import modal"
            className="p-2 rounded-lg text-[#C9AEB7] hover:text-[var(--text-main)] hover:bg-white/5 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="px-6 py-5 space-y-5 overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="name-column-select"
                className="block text-xs font-medium text-[var(--text-main)] mb-1.5"
              >
                Name Column (Row 1 Header)
              </label>
              <select
                id="name-column-select"
                value={nameCol}
                onChange={(e) => setNameCol(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-lg bg-[#12090E] border border-[#F2A7BE]/20 text-sm text-[var(--text-main)] focus:outline-none focus:border-[#E5C17B]"
              >
                {data.headers.map((header, idx) => (
                  <option key={`${header}-${idx}`} value={idx}>
                    Column {idx + 1}: {header}
                    {idx === data.detectedNameIndex ? ' (Auto-detected)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="dept-column-select"
                className="block text-xs font-medium text-[var(--text-main)] mb-1.5"
              >
                Department / College Column
              </label>
              <select
                id="dept-column-select"
                value={deptCol}
                onChange={(e) => setDeptCol(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-lg bg-[#12090E] border border-[#F2A7BE]/20 text-sm text-[var(--text-main)] focus:outline-none focus:border-[#E5C17B]"
              >
                <option value={-1}>None — Leave blank</option>
                {data.headers.map((header, idx) => (
                  <option key={`${header}-${idx}`} value={idx}>
                    Column {idx + 1}: {header}
                    {idx === data.detectedDeptIndex ? ' (Auto-detected)' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Replace vs Append Segmented Control */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-xs text-[#C9AEB7]">
              Current active pool has{' '}
              <span className="font-mono tabular-nums text-[var(--text-main)]">
                {existingParticipants.length}
              </span>{' '}
              {existingParticipants.length === 1 ? 'entry' : 'entries'}.
            </span>

            <div className="inline-flex items-center p-1 rounded-lg bg-[#12090E] border border-[#F2A7BE]/15">
              <button
                type="button"
                onClick={() => setImportMode('replace')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  importMode === 'replace'
                    ? 'gala-primary-btn'
                    : 'text-[#C9AEB7] hover:text-[var(--text-main)]'
                }`}
              >
                Replace Roster
              </button>
              <button
                type="button"
                onClick={() => setImportMode('append')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  importMode === 'append'
                    ? 'gala-primary-btn'
                    : 'text-[#C9AEB7] hover:text-[var(--text-main)]'
                }`}
              >
                Append to Roster
              </button>
            </div>
          </div>

          {/* Duplicate Name Detection Guard */}
          {hasDuplicates ? (
            <div className="rounded-xl border border-[#E5C17B]/40 bg-[#2C151F]/80 p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <AlertTriangle className="w-4 h-4 text-[#E5C17B] shrink-0 mt-0.5" />
                  <div className="text-xs space-y-0.5">
                    <p className="font-semibold text-[var(--text-main)]">
                      {duplicateAnalysis.duplicates.length}{' '}
                      {duplicateAnalysis.duplicates.length === 1
                        ? 'duplicate name detected'
                        : 'duplicate names detected'}
                    </p>
                    <p className="text-[#C9AEB7]">
                      {[
                        duplicateAnalysis.withinFileCount > 0
                          ? `${duplicateAnalysis.withinFileCount} repeated inside file`
                          : null,
                        duplicateAnalysis.existingRosterCount > 0
                          ? `${duplicateAnalysis.existingRosterCount} already in current roster`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-[var(--text-main)] cursor-pointer select-none shrink-0">
                  <input
                    type="checkbox"
                    checked={skipDuplicates}
                    onChange={(e) => setSkipDuplicates(e.target.checked)}
                    className="rounded accent-[#B51A3E] w-4 h-4 cursor-pointer"
                  />
                  <span>Skip duplicates automatically</span>
                </label>
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setShowDuplicateList((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#E5C17B] hover:text-[#F8E3AE] transition-colors"
                >
                  {showDuplicateList ? (
                    <>
                      <ChevronUp className="w-3.5 h-3.5" />
                      Hide flagged duplicates
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-3.5 h-3.5" />
                      Inspect {duplicateAnalysis.duplicates.length} flagged{' '}
                      {duplicateAnalysis.duplicates.length === 1 ? 'name' : 'names'}
                    </>
                  )}
                </button>

                {showDuplicateList && (
                  <div className="mt-2.5 max-h-36 overflow-y-auto rounded-lg border border-[#F2A7BE]/14 bg-[#12090E]/80 divide-y divide-[#F2A7BE]/10 text-xs">
                    {duplicateAnalysis.duplicates.map((dup, idx) => (
                      <div
                        key={`${dup.name}-${idx}`}
                        className="px-3 py-2 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <span className="text-[var(--text-main)] font-medium">{dup.name}</span>
                          {dup.department && (
                            <span className="text-[#C9AEB7] ml-2">· {dup.department}</span>
                          )}
                        </div>
                        <span className="text-[11px] text-[#E5C17B] whitespace-nowrap shrink-0">
                          {dup.reason === 'within-file' ? 'Repeated in file' : 'Already in roster'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            rawExtracted.length > 0 && (
              <div className="flex items-center gap-2 text-xs text-[#C9AEB7]">
                <CheckCircle2 className="w-4 h-4 text-[#E5C17B] shrink-0" />
                <span>No duplicate names detected — all {rawExtracted.length} entries are unique.</span>
              </div>
            )
          )}

          {/* Live Parsed Row Preview Table */}
          <div className="rounded-xl border border-[#F2A7BE]/14 bg-[#12090E]/70 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-[#F2A7BE]/12 flex items-center justify-between text-xs text-[#C9AEB7]">
              <span>Live Import Preview</span>
              <span className="font-mono tabular-nums">
                Showing {previewRows.length} of {finalToImport.length} to import
              </span>
            </div>

            {previewRows.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-[#C9AEB7]">
                {rawExtracted.length > 0 && skipDuplicates
                  ? 'All names in this file are already in the current roster.'
                  : 'No names found in the selected column. Choose another header above.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#F2A7BE]/10 text-xs text-[#C9AEB7]">
                      <th className="py-2 px-4 font-medium w-12">#</th>
                      <th className="py-2 px-4 font-medium">Name</th>
                      <th className="py-2 px-4 font-medium">Department</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2A7BE]/8">
                    {previewRows.map((entry, idx) => (
                      <tr key={entry.id}>
                        <td className="py-2 px-4 font-mono tabular-nums text-xs text-[#C9AEB7]">
                          {idx + 1}
                        </td>
                        <td className="py-2 px-4 text-[var(--text-main)] font-medium">{entry.name}</td>
                        <td className="py-2 px-4 text-[#C9AEB7]">
                          {entry.department || <span className="text-[#C9AEB7]/45">—</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-6 py-4 border-t border-[#F2A7BE]/14 bg-[#140A10] flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2.5 rounded-lg text-sm font-medium text-[#C9AEB7] hover:text-[var(--text-main)] hover:bg-white/5 transition-colors whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={finalToImport.length === 0}
            onClick={() => onConfirmImport(finalToImport, importMode)}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg gala-primary-btn disabled:opacity-40 text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <CheckCircle2 className="w-4 h-4" />
            Import {finalToImport.length}{' '}
            {skipDuplicates && hasDuplicates ? 'Unique ' : ''}
            {finalToImport.length === 1 ? 'Participant' : 'Participants'}
          </button>
        </div>
      </div>
    </div>
  );
}
