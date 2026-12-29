import * as XLSX from 'xlsx';
import { ParsedSpreadsheetData, Participant, SAMPLE_PARTICIPANTS, WinnerRecord } from '../types/raffle';
import { createId, hasDepartmentValue } from './storage';

function normalizeHeader(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function slugifyFileName(label: string): string {
  const cleaned = label
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || 'Event_Raffle';
}

/**
 * Scores Row 1 column headers to automatically detect the Name and Department columns.
 */
export function detectColumnIndices(headers: string[]): {
  detectedNameIndex: number;
  detectedDeptIndex: number;
} {
  const exactNameMatches = [
    'name',
    'full name',
    'fullname',
    'participant',
    'participant name',
    'employee name',
    'faculty name',
    'staff name',
    'attendee',
    'attendee name',
    'member',
    'employee',
    'faculty',
    'staff',
  ];

  const exactDeptMatches = [
    'department',
    'dept',
    'college',
    'office',
    'unit',
    'division',
    'college department',
    'department office',
    'program',
    'school',
    'cluster',
    'section',
    'team',
    'group',
    'organization',
    'affiliation',
  ];

  let bestNameIdx = -1;
  let bestNameScore = 0;

  let bestDeptIdx = -1;
  let bestDeptScore = 0;

  headers.forEach((rawHeader, idx) => {
    const h = normalizeHeader(rawHeader);
    if (!h) return;

    let nameScore = 0;
    if (exactNameMatches.includes(h)) {
      nameScore = h === 'name' || h === 'full name' ? 100 : 90;
    } else if (
      h.includes('name') &&
      !h.includes('dept') &&
      !h.includes('department') &&
      !h.includes('college') &&
      !h.includes('office') &&
      !h.includes('file')
    ) {
      nameScore = 75;
    } else if (
      h.includes('faculty') ||
      h.includes('employee') ||
      h.includes('staff') ||
      h.includes('participant')
    ) {
      nameScore = 60;
    }

    if (nameScore > bestNameScore) {
      bestNameScore = nameScore;
      bestNameIdx = idx;
    }

    let deptScore = 0;
    if (exactDeptMatches.includes(h)) {
      deptScore = h === 'department' || h === 'dept' || h === 'college' || h === 'team' ? 100 : 88;
    } else if (
      h.includes('dept') ||
      h.includes('depart') ||
      h.includes('college') ||
      h.includes('office') ||
      h.includes('unit') ||
      h.includes('division') ||
      h.includes('program') ||
      h.includes('team')
    ) {
      deptScore = 72;
    }

    if (deptScore > bestDeptScore) {
      bestDeptScore = deptScore;
      bestDeptIdx = idx;
    }
  });

  if (bestNameIdx === -1 && headers.length > 0) {
    bestNameIdx = 0;
  }
  if (bestDeptIdx === bestNameIdx) {
    bestDeptIdx = headers.length > 1 ? (bestNameIdx === 0 ? 1 : 0) : -1;
  }
  if (bestDeptIdx === -1 && headers.length > 1) {
    const secondCol = bestNameIdx === 0 ? 1 : 0;
    const h = normalizeHeader(headers[secondCol] || '');
    if (!h.includes('email') && !h.includes('id') && !h.includes('no') && !h.includes('phone')) {
      bestDeptIdx = secondCol;
    }
  }

  return {
    detectedNameIndex: bestNameIdx,
    detectedDeptIndex: bestDeptIdx,
  };
}

/**
 * Parses an uploaded .xlsx, .xls, or .csv file client-side.
 */
export async function parseSpreadsheetFile(file: File): Promise<ParsedSpreadsheetData> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });

  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('The uploaded spreadsheet does not contain any worksheets.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    blankrows: false,
    defval: '',
  });

  if (!matrix || matrix.length < 2) {
    throw new Error(
      'The file needs at least a header row (Row 1) and one participant row below it.'
    );
  }

  const headerRow = matrix[0].map((cell, i) => {
    const text = String(cell ?? '').trim();
    return text || `Column ${i + 1}`;
  });

  const dataRows = matrix
    .slice(1)
    .map((row) => headerRow.map((_, colIdx) => String(row[colIdx] ?? '').trim()))
    .filter((row) => row.some((cell) => cell.length > 0));

  if (dataRows.length === 0) {
    throw new Error('No participant rows were found beneath the header row.');
  }

  const { detectedNameIndex, detectedDeptIndex } = detectColumnIndices(headerRow);

  return {
    fileName: file.name,
    headers: headerRow,
    rows: dataRows,
    detectedNameIndex,
    detectedDeptIndex,
  };
}

