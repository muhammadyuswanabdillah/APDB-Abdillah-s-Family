import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Compass,
  Copy,
  Plus,
  Printer,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { formatRupiah, formatShortDate } from '../lib/constants';
import { MOTION_EASE_OUT } from '../lib/motionPresets';
import { ActiveTab, TransactionItem, TransactionType } from '../types/finance';

export interface QuickCommandNavItem {
  id: ActiveTab;
  label: string;
  group: 'finance' | 'utility';
  icon: typeof Search;
}

interface QuickCommandModalProps {
  open: boolean;
  navItems: QuickCommandNavItem[];
  transactions: TransactionItem[];
  onClose: () => void;
  onNavigateTab: (tab: ActiveTab) => void;
  onOpenNewTransaction: (type?: TransactionType) => void;
  onOpenTransfer: () => void;
  onOpenWrapped: () => void;
  onOpenMonthlyPdfReport: () => void;
  onEditTransaction: (tx: TransactionItem) => void;
  onDuplicateTransaction: (tx: TransactionItem) => void;
  onStartTour?: () => void;
}

interface PaletteEntry {
  key: string;
  section: 'Aksi Cepat' | 'Menu Aplikasi' | 'Transaksi';
  title: string;
  subtitle: string;
  onSelect: () => void;
  tx?: TransactionItem;
  iconType: 'action_expense' | 'action_income' | 'action_transfer' | 'action_wrapped' | 'action_pdf' | 'action_tour' | 'nav' | 'tx';
  navIcon?: typeof Search;
}

