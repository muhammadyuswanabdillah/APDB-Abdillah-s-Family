import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';

interface MultiSelectCategoryFilterProps {
  selectedCategories: string[];
  expenseCategories: string[];
  incomeCategories: string[];
  categoryCounts?: Map<string, number>;
  onChange: (next: string[]) => void;
}

export function MultiSelectCategoryFilter({
  selectedCategories,
  expenseCategories,
  incomeCategories,
  categoryCounts,
  onChange,
}: MultiSelectCategoryFilterProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const selectedSet = useMemo(() => new Set(selectedCategories), [selectedCategories]);

  useEffect(() => {
    if (!open) {
      setSearch('');
      return;
    }
    const timer = window.setTimeout(() => {
      if (window.innerWidth >= 640) {
        searchInputRef.current?.focus();
      }
    }, 30);

    function handleOutsideClick(e: MouseEvent) {
      if (
        window.innerWidth >= 640 &&
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const query = search.trim().toLowerCase();

  const filteredExpense = useMemo(
    () =>
      query
        ? expenseCategories.filter((cat) => cat.toLowerCase().includes(query))
        : expenseCategories,
    [expenseCategories, query],
  );

  const filteredIncome = useMemo(
    () =>
      query
        ? incomeCategories.filter((cat) => cat.toLowerCase().includes(query))
        : incomeCategories,
    [incomeCategories, query],
  );

  const allExpenseSelected =
    filteredExpense.length > 0 && filteredExpense.every((c) => selectedSet.has(c));
  const allIncomeSelected =
    filteredIncome.length > 0 && filteredIncome.every((c) => selectedSet.has(c));

  function toggleCategory(category: string) {
    const next = new Set(selectedSet);
    if (next.has(category)) {
      next.delete(category);
    } else {
      next.add(category);
    }
    onChange(Array.from(next));
  }

  function toggleGroup(groupCategories: string[], allSelected: boolean) {
    const next = new Set(selectedSet);
    if (allSelected) {
      for (const c of groupCategories) next.delete(c);
    } else {
      for (const c of groupCategories) next.add(c);
    }
    onChange(Array.from(next));
  }

  const triggerLabel =
    selectedCategories.length === 0
      ? 'Semua Kategori'
      : selectedCategories.length === 1
        ? selectedCategories[0]
        : `${selectedCategories.length} Kategori Dipilih`;

  const hasSelection = selectedCategories.length > 0;

  const panelBody = (
    <>
      <div className="p-2.5 border-b border-line-subtle space-y-2">
        <div className="relative">
          <Search
            className="w-3.5 h-3.5 text-ink-subtle absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kategori..."
            className="w-full pl-8 pr-3 py-1.5 min-h-[36px] text-xs text-ink bg-surface-hover/70 border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/25 focus:border-brand"
          />
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="text-ink-subtle tabular-nums">
            {hasSelection ? `${selectedCategories.length} dipilih` : 'Belum ada pilihan khusus'}
          </span>
          {hasSelection && (
            <button
              type="button"
              onClick={() => onChange([])}
              className="font-medium text-brand-ink hover:underline whitespace-nowrap"
            >
              Reset Pilihan
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-3 sm:max-h-72">
        {filteredExpense.length === 0 && filteredIncome.length === 0 ? (
          <p className="text-xs text-ink-subtle text-center py-6">
            Tidak ada kategori yang cocok.
          </p>
        ) : (
          <>
            {filteredExpense.length > 0 && (
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 px-2 py-1">
                  <span className="text-[11px] font-semibold text-ink-muted">
                    Pengeluaran Keluarga
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleGroup(filteredExpense, allExpenseSelected)}
                    className="text-[11px] font-medium text-brand-ink hover:underline whitespace-nowrap"
                  >
                    {allExpenseSelected ? 'Batal Semua' : 'Pilih Semua'}
                  </button>
                </div>
                <div className="space-y-0.5">
                  {filteredExpense.map((cat) => {
                    const checked = selectedSet.has(cat);
                    const count = categoryCounts?.get(cat) ?? 0;
                    return (
                      <button
                        key={`exp-${cat}`}
                        type="button"
                        role="checkbox"
                        aria-checked={checked}
                        onClick={() => toggleCategory(cat)}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 min-h-[40px] sm:min-h-[34px] rounded-lg text-left text-xs transition-colors ${
                          checked
                            ? 'bg-brand-soft/75 text-brand-ink font-medium'
                            : 'text-ink hover:bg-surface-hover'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                              checked
                                ? 'bg-brand border-brand text-white'
                                : 'bg-surface border-line'
                            }`}
                          >
                            {checked && <Check className="w-3 h-3" strokeWidth={2.8} />}
                          </span>
                          <span className="truncate">{cat}</span>
                        </span>
                        {categoryCounts && count > 0 && (
                          <span className="font-mono text-[10px] tabular-nums text-ink-subtle shrink-0">
                            {count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {filteredIncome.length > 0 && (
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 px-2 py-1">
                  <span className="text-[11px] font-semibold text-ink-muted">
                    Pemasukan / Sumber Dana
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleGroup(filteredIncome, allIncomeSelected)}
                    className="text-[11px] font-medium text-brand-ink hover:underline whitespace-nowrap"
                  >
                    {allIncomeSelected ? 'Batal Semua' : 'Pilih Semua'}
                  </button>
                </div>
                <div className="space-y-0.5">
                  {filteredIncome.map((cat) => {
                    const checked = selectedSet.has(cat);
                    const count = categoryCounts?.get(cat) ?? 0;
                    return (
                      <button
                        key={`inc-${cat}`}
                        type="button"
                        role="checkbox"
                        aria-checked={checked}
                        onClick={() => toggleCategory(cat)}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 min-h-[40px] sm:min-h-[34px] rounded-lg text-left text-xs transition-colors ${
                          checked
                            ? 'bg-brand-soft/75 text-brand-ink font-medium'
                            : 'text-ink hover:bg-surface-hover'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                              checked
                                ? 'bg-brand border-brand text-white'
                                : 'bg-surface border-line'
                            }`}
                          >
                            {checked && <Check className="w-3 h-3" strokeWidth={2.8} />}
                          </span>
                          <span className="truncate">{cat}</span>
                        </span>
                        {categoryCounts && count > 0 && (
                          <span className="font-mono text-[10px] tabular-nums text-ink-subtle shrink-0">
                            {count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );

  return (
    <div ref={containerRef} className="relative w-full">
      <div
        className={`w-full flex items-center justify-between gap-1 px-3 min-h-[40px] text-sm rounded-lg border transition-colors ${
          hasSelection
            ? 'border-brand/50 bg-brand-soft/30 text-brand-ink font-medium'
            : 'border-line bg-surface text-ink hover:bg-surface-hover/50'
        }`}
      >
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-label="Filter multi-select kategori"
          className="flex-1 min-w-0 py-2 text-left flex items-center justify-between gap-2 focus:outline-none"
        >
          <span className="truncate">{triggerLabel}</span>
          {!hasSelection && (
            <ChevronDown
              className={`w-4 h-4 text-ink-subtle shrink-0 transition-transform ${
                open ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          )}
        </button>

        {hasSelection && (
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange([]);
              }}
              aria-label="Hapus semua pilihan kategori"
              title="Hapus pilihan kategori"
              className="p-1 rounded hover:bg-brand-soft text-brand-ink transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setOpen((prev) => !prev)}
              aria-label="Buka atau tutup daftar kategori"
              className="p-1 rounded hover:bg-brand-soft text-brand-ink transition-colors"
            >
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`}
              />
            </button>
          </div>
        )}
      </div>

      {/* Desktop Dropdown */}
      {open && (
        <div
          role="dialog"
          aria-label="Pilih beberapa kategori"
          className="hidden sm:flex sm:flex-col absolute left-0 right-auto mt-1.5 w-72 z-40 bg-surface border border-line rounded-xl shadow-lg overflow-hidden"
        >
          {panelBody}
        </div>
      )}

      {/* Mobile Bottom Sheet */}
      {open && (
        <div
          className="sm:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/50 backdrop-blur-[2px]"
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Pilih beberapa kategori"
        >
          <div
            className="bg-surface border-t border-line rounded-t-3xl max-h-[82vh] flex flex-col overflow-hidden pb-safe-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center pt-2.5 pb-1">
              <div className="w-10 h-1 rounded-full bg-line" />
            </div>
            <div className="px-4 py-2.5 border-b border-line-subtle flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-ink">Filter Kategori</h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-ink-subtle hover:text-ink"
                aria-label="Tutup filter kategori"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {panelBody}
            <div className="p-3 border-t border-line-subtle bg-surface">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="w-full py-2.5 min-h-[44px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-xl transition-colors"
              >
                {hasSelection
                  ? `Terapkan (${selectedCategories.length} Kategori)`
                  : 'Tampilkan Semua Kategori'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
