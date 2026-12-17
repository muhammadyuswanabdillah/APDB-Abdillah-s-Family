const DRIVE_FILES_API = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';
const FOLDER_MIME_TYPE = 'application/vnd.google-apps.folder';

export const EMERGENCY_ARCHIVE_FOLDER_NAME = 'Kas Keluarga - Arsip Dokumen Darurat';
export const MAX_DOCUMENT_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

export type DocumentCategoryId =
  | 'ktp_identitas'
  | 'pendidikan'
  | 'keluarga_legal'
  | 'kesehatan_asuransi'
  | 'keuangan_pajak'
  | 'lainnya';

export interface DocumentCategoryMeta {
  id: DocumentCategoryId;
  label: string;
  shortLabel: string;
  examples: string;
}

export const DOCUMENT_CATEGORIES: DocumentCategoryMeta[] = [
  {
    id: 'ktp_identitas',
    label: 'KTP & Identitas',
    shortLabel: 'Identitas',
    examples: 'KTP, SIM, Paspor, NPWP',
  },
  {
    id: 'pendidikan',
    label: 'Pendidikan (Ijazah & Transkrip)',
    shortLabel: 'Pendidikan',
    examples: 'Ijazah, Transkrip Nilai, Sertifikat',
  },
  {
    id: 'keluarga_legal',
    label: 'Keluarga & Legal',
    shortLabel: 'Keluarga/Legal',
    examples: 'Kartu Keluarga, Akta Lahir, Buku Nikah, SHM',
  },
  {
    id: 'kesehatan_asuransi',
    label: 'Kesehatan & Asuransi',
    shortLabel: 'Kesehatan',
    examples: 'BPJS, Polis Asuransi, Riwayat Medis',
  },
  {
    id: 'keuangan_pajak',
    label: 'Keuangan & Kendaraan',
    shortLabel: 'Keuangan/BPKB',
    examples: 'BPKB, STNK, SPT Pajak, Kontrak',
  },
  {
    id: 'lainnya',
    label: 'Dokumen Darurat Lainnya',
    shortLabel: 'Lainnya',
    examples: 'Surat Kuasa, Dokumen Khusus',
  },
];

export interface DocumentQuickTemplate {
  id: string;
  titlePrefix: string;
  category: DocumentCategoryId;
  isEmergencyPriority: boolean;
  placeholderNumber: string;
}

export const DOCUMENT_QUICK_TEMPLATES: DocumentQuickTemplate[] = [
  {
    id: 'ktp',
    titlePrefix: 'KTP',
    category: 'ktp_identitas',
    isEmergencyPriority: true,
    placeholderNumber: 'Contoh: 3275xxxxxxxxxxxx',
  },
  {
    id: 'kk',
    titlePrefix: 'Kartu Keluarga',
    category: 'keluarga_legal',
    isEmergencyPriority: true,
    placeholderNumber: 'Contoh: Nomor KK',
  },
  {
    id: 'ijazah',
    titlePrefix: 'Ijazah',
    category: 'pendidikan',
    isEmergencyPriority: true,
    placeholderNumber: 'Contoh: Nomor Seri Ijazah',
  },
  {
    id: 'transkrip',
    titlePrefix: 'Transkrip Nilai',
    category: 'pendidikan',
    isEmergencyPriority: false,
    placeholderNumber: 'Contoh: NIM / Nomor Transkrip',
  },
  {
    id: 'paspor',
    titlePrefix: 'Paspor / NPWP',
    category: 'ktp_identitas',
    isEmergencyPriority: true,
    placeholderNumber: 'Contoh: Nomor Paspor / NPWP',
  },
  {
    id: 'bpjs',
    titlePrefix: 'BPJS / Polis Asuransi',
    category: 'kesehatan_asuransi',
    isEmergencyPriority: true,
    placeholderNumber: 'Contoh: Nomor Kartu / Polis',
  },
];

export interface DriveFolderInfo {
  id: string;
  name: string;
  webViewLink?: string;
}

export interface DriveVaultDocument {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  createdTime: string;
  modifiedTime: string;
  webViewLink?: string;
  category: DocumentCategoryId;
  ownerMember: string;
  docNumber: string;
  expiryDate: string; // YYYY-MM-DD or ''
  notes: string;
  isEmergencyPriority: boolean;
}

export type DocumentExpiryTier = 'expired' | 'critical' | 'warning' | 'valid';

export interface DocumentExpiryStatus {
  tier: DocumentExpiryTier;
  daysRemaining: number;
  formattedDate: string;
  badgeLabel: string;
}

