import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from 'motion/react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  BellRing,
  BookOpen,
  BookOpenCheck,
  Calculator,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Disc3,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Flame,
  FolderLock,
  GitBranch,
  HandCoins,
  History,
  LayoutDashboard,
  LayoutGrid,
  Lock,
  LogOut,
  Menu,
  MessageCircle,
  Music,
  Palette,
  Pause,
  Pencil,
  PieChart,
  Play,
  Plus,
  Radio,
  Repeat,
  Scale,
  Search,
  ShieldCheck,
  ShoppingBag,
  SkipBack,
  SkipForward,
  Square,
  Target,
  Undo2,
  Users,
  UtensilsCrossed,
  Wallet,
  X,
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
  batchRemoveTransactions,
  batchUpdateTransactionsCategory,
  createBillReminder,
  createFundingSource,
  createTransaction,
  createTransactionsBatch,
  ensureUserProfile,
  FundingSourceInput,
  removeBillReminder,
  removeFundingSource,
  removeTransaction,
  resetAllUserFirestoreData,
  resetSampleFirestoreData,
  SAMPLE_EVENT_BUDGET_TITLES,
  SAMPLE_SINKING_FUND_TITLES,
  SAMPLE_WARRANTY_NAMES,
  seedSampleFamilyData,
  seedSampleReminders,
  setBillReminderPaidMonth,
  toggleBillReminderActive,
  TransactionInput,
  updateBillReminder,
  updateFamilyName,
  updateFundingSource,
  updateTransaction,
  upsertCategoryBudget,
} from './lib/firestoreService';
import {
  formatMonthLabel,
  formatRupiah,
  getCurrentMonthKey,
  getTodayDateString,
  setPrivacyMaskEnabled,
  shiftMonthKey,
} from './lib/constants';
import {
  AutoLockMinutes,
  clearPinCode,
  clearSessionUnlocked,
  getAutoLockMinutes,
  getMaskOnBlur,
  getSavedPrivacyMasked,
  hasSavedPin,
  isSessionUnlocked,
  markSessionUnlocked,
  saveAutoLockMinutes,
  saveMaskOnBlur,
  savePinCode,
  savePrivacyMasked,
  verifyPinCode,
} from './lib/privacyPin';
import {
  appendSecurityEvent,
  clearSecurityLog,
  getSecurityLog,
  SecurityEventLog,
} from './lib/securityLog';
import {
  applyThemeToDocument,
  getSavedBannerSettings,
  getSavedBranding,
  getSavedLayout,
  getSavedSimpleMode,
  getSavedTheme,
  saveBannerSettings,
  saveBrandingPreference,
  saveLayoutPreference,
  saveSimpleMode,
  saveThemePreference,
} from './lib/preferences';
import {
  attachLocalModulesAutoCloudSync,
  syncAllLocalModulesWithCloud,
} from './lib/localModulesCloudSync';
import {
  BUILTIN_MUSIC_TRACKS,
  BUILTIN_RADIO_STATIONS,
  BUILTIN_YOUTUBE_ITEMS,
  getCustomMusicTracks,
  getCustomRadioStations,
  getCustomYouTubeItems,
  saveCustomMusicTracks,
  saveCustomRadioStations,
  saveCustomYouTubeItems,
} from './lib/mediaData';
import { AmbientSoundEngine } from './lib/mediaEngine';
import { loadEqualizerSettings, saveEqualizerSettings } from './lib/audioEqualizer';
import {
  buildLiveNotifications,
  CachedDocumentExpiryAlert,
  getDismissedNotificationIds,
  isBrowserNotificationEnabled,
  loadCachedDocumentExpiryAlerts,
  notifyExpiringDocumentsViaBrowser,
  saveDismissedNotificationIds,
  sendBrowserNotification,
  setBrowserNotificationEnabled,
} from './lib/notifications';
import {
  getLowBalanceThresholds,
  LowBalanceThresholdMap,
  setLowBalanceThreshold,
} from './lib/lowBalanceThresholds';
import { getSavedGoals, saveGoals } from './lib/goalsStorage';
import {
  buildRecurringTransactionDate,
  getDueRecurringRulesForMonth,
  getSavedRecurringRules,
  saveRecurringRules,
} from './lib/recurringStorage';
import {
  loadPdfSignatureSettings,
  PdfReportSignatureSettings,
} from './lib/pdfReportSignature';
import {
  computeFundingSourceStats,
  getSavedTransfers,
  saveTransfers,
} from './lib/transfersStorage';
import { getSavedShoppingItems, saveShoppingItems } from './lib/shoppingStorage';
import { getSavedDebts, saveDebts } from './lib/debtsStorage';
import {
  getSavedAssets,
  getSavedGoldPricePerGram,
  saveAssets,
  saveGoldPricePerGram,
} from './lib/assetsStorage';
import {
  EventBudgetPlan,
  getSavedEventBudgets,
  saveEventBudgets,
} from './lib/eventBudgetsStorage';
import {
  CurrencyRatesToIdr,
  getDefaultCurrencyRates,
  getSavedCurrencyRates,
  getSavedWarrantyItems,
  saveCurrencyRates,
  saveWarrantyItems,
  WarrantyTaxItem,
} from './lib/warrantyStorage';
import {
  getSavedAllowances,
  getSavedSinkingFunds,
  getSavedStaplePrices,
  saveAllowances,
  saveSinkingFunds,
  saveStaplePrices,
} from './lib/sinkingFundsAndAllowances';
import {
  cloudMigrationBuilders,
  deleteCloudAllowance,
  deleteCloudAsset,
  deleteCloudDebt,
  deleteCloudEventBudget,
  deleteCloudGoal,
  deleteCloudShoppingItem,
  deleteCloudSinkingFund,
  deleteCloudStaplePrice,
  deleteCloudTransfer,
  deleteCloudWarranty,
  migrateCollectionToCloudBatch,
  saveCloudUserPreferences,
  upsertCloudAllowance,
  upsertCloudAsset,
  upsertCloudDebt,
  upsertCloudEventBudget,
  upsertCloudGoal,
  upsertCloudShoppingItem,
  upsertCloudSinkingFund,
  upsertCloudStaplePrice,
  upsertCloudTransfer,
  upsertCloudWarranty,
} from './lib/cloudSyncService';
import {
  FamilyExportPackage,
  getSavedCollabSettings,
  saveCollabSettings,
} from './lib/familyCollab';
import {
  fetchGithubSyncStatus,
  getDefaultGithubSyncConfig,
  GithubSyncConfig,
  GithubSyncStatus,
  loadGithubSyncConfig,
  saveGithubSyncConfig,
} from './lib/githubSync';
import {
  CustomCategoriesConfig,
  getSavedCustomCategoriesConfig,
  resolveEffectiveCategories,
  saveCustomCategoriesConfig,
} from './lib/customCategoriesStorage';
import {
  getSavedClosedMonths,
  MonthlyBookCloseRecord,
  reopenClosedMonth,
  saveClosedMonths,
  upsertClosedMonth,
} from './lib/monthlyClosingStorage';
import { markReimburseTagSettled } from './lib/txSpecialFlags';
import {
  buildAutoBillRemindersWaText,
  buildDailyExpenseWaText,
  fetchWaWebStatus,
  getSavedMessagingPrefs,
  getWaAutoDispatchLog,
  saveWaAutoDispatchLog,
  sendWaWebMessage,
} from './lib/messagingHelper';
import {
  ActiveTab,
  AppBrandingConfig,
  AudioEqualizerSettings,
  BannerSettings,
  BillReminder,
  CategoryBudget,
  CloudSyncStatusInfo,
  DebtReceivableItem,
  FamilyAssetItem,
  FamilyChatRoom,
  FamilyCollabSettings,
  FundingSource,
  LayoutMode,
  MemberAllowance,
  MusicTrack,
  RadioStation,
  RecurringRule,
  SavingsGoal,
  ShoppingWishlistItem,
  SinkingFundEnvelope,
  StaplePriceRecord,
  ThemeId,
  TransactionItem,
  TransactionType,
  TransferRecord,
  UserProfile,
  YouTubeItem,
} from './types/finance';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate } from './components/AuthGate';
import { MarketplaceMenuSheet } from './components/MarketplaceMenu';
import { OverviewView } from './components/OverviewView';
import { LedgerView } from './components/LedgerView';
import { FundingSourcesView } from './components/FundingSourcesView';
import { RemindersView, ReminderSubTab } from './components/RemindersView';
import { BudgetsView } from './components/BudgetsView';
import {
  ActiveAudioState,
  DeviceMediaBackgroundState,
  DeviceMediaController,
  MediaView,
} from './components/MediaView';
import { TransactionModal, TransactionPrefill } from './components/TransactionModal';
import { TransferModal } from './components/TransferModal';
import { ImportModal } from './components/ImportModal';
import { FundingSourceModal } from './components/FundingSourceModal';
import { ReminderModal } from './components/ReminderModal';
import { NotificationsModal } from './components/NotificationsModal';
import { QuickCommandModal } from './components/QuickCommandModal';
import { AppTourOverlay } from './components/AppTourOverlay';
import { ConfirmModal } from './components/ConfirmModal';
import { AppearanceModal, AppearanceSectionTab } from './components/AppearanceModal';
import { PinLockScreen, PinSettingsModal } from './components/PinLockModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import {
  MonthlyPdfReportModal,
  MonthlyReportPrintSheet,
} from './components/MonthlyPdfReportModal';
import { FinanceWrappedModal } from './components/FinanceWrappedModal';

const GoalsView = lazy(() =>
  import('./components/GoalsView').then((m) => ({ default: m.GoalsView })),
);
const ReportsView = lazy(() =>
  import('./components/ReportsView').then((m) => ({ default: m.ReportsView })),
);
const GoogleSheetsView = lazy(() =>
  import('./components/GoogleSheetsView').then((m) => ({ default: m.GoogleSheetsView })),
);
const DocumentVaultView = lazy(() =>
  import('./components/DocumentVaultView').then((m) => ({ default: m.DocumentVaultView })),
);
const FamilyCollabView = lazy(() =>
  import('./components/FamilyCollabView').then((m) => ({ default: m.FamilyCollabView })),
);
const FamilyChatView = lazy(() =>
  import('./components/FamilyChatView').then((m) => ({ default: m.FamilyChatView })),
);
const ShoppingWishlistView = lazy(() =>
  import('./components/ShoppingWishlistView').then((m) => ({ default: m.ShoppingWishlistView })),
);
const DebtsView = lazy(() =>
  import('./components/DebtsView').then((m) => ({ default: m.DebtsView })),
);
const AssetsNetWorthView = lazy(() =>
  import('./components/AssetsNetWorthView').then((m) => ({ default: m.AssetsNetWorthView })),
);
const ZakatThrView = lazy(() =>
  import('./components/ZakatThrView').then((m) => ({ default: m.ZakatThrView })),
);
const GuideView = lazy(() =>
  import('./components/GuideView').then((m) => ({ default: m.GuideView })),
);
const ChangelogView = lazy(() =>
  import('./components/ChangelogView').then((m) => ({ default: m.ChangelogView })),
);
const StreakHematView = lazy(() =>
  import('./components/StreakHematView').then((m) => ({ default: m.StreakHematView })),
);
const MealPlannerView = lazy(() =>
  import('./components/MealPlannerView').then((m) => ({ default: m.MealPlannerView })),
);
import {
  mainPageReducedMotionVariants,
  mainPageTransitionVariants,
  NAV_INDICATOR_SPRING,
  PAGE_TRANSITION_SPRING,
} from './lib/motionPresets';

interface NavItemConfig {
  id: ActiveTab;
  label: string;
  mobileLabel: string;
  group: 'finance' | 'utility';
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItemConfig[] = [
  { id: 'overview', label: 'Ringkasan', mobileLabel: 'Ringkas', group: 'finance', icon: LayoutDashboard },
  { id: 'ledger', label: 'Buku Kas', mobileLabel: 'Kas', group: 'finance', icon: BookOpen },
  { id: 'sources', label: 'Sumber Dana', mobileLabel: 'Sumber', group: 'finance', icon: Wallet },
  { id: 'goals', label: 'Target Tabungan', mobileLabel: 'Target', group: 'finance', icon: Target },
  { id: 'reminders', label: 'Pengingat', mobileLabel: 'Tagihan', group: 'finance', icon: BellRing },
  { id: 'budgets', label: 'Anggaran', mobileLabel: 'Budget', group: 'finance', icon: PieChart },
  { id: 'shopping', label: 'Belanja & Wishlist', mobileLabel: 'Belanja', group: 'finance', icon: ShoppingBag },
  { id: 'mealplan', label: 'Menu & Dapur', mobileLabel: 'Dapur', group: 'finance', icon: UtensilsCrossed },
  { id: 'debts', label: 'Hutang & Piutang', mobileLabel: 'Hutang', group: 'finance', icon: HandCoins },
  { id: 'assets', label: 'Aset & Kekayaan', mobileLabel: 'Aset', group: 'finance', icon: Scale },
  { id: 'streak', label: 'Streak Hemat', mobileLabel: 'Streak', group: 'finance', icon: Flame },
  { id: 'reports', label: 'Tren & PDF', mobileLabel: 'Laporan', group: 'finance', icon: BarChart3 },
  { id: 'zakat', label: 'Zakat & THR', mobileLabel: 'Zakat', group: 'finance', icon: Calculator },
  { id: 'sheets', label: 'Google Sheets', mobileLabel: 'Sheets', group: 'finance', icon: FileSpreadsheet },
  { id: 'documents', label: 'Arsip Dokumen', mobileLabel: 'Dokumen', group: 'finance', icon: FolderLock },
  { id: 'collab', label: 'Keluarga & Akun', mobileLabel: 'Keluarga', group: 'utility', icon: Users },
  { id: 'chat', label: 'Obrolan & Catatan', mobileLabel: 'Chat', group: 'utility', icon: MessageCircle },
  { id: 'media', label: 'Musik, Video & Media', mobileLabel: 'Media', group: 'utility', icon: Music },
  { id: 'guide', label: 'Panduan', mobileLabel: 'Panduan', group: 'utility', icon: BookOpenCheck },
  { id: 'changelog', label: 'Log Update', mobileLabel: 'Update', group: 'utility', icon: History },
];

const MOBILE_PRIMARY_TABS: ActiveTab[] = ['overview', 'ledger', 'reminders'];
const TOPNAV_PRIMARY_TABS: ActiveTab[] = [
  'overview',
  'ledger',
  'sources',
  'goals',
  'reminders',
  'budgets',
  'reports',
];
const TOPNAV_MORE_TABS: ActiveTab[] = [
  'shopping',
  'mealplan',
  'streak',
  'debts',
  'assets',
  'zakat',
  'sheets',
  'documents',
  'collab',
  'chat',
  'media',
  'guide',
  'changelog',
];
const TABS_WITHOUT_MONTH_FILTER: ActiveTab[] = [
  'sources',
  'goals',
  'reminders',
  'shopping',
  'mealplan',
  'debts',
  'assets',
  'zakat',
  'documents',
  'collab',
  'chat',
  'media',
  'guide',
  'changelog',
];

function FinanceWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [runtimeError, setRuntimeError] = useState<Error | null>(null);

  const [theme, setTheme] = useState<ThemeId>(() => getSavedTheme());
  const [layout, setLayout] = useState<LayoutMode>(() => getSavedLayout());
  const [simpleMode, setSimpleMode] = useState<boolean>(() => getSavedSimpleMode());
  const [branding, setBranding] = useState<AppBrandingConfig>(() => getSavedBranding());
  const [bannerSettings, setBannerSettings] = useState<BannerSettings>(() =>
    getSavedBannerSettings(),
  );
  const [appearanceModalOpen, setAppearanceModalOpen] = useState(false);
  const [appearanceInitialSection, setAppearanceInitialSection] =
    useState<AppearanceSectionTab>('appearance');

  const handleToggleSimpleMode = useCallback((enabled: boolean) => {
    setSimpleMode(enabled);
    saveSimpleMode(enabled);
  }, []);

  const shouldReduceMotion = Boolean(useReducedMotion());
  const [{ tab: activeTab, direction: tabDirection }, setTabState] = useState<{
    tab: ActiveTab;
    direction: 1 | -1;
  }>({ tab: 'overview', direction: 1 });
  const activeTabRef = useRef<ActiveTab>('overview');
  activeTabRef.current = activeTab;

  const setActiveTab = useCallback(
    (nextTab: ActiveTab) => {
      setTabState((prev) => {
        if (prev.tab === nextTab) return prev;
        const prevIdx = NAV_ITEMS.findIndex((item) => item.id === prev.tab);
        const nextIdx = NAV_ITEMS.findIndex((item) => item.id === nextTab);
        const direction: 1 | -1 =
          prevIdx === -1 || nextIdx === -1 || nextIdx >= prevIdx ? 1 : -1;
        return { tab: nextTab, direction };
      });
      if (typeof window !== 'undefined' && window.scrollY > 40) {
        window.scrollTo({
          top: 0,
          behavior: shouldReduceMotion ? 'auto' : 'smooth',
        });
      }
    },
    [shouldReduceMotion],
  );
  const [mediaVisible, setMediaVisible] = useState(false);
  const [reminderInitialSubTab, setReminderInitialSubTab] = useState<ReminderSubTab>('list');
  const [goalInitialViewMode, setGoalInitialViewMode] = useState<'goals' | 'sinking' | 'simulators'>('goals');
  const [goalInitialSimKind, setGoalInitialSimKind] = useState<'education' | 'emergency' | 'retirement' | 'loan'>('education');
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [desktopMoreOpen, setDesktopMoreOpen] = useState(false);
  const desktopMoreRef = useRef<HTMLDivElement | null>(null);
  const [monthKey, setMonthKey] = useState<string>(getCurrentMonthKey());
  const [ledgerCategoryFilter, setLedgerCategoryFilter] = useState<string>('all');

  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [fundingSources, setFundingSources] = useState<FundingSource[]>([]);
  const [budgets, setBudgets] = useState<CategoryBudget[]>([]);
  const [reminders, setReminders] = useState<BillReminder[]>([]);
  const [chatRooms, setChatRooms] = useState<FamilyChatRoom[]>([]);
  const [selectedChatRoomId, setSelectedChatRoomId] = useState<string>('');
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
  const [cachedDocAlerts, setCachedDocAlerts] = useState<CachedDocumentExpiryAlert[]>([]);
  const [lowBalanceThresholds, setLowBalanceThresholdsState] = useState<LowBalanceThresholdMap>({});

  // Persistent Media Player state (Music, Radio & YouTube)
  const [customTracks, setCustomTracks] = useState<MusicTrack[]>(() => getCustomMusicTracks());
  const [customStations, setCustomStations] = useState<RadioStation[]>(() =>
    getCustomRadioStations(),
  );
  const [customYoutubeItems, setCustomYoutubeItems] = useState<YouTubeItem[]>(() =>
    getCustomYouTubeItems(),
  );

  const allMusicTracks = useMemo(
    () => [...customTracks, ...BUILTIN_MUSIC_TRACKS],
    [customTracks],
  );
  const allRadioStations = useMemo(
    () => [...BUILTIN_RADIO_STATIONS, ...customStations],
    [customStations],
  );
  const allYoutubeItems = useMemo(
    () => [...customYoutubeItems, ...BUILTIN_YOUTUBE_ITEMS],
    [customYoutubeItems],
  );
  const [activeYoutubeId, setActiveYoutubeId] = useState<string>(
    () => allYoutubeItems[0]?.videoId || 'jfKfPfyJRdk',
  );

  const [audioState, setAudioState] = useState<ActiveAudioState>({
    sourceKind: null,
    track: null,
    station: null,
    isPlaying: false,
    buffering: false,
    error: null,
    volume: 0.65,
    muted: false,
    elapsedSec: 0,
  });

