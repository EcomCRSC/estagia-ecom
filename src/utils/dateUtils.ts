import { GoalAction2027 } from '../types';

/**
 * Formats user typing into DD/MM/AAAA automatically as digits are entered.
 */
export function formatBrDateInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4, 8)}`;
}

/**
 * Converts DD/MM/AAAA -> YYYY-MM-DD for native <input type="date"> sync.
 */
export function brDateToIsoInput(brDate: string): string {
  const match = brDate.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return '';
  const [, dd, mm, yyyy] = match;
  const m = Number(mm);
  const d = Number(dd);
  if (m < 1 || m > 12 || d < 1 || d > 31) return '';
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Converts YYYY-MM-DD -> DD/MM/AAAA.
 */
export function isoInputToBrDate(isoDate: string): string {
  const match = isoDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return '';
  const [, yyyy, mm, dd] = match;
  return `${dd}/${mm}/${yyyy}`;
}

/**
 * Extracts 1..12 month from a DD/MM/AAAA date string, falling back cleanly.
 */
export function extractMonthFromRecord(
  dateStr?: string,
  fallbackMonth?: number,
  createdAt?: string
): number {
  if (dateStr) {
    const parts = dateStr.trim().split('/');
    if (parts.length >= 2) {
      const m = parseInt(parts[1], 10);
      if (m >= 1 && m <= 12) return m;
    }
  }
  if (typeof fallbackMonth === 'number' && fallbackMonth >= 1 && fallbackMonth <= 12) {
    return fallbackMonth;
  }
  if (createdAt) {
    const d = new Date(createdAt);
    if (!Number.isNaN(d.getTime())) {
      return d.getMonth() + 1;
    }
  }
  return new Date().getMonth() + 1;
}

/**
 * Splits free-form / pasted batch diary text into individual clean demand strings.
 */
export function parseBatchDiaryInput(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  // Break inline numbered or bulleted items onto separate lines first
  const normalized = trimmed
    .replace(/\r\n/g, '\n')
    .replace(/\s+(?=(?:\d{1,2}[.)]\s+|[•●▪◦]\s+))/g, '\n');

  const lines = normalized
    .split('\n')
    .flatMap((line) => {
      const cleanLine = line.trim();
      if (!cleanLine) return [];
      // If a single line uses semicolons to separate distinct items, split by ;
      if (cleanLine.includes(';')) {
        return cleanLine.split(';').map((s) => s.trim());
      }
      return [cleanLine];
    })
    .map((line) =>
      line
        .replace(/^[-•*–—●▪◦]+\s*/, '')
        .replace(/^\d{1,2}[.)]\s+/, '')
        .trim()
    )
    .filter((line) => line.length > 0);

  return lines;
}

/**
 * Checks whether an action should show the "Nova ação registrada" highlight tag
 * (newly created custom action or received a delivery registration in the last 7 days).
 */
export function isRecentOrNewAction(action: GoalAction2027): boolean {
  if (action.isNewlyAdded) return true;
  if (!action.lastActivityRegisteredAt) return false;
  const ts = new Date(action.lastActivityRegisteredAt).getTime();
  if (Number.isNaN(ts)) return false;
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  return Date.now() - ts <= sevenDaysMs;
}
