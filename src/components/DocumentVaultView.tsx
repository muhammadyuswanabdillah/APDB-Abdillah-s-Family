import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowUpDown,
  Bell,
  BellOff,
  BellRing,
  CalendarClock,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileImage,
  FileText,
  FolderOpen,
  HardDrive,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  clearCachedDriveAccessToken,
  getCachedDriveAccessToken,
  getFirebaseAuthErrorCode,
  signInWithGoogleDrive,
} from '../lib/firebase';
import {
  DOCUMENT_CATEGORIES,
  DOCUMENT_QUICK_TEMPLATES,
  DocumentCategoryId,
  DocumentExpiryStatus,
  DocumentQuickTemplate,
  DriveAuthExpiredError,
  DriveFolderInfo,
  DriveVaultDocument,
  EMERGENCY_ARCHIVE_FOLDER_NAME,
  ensureEmergencyArchiveFolder,
  fetchDriveFileBlob,
  formatFileSize,
  getCategoryLabel,
  getDocumentExpiryStatus,
  getPreviewKind,
  listEmergencyDocuments,
  trashEmergencyDocument,
  updateEmergencyDocumentMetadata,
  uploadEmergencyDocument,
  validateDocumentFile,
} from '../lib/googleDriveService';
import {
  CachedDocumentExpiryAlert,
  getBrowserNotificationPermission,
  isBrowserNotificationSupported,
  notifyExpiringDocumentsViaBrowser,
  requestBrowserNotificationPermission,
  saveCachedDocumentExpiryAlerts,
  sendBrowserNotification,
} from '../lib/notifications';
import { ConfirmModal } from './ConfirmModal';

interface DocumentVaultViewProps {
  uid?: string;
  displayName: string;
  familyMembers: string[];
  privacyMasked?: boolean;
  browserNotifEnabled?: boolean;
  onToggleBrowserNotif?: (enabled: boolean) => void;
  onDocumentAlertsSynced?: (alerts: CachedDocumentExpiryAlert[]) => void;
}

function formatDriveDate(iso: string): string {
  if (!iso) return '-';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '-';
  return parsed.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function maskDocNumber(value: string, masked: boolean): string {
  if (!value) return '-';
  if (!masked) return value;
  if (value.length <= 4) return '••••';
  return `${value.slice(0, 2)}••••••${value.slice(-2)}`;
}

function getExpiryBadgeClasses(status: DocumentExpiryStatus): string {
  if (status.tier === 'expired' || status.tier === 'critical') {
    return 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-800/70';
  }
  if (status.tier === 'warning') {
    return 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800/70';
  }
  return 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60';
}

function getExpiryCardAccentClasses(status: DocumentExpiryStatus | null): string {
  if (!status) return 'border-line hover:border-brand/40';
  if (status.tier === 'expired' || status.tier === 'critical') {
    return 'border-rose-300 dark:border-rose-800/70 hover:border-rose-400 dark:hover:border-rose-700';
  }
  if (status.tier === 'warning') {
    return 'border-amber-300 dark:border-amber-800/70 hover:border-amber-400 dark:hover:border-amber-700';
  }
  return 'border-line hover:border-brand/40';
}

function renderHighlightedText(text: string, query: string): React.ReactNode {
  const terms = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 2);
  if (terms.length === 0 || !text) return text;

  const escaped = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(regex);
  if (parts.length <= 1) return text;

  return parts.map((part, idx) =>
    terms.some((t) => part.toLowerCase() === t) ? (
      <mark
        key={`${idx}-${part}`}
        className="bg-amber-200/80 dark:bg-amber-500/30 text-ink rounded-xs px-0.5"
      >
        {part}
      </mark>
    ) : (
      <React.Fragment key={`${idx}-${part}`}>{part}</React.Fragment>
    ),
  );
}