interface RawDriveFile {
  id: string;
  name?: string;
  mimeType?: string;
  size?: string;
  createdTime?: string;
  modifiedTime?: string;
  webViewLink?: string;
  description?: string;
  appProperties?: Record<string, string>;
}

export class DriveAuthExpiredError extends Error {
  constructor(
    message = 'Sesi izin Google Drive berakhir. Silakan hubungkan kembali akun Google Anda.',
  ) {
    super(message);
    this.name = 'DriveAuthExpiredError';
  }
}

const VALID_CATEGORY_IDS = new Set<DocumentCategoryId>(
  DOCUMENT_CATEGORIES.map((c) => c.id),
);

function parseCategory(raw?: string): DocumentCategoryId {
  if (raw && VALID_CATEGORY_IDS.has(raw as DocumentCategoryId)) {
    return raw as DocumentCategoryId;
  }
  return 'lainnya';
}

function normalizeExpiryDate(raw?: string): string {
  const trimmed = (raw || '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : '';
}

function clampPropertyByteLength(value: string, maxBytes = 80): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  const encoder = new TextEncoder();
  let result = '';
  let byteLen = 0;
  for (const ch of trimmed) {
    const chBytes = encoder.encode(ch).length;
    if (byteLen + chBytes > maxBytes) break;
    result += ch;
    byteLen += chBytes;
  }
  return result;
}

function buildCompactAppProperties(meta: {
  category: DocumentCategoryId;
  ownerMember: string;
  docNumber: string;
  expiryDate?: string;
  isEmergencyPriority: boolean;
}): Record<string, string> {
  return {
    docCategory: meta.category,
    ownerMember: clampPropertyByteLength(meta.ownerMember, 70),
    docNumber: clampPropertyByteLength(meta.docNumber, 70),
    expiryDate: normalizeExpiryDate(meta.expiryDate),
    isEmergencyPriority: meta.isEmergencyPriority ? 'true' : 'false',
  };
}

function mapRawDriveFile(raw: RawDriveFile): DriveVaultDocument {
  const props = raw.appProperties || {};
  return {
    id: raw.id,
    name: raw.name || 'Dokumen Tanpa Nama',
    mimeType: raw.mimeType || 'application/octet-stream',
    sizeBytes: Number(raw.size || 0),
    createdTime: raw.createdTime || '',
    modifiedTime: raw.modifiedTime || raw.createdTime || '',
    webViewLink: raw.webViewLink,
    category: parseCategory(props.docCategory),
    ownerMember: props.ownerMember || 'Keluarga',
    docNumber: props.docNumber || '',
    expiryDate: normalizeExpiryDate(props.expiryDate),
    notes: raw.description || '',
    isEmergencyPriority: props.isEmergencyPriority === 'true',
  };
}

export function getDocumentExpiryStatus(
  expiryDate?: string,
  referenceDate: Date = new Date(),
): DocumentExpiryStatus | null {
  const normalized = normalizeExpiryDate(expiryDate);
  if (!normalized) return null;

  const [yearStr, monthStr, dayStr] = normalized.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (!year || !month || !day) return null;

  const targetLocalMidnight = new Date(year, month - 1, day).getTime();
  const todayLocalMidnight = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
  ).getTime();

  const daysRemaining = Math.round((targetLocalMidnight - todayLocalMidnight) / 86_400_000);
  const formattedDate = new Date(year, month - 1, day).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  if (daysRemaining < 0) {
    const overdueDays = Math.abs(daysRemaining);
    return {
      tier: 'expired',
      daysRemaining,
      formattedDate,
      badgeLabel:
        overdueDays === 1 ? 'Kedaluwarsa kemarin' : `Kedaluwarsa ${overdueDays} hr lalu`,
    };
  }

  if (daysRemaining === 0) {
    return {
      tier: 'critical',
      daysRemaining,
      formattedDate,
      badgeLabel: 'Kedaluwarsa hari ini',
    };
  }

  if (daysRemaining <= 7) {
    return {
      tier: 'critical',
      daysRemaining,
      formattedDate,
      badgeLabel: `Segera habis (${daysRemaining} hr)`,
    };
  }

  if (daysRemaining <= 30) {
    return {
      tier: 'warning',
      daysRemaining,
      formattedDate,
      badgeLabel: `H-30: ${daysRemaining} hari lagi`,
    };
  }

  return {
    tier: 'valid',
    daysRemaining,
    formattedDate,
    badgeLabel: `Aktif s.d. ${formattedDate}`,
  };
}

