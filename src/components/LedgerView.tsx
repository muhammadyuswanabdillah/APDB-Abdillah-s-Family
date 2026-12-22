import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowDownLeft,
  ArrowUp,
  ArrowUpDown,
  ArrowUpRight,
  CalendarRange,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  Copy,
  Download,
  FileSpreadsheet,
  Lock,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Square,
  Tag,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  FAMILY_MEMBERS,
  formatMonthLabel,
  formatRupiah,
  formatShortDate,
  getTodayDateString,
  INCOME_CATEGORIES,
  shiftMonthKey,
} from '../lib/constants';
import { exportLedgerToCsv, exportLedgerToExcel } from '../lib/ledgerExport';
import { TransactionInput } from '../lib/firestoreService';
import { MonthlyBookCloseRecord } from '../lib/monthlyClosingStorage';
import { getTxSpecialFlags } from '../lib/txSpecialFlags';
import { FundingSource, LayoutMode, TransactionItem, TransactionType } from '../types/finance';
import { MOTION_EASE_OUT } from '../lib/motionPresets';
import { QuickAiEntryBar } from './QuickAiEntryBar';
import { TransactionPrefill } from './TransactionModal';
import { MultiSelectCategoryFilter } from './MultiSelectCategoryFilter';

interface LedgerViewProps {
  layout: LayoutMode;
  monthKey: string;
  familyName?: string;
  transactions: TransactionItem[];
  fundingSources: FundingSource[];
  memberOptions?: string[];
  expenseCategories?: string[];
  incomeCategories?: string[];
  closedMonthRecord?: MonthlyBookCloseRecord | null;
  initialCategoryFilter: string;
  onClearInitialCategory: () => void;
  onOpenNewTransaction: (type?: TransactionType) => void;
  onOpenImportCsv: () => void;
  onEditTransaction: (tx: TransactionItem) => void;
  onDuplicateTransaction?: (tx: TransactionItem) => void;
  onDeleteTransaction: (tx: TransactionItem) => void;
  onMarkReimburseSettled?: (tx: TransactionItem) => Promise<void>;
  onOpenMonthlyPdfReport?: () => void;
  onOpenPrefilledTransaction?: (prefill: TransactionPrefill) => void;
  onQuickSaveTransaction?: (input: TransactionInput) => Promise<void>;
  onBatchUpdateCategory?: (ids: string[], category: string) => Promise<void>;
  onBatchDeleteTransactions?: (txs: TransactionItem[]) => void;
}

function getMonthDateBounds(ym: string): { start: string; end: string } {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) {
    const today = getTodayDateString();
    return { start: `${today.slice(0, 7)}-01`, end: today };
  }
  const lastDay = new Date(y, m, 0).getDate();
  return {
    start: `${ym}-01`,
    end: `${ym}-${String(lastDay).padStart(2, '0')}`,
  };
}

