import { Component, ErrorInfo, ReactNode } from 'react';
import { signOutFamilyAccount } from '../lib/firebase';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
  signingOut: boolean;
}

interface ParsedFirestoreError {
  error?: string;
  operationType?: string;
  path?: string | null;
}

function parseFirestoreError(message: string): ParsedFirestoreError | null {
  if (!message.startsWith('{')) return null;
  try {
    const parsed = JSON.parse(message) as ParsedFirestoreError;
    if (parsed && typeof parsed === 'object' && ('error' in parsed || 'operationType' in parsed)) {
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
    signingOut: false,
  };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return {
      hasError: true,
      message: error.message || 'Terjadi gangguan saat memuat data keuangan.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ErrorBoundary caught error:', error, info);
  }

  private handleSignOutAndReload = async (): Promise<void> => {
    this.setState({ signingOut: true });
    try {
      await signOutFamilyAccount();
    } catch (err) {
      console.error('Sign out from ErrorBoundary failed:', err);
    } finally {
      window.location.reload();
    }
  };

  render(): ReactNode {
    if (this.state.hasError) {
      const parsed = parseFirestoreError(this.state.message);
      const rawMessage = parsed?.error || this.state.message;
      const isPermissionError =
        rawMessage.includes('Missing or insufficient permissions') ||
        rawMessage.toLowerCase().includes('permission-denied');
      const isQuotaError = rawMessage.includes('Quota exceeded');

      let friendly = 'Terjadi gangguan saat memproses permintaan database. Silakan muat ulang halaman.';
      if (isQuotaError) {
        friendly = 'Kuota harian database tercapai. Kuota akan diperbarui kembali keesokan hari.';
      } else if (isPermissionError) {
        friendly =
          'Sesi Anda belum memiliki izin akses untuk operasi database ini. Silakan muat ulang aplikasi atau keluar lalu masuk ulang dengan akun Google yang terverifikasi.';
      }

      return (
        <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-surface border border-line rounded-xl p-6 space-y-4">
            <h2 className="text-lg font-semibold text-ink">Terjadi Kendala</h2>
            <p className="text-sm text-ink-muted leading-relaxed">{friendly}</p>
            {(parsed?.operationType || parsed?.path) && (
              <p className="text-xs text-ink-subtle font-mono bg-surface-muted border border-line rounded-lg px-3 py-2 break-all">
                Operasi: {parsed.operationType || '-'} · Jalur: {parsed.path || '-'}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 text-sm font-medium text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors"
              >
                Muat Ulang Aplikasi
              </button>
              {isPermissionError && (
                <button
                  type="button"
                  disabled={this.state.signingOut}
                  onClick={() => void this.handleSignOutAndReload()}
                  className="px-4 py-2 text-sm font-medium text-ink bg-surface-muted border border-line rounded-lg hover:bg-canvas transition-colors disabled:opacity-60"
                >
                  {this.state.signingOut ? 'Mengeluarkan...' : 'Keluar & Masuk Ulang'}
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
