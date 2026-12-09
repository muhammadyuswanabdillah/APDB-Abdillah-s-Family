import { AnimatePresence, motion } from 'motion/react';
import { Check, X } from 'lucide-react';
import { LAYOUT_OPTIONS, THEME_OPTIONS } from '../lib/preferences';
import { LayoutMode, ThemeId } from '../types/finance';

interface AppearanceModalProps {
  open: boolean;
  theme: ThemeId;
  layout: LayoutMode;
  onSelectTheme: (theme: ThemeId) => void;
  onSelectLayout: (layout: LayoutMode) => void;
  onClose: () => void;
}

function LayoutThumbnail({ mode, active }: { mode: LayoutMode; active: boolean }) {
  const accentClass = active ? 'bg-brand' : 'bg-ink-subtle/40';
  const blockClass = active ? 'bg-brand/20' : 'bg-surface-muted';

  if (mode === 'sidebar') {
    return (
      <div className="w-full h-14 rounded-lg border border-line bg-canvas p-1.5 flex gap-1.5">
        <div className="w-5 h-full rounded-sm bg-surface border border-line flex flex-col gap-1 p-1">
          <div className={`h-1.5 w-full rounded-xs ${accentClass}`} />
          <div className="h-1 w-full rounded-xs bg-line" />
          <div className="h-1 w-full rounded-xs bg-line" />
        </div>
        <div className="flex-1 flex flex-col gap-1.5">
          <div className="h-2.5 w-full rounded-xs bg-surface border border-line" />
          <div className="flex-1 grid grid-cols-3 gap-1">
            <div className={`col-span-2 rounded-xs border border-line ${blockClass}`} />
            <div className="rounded-xs bg-surface border border-line" />
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'topnav') {
    return (
      <div className="w-full h-14 rounded-lg border border-line bg-canvas p-1.5 flex flex-col gap-1.5">
        <div className="h-3 w-full rounded-xs bg-surface border border-line flex items-center justify-between px-1.5">
          <div className={`h-1 w-4 rounded-xs ${accentClass}`} />
          <div className="flex gap-1">
            <div className="h-1 w-2.5 rounded-xs bg-line" />
            <div className="h-1 w-2.5 rounded-xs bg-line" />
            <div className="h-1 w-2.5 rounded-xs bg-line" />
          </div>
        </div>
        <div className="flex-1 grid grid-cols-2 gap-1.5">
          <div className={`rounded-xs border border-line ${blockClass}`} />
          <div className="rounded-xs bg-surface border border-line" />
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-14 rounded-lg border border-line bg-canvas p-1.5 flex flex-col gap-1">
      <div className="h-2 w-full rounded-xs bg-surface border border-line flex items-center px-1">
        <div className={`h-1 w-5 rounded-xs ${accentClass}`} />
      </div>
      <div className="grid grid-cols-4 gap-1 h-3">
        <div className={`rounded-xs border border-line ${blockClass}`} />
        <div className="rounded-xs bg-surface border border-line" />
        <div className="rounded-xs bg-surface border border-line" />
        <div className="rounded-xs bg-surface border border-line" />
      </div>
      <div className="flex-1 rounded-xs bg-surface border border-line flex flex-col justify-center gap-0.5 px-1.5">
        <div className="h-1 w-full rounded-xs bg-line" />
        <div className="h-1 w-4/5 rounded-xs bg-line" />
      </div>
    </div>
  );
}

export function AppearanceModal({
  open,
  theme,
  layout,
  onSelectTheme,
  onSelectLayout,
  onClose,
}: AppearanceModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-0 sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="bg-surface text-ink border border-line rounded-t-2xl sm:rounded-xl max-w-2xl w-full max-h-[92dvh] overflow-y-auto p-5 sm:p-6 space-y-6 shadow-xl"
          >
            <div className="w-10 h-1.5 bg-line rounded-full mx-auto sm:hidden" aria-hidden="true" />

            <div className="flex items-center justify-between gap-4 border-b border-line-subtle pb-3 sm:pb-4">
              <div>
                <h3 className="text-base font-semibold text-ink">Pilihan Layout & Tema</h3>
                <p className="text-xs text-ink-subtle mt-0.5">
                  Perubahan langsung diterapkan dan tersimpan di perangkat ini.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center text-ink-subtle hover:text-ink rounded-lg transition-colors"
                aria-label="Tutup pengaturan tampilan"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Layout Selector */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-ink">Tata Letak (Layout)</h4>
                <span className="text-xs text-ink-subtle">3 pilihan</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {LAYOUT_OPTIONS.map((opt) => {
                  const active = layout === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onSelectLayout(opt.id)}
                      className={`text-left p-3.5 rounded-xl border transition-colors space-y-3 min-h-[44px] ${
                        active
                          ? 'border-brand bg-brand-soft/60'
                          : 'border-line bg-surface hover:bg-surface-hover'
                      }`}
                    >
                      <LayoutThumbnail mode={opt.id} active={active} />
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-sm font-semibold ${
                              active ? 'text-brand-ink' : 'text-ink'
                            }`}
                          >
                            {opt.name}
                          </span>
                          {active && <Check className="w-4 h-4 text-brand shrink-0" />}
                        </div>
                        <p className="text-xs text-ink-muted leading-relaxed">{opt.description}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Theme Selector */}
            <section className="space-y-3 pt-4 border-t border-line-subtle">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-ink">Tema Warna</h4>
                <span className="text-xs text-ink-subtle">4 tema</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {THEME_OPTIONS.map((opt) => {
                  const active = theme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onSelectTheme(opt.id)}
                      className={`text-left p-3.5 rounded-xl border transition-colors flex items-start gap-3.5 min-h-[44px] ${
                        active
                          ? 'border-brand bg-brand-soft/60'
                          : 'border-line bg-surface hover:bg-surface-hover'
                      }`}
                    >
                      <div
                        className="w-12 h-12 rounded-lg shrink-0 p-1.5 flex flex-col justify-between border"
                        style={{
                          backgroundColor: opt.previewBg,
                          borderColor: opt.previewBorder,
                        }}
                        aria-hidden="true"
                      >
                        <div
                          className="h-3 w-full rounded-xs"
                          style={{ backgroundColor: opt.previewAccent }}
                        />
                        <div
                          className="h-4 w-full rounded-xs border"
                          style={{
                            backgroundColor: opt.previewSurface,
                            borderColor: opt.previewBorder,
                          }}
                        />
                      </div>

                      <div className="flex-1 min-w-0 space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-sm font-semibold truncate ${
                              active ? 'text-brand-ink' : 'text-ink'
                            }`}
                          >
                            {opt.name}
                          </span>
                          {active && <Check className="w-4 h-4 text-brand shrink-0" />}
                        </div>
                        <p className="text-xs text-ink-muted leading-relaxed">{opt.description}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            <div className="pt-2 flex justify-end border-t border-line-subtle">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 min-h-[44px] text-sm font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors"
              >
                Selesai
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
