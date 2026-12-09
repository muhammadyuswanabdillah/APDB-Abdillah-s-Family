import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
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
  createFundingSource,
  createTransaction,
  ensureUserProfile,
  FundingSourceInput,
  removeFundingSource,
  removeTransaction,
  seedSampleFamilyData,
  TransactionInput,
  updateFundingSource,
  updateTransaction,
  upsertCategoryBudget,
} from './lib/firestoreService';
import { formatMonthLabel, getCurrentMonthKey, shiftMonthKey } from './lib/constants';
import {
  ActiveTab,
  CategoryBudget,
  FundingSource,
  TransactionItem,
  TransactionType,
  UserProfile,
} from './types/finance';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate } from './components/AuthGate';
import { OverviewView } from './components/OverviewView';
import { LedgerView } from './components/LedgerView';
import { FundingSourcesView } from './components/FundingSourcesView';
import { BudgetsView } from './components/BudgetsView';
import { GoogleSheetsView } from './components/GoogleSheetsView';
import { TransactionModal } from './components/TransactionModal';
import { FundingSourceModal } from './components/FundingSourceModal';
import { ConfirmModal } from './components/ConfirmModal';

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  mobileLabel: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Ringkasan', mobileLabel: 'Ringkasan', icon: LayoutDashboard },
  { id: 'ledger', label: 'Buku Kas', mobileLabel: 'Buku Kas', icon: BookOpen },
  { id: 'sources', label: 'Sumber Dana', mobileLabel: 'Sumber', icon: Wallet },
  { id: 'budgets', label: 'Anggaran', mobileLabel: 'Anggaran', icon: PieChart },
  { id: 'sheets', label: 'Google Sheets', mobileLabel: 'Sheets', icon: FileSpreadsheet },
];

function FinanceWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [runtimeError, setRuntimeError] = useState<Error | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [monthKey, setMonthKey] = useState<string>(getCurrentMonthKey());
  const [ledgerCategoryFilter, setLedgerCategoryFilter] = useState<string>('all');

  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [fundingSources, setFundingSources] = useState<FundingSource[]>([]);
  const [budgets, setBudgets] = useState<CategoryBudget[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  // Modals
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txDefaultType, setTxDefaultType] = useState<TransactionType>('expense');
  const [editingTx, setEditingTx] = useState<TransactionItem | null>(null);

  const [sourceModalOpen, setSourceModalOpen] = useState(false);
  const [editingSource, setEditingSource] = useState<FundingSource | null>(null);

  const [deletingTx, setDeletingTx] = useState<TransactionItem | null>(null);
  const [deletingSource, setDeletingSource] = useState<FundingSource | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [confirmSignOutOpen, setConfirmSignOutOpen] = useState(false);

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
        setDataLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  const uid = user?.uid;

  useEffect(() => {
    if (!authReady || !uid) return;
    setDataLoading(true);

    const loadedFlags = { tx: false, src: false, bdg: false };
    const markLoaded = (key: 'tx' | 'src' | 'bdg') => {
      loadedFlags[key] = true;
      if (loadedFlags.tx && loadedFlags.src && loadedFlags.bdg) {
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

    return () => {
      unsubProfile();
      unsubTx();
      unsubSrc();
      unsubBdg();
    };
  }, [authReady, uid]);

  const monthTransactions = useMemo(
    () => transactions.filter((t) => t.transactionDate.startsWith(monthKey)),
    [transactions, monthKey],
  );

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <p className="text-sm font-medium text-slate-500">Memuat Kas Keluarga...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthGate />;
  }

  function openNewTransaction(type: TransactionType = 'expense') {
    setEditingTx(null);
    setTxDefaultType(type);
    setTxModalOpen(true);
  }

  function openEditTransaction(tx: TransactionItem) {
    setEditingTx(tx);
    setTxDefaultType(tx.type);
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

  async function handleSaveTransaction(input: TransactionInput) {
    if (!uid) return;
    if (editingTx) {
      await updateTransaction(editingTx.id, input);
    } else {
      await createTransaction(uid, input);
    }
  }

  async function handleSaveSource(input: FundingSourceInput) {
    if (!uid) return;
    if (editingSource) {
      await updateFundingSource(editingSource.id, input);
    } else {
      await createFundingSource(uid, input);
    }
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

  async function handleSeedSample() {
    if (!uid || seeding) return;
    setSeeding(true);
    try {
      await seedSampleFamilyData(uid, monthKey);
    } finally {
      setSeeding(false);
    }
  }

  async function handleConfirmSignOut() {
    setConfirmSignOutOpen(false);
    await signOutFamilyAccount();
  }

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === activeTab)?.label || 'Ringkasan';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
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
                className={`relative w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'text-teal-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="desktopNavIndicator"
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute inset-0 bg-teal-50 rounded-lg -z-10"
                  />
                )}
                <Icon
                  className={`w-4 h-4 shrink-0 ${active ? 'text-teal-700' : 'text-slate-400'}`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="px-2">
            <p className="text-sm font-semibold text-slate-900 truncate">
              {profile?.familyName || 'Keluarga Saya'}
            </p>
            <p className="text-xs text-slate-500 truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={() => setConfirmSignOutOpen(true)}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-red-600 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar Akun</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Compact Top Bar (56px on mobile, 64px on desktop) */}
        <header className="h-14 lg:h-16 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="lg:hidden text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              Kas Keluarga
            </span>
            <span className="hidden lg:inline text-slate-400">Kas Keluarga</span>
            <span className="hidden lg:inline text-slate-300">/</span>
            <h1 className="hidden lg:block font-semibold text-slate-900 truncate">
              {activeNavLabel}
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden sm:flex items-center border border-slate-200 rounded-lg bg-slate-50/70">
              <button
                type="button"
                onClick={() => setMonthKey((prev) => shiftMonthKey(prev, -1))}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-600 hover:text-slate-900 transition-colors"
                aria-label="Bulan sebelumnya"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2 text-xs font-medium text-slate-700 whitespace-nowrap tabular-nums min-w-[116px] text-center">
                {formatMonthLabel(monthKey)}
              </span>
              <button
                type="button"
                onClick={() => setMonthKey((prev) => shiftMonthKey(prev, 1))}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-600 hover:text-slate-900 transition-colors"
                aria-label="Bulan berikutnya"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => openNewTransaction('expense')}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 min-h-[40px] text-xs sm:text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Catat Transaksi</span>
              <span className="sm:hidden">Catat</span>
            </motion.button>

            <button
              type="button"
              onClick={() => setConfirmSignOutOpen(true)}
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-500 hover:text-red-600 rounded-lg transition-colors"
              aria-label="Keluar akun"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Tablet Horizontal Tab Bar (768px - 1023px) */}
        <nav
          aria-label="Navigasi tablet"
          className="hidden md:block lg:hidden sticky top-14 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200"
        >
          <div className="max-w-7xl w-full mx-auto px-8 flex items-center gap-2 overflow-x-auto">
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
                  className={`relative flex items-center gap-2 px-3.5 py-3 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active ? 'text-teal-700' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                  {active && (
                    <motion.span
                      layoutId="tabletNavIndicator"
                      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute bottom-0 inset-x-2 h-0.5 bg-teal-700 rounded-full"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-8 py-4 sm:py-8 pb-24 md:pb-8">
          {activeTab !== 'sources' && (
            <div className="sm:hidden mb-4 flex items-center justify-between bg-white border border-slate-200 rounded-xl p-1">
              <button
                type="button"
                onClick={() => setMonthKey((prev) => shiftMonthKey(prev, -1))}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-600 hover:text-slate-900 rounded-lg transition-colors"
                aria-label="Bulan sebelumnya"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm font-semibold text-slate-800 whitespace-nowrap tabular-nums">
                {formatMonthLabel(monthKey)}
              </span>
              <button
                type="button"
                onClick={() => setMonthKey((prev) => shiftMonthKey(prev, 1))}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-600 hover:text-slate-900 rounded-lg transition-colors"
                aria-label="Bulan berikutnya"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeTab === 'overview' && (
                <OverviewView
                  monthKey={monthKey}
                  loading={dataLoading}
                  transactions={transactions}
                  monthTransactions={monthTransactions}
                  fundingSources={fundingSources}
                  budgets={budgets}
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

              {activeTab === 'budgets' && (
                <BudgetsView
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
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5 items-center"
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
              className={`relative min-h-[44px] h-full flex flex-col items-center justify-center gap-1 transition-colors ${
                active ? 'text-teal-700 font-semibold' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="mobileNavIndicator"
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute top-0 inset-x-3 h-0.5 bg-teal-700 rounded-full"
                />
              )}
              <Icon className="w-5 h-5" />
              <span className="text-[10px] leading-none whitespace-nowrap">{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <TransactionModal
        open={txModalOpen}
        editingTransaction={editingTx}
        defaultType={txDefaultType}
        fundingSources={fundingSources}
        onClose={() => setTxModalOpen(false)}
        onSave={handleSaveTransaction}
      />

      <FundingSourceModal
        open={sourceModalOpen}
        editingSource={editingSource}
        onClose={() => setSourceModalOpen(false)}
        onSave={handleSaveSource}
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
