import { useState } from 'react';
import { Moon, Plus, Timer, X } from 'lucide-react';

interface SleepTimerBarProps {
  activeDurationMin: number | null;
  remainingSec: number;
  isTimerActive: boolean;
  finishedNotice: boolean;
  isAnyAudioPlaying: boolean;
  onStartTimer: (minutes: number) => void;
  onExtendTimer: (extraMinutes: number) => void;
  onCancelTimer: () => void;
  onDismissFinished: () => void;
}

const PRESET_MINUTES = [5, 15, 30, 45, 60] as const;

function formatCountdown(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function SleepTimerBar({
  activeDurationMin,
  remainingSec,
  isTimerActive,
  finishedNotice,
  isAnyAudioPlaying,
  onStartTimer,
  onExtendTimer,
  onCancelTimer,
  onDismissFinished,
}: SleepTimerBarProps) {
  const [customMinutes, setCustomMinutes] = useState('20');

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseInt(customMinutes, 10);
    if (!Number.isFinite(parsed) || parsed < 1) return;
    const clamped = Math.min(360, parsed);
    onStartTimer(clamped);
  };

  return (
    <div className="bg-surface-hover border border-line rounded-xl p-4 space-y-3">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div
            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
              isTimerActive ? 'bg-brand text-white' : 'bg-brand-soft text-brand'
            }`}
          >
            <Moon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs sm:text-sm font-semibold text-ink">
                Pengatur Waktu Tidur (Sleep Timer)
              </p>
              {isTimerActive && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand tabular-nums">
                  <Timer className="w-3.5 h-3.5" />
                  <span>Berhenti dalam {formatCountdown(remainingSec)}</span>
                </span>
              )}
            </div>
            <p className="text-[11px] sm:text-xs text-ink-subtle mt-0.5">
              {isTimerActive
                ? `Timer ${activeDurationMin ?? ''} menit aktif — musik, radio, dan pemutar perangkat akan berhenti otomatis saat waktu habis.`
                : isAnyAudioPlaying
                  ? 'Pilih durasi agar musik atau radio berhenti otomatis saat Anda tertidur.'
                  : 'Atur durasi berhenti otomatis sebelum atau saat memutar musik & radio.'}
            </p>
          </div>
        </div>

        {/* Active Timer Actions OR Preset Selector */}
        {isTimerActive ? (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onExtendTimer(5)}
              className="min-h-[34px] px-3 inline-flex items-center gap-1 rounded-lg border border-line bg-surface hover:bg-surface-muted text-xs font-medium text-ink transition-colors whitespace-nowrap tabular-nums"
            >
              <Plus className="w-3.5 h-3.5 text-brand" />
              <span>5 mnt</span>
            </button>
            <button
              type="button"
              onClick={onCancelTimer}
              className="min-h-[34px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-medium text-ink-muted hover:text-red-600 dark:hover:text-red-400 transition-colors whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              <span>Batalkan</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {PRESET_MINUTES.map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => onStartTimer(mins)}
                className="min-h-[34px] px-2.5 rounded-lg border border-line bg-surface hover:border-brand/50 hover:bg-brand-soft/60 text-xs font-medium text-ink transition-colors whitespace-nowrap tabular-nums"
              >
                {mins} mnt
              </button>
            ))}

            <form onSubmit={handleCustomSubmit} className="inline-flex items-center gap-1">
              <input
                type="number"
                min={1}
                max={360}
                value={customMinutes}
                onChange={(e) => setCustomMinutes(e.target.value)}
                aria-label="Durasi timer tidur kustom dalam menit"
                className="w-14 min-h-[34px] px-2 rounded-lg border border-line bg-surface text-xs text-ink text-center tabular-nums focus:outline-none focus:ring-2 focus:ring-brand/30"
              />
              <button
                type="submit"
                className="min-h-[34px] px-3 rounded-lg bg-brand hover:bg-brand-hover text-white text-xs font-semibold transition-colors whitespace-nowrap"
              >
                Mulai
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Preset switch strip while active so user can switch duration directly */}
      {isTimerActive && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line-subtle">
          <span className="text-[11px] text-ink-subtle">Ganti durasi cepat:</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {PRESET_MINUTES.map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => onStartTimer(mins)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors tabular-nums ${
                  activeDurationMin === mins
                    ? 'bg-brand text-white border-brand'
                    : 'bg-surface text-ink-muted hover:text-ink border-line'
                }`}
              >
                {mins} mnt
              </button>
            ))}
          </div>
        </div>
      )}

      {finishedNotice && !isTimerActive && (
        <div
          className="flex items-center justify-between gap-3 bg-brand-soft/60 border border-brand/25 text-ink rounded-lg px-3.5 py-2 text-xs"
          role="status"
        >
          <span>
            Waktu tidur selesai — pemutaran musik dan radio telah dihentikan secara otomatis.
          </span>
          <button
            type="button"
            onClick={onDismissFinished}
            className="text-[11px] font-semibold text-brand hover:underline shrink-0"
          >
            Tutup
          </button>
        </div>
      )}
    </div>
  );
}
