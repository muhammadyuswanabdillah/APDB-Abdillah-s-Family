export interface MonthlyBookCloseRecord {
  monthKey: string; // YYYY-MM
  closedAt: string; // ISO string
  closedBy: string;
  incomeTotal: number;
  expenseTotal: number;
  netCashflow: number;
  endingBalance: number;
  transactionCount: number;
  notes: string;
}

const STORAGE_PREFIX = 'kas_keluarga_closed_months_v1_';

export function getSavedClosedMonths(uid: string): MonthlyBookCloseRecord[] {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as MonthlyBookCloseRecord[])
      .filter((r) => Boolean(r) && typeof r.monthKey === 'string' && /^\d{4}-\d{2}$/.test(r.monthKey))
      .sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  } catch {
    return [];
  }
}

export function saveClosedMonths(uid: string, records: MonthlyBookCloseRecord[]): void {
  try {
    const sorted = [...records].sort((a, b) => b.monthKey.localeCompare(a.monthKey));
    window.localStorage.setItem(`${STORAGE_PREFIX}${uid}`, JSON.stringify(sorted));
  } catch {
    // ignore storage errors
  }
}

export function upsertClosedMonth(
  uid: string,
  record: MonthlyBookCloseRecord,
): MonthlyBookCloseRecord[] {
  const existing = getSavedClosedMonths(uid).filter((r) => r.monthKey !== record.monthKey);
  const next = [record, ...existing].sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  saveClosedMonths(uid, next);
  return next;
}

export function reopenClosedMonth(uid: string, monthKey: string): MonthlyBookCloseRecord[] {
  const next = getSavedClosedMonths(uid).filter((r) => r.monthKey !== monthKey);
  saveClosedMonths(uid, next);
  return next;
}
