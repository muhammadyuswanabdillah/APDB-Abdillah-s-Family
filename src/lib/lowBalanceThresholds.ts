export type LowBalanceThresholdMap = Record<string, number>;

const STORAGE_PREFIX = 'apdb_low_balance_thresholds_v1_';

function getStorageKey(uid?: string): string {
  return `${STORAGE_PREFIX}${uid || 'default'}`;
}

export function getLowBalanceThresholds(uid?: string): LowBalanceThresholdMap {
  try {
    const raw = window.localStorage.getItem(getStorageKey(uid));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const result: LowBalanceThresholdMap = {};
    for (const [key, val] of Object.entries(parsed)) {
      if (typeof key === 'string' && typeof val === 'number' && Number.isFinite(val) && val > 0) {
        result[key] = Math.round(val);
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function saveLowBalanceThresholds(uid: string | undefined, map: LowBalanceThresholdMap): void {
  try {
    const clean: LowBalanceThresholdMap = {};
    for (const [key, val] of Object.entries(map)) {
      if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
        clean[key] = Math.round(val);
      }
    }
    window.localStorage.setItem(getStorageKey(uid), JSON.stringify(clean));
  } catch {
    // ignore storage errors
  }
}

export function setLowBalanceThreshold(
  uid: string | undefined,
  sourceId: string,
  amount: number,
): LowBalanceThresholdMap {
  const current = getLowBalanceThresholds(uid);
  const next: LowBalanceThresholdMap = { ...current };
  const cleanAmount = Math.round(Number(amount) || 0);
  if (cleanAmount > 0) {
    next[sourceId] = cleanAmount;
  } else {
    delete next[sourceId];
  }
  saveLowBalanceThresholds(uid, next);
  return next;
}
