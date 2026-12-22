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
const LAST_SYNC_HASH_PREFIX = 'kas_keluarga_module_sync_hash_v1_';
const CONFLICT_BACKUP_PREFIX = 'kas_keluarga_conflict_backup_v1_';
export const LOCAL_MODULES_SYNCED_EVENT = 'kas-keluarga:local-modules-synced';

function readJsonRecord<T>(key: string): Record<string, T> {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, T>) : {};
  } catch {
    return {};
  }
}

function writeJsonRecord<T>(key: string, value: Record<string, T>): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}

function getLocalSyncMeta(uid: string): Record<string, number> {
  return readJsonRecord<number>(`${LAST_SYNC_META_PREFIX}${uid}`);
}

function setLocalSyncMeta(uid: string, meta: Record<string, number>): void {
  writeJsonRecord(`${LAST_SYNC_META_PREFIX}${uid}`, meta);
}

function getLocalSyncHashes(uid: string): Record<string, string> {
  return readJsonRecord<string>(`${LAST_SYNC_HASH_PREFIX}${uid}`);
}

function setLocalSyncHashes(uid: string, hashes: Record<string, string>): void {
  writeJsonRecord(`${LAST_SYNC_HASH_PREFIX}${uid}`, hashes);
}

function saveConflictBackup(uid: string, moduleKey: LocalModuleKey, payload: string): void {
  try {
    if (payload.length <= MAX_PAYLOAD_CHARS) {
      window.localStorage.setItem(
        `${CONFLICT_BACKUP_PREFIX}${uid}:${moduleKey}`,
        JSON.stringify({ savedAtMs: Date.now(), payload }),
      );
    }
  } catch {
    // ignore quota errors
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
const pendingPushKeys = new Set<string>();
const inFlightSyncs = new Map<string, Promise<LocalModulesSyncResult>>();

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
  const mapKey = `${uid}:${descriptor.key}`;
  try {
    const payload = window.localStorage.getItem(descriptor.getStorageKey(uid));
    if (!payload || payload.length > MAX_PAYLOAD_CHARS) {
      pendingPushKeys.delete(mapKey);
      return false;
    }

    const payloadHash = hashPayload(payload);
    const sig = `${descriptor.key}:${payloadHash}`;
    if (lastPushedHashes.get(mapKey) === sig) {
      pendingPushKeys.delete(mapKey);
      return false;
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      pendingPushKeys.add(mapKey);
      return false;
    }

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
    pendingPushKeys.delete(mapKey);

    const meta = getLocalSyncMeta(uid);
    meta[descriptor.key] = nowMs;
    setLocalSyncMeta(uid, meta);

    const hashes = getLocalSyncHashes(uid);
    hashes[descriptor.key] = payloadHash;
    setLocalSyncHashes(uid, hashes);
    return true;
  } catch {
    // Keep localStorage data intact and queue retry on next online/sync cycle
    pendingPushKeys.add(mapKey);
    return false;
  }
}

export async function flushPendingLocalModulePushes(uid: string): Promise<number> {
  if (!uid || typeof window === 'undefined') return 0;
  let flushed = 0;
  for (const descriptor of SYNCABLE_LOCAL_MODULES) {
    const mapKey = `${uid}:${descriptor.key}`;
    if (!pendingPushKeys.has(mapKey)) continue;
    const ok = await pushLocalModuleToCloud(uid, descriptor);
    if (ok) flushed += 1;
  }
  return flushed;
}

export interface LocalModulesSyncResult {
  pulledCount: number;
  pushedCount: number;
  conflictsResolved: number;
  failedCount: number;
  syncedAtMs: number;
  pulledModules: LocalModuleKey[];
}

/**
 * Hydrates localStorage modules from Firestore (newest timestamp wins while preserving
 * dirty unsynced local backups on conflict) and pushes locally-modified module snapshots.
 */
export async function syncAllLocalModulesWithCloud(
  uid: string,
): Promise<LocalModulesSyncResult> {
  if (!uid || typeof window === 'undefined') {
    return {
      pulledCount: 0,
      pushedCount: 0,
      conflictsResolved: 0,
      failedCount: 0,
      syncedAtMs: Date.now(),
      pulledModules: [],
    };
  }

  const existing = inFlightSyncs.get(uid);
  if (existing) return existing;

  const task = (async (): Promise<LocalModulesSyncResult> => {
    let pulledCount = 0;
    let pushedCount = 0;
    let conflictsResolved = 0;
    let failedCount = 0;
    const pulledModules: LocalModuleKey[] = [];

    const meta = getLocalSyncMeta(uid);
    const syncedHashes = getLocalSyncHashes(uid);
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
      return {
        pulledCount: 0,
        pushedCount: 0,
        conflictsResolved: 0,
        failedCount: 1,
        syncedAtMs: Date.now(),
        pulledModules: [],
      };
    }

    const baseSetItem = originalSetItem ?? window.localStorage.setItem.bind(window.localStorage);

    for (const descriptor of SYNCABLE_LOCAL_MODULES) {
      const storageKey = descriptor.getStorageKey(uid);
      const localRaw = window.localStorage.getItem(storageKey);
      const localHash = localRaw ? hashPayload(localRaw) : '';
      const lastKnownHash = syncedHashes[descriptor.key] || '';
      const localUpdatedMs = meta[descriptor.key] || 0;
      const cloud = cloudDocs.get(descriptor.key);
      const cloudHash = cloud ? hashPayload(cloud.payload) : '';
      const hasLocalEdits = Boolean(localRaw) && (lastKnownHash === '' ? localUpdatedMs > 0 : localHash !== lastKnownHash);

      if (cloud && cloud.payload.length <= MAX_PAYLOAD_CHARS) {
        if (localRaw && localHash === cloudHash) {
          meta[descriptor.key] = Math.max(localUpdatedMs, cloud.updatedAtMs);
          syncedHashes[descriptor.key] = cloudHash;
          lastPushedHashes.set(`${uid}:${descriptor.key}`, `${descriptor.key}:${cloudHash}`);
          pendingPushKeys.delete(`${uid}:${descriptor.key}`);
          continue;
        }

        // Preserve un-timestamped legacy local data rather than blindly overwriting it
        const isLegacyUnsyncedLocal = Boolean(localRaw) && localUpdatedMs === 0 && lastKnownHash === '';
        if (isLegacyUnsyncedLocal) {
          saveConflictBackup(uid, descriptor.key, cloud.payload);
          const pushed = await pushLocalModuleToCloud(uid, descriptor);
          if (pushed) {
            pushedCount += 1;
            conflictsResolved += 1;
          } else {
            failedCount += 1;
          }
          continue;
        }

        const cloudIsNewer = cloud.updatedAtMs > localUpdatedMs;
        if (!localRaw || cloudIsNewer) {
          try {
            JSON.parse(cloud.payload);
            if (hasLocalEdits && localRaw) {
              saveConflictBackup(uid, descriptor.key, localRaw);
              conflictsResolved += 1;
            }
            // Bypass wrapped setItem to avoid echoing a redundant cloud push
            baseSetItem(storageKey, cloud.payload);
            meta[descriptor.key] = cloud.updatedAtMs;
            syncedHashes[descriptor.key] = cloudHash;
            lastPushedHashes.set(`${uid}:${descriptor.key}`, `${descriptor.key}:${cloudHash}`);
            pendingPushKeys.delete(`${uid}:${descriptor.key}`);
            pulledCount += 1;
            pulledModules.push(descriptor.key);
          } catch {
            // Ignore malformed cloud payload
          }
          continue;
        }

        if (hasLocalEdits && localUpdatedMs >= cloud.updatedAtMs) {
          saveConflictBackup(uid, descriptor.key, cloud.payload);
          conflictsResolved += 1;
        }
      }

      if (localRaw && localRaw.length <= MAX_PAYLOAD_CHARS && (!cloud || localUpdatedMs >= cloud.updatedAtMs)) {
        const pushed = await pushLocalModuleToCloud(uid, descriptor);
        if (pushed) {
          pushedCount += 1;
        } else if (lastPushedHashes.get(`${uid}:${descriptor.key}`) !== `${descriptor.key}:${localHash}`) {
          failedCount += 1;
        }
      }
    }

    setLocalSyncMeta(uid, meta);
    setLocalSyncHashes(uid, syncedHashes);

    const result: LocalModulesSyncResult = {
      pulledCount,
      pushedCount,
      conflictsResolved,
      failedCount,
      syncedAtMs: Date.now(),
      pulledModules,
    };

    if (pulledCount > 0) {
      window.dispatchEvent(new CustomEvent(LOCAL_MODULES_SYNCED_EVENT, { detail: result }));
    }

    return result;
  })();

  inFlightSyncs.set(uid, task);
  try {
    return await task;
  } finally {
    inFlightSyncs.delete(uid);
  }
}

