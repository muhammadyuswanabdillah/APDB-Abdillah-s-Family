import {
  SYNCABLE_LOCAL_MODULES,
  LocalModuleKey,
  syncAllLocalModulesWithCloud,
} from './localModulesCloudSync';
import { FamilyExportPackage } from './familyCollab';

export interface FullBackupArchive {
  archiveVersion: 2;
  exportedAt: string;
  familyName: string;
  sourceUid: string;
  corePackage: FamilyExportPackage;
  localModules: Partial<Record<LocalModuleKey, string>>;
}

const MAX_MODULE_JSON_CHARS = 200_000;
const VALID_MODULE_KEYS = new Set<string>(SYNCABLE_LOCAL_MODULES.map((m) => m.key));

export function buildFullArchive(
  uid: string,
  familyName: string,
  corePackage: FamilyExportPackage,
): FullBackupArchive {
  const localModules: Partial<Record<LocalModuleKey, string>> = {};

  if (typeof window !== 'undefined') {
    for (const descriptor of SYNCABLE_LOCAL_MODULES) {
      const storageKey = descriptor.getStorageKey(uid);
      const raw = window.localStorage.getItem(storageKey);
      if (raw && raw.length >= 2 && raw.length <= MAX_MODULE_JSON_CHARS) {
        try {
          JSON.parse(raw);
          localModules[descriptor.key] = raw;
        } catch {
          // Skip corrupted local module payload
        }
      }
    }
  }

  return {
    archiveVersion: 2,
    exportedAt: new Date().toISOString(),
    familyName,
    sourceUid: uid,
    corePackage,
    localModules,
  };
}

export function downloadFullArchiveJson(archive: FullBackupArchive): void {
  const blob = new Blob([JSON.stringify(archive, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `kas-keluarga-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function parseAndValidateFullArchive(rawJson: string): {
  corePackage: FamilyExportPackage;
  localModules: Partial<Record<LocalModuleKey, string>>;
  moduleCount: number;
  isFullArchiveV2: boolean;
} {
  const parsed = JSON.parse(rawJson) as unknown;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Isi file cadangan bukan objek JSON yang valid.');
  }

  const obj = parsed as Record<string, unknown>;

  // Support both v2 Full Archive and legacy v1 FamilyExportPackage
  let coreCandidate: unknown;
  let modulesCandidate: unknown = {};
  let isFullArchiveV2 = false;

  if (obj.archiveVersion === 2 && obj.corePackage && typeof obj.corePackage === 'object') {
    isFullArchiveV2 = true;
    coreCandidate = obj.corePackage;
    modulesCandidate = obj.localModules && typeof obj.localModules === 'object'
      ? obj.localModules
      : {};
  } else if (obj.schemaVersion === 1) {
    coreCandidate = obj;
  } else {
    throw new Error('Format file cadangan tidak dikenali (harus v1 Paket Keluarga atau v2 Arsip Penuh).');
  }

  const corePackage = coreCandidate as FamilyExportPackage;
  if (corePackage.schemaVersion !== 1 || !Array.isArray(corePackage.transactions)) {
    throw new Error('Struktur data inti pada file cadangan tidak valid.');
  }
  if (corePackage.transactions.length > 1000) {
    throw new Error('Jumlah transaksi dalam 1 file cadangan dibatasi maksimal 1.000 catatan.');
  }
  if (Array.isArray(corePackage.fundingSources) && corePackage.fundingSources.length > 60) {
    throw new Error('Jumlah sumber dana dalam 1 file cadangan dibatasi maksimal 60 rekening.');
  }

  const localModules: Partial<Record<LocalModuleKey, string>> = {};
  let moduleCount = 0;

  if (modulesCandidate && typeof modulesCandidate === 'object') {
    for (const [key, val] of Object.entries(modulesCandidate as Record<string, unknown>)) {
      if (!VALID_MODULE_KEYS.has(key)) continue;
      if (typeof val !== 'string' || val.length < 2 || val.length > MAX_MODULE_JSON_CHARS) continue;
      try {
        JSON.parse(val);
        localModules[key as LocalModuleKey] = val;
        moduleCount += 1;
      } catch {
        // Ignore invalid module JSON
      }
    }
  }

  return { corePackage, localModules, moduleCount, isFullArchiveV2 };
}

export async function restoreLocalModulesFromArchive(
  uid: string,
  localModules: Partial<Record<LocalModuleKey, string>>,
): Promise<number> {
  if (!uid || typeof window === 'undefined') return 0;

  let restored = 0;
  for (const descriptor of SYNCABLE_LOCAL_MODULES) {
    const raw = localModules[descriptor.key];
    if (!raw || raw.length < 2 || raw.length > MAX_MODULE_JSON_CHARS) continue;
    try {
      JSON.parse(raw);
      window.localStorage.setItem(descriptor.getStorageKey(uid), raw);
      restored += 1;
    } catch {
      // Skip invalid module entry
    }
  }

  if (restored > 0) {
    try {
      await syncAllLocalModulesWithCloud(uid);
    } catch {
      // Non-fatal: local data already restored
    }
  }

  return restored;
}
