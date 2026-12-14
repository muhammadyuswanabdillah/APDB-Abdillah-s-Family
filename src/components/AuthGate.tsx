import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, BookOpen, RefreshCw, ShieldCheck, Wallet } from 'lucide-react';
import { auth, signInWithGoogle } from '../lib/firebase';
import { EXPENSE_CATEGORIES } from '../lib/constants';
import { getSavedBranding } from '../lib/preferences';

function GoogleMark() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

export function AuthGate() {
  const [signingIn, setSigningIn] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsDomainHint, setNeedsDomainHint] = useState(false);
  const branding = getSavedBranding();

  async function handleClearCacheAndReload() {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((reg) => reg.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      }
    } catch {
      // Ignore cache cleanup errors and proceed with reload
    }
    window.location.reload();
  }

  async function handleGoogleLogin() {
    setSigningIn(true);
    setErrorMsg(null);
    setNeedsDomainHint(false);
    try {
      await signInWithGoogle();
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code || '')
          : '';
      const rawMessage = error instanceof Error ? error.message : String(error || '');
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErrorMsg('Login dibatalkan sebelum selesai. Silakan klik masuk lagi.');
      } else if (code === 'auth/popup-blocked') {
        setErrorMsg('Pop-up login diblokir oleh browser. Izinkan pop-up untuk situs ini lalu coba lagi.');
      } else if (code === 'auth/unauthorized-domain') {
        const currentHost =
          typeof window !== 'undefined' ? window.location.hostname : '';
        const activeProject = auth.app.options.projectId || 'Firebase';
        setNeedsDomainHint(true);
        setErrorMsg(
          `Domain "${currentHost}" belum diotorisasi di Firebase Authentication (proyek: ${activeProject}). Muat ulang aplikasi atau tambahkan domain ini di Firebase Console → Authentication → Settings → Authorized domains.`,
        );
      } else if (
        code === 'auth/access-denied' ||
        rawMessage.toLowerCase().includes('access_denied')
      ) {
        setErrorMsg(
          'Akses login ditolak (403 access_denied) karena layar izin OAuth masih berstatus Testing. Gunakan akun Google pemilik proyek atau tambahkan email Anda di Google Cloud Console → OAuth consent screen → Test users.',
        );
      } else if (code === 'auth/network-request-failed') {
        setErrorMsg('Koneksi ke layanan autentikasi Google gagal. Periksa jaringan atau nonaktifkan pemblokir skrip lalu coba lagi.');
      } else {
        setErrorMsg('Gagal masuk dengan Google. Pastikan pop-up browser diizinkan lalu coba lagi.');
      }
    } finally {
      setSigningIn(false);
    }
  }

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      <header className="border-b border-line bg-surface">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <span className="text-lg font-bold tracking-tight text-ink whitespace-nowrap shrink-0">
            {branding.appName}
          </span>
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={signingIn}
            className="inline-flex items-center gap-2.5 px-4 py-2.5 min-h-[44px] text-sm font-medium text-ink bg-surface border border-line rounded-lg hover:bg-surface-hover disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            <GoogleMark />
            <span>{signingIn ? 'Menghubungkan...' : 'Masuk dengan Google'}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-10 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-7 space-y-6"
        >
          <p className="text-sm font-medium text-brand-ink">
            Catatan Keuangan Rumah Tangga
          </p>
          <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-ink leading-[1.15]">
            Kelola pemasukan, sumber dana, dan pengeluaran rutin keluarga dalam satu buku kas.
          </h1>
          <p className="text-base text-ink-muted leading-relaxed max-w-xl">
            Pantau arus kas bulanan dari rekening utama hingga dompet tunai, lengkap dengan sembilan kategori pengeluaran penting rumah tangga yang dapat disinkronkan ke Google Sheets.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-4">
            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              whileHover={{ y: -1 }}
              onClick={handleGoogleLogin}
              disabled={signingIn}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-5 py-3 min-h-[48px] text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 shadow-xs"
            >
              <span>{signingIn ? 'Memproses Masuk...' : 'Mulai Catat dengan Google'}</span>
              <ArrowRight className="w-4 h-4" />
            </motion.button>
          </div>

          {errorMsg && (
            <div className="space-y-2" role="alert">
              <p className="text-sm text-red-600 dark:text-red-400 font-medium">
                {errorMsg}
              </p>
              {needsDomainHint && (
                <button
                  type="button"
                  onClick={() => void handleClearCacheAndReload()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Segarkan &amp; Bersihkan Cache</span>
                </button>
              )}
            </div>
          )}

          <div className="pt-6 border-t border-line grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-ink font-semibold text-sm">
                <Wallet className="w-4 h-4 text-brand" />
                <span>Pemasukan & Sumber Dana</span>
              </div>
              <p className="text-xs text-ink-muted leading-relaxed">
                Catat gaji, bonus, dan saldo rekening bank maupun tunai secara terpisah.
              </p>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-ink font-semibold text-sm">
                <BookOpen className="w-4 h-4 text-brand" />
                <span>Pos Rutin Keluarga</span>
              </div>
              <p className="text-xs text-ink-muted leading-relaxed">
                Terstruktur untuk rumah tangga, KPR, orang tua, utilitas, dan transportasi.
              </p>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-ink font-semibold text-sm">
                <ShieldCheck className="w-4 h-4 text-brand" />
                <span>Tersimpan Terenkripsi</span>
              </div>
              <p className="text-xs text-ink-muted leading-relaxed">
                Data hanya dapat diakses oleh akun Google Anda sendiri.
              </p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-5 bg-surface border border-line rounded-xl p-6 space-y-5 shadow-xs"
        >
          <div className="border-b border-line-subtle pb-4">
            <h2 className="text-base font-semibold text-ink">
              Pos Pengeluaran yang Tersedia
            </h2>
            <p className="text-xs text-ink-subtle mt-1">
              Siap digunakan langsung setelah masuk akun
            </p>
          </div>

          <ul className="divide-y divide-line-subtle">
            {EXPENSE_CATEGORIES.map((category, idx) => (
              <motion.li
                key={category}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2, delay: 0.1 + idx * 0.025, ease: [0.16, 1, 0.3, 1] }}
                className="py-2.5 flex items-center justify-between text-sm"
              >
                <span className="text-ink-muted font-medium">{category}</span>
                <span className="font-mono text-xs text-ink-subtle tabular-nums">
                  {String(idx + 1).padStart(2, '0')}
                </span>
              </motion.li>
            ))}
          </ul>
        </motion.div>
      </main>
    </div>
  );
}