export function extractParticipantsFromSheet(
  data: ParsedSpreadsheetData,
  nameColIndex: number,
  deptColIndex: number
): Participant[] {
  const participants: Participant[] = [];

  for (const row of data.rows) {
    const rawName = (row[nameColIndex] ?? '').trim();
    if (!rawName) continue;

    const rawDept = deptColIndex >= 0 ? (row[deptColIndex] ?? '').trim() : '';
    participants.push({
      id: createId('entry'),
      name: rawName,
      department: rawDept,
      active: true,
    });
  }

  return participants;
}

export function normalizeParticipantName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

export interface DuplicateImportEntry {
  name: string;
  department: string;
  reason: 'within-file' | 'existing-roster';
}

export interface DuplicateAnalysisResult {
  uniqueParticipants: Participant[];
  duplicates: DuplicateImportEntry[];
  withinFileCount: number;
  existingRosterCount: number;
}

export function analyzeImportDuplicates(
  imported: Participant[],
  existingParticipants: Participant[],
  mode: 'replace' | 'append'
): DuplicateAnalysisResult {
  const existingNameSet = new Set(
    mode === 'append'
      ? existingParticipants.map((p) => normalizeParticipantName(p.name))
      : []
  );
  const seenInFile = new Set<string>();

  const uniqueParticipants: Participant[] = [];
  const duplicates: DuplicateImportEntry[] = [];
  let withinFileCount = 0;
  let existingRosterCount = 0;

  for (const entry of imported) {
    const key = normalizeParticipantName(entry.name);
    if (!key) continue;

    if (seenInFile.has(key)) {
      withinFileCount++;
      duplicates.push({
        name: entry.name,
        department: entry.department,
        reason: 'within-file',
      });
      continue;
    }

    if (existingNameSet.has(key)) {
      existingRosterCount++;
      duplicates.push({
        name: entry.name,
        department: entry.department,
        reason: 'existing-roster',
      });
      seenInFile.add(key);
      continue;
    }

    seenInFile.add(key);
    uniqueParticipants.push(entry);
  }

  return {
    uniqueParticipants,
    duplicates,
    withinFileCount,
    existingRosterCount,
  };
}

function buildWinnersExportRows(winners: WinnerRecord[]) {
  return winners
    .slice()
    .sort((a, b) => a.drawNumber - b.drawNumber)
    .map((w) => ({
      'Draw #': w.drawNumber,
      Name: w.name,
      'Group / Team': hasDepartmentValue(w.department) ? w.department : '',
      Status: w.status === 'absent_voided' ? 'Absent / Voided' : 'Confirmed',
      'Draw Mode': w.mode === 'wheel' ? 'Spin the Wheel' : 'Grand Race',
      'Drawn At': new Date(w.drawnAt).toLocaleString(),
      'Removed From Pool': w.removedFromPool ? 'Yes' : 'No',
      'Celebration Message': w.celebrationMessage,
    }));
}

export function exportWinnersToExcel(winners: WinnerRecord[], eventTitle = 'Event Raffle'): void {
  const rows = buildWinnersExportRows(winners);
  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 10 },
    { wch: 30 },
    { wch: 34 },
    { wch: 18 },
    { wch: 20 },
    { wch: 24 },
    { wch: 18 },
    { wch: 52 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Raffle Winners');
  const dateStamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `${slugifyFileName(eventTitle)}_Winners_${dateStamp}.xlsx`);
}

export function exportWinnersToCSV(winners: WinnerRecord[], eventTitle = 'Event Raffle'): void {
  const rows = buildWinnersExportRows(winners);
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const csvContent = XLSX.utils.sheet_to_csv(worksheet);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `${slugifyFileName(eventTitle)}_Winners_${dateStamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadSampleRosterTemplate(eventTitle = 'Event Raffle'): void {
  const sampleRows = SAMPLE_PARTICIPANTS.map((p) => ({
    Name: p.name,
    'Group / Team': p.department,
  }));
  const worksheet = XLSX.utils.json_to_sheet(sampleRows);
  worksheet['!cols'] = [{ wch: 30 }, { wch: 34 }];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Participants');
  XLSX.writeFile(workbook, `${slugifyFileName(eventTitle)}_Sample_Roster.xlsx`);
}