export function QuickCommandModal({
  open,
  navItems,
  transactions,
  onClose,
  onNavigateTab,
  onOpenNewTransaction,
  onOpenTransfer,
  onOpenWrapped,
  onOpenMonthlyPdfReport,
  onEditTransaction,
  onDuplicateTransaction,
  onStartTour,
}: QuickCommandModalProps) {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setActiveIndex(0);
      return;
    }
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [open]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const q = query.trim().toLowerCase();

    const actions: PaletteEntry[] = [
      {
        key: 'act-expense',
        section: 'Aksi Cepat',
        title: 'Catat Pengeluaran Baru',
        subtitle: 'Buka formulir pencatatan pengeluaran harian',
        iconType: 'action_expense',
        onSelect: () => {
          onClose();
          onOpenNewTransaction('expense');
        },
      },
      {
        key: 'act-income',
        section: 'Aksi Cepat',
        title: 'Catat Pemasukan Baru',
        subtitle: 'Catat gaji, bonus, atau dana masuk',
        iconType: 'action_income',
        onSelect: () => {
          onClose();
          onOpenNewTransaction('income');
        },
      },
      {
        key: 'act-transfer',
        section: 'Aksi Cepat',
        title: 'Transfer Antar Sumber Dana',
        subtitle: 'Pindahkan saldo antar rekening atau dompet',
        iconType: 'action_transfer',
        onSelect: () => {
          onClose();
          onOpenTransfer();
        },
      },
      {
        key: 'act-wrapped',
        section: 'Aksi Cepat',
        title: 'Buka Keuangan Wrapped',
        subtitle: 'Kilas balik visual bulan ini vs bulan lalu',
        iconType: 'action_wrapped',
        onSelect: () => {
          onClose();
          onOpenWrapped();
        },
      },
      {
        key: 'act-pdf',
        section: 'Aksi Cepat',
        title: 'Cetak Laporan PDF Bulanan',
        subtitle: 'Buat ringkasan PDF dengan tanda tangan',
        iconType: 'action_pdf',
        onSelect: () => {
          onClose();
          onOpenMonthlyPdfReport();
        },
      },
      ...(onStartTour
        ? [
            {
              key: 'act-tour',
              section: 'Aksi Cepat' as const,
              title: 'Mulai Tur Pengenalan Aplikasi',
              subtitle: 'Panduan interaktif fitur utama langkah demi langkah',
              iconType: 'action_tour' as const,
              onSelect: () => {
                onClose();
                onStartTour();
              },
            },
          ]
        : []),
    ];

    const filteredActions = q
      ? actions.filter(
          (a) =>
            a.title.toLowerCase().includes(q) || a.subtitle.toLowerCase().includes(q),
        )
      : actions.slice(0, 4);

    const filteredNav: PaletteEntry[] = navItems
      .filter((item) => {
        if (!q) return true;
        return (
          item.label.toLowerCase().includes(q) || item.id.toLowerCase().includes(q)
        );
      })
      .slice(0, q ? 8 : 6)
      .map((item) => ({
        key: `nav-${item.id}`,
        section: 'Menu Aplikasi',
        title: item.label,
        subtitle: item.group === 'finance' ? 'Menu Keuangan' : 'Utilitas & Informasi',
        iconType: 'nav',
        navIcon: item.icon,
        onSelect: () => {
          onClose();
          onNavigateTab(item.id);
        },
      }));

    const matchingTxs = q
      ? transactions
          .filter((tx) => {
            const haystack = `${tx.description} ${tx.category} ${tx.subCategory || ''} ${tx.fundingSourceName} ${tx.memberName} ${tx.amount}`.toLowerCase();
            return haystack.includes(q);
          })
          .sort((a, b) => b.transactionDate.localeCompare(a.transactionDate))
          .slice(0, 6)
      : [...transactions]
          .sort((a, b) => b.transactionDate.localeCompare(a.transactionDate))
          .slice(0, 4);

    const txEntries: PaletteEntry[] = matchingTxs.map((tx) => ({
      key: `tx-${tx.id}`,
      section: 'Transaksi',
      title: tx.description || tx.category,
      subtitle: `${formatShortDate(tx.transactionDate)} · ${tx.category} · ${tx.fundingSourceName}`,
      iconType: 'tx',
      tx,
      onSelect: () => {
        onClose();
        onEditTransaction(tx);
      },
    }));

    return [...filteredActions, ...filteredNav, ...txEntries];
  }, [
    navItems,
    onClose,
    onEditTransaction,
    onNavigateTab,
    onOpenMonthlyPdfReport,
    onOpenNewTransaction,
    onOpenTransfer,
    onOpenWrapped,
    onStartTour,
    query,
    transactions,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) =>
          entries.length > 0 ? (prev + 1) % entries.length : 0,
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          entries.length > 0 ? (prev - 1 + entries.length) % entries.length : 0,
        );
      } else if (e.key === 'Enter' && entries[activeIndex]) {
        e.preventDefault();
        entries[activeIndex].onSelect();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex, entries, onClose, open]);

  const sections: Array<PaletteEntry['section']> = [
    'Aksi Cepat',
    'Menu Aplikasi',
    'Transaksi',
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={shouldReduceMotion ? undefined : { opacity: 0 }}
          transition={{ duration: 0.16, ease: MOTION_EASE_OUT }}
          className="fixed inset-0 z-[70] bg-slate-950/45 backdrop-blur-xs flex items-end sm:items-start justify-center px-0 sm:px-3 pt-0 sm:pt-24"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Pencarian cepat dan pintasan aplikasi"
        >
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 32, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, y: 24, scale: 0.99 }}
            transition={{ duration: 0.2, ease: MOTION_EASE_OUT }}
            className="w-full sm:max-w-xl bg-surface border-t sm:border border-line rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden pb-safe sm:pb-0 max-h-[88dvh] flex flex-col"
          >
            <div className="pt-2.5 pb-1 sm:hidden flex justify-center shrink-0">
              <span className="w-10 h-1 rounded-full bg-line" aria-hidden="true" />
            </div>
            {/* Search Input */}
            <div className="flex items-center gap-3 px-4 py-3 sm:py-3.5 border-b border-line shrink-0">
              <Search className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari menu, aksi cepat, atau transaksi..."
                className="flex-1 bg-transparent text-sm text-ink placeholder:text-ink-subtle focus:outline-none min-w-0"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="p-1 text-ink-subtle hover:text-ink rounded-md transition-colors"
                  aria-label="Bersihkan pencarian"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="hidden sm:inline-flex items-center px-2 py-0.5 text-[11px] font-mono text-ink-subtle border border-line rounded-md hover:text-ink transition-colors"
              >
                Esc
              </button>
            </div>

            {/* Results List */}
            <div className="max-h-[60vh] overflow-y-auto p-2 space-y-3">
              {entries.length === 0 ? (
                <div className="py-10 text-center space-y-1">
                  <p className="text-sm font-medium text-ink">
                    Tidak ada hasil untuk &ldquo;{query}&rdquo;
                  </p>
                  <p className="text-xs text-ink-subtle">
                    Coba ketik nama menu, kategori belanja, nominal, atau anggota keluarga.
                  </p>
                </div>
              ) : (
                sections.map((sectionName) => {
                  const sectionItems = entries
                    .map((entry, globalIndex) => ({ entry, globalIndex }))
                    .filter(({ entry }) => entry.section === sectionName);

                  if (sectionItems.length === 0) return null;

                  return (
                    <div key={sectionName} className="space-y-1">
                      <p className="px-2.5 pt-1 text-[11px] font-semibold text-ink-subtle">
                        {sectionName}
                      </p>
                      {sectionItems.map(({ entry, globalIndex }) => {
                        const isActive = globalIndex === activeIndex;
                        const NavIcon = entry.navIcon;
                        return (
                          <div
                            key={entry.key}
                            onMouseEnter={() => setActiveIndex(globalIndex)}
                            className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl transition-colors ${
                              isActive ? 'bg-brand-soft/70' : 'hover:bg-surface-hover'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={entry.onSelect}
                              className="flex-1 flex items-center gap-3 text-left min-w-0"
                            >
                              <span className="w-8 h-8 rounded-lg bg-surface border border-line-subtle flex items-center justify-center shrink-0">
                                {entry.iconType === 'action_expense' && (
                                  <Plus className="w-4 h-4 text-red-600 dark:text-red-400" />
                                )}
                                {entry.iconType === 'action_income' && (
                                  <ArrowDownLeft className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                                )}
                                {entry.iconType === 'action_transfer' && (
                                  <ArrowLeftRight className="w-4 h-4 text-brand" />
                                )}
                                {entry.iconType === 'action_wrapped' && (
                                  <Sparkles className="w-4 h-4 text-brand" />
                                )}
                                {entry.iconType === 'action_pdf' && (
                                  <Printer className="w-4 h-4 text-brand" />
                                )}
                                {entry.iconType === 'action_tour' && (
                                  <Compass className="w-4 h-4 text-brand" />
                                )}
                                {entry.iconType === 'nav' && NavIcon && (
                                  <NavIcon className="w-4 h-4 text-brand" />
                                )}
                                {entry.iconType === 'tx' && entry.tx && (
                                  entry.tx.type === 'income' ? (
                                    <ArrowDownLeft className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                                  ) : (
                                    <ArrowUpRight className="w-4 h-4 text-red-600 dark:text-red-400" />
                                  )
                                )}
                              </span>

                              <span className="min-w-0 flex-1">
                                <span className="block text-sm font-medium text-ink truncate">
                                  {entry.title}
                                </span>
                                <span className="block text-xs text-ink-subtle truncate">
                                  {entry.subtitle}
                                </span>
                              </span>
                            </button>

                            {entry.tx ? (
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span
                                  className={`font-mono text-xs font-semibold tabular-nums ${
                                    entry.tx.type === 'income'
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : 'text-red-600 dark:text-red-400'
                                  }`}
                                >
                                  {entry.tx.type === 'income' ? '+' : '-'}
                                  {formatRupiah(entry.tx.amount)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    onDuplicateTransaction(entry.tx!);
                                  }}
                                  className="p-1.5 text-ink-subtle hover:text-brand hover:bg-surface rounded-lg transition-colors"
                                  title="Catat ulang transaksi serupa"
                                  aria-label={`Catat ulang ${entry.title}`}
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <ArrowRight
                                className={`w-3.5 h-3.5 shrink-0 transition-opacity ${
                                  isActive ? 'text-brand opacity-100' : 'text-ink-subtle opacity-0'
                                }`}
                                aria-hidden="true"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer Hints */}
            <div className="px-4 py-2.5 border-t border-line-subtle bg-surface-hover/60 flex items-center justify-between text-[11px] text-ink-subtle">
              <span>↑↓ pilih · Enter buka · ikon salin untuk catat ulang</span>
              <span className="font-mono hidden sm:inline">Ctrl+K / ⌘K</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