export function DocumentVaultView({
  uid = 'default',
  displayName,
  familyMembers,
  privacyMasked = false,
  browserNotifEnabled = false,
  onToggleBrowserNotif,
  onDocumentAlertsSynced,
}: DocumentVaultViewProps) {
  const [hasToken, setHasToken] = useState<boolean>(Boolean(getCachedDriveAccessToken()));
  const [authorizing, setAuthorizing] = useState(false);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(
    () => getBrowserNotificationPermission(),
  );
  const [localNotifEnabled, setLocalNotifEnabled] = useState(browserNotifEnabled);
  useEffect(() => {
    setLocalNotifEnabled(browserNotifEnabled);
  }, [browserNotifEnabled]);
  const effectiveNotifEnabled = onToggleBrowserNotif ? browserNotifEnabled : localNotifEnabled;

  const [folder, setFolder] = useState<DriveFolderInfo | null>(null);
  const [documents, setDocuments] = useState<DriveVaultDocument[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<DocumentCategoryId | 'all'>('all');
  const [selectedOwner, setSelectedOwner] = useState<string>('all');
  const [selectedFileType, setSelectedFileType] = useState<'all' | 'image' | 'pdf' | 'other'>('all');
  const [sortBy, setSortBy] = useState<
    'priority_recent' | 'expiry_soonest' | 'recent' | 'name_asc' | 'size_desc'
  >('priority_recent');
  const [onlyEmergency, setOnlyEmergency] = useState(false);
  const [onlyExpiringSoon, setOnlyExpiringSoon] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Upload Panel State
  const [uploadPanelOpen, setUploadPanelOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [localThumbUrl, setLocalThumbUrl] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState<DocumentCategoryId>('ktp_identitas');
  const [docOwner, setDocOwner] = useState(displayName || 'Keluarga');
  const [docNumber, setDocNumber] = useState('');
  const [docExpiryDate, setDocExpiryDate] = useState('');
  const [docNumberPlaceholder, setDocNumberPlaceholder] = useState('Opsional (NIK / No. Seri)');
  const [docNotes, setDocNotes] = useState('');
  const [docPriority, setDocPriority] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Preview Modal State
  const [previewDoc, setPreviewDoc] = useState<DriveVaultDocument | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);
  const [previewMime, setPreviewMime] = useState<string>('');
  const [previewTextContent, setPreviewTextContent] = useState<string>('');
  const [imageZoom, setImageZoom] = useState(1);
  const [imageRotation, setImageRotation] = useState(0);
  const [revealNumberInPreview, setRevealNumberInPreview] = useState(false);

  // Download Busy State
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  // Edit Metadata Modal State
  const [editingDoc, setEditingDoc] = useState<DriveVaultDocument | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState<DocumentCategoryId>('ktp_identitas');
  const [editOwner, setEditOwner] = useState('');
  const [editNumber, setEditNumber] = useState('');
  const [editExpiryDate, setEditExpiryDate] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editPriority, setEditPriority] = useState(false);
  const [confirmEditSave, setConfirmEditSave] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete (Trash) Confirmation Modal State
  const [deletingDoc, setDeletingDoc] = useState<DriveVaultDocument | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const memberSuggestions = useMemo(() => {
    const set = new Set<string>();
    if (displayName?.trim()) set.add(displayName.trim());
    familyMembers.forEach((m) => {
      if (m.trim()) set.add(m.trim());
    });
    set.add('Keluarga');
    return Array.from(set);
  }, [displayName, familyMembers]);

  // Cleanup local upload thumbnail URL on change/unmount
  useEffect(() => {
    return () => {
      if (localThumbUrl) {
        URL.revokeObjectURL(localThumbUrl);
      }
    };
  }, [localThumbUrl]);

  // Cleanup preview blob URL on change/unmount
  useEffect(() => {
    return () => {
      if (previewBlobUrl) {
        URL.revokeObjectURL(previewBlobUrl);
      }
    };
  }, [previewBlobUrl]);

  const handleDriveAuthExpired = useCallback(() => {
    clearCachedDriveAccessToken();
    setHasToken(false);
    setErrorMessage(
      'Sesi izin Google Drive berakhir. Silakan hubungkan kembali Google Drive untuk melanjutkan.',
    );
  }, []);

  const loadVaultContents = useCallback(async () => {
    const token = getCachedDriveAccessToken();
    if (!token) {
      setHasToken(false);
      return;
    }

    setLoadingDocs(true);
    setErrorMessage(null);
    try {
      const targetFolder = await ensureEmergencyArchiveFolder(token);
      const files = await listEmergencyDocuments(token, targetFolder.id);
      setFolder(targetFolder);
      setDocuments(files);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        handleDriveAuthExpired();
      } else {
        setErrorMessage(
          err instanceof Error ? err.message : 'Gagal memuat arsip dokumen dari Google Drive.',
        );
      }
    } finally {
      setLoadingDocs(false);
    }
  }, [handleDriveAuthExpired]);

  useEffect(() => {
    if (hasToken) {
      void loadVaultContents();
    } else {
      setFolder(null);
      setDocuments([]);
    }
  }, [hasToken, loadVaultContents]);

  // Sync expiry alerts cache & trigger automatic browser notification for < 30 days
  useEffect(() => {
    if (!hasToken) return;
    const alerts: CachedDocumentExpiryAlert[] = documents
      .filter((d) => Boolean(d.expiryDate))
      .map((d) => ({
        id: d.id,
        name: d.name,
        category: d.category,
        ownerMember: d.ownerMember,
        expiryDate: d.expiryDate,
        isEmergencyPriority: d.isEmergencyPriority,
      }));
    saveCachedDocumentExpiryAlerts(uid, alerts);
    onDocumentAlertsSynced?.(alerts);

    if (effectiveNotifEnabled && notifPermission === 'granted' && alerts.length > 0) {
      notifyExpiringDocumentsViaBrowser(uid, alerts);
    }
  }, [
    hasToken,
    documents,
    uid,
    effectiveNotifEnabled,
    notifPermission,
    onDocumentAlertsSynced,
  ]);

  async function handleEnableOrToggleBrowserNotifications() {
    if (!isBrowserNotificationSupported()) {
      setErrorMessage('Browser pada perangkat ini tidak mendukung notifikasi desktop.');
      return;
    }

    if (effectiveNotifEnabled && notifPermission === 'granted') {
      if (onToggleBrowserNotif) onToggleBrowserNotif(false);
      else setLocalNotifEnabled(false);
      setStatusMessage('Pengingat notifikasi browser otomatis dijeda.');
      return;
    }

    const perm = await requestBrowserNotificationPermission();
    setNotifPermission(perm);

    if (perm === 'granted') {
      if (onToggleBrowserNotif) onToggleBrowserNotif(true);
      else setLocalNotifEnabled(true);

      const alerts: CachedDocumentExpiryAlert[] = documents
        .filter((d) => Boolean(d.expiryDate))
        .map((d) => ({
          id: d.id,
          name: d.name,
          category: d.category,
          ownerMember: d.ownerMember,
          expiryDate: d.expiryDate,
          isEmergencyPriority: d.isEmergencyPriority,
        }));
      const result = notifyExpiringDocumentsViaBrowser(uid, alerts, { force: true });
      if (result.candidatesCount > 0) {
        setStatusMessage(
          `Notifikasi browser otomatis aktif. ${result.candidatesCount} dokumen masa berlaku < 30 hari sudah diingatkan.`,
        );
      } else {
        sendBrowserNotification(
          'Pengingat Dokumen Aktif',
          'Browser akan memberi tahu otomatis jika ada dokumen dengan masa berlaku kurang dari 30 hari.',
          { tag: 'kas-keluarga-doc-enabled' },
        );
        setStatusMessage(
          'Pengingat notifikasi browser otomatis aktif untuk dokumen dengan masa berlaku < 30 hari.',
        );
      }
    } else if (perm === 'denied') {
      if (onToggleBrowserNotif) onToggleBrowserNotif(false);
      else setLocalNotifEnabled(false);
      setErrorMessage(
        'Izin notifikasi diblokir oleh browser. Klik ikon gembok/pengaturan situs di bilah alamat browser untuk mengizinkan notifikasi.',
      );
    }
  }

  async function handleConnectDrive() {
    if (authorizing) return;
    setAuthorizing(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await signInWithGoogleDrive();
      if (res.cancelled) {
        setErrorMessage(
          'Koneksi Google Drive dibatalkan atau jendela ditutup. Jika muncul "Error 403: access_denied", gunakan akun Google pemilik proyek atau tambahkan email tersebut ke daftar Test users di Google Cloud Console.',
        );
      } else if (res.accessToken) {
        setHasToken(true);
        setStatusMessage('Google Drive berhasil terhubung. Folder arsip darurat siap digunakan.');
      } else {
        setErrorMessage('Token akses Google Drive belum diterima. Silakan coba lagi.');
      }
    } catch (err) {
      const code = getFirebaseAuthErrorCode(err);
      const rawMessage = err instanceof Error ? err.message : String(err || '');
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErrorMessage(
          'Koneksi Google Drive dibatalkan atau jendela ditutup. Jika muncul "Error 403: access_denied", gunakan akun Google pemilik proyek atau tambahkan email tersebut ke daftar Test users di Google Cloud Console.',
        );
      } else if (code === 'auth/popup-blocked') {
        setErrorMessage(
          'Pop-up Google Drive diblokir browser. Izinkan pop-up untuk situs ini lalu coba lagi.',
        );
      } else if (code === 'auth/unauthorized-domain') {
        setErrorMessage(
          'Domain ini belum diotorisasi di Firebase Authentication. Muat ulang aplikasi atau periksa pengaturan domain.',
        );
      } else if (
        code === 'auth/access-denied' ||
        rawMessage.toLowerCase().includes('access_denied')
      ) {
        setErrorMessage(
          'Akses Google Drive ditolak (access_denied). Pastikan akun Google Anda memiliki izin akses.',
        );
      } else if (code === 'auth/network-request-failed') {
        setErrorMessage(
          'Koneksi ke layanan Google gagal. Periksa jaringan internet Anda lalu coba lagi.',
        );
      } else {
        setErrorMessage('Gagal menghubungkan Google Drive. Pastikan pop-up login Google diizinkan.');
      }
    } finally {
      setAuthorizing(false);
    }
  }

  function handleDisconnectDriveSession() {
    clearCachedDriveAccessToken();
    setHasToken(false);
    setFolder(null);
    setDocuments([]);
    setUploadPanelOpen(false);
    closePreviewModal();
    setStatusMessage('Sesi Google Drive diputuskan dari browser ini. File Anda tetap aman di Drive.');
  }

  function selectFileForUpload(file: File | null) {
    if (localThumbUrl) {
      URL.revokeObjectURL(localThumbUrl);
      setLocalThumbUrl(null);
    }
    if (!file) {
      setSelectedFile(null);
      return;
    }

    const validationError = validateDocumentFile(file);
    if (validationError) {
      setErrorMessage(validationError);
      setSelectedFile(null);
      return;
    }

    setErrorMessage(null);
    setSelectedFile(file);
    if (!docTitle.trim()) {
      const baseName = file.name.replace(/\.[^/.]+$/, '');
      setDocTitle(baseName);
    }
    if (file.type.startsWith('image/')) {
      setLocalThumbUrl(URL.createObjectURL(file));
    }
  }

  function applyQuickTemplate(tpl: DocumentQuickTemplate) {
    setUploadPanelOpen(true);
    setDocCategory(tpl.category);
    setDocPriority(tpl.isEmergencyPriority);
    setDocNumberPlaceholder(tpl.placeholderNumber);
    const ownerLabel = docOwner.trim() || displayName || 'Keluarga';
    setDocTitle(`${tpl.titlePrefix} - ${ownerLabel}`);
    setErrorMessage(null);
  }

  function resetUploadForm() {
    if (localThumbUrl) {
      URL.revokeObjectURL(localThumbUrl);
      setLocalThumbUrl(null);
    }
    setSelectedFile(null);
    setDocTitle('');
    setDocNumber('');
    setDocExpiryDate('');
    setDocNotes('');
    setDocNumberPlaceholder('Opsional (NIK / No. Seri)');
    setUploadProgress(0);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  async function handleUploadSubmit(e: React.FormEvent) {
    e.preventDefault();
    const token = getCachedDriveAccessToken();
    if (!token) {
      handleDriveAuthExpired();
      return;
    }
    if (!selectedFile) {
      setErrorMessage('Pilih file dokumen terlebih dahulu sebelum mengunggah.');
      return;
    }

    const validationError = validateDocumentFile(selectedFile);
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setUploading(true);
    setUploadProgress(5);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const targetFolder = folder || (await ensureEmergencyArchiveFolder(token));
      if (!folder) setFolder(targetFolder);

      const uploaded = await uploadEmergencyDocument(
        token,
        targetFolder.id,
        {
          file: selectedFile,
          displayName: docTitle.trim() || selectedFile.name,
          category: docCategory,
          ownerMember: docOwner.trim() || 'Keluarga',
          docNumber: docNumber.trim(),
          expiryDate: docExpiryDate.trim(),
          notes: docNotes.trim(),
          isEmergencyPriority: docPriority,
        },
        (pct) => setUploadProgress(pct),
      );

      setDocuments((prev) => [uploaded, ...prev]);
      setStatusMessage(`Dokumen "${uploaded.name}" berhasil disimpan ke Google Drive.`);
      resetUploadForm();
      setUploadPanelOpen(false);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        handleDriveAuthExpired();
      } else {
        setErrorMessage(
          err instanceof Error ? err.message : 'Gagal mengunggah dokumen ke Google Drive.',
        );
      }
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  }

  function closePreviewModal() {
    setPreviewDoc(null);
    setPreviewLoading(false);
    setPreviewError(null);
    setPreviewTextContent('');
    setPreviewMime('');
    setImageZoom(1);
    setImageRotation(0);
    setRevealNumberInPreview(false);
    setPreviewBlobUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }

  async function handleOpenPreview(doc: DriveVaultDocument) {
    const token = getCachedDriveAccessToken();
    if (!token) {
      handleDriveAuthExpired();
      return;
    }

    setPreviewBlobUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setPreviewDoc(doc);
    setPreviewLoading(true);
    setPreviewError(null);
    setPreviewTextContent('');
    setPreviewMime(doc.mimeType);
    setImageZoom(1);
    setImageRotation(0);
    setRevealNumberInPreview(false);

    try {
      const result = await fetchDriveFileBlob(token, doc.id, doc.mimeType);
      setPreviewBlobUrl(result.objectUrl);
      setPreviewMime(result.mimeType);

      if (getPreviewKind(result.mimeType, doc.name) === 'text') {
        const text = await result.blob.text();
        setPreviewTextContent(text.slice(0, 60_000));
      }
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        closePreviewModal();
        handleDriveAuthExpired();
      } else {
        setPreviewError(
          err instanceof Error ? err.message : 'Gagal memuat pratinjau dokumen dari Google Drive.',
        );
      }
    } finally {
      setPreviewLoading(false);
    }
  }

  async function handleDownloadDocument(doc: DriveVaultDocument) {
    const token = getCachedDriveAccessToken();
    if (!token) {
      handleDriveAuthExpired();
      return;
    }

    setDownloadingId(doc.id);
    setErrorMessage(null);
    try {
      const result = await fetchDriveFileBlob(token, doc.id, doc.mimeType);
      const anchor = document.createElement('a');
      anchor.href = result.objectUrl;
      anchor.download = doc.name;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      window.setTimeout(() => URL.revokeObjectURL(result.objectUrl), 1500);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        handleDriveAuthExpired();
      } else {
        setErrorMessage(err instanceof Error ? err.message : 'Gagal mengunduh dokumen.');
      }
    } finally {
      setDownloadingId(null);
    }
  }

  function openEditModal(doc: DriveVaultDocument) {
    setEditingDoc(doc);
    setEditTitle(doc.name);
    setEditCategory(doc.category);
    setEditOwner(doc.ownerMember);
    setEditNumber(doc.docNumber);
    setEditExpiryDate(doc.expiryDate || '');
    setEditNotes(doc.notes);
    setEditPriority(doc.isEmergencyPriority);
    setConfirmEditSave(false);
  }

  async function handleConfirmSaveEdit() {
    if (!editingDoc) return;
    const token = getCachedDriveAccessToken();
    if (!token) {
      setEditingDoc(null);
      handleDriveAuthExpired();
      return;
    }

    setSavingEdit(true);
    setErrorMessage(null);
    try {
      const updated = await updateEmergencyDocumentMetadata(token, editingDoc.id, {
        name: editTitle.trim() || editingDoc.name,
        category: editCategory,
        ownerMember: editOwner.trim() || 'Keluarga',
        docNumber: editNumber.trim(),
        expiryDate: editExpiryDate.trim(),
        notes: editNotes.trim(),
        isEmergencyPriority: editPriority,
      });

      setDocuments((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      if (previewDoc?.id === updated.id) {
        setPreviewDoc(updated);
      }
      setStatusMessage(`Informasi dokumen "${updated.name}" berhasil diperbarui di Google Drive.`);
      setEditingDoc(null);
      setConfirmEditSave(false);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        setEditingDoc(null);
        handleDriveAuthExpired();
      } else {
        setErrorMessage(err instanceof Error ? err.message : 'Gagal memperbarui metadata dokumen.');
      }
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleConfirmDeleteDoc() {
    if (!deletingDoc) return;
    const token = getCachedDriveAccessToken();
    if (!token) {
      setDeletingDoc(null);
      handleDriveAuthExpired();
      return;
    }

    setDeletingBusy(true);
    setErrorMessage(null);
    try {
      await trashEmergencyDocument(token, deletingDoc.id);
      setDocuments((prev) => prev.filter((d) => d.id !== deletingDoc.id));
      if (previewDoc?.id === deletingDoc.id) {
        closePreviewModal();
      }
      setStatusMessage(
        `Dokumen "${deletingDoc.name}" dipindahkan ke Sampah Google Drive.`,
      );
      setDeletingDoc(null);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        setDeletingDoc(null);
        handleDriveAuthExpired();
      } else {
        setErrorMessage(err instanceof Error ? err.message : 'Gagal menghapus dokumen dari Drive.');
      }
    } finally {
      setDeletingBusy(false);
    }
  }

  const categoryMetaMap = useMemo(() => {
    const map = new Map<DocumentCategoryId, (typeof DOCUMENT_CATEGORIES)[number]>();
    DOCUMENT_CATEGORIES.forEach((cat) => map.set(cat.id, cat));
    return map;
  }, []);

  const availableOwners = useMemo(() => {
    const owners = new Set<string>();
    documents.forEach((doc) => {
      if (doc.ownerMember.trim()) owners.add(doc.ownerMember.trim());
    });
    return Array.from(owners).sort((a, b) => a.localeCompare(b, 'id'));
  }, [documents]);

  // Press "/" to focus instant search bar when vault is active
  useEffect(() => {
    if (!hasToken) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      e.preventDefault();
      searchInputRef.current?.focus();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [hasToken]);

  const matchesNonCategoryFilters = useCallback(
    (doc: DriveVaultDocument): boolean => {
      if (onlyEmergency && !doc.isEmergencyPriority) return false;
      if (onlyExpiringSoon) {
        const exp = getDocumentExpiryStatus(doc.expiryDate);
        if (!exp || exp.daysRemaining > 30) return false;
      }
      if (selectedOwner !== 'all' && doc.ownerMember.trim() !== selectedOwner) return false;
      if (selectedFileType !== 'all') {
        const kind = getPreviewKind(doc.mimeType, doc.name);
        if (selectedFileType === 'image' && kind !== 'image') return false;
        if (selectedFileType === 'pdf' && kind !== 'pdf') return false;
        if (selectedFileType === 'other' && (kind === 'image' || kind === 'pdf')) return false;
      }

      const terms = searchQuery
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean);
      if (terms.length === 0) return true;

      const catMeta = categoryMetaMap.get(doc.category);
      const expStatus = getDocumentExpiryStatus(doc.expiryDate);
      const searchableBlob = [
        doc.name,
        doc.ownerMember,
        doc.docNumber,
        doc.expiryDate,
        expStatus?.badgeLabel || '',
        doc.notes,
        catMeta?.label || '',
        catMeta?.shortLabel || '',
        catMeta?.examples || '',
      ]
        .join(' ')
        .toLowerCase();

      return terms.every((term) => searchableBlob.includes(term));
    },
    [onlyEmergency, onlyExpiringSoon, selectedOwner, selectedFileType, searchQuery, categoryMetaMap],
  );

  const preCategoryFilteredDocuments = useMemo(
    () => documents.filter(matchesNonCategoryFilters),
    [documents, matchesNonCategoryFilters],
  );

  const categoryMatchCounts = useMemo(() => {
    const counts = new Map<DocumentCategoryId, number>();
    DOCUMENT_CATEGORIES.forEach((cat) => counts.set(cat.id, 0));
    preCategoryFilteredDocuments.forEach((doc) => {
      counts.set(doc.category, (counts.get(doc.category) || 0) + 1);
    });
    return counts;
  }, [preCategoryFilteredDocuments]);

  const filteredDocuments = useMemo(() => {
    const list =
      selectedCategory === 'all'
        ? preCategoryFilteredDocuments
        : preCategoryFilteredDocuments.filter((doc) => doc.category === selectedCategory);

    return [...list].sort((a, b) => {
      if (sortBy === 'expiry_soonest') {
        const expA = getDocumentExpiryStatus(a.expiryDate);
        const expB = getDocumentExpiryStatus(b.expiryDate);
        if (expA && expB) return expA.daysRemaining - expB.daysRemaining;
        if (expA) return -1;
        if (expB) return 1;
        return b.modifiedTime.localeCompare(a.modifiedTime);
      }
      if (sortBy === 'name_asc') {
        return a.name.localeCompare(b.name, 'id');
      }
      if (sortBy === 'size_desc') {
        return b.sizeBytes - a.sizeBytes;
      }
      if (sortBy === 'priority_recent' && a.isEmergencyPriority !== b.isEmergencyPriority) {
        return a.isEmergencyPriority ? -1 : 1;
      }
      return b.modifiedTime.localeCompare(a.modifiedTime);
    });
  }, [preCategoryFilteredDocuments, selectedCategory, sortBy]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    selectedCategory !== 'all' ||
    selectedOwner !== 'all' ||
    selectedFileType !== 'all' ||
    onlyEmergency ||
    onlyExpiringSoon;

  function resetAllFilters() {
    setSearchQuery('');
    setSelectedCategory('all');
    setSelectedOwner('all');
    setSelectedFileType('all');
    setOnlyEmergency(false);
    setOnlyExpiringSoon(false);
    setSortBy('priority_recent');
  }

  const totalStorageBytes = useMemo(
    () => documents.reduce((acc, doc) => acc + doc.sizeBytes, 0),
    [documents],
  );
  const emergencyCount = useMemo(
    () => documents.filter((d) => d.isEmergencyPriority).length,
    [documents],
  );
  const expiryStats = useMemo(() => {
    let expiredCount = 0;
    let within30DaysCount = 0;
    documents.forEach((doc) => {
      const status = getDocumentExpiryStatus(doc.expiryDate);
      if (!status) return;
      if (status.tier === 'expired') expiredCount += 1;
      else if (status.tier === 'critical' || status.tier === 'warning') within30DaysCount += 1;
    });
    return {
      expiredCount,
      within30DaysCount,
      attentionCount: expiredCount + within30DaysCount,
    };
  }, [documents]);

  const activePreviewKind = previewDoc
    ? getPreviewKind(previewMime || previewDoc.mimeType, previewDoc.name)
    : 'other';
  const previewExpiryStatus = previewDoc
    ? getDocumentExpiryStatus(previewDoc.expiryDate)
    : null;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand">
              <ShieldCheck className="w-4 h-4" />
              <span>Brankas Arsip Darurat Keluarga · Google Drive</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-ink tracking-tight">
              Arsip Dokumen Pribadi &amp; Darurat
            </h2>
            <p className="text-sm text-ink-muted max-w-2xl">
              Unggah salinan digital KTP, Kartu Keluarga, Ijazah, Transkrip Nilai, Paspor, hingga polis asuransi langsung ke folder khusus di Google Drive Anda dan pratinjau kapan saja dari aplikasi.
            </p>
          </div>

          {hasToken && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {notifPermission !== 'unsupported' && (
                <button
                  type="button"
                  onClick={() => void handleEnableOrToggleBrowserNotifications()}
                  title={
                    notifPermission === 'denied'
                      ? 'Izin notifikasi diblokir di pengaturan browser'
                      : effectiveNotifEnabled && notifPermission === 'granted'
                        ? 'Klik untuk menjeda notifikasi browser otomatis (< 30 hari)'
                        : 'Aktifkan pengingat notifikasi browser otomatis untuk dokumen < 30 hari'
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium border rounded-lg transition-colors ${
                    effectiveNotifEnabled && notifPermission === 'granted'
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800/70 hover:bg-emerald-100/70 dark:hover:bg-emerald-950/60'
                      : notifPermission === 'denied'
                        ? 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60'
                        : 'bg-surface-muted hover:bg-surface-hover text-ink border-line'
                  }`}
                >
                  {effectiveNotifEnabled && notifPermission === 'granted' ? (
                    <>
                      <BellRing className="w-3.5 h-3.5 shrink-0" />
                      <span>Notif Otomatis Aktif</span>
                    </>
                  ) : notifPermission === 'denied' ? (
                    <>
                      <BellOff className="w-3.5 h-3.5 shrink-0" />
                      <span>Notif Diblokir</span>
                    </>
                  ) : (
                    <>
                      <Bell className="w-3.5 h-3.5 text-brand shrink-0" />
                      <span>Aktifkan Notif &lt;30 Hr</span>
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => void loadVaultContents()}
                disabled={loadingDocs}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium text-ink bg-surface-muted hover:bg-surface-hover border border-line rounded-lg transition-colors disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingDocs ? 'animate-spin' : ''}`} />
                <span>Muat Ulang</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setUploadPanelOpen((v) => !v);
                  setErrorMessage(null);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs sm:text-sm font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>{uploadPanelOpen ? 'Tutup Form Upload' : 'Unggah Dokumen'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Status / Error Feedback */}
        {statusMessage && (
          <div className="mt-4 flex items-start gap-2.5 p-3 rounded-lg border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 text-xs sm:text-sm">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="flex-1">{statusMessage}</span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="text-current/70 hover:text-current"
              aria-label="Tutup pesan status"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {errorMessage && (
          <div className="mt-4 flex items-start gap-2.5 p-3 rounded-lg border border-rose-200 dark:border-rose-800/60 bg-rose-50/80 dark:bg-rose-950/30 text-rose-800 dark:text-rose-300 text-xs sm:text-sm">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="flex-1">{errorMessage}</span>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="text-current/70 hover:text-current"
              aria-label="Tutup pesan kesalahan"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </section>

      {/* Google Drive Connect Gate */}
      {!hasToken ? (
        <section className="bg-surface border border-line rounded-xl p-6 sm:p-8 text-center max-w-2xl mx-auto space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-brand-soft text-brand flex items-center justify-center mx-auto border border-brand/20">
            <HardDrive className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <h3 className="text-lg font-semibold text-ink">
              Hubungkan Google Drive untuk Arsip Darurat
            </h3>
            <p className="text-sm text-ink-muted leading-relaxed">
              Aplikasi hanya mengakses folder khusus{' '}
              <span className="font-medium text-ink">{EMERGENCY_ARCHIVE_FOLDER_NAME}</span> dan dokumen yang Anda unggah melalui aplikasi ini. File tidak disimpan di server pihak ketiga, melainkan langsung di akun Google Drive Anda.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-left text-xs">
            <div className="p-3 rounded-lg bg-surface-muted border border-line-subtle space-y-1">
              <p className="font-semibold text-ink">1. Upload Langsung</p>
              <p className="text-ink-subtle">
                KTP, KK, Ijazah, Transkrip Nilai, Paspor, &amp; PDF hingga 25 MB.
              </p>
            </div>
            <div className="p-3 rounded-lg bg-surface-muted border border-line-subtle space-y-1">
              <p className="font-semibold text-ink">2. Pratinjau Dalam Aplikasi</p>
              <p className="text-ink-subtle">
                Lihat foto (dengan zoom &amp; putar) serta dokumen PDF tanpa keluar aplikasi.
              </p>
            </div>
            <div className="p-3 rounded-lg bg-surface-muted border border-line-subtle space-y-1">
              <p className="font-semibold text-ink">3. Hak Akses Terbatas</p>
              <p className="text-ink-subtle">
                Aplikasi tidak dapat membaca file pribadi lain di Google Drive Anda.
              </p>
            </div>
          </div>

          <div className="pt-1 flex justify-center">
            <button
              type="button"
              onClick={() => void handleConnectDrive()}
              disabled={authorizing}
              className="inline-flex items-center justify-center gap-2.5 px-5 py-3 min-h-[46px] text-sm font-semibold text-white bg-brand hover:bg-brand-hover rounded-xl transition-colors shadow-sm disabled:opacity-60"
            >
              <HardDrive className="w-4 h-4" />
              <span>
                {authorizing ? 'Menghubungkan Google Drive...' : 'Hubungkan Google Drive'}
              </span>
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* Summary KPI & Quick Templates */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 bg-surface border border-line rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-brand-soft text-brand flex items-center justify-center shrink-0">
                    <FolderOpen className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs text-ink-subtle">Folder Google Drive Aktif</p>
                    <p className="text-sm font-semibold text-ink">
                      {folder?.name || EMERGENCY_ARCHIVE_FOLDER_NAME}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {folder?.webViewLink && (
                    <a
                      href={folder.webViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-ink-muted hover:text-ink border border-line rounded-lg hover:bg-surface-hover transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Buka di Drive</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={handleDisconnectDriveSession}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-ink-muted hover:text-rose-600 dark:hover:text-rose-400 border border-line rounded-lg hover:bg-surface-hover transition-colors"
                  >
                    <span>Putuskan Sesi</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-line-subtle">
                <div>
                  <p className="text-xs text-ink-subtle">Total Arsip</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-ink">
                    {documents.length}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-ink-subtle">Prioritas Darurat</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
                    {emergencyCount}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-ink-subtle">Kedaluwarsa / ≤30 Hr</p>
                  <p
                    className={`text-lg font-bold font-mono tabular-nums ${
                      expiryStats.expiredCount > 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : expiryStats.within30DaysCount > 0
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {expiryStats.attentionCount}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-ink-subtle">Total Ukuran</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-ink">
                    {formatFileSize(totalStorageBytes)}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-surface border border-line rounded-xl p-4 sm:p-5 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                Pintasan Upload Cepat
              </p>
              <div className="grid grid-cols-2 gap-2">
                {DOCUMENT_QUICK_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyQuickTemplate(tpl)}
                    className="flex items-center gap-1.5 px-2.5 py-2 text-left text-xs font-medium text-ink bg-surface-muted hover:bg-surface-hover border border-line-subtle rounded-lg transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5 text-brand shrink-0" />
                    <span className="truncate">{tpl.titlePrefix}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Automatic 30-Day Expiry Alert Banner */}
          {expiryStats.attentionCount > 0 && (
            <div
              className={`rounded-xl border p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                expiryStats.expiredCount > 0
                  ? 'border-rose-300 dark:border-rose-800/70 bg-rose-50/80 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
                  : 'border-amber-300 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
              }`}
              role="status"
            >
              <div className="flex items-start gap-2.5">
                <CalendarClock className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm space-y-0.5">
                  <p className="font-semibold">
                    {expiryStats.expiredCount > 0
                      ? `${expiryStats.expiredCount} dokumen sudah kedaluwarsa`
                      : `${expiryStats.within30DaysCount} dokumen mendekati masa berlaku (≤ 30 hari)`}
                    {expiryStats.expiredCount > 0 && expiryStats.within30DaysCount > 0
                      ? ` dan ${expiryStats.within30DaysCount} dokumen akan habis dalam 30 hari ke depan`
                      : ''}
                    .
                  </p>
                  <p className="text-xs opacity-85">
                    Periksa dokumen identitas, paspor, SIM, STNK, atau polis asuransi yang perlu diperpanjang.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {notifPermission !== 'unsupported' &&
                  !(effectiveNotifEnabled && notifPermission === 'granted') && (
                    <button
                      type="button"
                      onClick={() => void handleEnableOrToggleBrowserNotifications()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-current/25 bg-surface/90 hover:bg-surface transition-colors"
                    >
                      <BellRing className="w-3.5 h-3.5 shrink-0" />
                      <span>Aktifkan Notifikasi Browser</span>
                    </button>
                  )}
                <button
                  type="button"
                  onClick={() => {
                    setOnlyExpiringSoon(true);
                    setSortBy('expiry_soonest');
                  }}
                  className="inline-flex items-center justify-center px-3 py-1.5 text-xs font-semibold rounded-lg border border-current/25 bg-surface/80 hover:bg-surface transition-colors"
                >
                  Tampilkan yang Perlu Perhatian
                </button>
              </div>
            </div>
          )}

          {/* Inline Upload Panel */}
          <AnimatePresence>
            {uploadPanelOpen && (
              <motion.section
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
                className="bg-surface border border-brand/40 rounded-xl p-5 sm:p-6 shadow-xs"
              >
                <div className="flex items-center justify-between gap-4 pb-4 border-b border-line-subtle">
                  <div>
                    <h3 className="text-base font-semibold text-ink">
                      Unggah Dokumen Baru ke Google Drive
                    </h3>
                    <p className="text-xs text-ink-subtle mt-0.5">
                      Format didukung: PDF, JPG, PNG, WEBP, TXT, DOCX, XLSX (maks. 25 MB).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      resetUploadForm();
                      setUploadPanelOpen(false);
                    }}
                    className="p-2 text-ink-subtle hover:text-ink rounded-lg"
                    aria-label="Tutup panel upload"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={handleUploadSubmit} className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-5">
                  {/* File Dropzone */}
                  <div className="lg:col-span-5 space-y-3">
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragActive(true);
                      }}
                      onDragLeave={() => setDragActive(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragActive(false);
                        const dropped = e.dataTransfer.files?.[0] || null;
                        selectFileForUpload(dropped);
                      }}
                      className={`relative border-2 border-dashed rounded-xl p-5 text-center transition-colors ${
                        dragActive
                          ? 'border-brand bg-brand-soft/40'
                          : 'border-line bg-surface-muted/50 hover:border-brand/50'
                      }`}
                    >
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.heic,.txt,.csv,.doc,.docx,.xls,.xlsx"
                        onChange={(e) => selectFileForUpload(e.target.files?.[0] || null)}
                        className="sr-only"
                        id="drive-doc-file-input"
                      />

                      {localThumbUrl ? (
                        <div className="space-y-3">
                          <img
                            src={localThumbUrl}
                            alt="Pratinjau berkas terpilih"
                            className="max-h-44 mx-auto rounded-lg border border-line object-contain bg-surface"
                          />
                          <div className="text-xs text-ink font-medium truncate">
                            {selectedFile?.name} ({formatFileSize(selectedFile?.size || 0)})
                          </div>
                        </div>
                      ) : selectedFile ? (
                        <div className="py-4 space-y-2">
                          <FileText className="w-10 h-10 text-brand mx-auto" />
                          <p className="text-sm font-medium text-ink truncate px-2">
                            {selectedFile.name}
                          </p>
                          <p className="text-xs font-mono text-ink-subtle">
                            {formatFileSize(selectedFile.size)}
                          </p>
                        </div>
                      ) : (
                        <div className="py-5 space-y-2">
                          <Upload className="w-8 h-8 text-ink-subtle mx-auto" />
                          <p className="text-sm font-medium text-ink">
                            Tarik &amp; lepaskan berkas di sini
                          </p>
                          <p className="text-xs text-ink-subtle">
                            atau pilih berkas dari komputer / HP Anda
                          </p>
                        </div>
                      )}

                      <div className="mt-3 flex justify-center gap-2">
                        <label
                          htmlFor="drive-doc-file-input"
                          className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>{selectedFile ? 'Ganti Berkas' : 'Pilih Berkas'}</span>
                        </label>
                        {selectedFile && (
                          <button
                            type="button"
                            onClick={() => selectFileForUpload(null)}
                            className="px-3 py-2 text-xs font-medium text-ink-subtle hover:text-rose-600 rounded-lg"
                          >
                            Hapus
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Metadata Fields */}
                  <div className="lg:col-span-7 space-y-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="space-y-1">
                        <label htmlFor="doc-title-input" className="block text-xs font-medium text-ink-muted">
                          Nama Dokumen
                        </label>
                        <input
                          id="doc-title-input"
                          type="text"
                          required
                          value={docTitle}
                          onChange={(e) => setDocTitle(e.target.value)}
                          placeholder="Contoh: KTP - Ayah / Ijazah S1"
                          className="w-full px-3 py-2 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                        />
                      </div>

                      <div className="space-y-1">
                        <label htmlFor="doc-category-select" className="block text-xs font-medium text-ink-muted">
                          Kategori Arsip
                        </label>
                        <select
                          id="doc-category-select"
                          value={docCategory}
                          onChange={(e) => setDocCategory(e.target.value as DocumentCategoryId)}
                          className="w-full px-3 py-2 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                        >
                          {DOCUMENT_CATEGORIES.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="space-y-1">
                        <label htmlFor="doc-owner-input" className="block text-xs font-medium text-ink-muted">
                          Pemilik / Anggota Keluarga
                        </label>
                        <input
                          id="doc-owner-input"
                          type="text"
                          list="vault-member-suggestions"
                          value={docOwner}
                          onChange={(e) => setDocOwner(e.target.value)}
                          placeholder="Contoh: Ayah, Ibu, Anak"
                          className="w-full px-3 py-2 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                        />
                        <datalist id="vault-member-suggestions">
                          {memberSuggestions.map((name) => (
                            <option key={name} value={name} />
                          ))}
                        </datalist>
                      </div>

                      <div className="space-y-1">
                        <label htmlFor="doc-number-input" className="block text-xs font-medium text-ink-muted">
                          Nomor Dokumen / Referensi
                        </label>
                        <input
                          id="doc-number-input"
                          type="text"
                          value={docNumber}
                          onChange={(e) => setDocNumber(e.target.value)}
                          placeholder={docNumberPlaceholder}
                          className="w-full px-3 py-2 min-h-[42px] text-sm font-mono text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <label htmlFor="doc-expiry-input" className="block text-xs font-medium text-ink-muted">
                            Masa Berlaku / Kedaluwarsa (Opsional)
                          </label>
                          {docExpiryDate && (
                            <button
                              type="button"
                              onClick={() => setDocExpiryDate('')}
                              className="text-[11px] font-medium text-ink-subtle hover:text-ink"
                            >
                              Hapus tanggal
                            </button>
                          )}
                        </div>
                        <input
                          id="doc-expiry-input"
                          type="date"
                          value={docExpiryDate}
                          onChange={(e) => setDocExpiryDate(e.target.value)}
                          className="w-full px-3 py-2 min-h-[42px] text-sm font-mono text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                        />
                      </div>

                      <div className="space-y-1">
                        <label htmlFor="doc-notes-input" className="block text-xs font-medium text-ink-muted">
                          Catatan Tambahan (Opsional)
                        </label>
                        <input
                          id="doc-notes-input"
                          type="text"
                          value={docNotes}
                          onChange={(e) => setDocNotes(e.target.value)}
                          placeholder="Misal: Disimpan di map biru lemari kamar"
                          className="w-full px-3 py-2 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                        />
                      </div>
                    </div>

                    <label className="flex items-center gap-2.5 pt-1 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={docPriority}
                        onChange={(e) => setDocPriority(e.target.checked)}
                        className="w-4 h-4 accent-brand rounded"
                      />
                      <span className="text-xs sm:text-sm text-ink">
                        Tandai sebagai <strong>Prioritas Darurat</strong> (selalu muncul di bagian atas)
                      </span>
                    </label>

                    {uploading && (
                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center justify-between text-xs text-ink-muted">
                          <span>Mengunggah ke Google Drive...</span>
                          <span className="font-mono tabular-nums">{uploadProgress}%</span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-surface-muted overflow-hidden">
                          <div
                            className="h-full bg-brand transition-all duration-150"
                            style={{ width: `${uploadProgress}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap justify-end gap-2.5 pt-2">
                      <button
                        type="button"
                        disabled={uploading}
                        onClick={() => {
                          resetUploadForm();
                          setUploadPanelOpen(false);
                        }}
                        className="px-4 py-2 min-h-[42px] text-xs sm:text-sm font-medium text-ink-muted hover:text-ink border border-line rounded-lg hover:bg-surface-hover transition-colors disabled:opacity-60"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={uploading || !selectedFile}
                        className="inline-flex items-center gap-2 px-5 py-2 min-h-[42px] text-xs sm:text-sm font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors disabled:opacity-60"
                      >
                        <Upload className="w-4 h-4" />
                        <span>{uploading ? 'Mengunggah...' : 'Simpan ke Google Drive'}</span>
                      </button>
                    </div>
                  </div>
                </form>
              </motion.section>
            )}
          </AnimatePresence>

          {/* Search & Instant Category Filter Toolbar */}
          <section className="bg-surface border border-line rounded-xl p-4 sm:p-5 space-y-3.5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
              {/* Instant Search Input */}
              <div className="relative lg:col-span-5">
                <Search className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape' && searchQuery) {
                      setSearchQuery('');
                    }
                  }}
                  placeholder='Cari cepat (mis. "KTP Ayah", "Ijazah", "BPJS") — tekan /'
                  aria-label="Pencarian instan arsip dokumen"
                  className="w-full pl-9 pr-9 py-2 min-h-[40px] text-sm text-ink bg-surface-muted/60 border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      searchInputRef.current?.focus();
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-ink-subtle hover:text-ink rounded-md"
                    aria-label="Hapus kata kunci pencarian"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Owner Filter */}
              <div className="lg:col-span-2">
                <select
                  value={selectedOwner}
                  onChange={(e) => setSelectedOwner(e.target.value)}
                  aria-label="Filter pemilik dokumen"
                  className="w-full px-3 py-2 min-h-[40px] text-xs sm:text-sm text-ink bg-surface-muted/60 border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                >
                  <option value="all">Semua Pemilik</option>
                  {availableOwners.map((owner) => (
                    <option key={owner} value={owner}>
                      {owner}
                    </option>
                  ))}
                </select>
              </div>

              {/* File Type Filter */}
              <div className="lg:col-span-2">
                <select
                  value={selectedFileType}
                  onChange={(e) =>
                    setSelectedFileType(e.target.value as 'all' | 'image' | 'pdf' | 'other')
                  }
                  aria-label="Filter format file"
                  className="w-full px-3 py-2 min-h-[40px] text-xs sm:text-sm text-ink bg-surface-muted/60 border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                >
                  <option value="all">Semua Format</option>
                  <option value="image">Foto / Gambar</option>
                  <option value="pdf">Dokumen PDF</option>
                  <option value="other">Lainnya (DOC/TXT)</option>
                </select>
              </div>

              {/* Sort Selector + Expiry & Emergency Toggles */}
              <div className="lg:col-span-3 flex flex-wrap sm:flex-nowrap gap-2">
                <div className="relative flex-1 min-w-[130px]">
                  <ArrowUpDown className="w-3.5 h-3.5 text-ink-subtle absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={sortBy}
                    onChange={(e) =>
                      setSortBy(
                        e.target.value as
                          | 'priority_recent'
                          | 'expiry_soonest'
                          | 'recent'
                          | 'name_asc'
                          | 'size_desc',
                      )
                    }
                    aria-label="Urutkan dokumen"
                    className="w-full pl-8 pr-2.5 py-2 min-h-[40px] text-xs text-ink bg-surface-muted/60 border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  >
                    <option value="priority_recent">Darurat &amp; Terbaru</option>
                    <option value="expiry_soonest">Masa Berlaku Terdekat</option>
                    <option value="recent">Terbaru Diubah</option>
                    <option value="name_asc">Nama A–Z</option>
                    <option value="size_desc">Ukuran Terbesar</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => setOnlyExpiringSoon((v) => !v)}
                  className={`inline-flex items-center justify-center gap-1 px-2.5 py-2 min-h-[40px] text-xs font-medium rounded-lg border transition-colors shrink-0 ${
                    onlyExpiringSoon
                      ? 'border-rose-500/60 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300'
                      : 'border-line text-ink-muted hover:text-ink hover:bg-surface-hover'
                  }`}
                  title="Tampilkan dokumen kedaluwarsa atau habis dalam 30 hari"
                >
                  <CalendarClock className="w-3.5 h-3.5" />
                  <span>≤30 Hr</span>
                  {expiryStats.attentionCount > 0 && (
                    <span className="font-mono tabular-nums text-[11px]">
                      ({expiryStats.attentionCount})
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setOnlyEmergency((v) => !v)}
                  className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 min-h-[40px] text-xs font-medium rounded-lg border transition-colors shrink-0 ${
                    onlyEmergency
                      ? 'border-amber-500/60 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                      : 'border-line text-ink-muted hover:text-ink hover:bg-surface-hover'
                  }`}
                  title="Tampilkan hanya dokumen berstatus Prioritas Darurat"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">Darurat</span>
                </button>
              </div>
            </div>

            {/* Category Filter Tabs (with instant live match counters) */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                  selectedCategory === 'all'
                    ? 'border-brand bg-brand-soft text-brand-ink'
                    : 'border-line text-ink-muted hover:text-ink hover:bg-surface-hover'
                }`}
              >
                <span>Semua Kategori</span>
                <span className="ml-1.5 font-mono tabular-nums opacity-80">
                  ({preCategoryFilteredDocuments.length})
                </span>
              </button>
              {DOCUMENT_CATEGORIES.map((cat) => {
                const count = categoryMatchCounts.get(cat.id) || 0;
                const isSelected = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(isSelected ? 'all' : cat.id)}
                    title={cat.examples}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                      isSelected
                        ? 'border-brand bg-brand-soft text-brand-ink'
                        : count === 0 && hasActiveFilters
                          ? 'border-line-subtle text-ink-subtle/60 hover:text-ink-muted'
                          : 'border-line text-ink-muted hover:text-ink hover:bg-surface-hover'
                    }`}
                  >
                    <span>{cat.shortLabel}</span>
                    <span className="ml-1.5 font-mono tabular-nums opacity-80">({count})</span>
                  </button>
                );
              })}
            </div>

            {/* Active Filter Result Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line-subtle text-xs">
              <p className="text-ink-muted">
                Menampilkan{' '}
                <strong className="font-mono tabular-nums text-ink">
                  {filteredDocuments.length}
                </strong>{' '}
                dari{' '}
                <strong className="font-mono tabular-nums text-ink">{documents.length}</strong>{' '}
                dokumen
                {selectedCategory !== 'all' && (
                  <>
                    {' '}
                    di kategori{' '}
                    <strong className="text-ink">{getCategoryLabel(selectedCategory)}</strong>
                  </>
                )}
                {searchQuery.trim() && (
                  <>
                    {' '}
                    untuk &ldquo;<strong className="text-ink">{searchQuery.trim()}</strong>&rdquo;
                  </>
                )}
              </p>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-brand hover:underline"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset Filter</span>
                </button>
              )}
            </div>
          </section>

          {/* Document Grid / Empty State */}
          {loadingDocs ? (
            <div className="bg-surface border border-line rounded-xl p-10 text-center space-y-2">
              <RefreshCw className="w-6 h-6 text-brand animate-spin mx-auto" />
              <p className="text-sm font-medium text-ink">Memuat dokumen dari Google Drive...</p>
            </div>
          ) : filteredDocuments.length === 0 ? (
            <div className="bg-surface border border-line rounded-xl p-10 text-center space-y-3">
              <FolderOpen className="w-10 h-10 text-ink-subtle mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-ink">
                  {documents.length === 0
                    ? 'Belum ada dokumen di folder Arsip Darurat'
                    : 'Tidak ada dokumen yang cocok dengan filter'}
                </p>
                <p className="text-xs text-ink-subtle max-w-md mx-auto">
                  {documents.length === 0
                    ? 'Mulai unggah salinan KTP, Kartu Keluarga, Ijazah, Transkrip Nilai, atau polis asuransi agar mudah diakses saat kondisi darurat.'
                    : 'Coba ubah kata kunci pencarian, pemilik, format file, atau reset semua filter.'}
                </p>
              </div>
              {documents.length === 0 ? (
                <button
                  type="button"
                  onClick={() => setUploadPanelOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Unggah Dokumen Pertama</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-ink bg-surface-muted hover:bg-surface-hover border border-line rounded-lg transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Semua Filter</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredDocuments.map((doc) => {
                const kind = getPreviewKind(doc.mimeType, doc.name);
                const expiryStatus = getDocumentExpiryStatus(doc.expiryDate);
                return (
                  <article
                    key={doc.id}
                    className={`bg-surface border rounded-xl p-4 flex flex-col justify-between gap-3.5 transition-colors ${getExpiryCardAccentClasses(expiryStatus)}`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-lg bg-surface-muted border border-line-subtle flex items-center justify-center shrink-0 text-brand">
                            {kind === 'image' ? (
                              <FileImage className="w-5 h-5" />
                            ) : (
                              <FileText className="w-5 h-5" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-sm font-semibold text-ink truncate" title={doc.name}>
                              {renderHighlightedText(doc.name, searchQuery)}
                            </h3>
                            <p className="text-xs text-ink-subtle truncate">
                              {renderHighlightedText(getCategoryLabel(doc.category), searchQuery)}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0 flex flex-col items-end gap-1">
                          {doc.isEmergencyPriority && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-md bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
                              Darurat
                            </span>
                          )}
                          {expiryStatus && (
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-md border ${getExpiryBadgeClasses(expiryStatus)}`}
                              title={`Masa berlaku: ${expiryStatus.formattedDate}`}
                            >
                              <CalendarClock className="w-3 h-3 shrink-0" />
                              <span>{expiryStatus.badgeLabel}</span>
                            </span>
                          )}
                        </div>
                      </div>

                      <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs pt-2 border-t border-line-subtle">
                        <div>
                          <dt className="text-ink-subtle">Pemilik</dt>
                          <dd className="font-medium text-ink truncate">
                            {renderHighlightedText(doc.ownerMember, searchQuery)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-ink-subtle">No. Dokumen</dt>
                          <dd className="font-mono text-ink truncate">
                            {maskDocNumber(doc.docNumber, privacyMasked)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-ink-subtle">Masa Berlaku</dt>
                          <dd className="font-mono tabular-nums text-ink-muted truncate">
                            {expiryStatus ? expiryStatus.formattedDate : 'Tanpa batas'}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-ink-subtle">Ukuran / Diubah</dt>
                          <dd className="font-mono tabular-nums text-ink-muted truncate">
                            {formatFileSize(doc.sizeBytes)} · {formatDriveDate(doc.modifiedTime)}
                          </dd>
                        </div>
                      </dl>

                      {doc.notes && (
                        <p className="text-xs text-ink-muted line-clamp-2 bg-surface-muted/50 px-2.5 py-1.5 rounded-md">
                          {renderHighlightedText(doc.notes, searchQuery)}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-line-subtle">
                      <button
                        type="button"
                        onClick={() => void handleOpenPreview(doc)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Pratinjau</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDownloadDocument(doc)}
                        disabled={downloadingId === doc.id}
                        className="inline-flex items-center justify-center p-2 min-h-[38px] min-w-[38px] text-ink-muted hover:text-ink border border-line rounded-lg hover:bg-surface-hover transition-colors disabled:opacity-50"
                        title="Unduh Dokumen"
                        aria-label={`Unduh ${doc.name}`}
                      >
                        <Download className={`w-4 h-4 ${downloadingId === doc.id ? 'animate-pulse' : ''}`} />
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditModal(doc)}
                        className="inline-flex items-center justify-center p-2 min-h-[38px] min-w-[38px] text-ink-muted hover:text-ink border border-line rounded-lg hover:bg-surface-hover transition-colors"
                        title="Edit Informasi Dokumen"
                        aria-label={`Edit info ${doc.name}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeletingDoc(doc)}
                        className="inline-flex items-center justify-center p-2 min-h-[38px] min-w-[38px] text-ink-muted hover:text-rose-600 dark:hover:text-rose-400 border border-line rounded-lg hover:bg-surface-hover transition-colors"
                        title="Pindahkan ke Sampah Drive"
                        aria-label={`Hapus ${doc.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* In-App Preview Modal */}
      <AnimatePresence>
        {previewDoc && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={closePreviewModal}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-[2px] p-2 sm:p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.98, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 12 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-surface text-ink border border-line rounded-xl max-w-5xl w-full max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl"
            >
              {/* Modal Top Bar */}
              <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-line-subtle bg-surface">
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-semibold text-ink truncate">
                    {previewDoc.name}
                  </h3>
                  <p className="text-xs text-ink-subtle truncate">
                    {getCategoryLabel(previewDoc.category)} · Pemilik: {previewDoc.ownerMember} ·{' '}
                    <span className="font-mono tabular-nums">{formatFileSize(previewDoc.sizeBytes)}</span>
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {activePreviewKind === 'image' && previewBlobUrl && (
                    <>
                      <button
                        type="button"
                        onClick={() => setImageZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                        className="p-2 text-ink-muted hover:text-ink border border-line rounded-lg hover:bg-surface-hover"
                        title="Perkecil"
                        aria-label="Perkecil gambar"
                      >
                        <ZoomOut className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setImageZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                        className="p-2 text-ink-muted hover:text-ink border border-line rounded-lg hover:bg-surface-hover"
                        title="Perbesar"
                        aria-label="Perbesar gambar"
                      >
                        <ZoomIn className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setImageRotation((r) => (r + 90) % 360)}
                        className="p-2 text-ink-muted hover:text-ink border border-line rounded-lg hover:bg-surface-hover"
                        title="Putar 90 derajat"
                        aria-label="Putar gambar 90 derajat"
                      >
                        <RotateCw className="w-4 h-4" />
                      </button>
                    </>
                  )}

                  {previewBlobUrl && (
                    <a
                      href={previewBlobUrl}
                      download={previewDoc.name}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Unduh</span>
                    </a>
                  )}

                  {previewDoc.webViewLink && (
                    <a
                      href={previewDoc.webViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-ink-muted hover:text-ink border border-line rounded-lg hover:bg-surface-hover transition-colors"
                      title="Buka di Google Drive"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span className="hidden md:inline">Drive</span>
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={closePreviewModal}
                    className="p-2 text-ink-subtle hover:text-ink rounded-lg hover:bg-surface-hover"
                    aria-label="Tutup pratinjau"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Preview Stage */}
              <div className="flex-1 overflow-auto bg-surface-muted/70 p-3 sm:p-5 flex items-center justify-center min-h-[340px]">
                {previewLoading ? (
                  <div className="text-center space-y-2">
                    <RefreshCw className="w-7 h-7 text-brand animate-spin mx-auto" />
                    <p className="text-sm text-ink-muted">
                      Mengambil berkas terenkripsi dari Google Drive...
                    </p>
                  </div>
                ) : previewError ? (
                  <div className="max-w-md text-center space-y-3 bg-surface border border-line rounded-xl p-6">
                    <AlertTriangle className="w-8 h-8 text-rose-500 mx-auto" />
                    <p className="text-sm font-medium text-ink">Pratinjau tidak dapat dimuat</p>
                    <p className="text-xs text-ink-muted">{previewError}</p>
                  </div>
                ) : previewBlobUrl ? (
                  activePreviewKind === 'image' ? (
                    <div className="w-full h-full flex items-center justify-center overflow-auto py-4">
                      <img
                        src={previewBlobUrl}
                        alt={previewDoc.name}
                        style={{
                          transform: `scale(${imageZoom}) rotate(${imageRotation}deg)`,
                          transition: 'transform 160ms ease',
                        }}
                        className="max-h-[64vh] max-w-full object-contain rounded-lg shadow-md origin-center"
                      />
                    </div>
                  ) : activePreviewKind === 'pdf' ? (
                    <iframe
                      src={previewBlobUrl}
                      title={`Pratinjau ${previewDoc.name}`}
                      className="w-full h-[66vh] rounded-lg border border-line bg-white"
                    />
                  ) : activePreviewKind === 'text' ? (
                    <pre className="w-full max-h-[64vh] overflow-auto p-4 rounded-lg border border-line bg-surface text-xs font-mono text-ink whitespace-pre-wrap break-words">
                      {previewTextContent}
                    </pre>
                  ) : (
                    <div className="max-w-md text-center space-y-3 bg-surface border border-line rounded-xl p-6">
                      <FileText className="w-10 h-10 text-brand mx-auto" />
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-ink">
                          Pratinjau langsung tidak tersedia untuk format ini
                        </p>
                        <p className="text-xs text-ink-subtle">
                          Anda dapat mengunduh salinan dokumen atau membukanya langsung di Google Drive.
                        </p>
                      </div>
                      <a
                        href={previewBlobUrl}
                        download={previewDoc.name}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Unduh Dokumen</span>
                      </a>
                    </div>
                  )
                ) : null}
              </div>

              {/* Metadata Footer */}
              <div className="px-4 sm:px-5 py-3 border-t border-line-subtle bg-surface flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-ink-muted">
                  <span>
                    Nomor:{' '}
                    <strong className="font-mono text-ink">
                      {maskDocNumber(
                        previewDoc.docNumber,
                        privacyMasked && !revealNumberInPreview,
                      )}
                    </strong>
                  </span>
                  {privacyMasked && previewDoc.docNumber && (
                    <button
                      type="button"
                      onClick={() => setRevealNumberInPreview((v) => !v)}
                      className="text-brand hover:underline font-medium"
                    >
                      {revealNumberInPreview ? 'Sembunyikan Nomor' : 'Tampilkan Nomor'}
                    </button>
                  )}
                  {previewExpiryStatus && (
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-md border ${getExpiryBadgeClasses(previewExpiryStatus)}`}
                    >
                      <CalendarClock className="w-3 h-3" />
                      <span>
                        {previewExpiryStatus.badgeLabel} ({previewExpiryStatus.formattedDate})
                      </span>
                    </span>
                  )}
                  {previewDoc.notes && (
                    <span className="truncate max-w-md" title={previewDoc.notes}>
                      Catatan: <strong className="font-normal text-ink">{previewDoc.notes}</strong>
                    </span>
                  )}
                </div>
                <span className="font-mono text-ink-subtle">
                  Diperbarui {formatDriveDate(previewDoc.modifiedTime)}
                </span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit Metadata Modal (with explicit confirmation step before Drive PATCH) */}
      <AnimatePresence>
        {editingDoc && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => !savingEdit && setEditingDoc(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 12 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-surface text-ink border border-line rounded-xl max-w-lg w-full p-5 sm:p-6 space-y-4 shadow-xl"
            >
              <div className="flex items-center justify-between gap-3 border-b border-line-subtle pb-3">
                <h3 className="text-base font-semibold text-ink">
                  Edit Informasi Dokumen
                </h3>
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={() => setEditingDoc(null)}
                  className="p-1.5 text-ink-subtle hover:text-ink rounded-lg"
                  aria-label="Tutup edit info"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {!confirmEditSave ? (
                <div className="space-y-3.5">
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-ink-muted">
                      Nama Dokumen
                    </label>
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full px-3 py-2 text-sm text-ink bg-surface border border-line rounded-lg"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-ink-muted">
                        Kategori
                      </label>
                      <select
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value as DocumentCategoryId)}
                        className="w-full px-3 py-2 text-sm text-ink bg-surface border border-line rounded-lg"
                      >
                        {DOCUMENT_CATEGORIES.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-ink-muted">
                        Pemilik
                      </label>
                      <input
                        type="text"
                        list="vault-member-suggestions"
                        value={editOwner}
                        onChange={(e) => setEditOwner(e.target.value)}
                        className="w-full px-3 py-2 text-sm text-ink bg-surface border border-line rounded-lg"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-ink-muted">
                        Nomor Dokumen / Referensi
                      </label>
                      <input
                        type="text"
                        value={editNumber}
                        onChange={(e) => setEditNumber(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono text-ink bg-surface border border-line rounded-lg"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <label className="block text-xs font-medium text-ink-muted">
                          Masa Berlaku / Kedaluwarsa
                        </label>
                        {editExpiryDate && (
                          <button
                            type="button"
                            onClick={() => setEditExpiryDate('')}
                            className="text-[11px] font-medium text-ink-subtle hover:text-ink"
                          >
                            Hapus
                          </button>
                        )}
                      </div>
                      <input
                        type="date"
                        value={editExpiryDate}
                        onChange={(e) => setEditExpiryDate(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono text-ink bg-surface border border-line rounded-lg"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-ink-muted">
                      Catatan
                    </label>
                    <input
                      type="text"
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      className="w-full px-3 py-2 text-sm text-ink bg-surface border border-line rounded-lg"
                    />
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editPriority}
                      onChange={(e) => setEditPriority(e.target.checked)}
                      className="w-4 h-4 accent-brand rounded"
                    />
                    <span className="text-xs sm:text-sm text-ink">Tandai sebagai Prioritas Darurat</span>
                  </label>

                  <div className="flex justify-end gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => setEditingDoc(null)}
                      className="px-4 py-2 text-xs sm:text-sm font-medium text-ink-muted border border-line rounded-lg hover:bg-surface-hover"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmEditSave(true)}
                      className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg"
                    >
                      Lanjut Konfirmasi
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <p className="text-sm text-ink-muted leading-relaxed">
                    Perubahan nama dan informasi untuk dokumen{' '}
                    <strong className="text-ink">{editTitle.trim() || editingDoc.name}</strong> akan diperbarui langsung pada berkas di Google Drive Anda. Lanjutkan menyimpan?
                  </p>
                  <div className="flex justify-end gap-2.5">
                    <button
                      type="button"
                      disabled={savingEdit}
                      onClick={() => setConfirmEditSave(false)}
                      className="px-4 py-2 text-xs sm:text-sm font-medium text-ink-muted border border-line rounded-lg hover:bg-surface-hover"
                    >
                      Kembali
                    </button>
                    <button
                      type="button"
                      disabled={savingEdit}
                      onClick={() => void handleConfirmSaveEdit()}
                      className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg disabled:opacity-60"
                    >
                      {savingEdit ? 'Menyimpan...' : 'Ya, Simpan ke Drive'}
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete (Trash) Confirmation Modal */}
      <ConfirmModal
        open={Boolean(deletingDoc)}
        title="Hapus Dokumen dari Arsip?"
        description={
          deletingDoc
            ? `Dokumen "${deletingDoc.name}" akan dipindahkan ke folder Sampah (Trash) di Google Drive Anda.`
            : ''
        }
        confirmLabel="Pindahkan ke Sampah"
        busy={deletingBusy}
        onConfirm={() => void handleConfirmDeleteDoc()}
        onCancel={() => {
          if (!deletingBusy) setDeletingDoc(null);
        }}
      />
    </div>
  );
}