function shiftDateDays(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + delta);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function LedgerView({
  layout,
  monthKey,
  familyName,
  transactions,
  fundingSources,
  memberOptions,
  expenseCategories,
  incomeCategories,
  closedMonthRecord,
  initialCategoryFilter,
  onClearInitialCategory,
  onOpenNewTransaction,
  onOpenImportCsv,
  onEditTransaction,
  onDuplicateTransaction,
  onDeleteTransaction,
  onMarkReimburseSettled,
  onOpenMonthlyPdfReport,
  onOpenPrefilledTransaction,
  onQuickSaveTransaction,
  onBatchUpdateCategory,
  onBatchDeleteTransactions,
}: LedgerViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [specialFilter, setSpecialFilter] = useState<
    'all' | 'reimburse_pending' | 'reimburse_settled' | 'patungan'
  >('all');
  const [selectedCategories, setSelectedCategories] = useState<string[]>(() =>
    initialCategoryFilter && initialCategoryFilter !== 'all' ? [initialCategoryFilter] : [],
  );
  const [subCategoryFilter, setSubCategoryFilter] = useState<string>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [memberFilter, setMemberFilter] = useState<string>('all');
  const [scopeFilter, setScopeFilter] = useState<'month' | 'range' | 'all'>('month');
  const [startDate, setStartDate] = useState<string>(() => getMonthDateBounds(monthKey).start);
  const [endDate, setEndDate] = useState<string>(() => getMonthDateBounds(monthKey).end);
  const [showMemberSummary, setShowMemberSummary] = useState(false);
  const [sortField, setSortField] = useState<'date' | 'amount' | 'category'>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [onlyDuplicates, setOnlyDuplicates] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [batchCategory, setBatchCategory] = useState<string>(
    () => expenseCategories?.[0] || EXPENSE_CATEGORIES[0],
  );
  const [batchUpdating, setBatchUpdating] = useState(false);
  const [settlingTxId, setSettlingTxId] = useState<string | null>(null);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  const activeCategories = useMemo(() => {
    if (initialCategoryFilter && initialCategoryFilter !== 'all') {
      return [initialCategoryFilter];
    }
    return selectedCategories;
  }, [initialCategoryFilter, selectedCategories]);
  const activeCategoriesSet = useMemo(() => new Set(activeCategories), [activeCategories]);
  const shouldReduceMotion = Boolean(useReducedMotion());
  const prevTxIdsRef = useRef<Set<string> | null>(null);
  const [recentAddedIds, setRecentAddedIds] = useState<string[]>([]);
  const isCompact = layout === 'compact';

  useEffect(() => {
    const currentIds = new Set(transactions.map((t) => t.id));
    if (prevTxIdsRef.current === null) {
      prevTxIdsRef.current = currentIds;
      return;
    }
    const added: string[] = [];
    for (const id of currentIds) {
      if (!prevTxIdsRef.current.has(id)) {
        added.push(id);
      }
    }
    prevTxIdsRef.current = currentIds;
    if (added.length > 0 && added.length <= 5) {
      setRecentAddedIds((prev) => Array.from(new Set([...prev, ...added])));
      const timer = window.setTimeout(() => {
        setRecentAddedIds((prev) => prev.filter((id) => !added.includes(id)));
      }, 1500);
      return () => window.clearTimeout(timer);
    }
  }, [transactions]);

  const recentAddedSet = useMemo(() => new Set(recentAddedIds), [recentAddedIds]);

  const effectiveExpenseCategories = useMemo(() => {
    const base =
      expenseCategories && expenseCategories.length > 0
        ? expenseCategories
        : [...EXPENSE_CATEGORIES];
    const set = new Set<string>(base);
    for (const tx of transactions) {
      if (tx.type === 'expense' && tx.category) set.add(tx.category);
    }
    return Array.from(set);
  }, [expenseCategories, transactions]);

  const effectiveIncomeCategories = useMemo(() => {
    const base =
      incomeCategories && incomeCategories.length > 0
        ? incomeCategories
        : [...INCOME_CATEGORIES];
    const set = new Set<string>(base);
    for (const tx of transactions) {
      if (tx.type === 'income' && tx.category) set.add(tx.category);
    }
    return Array.from(set);
  }, [incomeCategories, transactions]);

  useEffect(() => {
    if (!exportMenuOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') setExportMenuOpen(false);
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [exportMenuOpen]);

  const allMemberChoices = useMemo(() => {
    const set = new Set<string>(
      memberOptions && memberOptions.length > 0 ? memberOptions : [...FAMILY_MEMBERS],
    );
    for (const tx of transactions) {
      if (tx.memberName) set.add(tx.memberName);
    }
    return Array.from(set);
  }, [memberOptions, transactions]);

  const availableSubCategories = useMemo(() => {
    const set = new Set<string>();
    for (const tx of transactions) {
      if (activeCategoriesSet.size > 0 && !activeCategoriesSet.has(tx.category)) continue;
      if (tx.subCategory?.trim()) set.add(tx.subCategory.trim());
    }
    return Array.from(set).sort();
  }, [transactions, activeCategoriesSet]);

  const availableTags = useMemo(() => {
    const set = new Set<string>();
    for (const tx of transactions) {
      if (Array.isArray(tx.tags)) {
        tx.tags.forEach((t) => {
          if (t) set.add(t);
        });
      }
    }
    return Array.from(set).sort();
  }, [transactions]);

  const { rangeMin, rangeMax } = useMemo(() => {
    const s = startDate.trim();
    const e = endDate.trim();
    if (s && e && s > e) {
      return { rangeMin: e, rangeMax: s };
    }
    return { rangeMin: s, rangeMax: e };
  }, [startDate, endDate]);

  useEffect(() => {
    if (scopeFilter === 'month') {
      const bounds = getMonthDateBounds(monthKey);
      setStartDate(bounds.start);
      setEndDate(bounds.end);
    }
  }, [monthKey, scopeFilter]);

  const rangeSummaryLabel = useMemo(() => {
    if (rangeMin && rangeMax) {
      return `${formatShortDate(rangeMin)} – ${formatShortDate(rangeMax)}`;
    }
    if (rangeMin) return `Mulai ${formatShortDate(rangeMin)}`;
    if (rangeMax) return `Hingga ${formatShortDate(rangeMax)}`;
    return 'Semua tanggal';
  }, [rangeMin, rangeMax]);

  const rangeDayCount = useMemo(() => {
    if (!rangeMin || !rangeMax) return null;
    const startMs = new Date(`${rangeMin}T00:00:00`).getTime();
    const endMs = new Date(`${rangeMax}T00:00:00`).getTime();
    if (Number.isNaN(startMs) || Number.isNaN(endMs)) return null;
    return Math.max(1, Math.round((endMs - startMs) / 86_400_000) + 1);
  }, [rangeMin, rangeMax]);

  const activeDatePreset = useMemo(() => {
    if (!rangeMin || !rangeMax) return null;
    const today = getTodayDateString();
    if (rangeMin === today && rangeMax === today) return 'today';
    if (rangeMin === shiftDateDays(today, -6) && rangeMax === today) return 'last7';
    if (rangeMin === shiftDateDays(today, -29) && rangeMax === today) return 'last30';
    const thisMonthBounds = getMonthDateBounds(today.slice(0, 7));
    if (rangeMin === thisMonthBounds.start && rangeMax === thisMonthBounds.end) return 'thisMonth';
    const prevMonthBounds = getMonthDateBounds(shiftMonthKey(today.slice(0, 7), -1));
    if (rangeMin === prevMonthBounds.start && rangeMax === prevMonthBounds.end) return 'lastMonth';
    const yearStart = `${today.slice(0, 4)}-01-01`;
    if (rangeMin === yearStart && rangeMax === today) return 'thisYear';
    return null;
  }, [rangeMin, rangeMax]);

  // Detect potential duplicate transactions (same type, exact amount, within 1 day, matching category or description)
  const duplicateIdSet = useMemo(() => {
    const dupIds = new Set<string>();
    const byAmountType = new Map<string, TransactionItem[]>();
    for (const tx of transactions) {
      const key = `${tx.type}:${tx.amount}`;
      const bucket = byAmountType.get(key);
      if (bucket) bucket.push(tx);
      else byAmountType.set(key, [tx]);
    }

    for (const bucket of byAmountType.values()) {
      if (bucket.length < 2) continue;
      for (let i = 0; i < bucket.length; i += 1) {
        const a = bucket[i];
        const aMs = new Date(`${a.transactionDate}T00:00:00`).getTime();
        const aDesc = a.description.trim().toLowerCase();
        for (let j = i + 1; j < bucket.length; j += 1) {
          const b = bucket[j];
          const bMs = new Date(`${b.transactionDate}T00:00:00`).getTime();
          const dayDiff = Math.abs(aMs - bMs) / 86_400_000;
          if (dayDiff > 1) continue;
          const bDesc = b.description.trim().toLowerCase();
          const sameCat = a.category === b.category;
          const descSimilar =
            aDesc === bDesc ||
            (aDesc.length >= 4 && bDesc.includes(aDesc.slice(0, 4))) ||
            (bDesc.length >= 4 && aDesc.includes(bDesc.slice(0, 4)));
          if (sameCat || descSimilar) {
            dupIds.add(a.id);
            dupIds.add(b.id);
          }
        }
      }
    }
    return dupIds;
  }, [transactions]);

  const filtered = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return [...transactions]
      .filter((tx) => {
        if (onlyDuplicates && !duplicateIdSet.has(tx.id)) return false;
        if (scopeFilter === 'month' && !tx.transactionDate.startsWith(monthKey)) return false;
        if (scopeFilter === 'range') {
          if (rangeMin && tx.transactionDate < rangeMin) return false;
          if (rangeMax && tx.transactionDate > rangeMax) return false;
        }
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
        if (specialFilter !== 'all') {
          const flags = getTxSpecialFlags(tx);
          if (specialFilter === 'reimburse_pending' && flags.reimburseMode !== 'pending') {
            return false;
          }
          if (specialFilter === 'reimburse_settled' && flags.reimburseMode !== 'settled') {
            return false;
          }
          if (specialFilter === 'patungan' && !flags.isSplitPatungan) {
            return false;
          }
        }
        if (activeCategoriesSet.size > 0 && !activeCategoriesSet.has(tx.category)) return false;
        if (subCategoryFilter !== 'all' && (tx.subCategory || '') !== subCategoryFilter) {
          return false;
        }
        if (tagFilter !== 'all' && !(tx.tags || []).includes(tagFilter)) return false;
        if (sourceFilter !== 'all' && tx.fundingSourceId !== sourceFilter) return false;
        if (memberFilter !== 'all' && tx.memberName !== memberFilter) return false;
        if (query) {
          const tagsText = Array.isArray(tx.tags) ? tx.tags.map((t) => `#${t}`).join(' ') : '';
          const hay =
            `${tx.description} ${tx.category} ${tx.subCategory || ''} ${tagsText} ${tx.fundingSourceName} ${tx.memberName}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (onlyDuplicates) {
          return b.amount - a.amount || b.transactionDate.localeCompare(a.transactionDate);
        }
        const factor = sortDir === 'asc' ? 1 : -1;
        if (sortField === 'amount') {
          return (a.amount - b.amount) * factor || b.transactionDate.localeCompare(a.transactionDate);
        }
        if (sortField === 'category') {
          return (
            a.category.localeCompare(b.category, 'id-ID') * factor ||
            b.transactionDate.localeCompare(a.transactionDate)
          );
        }
        return a.transactionDate.localeCompare(b.transactionDate) * factor;
      });
  }, [
    transactions,
    onlyDuplicates,
    duplicateIdSet,
    scopeFilter,
    monthKey,
    rangeMin,
    rangeMax,
    typeFilter,
    specialFilter,
    activeCategoriesSet,
    subCategoryFilter,
    tagFilter,
    sourceFilter,
    memberFilter,
    searchTerm,
    sortField,
    sortDir,
  ]);

  function handleToggleSort(field: 'date' | 'amount' | 'category') {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'category' ? 'asc' : 'desc');
    }
  }

  const selectedCategorySummary = useMemo(() => {
    if (activeCategories.length === 0) return [];
    const map = new Map<string, { income: number; expense: number; count: number }>();
    for (const cat of activeCategories) {
      map.set(cat, { income: 0, expense: 0, count: 0 });
    }
    for (const tx of filtered) {
      const entry = map.get(tx.category) || { income: 0, expense: 0, count: 0 };
      if (tx.type === 'income') entry.income += tx.amount;
      else entry.expense += tx.amount;
      entry.count += 1;
      map.set(tx.category, entry);
    }
    return Array.from(map.entries())
      .map(([name, stats]) => ({ name, ...stats }))
      .sort((a, b) => b.expense + b.income - (a.expense + a.income));
  }, [activeCategories, filtered]);

  const validSelectedIds = useMemo(() => {
    const validSet = new Set(filtered.map((t) => t.id));
    return selectedIds.filter((id) => validSet.has(id));
  }, [filtered, selectedIds]);

  const selectedTransactions = useMemo(() => {
    const pick = new Set(validSelectedIds);
    return filtered.filter((t) => pick.has(t.id));
  }, [filtered, validSelectedIds]);

  const selectedTotalAmount = useMemo(
    () => selectedTransactions.reduce((s, t) => s + t.amount, 0),
    [selectedTransactions],
  );

  const allVisibleSelected =
    filtered.length > 0 && validSelectedIds.length === filtered.length;

  const scopedDuplicateCount = useMemo(
    () =>
      transactions.filter((tx) => {
        if (!duplicateIdSet.has(tx.id)) return false;
        if (scopeFilter === 'month') return tx.transactionDate.startsWith(monthKey);
        if (scopeFilter === 'range') {
          if (rangeMin && tx.transactionDate < rangeMin) return false;
          if (rangeMax && tx.transactionDate > rangeMax) return false;
        }
        return true;
      }).length,
    [duplicateIdSet, monthKey, rangeMax, rangeMin, scopeFilter, transactions],
  );

  const memberBreakdown = useMemo(() => {
    const map = new Map<string, { income: number; expense: number; count: number }>();
    for (const tx of filtered) {
      const name = tx.memberName || 'Bersama';
      const entry = map.get(name) || { income: 0, expense: 0, count: 0 };
      if (tx.type === 'income') entry.income += tx.amount;
      else entry.expense += tx.amount;
      entry.count += 1;
      map.set(name, entry);
    }
    return Array.from(map.entries())
      .map(([name, stats]) => ({ name, ...stats }))
      .sort((a, b) => b.expense + b.income - (a.expense + a.income));
  }, [filtered]);

  const sumIncome = filtered
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);
  const sumExpense = filtered
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);
  const pendingReimburseSum = useMemo(
    () =>
      filtered
        .filter((t) => t.type === 'expense' && getTxSpecialFlags(t).reimburseMode === 'pending')
        .reduce((sum, t) => sum + t.amount, 0),
    [filtered],
  );
  const netExpenseWithoutPending = Math.max(0, sumExpense - pendingReimburseSum);

  const monthlyArchiveTransactions = useMemo(
    () =>
      transactions
        .filter((tx) => tx.transactionDate.startsWith(monthKey))
        .sort((a, b) => b.transactionDate.localeCompare(a.transactionDate)),
    [transactions, monthKey],
  );

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of transactions) {
      if (scopeFilter === 'month' && !tx.transactionDate.startsWith(monthKey)) continue;
      if (scopeFilter === 'range') {
        if (rangeMin && tx.transactionDate < rangeMin) continue;
        if (rangeMax && tx.transactionDate > rangeMax) continue;
      }
      if (typeFilter !== 'all' && tx.type !== typeFilter) continue;
      map.set(tx.category, (map.get(tx.category) || 0) + 1);
    }
    return map;
  }, [monthKey, rangeMax, rangeMin, scopeFilter, transactions, typeFilter]);

  const quickCategoryItems = useMemo(() => {
    const seen = new Set<string>();
    const combined: Array<{ name: string; kind: 'expense' | 'income'; count: number }> = [];

    if (typeFilter === 'all' || typeFilter === 'expense') {
      for (const name of effectiveExpenseCategories) {
        if (seen.has(name)) continue;
        seen.add(name);
        combined.push({ name, kind: 'expense', count: categoryCounts.get(name) || 0 });
      }
    }
    if (typeFilter === 'all' || typeFilter === 'income') {
      for (const name of effectiveIncomeCategories) {
        if (seen.has(name)) continue;
        seen.add(name);
        combined.push({ name, kind: 'income', count: categoryCounts.get(name) || 0 });
      }
    }

    const sorted = [...combined].sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return 0;
    });

    const topList = sorted.slice(0, 10);
    const topNames = new Set(topList.map((i) => i.name));
    for (const selectedName of activeCategories) {
      if (!topNames.has(selectedName)) {
        const match = combined.find((i) => i.name === selectedName);
        if (match) {
          topList.push(match);
          topNames.add(match.name);
        }
      }
    }
    return topList;
  }, [
    activeCategories,
    categoryCounts,
    effectiveExpenseCategories,
    effectiveIncomeCategories,
    typeFilter,
  ]);

  const hasCustomFilterActive =
    scopeFilter !== 'month' ||
    typeFilter !== 'all' ||
    specialFilter !== 'all' ||
    activeCategories.length > 0 ||
    subCategoryFilter !== 'all' ||
    tagFilter !== 'all' ||
    sourceFilter !== 'all' ||
    memberFilter !== 'all' ||
    searchTerm.trim().length > 0;

  function handleCategoriesChange(next: string[]) {
    if (initialCategoryFilter && initialCategoryFilter !== 'all') {
      onClearInitialCategory();
    }
    setSelectedCategories(next);
    setSubCategoryFilter('all');
  }

  function handleSelectRangeMode() {
    if (!startDate && !endDate) {
      const bounds = getMonthDateBounds(monthKey);
      setStartDate(bounds.start);
      setEndDate(bounds.end);
    }
    setScopeFilter('range');
  }

  function applyQuickDatePreset(
    preset: 'today' | 'last7' | 'last30' | 'thisMonth' | 'lastMonth' | 'thisYear',
  ) {
    const today = getTodayDateString();
    if (preset === 'today') {
      setStartDate(today);
      setEndDate(today);
    } else if (preset === 'last7') {
      setStartDate(shiftDateDays(today, -6));
      setEndDate(today);
    } else if (preset === 'last30') {
      setStartDate(shiftDateDays(today, -29));
      setEndDate(today);
    } else if (preset === 'thisMonth') {
      const bounds = getMonthDateBounds(today.slice(0, 7));
      setStartDate(bounds.start);
      setEndDate(bounds.end);
    } else if (preset === 'lastMonth') {
      const prevMonth = shiftMonthKey(today.slice(0, 7), -1);
      const bounds = getMonthDateBounds(prevMonth);
      setStartDate(bounds.start);
      setEndDate(bounds.end);
    } else {
      setStartDate(`${today.slice(0, 4)}-01-01`);
      setEndDate(today);
    }
    setScopeFilter('range');
  }

  function handleResetAllFilters() {
    const bounds = getMonthDateBounds(monthKey);
    setOnlyDuplicates(false);
    setScopeFilter('month');
    setStartDate(bounds.start);
    setEndDate(bounds.end);
    setSearchTerm('');
    setTypeFilter('all');
    setSpecialFilter('all');
    handleCategoriesChange([]);
    setSubCategoryFilter('all');
    setTagFilter('all');
    setSourceFilter('all');
    setMemberFilter('all');
  }

  async function handleSettleReimburse(tx: TransactionItem) {
    if (!onMarkReimburseSettled || settlingTxId) return;
    setSettlingTxId(tx.id);
    try {
      await onMarkReimburseSettled(tx);
      setExportNotice(`Talangan "${tx.description}" ditandai sudah diganti.`);
      window.setTimeout(() => {
        setExportNotice((prev) =>
          prev && prev.includes(tx.description) ? null : prev,
        );
      }, 4500);
    } finally {
      setSettlingTxId(null);
    }
  }

  async function triggerExport(format: 'csv' | 'excel', scope: 'month' | 'filtered') {
    const items = scope === 'month' ? monthlyArchiveTransactions : filtered;
    if (items.length === 0) return;
    const periodLabel =
      scope === 'month'
        ? formatMonthLabel(monthKey)
        : scopeFilter === 'month'
          ? `${formatMonthLabel(monthKey)} (Terfilter)`
          : scopeFilter === 'range'
            ? `${rangeSummaryLabel} (Terfilter)`
            : 'Semua Periode (Terfilter)';
    const filenameSlug =
      scope === 'month'
        ? monthKey
        : scopeFilter === 'month'
          ? `${monthKey}-terfilter`
          : scopeFilter === 'range'
            ? `${rangeMin || 'awal'}_sd_${rangeMax || 'akhir'}`
            : 'semua-waktu';

    const filename =
      format === 'excel'
        ? await exportLedgerToExcel(items, { periodLabel, filenameSlug, familyName })
        : exportLedgerToCsv(items, { periodLabel, filenameSlug, familyName });

    setExportMenuOpen(false);
    setExportNotice(`Arsip ${filename} (${items.length} transaksi) berhasil diunduh.`);
    window.setTimeout(() => {
      setExportNotice((prev) => (prev && prev.includes(filename) ? null : prev));
    }, 5000);
  }

  function toggleSelectId(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function toggleSelectAllVisible() {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((t) => t.id));
    }
  }

  function exitSelectionMode() {
    setSelectionMode(false);
    setSelectedIds([]);
  }

  async function handleApplyBatchCategory() {
    if (!onBatchUpdateCategory || validSelectedIds.length === 0 || batchUpdating) return;
    setBatchUpdating(true);
    try {
      await onBatchUpdateCategory(validSelectedIds, batchCategory);
      setExportNotice(
        `${validSelectedIds.length} transaksi berhasil dipindahkan ke kategori "${batchCategory}".`,
      );
      setSelectedIds([]);
    } finally {
      setBatchUpdating(false);
    }
  }

  async function handleExportSelected(format: 'csv' | 'excel') {
    if (selectedTransactions.length === 0) return;
    const filename =
      format === 'excel'
        ? await exportLedgerToExcel(selectedTransactions, {
            periodLabel: `${selectedTransactions.length} Transaksi Terpilih`,
            filenameSlug: `${monthKey}-terpilih`,
            familyName,
          })
        : exportLedgerToCsv(selectedTransactions, {
            periodLabel: `${selectedTransactions.length} Transaksi Terpilih`,
            filenameSlug: `${monthKey}-terpilih`,
            familyName,
          });
    setExportNotice(`Arsip ${filename} (${selectedTransactions.length} dipilih) berhasil diunduh.`);
  }

  return (
    <div className={isCompact ? 'space-y-4' : 'space-y-6'}>
      {onOpenPrefilledTransaction && (
        <QuickAiEntryBar
          fundingSources={fundingSources}
          memberOptions={memberOptions}
          isCompact={isCompact}
          onOpenPrefilledTransaction={onOpenPrefilledTransaction}
          onQuickSaveTransaction={onQuickSaveTransaction}
        />
      )}

      {scopeFilter === 'month' && closedMonthRecord && (
        <div className="bg-surface border border-line rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Lock className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
            <span className="text-ink-muted">
              Buku Kas <strong className="text-ink">{formatMonthLabel(monthKey)}</strong> sudah ditutup pada{' '}
              <span className="font-mono">{formatShortDate(closedMonthRecord.closedAt.slice(0, 10))}</span>
              {' · '}Saldo akhir tercatat{' '}
              <strong className="font-mono text-ink">
                {formatRupiah(closedMonthRecord.endingBalance)}
              </strong>
              {closedMonthRecord.notes ? ` · "${closedMonthRecord.notes}"` : ''}
            </span>
          </div>
        </div>
      )}

      {/* Filter Toolbar */}
      <section className={`bg-surface border border-line rounded-xl ${isCompact ? 'p-4' : 'p-5'} space-y-4`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1 p-1 bg-surface-muted rounded-lg max-w-full overflow-x-auto">
              {(
                [
                  ['all', 'Semua'],
                  ['income', 'Pemasukan'],
                  ['expense', 'Pengeluaran'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setTypeFilter(val)}
                  className={`px-3 py-2 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    typeFilter === val
                      ? 'bg-surface text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 p-1 bg-surface-muted rounded-lg max-w-full overflow-x-auto">
              <button
                type="button"
                onClick={() => setScopeFilter('month')}
                className={`px-3 py-2 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  scopeFilter === 'month'
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {formatMonthLabel(monthKey)}
              </button>
              <button
                type="button"
                onClick={handleSelectRangeMode}
                className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  scopeFilter === 'range'
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <CalendarRange className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Rentang Tanggal</span>
              </button>
              <button
                type="button"
                onClick={() => setScopeFilter('all')}
                className={`px-3 py-2 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  scopeFilter === 'all'
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                Semua Waktu
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenImportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg transition-opacity whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Impor CSV / Marketplace</span>
            </button>

            <div ref={exportMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setExportMenuOpen((prev) => !prev)}
                disabled={
                  monthlyArchiveTransactions.length === 0 &&
                  filtered.length === 0 &&
                  !onOpenMonthlyPdfReport
                }
                aria-expanded={exportMenuOpen}
                aria-haspopup="menu"
                className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] text-xs font-medium text-ink bg-surface border border-line rounded-lg hover:bg-surface-hover disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-brand" />
                <span>Ekspor / Cetak PDF</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-ink-subtle transition-transform ${
                    exportMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {exportMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-1.5 w-72 bg-surface border border-line rounded-xl shadow-xl p-2 z-30 space-y-1.5"
                >
                  <p className="px-2 pt-0.5 text-[11px] font-semibold text-ink-subtle">
                    Arsip Bulanan · {formatMonthLabel(monthKey)} ({monthlyArchiveTransactions.length} trx)
                  </p>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={monthlyArchiveTransactions.length === 0}
                    onClick={() => triggerExport('excel', 'month')}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-2 min-h-[38px] text-xs font-medium text-ink hover:bg-surface-hover rounded-lg disabled:opacity-40 transition-colors text-left"
                  >
                    <span className="flex items-center gap-2">
                      <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>Unduh Excel (.xlsx)</span>
                    </span>
                    <span className="text-[11px] text-ink-subtle font-mono">2 Sheet</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={monthlyArchiveTransactions.length === 0}
                    onClick={() => triggerExport('csv', 'month')}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-2 min-h-[38px] text-xs font-medium text-ink hover:bg-surface-hover rounded-lg disabled:opacity-40 transition-colors text-left"
                  >
                    <span className="flex items-center gap-2">
                      <Download className="w-4 h-4 text-brand shrink-0" />
                      <span>Unduh CSV (.csv)</span>
                    </span>
                    <span className="text-[11px] text-ink-subtle font-mono">UTF-8</span>
                  </button>
                  {onOpenMonthlyPdfReport && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setExportMenuOpen(false);
                        onOpenMonthlyPdfReport();
                      }}
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-2 min-h-[38px] text-xs font-medium text-brand-ink bg-brand-soft/70 hover:bg-brand-soft rounded-lg transition-colors text-left"
                    >
                      <span className="flex items-center gap-2">
                        <Printer className="w-4 h-4 shrink-0" />
                        <span>Cetak Laporan PDF</span>
                      </span>
                      <span className="text-[11px] font-mono">A4 + TTD</span>
                    </button>
                  )}

                  {hasCustomFilterActive && filtered.length > 0 && (
                    <>
                      <div className="my-1 border-t border-line-subtle" />
                      <p className="px-2 pt-0.5 text-[11px] font-semibold text-ink-subtle">
                        Sesuai Filter Tampilan ({filtered.length} trx)
                      </p>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => triggerExport('excel', 'filtered')}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 min-h-[38px] text-xs font-medium text-ink hover:bg-surface-hover rounded-lg transition-colors text-left"
                      >
                        <span className="flex items-center gap-2">
                          <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span>Filter ke Excel (.xlsx)</span>
                        </span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => triggerExport('csv', 'filtered')}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 min-h-[38px] text-xs font-medium text-ink hover:bg-surface-hover rounded-lg transition-colors text-left"
                      >
                        <span className="flex items-center gap-2">
                          <Download className="w-4 h-4 text-brand shrink-0" />
                          <span>Filter ke CSV (.csv)</span>
                        </span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => onOpenNewTransaction()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Catat Baru</span>
            </button>
          </div>
        </div>

        {exportNotice && (
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-lg px-3.5 py-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{exportNotice}</span>
          </div>
        )}

        {/* Quick One-Tap Category Filter Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5" role="group" aria-label="Filter cepat kategori">
          <button
            type="button"
            onClick={() => handleCategoriesChange([])}
            className={`px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 transition-colors ${
              activeCategories.length === 0
                ? 'bg-ink text-surface border-ink'
                : 'bg-surface border-line text-ink-muted hover:text-ink hover:bg-surface-hover'
            }`}
          >
            Semua Kategori
          </button>

          {activeCategories.length > 0 && (
            <button
              type="button"
              onClick={() => handleCategoriesChange([])}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] text-xs font-medium text-brand-ink bg-brand-soft/80 hover:bg-brand-soft border border-brand/25 rounded-lg whitespace-nowrap shrink-0 transition-colors"
              aria-label="Hapus semua pilihan kategori cepat"
            >
              <X className="w-3 h-3 shrink-0" />
              <span>Hapus ({activeCategories.length})</span>
            </button>
          )}

          {quickCategoryItems.map((item) => {
            const isSelected = activeCategoriesSet.has(item.name);
            return (
              <button
                key={`quick-cat-${item.name}`}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  const next = isSelected
                    ? activeCategories.filter((c) => c !== item.name)
                    : [...activeCategories, item.name];
                  handleCategoriesChange(next);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 transition-colors ${
                  isSelected
                    ? 'bg-brand text-white border-brand'
                    : 'bg-surface border-line text-ink-muted hover:text-ink hover:bg-surface-hover'
                }`}
              >
                {item.kind === 'income' ? (
                  <ArrowDownLeft
                    className={`w-3 h-3 shrink-0 ${
                      isSelected ? 'text-white/90' : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                    aria-hidden="true"
                  />
                ) : (
                  <ArrowUpRight
                    className={`w-3 h-3 shrink-0 ${
                      isSelected ? 'text-white/90' : 'text-red-500 dark:text-red-400'
                    }`}
                    aria-hidden="true"
                  />
                )}
                <span>{item.name}</span>
                {item.count > 0 && (
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      isSelected ? 'text-white/85' : 'text-ink-subtle'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari keterangan, sub-kategori, atau #tag..."
              className="w-full pl-9 pr-3 py-2 min-h-[40px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
            />
          </div>

          <MultiSelectCategoryFilter
            selectedCategories={activeCategories}
            expenseCategories={effectiveExpenseCategories}
            incomeCategories={effectiveIncomeCategories}
            categoryCounts={categoryCounts}
            onChange={handleCategoriesChange}
          />

          <select
            aria-label="Filter sumber dana"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="w-full px-3 py-2 min-h-[40px] text-sm text-ink border border-line rounded-lg bg-surface focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
          >
            <option value="all">Semua Sumber Dana</option>
            {fundingSources.map((src) => (
              <option key={src.id} value={src.id}>
                {src.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter anggota keluarga"
            value={memberFilter}
            onChange={(e) => setMemberFilter(e.target.value)}
            className="w-full px-3 py-2 min-h-[40px] text-sm text-ink border border-line rounded-lg bg-surface focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
          >
            <option value="all">Semua Anggota</option>
            {allMemberChoices.map((member) => (
              <option key={member} value={member}>
                {member}
              </option>
            ))}
          </select>
        </div>

        {/* Active Multi-Selected Category Removal Row */}
        {activeCategories.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-[11px] font-medium text-ink-subtle mr-1">
              Kategori aktif:
            </span>
            {activeCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() =>
                  handleCategoriesChange(activeCategories.filter((item) => item !== cat))
                }
                aria-label={`Hapus filter kategori ${cat}`}
                className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[28px] text-xs font-medium text-brand-ink bg-brand-soft hover:opacity-85 rounded-lg transition-opacity"
              >
                <span>{cat}</span>
                <X className="w-3 h-3 shrink-0" />
              </button>
            ))}
            {activeCategories.length > 1 && (
              <button
                type="button"
                onClick={() => handleCategoriesChange([])}
                className="text-[11px] font-medium text-ink-subtle hover:text-ink underline underline-offset-2 px-1.5 py-1"
              >
                Hapus semua
              </button>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-surface-muted rounded-lg max-w-full overflow-x-auto">
            {(
              [
                ['all', 'Semua Status'],
                ['reimburse_pending', 'Menunggu Reimburse'],
                ['reimburse_settled', 'Reimburse Lunas'],
                ['patungan', 'Patungan / Split'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setSpecialFilter(val)}
                className={`px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  specialFilter === val
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {(availableSubCategories.length > 0 || availableTags.length > 0) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {availableSubCategories.length > 0 && (
              <select
                aria-label="Filter sub-kategori"
                value={subCategoryFilter}
                onChange={(e) => setSubCategoryFilter(e.target.value)}
                className="w-full px-3 py-2 min-h-[38px] text-xs text-ink border border-line rounded-lg bg-surface focus:outline-none focus:border-brand"
              >
                <option value="all">Semua Sub-Kategori</option>
                {availableSubCategories.map((sub) => (
                  <option key={sub} value={sub}>
                    Sub: {sub}
                  </option>
                ))}
              </select>
            )}
            {availableTags.length > 0 && (
              <select
                aria-label="Filter tag"
                value={tagFilter}
                onChange={(e) => setTagFilter(e.target.value)}
                className="w-full px-3 py-2 min-h-[38px] text-xs font-mono text-ink border border-line rounded-lg bg-surface focus:outline-none focus:border-brand"
              >
                <option value="all">Semua #Tag</option>
                {availableTags.map((t) => (
                  <option key={t} value={t}>
                    #{t}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
        {scopeFilter === 'range' && (
          <div className="pt-3.5 border-t border-line-subtle space-y-3">
            <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 max-w-xl">
                <label className="block space-y-1">
                  <span className="block text-xs font-medium text-ink-muted">Dari Tanggal</span>
                  <input
                    type="date"
                    aria-label="Dari tanggal"
                    value={startDate}
                    max={endDate || undefined}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-2 min-h-[40px] font-mono text-xs sm:text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="block text-xs font-medium text-ink-muted">Sampai Tanggal</span>
                  <input
                    type="date"
                    aria-label="Sampai tanggal"
                    value={endDate}
                    min={startDate || undefined}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-2 min-h-[40px] font-mono text-xs sm:text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['today', 'Hari Ini'],
                    ['last7', '7 Hari'],
                    ['last30', '30 Hari'],
                    ['thisMonth', 'Bulan Ini'],
                    ['lastMonth', 'Bulan Lalu'],
                    ['thisYear', 'Tahun Ini'],
                  ] as const
                ).map(([presetKey, label]) => {
                  const isPresetActive = activeDatePreset === presetKey;
                  return (
                    <button
                      key={presetKey}
                      type="button"
                      onClick={() => applyQuickDatePreset(presetKey)}
                      className={`px-3 py-1.5 min-h-[36px] text-xs font-medium border rounded-lg transition-colors whitespace-nowrap ${
                        isPresetActive
                          ? 'bg-brand-soft text-brand-ink border-brand/30 font-semibold'
                          : 'text-ink-muted hover:text-ink bg-surface-hover border-line'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
                {(startDate || endDate) && (
                  <button
                    type="button"
                    onClick={() => {
                      setStartDate('');
                      setEndDate('');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] text-xs font-medium text-ink-subtle hover:text-ink rounded-lg transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Kosongkan</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-subtle">
              <span className="font-mono tabular-nums">
                Rentang aktif: <strong className="text-ink">{rangeSummaryLabel}</strong>
                {rangeDayCount !== null && ` · ${rangeDayCount} hari`}
              </span>
              {(hasCustomFilterActive || onlyDuplicates) && (
                <button
                  type="button"
                  onClick={handleResetAllFilters}
                  className="inline-flex items-center gap-1 text-xs font-medium text-brand-ink hover:underline"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Reset Semua Filter</span>
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Duplicate Transaction Radar Banner */}
      {scopedDuplicateCount > 0 && (
        <div
          className={`rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs ${
            onlyDuplicates
              ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200'
              : 'bg-surface border-amber-300/70 dark:border-amber-700/60 text-ink'
          }`}
        >
          <div className="flex items-start sm:items-center gap-2 min-w-0">
            <AlertTriangle
              className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0"
              aria-hidden="true"
            />
            <span className="leading-relaxed">
              Radar Duplikat mendeteksi{' '}
              <strong className="font-mono tabular-nums">{scopedDuplicateCount}</strong> transaksi dengan nominal &amp; tanggal berdekatan yang berpotensi ganda.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setOnlyDuplicates((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 self-start sm:self-auto px-3 py-1.5 min-h-[34px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              onlyDuplicates
                ? 'bg-amber-600 text-white hover:bg-amber-700'
                : 'bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200 hover:opacity-90'
            }`}
          >
            <span>{onlyDuplicates ? 'Tampilkan Semua Transaksi' : 'Periksa Potensi Duplikat'}</span>
          </button>
        </div>
      )}

      {/* Summary Strip for Filtered Results */}
      <div className="bg-surface border border-line rounded-xl overflow-hidden">
        <div
          className={`${
            isCompact ? 'px-4 py-3' : 'px-6 py-4'
          } flex flex-wrap items-center justify-between gap-4 text-sm`}
        >
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="text-ink-muted tabular-nums">
              Menampilkan <strong className="text-ink">{filtered.length}</strong> transaksi
              {scopeFilter === 'range' && (
                <span className="text-ink-subtle font-mono text-xs">
                  {' · '}
                  {rangeSummaryLabel}
                </span>
              )}
            </span>
            {memberBreakdown.length > 0 && (
              <button
                type="button"
                onClick={() => setShowMemberSummary((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-brand-ink bg-brand-soft rounded-md hover:opacity-90 transition-opacity"
              >
                <Users className="w-3.5 h-3.5" />
                <span>{showMemberSummary ? 'Tutup Rekap Anggota' : 'Rekap per Anggota'}</span>
              </button>
            )}
            {filtered.length > 0 && (
              <button
                type="button"
                onClick={() => (selectionMode ? exitSelectionMode() : setSelectionMode(true))}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors ${
                  selectionMode
                    ? 'bg-ink text-surface border-ink'
                    : 'text-ink-muted bg-surface-hover border-line hover:text-ink'
                }`}
              >
                <CheckSquare className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{selectionMode ? 'Tutup Pilih Massal' : 'Pilih Massal'}</span>
              </button>
            )}
            {(hasCustomFilterActive || onlyDuplicates) && scopeFilter !== 'range' && (
              <button
                type="button"
                onClick={handleResetAllFilters}
                className="inline-flex items-center gap-1 text-xs font-medium text-brand-ink hover:underline"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Reset Filter</span>
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 tabular-nums">
            <span className="text-ink-muted">
              Total Masuk:{' '}
              <strong className="font-mono text-emerald-700 dark:text-emerald-400">
                {formatRupiah(sumIncome)}
              </strong>
            </span>
            <span className="text-ink-muted">
              Total Keluar:{' '}
              <strong className="font-mono text-red-600 dark:text-red-400">
                {formatRupiah(sumExpense)}
              </strong>
            </span>
            {pendingReimburseSum > 0 && (
              <>
                <span className="text-ink-muted">
                  Keluar Bersih (non-talangan):{' '}
                  <strong className="font-mono text-ink">
                    {formatRupiah(netExpenseWithoutPending)}
                  </strong>
                </span>
                <span className="text-amber-700 dark:text-amber-400">
                  Talangan Reimburse:{' '}
                  <strong className="font-mono">{formatRupiah(pendingReimburseSum)}</strong>
                </span>
              </>
            )}
            <span className="text-ink-muted">
              Selisih:{' '}
              <strong className="font-mono text-ink">{formatRupiah(sumIncome - sumExpense)}</strong>
            </span>
          </div>
        </div>

        {/* Batch Command Bar when Selection Mode Active */}
        {selectionMode && (
          <div className="border-t border-line-subtle px-4 sm:px-6 py-3 bg-brand-soft/45 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <button
                type="button"
                onClick={toggleSelectAllVisible}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] font-medium text-ink bg-surface border border-line rounded-lg hover:bg-surface-hover transition-colors"
              >
                {allVisibleSelected ? (
                  <CheckSquare className="w-3.5 h-3.5 text-brand" />
                ) : (
                  <Square className="w-3.5 h-3.5 text-ink-subtle" />
                )}
                <span>{allVisibleSelected ? 'Batal Pilih Semua' : `Pilih Semua (${filtered.length})`}</span>
              </button>
              <span className="text-ink-muted tabular-nums">
                <strong className="font-mono text-ink">{validSelectedIds.length}</strong> dipilih · Total{' '}
                <strong className="font-mono text-brand-ink">
                  {formatRupiah(selectedTotalAmount)}
                </strong>
              </span>
            </div>

            {validSelectedIds.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {onBatchUpdateCategory && (
                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label="Pilih kategori baru untuk transaksi terpilih"
                      value={batchCategory}
                      onChange={(e) => setBatchCategory(e.target.value)}
                      className="px-2.5 py-1.5 min-h-[36px] text-xs text-ink bg-surface border border-line rounded-lg"
                    >
                      <optgroup label="Pengeluaran">
                        {effectiveExpenseCategories.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Pemasukan">
                        {effectiveIncomeCategories.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                    <button
                      type="button"
                      disabled={batchUpdating}
                      onClick={() => void handleApplyBatchCategory()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Tag className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{batchUpdating ? 'Menyimpan...' : 'Ubah Kategori'}</span>
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => void handleExportSelected('excel')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleExportSelected('csv')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5 text-brand" />
                  <span>CSV</span>
                </button>

                {onBatchDeleteTransactions && (
                  <button
                    type="button"
                    onClick={() => onBatchDeleteTransactions(selectedTransactions)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Hapus ({validSelectedIds.length})</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={exitSelectionMode}
                  aria-label="Keluar mode pilih massal"
                  className="p-2 min-h-[36px] min-w-[36px] flex items-center justify-center text-ink-subtle hover:text-ink rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )}

        {showMemberSummary && memberBreakdown.length > 0 && (
          <div className="border-t border-line-subtle px-4 sm:px-6 py-4 bg-surface-hover/50 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {memberBreakdown.map((m) => {
              const isSelected = memberFilter === m.name;
              return (
                <button
                  key={m.name}
                  type="button"
                  onClick={() => setMemberFilter((prev) => (prev === m.name ? 'all' : m.name))}
                  className={`text-left p-3 rounded-lg border transition-colors ${
                    isSelected
                      ? 'border-brand bg-brand-soft/60'
                      : 'border-line bg-surface hover:border-brand/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ink truncate">{m.name}</span>
                    <span className="text-[11px] font-mono tabular-nums text-ink-subtle">
                      {m.count}x
                    </span>
                  </div>
                  <div className="mt-1.5 space-y-0.5 text-xs font-mono tabular-nums">
                    <p className="text-emerald-700 dark:text-emerald-400">
                      +{formatRupiah(m.income)}
                    </p>
                    <p className="text-red-600 dark:text-red-400">
                      -{formatRupiah(m.expense)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Category Totals Summary (when filtering by 1+ categories) */}
      {selectedCategorySummary.length > 0 && filtered.length > 0 && (
        <section className="bg-surface border border-line rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-ink">
              Ringkasan per Kategori Dipilih ({selectedCategorySummary.length})
            </span>
            <span className="text-ink-subtle font-mono tabular-nums">
              {filtered.length} transaksi
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {selectedCategorySummary.map((item) => (
              <div
                key={`cat-sum-${item.name}`}
                className="px-3.5 py-2.5 rounded-lg bg-surface-hover/75 border border-line-subtle flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-ink truncate">{item.name}</p>
                  <p className="text-[11px] text-ink-subtle font-mono tabular-nums">
                    {item.count} transaksi
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums shrink-0 space-y-0.5">
                  {item.income > 0 && (
                    <p className="text-emerald-700 dark:text-emerald-400 font-semibold">
                      +{formatRupiah(item.income)}
                    </p>
                  )}
                  {item.expense > 0 && (
                    <p className="text-red-600 dark:text-red-400 font-semibold">
                      -{formatRupiah(item.expense)}
                    </p>
                  )}
                  {item.income === 0 && item.expense === 0 && (
                    <p className="text-ink-subtle">Rp0</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Ledger Table */}
      <section className="bg-surface border border-line rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-3">
            <p className="text-sm text-ink-subtle">
              Tidak ada transaksi yang sesuai dengan filter saat ini.
            </p>
            {(onlyDuplicates ||
              scopeFilter !== 'month' ||
              activeCategories.length > 0 ||
              subCategoryFilter !== 'all' ||
              tagFilter !== 'all' ||
              typeFilter !== 'all' ||
              specialFilter !== 'all' ||
              searchTerm ||
              sourceFilter !== 'all' ||
              memberFilter !== 'all') && (
              <button
                type="button"
                onClick={handleResetAllFilters}
                className="px-4 py-2 text-xs font-medium text-brand-ink bg-brand-soft rounded-lg hover:opacity-90 transition-opacity"
              >
                Reset Filter
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Sort Bar + Card List */}
            <div className="md:hidden px-4 py-2.5 border-b border-line-subtle bg-surface-hover/60 flex items-center justify-between gap-2 text-xs">
              <span className="text-ink-subtle font-medium">Urutkan:</span>
              <select
                aria-label="Urutkan transaksi"
                value={`${sortField}:${sortDir}`}
                onChange={(e) => {
                  const [f, d] = e.target.value.split(':') as [
                    'date' | 'amount' | 'category',
                    'asc' | 'desc',
                  ];
                  setSortField(f);
                  setSortDir(d);
                }}
                className="px-2.5 py-1.5 min-h-[34px] text-xs font-medium text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/25"
              >
                <option value="date:desc">Tanggal Terbaru</option>
                <option value="date:asc">Tanggal Terlama</option>
                <option value="amount:desc">Nominal Terbesar</option>
                <option value="amount:asc">Nominal Terkecil</option>
                <option value="category:asc">Kategori A–Z</option>
                <option value="category:desc">Kategori Z–A</option>
              </select>
            </div>
            <div className="md:hidden divide-y divide-line-subtle overflow-hidden">
              <AnimatePresence initial={false}>
              {filtered.map((tx) => {
                const isSelected = validSelectedIds.includes(tx.id);
                const isRecentlyAdded = recentAddedSet.has(tx.id);
                const isPossibleDup = duplicateIdSet.has(tx.id);
                const flags = getTxSpecialFlags(tx);
                return (
                  <motion.div
                    key={tx.id}
                    layout={shouldReduceMotion ? false : 'position'}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: -10, scale: 0.985 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, x: 18, scale: 0.985 }}
                    transition={{ duration: 0.22, ease: MOTION_EASE_OUT }}
                    className={`p-4 space-y-2.5 transition-colors duration-500 ${
                      isSelected
                        ? 'bg-brand-soft/35'
                        : isRecentlyAdded
                          ? 'bg-brand-soft/45'
                          : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        {selectionMode && (
                          <button
                            type="button"
                            onClick={() => toggleSelectId(tx.id)}
                            aria-label={`Pilih ${tx.description}`}
                            className="mt-0.5 min-h-[28px] min-w-[28px] flex items-center justify-center text-ink-muted hover:text-brand shrink-0"
                          >
                            {isSelected ? (
                              <CheckSquare className="w-4 h-4 text-brand" />
                            ) : (
                              <Square className="w-4 h-4" />
                            )}
                          </button>
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-ink truncate">
                            {tx.description}
                          </p>
                          <p className="text-xs text-ink-subtle mt-0.5 truncate">
                            {tx.category}
                            {tx.subCategory ? ` · ${tx.subCategory}` : ''}
                            {' · '}
                            {tx.fundingSourceName}
                            {flags.reimburseMode === 'pending' && (
                              <span className="text-amber-600 dark:text-amber-400 font-medium">
                                {' · '}Menunggu Reimburse
                              </span>
                            )}
                            {flags.reimburseMode === 'settled' && (
                              <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                                {' · '}Reimburse Lunas
                              </span>
                            )}
                            {flags.isSplitPatungan && (
                              <span className="text-brand-ink font-medium">
                                {' · '}Patungan
                              </span>
                            )}
                            {isPossibleDup && (
                              <span className="text-amber-600 dark:text-amber-400 font-medium">
                                {' · '}Potensi Ganda
                              </span>
                            )}
                          </p>
                          {Array.isArray(tx.tags) && tx.tags.length > 0 && (
                            <p className="text-[11px] font-mono text-brand-ink mt-0.5 truncate">
                              {tx.tags.map((t) => `#${t}`).join(' · ')}
                            </p>
                          )}
                        </div>
                      </div>
                      <span
                        className={`font-mono text-sm font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                          tx.type === 'income'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatRupiah(tx.amount)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono tabular-nums text-ink-subtle">
                        {formatShortDate(tx.transactionDate)} · {tx.memberName}
                      </span>
                      <div className="flex items-center gap-1">
                        {flags.reimburseMode === 'pending' && onMarkReimburseSettled && (
                          <button
                            type="button"
                            disabled={settlingTxId === tx.id}
                            onClick={() => void handleSettleReimburse(tx)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] text-[11px] font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-lg hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>{settlingTxId === tx.id ? 'Menyimpan...' : 'Tandai Diganti'}</span>
                          </button>
                        )}
                        {onDuplicateTransaction && (
                          <button
                            type="button"
                            onClick={() => onDuplicateTransaction(tx)}
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-ink-subtle hover:text-brand rounded-lg transition-colors"
                            aria-label={`Catat ulang ${tx.description}`}
                            title="Catat ulang transaksi serupa"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onEditTransaction(tx)}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-ink-subtle hover:text-ink rounded-lg transition-colors"
                          aria-label={`Ubah ${tx.description}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTransaction(tx)}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-lg transition-colors"
                          aria-label={`Hapus ${tx.description}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
              </AnimatePresence>
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-line bg-surface-hover text-xs font-medium text-ink-subtle">
                    {selectionMode && (
                      <th className={`${isCompact ? 'py-2.5 pl-4 pr-1' : 'py-3 pl-6 pr-1'} w-10`}>
                        <button
                          type="button"
                          onClick={toggleSelectAllVisible}
                          aria-label={allVisibleSelected ? 'Batal pilih semua' : 'Pilih semua transaksi'}
                          className="flex items-center justify-center text-ink-muted hover:text-brand"
                        >
                          {allVisibleSelected ? (
                            <CheckSquare className="w-4 h-4 text-brand" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                      </th>
                    )}
                    <th className={`${isCompact ? 'py-2.5 px-4' : 'py-3 px-6'} whitespace-nowrap`}>
                      <button
                        type="button"
                        onClick={() => handleToggleSort('date')}
                        className="inline-flex items-center gap-1 hover:text-ink transition-colors"
                      >
                        <span>Tanggal</span>
                        {sortField === 'date' ? (
                          sortDir === 'asc' ? (
                            <ArrowUp className="w-3.5 h-3.5 text-brand" />
                          ) : (
                            <ArrowDown className="w-3.5 h-3.5 text-brand" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3 h-3 opacity-60" />
                        )}
                      </button>
                    </th>
                    <th className={`${isCompact ? 'py-2.5 px-3' : 'py-3 px-4'}`}>Keterangan</th>
                    <th className={`${isCompact ? 'py-2.5 px-3' : 'py-3 px-4'} whitespace-nowrap`}>
                      <button
                        type="button"
                        onClick={() => handleToggleSort('category')}
                        className="inline-flex items-center gap-1 hover:text-ink transition-colors"
                      >
                        <span>Kategori</span>
                        {sortField === 'category' ? (
                          sortDir === 'asc' ? (
                            <ArrowUp className="w-3.5 h-3.5 text-brand" />
                          ) : (
                            <ArrowDown className="w-3.5 h-3.5 text-brand" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3 h-3 opacity-60" />
                        )}
                      </button>
                    </th>
                    <th className={`${isCompact ? 'py-2.5 px-3' : 'py-3 px-4'} whitespace-nowrap`}>
                      Sumber Dana
                    </th>
                    <th className={`${isCompact ? 'py-2.5 px-3' : 'py-3 px-4'} whitespace-nowrap`}>
                      Anggota
                    </th>
                    <th
                      className={`${
                        isCompact ? 'py-2.5 px-3' : 'py-3 px-4'
                      } text-right whitespace-nowrap`}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleSort('amount')}
                        className="inline-flex items-center gap-1 hover:text-ink transition-colors ml-auto"
                      >
                        <span>Nominal</span>
                        {sortField === 'amount' ? (
                          sortDir === 'asc' ? (
                            <ArrowUp className="w-3.5 h-3.5 text-brand" />
                          ) : (
                            <ArrowDown className="w-3.5 h-3.5 text-brand" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3 h-3 opacity-60" />
                        )}
                      </button>
                    </th>
                    <th
                      className={`${
                        isCompact ? 'py-2.5 px-4' : 'py-3 px-6'
                      } text-right whitespace-nowrap`}
                    >
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle text-sm">
                  <AnimatePresence initial={false}>
                  {filtered.map((tx) => {
                    const isSelected = validSelectedIds.includes(tx.id);
                    const isRecentlyAdded = recentAddedSet.has(tx.id);
                    const isPossibleDup = duplicateIdSet.has(tx.id);
                    const flags = getTxSpecialFlags(tx);
                    return (
                      <motion.tr
                        key={tx.id}
                        layout={shouldReduceMotion ? false : 'position'}
                        initial={shouldReduceMotion ? false : { opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={shouldReduceMotion ? undefined : { opacity: 0, x: 18 }}
                        transition={{ duration: 0.22, ease: MOTION_EASE_OUT }}
                        className={`transition-colors duration-500 ${
                          isSelected
                            ? 'bg-brand-soft/35'
                            : isRecentlyAdded
                              ? 'bg-brand-soft/45'
                              : 'hover:bg-surface-hover'
                        }`}
                      >
                        {selectionMode && (
                          <td className={`${isCompact ? 'py-2 pl-4 pr-1' : 'py-3 pl-6 pr-1'}`}>
                            <button
                              type="button"
                              onClick={() => toggleSelectId(tx.id)}
                              aria-label={`Pilih ${tx.description}`}
                              className="flex items-center justify-center text-ink-muted hover:text-brand"
                            >
                              {isSelected ? (
                                <CheckSquare className="w-4 h-4 text-brand" />
                              ) : (
                                <Square className="w-4 h-4" />
                              )}
                            </button>
                          </td>
                        )}
                        <td
                          className={`${
                            isCompact ? 'py-2 px-4' : 'py-3 px-6'
                          } font-mono text-xs tabular-nums text-ink-subtle whitespace-nowrap`}
                        >
                          {formatShortDate(tx.transactionDate)}
                        </td>
                        <td className={`${isCompact ? 'py-2 px-3' : 'py-3 px-4'}`}>
                          <p className="font-medium text-ink">{tx.description}</p>
                          <p className="text-xs text-ink-subtle">
                            {tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}
                            {flags.reimburseMode === 'pending' && (
                              <span className="text-amber-600 dark:text-amber-400 font-medium">
                                {' · '}Menunggu Reimburse
                              </span>
                            )}
                            {flags.reimburseMode === 'settled' && (
                              <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                                {' · '}Reimburse Lunas
                              </span>
                            )}
                            {flags.isSplitPatungan && (
                              <span className="text-brand-ink font-medium">
                                {' · '}Patungan
                              </span>
                            )}
                            {isPossibleDup && (
                              <span className="text-amber-600 dark:text-amber-400 font-medium">
                                {' · '}Potensi Ganda
                              </span>
                            )}
                            {Array.isArray(tx.tags) && tx.tags.length > 0 && (
                              <span className="font-mono text-brand-ink">
                                {' · '}
                                {tx.tags.map((t) => `#${t}`).join(' · ')}
                              </span>
                            )}
                          </p>
                        </td>
                        <td className={`${isCompact ? 'py-2 px-3' : 'py-3 px-4'} text-ink-muted whitespace-nowrap`}>
                          <span>{tx.category}</span>
                          {tx.subCategory && (
                            <p className="text-xs text-ink-subtle">{tx.subCategory}</p>
                          )}
                        </td>
                        <td className={`${isCompact ? 'py-2 px-3' : 'py-3 px-4'} text-ink-subtle whitespace-nowrap`}>
                          {tx.fundingSourceName}
                        </td>
                        <td className={`${isCompact ? 'py-2 px-3' : 'py-3 px-4'} text-ink-subtle whitespace-nowrap`}>
                          {tx.memberName}
                        </td>
                        <td className={`${isCompact ? 'py-2 px-3' : 'py-3 px-4'} text-right whitespace-nowrap`}>
                          <span
                            className={`inline-flex items-center gap-1 font-mono font-semibold tabular-nums ${
                              tx.type === 'income'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-red-600 dark:text-red-400'
                            }`}
                          >
                            {tx.type === 'income' ? (
                              <ArrowDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            {tx.type === 'income' ? '+' : '-'}
                            {formatRupiah(tx.amount)}
                          </span>
                        </td>
                        <td className={`${isCompact ? 'py-2 px-4' : 'py-3 px-6'} text-right whitespace-nowrap`}>
                          <div className="inline-flex items-center gap-1">
                            {flags.reimburseMode === 'pending' && onMarkReimburseSettled && (
                              <button
                                type="button"
                                disabled={settlingTxId === tx.id}
                                onClick={() => void handleSettleReimburse(tx)}
                                title="Tandai talangan ini sudah diganti"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-md hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                <span>{settlingTxId === tx.id ? '...' : 'Tandai Diganti'}</span>
                              </button>
                            )}
                            {onDuplicateTransaction && (
                              <button
                                type="button"
                                onClick={() => onDuplicateTransaction(tx)}
                                className="p-2 text-ink-subtle hover:text-brand rounded-md transition-colors"
                                aria-label={`Catat ulang ${tx.description}`}
                                title="Catat ulang transaksi serupa"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onEditTransaction(tx)}
                              className="p-2 text-ink-subtle hover:text-ink rounded-md transition-colors"
                              aria-label={`Ubah ${tx.description}`}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteTransaction(tx)}
                              className="p-2 text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-md transition-colors"
                              aria-label={`Hapus ${tx.description}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </motion.tr>
                    );
                  })}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