/**
 * Installs a lightweight listener wrapping window.localStorage.setItem for known
 * module keys and binds online/visibility listeners so changes sync seamlessly
 * across mobile & desktop sessions.
 */
let activeWrappedUid: string | null = null;
let originalSetItem: ((key: string, value: string) => void) | null = null;

export function attachLocalModulesAutoCloudSync(
  uid: string,
  onSynced?: (result: LocalModulesSyncResult) => void,
): () => void {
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

  let lastFocusSyncAt = Date.now();
  const handleOnline = () => {
    void flushPendingLocalModulePushes(uid).then(() =>
      syncAllLocalModulesWithCloud(uid).then((res) => {
        if (onSynced && res.pulledCount > 0) onSynced(res);
      }),
    );
  };

  const handleVisibilityChange = () => {
    if (document.visibilityState !== 'visible') return;
    if (Date.now() - lastFocusSyncAt < 30_000) return;
    lastFocusSyncAt = Date.now();
    void syncAllLocalModulesWithCloud(uid).then((res) => {
      if (onSynced && res.pulledCount > 0) onSynced(res);
    });
  };

  window.addEventListener('online', handleOnline);
  document.addEventListener('visibilitychange', handleVisibilityChange);

  return () => {
    window.removeEventListener('online', handleOnline);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    if (activeWrappedUid === uid && originalSetItem) {
      window.localStorage.setItem = originalSetItem;
      activeWrappedUid = null;
    }
  };
}
