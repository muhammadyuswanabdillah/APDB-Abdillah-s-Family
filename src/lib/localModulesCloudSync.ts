import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db } from './firebase';

export type LocalModuleKey =
  | 'recurring'
  | 'vehicleLog'
  | 'mealPlanner'
  | 'kidsMission'
  | 'arisan'
  | 'monthlyClosing'
  | 'customCategories'
  | 'subCategories'
  | 'tags'
  | 'templates'
  | 'importRules'
  | 'streak'
  | 'budgetRollover'
  | 'zakatHaul';

export interface LocalModuleDescriptor {
  key: LocalModuleKey;
  label: string;
  getStorageKey: (uid: string) => string;
}

export const SYNCABLE_LOCAL_MODULES: LocalModuleDescriptor[] = [
  { key: 'recurring', label: 'Transaksi Berulang', getStorageKey: (uid) => `kas_keluarga_recurring_v1_${uid}` },
  { key: 'vehicleLog', label: 'Log Kendaraan & BBM', getStorageKey: (uid) => `kas-keluarga-vehicles-v1:${uid || 'default'}` },
  { key: 'mealPlanner', label: 'Perencana Menu Makan', getStorageKey: (uid) => `kas_keluarga_meal_plan_v1_${uid || 'default'}` },
  { key: 'kidsMission', label: 'Misi & Uang Saku Anak', getStorageKey: (uid) => `kas-keluarga-kids-missions-v1:${uid || 'default'}` },
  { key: 'arisan', label: 'Arisan Keluarga', getStorageKey: (uid) => `kas_keluarga_arisan_${uid || 'default'}` },
  { key: 'monthlyClosing', label: 'Tutup Buku Bulanan', getStorageKey: (uid) => `kas_keluarga_closed_months_v1_${uid}` },
  { key: 'customCategories', label: 'Kategori Kustom', getStorageKey: (uid) => `kas_keluarga_custom_categories_v1_${uid}` },
  { key: 'subCategories', label: 'Sub-Kategori', getStorageKey: (uid) => `kas_keluarga_subcats_${uid}` },
  { key: 'tags', label: 'Tag Transaksi', getStorageKey: (uid) => `kas_keluarga_tags_${uid}` },
  { key: 'templates', label: 'Template Transaksi', getStorageKey: (uid) => `kas_keluarga_tx_templates_v1_${uid}` },
  { key: 'importRules', label: 'Aturan Impor CSV', getStorageKey: (uid) => `kas_keluarga_import_rules_v1_${uid}` },
  { key: 'streak', label: 'Streak Hemat', getStorageKey: (uid) => `kas_keluarga_nospend_v1_${uid || 'default'}` },
  { key: 'budgetRollover', label: 'Budget Rollover', getStorageKey: (uid) => `kas_keluarga_budget_rollover_v1_${uid || 'default'}` },
  { key: 'zakatHaul', label: 'Pelacak Haul Zakat', getStorageKey: (uid) => `kas_keluarga_zakat_haul_v1_${uid || 'default'}` },
];

const MAX_PAYLOAD_CHARS = 200_000;
const LAST_SYNC_META_PREFIX = 'kas_keluarga_module_sync_ts_v1_';

