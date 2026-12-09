import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  Bell,
  BellRing,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Palette,
  PieChart,
  Plus,
  Wallet,
} from 'lucide-react';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signOutFamilyAccount,
} from './lib/firebase';
import {
  BillReminderInput,
  createBillReminder,
  createFundingSource,
  createTransaction,
  ensureUserProfile,
  FundingSourceInput,
  removeBillReminder,
  removeFundingSource,
  removeTransaction,
  seedSampleFamilyData,
  seedSampleReminders,
  setBillReminderPaidMonth,
  toggleBillReminderActive,
  TransactionInput,
  updateBillReminder,
  updateFundingSource,
  updateTransaction,
  upsertCategoryBudget,
} from './lib/firestoreService';
import { formatMonthLabel, getCurrentMonthKey, shiftMonthKey } from './lib/constants';
import {
  applyThemeToDocument,
  getSavedLayout,
  getSavedTheme,
  saveLayoutPreference,
  saveThemePreference,
} from './lib/preferences';
import {
  buildLiveNotifications,
  getDismissedNotificationIds,
  isBrowserNotificationEnabled,
  saveDismissedNotificationIds,
  sendBrowserNotification,
  setBrowserNotificationEnabled,
} from './lib/notifications';
import {
  ActiveTab,
  BillReminder,
  CategoryBudget,
  FundingSource,
  LayoutMode,
  ThemeId,
  TransactionItem,
  TransactionType,
  UserProfile,
} from './types/finance';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate } from './components/AuthGate';
import { OverviewView } from './components/OverviewView';
import { LedgerView } from './components/LedgerView';
import { FundingSourcesView } from './components/FundingSourcesView';
import { RemindersView } from './components/RemindersView';
import { BudgetsView } from './components/BudgetsView';
import { GoogleSheetsView } from './components/GoogleSheetsView';
import { TransactionModal, TransactionPrefill } from './components/TransactionModal';
import { FundingSourceModal } from './components/FundingSourceModal';
import { ReminderModal } from './components/ReminderModal';
import { NotificationsModal } from './components/NotificationsModal';
import { ConfirmModal } from './components/ConfirmModal';
import { AppearanceModal } from './components/AppearanceModal';

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  mobileLabel: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Ringkasan', mobileLabel: 'Ringkas', icon: LayoutDashboard },
  { id: 'ledger', label: 'Buku Kas', mobileLabel: 'Kas', icon: BookOpen },
  { id: 'sources', label: 'Sumber Dana', mobileLabel: 'Sumber', icon: Wallet },
  { id: 'reminders', label: 'Pengingat', mobileLabel: 'Tagihan', icon: BellRing },
  { id: 'budgets', label: 'Anggaran', mobileLabel: 'Budget', icon: PieChart },
  { id: 'sheets', label: 'Google Sheets', mobileLabel: 'Sheets', icon: FileSpreadsheet },
];

function FinanceWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [runtimeError, setRuntimeError] = useState<Error | null>(null);

  const [theme, setTheme] = useState<ThemeId>(() => getSavedTheme());
  const [layout, setLayout] = useState<LayoutMode>(() => getSavedLayout());
  const [appearanceModalOpen, setAppearanceModalOpen] = useState(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [monthKey, setMonthKey] = useState<string>(getCurrentMonthKey());
  const [ledgerCategoryFilter, setLedgerCategoryFilter] = useState<string>('all');

  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [fundingSources, setFundingSources] = useState<FundingSource[]>([]);
  const [budgets, setBudgets] = useState<CategoryBudget[]>([]);
  const [reminders, setReminders] = useState<BillReminder[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [seedingReminders, setSeedingReminders] = useState(false);

  // Notifications & Reminders UI state
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [dismissedIds, setDismissedIds] = useState<string[]>(() => getDismissedNotificationIds());
  const [browserNotifEnabled, setBrowserNotifEnabledState] = useState<boolean>(() =>
    isBrowserNotificationEnabled(),
  );
  const notifiedBrowserIdsRef = useRef<Set<string>>(new Set());

  // Modals
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txDefaultType, setTxDefaultType] = useState<TransactionType>('expense');
  const [editingTx, setEditingTx] = useState<TransactionItem | null>(null);
  const [txPrefill, setTxPrefill] = useState<TransactionPrefill | null>(null);
  const [payingReminderId, setPayingReminderId] = useState<string | null>(null);

  const [sourceModalOpen, setSourceModalOpen] = useState(false);
  const [editingSource, setEditingSource] = useState<FundingSource | null>(null);

  const [reminderModalOpen, setReminderModalOpen] = useState(false);
  const [editingReminder, setEditingReminder] = useState<BillReminder | null>(null);

  const [deletingTx, setDeletingTx] = useState<TransactionItem | null>(null);
  const [deletingSource, setDeletingSource] = useState<FundingSource | null>(null);
  const [deletingReminder, setDeletingReminder] = useState<BillReminder | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [confirmSignOutOpen, setConfirmSignOutOpen] = useState(false);

  useEffect(() => {
    applyThemeToDocument(theme);
    saveThemePreference(theme);
  }, [theme]);

  useEffect(() => {
    saveLayoutPreference(layout);
  }, [layout]);

  if (runtimeError) {
    throw runtimeError;
  }

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        try {
          const loadedProfile = await ensureUserProfile(nextUser);
          setProfile(loadedProfile);
        } catch (err) {
          setRuntimeError(err instanceof Error ? err : new Error(String(err)));
        }
      } else {
        setProfile(null);
        setTransactions([]);
        setFundingSources([]);
        setBudgets([]);
        setReminders([]);
        setDataLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  const uid = user?.uid;

  useEffect(() => {
    if (!authReady || !uid) return;
    setDataLoading(true);

    const loadedFlags = { tx: false, src: false, bdg: false, rem: false };
    const markLoaded = (key: 'tx' | 'src' | 'bdg' | 'rem') => {
      loadedFlags[key] = true;
      if (loadedFlags.tx && loadedFlags.src && loadedFlags.bdg && loadedFlags.rem) {
        setDataLoading(false);
      }
    };

    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        }
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, `users/${uid}`);
        } catch (err) {
          setRuntimeError(err instanceof Error ? err : new Error(String(err)));
        }
      },
    );

    const txQuery = query(
      collection(db, 'transactions'),
      where('ownerId', '==', uid),
      limit(500),
    );
    const unsubTx = onSnapshot(
      txQuery,
      (snap) => {
        const items: TransactionItem[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TransactionItem, 'id'>),
        }));
        setTransactions(items);
        markLoaded('tx');
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'transactions');
        } catch (err) {
          setRuntimeError(err instanceof Error ? err : new Error(String(err)));
        }
      },
    );

    const srcQuery = query(
      collection(db, 'fundingSources'),
      where('ownerId', '==', uid),
      limit(50),
    );
    const unsubSrc = onSnapshot(
      srcQuery,
      (snap) => {
        const items: FundingSource[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FundingSource, 'id'>),
        }));
        setFundingSources(items);
        markLoaded('src');
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'fundingSources');
        } catch (err) {
          setRuntimeError(err instanceof Error ? err : new Error(String(err)));
        }
      },
    );

    const bdgQuery = query(
      collection(db, 'categoryBudgets'),
      where('ownerId', '==', uid),
      limit(50),
    );
    const unsubBdg = onSnapshot(
      bdgQuery,
      (snap) => {
        const items: CategoryBudget[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CategoryBudget, 'id'>),
        }));
        setBudgets(items);
        markLoaded('bdg');
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'categoryBudgets');
        } catch (err) {
          setRuntimeError(err instanceof Error ? err : new Error(String(err)));
        }
      },
    );

    const remQuery = query(
      collection(db, 'billReminders'),
      where('ownerId', '==', uid),
      limit(50),
    );
    const unsubRem = onSnapshot(
      remQuery,
      (snap) => {
        const items: BillReminder[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<BillReminder, 'id'>),
        }));
        setReminders(items);
        markLoaded('rem');
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'billReminders');
        } catch (err) {
          setRuntimeError(err instanceof Error ? err : new Error(String(err)));
        }
      },
    );

    return () => {
      unsubProfile();
      unsubTx();
      unsubSrc();
      unsubBdg();
      unsubRem();
    };
  }, [authReady, uid]);

  const monthTransactions = useMemo(
    () => transactions.filter((t) => t.transactionDate.startsWith(monthKey)),
    [transactions, monthKey],
  );

  const liveNotifications = useMemo(
    () =>
      buildLiveNotifications({
        reminders,
        budgets,
        transactions,
        fundingSources,
      }),
    [reminders, budgets, transactions, fundingSources],
  );

  const activeNotifications = useMemo(
    () => liveNotifications.filter((n) => !dismissedIds.includes(n.id)),
    [liveNotifications, dismissedIds],
  );

  useEffect(() => {
    if (!uid || !browserNotifEnabled || dataLoading) return;
    const firstUnnotified = activeNotifications.find(
      (n) => n.severity === 'urgent' && !notifiedBrowserIdsRef.current.has(n.id),
    );
    if (firstUnnotified) {
      notifiedBrowserIdsRef.current.add(firstUnnotified.id);
      sendBrowserNotification(firstUnnotified.title, firstUnnotified.message);
    }
  }, [uid, browserNotifEnabled, dataLoading, activeNotifications]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
        <p className="text-sm font-medium text-ink-subtle">Memuat Kas Keluarga...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthGate />;
  }

  function openNewTransaction(type: TransactionType = 'expense') {
    setEditingTx(null);
    setTxPrefill(null);
    setPayingReminderId(null);
    setTxDefaultType(type);
    setTxModalOpen(true);
  }

  function openEditTransaction(tx: TransactionItem) {
    setEditingTx(tx);
    setTxPrefill(null);
    setPayingReminderId(null);
    setTxDefaultType(tx.type);
    setTxModalOpen(true);
  }

  function openPayReminder(rem: BillReminder) {
    setEditingTx(null);
    setPayingReminderId(rem.id);
    setTxDefaultType('expense');
    setTxPrefill({
      type: 'expense',
      category: rem.category,
      amount: rem.amount,
      fundingSourceId: rem.fundingSourceId,
      description: rem.title,
    });
    setTxModalOpen(true);
  }

  function openNewSource() {
    setEditingSource(null);
    setSourceModalOpen(true);
  }

  function openEditSource(src: FundingSource) {
    setEditingSource(src);
    setSourceModalOpen(true);
  }

  function openNewReminder() {
    setEditingReminder(null);
    setReminderModalOpen(true);
  }

  function openEditReminder(rem: BillReminder) {
    setEditingReminder(rem);
    setReminderModalOpen(true);
  }

  async function handleSaveTransaction(input: TransactionInput) {
    if (!uid) return;
    if (editingTx) {
      await updateTransaction(editingTx.id, input);
    } else {
      await createTransaction(uid, input);
      if (payingReminderId) {
        const paidMonth = input.transactionDate.slice(0, 7);
        await setBillReminderPaidMonth(payingReminderId, paidMonth);
        setPayingReminderId(null);
      }
    }
    setTxPrefill(null);
  }

  async function handleSaveSource(input: FundingSourceInput) {
    if (!uid) return;
    if (editingSource) {
      await updateFundingSource(editingSource.id, input);
    } else {
      await createFundingSource(uid, input);
    }
  }

  async function handleSaveReminder(input: BillReminderInput) {
    if (!uid) return;
    if (editingReminder) {
      await updateBillReminder(editingReminder.id, input);
    } else {
      await createBillReminder(uid, input);
    }
  }

  async function handleTogglePaidThisMonth(rem: BillReminder, paid: boolean) {
    const targetMonth = paid ? getCurrentMonthKey() : '';
    await setBillReminderPaidMonth(rem.id, targetMonth);
  }

  async function handleToggleReminderActive(rem: BillReminder) {
    await toggleBillReminderActive(rem.id, !rem.isActive);
  }

  async function handleSaveBudget(category: string, monthlyLimit: number, existingId?: string) {
    if (!uid) return;
    await upsertCategoryBudget(uid, category, monthlyLimit, existingId);
  }

  async function handleConfirmDeleteTx() {
    if (!deletingTx) return;
    setDeleteBusy(true);
    try {
      await removeTransaction(deletingTx.id);
      setDeletingTx(null);
    } finally {
      setDeleteBusy(false);
    }
  }

  async function handleConfirmDeleteSource() {
    if (!deletingSource) return;
    setDeleteBusy(true);
    try {
      await removeFundingSource(deletingSource.id);
      setDeletingSource(null);
    } finally {
      setDeleteBusy(false);
    }
  }

  async function handleConfirmDeleteReminder() {
    if (!deletingReminder) return;
    setDeleteBusy(true);
    try {
      await removeBillReminder(deletingReminder.id);
      setDeletingReminder(null);
    } finally {
      setDeleteBusy(false);
    }
  }

  async function handleSeedSample() {
    if (!uid || seeding) return;
    setSeeding(true);
    try {
      await seedSampleFamilyData(uid, monthKey);
    } finally {
      setSeeding(false);
    }
  }

  async function handleSeedSampleReminders() {
    if (!uid || seedingReminders) return;
    setSeedingReminders(true);
    try {
      const defaultSrc = fundingSources[0];
      await seedSampleReminders(
        uid,
        defaultSrc ? defaultSrc.id : '',
        defaultSrc ? defaultSrc.name : 'Kas Umum',
      );
    } finally {
      setSeedingReminders(false);
    }
  }

  function handleDismissNotification(id: string) {
    setDismissedIds((prev) => {
      const next = prev.includes(id) ? prev : [...prev, id];
      saveDismissedNotificationIds(next);
      return next;
    });
  }

  function handleRestoreNotifications() {
    setDismissedIds([]);
    saveDismissedNotificationIds([]);
  }

  function handleToggleBrowserNotif(enabled: boolean) {
    setBrowserNotifEnabledState(enabled);
    setBrowserNotificationEnabled(enabled);
  }

  async function handleConfirmSignOut() {
    setConfirmSignOutOpen(false);
    await signOutFamilyAccount();
  }

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === activeTab)?.label || 'Ringkasan';
  const showDesktopSidebar = layout === 'sidebar';
  const activeNotifCount = activeNotifications.length;

  return (
    <div className="min-h-screen bg-canvas text-ink flex">
      {/* Desktop Sidebar (Sidebar Klasik layout only) */}
      {showDesktopSidebar && (
        <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-surface border-r border-line">
          <div className="h-16 px-6 flex items-center border-b border-line">
            <span className="text-lg font-bold tracking-tight text-ink whitespace-nowrap">
              Kas Keluarga
            </span>
          </div>

          <nav className="flex-1 px-4 py-5 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id !== 'ledger') setLedgerCategoryFilter('all');
                    setActiveTab(item.id);
                  }}
                  className={`relative w-full flex items-center justify-between gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                    active ? 'text-brand-ink' : 'text-ink-muted hover:bg-surface-hover hover:text-ink'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="desktopNavIndicator"
                      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute inset-0 bg-brand-soft rounded-lg -z-10"
                    />
                  )}
                  <span className="flex items-center gap-3">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${active ? 'text-brand' : 'text-ink-subtle'}`}
                    />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'reminders' && activeNotifCount > 0 && (
                    <span className="text-xs font-mono font-semibold tabular-nums text-red-600 dark:text-red-400">
                      {activeNotifCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="p-4 border-t border-line space-y-2">
            <div className="px-2 pb-1">
              <p className="text-sm font-semibold text-ink truncate">
                {profile?.familyName || 'Keluarga Saya'}
              </p>
              <p className="text-xs text-ink-subtle truncate">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={() => setAppearanceModalOpen(true)}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-ink-muted hover:text-ink hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap"
            >
              <Palette className="w-3.5 h-3.5 text-brand" />
              <span>Layout & Tema</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmSignOutOpen(true)}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-ink-muted hover:text-red-600 dark:hover:text-red-400 hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar Akun</span>
            </button>
          </div>
        </aside>
      )}

      {/* Main Content Area */}
      <div className={`flex-1 flex flex-col min-w-0 ${showDesktopSidebar ? 'lg:pl-64' : ''}`}>
        {/* Top Bar (56px on mobile, 64px on desktop) */}
        <header className="h-14 lg:h-16 bg-surface/95 backdrop-blur-md border-b border-line sticky top-0 z-30">
          <div
            className={`h-full px-4 sm:px-8 flex items-center justify-between gap-2 sm:gap-3 ${
              showDesktopSidebar ? '' : 'max-w-7xl mx-auto w-full'
            }`}
          >
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span
                className={`${
                  showDesktopSidebar ? 'lg:hidden' : ''
                } text-base sm:text-lg font-bold tracking-tight text-ink whitespace-nowrap shrink-0`}
              >
                Kas Keluarga
              </span>
              {showDesktopSidebar && (
                <>
                  <span className="hidden lg:inline text-ink-subtle">Kas Keluarga</span>
                  <span className="hidden lg:inline text-line">/</span>
                  <h1 className="hidden lg:block font-semibold text-ink truncate">
                    {activeNavLabel}
                  </h1>
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              <div className="hidden sm:flex items-center border border-line rounded-lg bg-surface-hover">
                <button
                  type="button"
                  onClick={() => setMonthKey((prev) => shiftMonthKey(prev, -1))}
                  className="min-h-[40px] min-w-[38px] flex items-center justify-center text-ink-muted hover:text-ink transition-colors"
                  aria-label="Bulan sebelumnya"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2 text-xs font-medium text-ink whitespace-nowrap tabular-nums min-w-[116px] text-center">
                  {formatMonthLabel(monthKey)}
                </span>
                <button
                  type="button"
                  onClick={() => setMonthKey((prev) => shiftMonthKey(prev, 1))}
                  className="min-h-[40px] min-w-[38px] flex items-center justify-center text-ink-muted hover:text-ink transition-colors"
                  aria-label="Bulan berikutnya"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setNotificationsOpen(true)}
                className="relative inline-flex items-center justify-center min-h-[40px] min-w-[40px] text-ink-muted bg-surface border border-line hover:text-ink hover:bg-surface-hover rounded-lg transition-colors shrink-0"
                aria-label={
                  activeNotifCount > 0
                    ? `Buka notifikasi (${activeNotifCount} pengingat)`
                    : 'Buka notifikasi'
                }
                title="Notifikasi & Pengingat"
              >
                <Bell className="w-4 h-4" />
                {activeNotifCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-red-600 text-white text-[10px] font-mono font-semibold tabular-nums leading-none">
                    {activeNotifCount > 9 ? '9+' : activeNotifCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setAppearanceModalOpen(true)}
                className={`${
                  showDesktopSidebar ? 'lg:hidden' : ''
                } inline-flex items-center justify-center gap-1.5 min-h-[40px] min-w-[40px] sm:px-3 text-xs font-medium text-ink-muted bg-surface border border-line hover:text-ink hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap shrink-0`}
                aria-label="Pilih layout dan tema"
                title="Layout & Tema"
              >
                <Palette className="w-4 h-4 text-brand shrink-0" />
                <span className="hidden md:inline">Tampilan</span>
              </button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => openNewTransaction('expense')}
                className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 min-h-[40px] text-xs sm:text-sm font-medium text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors whitespace-nowrap shrink-0 shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">Catat Transaksi</span>
                <span className="sm:hidden">Catat</span>
              </motion.button>

              <button
                type="button"
                onClick={() => setConfirmSignOutOpen(true)}
                className={`${
                  showDesktopSidebar ? 'lg:hidden' : ''
                } min-h-[40px] min-w-[40px] flex items-center justify-center text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-lg transition-colors`}
                aria-label="Keluar akun"
                title="Keluar akun"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Horizontal Tab Bar (Tablet for Sidebar mode; Tablet + Desktop for Topnav & Compact modes) */}
        <nav
          aria-label="Navigasi utama"
          className={`hidden md:block ${
            showDesktopSidebar ? 'lg:hidden' : ''
          } sticky top-14 lg:top-16 z-20 bg-surface/95 backdrop-blur-md border-b border-line`}
        >
          <div className="max-w-7xl w-full mx-auto px-8 flex items-center justify-between gap-4">
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.id !== 'ledger') setLedgerCategoryFilter('all');
                      setActiveTab(item.id);
                    }}
                    className={`relative flex items-center gap-2 px-3 ${
                      layout === 'compact' ? 'py-2.5' : 'py-3'
                    } text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active ? 'text-brand-ink' : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-brand' : ''}`} />
                    <span>{item.label}</span>
                    {item.id === 'reminders' && activeNotifCount > 0 && (
                      <span className="text-xs font-mono font-semibold tabular-nums text-red-600 dark:text-red-400">
                        {activeNotifCount}
                      </span>
                    )}
                    {active && (
                      <motion.span
                        layoutId="horizontalNavIndicator"
                        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                        className="absolute bottom-0 inset-x-2 h-0.5 bg-brand rounded-full"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {!showDesktopSidebar && (
              <p className="hidden lg:block text-xs text-ink-subtle truncate max-w-[240px]">
                {profile?.familyName || 'Keluarga Saya'} · {user.email}
              </p>
            )}
          </div>
        </nav>

        <main
          className={`flex-1 max-w-7xl w-full mx-auto px-3 sm:px-8 pb-24 md:pb-8 ${
            layout === 'compact' ? 'py-4 sm:py-5' : 'py-4 sm:py-8'
          }`}
        >
          {activeTab !== 'sources' && activeTab !== 'reminders' && (
            <div className="sm:hidden mb-4 flex items-center justify-between bg-surface border border-line rounded-xl p-1">
              <button
                type="button"
                onClick={() => setMonthKey((prev) => shiftMonthKey(prev, -1))}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-ink-muted hover:text-ink rounded-lg transition-colors"
                aria-label="Bulan sebelumnya"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm font-semibold text-ink whitespace-nowrap tabular-nums">
                {formatMonthLabel(monthKey)}
              </span>
              <button
                type="button"
                onClick={() => setMonthKey((prev) => shiftMonthKey(prev, 1))}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-ink-muted hover:text-ink rounded-lg transition-colors"
                aria-label="Bulan berikutnya"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          <AnimatePresence mode="wait">
            <motion.div
              key={`${activeTab}-${layout}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeTab === 'overview' && (
                <OverviewView
                  layout={layout}
                  monthKey={monthKey}
                  loading={dataLoading}
                  transactions={transactions}
                  monthTransactions={monthTransactions}
                  fundingSources={fundingSources}
                  budgets={budgets}
                  reminders={reminders}
                  seeding={seeding}
                  onSeedSample={handleSeedSample}
                  onOpenNewTransaction={openNewTransaction}
                  onOpenNewSource={openNewSource}
                  onEditTransaction={openEditTransaction}
                  onDeleteTransaction={setDeletingTx}
                  onNavigateLedgerCategory={(cat) => {
                    setLedgerCategoryFilter(cat);
                    setActiveTab('ledger');
                  }}
                  onNavigateTab={(tab) => setActiveTab(tab)}
                />
              )}

              {activeTab === 'ledger' && (
                <LedgerView
                  layout={layout}
                  monthKey={monthKey}
                  transactions={transactions}
                  fundingSources={fundingSources}
                  initialCategoryFilter={ledgerCategoryFilter}
                  onClearInitialCategory={() => setLedgerCategoryFilter('all')}
                  onOpenNewTransaction={openNewTransaction}
                  onEditTransaction={openEditTransaction}
                  onDeleteTransaction={setDeletingTx}
                />
              )}

              {activeTab === 'sources' && (
                <FundingSourcesView
                  fundingSources={fundingSources}
                  transactions={transactions}
                  onOpenNewSource={openNewSource}
                  onEditSource={openEditSource}
                  onDeleteSource={setDeletingSource}
                />
              )}

              {activeTab === 'reminders' && (
                <RemindersView
                  layout={layout}
                  reminders={reminders}
                  browserNotifEnabled={browserNotifEnabled}
                  onToggleBrowserNotif={handleToggleBrowserNotif}
                  seeding={seedingReminders}
                  onSeedSampleReminders={handleSeedSampleReminders}
                  onOpenNewReminder={openNewReminder}
                  onEditReminder={openEditReminder}
                  onDeleteReminder={setDeletingReminder}
                  onPayReminder={openPayReminder}
                  onTogglePaidThisMonth={handleTogglePaidThisMonth}
                  onToggleActive={handleToggleReminderActive}
                />
              )}

              {activeTab === 'budgets' && (
                <BudgetsView
                  layout={layout}
                  monthKey={monthKey}
                  monthTransactions={monthTransactions}
                  budgets={budgets}
                  onSaveBudget={handleSaveBudget}
                />
              )}

              {activeTab === 'sheets' && uid && (
                <GoogleSheetsView
                  uid={uid}
                  familyName={profile?.familyName || 'Keluarga Saya'}
                  monthKey={monthKey}
                  linkedSpreadsheetId={profile?.linkedSpreadsheetId || ''}
                  linkedSpreadsheetTitle={profile?.linkedSpreadsheetTitle || ''}
                  transactions={transactions}
                  fundingSources={fundingSources}
                  budgets={budgets}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile Fixed Bottom Thumb-Zone Navigation (64px) */}
      <nav
        aria-label="Navigasi utama mobile"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-surface/95 backdrop-blur-md border-t border-line grid grid-cols-6 items-center"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id !== 'ledger') setLedgerCategoryFilter('all');
                setActiveTab(item.id);
              }}
              className={`relative min-h-[44px] h-full flex flex-col items-center justify-center gap-1 px-0.5 transition-colors ${
                active ? 'text-brand-ink font-semibold' : 'text-ink-subtle hover:text-ink'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="mobileNavIndicator"
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute top-0 inset-x-2 h-0.5 bg-brand rounded-full"
                />
              )}
              <Icon className="w-5 h-5" />
              <span className="text-[10px] leading-none whitespace-nowrap truncate max-w-full">
                {item.mobileLabel}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <NotificationsModal
        open={notificationsOpen}
        notifications={liveNotifications}
        dismissedIds={dismissedIds}
        onDismiss={handleDismissNotification}
        onRestoreDismissed={handleRestoreNotifications}
        onPayReminderById={(remId) => {
          const target = reminders.find((r) => r.id === remId);
          if (target) openPayReminder(target);
        }}
        onMarkReminderPaidById={async (remId) => {
          const target = reminders.find((r) => r.id === remId);
          if (target) await handleTogglePaidThisMonth(target, true);
        }}
        onNavigateTab={(tab) => setActiveTab(tab)}
        onClose={() => setNotificationsOpen(false)}
      />

      <AppearanceModal
        open={appearanceModalOpen}
        theme={theme}
        layout={layout}
        onSelectTheme={setTheme}
        onSelectLayout={setLayout}
        onClose={() => setAppearanceModalOpen(false)}
      />

      <TransactionModal
        open={txModalOpen}
        editingTransaction={editingTx}
        prefillTransaction={txPrefill}
        defaultType={txDefaultType}
        fundingSources={fundingSources}
        onClose={() => {
          setTxModalOpen(false);
          setTxPrefill(null);
          setPayingReminderId(null);
        }}
        onSave={handleSaveTransaction}
      />

      <FundingSourceModal
        open={sourceModalOpen}
        editingSource={editingSource}
        onClose={() => setSourceModalOpen(false)}
        onSave={handleSaveSource}
      />

      <ReminderModal
        open={reminderModalOpen}
        editingReminder={editingReminder}
        fundingSources={fundingSources}
        onClose={() => setReminderModalOpen(false)}
        onSave={handleSaveReminder}
      />

      <ConfirmModal
        open={Boolean(deletingTx)}
        title="Hapus Transaksi?"
        description={
          deletingTx
            ? `Catatan "${deletingTx.description}" (${deletingTx.category}) akan dihapus permanen dari buku kas keluarga.`
            : ''
        }
        busy={deleteBusy}
        onConfirm={handleConfirmDeleteTx}
        onCancel={() => setDeletingTx(null)}
      />

      <ConfirmModal
        open={Boolean(deletingSource)}
        title="Hapus Sumber Dana?"
        description={
          deletingSource
            ? `Sumber dana "${deletingSource.name}" akan dihapus dari daftar rekening aktif. Riwayat transaksi lama tetap tersimpan.`
            : ''
        }
        busy={deleteBusy}
        onConfirm={handleConfirmDeleteSource}
        onCancel={() => setDeletingSource(null)}
      />

      <ConfirmModal
        open={Boolean(deletingReminder)}
        title="Hapus Pengingat Tagihan?"
        description={
          deletingReminder
            ? `Jadwal pengingat "${deletingReminder.title}" (${deletingReminder.category}) akan dihapus permanen.`
            : ''
        }
        busy={deleteBusy}
        onConfirm={handleConfirmDeleteReminder}
        onCancel={() => setDeletingReminder(null)}
      />

      <ConfirmModal
        open={confirmSignOutOpen}
        title="Keluar dari Akun?"
        confirmLabel="Keluar"
        description={`Anda sedang masuk sebagai ${user.email}. Anda dapat masuk kembali kapan saja untuk mengakses buku kas keluarga.`}
        onConfirm={handleConfirmSignOut}
        onCancel={() => setConfirmSignOutOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <FinanceWorkspace />
      </ErrorBoundary>
    </MotionConfig>
  );
}
