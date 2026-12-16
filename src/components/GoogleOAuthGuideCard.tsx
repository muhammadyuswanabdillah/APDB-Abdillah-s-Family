import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Globe,
  KeyRound,
  Lock,
  Maximize2,
  Plus,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';

interface GoogleOAuthGuideCardProps {
  context?: 'sheets' | 'collab';
  defaultOpen?: boolean;
}

interface CopyItem {
  id: string;
  label: string;
  value: string;
  copyText?: string;
  helper: string;
}

type GuideStepId = 'apis' | 'audience' | 'scopes' | 'client' | 'firebase';

interface GuideStepMeta {
  id: GuideStepId;
  numberLabel: string;
  shortTitle: string;
  title: string;
  summary: string;
  consoleUrlPath: string;
  consoleButtonLabel: string;
}

const STORAGE_CHECKS_KEY = 'kas_keluarga_oauth_guide_checks_v1';

function readSavedChecks(): Partial<Record<GuideStepId, boolean>> {
  try {
    const raw = localStorage.getItem(STORAGE_CHECKS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

export function GoogleOAuthGuideCard({
  context = 'sheets',
  defaultOpen = true,
}: GoogleOAuthGuideCardProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [audiencePreviewMode, setAudiencePreviewMode] = useState<'testing' | 'production'>('testing');
  const [sampleFamilyEmail, setSampleFamilyEmail] = useState('muhammad.yuswan.abdillah@gmail.com');
  const [uriInput, setUriInput] = useState('');
  const [clientIdInput, setClientIdInput] = useState('');
  const [zoomOpen, setZoomOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [checkedSteps, setCheckedSteps] = useState<Partial<Record<GuideStepId, boolean>>>(() =>
    readSavedChecks(),
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CHECKS_KEY, JSON.stringify(checkedSteps));
    } catch {
      // ignore storage errors
    }
  }, [checkedSteps]);

  useEffect(() => {
    if (!zoomOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setZoomOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomOpen]);

  const projectId = firebaseConfig.projectId || 'charged-freehold-mlhpf';
  const authDomain = firebaseConfig.authDomain || `${projectId}.firebaseapp.com`;
  const oAuthClientId =
    (firebaseConfig as { oAuthClientId?: string }).oAuthClientId ||
    '178730703860-ce7ps2t6lljn1jirjci8fjkrck77pgn1.apps.googleusercontent.com';
  const redirectUri = `https://${authDomain}/__/auth/handler`;
  const currentOrigin =
    typeof window !== 'undefined' ? window.location.origin : `https://${authDomain}`;
  const currentHostname =
    typeof window !== 'undefined' ? window.location.hostname : authDomain;

  const steps: GuideStepMeta[] = useMemo(
    () => [
      {
        id: 'apis',
        numberLabel: '01',
        shortTitle: 'Aktifkan API',
        title: '01. Aktifkan Google Sheets API & Google Drive API',
        summary:
          'Pastikan kedua API Google Workspace sudah berstatus Enabled pada proyek Google Cloud yang sama agar permintaan akses tidak ditolak.',
        consoleUrlPath: `https://console.cloud.google.com/apis/library?project=${encodeURIComponent(projectId)}`,
        consoleButtonLabel: 'Buka API Library',
      },
      {
        id: 'audience',
        numberLabel: '02',
        shortTitle: 'Izin Email',
        title: '02. Izinkan Email Keluarga (Test Users atau Publish App)',
        summary:
          'Inilah penyebab utama "Error 403: access_denied". Saat status OAuth masih Testing, hanya pemilik proyek dan email di daftar Test users yang diizinkan.',
        consoleUrlPath: `https://console.cloud.google.com/auth/audience?project=${encodeURIComponent(projectId)}`,
        consoleButtonLabel: 'Buka Audience (Test Users)',
      },
      {
        id: 'scopes',
        numberLabel: '03',
        shortTitle: 'Scopes API',
        title: '03. Cocokkan Scopes Minimal di Data Access',
        summary:
          'Pastikan izin drive.file dan spreadsheets terdaftar di Google Auth Platform → Data Access agar pop-up persetujuan Google muncul dengan benar.',
        consoleUrlPath: `https://console.cloud.google.com/auth/scopes?project=${encodeURIComponent(projectId)}`,
        consoleButtonLabel: 'Buka Data Access (Scopes)',
      },
      {
        id: 'client',
        numberLabel: '04',
        shortTitle: 'Client ID & URI',
        title: '04. Atur OAuth Client ID & Contoh Authorized Redirect URI',
        summary:
          'Konfigurasikan tipe aplikasi Web application dengan Client ID yang cocok serta daftarkan URI redirect Firebase Auth dan JavaScript origins dengan format persis.',
        consoleUrlPath: `https://console.cloud.google.com/auth/clients?project=${encodeURIComponent(projectId)}`,
        consoleButtonLabel: 'Buka OAuth Clients',
      },
      {
        id: 'firebase',
        numberLabel: '05',
        shortTitle: 'Domain Firebase',
        title: '05. Verifikasi Authorized Domains di Firebase Console',
        summary:
          'Domain tempat aplikasi berjalan (termasuk URL pratinjau atau domain kustom) wajib terdaftar di Firebase Authentication → Settings → Authorized domains.',
        consoleUrlPath: `https://console.firebase.google.com/project/${encodeURIComponent(projectId)}/authentication/settings`,
        consoleButtonLabel: 'Buka Firebase Authorized Domains',
      },
    ],
    [projectId],
  );

  const activeStep = steps[activeStepIdx] || steps[0];
  const completedCount = steps.filter((s) => Boolean(checkedSteps[s.id])).length;

  const copyItems: CopyItem[] = [
    {
      id: 'projectId',
      label: 'Project ID',
      value: projectId,
      helper: 'Pilih proyek ini di pojok kiri atas Google Cloud Console.',
    },
    {
      id: 'clientId',
      label: 'OAuth 2.0 Web Client ID',
      value: oAuthClientId,
      helper: 'Harus sama persis dengan klien Web di menu Clients.',
    },
    {
      id: 'redirectUri',
      label: 'Authorized Redirect URI (Wajib)',
      value: redirectUri,
      helper: 'Tempel persis tanpa garis miring tambahan di akhir URL.',
    },
    {
      id: 'origin',
      label: 'JavaScript Origin & Domain Saat Ini',
      value: currentOrigin,
      copyText: currentOrigin,
      helper: `Hostname "${currentHostname}" wajib ada di Authorized domains Firebase.`,
    },
  ];

  async function handleCopy(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 2000);
    } catch {
      // Ignore clipboard permission failure
    }
  }

  function toggleStepChecked(stepId: GuideStepId) {
    setCheckedSteps((prev) => ({
      ...prev,
      [stepId]: !prev[stepId],
    }));
  }

  const redirectCheckResult = useMemo(() => {
    const trimmed = uriInput.trim();
    if (!trimmed) return null;
    if (trimmed === redirectUri) {
      return {
        valid: true,
        message: 'Format URI redirect sudah persis sama dan valid untuk Firebase Auth pop-up.',
      };
    }
    if (trimmed.endsWith('/')) {
      return {
        valid: false,
        message: 'Hapus tanda "/" di paling akhir URI agar cocok persis dengan Firebase handler.',
      };
    }
    if (trimmed.startsWith('http://') && !trimmed.includes('localhost')) {
      return {
        valid: false,
        message: 'Gunakan protokol https:// (bukan http://) untuk domain Firebase Auth.',
      };
    }
    if (!trimmed.endsWith('/__/auth/handler')) {
      return {
        valid: false,
        message: `URI redirect Firebase Auth harus diakhiri dengan "/__/auth/handler", contoh: ${redirectUri}`,
      };
    }
    return {
      valid: false,
      message: `Domain pada URI tidak cocok dengan authDomain proyek aktif (${authDomain}). Gunakan: ${redirectUri}`,
    };
  }, [uriInput, redirectUri, authDomain]);

  const clientCheckResult = useMemo(() => {
    const trimmed = clientIdInput.trim();
    if (!trimmed) return null;
    if (trimmed === oAuthClientId) {
      return {
        valid: true,
        message: 'OAuth Client ID cocok dengan konfigurasi aplikasi aktif.',
      };
    }
    if (!trimmed.endsWith('.apps.googleusercontent.com')) {
      return {
        valid: false,
        message: 'OAuth Web Client ID harus berakhiran ".apps.googleusercontent.com".',
      };
    }
    return {
      valid: false,
      message: `Client ID berbeda dengan yang terdaftar di proyek ini (${oAuthClientId}).`,
    };
  }, [clientIdInput, oAuthClientId]);

  function renderConsoleScreenshot(stepId: GuideStepId, enlarged = false) {
    const frameHeight = enlarged ? 'min-h-[380px]' : 'min-h-[290px]';
    const cleanEmail = sampleFamilyEmail.trim() || 'anggota.keluarga@gmail.com';

    const browserAddress =
      stepId === 'apis'
        ? `console.cloud.google.com/apis/library?project=${projectId}`
        : stepId === 'audience'
          ? `console.cloud.google.com/auth/audience?project=${projectId}`
          : stepId === 'scopes'
            ? `console.cloud.google.com/auth/scopes?project=${projectId}`
            : stepId === 'client'
              ? `console.cloud.google.com/auth/clients/create?project=${projectId}`
              : `console.firebase.google.com/project/${projectId}/authentication/settings`;

    const isFirebase = stepId === 'firebase';

    return (
      <div className="border border-line rounded-xl overflow-hidden bg-surface shadow-xs">
        {/* Browser Chrome Top Bar */}
        <div className="px-3.5 py-2.5 bg-surface-muted border-b border-line flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="text-[11px] font-mono text-ink-muted truncate">
              https://{browserAddress}
            </span>
          </div>
          {!enlarged && (
            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Maximize2 className="w-3 h-3 text-brand" />
              <span>Perbesar Screenshot</span>
            </button>
          )}
        </div>

        {/* Console Shell */}
        <div className={`grid grid-cols-1 sm:grid-cols-12 ${frameHeight}`}>
          {/* Console Sidebar */}
          <div className="sm:col-span-4 lg:col-span-3 border-b sm:border-b-0 sm:border-r border-line bg-canvas/70 p-3 space-y-2">
            <div className="pb-2 border-b border-line-subtle">
              <p className="text-[11px] font-semibold text-ink truncate">
                {isFirebase ? 'Firebase Authentication' : 'Google Auth Platform'}
              </p>
              <p className="text-[10px] font-mono text-ink-subtle truncate">
                {projectId}
              </p>
            </div>

            {isFirebase ? (
              <ul className="space-y-1 text-[11px]">
                <li className="px-2 py-1.5 rounded text-ink-muted">Sign-in method (Google)</li>
                <li className="px-2 py-1.5 rounded bg-brand-soft text-brand-ink font-semibold">
                  Settings → Authorized domains
                </li>
                <li className="px-2 py-1.5 rounded text-ink-subtle">Templates &amp; Users</li>
              </ul>
            ) : (
              <ul className="space-y-1 text-[11px]">
                <li
                  className={`px-2 py-1.5 rounded ${
                    stepId === 'apis'
                      ? 'bg-brand-soft text-brand-ink font-semibold'
                      : 'text-ink-muted'
                  }`}
                >
                  APIs &amp; Services → Library
                </li>
                <li
                  className={`px-2 py-1.5 rounded ${
                    stepId === 'audience'
                      ? 'bg-brand-soft text-brand-ink font-semibold'
                      : 'text-ink-muted'
                  }`}
                >
                  Audience (Test users)
                </li>
                <li
                  className={`px-2 py-1.5 rounded ${
                    stepId === 'scopes'
                      ? 'bg-brand-soft text-brand-ink font-semibold'
                      : 'text-ink-muted'
                  }`}
                >
                  Data Access (Scopes)
                </li>
                <li
                  className={`px-2 py-1.5 rounded ${
                    stepId === 'client'
                      ? 'bg-brand-soft text-brand-ink font-semibold'
                      : 'text-ink-muted'
                  }`}
                >
                  Clients (OAuth 2.0)
                </li>
              </ul>
            )}
          </div>

          {/* Main Console Viewport */}
          <div className="sm:col-span-8 lg:col-span-9 p-4 sm:p-5 bg-surface space-y-4">
            {stepId === 'apis' && (
              <>
                <div className="flex items-center justify-between gap-2 border-b border-line-subtle pb-2.5">
                  <p className="text-xs font-semibold text-ink">API Library — Proyek {projectId}</p>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-line rounded-md bg-canvas text-[11px] text-ink-subtle">
                    <Search className="w-3 h-3" />
                    <span>Google Sheets &amp; Drive API</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="border border-emerald-300 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/30 rounded-lg p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-ink">Google Sheets API</span>
                      <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                        Status: Enabled
                      </span>
                    </div>
                    <p className="text-[11px] text-ink-muted leading-relaxed">
                      Wajib aktif untuk membuat spreadsheet laporan, menulis ringkasan buku kas, dan pratinjau sheet.
                    </p>
                  </div>

                  <div className="border border-emerald-300 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/30 rounded-lg p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-ink">Google Drive API</span>
                      <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                        Status: Enabled
                      </span>
                    </div>
                    <p className="text-[11px] text-ink-muted leading-relaxed">
                      Wajib aktif untuk membuat folder Arsip Dokumen Darurat dan mengunggah file keluarga.
                    </p>
                  </div>
                </div>

                <p className="text-[11px] text-ink-subtle">
                  Jika tombol masih bertuliskan <strong>ENABLE</strong>, klik tombol tersebut terlebih dahulu pada kedua API di atas.
                </p>
              </>
            )}

            {stepId === 'audience' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle pb-2.5">
                  <p className="text-xs font-semibold text-ink">Audience — OAuth User Cap &amp; Test Users</p>
                  <div className="flex items-center gap-1 p-0.5 bg-surface-muted rounded-md">
                    <button
                      type="button"
                      onClick={() => setAudiencePreviewMode('testing')}
                      className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors ${
                        audiencePreviewMode === 'testing'
                          ? 'bg-surface text-ink shadow-xs'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      Mode Testing
                    </button>
                    <button
                      type="button"
                      onClick={() => setAudiencePreviewMode('production')}
                      className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors ${
                        audiencePreviewMode === 'production'
                          ? 'bg-surface text-ink shadow-xs'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      Mode Production
                    </button>
                  </div>
                </div>

                {audiencePreviewMode === 'testing' ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-ink-muted">
                        Publishing status: <strong className="text-ink">Testing</strong>
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-white bg-brand rounded">
                        <Plus className="w-3 h-3" />
                        <span>Add users</span>
                      </span>
                    </div>

                    <div className="border border-line rounded-lg overflow-hidden">
                      <div className="px-3 py-2 bg-canvas border-b border-line text-[11px] font-semibold text-ink flex items-center justify-between">
                        <span>Test users (Maksimal 100 email)</span>
                        <span className="font-mono text-ink-subtle">Diizinkan</span>
                      </div>
                      <div className="divide-y divide-line-subtle text-xs">
                        <div className="px-3 py-2 flex items-center justify-between gap-2">
                          <span className="font-mono text-ink">yuswan.abdillah@gmail.com</span>
                          <span className="text-[11px] text-ink-subtle">Pemilik Proyek</span>
                        </div>
                        <div className="px-3 py-2 flex items-center justify-between gap-2 bg-brand-soft/40">
                          <span className="font-mono text-ink font-medium">{cleanEmail}</span>
                          <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                            Ditambahkan (+ Add users)
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor={enlarged ? 'sample-email-zoom' : 'sample-email-inline'}
                        className="block text-[11px] font-medium text-ink-muted"
                      >
                        Simulasi tambah email anggota keluarga di daftar Test users:
                      </label>
                      <input
                        id={enlarged ? 'sample-email-zoom' : 'sample-email-inline'}
                        type="email"
                        value={sampleFamilyEmail}
                        onChange={(e) => setSampleFamilyEmail(e.target.value)}
                        placeholder="nama.keluarga@gmail.com"
                        className="w-full px-3 py-1.5 text-xs font-mono text-ink bg-canvas border border-line rounded-md focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-ink-muted">
                        Publishing status: <strong className="text-emerald-700 dark:text-emerald-400">In production</strong>
                      </span>
                      <span className="text-[11px] text-ink-subtle">Semua email Gmail bisa mencoba masuk</span>
                    </div>
                    <div className="border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 rounded-lg p-3 space-y-1.5">
                      <p className="font-semibold text-ink">
                        Catatan jika belum diverifikasi Google:
                      </p>
                      <p className="text-[11px] text-ink-muted leading-relaxed">
                        Pengguna email baru akan melihat peringatan &ldquo;Google hasn&apos;t verified this app&rdquo;. Klik <strong>Advanced (Lanjutan)</strong> lalu pilih <strong>Go to Kas Keluarga (unsafe)</strong> untuk melanjutkan izin akses Drive/Sheets.
                      </p>
                    </div>
                  </div>
                )}
              </>
            )}

            {stepId === 'scopes' && (
              <>
                <div className="border-b border-line-subtle pb-2.5 flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-ink">Data Access — Add or remove scopes</p>
                  <span className="text-[11px] text-ink-subtle">2 scopes terpilih</span>
                </div>

                <div className="border border-line rounded-lg divide-y divide-line-subtle text-xs">
                  <div className="p-3 flex items-start justify-between gap-3 bg-brand-soft/30">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <CheckCircle2 className="w-4 h-4 text-brand shrink-0 mt-0.5" />
                      <div className="space-y-0.5 min-w-0">
                        <p className="font-mono text-[11px] font-semibold text-ink break-all">
                          https://www.googleapis.com/auth/drive.file
                        </p>
                        <p className="text-[11px] text-ink-muted">
                          Hanya mengakses folder &amp; file yang dibuat oleh aplikasi Kas Keluarga.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopy('scope-drive', 'https://www.googleapis.com/auth/drive.file')}
                      className="px-2 py-1 text-[11px] font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded whitespace-nowrap shrink-0"
                    >
                      {copiedId === 'scope-drive' ? 'Tersalin' : 'Salin'}
                    </button>
                  </div>

                  <div className="p-3 flex items-start justify-between gap-3 bg-brand-soft/30">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <CheckCircle2 className="w-4 h-4 text-brand shrink-0 mt-0.5" />
                      <div className="space-y-0.5 min-w-0">
                        <p className="font-mono text-[11px] font-semibold text-ink break-all">
                          https://www.googleapis.com/auth/spreadsheets
                        </p>
                        <p className="text-[11px] text-ink-muted">
                          Membuat, membaca, dan memperbarui laporan tab Ringkasan, Buku Kas, Sumber Dana, &amp; Anggaran.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopy('scope-sheets', 'https://www.googleapis.com/auth/spreadsheets')}
                      className="px-2 py-1 text-[11px] font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded whitespace-nowrap shrink-0"
                    >
                      {copiedId === 'scope-sheets' ? 'Tersalin' : 'Salin'}
                    </button>
                  </div>
                </div>
              </>
            )}

            {stepId === 'client' && (
              <>
                <div className="border-b border-line-subtle pb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-ink">
                    OAuth 2.0 Client ID — Web application
                  </p>
                  <span className="text-[11px] font-mono text-ink-subtle">
                    Application type: Web application
                  </span>
                </div>

                <div className="space-y-3 text-xs">
                  {/* Client ID field */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-ink">Client ID</span>
                      <button
                        type="button"
                        onClick={() => void handleCopy('sc-client', oAuthClientId)}
                        className="text-[11px] font-medium text-brand hover:underline"
                      >
                        {copiedId === 'sc-client' ? 'Tersalin' : 'Salin Client ID'}
                      </button>
                    </div>
                    <div className="px-3 py-2 bg-canvas border border-line rounded-md font-mono text-[11px] text-ink break-all select-all">
                      {oAuthClientId}
                    </div>
                  </div>

                  {/* Authorized JavaScript origins */}
                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-semibold text-ink">
                      Authorized JavaScript origins (Contoh yang Benar)
                    </span>
                    <div className="space-y-1.5">
                      <div className="px-3 py-1.5 bg-canvas border border-line rounded-md font-mono text-[11px] text-ink flex items-center justify-between gap-2">
                        <span className="truncate">https://{authDomain}</span>
                        <span className="text-[10px] text-emerald-700 dark:text-emerald-400 shrink-0">
                          Tanpa "/" akhir
                        </span>
                      </div>
                      <div className="px-3 py-1.5 bg-canvas border border-line rounded-md font-mono text-[11px] text-ink flex items-center justify-between gap-2">
                        <span className="truncate">{currentOrigin}</span>
                        <button
                          type="button"
                          onClick={() => void handleCopy('sc-origin', currentOrigin)}
                          className="text-[10px] text-brand hover:underline shrink-0"
                        >
                          {copiedId === 'sc-origin' ? 'Tersalin' : 'Salin'}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Authorized redirect URIs */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-ink">
                        Authorized redirect URIs (Contoh Wajib Google Cloud Console)
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopy('sc-redirect', redirectUri)}
                        className="text-[11px] font-medium text-brand hover:underline"
                      >
                        {copiedId === 'sc-redirect' ? 'Tersalin' : 'Salin URI Redirect'}
                      </button>
                    </div>

                    <div className="px-3 py-2 bg-brand-soft/40 border border-brand/40 rounded-md space-y-1">
                      <p className="font-mono text-[11px] font-semibold text-ink break-all select-all">
                        {redirectUri}
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        Format wajib Firebase Auth: <code className="font-mono">https://[PROJECT_ID].firebaseapp.com/__/auth/handler</code>
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
                      <div className="px-2.5 py-1.5 bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded">
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400 block">
                          Benar:
                        </span>
                        <span className="font-mono text-ink break-all">{redirectUri}</span>
                      </div>
                      <div className="px-2.5 py-1.5 bg-red-50/60 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded">
                        <span className="font-semibold text-red-700 dark:text-red-400 block">
                          Hindari (Salah):
                        </span>
                        <span className="font-mono text-ink-muted break-all">
                          {redirectUri}/ &nbsp;atau tanpa /__/auth/handler
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}

            {stepId === 'firebase' && (
              <>
                <div className="border-b border-line-subtle pb-2.5 flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-ink">
                    Firebase Authentication → Settings → Authorized domains
                  </p>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-white bg-brand rounded">
                    <Plus className="w-3 h-3" />
                    <span>Add domain</span>
                  </span>
                </div>

                <div className="border border-line rounded-lg divide-y divide-line-subtle text-xs">
                  <div className="px-3 py-2 flex items-center justify-between gap-2">
                    <span className="font-mono text-ink">{authDomain}</span>
                    <span className="text-[11px] text-emerald-700 dark:text-emerald-400">Default</span>
                  </div>
                  <div className="px-3 py-2 flex items-center justify-between gap-2 bg-brand-soft/30">
                    <span className="font-mono text-ink truncate">{currentHostname}</span>
                    <button
                      type="button"
                      onClick={() => void handleCopy('fb-host', currentHostname)}
                      className="text-[11px] font-medium text-brand hover:underline shrink-0"
                    >
                      {copiedId === 'fb-host' ? 'Tersalin' : 'Salin Domain'}
                    </button>
                  </div>
                  <div className="px-3 py-2 flex items-center justify-between gap-2">
                    <span className="font-mono text-ink-muted">localhost</span>
                    <span className="text-[11px] text-ink-subtle">Pengembangan Lokal</span>
                  </div>
                </div>

                <p className="text-[11px] text-ink-muted leading-relaxed">
                  Jika Anda memakai domain khusus atau berpindah URL pratinjau baru dan muncul error <code className="font-mono">auth/unauthorized-domain</code>, tambahkan hostname di atas ke Firebase Console.
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <section className="bg-surface border border-line rounded-xl overflow-hidden">
      {/* Header */}
      <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-brand shrink-0" />
            <h3 className="text-base font-semibold text-ink">
              Panduan Visual Interaktif OAuth Client ID &amp; Izin Email Google API
            </h3>
          </div>
          <p className="text-xs text-ink-muted leading-relaxed">
            {context === 'collab'
              ? 'Ikuti 5 langkah visual dengan contoh tangkapan layar Google Cloud Console bila anggota keluarga dengan email berbeda mengalami "Error 403: access_denied".'
              : 'Ikuti 5 langkah visual lengkap dengan contoh screenshot & URI redirect Google Cloud Console untuk mengatasi kendala otorisasi email dan Error 403.'}{' '}
            <span className="font-medium text-ink tabular-nums">
              ({completedCount}/{steps.length} langkah selesai)
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <span>{isOpen ? 'Sembunyikan Panduan' : 'Buka Panduan Visual'}</span>
          {isOpen ? (
            <ChevronUp className="w-4 h-4 text-ink-subtle" />
          ) : (
            <ChevronDown className="w-4 h-4 text-ink-subtle" />
          )}
        </button>
      </div>

      {isOpen && (
        <div className="border-t border-line-subtle p-5 sm:p-6 space-y-6 bg-canvas/40">
          {/* Interactive Stepper Bar */}
          <div className="space-y-4">
            <div
              role="tablist"
              aria-label="Langkah konfigurasi OAuth Google Cloud Console"
              className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2"
            >
              {steps.map((step, idx) => {
                const isActive = idx === activeStepIdx;
                const isDone = Boolean(checkedSteps[step.id]);
                return (
                  <button
                    key={step.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveStepIdx(idx)}
                    className={`px-3 py-2.5 min-h-[44px] rounded-lg border text-left transition-colors flex items-center justify-between gap-2 ${
                      isActive
                        ? 'bg-brand text-white border-brand shadow-xs'
                        : 'bg-surface text-ink border-line hover:bg-surface-hover'
                    }`}
                  >
                    <div className="min-w-0">
                      <span
                        className={`block text-[10px] font-mono tabular-nums ${
                          isActive ? 'text-white/80' : 'text-ink-subtle'
                        }`}
                      >
                        Langkah {step.numberLabel}
                      </span>
                      <span className="block text-xs font-semibold truncate">
                        {step.shortTitle}
                      </span>
                    </div>
                    {isDone && (
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-white' : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Active Step Detail & Visual Console Screenshot */}
            <AnimatePresence mode="wait">
              <motion.div
                key={activeStep.id}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-4"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <h4 className="text-sm font-semibold text-ink">{activeStep.title}</h4>
                    <p className="text-xs text-ink-muted leading-relaxed max-w-3xl">
                      {activeStep.summary}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleStepChecked(activeStep.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                        checkedSteps[activeStep.id]
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                          : 'bg-surface border-line text-ink hover:bg-surface-hover'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>
                        {checkedSteps[activeStep.id] ? 'Sudah Dicek' : 'Tandai Sudah Dicek'}
                      </span>
                    </button>

                    <a
                      href={activeStep.consoleUrlPath}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{activeStep.consoleButtonLabel}</span>
                    </a>
                  </div>
                </div>

                {/* Screenshot Viewport */}
                {renderConsoleScreenshot(activeStep.id, false)}

                {/* Prev / Next Controls */}
                <div className="flex items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveStepIdx((prev) => Math.max(0, prev - 1))}
                    disabled={activeStepIdx === 0}
                    className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Langkah Sebelumnya</span>
                  </button>

                  <span className="text-xs font-mono text-ink-subtle tabular-nums">
                    {activeStepIdx + 1} / {steps.length}
                  </span>

                  <button
                    type="button"
                    onClick={() =>
                      setActiveStepIdx((prev) => Math.min(steps.length - 1, prev + 1))
                    }
                    disabled={activeStepIdx === steps.length - 1}
                    className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <span>Langkah Berikutnya</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          <hr className="border-line-subtle" />

          {/* Interactive URI & Client ID Checker + Quick Copy Values */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* Quick Copy Values */}
            <div className="xl:col-span-7 space-y-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-brand shrink-0" />
                <h4 className="text-sm font-semibold text-ink">
                  Referensi Cepat Nilai Proyek Aktif (Siap Salin)
                </h4>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {copyItems.map((item) => {
                  const isCopied = copiedId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="bg-surface border border-line rounded-lg p-3.5 flex flex-col justify-between gap-2"
                    >
                      <div className="space-y-1 min-w-0">
                        <p className="text-xs font-semibold text-ink">{item.label}</p>
                        <p className="text-xs font-mono text-ink-muted break-all select-all">
                          {item.value}
                        </p>
                        <p className="text-[11px] text-ink-subtle leading-relaxed">
                          {item.helper}
                        </p>
                      </div>
                      <div className="flex justify-end pt-1">
                        <button
                          type="button"
                          onClick={() => void handleCopy(item.id, item.copyText || item.value)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[32px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-md transition-colors"
                        >
                          {isCopied ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Tersalin</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5 text-ink-subtle" />
                              <span>Salin</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Interactive Redirect URI & Client ID Validator */}
            <div className="xl:col-span-5 bg-surface border border-line rounded-lg p-4 space-y-3.5">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-brand shrink-0" />
                <h4 className="text-sm font-semibold text-ink">
                  Uji Kecocokan URI Redirect &amp; Client ID
                </h4>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="oauth-uri-checker"
                  className="block text-xs font-medium text-ink-muted"
                >
                  Tempel Authorized Redirect URI dari Google Cloud Console
                </label>
                <div className="flex gap-2">
                  <input
                    id="oauth-uri-checker"
                    type="text"
                    value={uriInput}
                    onChange={(e) => setUriInput(e.target.value)}
                    placeholder={redirectUri}
                    className="flex-1 min-w-0 px-3 py-2 text-xs font-mono text-ink bg-canvas border border-line rounded-md focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  />
                  <button
                    type="button"
                    onClick={() => setUriInput(redirectUri)}
                    className="px-2.5 py-2 text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-md whitespace-nowrap shrink-0"
                  >
                    Isi Contoh
                  </button>
                </div>
                {redirectCheckResult && (
                  <p
                    className={`flex items-start gap-1.5 text-[11px] leading-relaxed ${
                      redirectCheckResult.valid
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {redirectCheckResult.valid ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    )}
                    <span>{redirectCheckResult.message}</span>
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="oauth-client-checker"
                  className="block text-xs font-medium text-ink-muted"
                >
                  Tempel Web Client ID untuk Verifikasi
                </label>
                <div className="flex gap-2">
                  <input
                    id="oauth-client-checker"
                    type="text"
                    value={clientIdInput}
                    onChange={(e) => setClientIdInput(e.target.value)}
                    placeholder="178730703860-....apps.googleusercontent.com"
                    className="flex-1 min-w-0 px-3 py-2 text-xs font-mono text-ink bg-canvas border border-line rounded-md focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  />
                  <button
                    type="button"
                    onClick={() => setClientIdInput(oAuthClientId)}
                    className="px-2.5 py-2 text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-md whitespace-nowrap shrink-0"
                  >
                    Isi Aktif
                  </button>
                </div>
                {clientCheckResult && (
                  <p
                    className={`flex items-start gap-1.5 text-[11px] leading-relaxed ${
                      clientCheckResult.valid
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {clientCheckResult.valid ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    )}
                    <span>{clientCheckResult.message}</span>
                  </p>
                )}
              </div>

              <p className="text-[11px] text-ink-subtle leading-relaxed pt-1 border-t border-line-subtle">
                <strong className="text-ink">Catatan lintas akun:</strong> Saat pop-up Google dipilih dengan email berbeda, sesi dan file Drive/Sheets mengikuti akun yang dipilih di pop-up. Untuk mencatat bersama satu keluarga, gunakan kode ruang grup <code className="font-mono">FAM-...</code> di tab <strong>Collab</strong>.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Enlarged Screenshot Modal */}
      <AnimatePresence>
        {zoomOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label={`Pratinjau diperbesar ${activeStep.title}`}
            onClick={() => setZoomOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl bg-surface border border-line rounded-xl p-4 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-0.5">
                  <h4 className="text-base font-semibold text-ink">{activeStep.title}</h4>
                  <p className="text-xs text-ink-muted">{activeStep.summary}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setZoomOpen(false)}
                  aria-label="Tutup pratinjau screenshot"
                  className="p-2 min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-ink-muted hover:text-ink bg-surface border border-line rounded-lg transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {renderConsoleScreenshot(activeStep.id, true)}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveStepIdx((prev) => Math.max(0, prev - 1))}
                    disabled={activeStepIdx === 0}
                    className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover disabled:opacity-40 rounded-lg"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Sebelumnya</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveStepIdx((prev) => Math.min(steps.length - 1, prev + 1))
                    }
                    disabled={activeStepIdx === steps.length - 1}
                    className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover disabled:opacity-40 rounded-lg"
                  >
                    <span>Berikutnya</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <a
                  href={activeStep.consoleUrlPath}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{activeStep.consoleButtonLabel}</span>
                </a>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