function getLocalSyncMeta(uid: string): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(`${LAST_SYNC_META_PREFIX}${uid}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function setLocalSyncMeta(uid: string, meta: Record<string, number>): void {
  try {
    window.localStorage.setItem(`${LAST_SYNC_META_PREFIX}${uid}`, JSON.stringify(meta));
  } catch {
    // ignore storage errors
  }
}

function hashPayload(value: string): string {
  let hash = 5381;
  for (let i = 0; i < value.length; i += 1) {
    hash = ((hash << 5) + hash + value.charCodeAt(i)) | 0;
  }
  return String(hash);
}

const lastPushedHashes = new Map<string, string>();
const debounceTimers = new Map<string, number>();

export function scheduleLocalModuleCloudPush(uid: string, key: LocalModuleKey): void {
  if (!uid || typeof window === 'undefined') return;
  const descriptor = SYNCABLE_LOCAL_MODULES.find((m) => m.key === key);
  if (!descriptor) return;

  const timerKey = `${uid}:${key}`;
  const existing = debounceTimers.get(timerKey);
  if (existing) window.clearTimeout(existing);

  const timerId = window.setTimeout(() => {
    debounceTimers.delete(timerKey);
    void pushLocalModuleToCloud(uid, descriptor);
  }, 1500);
  debounceTimers.set(timerKey, timerId);
}

async function pushLocalModuleToCloud(
  uid: string,
  descriptor: LocalModuleDescriptor,
): Promise<boolean> {
  try {
    const payload = window.localStorage.getItem(descriptor.getStorageKey(uid));
    if (!payload || payload.length > MAX_PAYLOAD_CHARS) return false;

    const sig = `${descriptor.key}:${hashPayload(payload)}`;
    const mapKey = `${uid}:${descriptor.key}`;
    if (lastPushedHashes.get(mapKey) === sig) return false;

    const nowMs = Date.now();
    const ref = doc(db, 'userModules', uid, 'modules', descriptor.key);
    await setDoc(
      ref,
      {
        ownerId: uid,
        moduleKey: descriptor.key,
        payload,
        updatedAtMs: nowMs,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );

    lastPushedHashes.set(mapKey, sig);
    const meta = getLocalSyncMeta(uid);
    meta[descriptor.key] = nowMs;
    setLocalSyncMeta(uid, meta);
    return true;
  } catch {
    // Non-fatal: keep localStorage data intact and retry on next change/sync
    return false;
  }
}

export interface LocalModulesSyncResult {
  pulledCount: number;
  pushedCount: number;
  syncedAtMs: number;
}

/**
 * Hydrates localStorage modules from Firestore (newest timestamp wins) and pushes
 * any locally-created module snapshots that don't yet exist in the cloud.
 */
export async function syncAllLocalModulesWithCloud(
  uid: string,
): Promise<LocalModulesSyncResult> {
  if (!uid || typeof window === 'undefined') {
    return { pulledCount: 0, pushedCount: 0, syncedAtMs: Date.now() };
  }

  let pulledCount = 0;
  let pushedCount = 0;
  const meta = getLocalSyncMeta(uid);
  const cloudDocs = new Map<string, { payload: string; updatedAtMs: number }>();

  try {
    const colRef = collection(db, 'userModules', uid, 'modules');
    const q = query(colRef, where('ownerId', '==', uid), limit(20));
    const snap = await getDocs(q);
    snap.forEach((docSnap) => {
      const data = docSnap.data() as {
        moduleKey?: string;
        payload?: string;
        updatedAtMs?: number;
      };
      if (
        typeof data.moduleKey === 'string' &&
        typeof data.payload === 'string' &&
        typeof data.updatedAtMs === 'number'
      ) {
        cloudDocs.set(data.moduleKey, {
          payload: data.payload,
          updatedAtMs: data.updatedAtMs,
        });
      }
    });
  } catch {
    // Rules may not be deployed yet or offline; fail gracefully without breaking app
    return { pulledCount: 0, pushedCount: 0, syncedAtMs: Date.now() };
  }

  for (const descriptor of SYNCABLE_LOCAL_MODULES) {
    const storageKey = descriptor.getStorageKey(uid);
    const localRaw = window.localStorage.getItem(storageKey);
    const localUpdatedMs = meta[descriptor.key] || 0;
    const cloud = cloudDocs.get(descriptor.key);

    if (cloud && cloud.payload.length <= MAX_PAYLOAD_CHARS) {
      if (!localRaw || cloud.updatedAtMs > localUpdatedMs) {
        try {
          // Validate JSON before saving locally
          JSON.parse(cloud.payload);
          window.localStorage.setItem(storageKey, cloud.payload);
          meta[descriptor.key] = cloud.updatedAtMs;
          lastPushedHashes.set(`${uid}:${descriptor.key}`, `${descriptor.key}:${hashPayload(cloud.payload)}`);
          pulledCount += 1;
        } catch {
          // Ignore malformed cloud payload
        }
        continue;
      }
    }

    if (localRaw && localRaw.length <= MAX_PAYLOAD_CHARS && (!cloud || localUpdatedMs >= cloud.updatedAtMs)) {
      const pushed = await pushLocalModuleToCloud(uid, descriptor);
      if (pushed) pushedCount += 1;
    }
  }

  setLocalSyncMeta(uid, meta);
  return { pulledCount, pushedCount, syncedAtMs: Date.now() };
}

/**
 * Installs a lightweight listener wrapping window.localStorage.setItem for known
 * module keys so any update across any component automatically schedules a debounced
 * Cloud Firestore backup without editing every storage file.
 */
let activeWrappedUid: string | null = null;
let originalSetItem: ((key: string, value: string) => void) | null = null;

export function attachLocalModulesAutoCloudSync(uid: string): () => void {
  if (!uid || typeof window === 'undefined') return () => undefined;

  if (!originalSetItem) {
    originalSetItem = window.localStorage.setItem.bind(window.localStorage);
  }
  activeWrappedUid = uid;

  const keyLookup = new Map<string, LocalModuleKey>();
  for (const desc of SYNCABLE_LOCAL_MODULES) {
    keyLookup.set(desc.getStorageKey(uid), desc.key);
  }

  const baseSetItem = originalSetItem;
  window.localStorage.setItem = (key: string, value: string) => {
    baseSetItem(key, value);
    if (activeWrappedUid !== uid) return;
    const matchedModule = keyLookup.get(key);
    if (matchedModule) {
      const meta = getLocalSyncMeta(uid);
      meta[matchedModule] = Date.now();
      setLocalSyncMeta(uid, meta);
      scheduleLocalModuleCloudPush(uid, matchedModule);
    }
  };

  return () => {
    if (activeWrappedUid === uid && originalSetItem) {
      window.localStorage.setItem = originalSetItem;
      activeWrappedUid = null;
    }
  };
}
