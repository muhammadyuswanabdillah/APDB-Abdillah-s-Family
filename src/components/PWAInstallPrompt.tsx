import { useState } from 'react';
import { Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../lib/usePWAInstall';

interface PWAInstallButtonProps {
  appName?: string;
  variant?: 'header' | 'sidebar' | 'card';
}

export function PWAInstallButton({
  appName = 'Kas Keluarga',
  variant = 'header',
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (!isInstallable && !isIOS) {
    return null;
  }

  const handleAction = () => {
    if (isInstallable) {
      void install();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      {variant === 'sidebar' ? (
        <button
          type="button"
          onClick={handleAction}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg transition-opacity whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5 text-brand shrink-0" />
          <span>Pasang Aplikasi (PWA)</span>
        </button>
      ) : variant === 'card' ? (
        <button
          type="button"
          onClick={handleAction}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-brand text-white hover:bg-brand-hover text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <Smartphone className="w-4 h-4 shrink-0" />
          <span>Pasang ke Layar Utama</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleAction}
          title={`Pasang ${appName} di HP / Desktop`}
          aria-label={`Pasang ${appName} ke layar utama`}
          className="inline-flex items-center justify-center gap-1.5 min-h-[38px] min-w-[38px] lg:min-h-[40px] lg:px-3 text-xs font-medium text-brand-ink bg-brand-soft border border-brand/25 hover:opacity-90 rounded-lg transition-opacity whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4 text-brand shrink-0" />
          <span className="hidden xl:inline">Pasang App</span>
        </button>
      )}

      {showIOSGuide && (
        <div
          onClick={() => setShowIOSGuide(false)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-[2px] p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-sm bg-surface border border-line rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-brand-soft text-brand flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-ink">
                    Pasang {appName} di iPhone / iPad
                  </h3>
                  <p className="text-xs text-ink-subtle">Buka layaknya aplikasi asli di layar utama</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center text-ink-subtle hover:text-ink rounded-lg"
                aria-label="Tutup panduan pasang"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ol className="space-y-2.5 text-xs sm:text-sm text-ink-muted leading-relaxed">
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-brand-soft text-brand-ink font-mono text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <span>
                  Ketuk ikon <strong className="text-ink inline-flex items-center gap-1"><Share className="w-3.5 h-3.5 inline text-brand" /> Bagikan (Share)</strong> di bar bawah Safari.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-brand-soft text-brand-ink font-mono text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <span>
                  Gulir ke bawah lalu pilih <strong className="text-ink">Tambah ke Layar Utama (Add to Home Screen)</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-brand-soft text-brand-ink font-mono text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                  3
                </span>
                <span>
                  Ketuk <strong className="text-ink">Tambah</strong> di pojok kanan atas untuk menyimpan ikon.
                </span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-brand text-white text-xs sm:text-sm font-semibold hover:bg-brand-hover transition-colors"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-5 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 text-white px-3.5 py-2 text-xs font-medium shadow-lg"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>Mode Offline — Menampilkan data tersimpan.</span>
    </div>
  );
}