  const ambientEngineRef = useRef<AmbientSoundEngine | null>(null);
  const htmlAudioRef = useRef<HTMLAudioElement | null>(null);
  const [eqSettings, setEqSettings] = useState<AudioEqualizerSettings>(() =>
    loadEqualizerSettings(),
  );
  const [sleepTimerEndAt, setSleepTimerEndAt] = useState<number | null>(null);
  const [sleepTimerDurationMin, setSleepTimerDurationMin] = useState<number | null>(null);
  const [sleepTimerRemainingSec, setSleepTimerRemainingSec] = useState(0);
  const [sleepTimerFinishedNotice, setSleepTimerFinishedNotice] = useState(false);
  const [sleepStopSignal, setSleepStopSignal] = useState(0);
  const stopAudioRef = useRef<() => void>(() => {});
  const [hasMountedMedia, setHasMountedMedia] = useState(() => activeTab === 'media');
  const [deviceMediaState, setDeviceMediaState] = useState<DeviceMediaBackgroundState>({
    isPlaying: false,
    activeTitle: null,
    activeKind: null,
    count: 0,
  });
  const [deviceMediaHasSession, setDeviceMediaHasSession] = useState(false);
  const deviceMediaCtrlRef = useRef<DeviceMediaController | null>(null);
  const handleRegisterDeviceMediaController = useCallback(
    (ctrl: DeviceMediaController | null) => {
      deviceMediaCtrlRef.current = ctrl;
    },
    [],
  );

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
  const [undoDeleteToast, setUndoDeleteToast] = useState<{
    backup: TransactionInput;
    label: string;
    amount: number;
    token: number;
  } | null>(null);
  const [undoDeleteBusy, setUndoDeleteBusy] = useState(false);
  const undoDeleteTimerRef = useRef<number | null>(null);
  const [deletingBatchTxs, setDeletingBatchTxs] = useState<TransactionItem[]>([]);
  const [deletingSource, setDeletingSource] = useState<FundingSource | null>(null);
  const [deletingReminder, setDeletingReminder] = useState<BillReminder | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [confirmSignOutOpen, setConfirmSignOutOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importInitialTab, setImportInitialTab] = useState<'csv' | 'marketplace'>('csv');
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [transfers, setTransfers] = useState<TransferRecord[]>([]);
  const [shoppingItems, setShoppingItems] = useState<ShoppingWishlistItem[]>([]);
  const [debts, setDebts] = useState<DebtReceivableItem[]>([]);
  const [assets, setAssets] = useState<FamilyAssetItem[]>([]);
  const [eventPlans, setEventPlans] = useState<EventBudgetPlan[]>([]);
  const [warranties, setWarranties] = useState<WarrantyTaxItem[]>([]);
  const [fxRates, setFxRates] = useState<CurrencyRatesToIdr>(() => getDefaultCurrencyRates());
  const [sinkingFunds, setSinkingFunds] = useState<SinkingFundEnvelope[]>([]);
  const [allowances, setAllowances] = useState<MemberAllowance[]>([]);
  const [staplePrices, setStaplePrices] = useState<StaplePriceRecord[]>([]);
  const [recurringRules, setRecurringRules] = useState<RecurringRule[]>([]);
  const [autoPostNotice, setAutoPostNotice] = useState<{ count: number; titles: string[] } | null>(null);
  const autoPostedSessionRef = useRef<Set<string>>(new Set());
  const [wrappedModalOpen, setWrappedModalOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [tourSeen, setTourSeen] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('apdb_app_tour_seen_v1') === '1';
    } catch {
      return false;
    }
  });
  const [waAutoNotice, setWaAutoNotice] = useState<string | null>(null);
  const waAutoDispatchBusyRef = useRef(false);
  const [goldPricePerGram, setGoldPricePerGram] = useState<number>(1_550_000);
  const [purchasingShoppingId, setPurchasingShoppingId] = useState<string | null>(null);
  const [pdfReportModalOpen, setPdfReportModalOpen] = useState(false);
  const [pdfSignatureSettings, setPdfSignatureSettings] = useState<PdfReportSignatureSettings>(
    () => loadPdfSignatureSettings(),
  );
  const [collabSettings, setCollabSettings] = useState<FamilyCollabSettings>(() =>
    getSavedCollabSettings('default'),
  );
  const [customCategoriesConfig, setCustomCategoriesConfig] = useState<CustomCategoriesConfig>({
    customCategories: [],
    hiddenBuiltins: [],
  });
  const [closedMonths, setClosedMonths] = useState<MonthlyBookCloseRecord[]>([]);
  const [cloudSyncNeedsRulesDeploy, setCloudSyncNeedsRulesDeploy] = useState(false);
  const [isNetworkOnline, setIsNetworkOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [cloudSyncMeta, setCloudSyncMeta] = useState<{
    lastSyncedAt: number | null;
    pendingWrites: boolean;
    fromCache: boolean;
  }>({
    lastSyncedAt: null,
    pendingWrites: false,
    fromCache: false,
  });
  const knownCloudIdsRef = useRef<Record<string, Set<string>>>({});
  const latestPrefsRef = useRef<{
    goldPricePerGram: number;
    fxRates: CurrencyRatesToIdr;
    collabSettings: FamilyCollabSettings;
  }>({
    goldPricePerGram: 1_550_000,
    fxRates: getDefaultCurrencyRates(),
    collabSettings: getSavedCollabSettings('default'),
  });
  const [privacyMasked, setPrivacyMasked] = useState(false);
  const [hasPinConfigured, setHasPinConfigured] = useState(false);
  const [isAppLocked, setIsAppLocked] = useState(false);
  const [pinSettingsOpen, setPinSettingsOpen] = useState(false);
  const [autoLockMinutes, setAutoLockMinutes] = useState<AutoLockMinutes>(5);
  const [maskOnBlur, setMaskOnBlur] = useState(true);
  const [securityLogs, setSecurityLogs] = useState<SecurityEventLog[]>([]);
  const [githubConfig, setGithubConfig] = useState<GithubSyncConfig>(() =>
    getDefaultGithubSyncConfig(),
  );
  const [githubStatus, setGithubStatus] = useState<GithubSyncStatus | null>(null);
  const [githubChecking, setGithubChecking] = useState(false);
  const [githubError, setGithubError] = useState<string | null>(null);
  const lastGithubCheckAtRef = useRef(0);
  const githubConfigRef = useRef(githubConfig);

  useEffect(() => {
    githubConfigRef.current = githubConfig;
  }, [githubConfig]);

  useEffect(() => {
    applyThemeToDocument(theme);
    saveThemePreference(theme);
  }, [theme]);

  useEffect(() => {
    saveLayoutPreference(layout);
  }, [layout]);

  useEffect(() => {
    saveBrandingPreference(branding);
    document.title = `${branding.appName} — ${branding.appSubtitle}`;
  }, [branding]);

  useEffect(() => {
    saveBannerSettings(bannerSettings);
  }, [bannerSettings]);

  useEffect(() => {
    if (!desktopMoreOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (desktopMoreRef.current && !desktopMoreRef.current.contains(e.target as Node)) {
        setDesktopMoreOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') setDesktopMoreOpen(false);
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [desktopMoreOpen]);

  useEffect(() => {
    const handleCommandShortcut = (event: KeyboardEvent) => {
      if (isAppLocked) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleCommandShortcut);
    return () => window.removeEventListener('keydown', handleCommandShortcut);
  }, [isAppLocked]);

  // Clean up audio engines on unmount
  useEffect(() => {
    return () => {
      ambientEngineRef.current?.stop();
      if (htmlAudioRef.current) {
        htmlAudioRef.current.pause();
        htmlAudioRef.current.src = '';
      }
    };
  }, []);

  // Track elapsed playing seconds
  useEffect(() => {
    if (!audioState.isPlaying) return;
    const timer = window.setInterval(() => {
      setAudioState((prev) => (prev.isPlaying ? { ...prev, elapsedSec: prev.elapsedSec + 1 } : prev));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [audioState.isPlaying]);

  // Sync volume & mute to both ambient synthesizer and HTMLAudioElement
  useEffect(() => {
    ambientEngineRef.current?.setVolume(audioState.volume, audioState.muted);
    if (htmlAudioRef.current) {
      htmlAudioRef.current.volume = audioState.muted ? 0 : audioState.volume;
    }
  }, [audioState.volume, audioState.muted]);

  // Persist equalizer preferences & apply immediately to AmbientSoundEngine
  useEffect(() => {
    saveEqualizerSettings(eqSettings);
    ambientEngineRef.current?.setEqualizer(eqSettings);
  }, [eqSettings]);

  useEffect(() => {
    if (activeTab === 'media') {
      setHasMountedMedia(true);
      const timer = window.setTimeout(
        () => {
          if (activeTabRef.current === 'media') {
            setMediaVisible(true);
          }
        },
        shouldReduceMotion ? 0 : 170,
      );
      return () => window.clearTimeout(timer);
    }
    setMediaVisible(false);
    return undefined;
  }, [activeTab, shouldReduceMotion]);

  useEffect(() => {
    if (deviceMediaState.isPlaying) {
      setDeviceMediaHasSession(true);
    } else if (deviceMediaState.count === 0) {
      setDeviceMediaHasSession(false);
    }
  }, [deviceMediaState.isPlaying, deviceMediaState.count]);

  // Global Sleep Timer countdown — stops Music, Radio, and Device Player automatically on expiry
  useEffect(() => {
    if (!sleepTimerEndAt) {
      setSleepTimerRemainingSec(0);
      return;
    }

    const tick = () => {
      const diffSec = Math.ceil((sleepTimerEndAt - Date.now()) / 1000);
      if (diffSec <= 0) {
        setSleepTimerEndAt(null);
        setSleepTimerDurationMin(null);
        setSleepTimerRemainingSec(0);
        setSleepTimerFinishedNotice(true);
        setSleepStopSignal((n) => n + 1);
        stopAudioRef.current();
      } else {
        setSleepTimerRemainingSec(diffSec);
      }
    };

    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [sleepTimerEndAt]);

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
    latestPrefsRef.current = { goldPricePerGram, fxRates, collabSettings };
  }, [goldPricePerGram, fxRates, collabSettings]);

  useEffect(() => {
    knownCloudIdsRef.current = {};
    setCloudSyncNeedsRulesDeploy(false);
    if (!uid) {
      setGoals([]);
      setTransfers([]);
      setShoppingItems([]);
      setDebts([]);
      setAssets([]);
      setEventPlans([]);
      setWarranties([]);
      setFxRates(getDefaultCurrencyRates());
      setSinkingFunds([]);
      setAllowances([]);
      setStaplePrices([]);
      setRecurringRules([]);
      setAutoPostNotice(null);
      autoPostedSessionRef.current.clear();
      setGoldPricePerGram(1_550_000);
      setCollabSettings(getSavedCollabSettings('default'));
      setCustomCategoriesConfig({ customCategories: [], hiddenBuiltins: [] });
      setClosedMonths([]);
      setPrivacyMasked(false);
      setPrivacyMaskEnabled(false);
      setHasPinConfigured(false);
      setIsAppLocked(false);
      setAutoLockMinutes(5);
      setMaskOnBlur(true);
      setSecurityLogs([]);
      setChatRooms([]);
      setSelectedChatRoomId('');
      return;
    }
    setGoals(getSavedGoals(uid));
    setTransfers(getSavedTransfers(uid));
    setShoppingItems(getSavedShoppingItems(uid));
    setDebts(getSavedDebts(uid));
    setAssets(getSavedAssets(uid));
    setEventPlans(getSavedEventBudgets(uid));
    setWarranties(getSavedWarrantyItems(uid));
    setFxRates(getSavedCurrencyRates(uid));
    setSinkingFunds(getSavedSinkingFunds(uid));
    setAllowances(getSavedAllowances(uid));
    setStaplePrices(getSavedStaplePrices(uid));
    setRecurringRules(getSavedRecurringRules(uid));
    setGoldPricePerGram(getSavedGoldPricePerGram(uid));
    setCollabSettings(getSavedCollabSettings(uid));
    setCustomCategoriesConfig(getSavedCustomCategoriesConfig(uid));
    setClosedMonths(getSavedClosedMonths(uid));

    const masked = getSavedPrivacyMasked(uid);
    setPrivacyMasked(masked);
    setPrivacyMaskEnabled(masked);
    const pinExists = hasSavedPin(uid);
    setHasPinConfigured(pinExists);
    setIsAppLocked(pinExists && !isSessionUnlocked(uid));
    setAutoLockMinutes(getAutoLockMinutes(uid));
    setMaskOnBlur(getMaskOnBlur(uid));
    setSecurityLogs(getSecurityLog(uid));
    setGithubConfig(loadGithubSyncConfig(uid));
    setGithubStatus(null);
    setGithubError(null);
  }, [uid]);

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    const applyPulledModules = () => {
      if (cancelled) return;
      setRecurringRules(getSavedRecurringRules(uid));
      setCustomCategoriesConfig(getSavedCustomCategoriesConfig(uid));
      setClosedMonths(getSavedClosedMonths(uid));
    };

    const detachAutoSync = attachLocalModulesAutoCloudSync(uid, (result) => {
      if (result.pulledCount > 0) applyPulledModules();
    });

    void syncAllLocalModulesWithCloud(uid).then((result) => {
      if (cancelled || result.pulledCount === 0) return;
      applyPulledModules();
    });

    return () => {
      cancelled = true;
      detachAutoSync();
    };
  }, [uid]);

  async function runGithubSyncCheck(overrideConfig?: GithubSyncConfig) {
    const cfg = overrideConfig ?? githubConfigRef.current;
    if (!uid || !cfg.owner || !cfg.repo) return;
    lastGithubCheckAtRef.current = Date.now();
    setGithubChecking(true);
    setGithubError(null);
    try {
      const status = await fetchGithubSyncStatus({
        owner: cfg.owner,
        repo: cfg.repo,
        branch: cfg.branch,
        sinceSha: cfg.syncedSha || undefined,
      });
      setGithubStatus(status);
      if (!cfg.syncedSha && status.headSha) {
        const seeded: GithubSyncConfig = {
          ...cfg,
          branch: status.branch || cfg.branch,
          syncedSha: status.headSha,
          syncedAt: new Date().toISOString(),
        };
        setGithubConfig(seeded);
        saveGithubSyncConfig(uid, seeded);
      }
    } catch (err) {
      setGithubError(
        err instanceof Error ? err.message : 'Gagal memeriksa pembaruan GitHub.',
      );
    } finally {
      setGithubChecking(false);
    }
  }

  function handleUpdateGithubConfig(next: GithubSyncConfig, triggerCheck = false) {
    setGithubConfig(next);
    if (uid) {
      saveGithubSyncConfig(uid, next);
    }
    if (triggerCheck) {
      void runGithubSyncCheck(next);
    }
  }

  function handleMarkGithubSynced(sha?: string) {
    const targetSha = sha || githubStatus?.headSha || githubConfig.syncedSha;
    if (!targetSha) return;
    const next: GithubSyncConfig = {
      ...githubConfig,
      syncedSha: targetSha,
      syncedAt: new Date().toISOString(),
    };
    setGithubConfig(next);
    if (uid) {
      saveGithubSyncConfig(uid, next);
    }
  }

  useEffect(() => {
    if (!authReady || !uid || !githubConfig.owner || !githubConfig.repo) return;
    void runGithubSyncCheck(githubConfig);
    if (!githubConfig.autoSync) return;

    const intervalMs = githubConfig.intervalSeconds * 1000;
    const timer = window.setInterval(() => {
      void runGithubSyncCheck();
    }, intervalMs);

    const handleFocus = () => {
      if (Date.now() - lastGithubCheckAtRef.current >= 15_000) {
        void runGithubSyncCheck();
      }
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', handleFocus);
    };
  }, [
    authReady,
    uid,
    githubConfig.owner,
    githubConfig.repo,
    githubConfig.branch,
    githubConfig.autoSync,
    githubConfig.intervalSeconds,
  ]);

  const hasPendingGithubUpdate = Boolean(
    githubStatus?.headSha &&
      githubConfig.syncedSha &&
      githubStatus.headSha !== githubConfig.syncedSha,
  );
  const pendingGithubCommitCount = hasPendingGithubUpdate
    ? githubStatus?.comparison?.aheadBy && githubStatus.comparison.aheadBy > 0
      ? githubStatus.comparison.aheadBy
      : 1
    : 0;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => setIsNetworkOnline(true);
    const handleOffline = () => setIsNetworkOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const cloudSyncStatus = useMemo<CloudSyncStatusInfo>(() => {
    if (!isNetworkOnline) {
      return {
        state: 'offline',
        lastSyncedAt: cloudSyncMeta.lastSyncedAt,
        pendingWrites: cloudSyncMeta.pendingWrites,
        fromCache: cloudSyncMeta.fromCache,
      };
    }
    if (cloudSyncNeedsRulesDeploy) {
      return {
        state: 'attention',
        lastSyncedAt: cloudSyncMeta.lastSyncedAt,
        pendingWrites: cloudSyncMeta.pendingWrites,
        fromCache: cloudSyncMeta.fromCache,
      };
    }
    if (dataLoading || cloudSyncMeta.pendingWrites) {
      return {
        state: 'syncing',
        lastSyncedAt: cloudSyncMeta.lastSyncedAt,
        pendingWrites: cloudSyncMeta.pendingWrites,
        fromCache: cloudSyncMeta.fromCache,
      };
    }
    if (cloudSyncMeta.fromCache) {
      return {
        state: 'cache',
        lastSyncedAt: cloudSyncMeta.lastSyncedAt,
        pendingWrites: cloudSyncMeta.pendingWrites,
        fromCache: cloudSyncMeta.fromCache,
      };
    }
    return {
      state: 'synced',
      lastSyncedAt: cloudSyncMeta.lastSyncedAt,
      pendingWrites: false,
      fromCache: false,
    };
  }, [cloudSyncMeta, cloudSyncNeedsRulesDeploy, dataLoading, isNetworkOnline]);

  useEffect(() => {
    if (!authReady || !uid) return;
    setDataLoading(true);

    const loadedFlags = { tx: false, src: false, bdg: false, rem: false };
    const syncFlags = {
      tx: { pending: false, cache: false },
      src: { pending: false, cache: false },
      bdg: { pending: false, cache: false },
      rem: { pending: false, cache: false },
    };

    const markLoaded = (
      key: 'tx' | 'src' | 'bdg' | 'rem',
      meta: { hasPendingWrites: boolean; fromCache: boolean },
    ) => {
      loadedFlags[key] = true;
      syncFlags[key] = {
        pending: meta.hasPendingWrites,
        cache: meta.fromCache,
      };
      const allReady = loadedFlags.tx && loadedFlags.src && loadedFlags.bdg && loadedFlags.rem;
      if (allReady) {
        setDataLoading(false);
      }
      const pendingWrites =
        syncFlags.tx.pending ||
        syncFlags.src.pending ||
        syncFlags.bdg.pending ||
        syncFlags.rem.pending;
      const fromCache =
        syncFlags.tx.cache ||
        syncFlags.src.cache ||
        syncFlags.bdg.cache ||
        syncFlags.rem.cache;
      setCloudSyncMeta((prev) => ({
        lastSyncedAt:
          allReady && !pendingWrites && !fromCache ? Date.now() : prev.lastSyncedAt,
        pendingWrites,
        fromCache,
      }));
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
      { includeMetadataChanges: true },
      (snap) => {
        const items: TransactionItem[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TransactionItem, 'id'>),
        }));
        setTransactions(items);
        markLoaded('tx', snap.metadata);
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
      { includeMetadataChanges: true },
      (snap) => {
        const items: FundingSource[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FundingSource, 'id'>),
        }));
        setFundingSources(items);
        markLoaded('src', snap.metadata);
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
      { includeMetadataChanges: true },
      (snap) => {
        const items: CategoryBudget[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CategoryBudget, 'id'>),
        }));
        setBudgets(items);
        markLoaded('bdg', snap.metadata);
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
      { includeMetadataChanges: true },
      (snap) => {
        const items: BillReminder[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<BillReminder, 'id'>),
        }));
        setReminders(items);
        markLoaded('rem', snap.metadata);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'billReminders');
        } catch (err) {
          setRuntimeError(err instanceof Error ? err : new Error(String(err)));
        }
      },
    );

    const roomsQuery = query(
      collection(db, 'familyRooms'),
      where('memberUids', 'array-contains', uid),
      limit(25),
    );
    const unsubChatRooms = onSnapshot(
      roomsQuery,
      (snap) => {
        const items: FamilyChatRoom[] = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<FamilyChatRoom, 'id'>),
          }))
          .sort((a, b) => {
            const ta = a.updatedAt?.toMillis?.() ?? 0;
            const tb = b.updatedAt?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setChatRooms(items);
      },
      (error) => {
        const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
        if (msg.includes('permission-denied') || msg.includes('missing or insufficient permissions')) {
          setCloudSyncNeedsRulesDeploy(true);
          return;
        }
        console.warn('familyRooms listener warning:', error);
      },
    );

    return () => {
      unsubProfile();
      unsubTx();
      unsubSrc();
      unsubBdg();
      unsubRem();
      unsubChatRooms();
    };
  }, [authReady, uid]);

  // Cross-device cloud sync listeners for auxiliary family modules + preferences
  useEffect(() => {
    if (!authReady || !uid) return;

    const isPermErr = (err: unknown) => {
      const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
      return msg.includes('permission-denied') || msg.includes('missing or insufficient permissions');
    };

    const handleAuxError = (colName: string, err: unknown) => {
      if (isPermErr(err)) {
        setCloudSyncNeedsRulesDeploy(true);
        return;
      }
      console.warn(`Cloud sync listener warning [${colName}]:`, err);
    };

    const subscribeAux = <T extends { id: string }>(
      colName: string,
      mapDoc: (id: string, data: Record<string, unknown>) => T,
      getLocal: () => T[],
      saveLocal: (items: T[]) => void,
      setState: (items: T[]) => void,
      migrateBuilder: (item: T) => Record<string, unknown>,
    ) => {
      const q = query(collection(db, colName), where('ownerId', '==', uid), limit(100));
      return onSnapshot(
        q,
        (snap) => {
          knownCloudIdsRef.current[colName] = new Set(snap.docs.map((d) => d.id));
          if (snap.empty) {
            const local = getLocal();
            if (local.length > 0) {
              void migrateCollectionToCloudBatch(uid, colName, local, migrateBuilder).catch((err) => {
                if (isPermErr(err)) setCloudSyncNeedsRulesDeploy(true);
              });
            }
            return;
          }
          const items = snap.docs.map((d) =>
            mapDoc(d.id, d.data() as Record<string, unknown>),
          );
          setState(items);
          saveLocal(items);
        },
        (error) => handleAuxError(colName, error),
      );
    };

    const unsubPrefs = onSnapshot(
      doc(db, 'userPreferences', uid),
      (snap) => {
        if (!snap.exists()) {
          const initGold = getSavedGoldPricePerGram(uid);
          const initRates = getSavedCurrencyRates(uid);
          const initCollab = getSavedCollabSettings(uid);
          void saveCloudUserPreferences(uid, {
            goldPricePerGram: initGold,
            fxRates: initRates,
            collabSettings: initCollab,
          }).catch((err) => {
            if (isPermErr(err)) setCloudSyncNeedsRulesDeploy(true);
          });
          return;
        }
        const data = snap.data() as Record<string, unknown>;
        if (typeof data.goldPricePerGram === 'number' && data.goldPricePerGram >= 100_000) {
          setGoldPricePerGram(data.goldPricePerGram);
          saveGoldPricePerGram(uid, data.goldPricePerGram);
        }
        if (data.fxRates && typeof data.fxRates === 'object') {
          const mergedRates = {
            ...getDefaultCurrencyRates(),
            ...(data.fxRates as Partial<CurrencyRatesToIdr>),
          };
          setFxRates(mergedRates);
          saveCurrencyRates(uid, mergedRates);
        }
        if (Array.isArray(data.collabMembers)) {
          const nextCollab: FamilyCollabSettings = {
            familyCode:
              typeof data.familyCode === 'string' && data.familyCode
                ? data.familyCode
                : getSavedCollabSettings(uid).familyCode,
            sharedOwnerUid: typeof data.sharedOwnerUid === 'string' ? data.sharedOwnerUid : '',
            members: data.collabMembers as FamilyCollabSettings['members'],
          };
          setCollabSettings(nextCollab);
          saveCollabSettings(uid, nextCollab);
        }
      },
      (error) => handleAuxError('userPreferences', error),
    );

    const unsubGoals = subscribeAux<SavingsGoal>(
      'familyGoals',
      (id, d) => ({
        id,
        title: String(d.title || 'Target Tabungan'),
        category: (d.category as SavingsGoal['category']) || 'Lainnya',
        targetAmount: Number(d.targetAmount) || 0,
        savedAmount: Number(d.savedAmount) || 0,
        targetDate: String(d.targetDate || ''),
        linkedSourceId: String(d.linkedSourceId || ''),
        notes: String(d.notes || ''),
        createdAt: String(d.createdAtStr || getTodayDateString()),
      }),
      () => getSavedGoals(uid),
      (items) => saveGoals(uid, items),
      setGoals,
      cloudMigrationBuilders.goal,
    );

    const unsubDebts = subscribeAux<DebtReceivableItem>(
      'familyDebts',
      (id, d) => ({
        id,
        kind: d.kind === 'receivable' ? 'receivable' : 'debt',
        counterparty: String(d.counterparty || ''),
        title: String(d.title || ''),
        totalAmount: Number(d.totalAmount) || 0,
        paidAmount: Number(d.paidAmount) || 0,
        dueDate: String(d.dueDate || ''),
        notes: String(d.notes || ''),
        payments: Array.isArray(d.payments) ? (d.payments as DebtReceivableItem['payments']) : [],
        createdAt: String(d.createdAtStr || getTodayDateString()),
      }),
      () => getSavedDebts(uid),
      (items) => saveDebts(uid, items),
      setDebts,
      cloudMigrationBuilders.debt,
    );

    const unsubShopping = subscribeAux<ShoppingWishlistItem>(
      'familyShopping',
      (id, d) => ({
        id,
        title: String(d.title || ''),
        category: String(d.category || 'Keperluan Rumah Tangga'),
        estimatedPrice: Number(d.estimatedPrice) || 0,
        actualPrice:
          typeof d.actualPrice === 'number' ? d.actualPrice : Number(d.estimatedPrice) || 0,
        quantity: Number(d.quantity) || 1,
        priority:
          d.priority === 'Bulanan' || d.priority === 'Wishlist' ? d.priority : 'Penting',
        checked: Boolean(d.checked),
        inCart: Boolean(d.inCart),
        notes: String(d.notes || ''),
        createdAt: String(d.createdAtStr || getTodayDateString()),
      }),
      () => getSavedShoppingItems(uid),
      (items) => saveShoppingItems(uid, items),
      setShoppingItems,
      cloudMigrationBuilders.shopping,
    );

    const unsubAssets = subscribeAux<FamilyAssetItem>(
      'familyAssets',
      (id, d) => ({
        id,
        name: String(d.name || ''),
        category: (d.category as FamilyAssetItem['category']) || 'Deposito & Lainnya',
        estimatedValue: Number(d.estimatedValue) || 0,
        goldGrams: typeof d.goldGrams === 'number' && d.goldGrams > 0 ? d.goldGrams : undefined,
        notes: String(d.notes || ''),
        updatedAt: String(d.updatedAtStr || getTodayDateString()),
      }),
      () => getSavedAssets(uid),
      (items) => saveAssets(uid, items),
      setAssets,
      cloudMigrationBuilders.asset,
    );

    const unsubTransfers = subscribeAux<TransferRecord>(
      'familyTransfers',
      (id, d) => ({
        id,
        fromSourceId: String(d.fromSourceId || ''),
        fromSourceName: String(d.fromSourceName || ''),
        toSourceId: String(d.toSourceId || ''),
        toSourceName: String(d.toSourceName || ''),
        amount: Number(d.amount) || 0,
        transferDate: String(d.transferDate || getTodayDateString()),
        memberName: String(d.memberName || 'Bersama'),
        notes: String(d.notes || ''),
        createdAt: String(d.createdAtStr || new Date().toISOString()),
      }),
      () => getSavedTransfers(uid),
      (items) => saveTransfers(uid, items),
      setTransfers,
      cloudMigrationBuilders.transfer,
    );

    const unsubEvents = subscribeAux<EventBudgetPlan>(
      'familyEventBudgets',
      (id, d) => ({
        id,
        title: String(d.title || ''),
        category: (d.category as EventBudgetPlan['category']) || 'Lainnya',
        eventDate: String(d.eventDate || ''),
        targetBudget: Number(d.targetBudget) || 0,
        notes: String(d.notes || ''),
        items: Array.isArray(d.items) ? (d.items as EventBudgetPlan['items']) : [],
        createdAt: String(d.createdAtStr || new Date().toISOString()),
      }),
      () => getSavedEventBudgets(uid),
      (items) => saveEventBudgets(uid, items),
      setEventPlans,
      cloudMigrationBuilders.eventBudget,
    );

    const unsubWarranties = subscribeAux<WarrantyTaxItem>(
      'familyWarranties',
      (id, d) => ({
        id,
        name: String(d.name || ''),
        category: (d.category as WarrantyTaxItem['category']) || 'Pajak & STNK',
        referenceNumber: String(d.referenceNumber || ''),
        expiryDate: String(d.expiryDate || getTodayDateString()),
        estimatedCost: Number(d.estimatedCost) || 0,
        notes: String(d.notes || ''),
        updatedAt: String(d.updatedAtStr || getTodayDateString()),
      }),
      () => getSavedWarrantyItems(uid),
      (items) => saveWarrantyItems(uid, items),
      setWarranties,
      cloudMigrationBuilders.warranty,
    );

    const unsubSinking = subscribeAux<SinkingFundEnvelope>(
      'familySinkingFunds',
      (id, d) => ({
        id,
        title: String(d.title || ''),
        category: (d.category as SinkingFundEnvelope['category']) || 'Lainnya',
        targetAmount: Number(d.targetAmount) || 0,
        savedAmount: Number(d.savedAmount) || 0,
        monthlyAllocation: Number(d.monthlyAllocation) || 0,
        targetMonth: String(d.targetMonth || ''),
        lastContributedMonth: String(d.lastContributedMonth || ''),
        notes: String(d.notes || ''),
        createdAt: String(d.createdAtStr || getTodayDateString()),
      }),
      () => getSavedSinkingFunds(uid),
      (items) => saveSinkingFunds(uid, items),
      setSinkingFunds,
      cloudMigrationBuilders.sinkingFund,
    );

    const unsubAllowances = subscribeAux<MemberAllowance>(
      'familyAllowances',
      (id, d) => ({
        id,
        memberName: String(d.memberName || 'Anggota'),
        weeklyLimit: Number(d.weeklyLimit) || 0,
        notes: String(d.notes || ''),
        updatedAt: String(d.updatedAtStr || getTodayDateString()),
      }),
      () => getSavedAllowances(uid),
      (items) => saveAllowances(uid, items),
      setAllowances,
      cloudMigrationBuilders.allowance,
    );

    const unsubStaples = subscribeAux<StaplePriceRecord>(
      'familyStaplePrices',
      (id, d) => ({
        id,
        itemName: String(d.itemName || ''),
        unitLabel: String(d.unitLabel || 'per pcs'),
        price: Number(d.price) || 0,
        storeName: String(d.storeName || ''),
        recordedDate: String(d.recordedDate || getTodayDateString()),
        notes: String(d.notes || ''),
      }),
      () => getSavedStaplePrices(uid),
      (items) => saveStaplePrices(uid, items),
      setStaplePrices,
      cloudMigrationBuilders.staplePrice,
    );

    return () => {
      unsubPrefs();
      unsubGoals();
      unsubDebts();
      unsubShopping();
      unsubAssets();
      unsubTransfers();
      unsubEvents();
      unsubWarranties();
      unsubSinking();
      unsubAllowances();
      unsubStaples();
    };
  }, [authReady, uid]);

  useEffect(() => {
    if (!uid) {
      setCachedDocAlerts([]);
      setLowBalanceThresholdsState({});
      return;
    }
    setCachedDocAlerts(loadCachedDocumentExpiryAlerts(uid));
    setLowBalanceThresholdsState(getLowBalanceThresholds(uid));
  }, [uid]);

  useEffect(() => {
    return () => {
      if (undoDeleteTimerRef.current !== null) {
        window.clearTimeout(undoDeleteTimerRef.current);
      }
    };
  }, []);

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
        transfers,
        lowBalanceThresholds,
        expiringDocuments: cachedDocAlerts,
      }),
    [reminders, budgets, transactions, fundingSources, transfers, lowBalanceThresholds, cachedDocAlerts],
  );

  const activeNotifications = useMemo(
    () => liveNotifications.filter((n) => !dismissedIds.includes(n.id)),
    [liveNotifications, dismissedIds],
  );

  const memberOptions = useMemo(() => {
    const names = collabSettings.members.map((m) => m.name).filter(Boolean);
    return names.length > 0 ? names : ['Ayah', 'Ibu', 'Bersama'];
  }, [collabSettings.members]);

  const monthIncomeTotal = useMemo(
    () => monthTransactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0),
    [monthTransactions],
  );

  const totalCurrentBalance = useMemo(() => {
    const srcSum = fundingSources.reduce(
      (sum, s) => sum + computeFundingSourceStats(s, transactions, transfers).currentBalance,
      0,
    );
    const unlinkedSum = transactions
      .filter((t) => !t.fundingSourceId)
      .reduce((sum, t) => sum + (t.type === 'income' ? t.amount : -t.amount), 0);
    return srcSum + unlinkedSum;
  }, [fundingSources, transactions, transfers]);

  const effectiveCategories = useMemo(
    () => resolveEffectiveCategories(customCategoriesConfig, transactions, budgets),
    [customCategoriesConfig, transactions, budgets],
  );

  const currentClosedMonthRecord = useMemo(
    () => closedMonths.find((c) => c.monthKey === monthKey) ?? null,
    [closedMonths, monthKey],
  );

  useEffect(() => {
    if (!uid || !browserNotifEnabled || dataLoading) return;
    const firstUnnotified = activeNotifications.find(
      (n) =>
        n.severity === 'urgent' &&
        n.kind !== 'document_expired' &&
        n.kind !== 'document_expiring' &&
        !notifiedBrowserIdsRef.current.has(n.id),
    );
    if (firstUnnotified) {
      notifiedBrowserIdsRef.current.add(firstUnnotified.id);
      sendBrowserNotification(firstUnnotified.title, firstUnnotified.message);
    }
    if (cachedDocAlerts.length > 0) {
      notifyExpiringDocumentsViaBrowser(uid, cachedDocAlerts);
    }
  }, [uid, browserNotifEnabled, dataLoading, activeNotifications, cachedDocAlerts]);

  // Idle Auto-Lock Timer when PIN is active
  useEffect(() => {
    if (!uid || !hasPinConfigured || isAppLocked || autoLockMinutes <= 0) return;
    const timeoutMs = autoLockMinutes * 60_000;
    let timerId = window.setTimeout(() => {
      clearSessionUnlocked(uid);
      setIsAppLocked(true);
      setSecurityLogs(
        appendSecurityEvent(uid, {
          kind: 'auto_locked',
          title: 'Aplikasi Terkunci Otomatis',
          detail: `Tidak ada aktivitas selama ${autoLockMinutes} menit.`,
          severity: 'info',
        }),
      );
    }, timeoutMs);

    const resetTimer = () => {
      window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        clearSessionUnlocked(uid);
        setIsAppLocked(true);
        setSecurityLogs(
          appendSecurityEvent(uid, {
            kind: 'auto_locked',
            title: 'Aplikasi Terkunci Otomatis',
            detail: `Tidak ada aktivitas selama ${autoLockMinutes} menit.`,
            severity: 'info',
          }),
        );
      }, timeoutMs);
    };

    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'touchstart', 'scroll'];
    for (const ev of events) {
      window.addEventListener(ev, resetTimer, { passive: true });
    }
    return () => {
      window.clearTimeout(timerId);
      for (const ev of events) {
        window.removeEventListener(ev, resetTimer);
      }
    };
  }, [uid, hasPinConfigured, isAppLocked, autoLockMinutes]);

  // Auto-mask sensitive numbers when browser tab is hidden/minimized
  useEffect(() => {
    if (!uid || !maskOnBlur) return;
    const handleVisibility = () => {
      if (document.hidden && !privacyMasked) {
        setPrivacyMasked(true);
        setPrivacyMaskEnabled(true);
        savePrivacyMasked(uid, true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [uid, maskOnBlur, privacyMasked]);

  // Execute due Auto-Post recurring rules automatically once data is loaded
  useEffect(() => {
    if (!authReady || !uid || dataLoading || isAppLocked || recurringRules.length === 0) return;
    const currentMonth = getCurrentMonthKey();
    const todayDay = new Date().getDate();
    const dueRules = getDueRecurringRulesForMonth(recurringRules, currentMonth, todayDay).filter(
      (r) => !autoPostedSessionRef.current.has(`${currentMonth}:${r.id}`),
    );
    if (dueRules.length === 0) return;

    const sessionKeys = dueRules.map((r) => `${currentMonth}:${r.id}`);
    sessionKeys.forEach((k) => autoPostedSessionRef.current.add(k));

    const previousRules = recurringRules;
    const txByRule = new Map(
      dueRules.map((rule) => [
        rule.id,
        buildRecurringTransactionDate(currentMonth, rule.dayOfMonth),
      ]),
    );
    const updatedRules = previousRules.map((rule) => {
      const postedDate = txByRule.get(rule.id);
      if (!postedDate) return rule;
      return {
        ...rule,
        lastPostedMonth: currentMonth,
        lastPostedDate: postedDate,
      };
    });

    saveRecurringRules(uid, updatedRules);
    setRecurringRules(updatedRules);

    const txInputs: TransactionInput[] = dueRules.map((rule) => {
      const matchedSource = fundingSources.find((s) => s.id === rule.fundingSourceId);
      return {
        type: rule.type,
        category: rule.category,
        subCategory: rule.subCategory || '',
        tags: Array.isArray(rule.tags) ? rule.tags : [],
        amount: Math.max(1, Math.round(rule.amount)),
        fundingSourceId: matchedSource ? matchedSource.id : '',
        fundingSourceName: matchedSource?.name || rule.fundingSourceName || 'Kas Umum',
        description: rule.title,
        transactionDate: txByRule.get(rule.id) || `${currentMonth}-01`,
        memberName: rule.memberName || 'Bersama',
      };
    });

    void createTransactionsBatch(uid, txInputs)
      .then((count) => {
        if (count > 0) {
          setAutoPostNotice({
            count,
            titles: dueRules.map((r) => r.title),
          });
        }
      })
      .catch(() => {
        sessionKeys.forEach((k) => autoPostedSessionRef.current.delete(k));
        saveRecurringRules(uid, previousRules);
        setRecurringRules(previousRules);
      });
  }, [authReady, uid, dataLoading, isAppLocked, recurringRules, fundingSources]);

  // Background WhatsApp Web Auto-Dispatch Scheduler (Daily Expense Summary & Due Bill/Document Alerts)
  useEffect(() => {
    if (!authReady || !uid || dataLoading || isAppLocked) return;

    const runScheduler = async () => {
      if (waAutoDispatchBusyRef.current) return;
      const prefs = getSavedMessagingPrefs(uid);
      const needsDaily = Boolean(prefs.waAutoDailyExpense);
      const needsBills = Boolean(prefs.waAutoBillReminders);
      if (!needsDaily && !needsBills) return;
      if (!prefs.waUseSelfChat && !prefs.defaultWaPhone.trim()) return;

      const todayStr = getTodayDateString();
      const nowHour = new Date().getHours();
      const dispatchLog = getWaAutoDispatchLog(uid);

      const shouldSendDaily =
        needsDaily &&
        dispatchLog.lastDailyExpenseDate !== todayStr &&
        (prefs.waDailyReportHour < 0 || nowHour >= prefs.waDailyReportHour);

      const billPayload = buildAutoBillRemindersWaText({
        familyName: profile?.familyName || branding.appName,
        dateStr: todayStr,
        notifications: liveNotifications,
      });

      const shouldSendBills =
        needsBills &&
        billPayload.actionableCount > 0 &&
        (dispatchLog.lastBillReminderDate !== todayStr ||
          dispatchLog.lastBillReminderSignature !== billPayload.signature);

      if (!shouldSendDaily && !shouldSendBills) return;

      waAutoDispatchBusyRef.current = true;
      try {
        const status = await fetchWaWebStatus();
        if (status.status !== 'connected') return;

        const nextLog = { ...dispatchLog };
        const sentLabels: string[] = [];

        if (shouldSendDaily) {
          const dailyText = buildDailyExpenseWaText({
            familyName: profile?.familyName || branding.appName,
            dateStr: todayStr,
            transactions,
            budgets,
          });
          await sendWaWebMessage({
            phone: prefs.defaultWaPhone,
            useSelf: prefs.waUseSelfChat,
            text: dailyText,
          });
          nextLog.lastDailyExpenseDate = todayStr;
          nextLog.lastDailyExpenseSentAt = Date.now();
          sentLabels.push('Ringkasan Pengeluaran Harian');
        }

        if (shouldSendBills) {
          await sendWaWebMessage({
            phone: prefs.defaultWaPhone,
            useSelf: prefs.waUseSelfChat,
            text: billPayload.text,
          });
          nextLog.lastBillReminderDate = todayStr;
          nextLog.lastBillReminderSignature = billPayload.signature;
          nextLog.lastBillReminderSentAt = Date.now();
          sentLabels.push('Pengingat Tagihan & Dokumen');
        }

        if (sentLabels.length > 0) {
          saveWaAutoDispatchLog(uid, nextLog);
          setWaAutoNotice(
            `Laporan WhatsApp Web otomatis terkirim: ${sentLabels.join(' & ')}.`,
          );
        }
      } catch {
        // Silent retry on next interval so transient network hiccups do not disrupt workflow
      } finally {
        waAutoDispatchBusyRef.current = false;
      }
    };

    void runScheduler();
    const timer = window.setInterval(() => {
      void runScheduler();
    }, 300_000);
    return () => window.clearInterval(timer);
  }, [
    authReady,
    uid,
    dataLoading,
    isAppLocked,
    profile?.familyName,
    branding.appName,
    transactions,
    budgets,
    liveNotifications,
  ]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
        <p className="text-sm font-medium text-ink-subtle">Memuat {branding.appName}...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthGate />;
  }

  // Keep global formatter synchronized with current user privacy state
  setPrivacyMaskEnabled(privacyMasked);

  if (uid && hasPinConfigured && isAppLocked) {
    return (
      <PinLockScreen
        appName={branding.appName}
        userEmail={user.email || ''}
        uid={uid}
        onVerify={async (pin) => {
          const result = await verifyPinCode(uid, pin);
          if (result.ok) {
            markSessionUnlocked(uid);
            setIsAppLocked(false);
            setSecurityLogs(
              appendSecurityEvent(uid, {
                kind: 'pin_unlock_ok',
                title: 'Kunci PIN Dibuka',
                detail: 'Verifikasi PIN berhasil pada perangkat ini.',
                severity: 'info',
              }),
            );
          } else if (result.lockedSeconds > 0) {
            setSecurityLogs(
              appendSecurityEvent(uid, {
                kind: 'pin_lockout',
                title: 'Jeda Anti-Tebak PIN Aktif',
                detail: `Percobaan salah ${result.failedCount}x. Akses dijeda ${result.lockedSeconds} detik.`,
                severity: 'warning',
              }),
            );
          } else {
            setSecurityLogs(
              appendSecurityEvent(uid, {
                kind: 'pin_unlock_failed',
                title: 'Percobaan PIN Gagal',
                detail: `PIN tidak cocok (sisa ${result.attemptsLeft} percobaan sebelum jeda).`,
                severity: 'warning',
              }),
            );
          }
          return result;
        }}
        onResetAndSignOut={async () => {
          clearPinCode(uid);
          setHasPinConfigured(false);
          setIsAppLocked(false);
          await signOutFamilyAccount();
        }}
      />
    );
  }

  function ensureAmbientEngine(): AmbientSoundEngine {
    if (!ambientEngineRef.current) {
      ambientEngineRef.current = new AmbientSoundEngine();
    }
    ambientEngineRef.current.setVolume(audioState.volume, audioState.muted);
    ambientEngineRef.current.setEqualizer(eqSettings);
    return ambientEngineRef.current;
  }

  function ensureHtmlAudio(): HTMLAudioElement {
    if (!htmlAudioRef.current) {
      const el = new Audio();
      el.preload = 'none';
      el.addEventListener('playing', () => {
        setAudioState((prev) => ({ ...prev, isPlaying: true, buffering: false, error: null }));
      });
      el.addEventListener('waiting', () => {
        setAudioState((prev) => ({ ...prev, buffering: true }));
      });
      el.addEventListener('pause', () => {
        setAudioState((prev) => ({ ...prev, isPlaying: false, buffering: false }));
      });
      el.addEventListener('error', () => {
        setAudioState((prev) => ({
          ...prev,
          isPlaying: false,
          buffering: false,
          error:
            'Aliran audio tidak dapat diputar oleh browser. Periksa URL HTTPS atau coba stasiun/lagu lain.',
        }));
      });
      htmlAudioRef.current = el;
    }
    htmlAudioRef.current.volume = audioState.muted ? 0 : audioState.volume;
    return htmlAudioRef.current;
  }

  function stopAllAudioEngines() {
    ambientEngineRef.current?.stop();
    if (htmlAudioRef.current) {
      htmlAudioRef.current.pause();
      htmlAudioRef.current.removeAttribute('src');
      htmlAudioRef.current.load();
    }
  }

  function handlePlayTrack(track: MusicTrack) {
    stopAllAudioEngines();
    setAudioState((prev) => ({
      ...prev,
      sourceKind: 'music',
      track,
      station: null,
      isPlaying: track.mode === 'ambient',
      buffering: track.mode === 'audio',
      error: null,
      elapsedSec: 0,
    }));

    if (track.mode === 'ambient') {
      const engine = ensureAmbientEngine();
      engine.start(track.presetId || 'acoustic');
    } else if (track.audioUrl) {
      const el = ensureHtmlAudio();
      el.loop = false;
      el.src = track.audioUrl;
      void el.play().catch(() => {
        setAudioState((prev) => ({
          ...prev,
          isPlaying: false,
          buffering: false,
          error: 'Gagal memutar file atau tautan audio ini.',
        }));
      });
    }
  }

  function handlePlayStation(station: RadioStation) {
    stopAllAudioEngines();
    setAudioState((prev) => ({
      ...prev,
      sourceKind: 'radio',
      track: null,
      station,
      isPlaying: false,
      buffering: true,
      error: null,
      elapsedSec: 0,
    }));

    const el = ensureHtmlAudio();
    el.loop = false;
    el.src = station.streamUrl;
    void el.play().catch(() => {
      setAudioState((prev) => ({
        ...prev,
        isPlaying: false,
        buffering: false,
        error:
          'Siaran radio gagal dimuat (mungkin dibatasi CORS/HTTPS). Coba stasiun lain atau URL HTTPS lain.',
      }));
    });
  }

  function handleTogglePlayPause() {
    if (audioState.sourceKind === 'music' && audioState.track?.mode === 'ambient') {
      if (audioState.isPlaying) {
        ambientEngineRef.current?.stop();
        setAudioState((prev) => ({ ...prev, isPlaying: false }));
      } else {
        const engine = ensureAmbientEngine();
        engine.start(audioState.track.presetId || 'acoustic');
        setAudioState((prev) => ({ ...prev, isPlaying: true, error: null }));
      }
      return;
    }

    if (htmlAudioRef.current && (audioState.track?.audioUrl || audioState.station?.streamUrl)) {
      if (audioState.isPlaying) {
        htmlAudioRef.current.pause();
      } else {
        setAudioState((prev) => ({ ...prev, buffering: true, error: null }));
        void htmlAudioRef.current.play().catch(() => {
          setAudioState((prev) => ({
            ...prev,
            isPlaying: false,
            buffering: false,
            error: 'Gagal melanjutkan pemutaran audio.',
          }));
        });
      }
    }
  }

  function handleStopAudio() {
    stopAllAudioEngines();
    setAudioState((prev) => ({
      ...prev,
      sourceKind: null,
      track: null,
      station: null,
      isPlaying: false,
      buffering: false,
      error: null,
      elapsedSec: 0,
    }));
  }

  stopAudioRef.current = handleStopAudio;

  function handleStartSleepTimer(minutes: number) {
    const safeMinutes = Math.max(1, Math.min(360, Math.round(minutes)));
    setSleepTimerFinishedNotice(false);
    setSleepTimerDurationMin(safeMinutes);
    setSleepTimerRemainingSec(safeMinutes * 60);
    setSleepTimerEndAt(Date.now() + safeMinutes * 60 * 1000);
  }

  function handleExtendSleepTimer(extraMinutes: number) {
    setSleepTimerFinishedNotice(false);
    setSleepTimerEndAt((prev) => {
      const base = prev && prev > Date.now() ? prev : Date.now();
      const nextEnd = base + extraMinutes * 60 * 1000;
      setSleepTimerRemainingSec(Math.ceil((nextEnd - Date.now()) / 1000));
      setSleepTimerDurationMin((d) => (d ? d + extraMinutes : extraMinutes));
      return nextEnd;
    });
  }

  function handleCancelSleepTimer() {
    setSleepTimerEndAt(null);
    setSleepTimerDurationMin(null);
    setSleepTimerRemainingSec(0);
  }

  function handleNextTrack() {
    if (allMusicTracks.length === 0) return;
    const currentIdx = allMusicTracks.findIndex((t) => t.id === audioState.track?.id);
    const nextIdx = currentIdx >= 0 ? (currentIdx + 1) % allMusicTracks.length : 0;
    handlePlayTrack(allMusicTracks[nextIdx]);
  }

  function handlePrevTrack() {
    if (allMusicTracks.length === 0) return;
    const currentIdx = allMusicTracks.findIndex((t) => t.id === audioState.track?.id);
    const prevIdx =
      currentIdx >= 0
        ? (currentIdx - 1 + allMusicTracks.length) % allMusicTracks.length
        : 0;
    handlePlayTrack(allMusicTracks[prevIdx]);
  }

  function handleAddMusicTrack(track: MusicTrack) {
    const next = [track, ...customTracks];
    setCustomTracks(next);
    saveCustomMusicTracks(next);
  }

  function handleDeleteMusicTrack(id: string) {
    if (audioState.track?.id === id) handleStopAudio();
    const next = customTracks.filter((t) => t.id !== id);
    setCustomTracks(next);
    saveCustomMusicTracks(next);
  }

  function handleAddRadioStation(station: RadioStation) {
    const next = [station, ...customStations];
    setCustomStations(next);
    saveCustomRadioStations(next);
  }

  function handleDeleteRadioStation(id: string) {
    if (audioState.station?.id === id) handleStopAudio();
    const next = customStations.filter((s) => s.id !== id);
    setCustomStations(next);
    saveCustomRadioStations(next);
  }

  function handleAddYoutubeItem(item: YouTubeItem) {
    setCustomYoutubeItems((prev) => {
      const deduped = prev.filter((y) => y.videoId !== item.videoId);
      const next = [item, ...deduped];
      saveCustomYouTubeItems(next);
      return next;
    });
  }

  function handleDeleteYoutubeItem(id: string) {
    setCustomYoutubeItems((prev) => {
      const next = prev.filter((y) => y.id !== id);
      saveCustomYouTubeItems(next);
      return next;
    });
  }

  function openAppearance(section: AppearanceSectionTab = 'appearance') {
    setAppearanceInitialSection(section);
    setAppearanceModalOpen(true);
  }

  function navigateToTab(tab: ActiveTab) {
    if (tab !== 'ledger') setLedgerCategoryFilter('all');
    if (tab !== 'reminders') setReminderInitialSubTab('list');
    if (tab !== 'goals') setGoalInitialViewMode('goals');
    setActiveTab(tab);
    setMobileMoreOpen(false);
    setDesktopMoreOpen(false);
  }

  function openCalendarTab() {
    setReminderInitialSubTab('calendar');
    setActiveTab('reminders');
    setMobileMoreOpen(false);
    setDesktopMoreOpen(false);
  }

  function openSimulatorTab(simKind: 'education' | 'emergency' | 'retirement' | 'loan') {
    setGoalInitialViewMode('simulators');
    setGoalInitialSimKind(simKind);
    setActiveTab('goals');
    setMobileMoreOpen(false);
    setDesktopMoreOpen(false);
  }

  function openNewTransaction(type: TransactionType = 'expense', presetDate?: string) {
    setEditingTx(null);
    setTxPrefill(
      presetDate
        ? {
            type,
            category: type === 'income' ? 'Gaji Bulanan' : 'Keperluan Rumah Tangga',
            amount: 0,
            fundingSourceId: fundingSources[0]?.id || '',
            description: '',
            transactionDate: presetDate,
          }
        : null,
    );
    setPayingReminderId(null);
    setPurchasingShoppingId(null);
    setTxDefaultType(type);
    setTxModalOpen(true);
  }

  function handleTogglePrivacyMask() {
    if (!uid) return;
    setPrivacyMasked((prev) => {
      const next = !prev;
      setPrivacyMaskEnabled(next);
      savePrivacyMasked(uid, next);
      setSecurityLogs(
        appendSecurityEvent(uid, {
          kind: next ? 'privacy_masked' : 'privacy_unmasked',
          title: next ? 'Mode Privasi Diaktifkan' : 'Nominal Ditampilkan Kembali',
          detail: next
            ? 'Seluruh saldo dan nominal disamarkan di layar.'
            : 'Nominal Rupiah ditampilkan secara normal.',
          severity: 'info',
        }),
      );
      return next;
    });
  }

  async function handleSavePin(newPin: string, currentPin?: string): Promise<string | null> {
    if (!uid) return 'Sesi pengguna tidak ditemukan.';
    const wasConfigured = hasPinConfigured;
    if (wasConfigured) {
      const check = currentPin ? await verifyPinCode(uid, currentPin) : null;
      if (!check || !check.ok) {
        return check && check.lockedSeconds > 0
          ? `Terlalu banyak percobaan salah. Tunggu ${check.lockedSeconds} detik.`
          : 'PIN saat ini tidak sesuai.';
      }
    }
    await savePinCode(uid, newPin);
    setHasPinConfigured(true);
    setIsAppLocked(false);
    setSecurityLogs(
      appendSecurityEvent(uid, {
        kind: wasConfigured ? 'pin_changed' : 'pin_enabled',
        title: wasConfigured ? 'PIN Keamanan Diperbarui' : 'Kunci PIN Diaktifkan',
        detail: 'Dilindungi hash PBKDF2 acak dan jeda anti-tebak.',
        severity: 'info',
      }),
    );
    return null;
  }

  async function handleDisablePin(currentPin: string): Promise<string | null> {
    if (!uid) return 'Sesi pengguna tidak ditemukan.';
    const check = await verifyPinCode(uid, currentPin);
    if (!check.ok) {
      return check.lockedSeconds > 0
        ? `Terlalu banyak percobaan salah. Tunggu ${check.lockedSeconds} detik.`
        : 'PIN saat ini tidak sesuai.';
    }
    clearPinCode(uid);
    setHasPinConfigured(false);
    setIsAppLocked(false);
    setSecurityLogs(
      appendSecurityEvent(uid, {
        kind: 'pin_disabled',
        title: 'Kunci PIN Dinonaktifkan',
        detail: 'Proteksi PIN dihapus dari perangkat ini.',
        severity: 'warning',
      }),
    );
    return null;
  }

  function handleLockAppNow() {
    if (!uid || !hasPinConfigured) return;
    clearSessionUnlocked(uid);
    setIsAppLocked(true);
    setSecurityLogs(
      appendSecurityEvent(uid, {
        kind: 'manual_locked',
        title: 'Aplikasi Dikunci Manual',
        detail: 'Sesi dibuka kembali dengan verifikasi PIN.',
        severity: 'info',
      }),
    );
  }

  function handleChangeAutoLock(minutes: AutoLockMinutes) {
    if (!uid) return;
    setAutoLockMinutes(minutes);
    saveAutoLockMinutes(uid, minutes);
    setSecurityLogs(
      appendSecurityEvent(uid, {
        kind: 'autolock_updated',
        title: 'Pengaturan Idle Auto-Lock Diubah',
        detail:
          minutes === 0
            ? 'Kunci otomatis saat idle dimatikan.'
            : `Kunci otomatis diatur ke ${minutes} menit.`,
        severity: 'info',
      }),
    );
  }

  function handleToggleMaskOnBlur(enabled: boolean) {
    if (!uid) return;
    setMaskOnBlur(enabled);
    saveMaskOnBlur(uid, enabled);
  }

  function handleClearSecurityLogs() {
    if (!uid) return;
    clearSecurityLog(uid);
    setSecurityLogs([]);
  }

  function openEditTransaction(tx: TransactionItem) {
    setEditingTx(tx);
    setTxPrefill(null);
    setPayingReminderId(null);
    setPurchasingShoppingId(null);
    setTxDefaultType(tx.type);
    setTxModalOpen(true);
  }

  function openPayReminder(rem: BillReminder) {
    setEditingTx(null);
    setPayingReminderId(rem.id);
    setPurchasingShoppingId(null);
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
      if (purchasingShoppingId) {
        const targetId = purchasingShoppingId;
        let updatedShopping: ShoppingWishlistItem | null = null;
        setShoppingItems((prev) => {
          const next = prev.map((item) => {
            if (item.id === targetId) {
              updatedShopping = { ...item, checked: true, inCart: false };
              return updatedShopping;
            }
            return item;
          });
          saveShoppingItems(uid, next);
          return next;
        });
        if (updatedShopping) {
          runCloudSync(
            upsertCloudShoppingItem(uid, updatedShopping, knownCloudIdsRef.current['familyShopping']),
          );
        }
        setPurchasingShoppingId(null);
      }
    }
    setTxPrefill(null);
  }

  async function handleQuickSaveFromAiBar(input: TransactionInput) {
    if (!uid) return;
    await createTransaction(uid, input);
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
    const backup: TransactionInput = {
      type: deletingTx.type,
      category: deletingTx.category,
      amount: deletingTx.amount,
      fundingSourceId: deletingTx.fundingSourceId,
      fundingSourceName: deletingTx.fundingSourceName,
      description: deletingTx.description,
      transactionDate: deletingTx.transactionDate,
      memberName: deletingTx.memberName,
      ...(deletingTx.subCategory ? { subCategory: deletingTx.subCategory } : {}),
      ...(deletingTx.tags && deletingTx.tags.length > 0 ? { tags: deletingTx.tags } : {}),
    };
    const label = deletingTx.description?.trim() || deletingTx.category;
    const amount = deletingTx.amount;

    setDeleteBusy(true);
    try {
      await removeTransaction(deletingTx.id);
      setDeletingTx(null);
      if (undoDeleteTimerRef.current !== null) {
        window.clearTimeout(undoDeleteTimerRef.current);
      }
      const token = Date.now();
      setUndoDeleteToast({ backup, label, amount, token });
      undoDeleteTimerRef.current = window.setTimeout(() => {
        setUndoDeleteToast((prev) => (prev && prev.token === token ? null : prev));
        undoDeleteTimerRef.current = null;
      }, 6000);
    } finally {
      setDeleteBusy(false);
    }
  }

  function handleDismissUndoToast() {
    if (undoDeleteTimerRef.current !== null) {
      window.clearTimeout(undoDeleteTimerRef.current);
      undoDeleteTimerRef.current = null;
    }
    setUndoDeleteToast(null);
  }

  async function handleUndoDeleteTx() {
    if (!undoDeleteToast || !uid || undoDeleteBusy) return;
    const { backup } = undoDeleteToast;
    setUndoDeleteBusy(true);
    try {
      await createTransaction(uid, backup);
      handleDismissUndoToast();
    } finally {
      setUndoDeleteBusy(false);
    }
  }

  function handleSaveLowBalanceThreshold(sourceId: string, amount: number) {
    const next = setLowBalanceThreshold(uid, sourceId, amount);
    setLowBalanceThresholdsState(next);
  }

  async function handleBatchUpdateCategory(ids: string[], category: string) {
    if (!uid || ids.length === 0) return;
    await batchUpdateTransactionsCategory(ids, category);
  }

  function handleUpdateCustomCategoriesConfig(next: CustomCategoriesConfig) {
    setCustomCategoriesConfig(next);
    if (uid) saveCustomCategoriesConfig(uid, next);
  }

  function handleAddCustomCategory(name: string, type: TransactionType, color: string) {
    const clean = name.trim().slice(0, 60);
    if (!clean) return;
    setCustomCategoriesConfig((prev) => {
      const exists = prev.customCategories.some(
        (c) => c.type === type && c.name.toLowerCase() === clean.toLowerCase(),
      );
      const next: CustomCategoriesConfig = {
        hiddenBuiltins: prev.hiddenBuiltins.filter((b) => b !== clean),
        customCategories: exists
          ? prev.customCategories
          : [
              ...prev.customCategories,
              {
                id: `cat-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                name: clean,
                type,
                color,
              },
            ],
      };
      if (uid) saveCustomCategoriesConfig(uid, next);
      return next;
    });
  }

  function handleCloseMonth(record: MonthlyBookCloseRecord) {
    if (!uid) return;
    const next = upsertClosedMonth(uid, record);
    setClosedMonths(next);
  }

  function handleReopenMonth(targetMonthKey: string) {
    if (!uid) return;
    const next = reopenClosedMonth(uid, targetMonthKey);
    setClosedMonths(next);
  }

  async function handleMarkReimburseSettled(tx: TransactionItem) {
    if (!uid) return;
    await updateTransaction(tx.id, {
      type: tx.type,
      category: tx.category,
      subCategory: tx.subCategory || '',
      tags: markReimburseTagSettled(tx.tags),
      amount: tx.amount,
      fundingSourceId: tx.fundingSourceId,
      fundingSourceName: tx.fundingSourceName,
      description: tx.description,
      transactionDate: tx.transactionDate,
      memberName: tx.memberName,
    });
  }

  async function handleConfirmDeleteBatchTxs() {
    if (deletingBatchTxs.length === 0) return;
    setDeleteBusy(true);
    try {
      await batchRemoveTransactions(deletingBatchTxs.map((t) => t.id));
      setDeletingBatchTxs([]);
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

  function runCloudSync(op: Promise<void>) {
    void op.catch((err) => {
      const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
      if (msg.includes('permission-denied') || msg.includes('missing or insufficient permissions')) {
        setCloudSyncNeedsRulesDeploy(true);
        return;
      }
      console.warn('Cloud sync warning:', err);
    });
  }

  function handleSaveGoal(goal: SavingsGoal) {
    if (!uid) return;
    setGoals((prev) => {
      const exists = prev.some((g) => g.id === goal.id);
      const next = exists ? prev.map((g) => (g.id === goal.id ? goal : g)) : [goal, ...prev];
      saveGoals(uid, next);
      return next;
    });
    runCloudSync(upsertCloudGoal(uid, goal, knownCloudIdsRef.current['familyGoals']));
  }

  function handleDeleteGoal(id: string) {
    if (!uid) return;
    setGoals((prev) => {
      const next = prev.filter((g) => g.id !== id);
      saveGoals(uid, next);
      return next;
    });
    runCloudSync(deleteCloudGoal(id));
  }

  function handleRecordGoalContribution(goal: SavingsGoal, addAmount: number) {
    if (!uid) return;
    const updatedGoal: SavingsGoal = { ...goal, savedAmount: goal.savedAmount + addAmount };
    setGoals((prev) => {
      const next = prev.map((g) => (g.id === goal.id ? updatedGoal : g));
      saveGoals(uid, next);
      return next;
    });
    runCloudSync(upsertCloudGoal(uid, updatedGoal, knownCloudIdsRef.current['familyGoals']));
  }

  function handleSaveTransfer(record: Omit<TransferRecord, 'id' | 'createdAt'>) {
    if (!uid) return;
    const nextItem: TransferRecord = {
      ...record,
      id: `trf-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setTransfers((prev) => {
      const next = [nextItem, ...prev];
      saveTransfers(uid, next);
      return next;
    });
    runCloudSync(upsertCloudTransfer(uid, nextItem, knownCloudIdsRef.current['familyTransfers']));
  }

  function handleDeleteTransfer(id: string) {
    if (!uid) return;
    setTransfers((prev) => {
      const next = prev.filter((t) => t.id !== id);
      saveTransfers(uid, next);
      return next;
    });
    runCloudSync(deleteCloudTransfer(id));
  }

  function handleSaveShoppingItem(item: ShoppingWishlistItem) {
    if (!uid) return;
    setShoppingItems((prev) => {
      const next = [item, ...prev];
      saveShoppingItems(uid, next);
      return next;
    });
    runCloudSync(upsertCloudShoppingItem(uid, item, knownCloudIdsRef.current['familyShopping']));
  }

  function handleUpdateShoppingItem(updated: ShoppingWishlistItem) {
    if (!uid) return;
    setShoppingItems((prev) => {
      const next = prev.map((item) => (item.id === updated.id ? updated : item));
      saveShoppingItems(uid, next);
      return next;
    });
    runCloudSync(upsertCloudShoppingItem(uid, updated, knownCloudIdsRef.current['familyShopping']));
  }

  function handleToggleShoppingChecked(id: string) {
    if (!uid) return;
    let toggled: ShoppingWishlistItem | null = null;
    setShoppingItems((prev) => {
      const next = prev.map((item) => {
        if (item.id === id) {
          toggled = { ...item, checked: !item.checked, inCart: false };
          return toggled;
        }
        return item;
      });
      saveShoppingItems(uid, next);
      return next;
    });
    if (toggled) {
      runCloudSync(
        upsertCloudShoppingItem(uid, toggled, knownCloudIdsRef.current['familyShopping']),
      );
    }
  }

  function handleDeleteShoppingItem(id: string) {
    if (!uid) return;
    setShoppingItems((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveShoppingItems(uid, next);
      return next;
    });
    runCloudSync(deleteCloudShoppingItem(id));
  }

  function handleClearCheckedShopping() {
    if (!uid) return;
    const toDelete = shoppingItems.filter((item) => item.checked);
    setShoppingItems((prev) => {
      const next = prev.filter((item) => !item.checked);
      saveShoppingItems(uid, next);
      return next;
    });
    for (const item of toDelete) {
      runCloudSync(deleteCloudShoppingItem(item.id));
    }
  }

  async function handleCheckoutCartBatch(params: {
    cartItems: ShoppingWishlistItem[];
    fundingSourceId: string;
    memberName: string;
    recordPrices: boolean;
  }) {
    if (!uid || params.cartItems.length === 0) return;
    const src = fundingSources.find((s) => s.id === params.fundingSourceId);
    const today = getTodayDateString();
    const txInputs: TransactionInput[] = params.cartItems
      .map((item) => {
        const unitPrice = item.actualPrice ?? item.estimatedPrice;
        const total = Math.max(1, Math.round(unitPrice * item.quantity));
        return {
          type: 'expense' as const,
          category: item.category || 'Keperluan Rumah Tangga',
          amount: total,
          fundingSourceId: src ? src.id : '',
          fundingSourceName: src ? src.name : 'Kas Umum',
          description:
            item.quantity > 1
              ? `${item.title} (${item.quantity}x) [Troli]`
              : `${item.title} [Troli]`,
          transactionDate: today,
          memberName: params.memberName || 'Bersama',
        };
      })
      .filter((tx) => tx.amount > 0);

    if (txInputs.length > 0) {
      await createTransactionsBatch(uid, txInputs);
    }

    const cartIds = new Set(params.cartItems.map((c) => c.id));
    const updatedCartItems: ShoppingWishlistItem[] = [];
    setShoppingItems((prev) => {
      const next = prev.map((it) => {
        if (cartIds.has(it.id)) {
          const updated: ShoppingWishlistItem = { ...it, checked: true, inCart: false };
          updatedCartItems.push(updated);
          return updated;
        }
        return it;
      });
      saveShoppingItems(uid, next);
      return next;
    });
    for (const it of updatedCartItems) {
      runCloudSync(upsertCloudShoppingItem(uid, it, knownCloudIdsRef.current['familyShopping']));
    }

    if (params.recordPrices) {
      const newRecords: StaplePriceRecord[] = params.cartItems
        .map((it, idx) => {
          const unitPrice = Math.max(1, Math.round(it.actualPrice ?? it.estimatedPrice));
          return {
            id: `sp-${Date.now()}-${idx}`,
            itemName: it.title.slice(0, 80),
            unitLabel: 'per unit',
            price: unitPrice,
            storeName: 'Checkout Troli',
            recordedDate: today,
            notes: it.notes || '',
          };
        })
        .filter((r) => r.price > 0);

      if (newRecords.length > 0) {
        setStaplePrices((prev) => {
          const next = [...newRecords, ...prev];
          saveStaplePrices(uid, next);
          return next;
        });
        for (const rec of newRecords) {
          runCloudSync(
            upsertCloudStaplePrice(uid, rec, knownCloudIdsRef.current['familyStaplePrices']),
          );
        }
      }
    }
  }

  function handlePurchaseShoppingToLedger(item: ShoppingWishlistItem) {
    setEditingTx(null);
    setPayingReminderId(null);
    setPurchasingShoppingId(item.id);
    setTxDefaultType('expense');
    const unitPrice = item.actualPrice ?? item.estimatedPrice;
    setTxPrefill({
      type: 'expense',
      category: item.category,
      amount: Math.max(0, unitPrice * item.quantity),
      fundingSourceId: fundingSources[0]?.id || '',
      description: item.quantity > 1 ? `${item.title} (${item.quantity}x)` : item.title,
    });
    setTxModalOpen(true);
  }

  function handleRecordZakatOrThrToLedger(prefill: TransactionPrefill) {
    setEditingTx(null);
    setPayingReminderId(null);
    setPurchasingShoppingId(null);
    setTxDefaultType(prefill.type || 'expense');
    setTxPrefill(prefill);
    setTxModalOpen(true);
  }

  function handleDuplicateTransaction(tx: TransactionItem) {
    setEditingTx(null);
    setPayingReminderId(null);
    setPurchasingShoppingId(null);
    setTxDefaultType(tx.type);
    setTxPrefill({
      type: tx.type,
      category: tx.category,
      subCategory: tx.subCategory || '',
      tags: Array.isArray(tx.tags) ? tx.tags : [],
      amount: tx.amount,
      fundingSourceId: tx.fundingSourceId,
      description: tx.description,
      memberName: tx.memberName || 'Bersama',
    });
    setTxModalOpen(true);
  }

  function openMonthlyPdfReport() {
    const ownerDefault =
      collabSettings.members.find((m) => m.role === 'owner')?.name ||
      profile?.displayName ||
      memberOptions[0];
    setPdfSignatureSettings((prev) =>
      prev.headName === 'Kepala Keluarga' && ownerDefault
        ? { ...prev, headName: ownerDefault }
        : prev,
    );
    setPdfReportModalOpen(true);
  }

  function handleOpenImportModal(tab: 'csv' | 'marketplace' = 'csv') {
    setImportInitialTab(tab);
    setImportModalOpen(true);
  }

  function handleAutoCheckShoppingItems(itemNames: string[]): number {
    if (!uid || itemNames.length === 0) return 0;
    const normalizedTargets = itemNames
      .map((s) => s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').trim())
      .filter((s) => s.length >= 3);
    if (normalizedTargets.length === 0) return 0;

    let matchedCount = 0;
    const matchedUpdated: ShoppingWishlistItem[] = [];
    const nextItems = shoppingItems.map((item) => {
      if (item.checked) return item;
      const itemNorm = item.title.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').trim();
      if (!itemNorm) return item;
      const itemWords = itemNorm.split(/\s+/).filter((w) => w.length >= 3);
      const isMatch = normalizedTargets.some((target) => {
        if (target.includes(itemNorm) || itemNorm.includes(target)) return true;
        return itemWords.length > 0 && itemWords.some((w) => target.includes(w));
      });
      if (isMatch) {
        matchedCount += 1;
        const updated = { ...item, checked: true, inCart: false };
        matchedUpdated.push(updated);
        return updated;
      }
      return item;
    });

    if (matchedCount > 0) {
      setShoppingItems(nextItems);
      saveShoppingItems(uid, nextItems);
      for (const updated of matchedUpdated) {
        runCloudSync(
          upsertCloudShoppingItem(uid, updated, knownCloudIdsRef.current['familyShopping']),
        );
      }
    }
    return matchedCount;
  }

  function handleRecordArisanToLedger(
    title: string,
    amount: number,
    category: string,
    memberName: string,
  ) {
    handleRecordZakatOrThrToLedger({
      type: 'expense',
      category,
      amount: Math.max(1, Math.round(amount)),
      fundingSourceId: fundingSources[0]?.id || '',
      description: title,
      memberName: memberName || 'Bersama',
    });
  }

  function handleSaveRecurringRules(nextRules: RecurringRule[]) {
    if (!uid) return;
    setRecurringRules(nextRules);
    saveRecurringRules(uid, nextRules);
  }

  async function handleRunRecurringNow(targetRule?: RecurringRule): Promise<number> {
    if (!uid) return 0;
    const currentMonth = getCurrentMonthKey();
    const todayDay = new Date().getDate();
    const candidates = targetRule
      ? targetRule.lastPostedMonth === currentMonth
        ? []
        : [targetRule]
      : getDueRecurringRulesForMonth(recurringRules, currentMonth, todayDay);

    const eligible = candidates.filter(
      (r) => !autoPostedSessionRef.current.has(`${currentMonth}:${r.id}`),
    );
    if (eligible.length === 0) return 0;

    const sessionKeys = eligible.map((r) => `${currentMonth}:${r.id}`);
    sessionKeys.forEach((k) => autoPostedSessionRef.current.add(k));

    const previousRules = recurringRules;
    const txByRule = new Map(
      eligible.map((rule) => [
        rule.id,
        buildRecurringTransactionDate(currentMonth, rule.dayOfMonth),
      ]),
    );
    const updatedRules = previousRules.map((rule) => {
      const postedDate = txByRule.get(rule.id);
      if (!postedDate) return rule;
      return {
        ...rule,
        lastPostedMonth: currentMonth,
        lastPostedDate: postedDate,
      };
    });

    saveRecurringRules(uid, updatedRules);
    setRecurringRules(updatedRules);

    const txInputs: TransactionInput[] = eligible.map((rule) => {
      const matchedSource = fundingSources.find((s) => s.id === rule.fundingSourceId);
      return {
        type: rule.type,
        category: rule.category,
        subCategory: rule.subCategory || '',
        tags: Array.isArray(rule.tags) ? rule.tags : [],
        amount: Math.max(1, Math.round(rule.amount)),
        fundingSourceId: matchedSource ? matchedSource.id : '',
        fundingSourceName: matchedSource?.name || rule.fundingSourceName || 'Kas Umum',
        description: rule.title,
        transactionDate: txByRule.get(rule.id) || `${currentMonth}-01`,
        memberName: rule.memberName || 'Bersama',
      };
    });

    try {
      const count = await createTransactionsBatch(uid, txInputs);
      if (count > 0) {
        setAutoPostNotice({
          count,
          titles: eligible.map((r) => r.title),
        });
      }
      return count;
    } catch (err) {
      sessionKeys.forEach((k) => autoPostedSessionRef.current.delete(k));
      saveRecurringRules(uid, previousRules);
      setRecurringRules(previousRules);
      throw err;
    }
  }

  function handleSaveDebt(item: DebtReceivableItem) {
    if (!uid) return;
    setDebts((prev) => {
      const exists = prev.some((d) => d.id === item.id);
      const next = exists ? prev.map((d) => (d.id === item.id ? item : d)) : [item, ...prev];
      saveDebts(uid, next);
      return next;
    });
    runCloudSync(upsertCloudDebt(uid, item, knownCloudIdsRef.current['familyDebts']));
  }

  function handleDeleteDebt(id: string) {
    if (!uid) return;
    setDebts((prev) => {
      const next = prev.filter((d) => d.id !== id);
      saveDebts(uid, next);
      return next;
    });
    runCloudSync(deleteCloudDebt(id));
  }

  function handleRecordDebtPaymentToLedger(item: DebtReceivableItem, paidAmount: number) {
    setEditingTx(null);
    setPayingReminderId(null);
    setPurchasingShoppingId(null);
    const txType: TransactionType = item.kind === 'debt' ? 'expense' : 'income';
    setTxDefaultType(txType);
    setTxPrefill({
      type: txType,
      category: item.kind === 'debt' ? 'Keperluan Rumah Tangga' : 'Sumber Dana Lainnya',
      amount: Math.max(1, Math.round(paidAmount)),
      fundingSourceId: fundingSources[0]?.id || '',
      description:
        item.kind === 'debt'
          ? `Bayar ${item.title} (${item.counterparty})`
          : `Terima pelunasan ${item.title} (${item.counterparty})`,
      memberName: 'Bersama',
    });
    setTxModalOpen(true);
  }

  function handleSaveAsset(asset: FamilyAssetItem) {
    if (!uid) return;
    setAssets((prev) => {
      const exists = prev.some((a) => a.id === asset.id);
      const next = exists ? prev.map((a) => (a.id === asset.id ? asset : a)) : [asset, ...prev];
      saveAssets(uid, next);
      return next;
    });
    runCloudSync(upsertCloudAsset(uid, asset, knownCloudIdsRef.current['familyAssets']));
  }

  function handleDeleteAsset(id: string) {
    if (!uid) return;
    setAssets((prev) => {
      const next = prev.filter((a) => a.id !== id);
      saveAssets(uid, next);
      return next;
    });
    runCloudSync(deleteCloudAsset(id));
  }

  function handleUpdateGoldPrice(price: number) {
    setGoldPricePerGram(price);
    if (uid) {
      saveGoldPricePerGram(uid, price);
      runCloudSync(
        saveCloudUserPreferences(uid, {
          ...latestPrefsRef.current,
          goldPricePerGram: price,
        }),
      );
    }
  }

  function handleUpdateCollabSettings(next: FamilyCollabSettings) {
    setCollabSettings(next);
    if (uid) {
      saveCollabSettings(uid, next);
      runCloudSync(
        saveCloudUserPreferences(uid, {
          ...latestPrefsRef.current,
          collabSettings: next,
        }),
      );
    }
  }

  function handleUpdateFxRates(next: CurrencyRatesToIdr) {
    setFxRates(next);
    if (uid) {
      saveCurrencyRates(uid, next);
      runCloudSync(
        saveCloudUserPreferences(uid, {
          ...latestPrefsRef.current,
          fxRates: next,
        }),
      );
    }
  }

  function handleSaveEventPlan(plan: EventBudgetPlan) {
    if (!uid) return;
    setEventPlans((prev) => {
      const exists = prev.some((p) => p.id === plan.id);
      const next = exists ? prev.map((p) => (p.id === plan.id ? plan : p)) : [plan, ...prev];
      saveEventBudgets(uid, next);
      return next;
    });
    runCloudSync(
      upsertCloudEventBudget(uid, plan, knownCloudIdsRef.current['familyEventBudgets']),
    );
  }

  function handleDeleteEventPlan(id: string) {
    if (!uid) return;
    setEventPlans((prev) => {
      const next = prev.filter((p) => p.id !== id);
      saveEventBudgets(uid, next);
      return next;
    });
    runCloudSync(deleteCloudEventBudget(id));
  }

  function handleSaveWarranty(item: WarrantyTaxItem) {
    if (!uid) return;
    setWarranties((prev) => {
      const exists = prev.some((w) => w.id === item.id);
      const next = exists ? prev.map((w) => (w.id === item.id ? item : w)) : [item, ...prev];
      saveWarrantyItems(uid, next);
      return next;
    });
    runCloudSync(upsertCloudWarranty(uid, item, knownCloudIdsRef.current['familyWarranties']));
  }

  function handleDeleteWarranty(id: string) {
    if (!uid) return;
    setWarranties((prev) => {
      const next = prev.filter((w) => w.id !== id);
      saveWarrantyItems(uid, next);
      return next;
    });
    runCloudSync(deleteCloudWarranty(id));
  }

  function handleSaveSinkingFund(item: SinkingFundEnvelope) {
    if (!uid) return;
    setSinkingFunds((prev) => {
      const exists = prev.some((s) => s.id === item.id);
      const next = exists ? prev.map((s) => (s.id === item.id ? item : s)) : [item, ...prev];
      saveSinkingFunds(uid, next);
      return next;
    });
    runCloudSync(
      upsertCloudSinkingFund(uid, item, knownCloudIdsRef.current['familySinkingFunds']),
    );
  }

  function handleDeleteSinkingFund(id: string) {
    if (!uid) return;
    setSinkingFunds((prev) => {
      const next = prev.filter((s) => s.id !== id);
      saveSinkingFunds(uid, next);
      return next;
    });
    runCloudSync(deleteCloudSinkingFund(id));
  }

  function handleSeedSampleSinkingFunds(samples: SinkingFundEnvelope[]) {
    if (!uid || samples.length === 0) return;
    setSinkingFunds((prev) => {
      const next = [...samples, ...prev];
      saveSinkingFunds(uid, next);
      return next;
    });
    for (const sf of samples) {
      runCloudSync(upsertCloudSinkingFund(uid, sf, knownCloudIdsRef.current['familySinkingFunds']));
    }
  }

  function handleSaveAllowance(item: MemberAllowance) {
    if (!uid) return;
    setAllowances((prev) => {
      const exists = prev.some(
        (a) =>
          a.id === item.id ||
          a.memberName.trim().toLowerCase() === item.memberName.trim().toLowerCase(),
      );
      const next = exists
        ? prev.map((a) =>
            a.id === item.id ||
            a.memberName.trim().toLowerCase() === item.memberName.trim().toLowerCase()
              ? { ...item, id: a.id }
              : a,
          )
        : [...prev, item];
      saveAllowances(uid, next);
      return next;
    });
    const existingMatch = allowances.find(
      (a) =>
        a.id === item.id ||
        a.memberName.trim().toLowerCase() === item.memberName.trim().toLowerCase(),
    );
    const targetItem = existingMatch ? { ...item, id: existingMatch.id } : item;
    runCloudSync(
      upsertCloudAllowance(uid, targetItem, knownCloudIdsRef.current['familyAllowances']),
    );
  }

  function handleDeleteAllowance(id: string) {
    if (!uid) return;
    setAllowances((prev) => {
      const next = prev.filter((a) => a.id !== id);
      saveAllowances(uid, next);
      return next;
    });
    runCloudSync(deleteCloudAllowance(id));
  }

  function handleSaveStaplePrice(record: StaplePriceRecord) {
    if (!uid) return;
    setStaplePrices((prev) => {
      const next = [record, ...prev];
      saveStaplePrices(uid, next);
      return next;
    });
    runCloudSync(
      upsertCloudStaplePrice(uid, record, knownCloudIdsRef.current['familyStaplePrices']),
    );
  }

  function handleDeleteStaplePrice(id: string) {
    if (!uid) return;
    setStaplePrices((prev) => {
      const next = prev.filter((sp) => sp.id !== id);
      saveStaplePrices(uid, next);
      return next;
    });
    runCloudSync(deleteCloudStaplePrice(id));
  }

  async function handleApplySalarySplitBudgets(
    allocations: Array<{ category: string; monthlyLimit: number }>,
  ) {
    if (!uid) return;
    const budgetIdByCat = new Map(budgets.map((b) => [b.category, b.id] as const));
    for (const row of allocations) {
      if (row.monthlyLimit >= 0) {
        await upsertCategoryBudget(
          uid,
          row.category,
          row.monthlyLimit,
          budgetIdByCat.get(row.category),
        );
      }
    }
  }

  async function handleUpdateFamilyName(newFamilyName: string) {
    if (!uid) return;
    await updateFamilyName(uid, newFamilyName, profile?.displayName || 'Anggota Keluarga');
  }

  async function handleImportBatchTransactions(items: TransactionInput[]): Promise<number> {
    if (!uid) return 0;
    return createTransactionsBatch(uid, items);
  }

  async function handleImportFamilyPackage(pkg: FamilyExportPackage) {
    if (!uid) return;

    const sourceByName = new Map(
      fundingSources.map((s) => [s.name.trim().toLowerCase(), s] as const),
    );

    if (Array.isArray(pkg.fundingSources)) {
      for (const src of pkg.fundingSources) {
        const key = (src.name || '').trim().toLowerCase();
        if (key && !sourceByName.has(key)) {
          await createFundingSource(uid, {
            name: src.name,
            accountType: src.accountType || 'bank',
            initialBalance: Number(src.initialBalance) || 0,
          });
        }
      }
    }

    if (Array.isArray(pkg.transactions) && pkg.transactions.length > 0) {
      const txInputs: TransactionInput[] = pkg.transactions.map((t) => {
        const matched = sourceByName.get((t.fundingSourceName || '').trim().toLowerCase());
        return {
          type: t.type === 'income' ? 'income' : 'expense',
          category: t.category || 'Keperluan Rumah Tangga',
          subCategory: t.subCategory || '',
          tags: Array.isArray(t.tags) ? t.tags : [],
          amount: Math.max(1, Math.round(Number(t.amount) || 0)),
          fundingSourceId: matched ? matched.id : '',
          fundingSourceName: t.fundingSourceName || 'Kas Umum',
          description: t.description || t.category || 'Transaksi Impor',
          transactionDate: t.transactionDate || `${monthKey}-01`,
          memberName: t.memberName || 'Bersama',
        };
      });
      await createTransactionsBatch(uid, txInputs);
    }

    if (Array.isArray(pkg.budgets)) {
      const budgetByCat = new Map(budgets.map((b) => [b.category, b.id] as const));
      for (const b of pkg.budgets) {
        if (b.category) {
          await upsertCategoryBudget(
            uid,
            b.category,
            Number(b.monthlyLimit) || 0,
            budgetByCat.get(b.category),
          );
        }
      }
    }

    if (Array.isArray(pkg.reminders)) {
      const existingTitles = new Set(reminders.map((r) => r.title.trim().toLowerCase()));
      for (const r of pkg.reminders) {
        if (r.title && !existingTitles.has(r.title.trim().toLowerCase())) {
          const matched = sourceByName.get((r.fundingSourceName || '').trim().toLowerCase());
          await createBillReminder(uid, {
            title: r.title,
            category: r.category || 'Keperluan Rumah Tangga',
            amount: Math.max(1, Number(r.amount) || 1),
            dueDay: r.dueDay || 1,
            remindDaysBefore: r.remindDaysBefore ?? 3,
            fundingSourceId: matched ? matched.id : '',
            fundingSourceName: r.fundingSourceName || 'Kas Umum',
            isActive: Boolean(r.isActive),
            lastPaidMonth: r.lastPaidMonth || '',
          });
        }
      }
    }

    if (Array.isArray(pkg.goals) && pkg.goals.length > 0) {
      const importedGoals: SavingsGoal[] = [];
      setGoals((prev) => {
        const existingIds = new Set(prev.map((g) => g.id));
        const merged = [...prev];
        for (const g of pkg.goals) {
          if (g && g.title && !existingIds.has(g.id)) {
            merged.push(g);
            importedGoals.push(g);
          }
        }
        saveGoals(uid, merged);
        return merged;
      });
      for (const g of importedGoals) {
        runCloudSync(upsertCloudGoal(uid, g, knownCloudIdsRef.current['familyGoals']));
      }
    }

    if (Array.isArray(pkg.transfers) && pkg.transfers.length > 0) {
      const importedTransfers: TransferRecord[] = [];
      setTransfers((prev) => {
        const existingIds = new Set(prev.map((t) => t.id));
        const merged = [...prev];
        for (const trf of pkg.transfers || []) {
          if (trf && trf.id && !existingIds.has(trf.id)) {
            merged.push(trf);
            importedTransfers.push(trf);
          }
        }
        saveTransfers(uid, merged);
        return merged;
      });
      for (const trf of importedTransfers) {
        runCloudSync(upsertCloudTransfer(uid, trf, knownCloudIdsRef.current['familyTransfers']));
      }
    }

    if (Array.isArray(pkg.shoppingItems) && pkg.shoppingItems.length > 0) {
      const importedShopping: ShoppingWishlistItem[] = [];
      setShoppingItems((prev) => {
        const existingIds = new Set(prev.map((s) => s.id));
        const merged = [...prev];
        for (const item of pkg.shoppingItems || []) {
          if (item && item.id && !existingIds.has(item.id)) {
            merged.push(item);
            importedShopping.push(item);
          }
        }
        saveShoppingItems(uid, merged);
        return merged;
      });
      for (const item of importedShopping) {
        runCloudSync(
          upsertCloudShoppingItem(uid, item, knownCloudIdsRef.current['familyShopping']),
        );
      }
    }

    if (Array.isArray(pkg.debts) && pkg.debts.length > 0) {
      const importedDebts: DebtReceivableItem[] = [];
      setDebts((prev) => {
        const existingIds = new Set(prev.map((d) => d.id));
        const merged = [...prev];
        for (const d of pkg.debts || []) {
          if (d && d.id && !existingIds.has(d.id)) {
            merged.push(d);
            importedDebts.push(d);
          }
        }
        saveDebts(uid, merged);
        return merged;
      });
      for (const d of importedDebts) {
        runCloudSync(upsertCloudDebt(uid, d, knownCloudIdsRef.current['familyDebts']));
      }
    }

    if (Array.isArray(pkg.assets) && pkg.assets.length > 0) {
      const importedAssets: FamilyAssetItem[] = [];
      setAssets((prev) => {
        const existingIds = new Set(prev.map((a) => a.id));
        const merged = [...prev];
        for (const a of pkg.assets || []) {
          if (a && a.id && !existingIds.has(a.id)) {
            merged.push(a);
            importedAssets.push(a);
          }
        }
        saveAssets(uid, merged);
        return merged;
      });
      for (const a of importedAssets) {
        runCloudSync(upsertCloudAsset(uid, a, knownCloudIdsRef.current['familyAssets']));
      }
    }
  }

  async function handleResetSampleData(): Promise<{ deletedCount: number }> {
    if (!uid) return { deletedCount: 0 };

    const sampleSinkingSet = new Set<string>(SAMPLE_SINKING_FUND_TITLES);
    const sampleEventSet = new Set<string>(SAMPLE_EVENT_BUDGET_TITLES);
    const sampleWarrantySet = new Set<string>(SAMPLE_WARRANTY_NAMES);

    const nextSinking = sinkingFunds.filter((item) => !sampleSinkingSet.has(item.title.trim()));
    const nextEvents = eventPlans.filter((item) => !sampleEventSet.has(item.title.trim()));
    const nextWarranties = warranties.filter((item) => !sampleWarrantySet.has(item.name.trim()));

    const localAuxRemoved =
      (sinkingFunds.length - nextSinking.length) +
      (eventPlans.length - nextEvents.length) +
      (warranties.length - nextWarranties.length);

    if (nextSinking.length !== sinkingFunds.length) {
      setSinkingFunds(nextSinking);
      saveSinkingFunds(uid, nextSinking);
    }
    if (nextEvents.length !== eventPlans.length) {
      setEventPlans(nextEvents);
      saveEventBudgets(uid, nextEvents);
    }
    if (nextWarranties.length !== warranties.length) {
      setWarranties(nextWarranties);
      saveWarrantyItems(uid, nextWarranties);
    }

    const { coreDeleted, auxDeleted } = await resetSampleFirestoreData(uid);
    return {
      deletedCount: coreDeleted + Math.max(auxDeleted, localAuxRemoved),
    };
  }

  async function handleResetAllData(): Promise<{ deletedCount: number }> {
    if (!uid) return { deletedCount: 0 };

    const localAuxFallbackCount =
      goals.length +
      debts.length +
      shoppingItems.length +
      assets.length +
      transfers.length +
      eventPlans.length +
      warranties.length +
      sinkingFunds.length +
      allowances.length +
      staplePrices.length +
      recurringRules.length;

    // Clear localStorage and React states first so empty cloud snapshots never re-migrate old local items.
    setGoals([]);
    saveGoals(uid, []);
    setDebts([]);
    saveDebts(uid, []);
    setShoppingItems([]);
    saveShoppingItems(uid, []);
    setAssets([]);
    saveAssets(uid, []);
    setTransfers([]);
    saveTransfers(uid, []);
    setEventPlans([]);
    saveEventBudgets(uid, []);
    setWarranties([]);
    saveWarrantyItems(uid, []);
    setSinkingFunds([]);
    saveSinkingFunds(uid, []);
    setAllowances([]);
    saveAllowances(uid, []);
    setStaplePrices([]);
    saveStaplePrices(uid, []);
    setRecurringRules([]);
    saveRecurringRules(uid, []);
    setClosedMonths([]);
    saveClosedMonths(uid, []);

    knownCloudIdsRef.current = {};
    autoPostedSessionRef.current.clear();
    setAutoPostNotice(null);
    setDismissedIds([]);
    saveDismissedNotificationIds([]);

    const cloudDeleted = await resetAllUserFirestoreData(uid);
    return {
      deletedCount: Math.max(cloudDeleted, localAuxFallbackCount),
    };
  }

  const SIMPLE_MODE_TABS: ActiveTab[] = [
    'overview',
    'ledger',
    'sources',
    'reminders',
    'budgets',
    'shopping',
  ];
  const visibleNavItems = simpleMode
    ? NAV_ITEMS.filter((i) => SIMPLE_MODE_TABS.includes(i.id))
    : NAV_ITEMS;
  const activeNavLabel = NAV_ITEMS.find((n) => n.id === activeTab)?.label || 'Ringkasan';
  const showDesktopSidebar = layout === 'sidebar';
  const activeNotifCount = activeNotifications.length;
  const financeNavItems = visibleNavItems.filter((i) => i.group === 'finance');
  const utilityNavItems = visibleNavItems.filter((i) => i.group === 'utility');
  const topNavPrimaryItems = visibleNavItems.filter((i) => TOPNAV_PRIMARY_TABS.includes(i.id));
  const topNavMoreItems = visibleNavItems.filter((i) => TOPNAV_MORE_TABS.includes(i.id));
  const activeTopNavMoreItem = topNavMoreItems.find((i) => i.id === activeTab) || null;
  const activeTabletMoreMeta = !TOPNAV_PRIMARY_TABS.includes(activeTab)
    ? NAV_ITEMS.find((i) => i.id === activeTab) || null
    : null;
  const mobilePrimaryNavItems = NAV_ITEMS.filter((i) => MOBILE_PRIMARY_TABS.includes(i.id));
  const isMobileMoreTabActive = !MOBILE_PRIMARY_TABS.includes(activeTab);

  const anyMediaPlaying = audioState.isPlaying || deviceMediaState.isPlaying;
  const isStreamMiniMode = Boolean(audioState.sourceKind);
  const isDeviceMiniMode =
    !isStreamMiniMode &&
    (deviceMediaState.isPlaying || (deviceMediaHasSession && Boolean(deviceMediaState.activeTitle)));
  const showFloatingMiniPlayer =
    activeTab !== 'media' && (isStreamMiniMode || isDeviceMiniMode);
  const miniPlayerTitle = isStreamMiniMode
    ? audioState.sourceKind === 'music'
      ? audioState.track?.title
      : audioState.station?.name
    : deviceMediaState.activeTitle;
  const miniPlayerIsPlaying = isStreamMiniMode
    ? audioState.isPlaying
    : deviceMediaState.isPlaying;

  return (
    <div className="min-h-screen bg-canvas text-ink flex">
      {/* Desktop Sidebar (Sidebar Klasik layout only) */}
      {showDesktopSidebar && (
        <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-surface border-r border-line print:hidden">
          <div className="h-16 px-5 flex items-center justify-between gap-2 border-b border-line">
            <button
              type="button"
              onClick={() => openAppearance('branding')}
              className="group flex items-center gap-2 min-w-0 text-left"
              title="Klik untuk ganti nama header"
            >
              <span className="text-lg font-bold tracking-tight text-ink truncate">
                {branding.appName}
              </span>
              <Pencil className="w-3.5 h-3.5 text-ink-subtle opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
            </button>
          </div>

          <nav className="flex-1 px-4 py-5 space-y-5 overflow-y-auto">
            <div className="space-y-1">
              <p className="px-3 pb-1 text-[11px] font-semibold text-ink-subtle">
                Keuangan Keluarga
              </p>
              {financeNavItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateToTab(item.id)}
                    className={`relative w-full flex items-center justify-between gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                      active ? 'text-brand-ink' : 'text-ink-muted hover:bg-surface-hover hover:text-ink'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="desktopNavIndicator"
                        transition={NAV_INDICATOR_SPRING}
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
            </div>

            <div className="space-y-1 pt-3 border-t border-line-subtle">
              <p className="px-3 pb-1 text-[11px] font-semibold text-ink-subtle">
                Media & Informasi
              </p>
              {utilityNavItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateToTab(item.id)}
                    className={`relative w-full flex items-center justify-between gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                      active ? 'text-brand-ink' : 'text-ink-muted hover:bg-surface-hover hover:text-ink'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="desktopNavIndicator"
                        transition={NAV_INDICATOR_SPRING}
                        className="absolute inset-0 bg-brand-soft rounded-lg -z-10"
                      />
                    )}
                    <span className="flex items-center gap-3">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${active ? 'text-brand' : 'text-ink-subtle'}`}
                      />
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'media' && anyMediaPlaying && (
                      <span className="text-[11px] font-medium text-brand-ink">Aktif</span>
                    )}
                    {item.id === 'changelog' && hasPendingGithubUpdate && (
                      <span className="text-[11px] font-mono font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                        +{pendingGithubCommitCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </nav>

          <div className="p-4 border-t border-line space-y-2">
            <div className="px-2 pb-1">
              <p className="text-sm font-semibold text-ink truncate">
                {profile?.familyName || 'Keluarga Saya'}
              </p>
              <p className="text-xs text-ink-subtle truncate">{user.email}</p>
            </div>
            <PWAInstallButton appName={branding.appName} variant="sidebar" />
            <button
              type="button"
              onClick={() => setPinSettingsOpen(true)}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-ink-muted hover:text-ink hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-brand" />
              <span>Pusat Keamanan</span>
            </button>
            <button
              type="button"
              onClick={() => openAppearance('appearance')}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-ink-muted hover:text-ink hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap"
            >
              <Palette className="w-3.5 h-3.5 text-brand" />
              <span>Header, Tema & Banner</span>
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
      <div
        className={`flex-1 flex flex-col min-w-0 ${
          showDesktopSidebar ? 'lg:pl-64 print:lg:pl-0' : ''
        } ${pdfReportModalOpen ? 'print:hidden' : ''}`}
      >
        {/* Top Bar (52px native app bar on mobile, 64px on desktop) */}
        <header className="h-[52px] lg:h-16 bg-surface/92 backdrop-blur-xl border-b border-line/80 sticky top-0 z-30 print:hidden">
          <div
            className={`h-full px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-2.5 lg:gap-3 ${
              showDesktopSidebar ? '' : 'max-w-7xl mx-auto w-full'
            }`}
          >
            <div className="flex items-center gap-1.5 sm:gap-2 text-sm min-w-0">
              {activeTab !== 'overview' && (
                <button
                  type="button"
                  onClick={() => navigateToTab('overview')}
                  aria-label="Kembali ke Ringkasan"
                  className="md:hidden -ml-1.5 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-ink hover:bg-surface-hover active:scale-95 transition-all shrink-0"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
              )}
              {activeTab !== 'overview' && (
                <h1 className="md:hidden text-base font-semibold tracking-tight text-ink truncate">
                  {activeNavLabel}
                </h1>
              )}
              <button
                type="button"
                onClick={() => openAppearance('branding')}
                title="Klik untuk ganti nama header"
                className={`${activeTab !== 'overview' ? 'hidden md:flex' : 'flex'} ${
                  showDesktopSidebar ? 'lg:hidden' : ''
                } group items-center gap-1.5 text-[17px] sm:text-lg font-bold tracking-tight text-ink whitespace-nowrap shrink-0 min-w-0 min-h-[40px] px-1 md:px-0`}
              >
                <span className="truncate max-w-[190px] sm:max-w-[200px] lg:max-w-[260px]">
                  {branding.appName}
                </span>
                <Pencil className="hidden md:inline w-3.5 h-3.5 text-ink-subtle opacity-60 group-hover:opacity-100 shrink-0" />
              </button>
              {showDesktopSidebar && (
                <>
                  <button
                    type="button"
                    onClick={() => openAppearance('branding')}
                    title="Ganti nama header"
                    className="hidden lg:inline text-ink-subtle hover:text-ink transition-colors truncate max-w-[220px]"
                  >
                    {branding.appName}
                  </button>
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
                <span className="px-1.5 lg:px-2 text-xs font-medium text-ink whitespace-nowrap tabular-nums min-w-[96px] lg:min-w-[116px] text-center">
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
                data-tour="header-search"
                onClick={() => setCommandPaletteOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] min-w-[40px] xl:px-3 text-xs font-medium text-ink-muted sm:bg-surface sm:border sm:border-line hover:text-ink hover:bg-surface-hover active:scale-95 rounded-full sm:rounded-lg transition-all shrink-0"
                aria-label="Cari cepat menu dan transaksi (Ctrl+K)"
                title="Cari Cepat (Ctrl+K)"
              >
                <Search className="w-5 h-5 sm:w-4 sm:h-4 shrink-0" />
                <span className="hidden xl:inline">Cari</span>
                <span className="hidden xl:inline font-mono text-[10px] text-ink-subtle border border-line-subtle rounded px-1">
                  Ctrl+K
                </span>
              </button>

              <button
                type="button"
                onClick={handleTogglePrivacyMask}
                className={`inline-flex items-center justify-center min-h-[40px] min-w-[40px] sm:border rounded-full sm:rounded-lg active:scale-95 transition-all shrink-0 ${
                  privacyMasked
                    ? 'bg-brand-soft text-brand-ink sm:border-brand/30'
                    : 'text-ink-muted sm:bg-surface sm:border-line hover:text-ink hover:bg-surface-hover'
                }`}
                aria-label={privacyMasked ? 'Tampilkan nominal saldo' : 'Samarkan nominal saldo'}
                title={privacyMasked ? 'Tampilkan Nominal (Privasi Aktif)' : 'Samarkan Nominal (Mode Privasi)'}
              >
                {privacyMasked ? <EyeOff className="w-5 h-5 sm:w-4 sm:h-4" /> : <Eye className="w-5 h-5 sm:w-4 sm:h-4" />}
              </button>

              <button
                type="button"
                onClick={() => setPinSettingsOpen(true)}
                className={`hidden sm:inline-flex items-center justify-center min-h-[40px] min-w-[40px] border rounded-lg transition-colors shrink-0 ${
                  hasPinConfigured
                    ? 'bg-brand-soft text-brand-ink border-brand/30'
                    : 'text-ink-muted bg-surface border-line hover:text-ink hover:bg-surface-hover'
                }`}
                aria-label="Kunci PIN keamanan aplikasi"
                title={hasPinConfigured ? 'Kunci PIN Aktif · Klik untuk atur/kunci' : 'Atur Kunci PIN Aplikasi'}
              >
                {hasPinConfigured ? <ShieldCheck className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              </button>

              <button
                type="button"
                data-tour="header-notifications"
                onClick={() => setNotificationsOpen(true)}
                className="relative inline-flex items-center justify-center min-h-[40px] min-w-[40px] text-ink-muted sm:bg-surface sm:border sm:border-line hover:text-ink hover:bg-surface-hover active:scale-95 rounded-full sm:rounded-lg transition-all shrink-0"
                aria-label={
                  activeNotifCount > 0
                    ? `Buka notifikasi (${activeNotifCount} pengingat)`
                    : 'Buka notifikasi'
                }
                title="Notifikasi & Pengingat"
              >
                <Bell className="w-5 h-5 sm:w-4 sm:h-4" />
                {activeNotifCount > 0 && (
                  <span className="absolute top-0.5 right-0.5 sm:-top-1.5 sm:-right-1.5 min-w-[17px] h-[17px] sm:min-w-[18px] sm:h-[18px] px-1 flex items-center justify-center rounded-full bg-red-600 text-white text-[10px] font-mono font-semibold tabular-nums leading-none ring-2 ring-surface sm:ring-0">
                    {activeNotifCount > 9 ? '9+' : activeNotifCount}
                  </span>
                )}
              </button>

              <PWAInstallButton appName={branding.appName} variant="header" />

              {hasPendingGithubUpdate && (
                <button
                  type="button"
                  onClick={() => navigateToTab('changelog')}
                  title={`Tersedia ${pendingGithubCommitCount} commit baru di branch ${githubStatus?.branch || githubConfig.branch}`}
                  className="hidden sm:inline-flex items-center gap-1.5 px-2.5 min-h-[40px] text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border border-amber-300/70 dark:border-amber-700/60 hover:opacity-90 rounded-lg transition-opacity whitespace-nowrap shrink-0"
                >
                  <GitBranch className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden lg:inline">Update Repo</span>
                  <span className="font-mono font-semibold tabular-nums">
                    +{pendingGithubCommitCount}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => openAppearance('appearance')}
                className={`hidden ${
                  showDesktopSidebar ? '' : 'lg:inline-flex'
                } items-center justify-center gap-1.5 min-h-[40px] min-w-[40px] px-3 text-xs font-medium text-ink-muted bg-surface border border-line hover:text-ink hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap shrink-0`}
                aria-label="Pengaturan header, tema dan banner"
                title="Header, Tema & Banner"
              >
                <Palette className="w-4 h-4 text-brand shrink-0" />
                <span>Tampilan</span>
              </button>

              <motion.button
                type="button"
                data-tour="quick-add-btn"
                whileTap={{ scale: 0.97 }}
                onClick={() => openNewTransaction('expense')}
                className="hidden lg:inline-flex items-center justify-center gap-1.5 px-4 min-h-[40px] text-sm font-medium text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors whitespace-nowrap shrink-0 shadow-xs"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>Catat Transaksi</span>
              </motion.button>

              <button
                type="button"
                onClick={() => setConfirmSignOutOpen(true)}
                className={`${
                  showDesktopSidebar ? 'lg:hidden' : ''
                } min-h-[40px] min-w-[40px] hidden sm:flex items-center justify-center text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-lg transition-colors`}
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
          } sticky top-14 lg:top-16 z-20 bg-surface/95 backdrop-blur-md border-b border-line print:hidden`}
        >
          <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-2 lg:gap-3">
            <div className="flex items-center gap-0.5 lg:gap-1 min-w-0 flex-1 lg:flex-initial">
              <div className="flex items-center gap-0.5 lg:gap-1 overflow-x-auto no-scrollbar">
                {topNavPrimaryItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  const tabletLabel =
                    item.id === 'sources'
                      ? 'Rekening'
                      : item.id === 'goals'
                        ? 'Target'
                        : item.id === 'reminders'
                          ? 'Tagihan'
                          : item.id === 'reports'
                            ? 'Laporan'
                            : item.label;
                  const desktopCompactLabel =
                    item.id === 'goals'
                      ? 'Target'
                      : item.id === 'reports'
                        ? 'Tren & PDF'
                        : item.label;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigateToTab(item.id)}
                      className={`relative flex items-center gap-1.5 px-2 md:px-2.5 lg:px-3 ${
                        layout === 'compact' ? 'py-2.5' : 'py-3'
                      } text-xs lg:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active ? 'text-brand-ink' : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-brand' : ''}`} />
                      <span className="lg:hidden">{tabletLabel}</span>
                      <span className="hidden lg:inline xl:hidden">{desktopCompactLabel}</span>
                      <span className="hidden xl:inline">{item.label}</span>
                      {item.id === 'reminders' && activeNotifCount > 0 && (
                        <span className="text-xs font-mono font-semibold tabular-nums text-red-600 dark:text-red-400">
                          {activeNotifCount}
                        </span>
                      )}
                      {active && (
                        <motion.span
                          layoutId="horizontalNavIndicator"
                          transition={NAV_INDICATOR_SPRING}
                          className="absolute bottom-0 inset-x-2 h-0.5 bg-brand rounded-full"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Overflow / Utility Menu Dropdown (Desktop Topnav & Compact only) */}
              <div ref={desktopMoreRef} className="hidden lg:block relative shrink-0">
                <button
                  type="button"
                  onClick={() => setDesktopMoreOpen((prev) => !prev)}
                  aria-expanded={desktopMoreOpen}
                  aria-haspopup="menu"
                  className={`relative flex items-center gap-1.5 px-2.5 lg:px-3 ${
                    layout === 'compact' ? 'py-2.5' : 'py-3'
                  } text-xs lg:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    activeTopNavMoreItem ? 'text-brand-ink' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {activeTopNavMoreItem ? (
                    <>
                      <activeTopNavMoreItem.icon className="w-3.5 h-3.5 shrink-0 text-brand" />
                      <span>
                        {activeTopNavMoreItem.id === 'media'
                          ? 'Media'
                          : activeTopNavMoreItem.label}
                      </span>
                    </>
                  ) : (
                    <span>Lainnya</span>
                  )}
                  <ChevronDown
                    className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                      desktopMoreOpen ? 'rotate-180' : ''
                    }`}
                  />
                  {activeTopNavMoreItem && (
                    <motion.span
                      layoutId="horizontalNavIndicator"
                      transition={NAV_INDICATOR_SPRING}
                      className="absolute bottom-0 inset-x-2 h-0.5 bg-brand rounded-full"
                    />
                  )}
                </button>

                <AnimatePresence>
                  {desktopMoreOpen && (
                    <motion.div
                      role="menu"
                      initial={{ opacity: 0, y: 6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 4, scale: 0.98 }}
                      transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute right-0 lg:left-0 mt-1.5 w-60 bg-surface border border-line rounded-xl shadow-xl p-1.5 z-40 space-y-1"
                    >
                      <p className="px-2.5 pt-1 pb-0.5 text-[11px] font-semibold text-ink-subtle">
                        Fitur & Integrasi
                      </p>
                      {topNavMoreItems
                        .filter(
                          (i) =>
                            i.id === 'shopping' ||
                            i.id === 'mealplan' ||
                            i.id === 'streak' ||
                            i.id === 'debts' ||
                            i.id === 'assets' ||
                            i.id === 'zakat' ||
                            i.id === 'sheets' ||
                            i.id === 'documents' ||
                            i.id === 'collab',
                        )
                        .map((item) => {
                          const Icon = item.icon;
                          const active = activeTab === item.id;
                          return (
                            <button
                              key={item.id}
                              role="menuitem"
                              type="button"
                              onClick={() => navigateToTab(item.id)}
                              className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                                active
                                  ? 'bg-brand-soft text-brand-ink'
                                  : 'text-ink-muted hover:bg-surface-hover hover:text-ink'
                              }`}
                            >
                              <span className="flex items-center gap-2.5">
                                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-brand' : 'text-ink-subtle'}`} />
                                <span>{item.label}</span>
                              </span>
                              {active && <Check className="w-3.5 h-3.5 text-brand shrink-0" />}
                            </button>
                          );
                        })}

                      <div className="my-1 border-t border-line-subtle" />

                      <p className="px-2.5 pt-0.5 pb-0.5 text-[11px] font-semibold text-ink-subtle">
                        Media & Informasi
                      </p>
                      {topNavMoreItems
                        .filter((i) => i.id === 'chat' || i.id === 'media' || i.id === 'guide' || i.id === 'changelog')
                        .map((item) => {
                          const Icon = item.icon;
                          const active = activeTab === item.id;
                          return (
                            <button
                              key={item.id}
                              role="menuitem"
                              type="button"
                              onClick={() => navigateToTab(item.id)}
                              className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                                active
                                  ? 'bg-brand-soft text-brand-ink'
                                  : 'text-ink-muted hover:bg-surface-hover hover:text-ink'
                              }`}
                            >
                              <span className="flex items-center gap-2.5">
                                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-brand' : 'text-ink-subtle'}`} />
                                <span>{item.label}</span>
                              </span>
                              <span className="flex items-center gap-1.5">
                                {item.id === 'media' && anyMediaPlaying && (
                                  <span className="text-[11px] font-medium text-brand-ink">Aktif</span>
                                )}
                                {item.id === 'changelog' && hasPendingGithubUpdate && (
                                  <span className="text-[11px] font-mono font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                                    +{pendingGithubCommitCount}
                                  </span>
                                )}
                                {active && <Check className="w-3.5 h-3.5 text-brand shrink-0" />}
                              </span>
                            </button>
                          );
                        })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Tablet Marketplace Icon Menu Launcher (< lg) */}
            <div className="lg:hidden pl-2.5 border-l border-line-subtle shrink-0">
              <button
                type="button"
                onClick={() => setMobileMoreOpen(true)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 my-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  activeTabletMoreMeta
                    ? 'bg-brand-soft text-brand-ink border border-brand/30'
                    : 'bg-surface-hover text-ink hover:bg-brand-soft hover:text-brand-ink border border-line'
                }`}
                aria-label="Buka semua menu layanan"
              >
                <LayoutGrid className="w-3.5 h-3.5 text-brand shrink-0" />
                <span>{activeTabletMoreMeta ? activeTabletMoreMeta.mobileLabel : 'Semua Menu'}</span>
              </button>
            </div>

            {!showDesktopSidebar && (
              <p className="hidden xl:block text-xs text-ink-subtle truncate max-w-[180px] shrink-0">
                {profile?.familyName || 'Keluarga Saya'}
              </p>
            )}
          </div>
        </nav>

        <main
          className={`flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-8 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-8 overflow-x-clip ${
            layout === 'compact' ? 'py-3.5 sm:py-5' : 'py-3.5 sm:py-8'
          }`}
        >
          {autoPostNotice && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-xl px-4 py-3 text-xs print:hidden">
              <div className="flex items-center gap-2.5 min-w-0">
                <Repeat className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <p className="text-emerald-900 dark:text-emerald-200">
                  <strong>{autoPostNotice.count} transaksi berulang otomatis</strong> dicatat bulan ini:{' '}
                  <span className="text-emerald-700 dark:text-emerald-300">
                    {autoPostNotice.titles.slice(0, 3).join(', ')}
                    {autoPostNotice.titles.length > 3 ? ` (+${autoPostNotice.titles.length - 3} lainnya)` : ''}
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    navigateToTab('ledger');
                    setAutoPostNotice(null);
                  }}
                  className="px-2.5 py-1.5 font-semibold text-emerald-800 dark:text-emerald-200 hover:underline"
                >
                  Lihat Buku Kas
                </button>
                <button
                  type="button"
                  onClick={() => setAutoPostNotice(null)}
                  className="p-1 text-emerald-700 dark:text-emerald-300 hover:opacity-75"
                  aria-label="Tutup pemberitahuan auto-post"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
          {waAutoNotice && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800/60 rounded-xl px-4 py-3 text-xs print:hidden">
              <div className="flex items-center gap-2.5 min-w-0">
                <MessageCircle className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                <p className="text-teal-950 dark:text-teal-100 font-medium">{waAutoNotice}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    navigateToTab('collab');
                    setWaAutoNotice(null);
                  }}
                  className="px-2.5 py-1.5 font-semibold text-teal-800 dark:text-teal-200 hover:underline"
                >
                  Pengaturan WA
                </button>
                <button
                  type="button"
                  onClick={() => setWaAutoNotice(null)}
                  className="p-1 text-teal-700 dark:text-teal-300 hover:opacity-75"
                  aria-label="Tutup pemberitahuan WhatsApp otomatis"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
          {!TABS_WITHOUT_MONTH_FILTER.includes(activeTab) && (
            <div className="sm:hidden mb-3.5 flex items-center justify-between bg-surface border border-line/90 rounded-2xl px-1 py-0.5 shadow-[0_1px_4px_rgba(15,23,42,0.04)] print:hidden">
              <button
                type="button"
                onClick={() => setMonthKey((prev) => shiftMonthKey(prev, -1))}
                className="min-h-[42px] min-w-[42px] flex items-center justify-center text-ink-muted hover:text-ink hover:bg-surface-hover active:scale-95 rounded-full transition-all"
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
                className="min-h-[42px] min-w-[42px] flex items-center justify-center text-ink-muted hover:text-ink hover:bg-surface-hover active:scale-95 rounded-full transition-all"
                aria-label="Bulan berikutnya"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          <AnimatePresence
            mode="wait"
            initial={false}
            custom={tabDirection}
            onExitComplete={() => {
              if (activeTabRef.current === 'media') {
                setMediaVisible(true);
              }
            }}
          >
            {activeTab !== 'media' && (
              <motion.div
                key={activeTab}
                custom={tabDirection}
                variants={
                  shouldReduceMotion ? mainPageReducedMotionVariants : mainPageTransitionVariants
                }
                initial="enter"
                animate="center"
                exit="exit"
              >
              <Suspense
                fallback={
                  <div className="bg-surface border border-line rounded-xl p-10 text-center text-sm text-ink-subtle">
                    Memuat halaman...
                  </div>
                }
              >
              {activeTab === 'overview' && (
                <OverviewView
                  layout={layout}
                  monthKey={monthKey}
                  familyName={profile?.familyName || branding.appName}
                  loading={dataLoading}
                  transactions={transactions}
                  monthTransactions={monthTransactions}
                  fundingSources={fundingSources}
                  memberOptions={memberOptions}
                  transfers={transfers}
                  budgets={budgets}
                  reminders={reminders}
                  goals={goals}
                  debts={debts}
                  sinkingFunds={sinkingFunds}
                  expenseCategories={effectiveCategories.expenseCategories}
                  categoryColorMap={effectiveCategories.categoryColorMap}
                  closedMonthRecord={currentClosedMonthRecord}
                  seeding={seeding}
                  bannerSettings={bannerSettings}
                  cloudSyncStatus={cloudSyncStatus}
                  activeNotifCount={activeNotifCount}
                  onSeedSample={handleSeedSample}
                  onOpenNewTransaction={openNewTransaction}
                  onOpenPrefilledTransaction={handleRecordZakatOrThrToLedger}
                  onQuickSaveTransaction={handleQuickSaveFromAiBar}
                  onOpenNewSource={openNewSource}
                  onOpenTransfer={() => setTransferModalOpen(true)}
                  onEditTransaction={openEditTransaction}
                  onDuplicateTransaction={handleDuplicateTransaction}
                  onDeleteTransaction={setDeletingTx}
                  onNavigateLedgerCategory={(cat) => {
                    setLedgerCategoryFilter(cat);
                    setActiveTab('ledger');
                  }}
                  onNavigateTab={navigateToTab}
                  onOpenCalendarView={openCalendarTab}
                  onOpenSimulatorsView={openSimulatorTab}
                  onOpenBannerSettings={() => openAppearance('banner')}
                  onOpenImportMarketplace={() => handleOpenImportModal('marketplace')}
                  onOpenAllMenus={() => setMobileMoreOpen(true)}
                  onOpenMonthlyPdfReport={openMonthlyPdfReport}
                  onOpenWrapped={() => setWrappedModalOpen(true)}
                  onApplyBudgetSuggestion={handleSaveBudget}
                  showTourPrompt={!tourSeen && !tourOpen}
                  onStartTour={() => {
                    setActiveTab('overview');
                    setTourOpen(true);
                  }}
                  onDismissTourPrompt={() => {
                    setTourSeen(true);
                    try {
                      window.localStorage.setItem('apdb_app_tour_seen_v1', '1');
                    } catch {
                      // ignore storage errors
                    }
                  }}
                />
              )}

              {activeTab === 'ledger' && (
                <LedgerView
                  layout={layout}
                  monthKey={monthKey}
                  familyName={profile?.familyName || branding.appName}
                  transactions={transactions}
                  fundingSources={fundingSources}
                  memberOptions={memberOptions}
                  expenseCategories={effectiveCategories.expenseCategories}
                  incomeCategories={effectiveCategories.incomeCategories}
                  closedMonthRecord={currentClosedMonthRecord}
                  initialCategoryFilter={ledgerCategoryFilter}
                  onClearInitialCategory={() => setLedgerCategoryFilter('all')}
                  onOpenNewTransaction={openNewTransaction}
                  onOpenPrefilledTransaction={handleRecordZakatOrThrToLedger}
                  onQuickSaveTransaction={handleQuickSaveFromAiBar}
                  onOpenImportCsv={() => handleOpenImportModal('csv')}
                  onEditTransaction={openEditTransaction}
                  onDuplicateTransaction={handleDuplicateTransaction}
                  onDeleteTransaction={setDeletingTx}
                  onMarkReimburseSettled={handleMarkReimburseSettled}
                  onBatchUpdateCategory={handleBatchUpdateCategory}
                  onBatchDeleteTransactions={(txs) => setDeletingBatchTxs(txs)}
                  onOpenMonthlyPdfReport={openMonthlyPdfReport}
                />
              )}

              {activeTab === 'sources' && (
                <FundingSourcesView
                  fundingSources={fundingSources}
                  transactions={transactions}
                  transfers={transfers}
                  lowBalanceThresholds={lowBalanceThresholds}
                  onSaveLowBalanceThreshold={handleSaveLowBalanceThreshold}
                  onOpenNewSource={openNewSource}
                  onOpenTransfer={() => setTransferModalOpen(true)}
                  onEditSource={openEditSource}
                  onDeleteSource={setDeletingSource}
                  onDeleteTransfer={handleDeleteTransfer}
                  onReconcileAdjustment={handleRecordZakatOrThrToLedger}
                />
              )}

              {activeTab === 'goals' && (
                <GoalsView
                  goals={goals}
                  sinkingFunds={sinkingFunds}
                  fundingSources={fundingSources}
                  transactions={transactions}
                  transfers={transfers}
                  onSaveGoal={handleSaveGoal}
                  onDeleteGoal={handleDeleteGoal}
                  onRecordContribution={handleRecordGoalContribution}
                  onCreateDebtFromSim={handleSaveDebt}
                  onSaveSinkingFund={handleSaveSinkingFund}
                  onDeleteSinkingFund={handleDeleteSinkingFund}
                  onSeedSampleSinkingFunds={handleSeedSampleSinkingFunds}
                  onRecordSinkingToLedger={handleRecordZakatOrThrToLedger}
                  initialViewMode={goalInitialViewMode}
                  initialSimKind={goalInitialSimKind}
                />
              )}

              {activeTab === 'reminders' && (
                <RemindersView
                  layout={layout}
                  monthKey={monthKey}
                  uid={uid}
                  reminders={reminders}
                  transactions={transactions}
                  debts={debts}
                  fundingSources={fundingSources}
                  memberOptions={memberOptions}
                  recurringRules={recurringRules}
                  onSaveRecurringRules={handleSaveRecurringRules}
                  onRunRecurringNow={handleRunRecurringNow}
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
                  onQuickAddOnDate={(dateStr) => openNewTransaction('expense', dateStr)}
                  onQuickAddIncomeOnDate={(dateStr) => openNewTransaction('income', dateStr)}
                  initialSubTab={reminderInitialSubTab}
                  transfers={transfers}
                />
              )}

              {activeTab === 'budgets' && (
                <BudgetsView
                  uid={uid}
                  layout={layout}
                  monthKey={monthKey}
                  monthTransactions={monthTransactions}
                  allTransactions={transactions}
                  budgets={budgets}
                  expenseCategories={effectiveCategories.expenseCategories}
                  categoryColorMap={effectiveCategories.categoryColorMap}
                  customCategoriesConfig={customCategoriesConfig}
                  onUpdateCustomCategoriesConfig={handleUpdateCustomCategoriesConfig}
                  defaultSourceId={fundingSources[0]?.id || ''}
                  memberOptions={memberOptions}
                  allowances={allowances}
                  goals={goals}
                  syncedEventPlans={eventPlans}
                  onSaveBudget={handleSaveBudget}
                  onApplySalarySplitBudgets={handleApplySalarySplitBudgets}
                  onSaveAllowance={handleSaveAllowance}
                  onDeleteAllowance={handleDeleteAllowance}
                  onSaveEventPlan={handleSaveEventPlan}
                  onDeleteEventPlan={handleDeleteEventPlan}
                  onRecordEventExpense={handleRecordZakatOrThrToLedger}
                  onRecordGoalContribution={handleRecordGoalContribution}
                />
              )}

              {activeTab === 'shopping' && (
                <ShoppingWishlistView
                  items={shoppingItems}
                  staplePrices={staplePrices}
                  fundingSources={fundingSources}
                  memberOptions={memberOptions}
                  onSaveItem={handleSaveShoppingItem}
                  onUpdateItem={handleUpdateShoppingItem}
                  onToggleChecked={handleToggleShoppingChecked}
                  onDeleteItem={handleDeleteShoppingItem}
                  onClearChecked={handleClearCheckedShopping}
                  onPurchaseToLedger={handlePurchaseShoppingToLedger}
                  onCheckoutCartBatch={handleCheckoutCartBatch}
                  onSaveStaplePrice={handleSaveStaplePrice}
                  onDeleteStaplePrice={handleDeleteStaplePrice}
                  onOpenMarketplaceImport={() => handleOpenImportModal('marketplace')}
                  onOpenMealPlanner={() => navigateToTab('mealplan')}
                />
              )}

              {activeTab === 'mealplan' && uid && (
                <MealPlannerView
                  uid={uid}
                  monthKey={monthKey}
                  budgets={budgets}
                  monthTransactions={monthTransactions}
                  shoppingItems={shoppingItems}
                  onSaveShoppingItem={handleSaveShoppingItem}
                  onNavigateTab={navigateToTab}
                  audioState={audioState}
                  musicTracks={allMusicTracks}
                  radioStations={allRadioStations}
                  onToggleTrack={(track) => {
                    if (audioState.sourceKind === 'music' && audioState.track?.id === track.id) {
                      handleTogglePlayPause();
                    } else {
                      handlePlayTrack(track);
                    }
                  }}
                  onToggleStation={(station) => {
                    if (audioState.sourceKind === 'radio' && audioState.station?.id === station.id) {
                      handleTogglePlayPause();
                    } else {
                      handlePlayStation(station);
                    }
                  }}
                  onStopAudio={handleStopAudio}
                />
              )}

              {activeTab === 'debts' && (
                <DebtsView
                  uid={uid}
                  memberOptions={memberOptions}
                  items={debts}
                  onSaveItem={handleSaveDebt}
                  onDeleteItem={handleDeleteDebt}
                  onRecordPaymentToLedger={handleRecordDebtPaymentToLedger}
                  onRecordArisanToLedger={handleRecordArisanToLedger}
                />
              )}

              {activeTab === 'assets' && (
                <AssetsNetWorthView
                  uid={uid}
                  assets={assets}
                  goldPricePerGram={goldPricePerGram}
                  fundingSources={fundingSources}
                  transactions={transactions}
                  transfers={transfers}
                  debts={debts}
                  syncedWarranties={warranties}
                  syncedFxRates={fxRates}
                  onSaveAsset={handleSaveAsset}
                  onDeleteAsset={handleDeleteAsset}
                  onUpdateGoldPrice={handleUpdateGoldPrice}
                  onSaveWarrantyItem={handleSaveWarranty}
                  onDeleteWarrantyItem={handleDeleteWarranty}
                  onUpdateFxRates={handleUpdateFxRates}
                  onNavigateTab={navigateToTab}
                />
              )}

              {activeTab === 'reports' && (
                <ReportsView
                  appName={branding.appName}
                  familyName={profile?.familyName || 'Keluarga Saya'}
                  displayName={profile?.displayName || user.displayName || undefined}
                  monthKey={monthKey}
                  transactions={transactions}
                  fundingSources={fundingSources}
                  budgets={budgets}
                  goals={goals}
                  transfers={transfers}
                  reminders={reminders}
                  debts={debts}
                  sinkingFunds={sinkingFunds}
                  expenseCategories={effectiveCategories.expenseCategories}
                  categoryColorMap={effectiveCategories.categoryColorMap}
                  closedMonths={closedMonths}
                  onCloseMonth={handleCloseMonth}
                  onReopenMonth={handleReopenMonth}
                  onNavigateTab={navigateToTab}
                  onOpenMonthlyPdfReport={openMonthlyPdfReport}
                  onOpenWrapped={() => setWrappedModalOpen(true)}
                  onApplyBudgetSuggestion={handleSaveBudget}
                />
              )}

              {activeTab === 'streak' && uid && (
                <StreakHematView
                  uid={uid}
                  monthKey={monthKey}
                  familyName={profile?.familyName || branding.appName}
                  transactions={transactions}
                  goals={goals}
                  reminders={reminders}
                  expenseCategories={effectiveCategories.expenseCategories}
                  onRecordGoalContribution={handleRecordGoalContribution}
                  onNavigateTab={navigateToTab}
                  onOpenWrapped={() => setWrappedModalOpen(true)}
                />
              )}

              {activeTab === 'zakat' && (
                <ZakatThrView
                  uid={uid || 'default'}
                  monthIncomeTotal={monthIncomeTotal}
                  totalBalance={totalCurrentBalance}
                  defaultSourceId={fundingSources[0]?.id || ''}
                  assets={assets}
                  debts={debts}
                  goldPricePerGram={goldPricePerGram}
                  onRecordToLedger={handleRecordZakatOrThrToLedger}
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

              {activeTab === 'documents' && user && (
                <DocumentVaultView
                  uid={uid || undefined}
                  displayName={profile?.displayName || user.displayName || 'Anggota Keluarga'}
                  familyMembers={collabSettings.members.map((m) => m.name)}
                  privacyMasked={privacyMasked}
                  browserNotifEnabled={browserNotifEnabled}
                  onToggleBrowserNotif={handleToggleBrowserNotif}
                  onDocumentAlertsSynced={setCachedDocAlerts}
                />
              )}

              {activeTab === 'collab' && uid && (
                <FamilyCollabView
                  uid={uid}
                  userEmail={user.email || ''}
                  displayName={profile?.displayName || user.displayName || 'Anggota Keluarga'}
                  familyName={profile?.familyName || 'Keluarga Saya'}
                  monthKey={monthKey}
                  collabSettings={collabSettings}
                  fundingSources={fundingSources}
                  transactions={transactions}
                  budgets={budgets}
                  reminders={reminders}
                  goals={goals}
                  transfers={transfers}
                  shoppingItems={shoppingItems}
                  debts={debts}
                  assets={assets}
                  chatRooms={chatRooms}
                  selectedChatRoomId={selectedChatRoomId}
                  onSelectChatRoom={setSelectedChatRoomId}
                  liveNotifications={liveNotifications}
                  cloudSyncNeedsRulesDeploy={cloudSyncNeedsRulesDeploy}
                  onUpdateCollabSettings={handleUpdateCollabSettings}
                  onUpdateFamilyName={handleUpdateFamilyName}
                  onImportFamilyPackage={handleImportFamilyPackage}
                  onImportBatchTransactions={handleImportBatchTransactions}
                  onOpenMarketplaceImport={() => handleOpenImportModal('marketplace')}
                  onOpenLiveChat={() => navigateToTab('chat')}
                  onResetSampleData={handleResetSampleData}
                  onResetAllData={handleResetAllData}
                />
              )}

              {activeTab === 'chat' && user && (
                <FamilyChatView
                  user={user}
                  displayName={profile?.displayName || user.displayName || 'Anggota Keluarga'}
                  familyName={profile?.familyName || 'Keluarga Saya'}
                  rooms={chatRooms}
                  selectedRoomId={selectedChatRoomId}
                  onSelectRoom={setSelectedChatRoomId}
                  transactions={transactions}
                  reminders={reminders}
                />
              )}

              {activeTab === 'guide' && (
                <GuideView
                  onNavigateTab={navigateToTab}
                  onStartTour={() => {
                    setActiveTab('overview');
                    window.setTimeout(() => setTourOpen(true), 60);
                  }}
                />
              )}

              {activeTab === 'changelog' && (
                <ChangelogView
                  githubConfig={githubConfig}
                  githubStatus={githubStatus}
                  githubChecking={githubChecking}
                  githubError={githubError}
                  onUpdateGithubConfig={handleUpdateGithubConfig}
                  onCheckGithubNow={() => runGithubSyncCheck()}
                  onMarkGithubSynced={handleMarkGithubSynced}
                />
              )}
              </Suspense>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Keep MediaView persistently mounted once opened so songs & device playlists keep playing across menu switches */}
          {hasMountedMedia && (
            <motion.div
              initial={false}
              animate={
                mediaVisible && activeTab === 'media'
                  ? { opacity: 1, x: 0, y: 0, scale: 1 }
                  : shouldReduceMotion
                    ? { opacity: 0, x: 0, y: 0, scale: 1 }
                    : { opacity: 0, x: tabDirection * 20, y: 6, scale: 0.994 }
              }
              transition={shouldReduceMotion ? { duration: 0.1 } : PAGE_TRANSITION_SPRING}
              className={
                mediaVisible && activeTab === 'media'
                  ? 'block'
                  : 'h-0 overflow-hidden pointer-events-none select-none'
              }
              aria-hidden={!(mediaVisible && activeTab === 'media')}
            >
              <MediaView
                audioState={audioState}
                musicTracks={allMusicTracks}
                radioStations={allRadioStations}
                youtubeItems={allYoutubeItems}
                activeYoutubeId={activeYoutubeId}
                eqSettings={eqSettings}
                onChangeEqSettings={setEqSettings}
                getAmbientFrequencyData={(target) =>
                  ambientEngineRef.current?.getFrequencyData(target) ?? false
                }
                sleepTimer={{
                  activeDurationMin: sleepTimerDurationMin,
                  remainingSec: sleepTimerRemainingSec,
                  isActive: sleepTimerEndAt !== null,
                  finishedNotice: sleepTimerFinishedNotice,
                  stopSignal: sleepStopSignal,
                }}
                onStartSleepTimer={handleStartSleepTimer}
                onExtendSleepTimer={handleExtendSleepTimer}
                onCancelSleepTimer={handleCancelSleepTimer}
                onDismissSleepFinished={() => setSleepTimerFinishedNotice(false)}
                onPlayTrack={handlePlayTrack}
                onPlayStation={handlePlayStation}
                onTogglePlayPause={handleTogglePlayPause}
                onStopAudio={handleStopAudio}
                onNextTrack={handleNextTrack}
                onPrevTrack={handlePrevTrack}
                onChangeVolume={(vol) =>
                  setAudioState((prev) => ({ ...prev, volume: vol, muted: vol === 0 }))
                }
                onToggleMute={() =>
                  setAudioState((prev) => ({ ...prev, muted: !prev.muted }))
                }
                onAddMusicTrack={handleAddMusicTrack}
                onDeleteMusicTrack={handleDeleteMusicTrack}
                onAddRadioStation={handleAddRadioStation}
                onDeleteRadioStation={handleDeleteRadioStation}
                onSelectYoutube={setActiveYoutubeId}
                onAddYoutubeItem={handleAddYoutubeItem}
                onDeleteYoutubeItem={handleDeleteYoutubeItem}
                onDeviceMediaStateChange={setDeviceMediaState}
                onRegisterDeviceMediaController={handleRegisterDeviceMediaController}
              />
            </motion.div>
          )}
        </main>
      </div>

      {/* Persistent Compact Mini-Player when Musik/Radio/Perangkat is playing outside Media tab */}
      <AnimatePresence>
        {showFloatingMiniPlayer && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="fixed bottom-[calc(5.1rem+env(safe-area-inset-bottom))] md:bottom-5 right-3 left-3 md:left-auto md:w-96 z-30 bg-surface/95 backdrop-blur-lg border border-line rounded-2xl md:rounded-xl px-3.5 py-2.5 shadow-lg flex items-center justify-between gap-2.5 print:hidden"
          >
            <button
              type="button"
              onClick={() => navigateToTab('media')}
              className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
            >
              <span className="w-8 h-8 rounded-lg bg-brand-soft text-brand flex items-center justify-center shrink-0">
                {isStreamMiniMode && audioState.sourceKind === 'radio' ? (
                  <Radio className="w-4 h-4" />
                ) : (
                  <Disc3 className={`w-4 h-4 ${miniPlayerIsPlaying ? 'animate-spin' : ''}`} />
                )}
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-ink truncate">
                  {miniPlayerTitle || 'Audio Aktif'}
                </span>
                <span className="block text-[11px] text-ink-subtle truncate tabular-nums">
                  {isStreamMiniMode && audioState.buffering
                    ? 'Menghubungkan...'
                    : miniPlayerIsPlaying
                      ? isDeviceMiniMode
                        ? 'Sedang diputar (Perangkat)'
                        : 'Sedang diputar'
                      : 'Dijeda'}
                  {sleepTimerEndAt !== null && sleepTimerRemainingSec > 0
                    ? ` · Tidur ${String(Math.floor(sleepTimerRemainingSec / 60)).padStart(2, '0')}:${String(sleepTimerRemainingSec % 60).padStart(2, '0')}`
                    : ' · Ketuk buka Media'}
                </span>
              </span>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              {(isDeviceMiniMode || audioState.sourceKind === 'music') && (
                <button
                  type="button"
                  onClick={() =>
                    isDeviceMiniMode ? deviceMediaCtrlRef.current?.prev() : handlePrevTrack()
                  }
                  className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-surface-hover transition-colors"
                  aria-label="Lagu sebelumnya"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  isDeviceMiniMode
                    ? deviceMediaCtrlRef.current?.togglePlayPause()
                    : handleTogglePlayPause()
                }
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-brand text-white hover:bg-brand-hover transition-colors"
                aria-label={miniPlayerIsPlaying ? 'Jeda audio' : 'Putar audio'}
              >
                {miniPlayerIsPlaying ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
              </button>
              {(isDeviceMiniMode || audioState.sourceKind === 'music') && (
                <button
                  type="button"
                  onClick={() =>
                    isDeviceMiniMode ? deviceMediaCtrlRef.current?.next() : handleNextTrack()
                  }
                  className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-surface-hover transition-colors"
                  aria-label="Lagu berikutnya"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (isDeviceMiniMode) {
                    deviceMediaCtrlRef.current?.stop();
                    setDeviceMediaHasSession(false);
                  } else {
                    handleStopAudio();
                  }
                }}
                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-ink-subtle hover:text-red-600 dark:hover:text-red-400 transition-colors"
                aria-label="Hentikan pemutaran"
              >
                <Square className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Native Bottom Thumb-Zone Navigation (64px + safe-area inset) */}
      <nav
        aria-label="Navigasi utama mobile"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-surface/92 backdrop-blur-xl border-t border-line/80 pb-safe shadow-[0_-4px_20px_-8px_rgba(15,23,42,0.1)] print:hidden"
      >
        <div className="h-16 grid grid-cols-5 items-center px-1">
          {mobilePrimaryNavItems.slice(0, 2).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateToTab(item.id)}
                className={`relative min-h-[44px] h-full flex flex-col items-center justify-center gap-0.5 px-1 active:scale-95 transition-all ${
                  active ? 'text-brand-ink font-semibold' : 'text-ink-subtle hover:text-ink'
                }`}
              >
                <span className="relative inline-flex items-center justify-center w-12 h-7 rounded-full">
                  {active && (
                    <motion.span
                      layoutId="mobileNavIndicator"
                      transition={NAV_INDICATOR_SPRING}
                      className="absolute inset-0 bg-brand-soft rounded-full"
                    />
                  )}
                  <Icon className={`relative w-[19px] h-[19px] ${active ? 'text-brand' : ''}`} />
                </span>
                <span className="text-[10px] leading-none whitespace-nowrap truncate max-w-full">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}

          {/* Center Raised Native App Quick-Add FAB */}
          <div className="flex flex-col items-center justify-end h-full pb-1.5">
            <motion.button
              type="button"
              data-tour="quick-add-btn"
              whileTap={{ scale: 0.92 }}
              onClick={() => openNewTransaction('expense')}
              aria-label="Catat transaksi baru"
              className="-mt-5 flex items-center justify-center w-[52px] h-[52px] rounded-2xl bg-brand text-white shadow-[0_8px_18px_-4px_rgba(15,118,110,0.5)] ring-4 ring-surface hover:bg-brand-hover transition-colors"
            >
              <Plus className="w-6 h-6" strokeWidth={2.4} />
            </motion.button>
            <span className="text-[10px] font-medium text-ink-subtle leading-none mt-1">Catat</span>
          </div>

          {mobilePrimaryNavItems.slice(2, 3).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateToTab(item.id)}
                className={`relative min-h-[44px] h-full flex flex-col items-center justify-center gap-0.5 px-1 active:scale-95 transition-all ${
                  active ? 'text-brand-ink font-semibold' : 'text-ink-subtle hover:text-ink'
                }`}
              >
                <span className="relative inline-flex items-center justify-center w-12 h-7 rounded-full">
                  {active && (
                    <motion.span
                      layoutId="mobileNavIndicator"
                      transition={NAV_INDICATOR_SPRING}
                      className="absolute inset-0 bg-brand-soft rounded-full"
                    />
                  )}
                  <Icon className={`relative w-[19px] h-[19px] ${active ? 'text-brand' : ''}`} />
                  {item.id === 'reminders' && activeNotifCount > 0 && (
                    <span className="absolute -top-0.5 right-1 min-w-[16px] h-[16px] px-1 flex items-center justify-center rounded-full bg-red-600 text-white text-[9px] font-mono font-semibold tabular-nums leading-none ring-2 ring-surface">
                      {activeNotifCount > 9 ? '9+' : activeNotifCount}
                    </span>
                  )}
                </span>
                <span className="text-[10px] leading-none whitespace-nowrap truncate max-w-full">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            data-tour="mobile-more-btn"
            onClick={() => setMobileMoreOpen(true)}
            className={`relative min-h-[44px] h-full flex flex-col items-center justify-center gap-0.5 px-1 active:scale-95 transition-all ${
              isMobileMoreTabActive ? 'text-brand-ink font-semibold' : 'text-ink-subtle hover:text-ink'
            }`}
            aria-label="Semua menu layanan"
          >
            <span className="relative inline-flex items-center justify-center w-12 h-7 rounded-full">
              {isMobileMoreTabActive && (
                <motion.span
                  layoutId="mobileNavIndicator"
                  transition={NAV_INDICATOR_SPRING}
                  className="absolute inset-0 bg-brand-soft rounded-full"
                />
              )}
              <LayoutGrid className={`relative w-[19px] h-[19px] ${isMobileMoreTabActive ? 'text-brand' : ''}`} />
            </span>
            <span className="text-[10px] leading-none whitespace-nowrap">Semua</span>
          </button>
        </div>
      </nav>

      {/* Mobile & Tablet Marketplace "Semua Layanan" Sheet */}
      <MarketplaceMenuSheet
        open={mobileMoreOpen}
        activeTab={activeTab}
        appName={branding.appName}
        userEmail={user.email || ''}
        activeNotifCount={activeNotifCount}
        hasPinConfigured={hasPinConfigured}
        audioPlaying={anyMediaPlaying}
        hasTransfers={fundingSources.length >= 2}
        onClose={() => setMobileMoreOpen(false)}
        onNavigateTab={navigateToTab}
        onOpenNewTransaction={openNewTransaction}
        onOpenTransfer={() => setTransferModalOpen(true)}
        onOpenImportMarketplace={() => handleOpenImportModal('marketplace')}
        onOpenAppearance={() => openAppearance('appearance')}
        onOpenPinSettings={() => setPinSettingsOpen(true)}
        onRequestSignOut={() => setConfirmSignOutOpen(true)}
      />

      {/* Modals */}
      <NotificationsModal
        open={notificationsOpen}
        uid={uid}
        familyName={profile?.familyName || branding.appName}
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
        onNavigateTab={navigateToTab}
        onClose={() => setNotificationsOpen(false)}
      />

      <AppearanceModal
        open={appearanceModalOpen}
        initialSection={appearanceInitialSection}
        theme={theme}
        layout={layout}
        branding={branding}
        bannerSettings={bannerSettings}
        simpleMode={simpleMode}
        onToggleSimpleMode={handleToggleSimpleMode}
        onSelectTheme={setTheme}
        onSelectLayout={setLayout}
        onSaveBranding={setBranding}
        onSaveBannerSettings={setBannerSettings}
        onClose={() => setAppearanceModalOpen(false)}
      />

      <QuickCommandModal
        open={commandPaletteOpen}
        navItems={visibleNavItems}
        transactions={transactions}
        onClose={() => setCommandPaletteOpen(false)}
        onNavigateTab={navigateToTab}
        onOpenNewTransaction={openNewTransaction}
        onOpenTransfer={() => setTransferModalOpen(true)}
        onOpenWrapped={() => setWrappedModalOpen(true)}
        onOpenMonthlyPdfReport={openMonthlyPdfReport}
        onEditTransaction={openEditTransaction}
        onDuplicateTransaction={handleDuplicateTransaction}
        onStartTour={() => {
          setActiveTab('overview');
          window.setTimeout(() => setTourOpen(true), 60);
        }}
      />

      <AppTourOverlay
        open={tourOpen}
        onClose={() => setTourOpen(false)}
        onComplete={() => {
          setTourOpen(false);
          setTourSeen(true);
          try {
            window.localStorage.setItem('apdb_app_tour_seen_v1', '1');
          } catch {
            // ignore storage errors
          }
        }}
        onNavigateTab={navigateToTab}
      />

      <TransactionModal
        open={txModalOpen}
        editingTransaction={editingTx}
        prefillTransaction={txPrefill}
        defaultType={txDefaultType}
        fundingSources={fundingSources}
        memberOptions={memberOptions}
        expenseCategories={effectiveCategories.expenseCategories}
        incomeCategories={effectiveCategories.incomeCategories}
        fxRates={fxRates}
        onAddCustomCategory={handleAddCustomCategory}
        onClose={() => {
          setTxModalOpen(false);
          setTxPrefill(null);
          setPayingReminderId(null);
          setPurchasingShoppingId(null);
        }}
        onSave={handleSaveTransaction}
      />

      <TransferModal
        open={transferModalOpen}
        fundingSources={fundingSources}
        transactions={transactions}
        transfers={transfers}
        memberOptions={memberOptions}
        onClose={() => setTransferModalOpen(false)}
        onSaveTransfer={handleSaveTransfer}
      />

      <ImportModal
        open={importModalOpen}
        initialTab={importInitialTab}
        fundingSources={fundingSources}
        memberOptions={memberOptions}
        reminders={reminders}
        debts={debts}
        onImportBatch={handleImportBatchTransactions}
        onAutoCheckShoppingItems={handleAutoCheckShoppingItems}
        onClose={() => setImportModalOpen(false)}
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
        expenseCategories={effectiveCategories.expenseCategories}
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
        open={deletingBatchTxs.length > 0}
        title={`Hapus ${deletingBatchTxs.length} Transaksi Terpilih?`}
        description={`Sebanyak ${deletingBatchTxs.length} catatan transaksi yang Anda pilih akan dihapus permanen dari buku kas keluarga. Tindakan ini tidak dapat dibatalkan.`}
        busy={deleteBusy}
        onConfirm={handleConfirmDeleteBatchTxs}
        onCancel={() => setDeletingBatchTxs([])}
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

      <PinSettingsModal
        open={pinSettingsOpen}
        hasPin={hasPinConfigured}
        emailVerified={Boolean(user.emailVerified)}
        privacyMasked={privacyMasked}
        autoLockMinutes={autoLockMinutes}
        maskOnBlur={maskOnBlur}
        securityLogs={securityLogs}
        onClose={() => setPinSettingsOpen(false)}
        onSavePin={handleSavePin}
        onDisablePin={handleDisablePin}
        onLockNow={handleLockAppNow}
        onChangeAutoLock={handleChangeAutoLock}
        onToggleMaskOnBlur={handleToggleMaskOnBlur}
        onTogglePrivacyMask={handleTogglePrivacyMask}
        onClearLogs={handleClearSecurityLogs}
      />

      <MonthlyPdfReportModal
        open={pdfReportModalOpen}
        appName={branding.appName}
        familyName={profile?.familyName || branding.appName}
        monthKey={monthKey}
        transactions={transactions}
        fundingSources={fundingSources}
        budgets={budgets}
        transfers={transfers}
        memberOptions={memberOptions}
        settings={pdfSignatureSettings}
        onUpdateSettings={setPdfSignatureSettings}
        onClose={() => setPdfReportModalOpen(false)}
      />

      {pdfReportModalOpen && (
        <div className="hidden print:block w-full bg-white text-slate-900">
          <MonthlyReportPrintSheet
            appName={branding.appName}
            familyName={profile?.familyName || branding.appName}
            monthKey={monthKey}
            transactions={transactions}
            fundingSources={fundingSources}
            budgets={budgets}
            transfers={transfers}
            settings={pdfSignatureSettings}
          />
        </div>
      )}

      <FinanceWrappedModal
        open={wrappedModalOpen}
        uid={uid || 'default'}
        monthKey={monthKey}
        familyName={profile?.familyName || branding.appName}
        transactions={transactions}
        goals={goals}
        sinkingFunds={sinkingFunds}
        onClose={() => setWrappedModalOpen(false)}
      />

      <AnimatePresence>
        {undoDeleteToast && (
          <motion.div
            key={undoDeleteToast.token}
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            role="status"
            aria-live="polite"
            className="fixed left-4 right-4 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-full sm:max-w-md bottom-[calc(4.9rem+env(safe-area-inset-bottom))] md:bottom-6 z-[70] bg-slate-900 dark:bg-slate-800 text-white rounded-xl shadow-lg border border-white/10 overflow-hidden print:hidden"
          >
            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate">
                  Transaksi dihapus: {undoDeleteToast.label}
                </p>
                <p className="text-[11px] font-mono tabular-nums text-white/75 mt-0.5">
                  {formatRupiah(undoDeleteToast.amount)}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={undoDeleteBusy}
                  onClick={handleUndoDeleteTx}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[38px] text-xs font-semibold text-slate-900 bg-white hover:bg-slate-100 rounded-lg transition-colors disabled:opacity-60"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span>{undoDeleteBusy ? 'Memulihkan...' : 'Batalkan'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDismissUndoToast}
                  aria-label="Tutup pemberitahuan"
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center text-white/70 hover:text-white rounded-lg transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <motion.div
              initial={{ scaleX: 1 }}
              animate={{ scaleX: 0 }}
              transition={{ duration: 6, ease: 'linear' }}
              style={{ transformOrigin: 'left center' }}
              className="h-1 bg-emerald-400"
            />
          </motion.div>
        )}
      </AnimatePresence>

      <OfflineIndicator />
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