async function driveJsonFetch<T>(
  url: string,
  accessToken: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });

  if (response.status === 401) {
    throw new DriveAuthExpiredError();
  }

  if (!response.ok) {
    let message = `Permintaan Google Drive gagal (${response.status}).`;
    try {
      const errBody = await response.json();
      if (errBody?.error?.message) {
        message = errBody.error.message;
      }
    } catch {
      // ignore json parse failure
    }
    throw new Error(message);
  }

  return (await response.json()) as T;
}

export function getCategoryLabel(categoryId: DocumentCategoryId): string {
  return DOCUMENT_CATEGORIES.find((c) => c.id === categoryId)?.label || 'Lainnya';
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(mb >= 10 ? 1 : 2)} MB`;
}

export function getPreviewKind(mimeType: string, fileName: string): 'image' | 'pdf' | 'text' | 'other' {
  const mime = mimeType.toLowerCase();
  const ext = fileName.toLowerCase();
  if (mime.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(ext)) {
    return 'image';
  }
  if (mime === 'application/pdf' || ext.endsWith('.pdf')) {
    return 'pdf';
  }
  if (mime.startsWith('text/') || /\.(txt|csv|md|json)$/i.test(ext)) {
    return 'text';
  }
  return 'other';
}

export function validateDocumentFile(file: File): string | null {
  if (file.size <= 0) {
    return 'File terlihat kosong (0 B). Pilih dokumen yang valid.';
  }
  if (file.size > MAX_DOCUMENT_FILE_SIZE_BYTES) {
    return `Ukuran file (${formatFileSize(file.size)}) melebihi batas maksimal 25 MB.`;
  }
  const mime = (file.type || '').toLowerCase();
  const extAllowed = /\.(pdf|png|jpe?g|webp|gif|heic|txt|csv|doc|docx|xls|xlsx)$/i.test(file.name);
  const mimeAllowed =
    mime.startsWith('image/') ||
    mime === 'application/pdf' ||
    mime.startsWith('text/') ||
    mime === 'application/msword' ||
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    mime === 'application/vnd.ms-excel' ||
    mime === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

  if (!mimeAllowed && !extAllowed) {
    return 'Format file belum didukung. Gunakan PDF, JPG, PNG, WEBP, TXT, DOCX, atau XLSX.';
  }
  return null;
}

export async function ensureEmergencyArchiveFolder(
  accessToken: string,
): Promise<DriveFolderInfo> {
  const escapedName = EMERGENCY_ARCHIVE_FOLDER_NAME.replace(/'/g, "\\'");
  const query = `name='${escapedName}' and mimeType='${FOLDER_MIME_TYPE}' and trashed=false`;
  const searchUrl = `${DRIVE_FILES_API}?q=${encodeURIComponent(query)}&fields=files(id,name,webViewLink)&pageSize=5`;

  const searchResult = await driveJsonFetch<{ files?: DriveFolderInfo[] }>(
    searchUrl,
    accessToken,
  );

  if (searchResult.files && searchResult.files.length > 0) {
    return searchResult.files[0];
  }

  const created = await driveJsonFetch<DriveFolderInfo>(
    `${DRIVE_FILES_API}?fields=id,name,webViewLink`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        name: EMERGENCY_ARCHIVE_FOLDER_NAME,
        mimeType: FOLDER_MIME_TYPE,
        description:
          'Folder arsip dokumen pribadi & darurat keluarga yang dikelola melalui aplikasi Kas Keluarga.',
      }),
    },
  );

  return created;
}

export async function listEmergencyDocuments(
  accessToken: string,
  folderId: string,
): Promise<DriveVaultDocument[]> {
  const query = `'${folderId}' in parents and mimeType!='${FOLDER_MIME_TYPE}' and trashed=false`;
  const fields =
    'files(id,name,mimeType,size,createdTime,modifiedTime,webViewLink,description,appProperties)';
  const url = `${DRIVE_FILES_API}?q=${encodeURIComponent(query)}&orderBy=modifiedTime desc&pageSize=100&fields=${encodeURIComponent(fields)}`;

  const data = await driveJsonFetch<{ files?: RawDriveFile[] }>(url, accessToken);
  return (data.files || []).map(mapRawDriveFile);
}

export interface UploadDocumentParams {
  file: File;
  displayName: string;
  category: DocumentCategoryId;
  ownerMember: string;
  docNumber: string;
  expiryDate?: string;
  notes: string;
  isEmergencyPriority: boolean;
}

export function uploadEmergencyDocument(
  accessToken: string,
  folderId: string,
  params: UploadDocumentParams,
  onProgress?: (percent: number) => void,
): Promise<DriveVaultDocument> {
  const cleanTitle = params.displayName.trim() || params.file.name;
  const contentType = params.file.type || 'application/octet-stream';

  const metadata = {
    name: cleanTitle,
    parents: [folderId],
    mimeType: contentType,
    description: params.notes.trim().slice(0, 1000),
    appProperties: buildCompactAppProperties({
      category: params.category,
      ownerMember: params.ownerMember || 'Keluarga',
      docNumber: params.docNumber,
      expiryDate: params.expiryDate,
      isEmergencyPriority: params.isEmergencyPriority,
    }),
  };

  const boundary = `kas_keluarga_drive_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  const preamble =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${contentType}\r\n\r\n`;
  const closing = `\r\n--${boundary}--`;

  const bodyBlob = new Blob([preamble, params.file, closing], {
    type: `multipart/related; boundary=${boundary}`,
  });

  const fields =
    'id,name,mimeType,size,createdTime,modifiedTime,webViewLink,description,appProperties';
  const uploadUrl = `${DRIVE_UPLOAD_API}?uploadType=multipart&fields=${encodeURIComponent(fields)}`;

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', uploadUrl, true);
    xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
    xhr.setRequestHeader('Content-Type', `multipart/related; boundary=${boundary}`);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      if (xhr.status === 401) {
        reject(new DriveAuthExpiredError());
        return;
      }
      if (xhr.status < 200 || xhr.status >= 300) {
        let message = `Gagal mengunggah dokumen (${xhr.status}).`;
        try {
          const parsed = JSON.parse(xhr.responseText);
          if (parsed?.error?.message) {
            message = parsed.error.message;
          }
        } catch {
          // ignore
        }
        reject(new Error(message));
        return;
      }
      try {
        const raw = JSON.parse(xhr.responseText) as RawDriveFile;
        onProgress?.(100);
        resolve(mapRawDriveFile(raw));
      } catch {
        reject(new Error('Respons Google Drive tidak valid setelah upload.'));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Koneksi terputus saat mengunggah dokumen ke Google Drive.'));
    };

    xhr.send(bodyBlob);
  });
}

export async function updateEmergencyDocumentMetadata(
  accessToken: string,
  fileId: string,
  updates: {
    name: string;
    category: DocumentCategoryId;
    ownerMember: string;
    docNumber: string;
    expiryDate?: string;
    notes: string;
    isEmergencyPriority: boolean;
  },
): Promise<DriveVaultDocument> {
  const fields =
    'id,name,mimeType,size,createdTime,modifiedTime,webViewLink,description,appProperties';
  const url = `${DRIVE_FILES_API}/${encodeURIComponent(fileId)}?fields=${encodeURIComponent(fields)}`;

  const raw = await driveJsonFetch<RawDriveFile>(url, accessToken, {
    method: 'PATCH',
    body: JSON.stringify({
      name: updates.name.trim(),
      description: updates.notes.trim().slice(0, 1000),
      appProperties: buildCompactAppProperties({
        category: updates.category,
        ownerMember: updates.ownerMember || 'Keluarga',
        docNumber: updates.docNumber,
        expiryDate: updates.expiryDate,
        isEmergencyPriority: updates.isEmergencyPriority,
      }),
    }),
  });

  return mapRawDriveFile(raw);
}

export async function trashEmergencyDocument(
  accessToken: string,
  fileId: string,
): Promise<void> {
  const url = `${DRIVE_FILES_API}/${encodeURIComponent(fileId)}?fields=id,trashed`;
  await driveJsonFetch<{ id: string; trashed?: boolean }>(url, accessToken, {
    method: 'PATCH',
    body: JSON.stringify({ trashed: true }),
  });
}

export async function fetchDriveFileBlob(
  accessToken: string,
  fileId: string,
  fallbackMimeType?: string,
): Promise<{ blob: Blob; objectUrl: string; mimeType: string }> {
  const url = `${DRIVE_FILES_API}/${encodeURIComponent(fileId)}?alt=media`;
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (response.status === 401) {
    throw new DriveAuthExpiredError();
  }

  if (!response.ok) {
    let message = `Gagal mengambil isi dokumen dari Google Drive (${response.status}).`;
    try {
      const errBody = await response.json();
      if (errBody?.error?.message) {
        message = errBody.error.message;
      }
    } catch {
      // ignore
    }
    throw new Error(message);
  }

  const rawBlob = await response.blob();
  const resolvedMime =
    rawBlob.type && rawBlob.type !== 'application/octet-stream'
      ? rawBlob.type
      : fallbackMimeType || 'application/octet-stream';

  const typedBlob =
    rawBlob.type === resolvedMime ? rawBlob : new Blob([rawBlob], { type: resolvedMime });

  const objectUrl = URL.createObjectURL(typedBlob);
  return {
    blob: typedBlob,
    objectUrl,
    mimeType: resolvedMime,
  };
}
