export interface ZakatHaulRecord {
  enabled: boolean;
  startDate: string; // YYYY-MM-DD when net zakatable wealth first crossed nisab
  lastPaidDate: string;
}

function getHaulKey(uid: string): string {
  return `kas_keluarga_zakat_haul_v1_${uid || 'default'}`;
}

export const HIJRI_YEAR_DAYS = 354;

export function getZakatHaulRecord(uid: string): ZakatHaulRecord {
  try {
    const raw = window.localStorage.getItem(getHaulKey(uid));
    if (!raw) return { enabled: false, startDate: '', lastPaidDate: '' };
    const parsed = JSON.parse(raw) as Partial<ZakatHaulRecord>;
    return {
      enabled: Boolean(parsed.enabled),
      startDate:
        typeof parsed.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.startDate)
          ? parsed.startDate
          : '',
      lastPaidDate:
        typeof parsed.lastPaidDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.lastPaidDate)
          ? parsed.lastPaidDate
          : '',
    };
  } catch {
    return { enabled: false, startDate: '', lastPaidDate: '' };
  }
}

export function saveZakatHaulRecord(uid: string, record: ZakatHaulRecord): void {
  try {
    window.localStorage.setItem(getHaulKey(uid), JSON.stringify(record));
  } catch {
    // ignore storage errors
  }
}

export function computeHaulProgress(startDate: string): {
  elapsedDays: number;
  remainingDays: number;
  progressPercent: number;
  dueDate: string;
  isDue: boolean;
} {
  if (!startDate || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
    return {
      elapsedDays: 0,
      remainingDays: HIJRI_YEAR_DAYS,
      progressPercent: 0,
      dueDate: '',
      isDue: false,
    };
  }

  const startMs = Date.parse(`${startDate}T00:00:00Z`);
  if (!Number.isFinite(startMs)) {
    return {
      elapsedDays: 0,
      remainingDays: HIJRI_YEAR_DAYS,
      progressPercent: 0,
      dueDate: '',
      isDue: false,
    };
  }

  const now = new Date();
  const todayMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const elapsedDays = Math.max(0, Math.floor((todayMs - startMs) / 86_400_000));
  const remainingDays = Math.max(0, HIJRI_YEAR_DAYS - elapsedDays);
  const progressPercent = Math.min(100, Math.round((elapsedDays / HIJRI_YEAR_DAYS) * 100));
  const dueDate = new Date(startMs + HIJRI_YEAR_DAYS * 86_400_000).toISOString().slice(0, 10);

  return {
    elapsedDays,
    remainingDays,
    progressPercent,
    dueDate,
    isDue: elapsedDays >= HIJRI_YEAR_DAYS,
  };
}
