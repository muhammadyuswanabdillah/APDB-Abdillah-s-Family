import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, BookOpen, ShieldCheck, Wallet } from 'lucide-react';
import { signInWithGoogleSheets } from '../lib/firebase';
import { EXPENSE_CATEGORIES } from '../lib/constants';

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

  async function handleGoogleLogin() {
    setSigningIn(true);
    setErrorMsg(null);
    try {
      await signInWithGoogleSheets();
    } catch (error) {
      console.error('Sign in failed:', error);
      setErrorMsg('Gagal masuk dengan Google. Pastikan pop-up browser diizinkan lalu coba lagi.');
    } finally {
      setSigningIn(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Kas Keluarga
          </span>
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={signingIn}
            className="inline-flex items-center gap-2.5 px-4 py-2.5 min-h-[44px] text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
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
          <p className="text-sm font-medium text-teal-700">
            Catatan Keuangan Rumah Tangga
          </p>
          <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-slate-900 leading-[1.15]">
            Kelola pemasukan, sumber dana, dan pengeluaran rutin keluarga dalam satu buku kas.
          </h1>
          <p className="text-base text-slate-600 leading-relaxed max-w-xl">
            Pantau arus kas bulanan dari rekening utama hingga dompet tunai, lengkap dengan sembilan kategori pengeluaran penting rumah tangga yang dapat disinkronkan ke Google Sheets.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-4">
            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              whileHover={{ y: -1 }}
              onClick={handleGoogleLogin}
              disabled={signingIn}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-5 py-3 min-h-[48px] text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 shadow-xs"
            >
              <span>{signingIn ? 'Memproses Masuk...' : 'Mulai Catat dengan Google'}</span>
              <ArrowRight className="w-4 h-4" />
            </motion.button>
          </div>

          {errorMsg && (
            <p className="text-sm text-red-600 font-medium" role="alert">
              {errorMsg}
            </p>
          )}

          <div className="pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
                <Wallet className="w-4 h-4 text-teal-700" />
                <span>Pemasukan & Sumber Dana</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Catat gaji, bonus, dan saldo rekening bank maupun tunai secara terpisah.
              </p>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
                <BookOpen className="w-4 h-4 text-teal-700" />
                <span>Pos Rutin Keluarga</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Terstruktur untuk rumah tangga, KPR, orang tua, utilitas, dan transportasi.
              </p>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
                <ShieldCheck className="w-4 h-4 text-teal-700" />
                <span>Tersimpan Terenkripsi</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Data hanya dapat diakses oleh akun Google Anda sendiri.
              </p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5 shadow-xs"
        >
          <div className="border-b border-slate-200 pb-4">
            <h2 className="text-base font-semibold text-slate-900">
              Pos Pengeluaran yang Tersedia
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Siap digunakan langsung setelah masuk akun
            </p>
          </div>

          <ul className="divide-y divide-slate-100">
            {EXPENSE_CATEGORIES.map((category, idx) => (
              <motion.li
                key={category}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2, delay: 0.1 + idx * 0.025, ease: [0.16, 1, 0.3, 1] }}
                className="py-2.5 flex items-center justify-between text-sm"
              >
                <span className="text-slate-700 font-medium">{category}</span>
                <span className="font-mono text-xs text-slate-400 tabular-nums">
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
