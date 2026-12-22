import {
  Award,
  CalendarClock,
  Calculator,
  Car,
  ChefHat,
  Cloud,
  CloudRain,
  FileSpreadsheet,
  FileText,
  Flame,
  FolderLock,
  Fuel,
  Gamepad2,
  HandCoins,
  HardDriveDownload,
  HeartHandshake,
  Home,
  Landmark,
  LayoutGrid,
  Lock,
  MessageCircle,
  MessagesSquare,
  NotebookPen,
  ParkingSquare,
  PieChart,
  Plane,
  Presentation,
  Radio,
  Receipt,
  Scale,
  Send,
  ShieldCheck,
  ShoppingBasket,
  ShoppingCart,
  SlidersHorizontal,
  Store,
  Target,
  TrainFront,
  UtensilsCrossed,
  Wallet,
  Wifi,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { FeatureCatalogItem, FeatureDomainGroup } from './featuresCatalog';

export const FEATURE_GROUP_ICON_MAP: Record<'all' | FeatureDomainGroup, LucideIcon> = {
  all: LayoutGrid,
  keuangan_harian: Wallet,
  perencanaan_kebiasaan: Target,
  otomasi_kolaborasi: MessageCircle,
  keamanan_media: ShieldCheck,
};

export const SLIDE_ICON_MAP: Record<string, LucideIcon> = {
  overview: PieChart,
  ledger: NotebookPen,
  budgets: Target,
  sheets: FileSpreadsheet,
  wealth: Landmark,
  security: ShieldCheck,
};

export const EXPENSE_CATEGORY_ICON_MAP: Record<string, LucideIcon> = {
  'Keperluan Rumah Tangga': ShoppingBasket,
  'Angsuran Rumah': Home,
  'Kasih Orang Tua': HeartHandshake,
  'Dana Liburan': Plane,
  Listrik: Zap,
  'Tagihan Internet': Wifi,
  BBM: Fuel,
  'Tiket Kereta': TrainFront,
  'Parkir Stasiun': ParkingSquare,
};

const FEATURE_ID_ICON_MAP: Record<string, LucideIcon> = {
  'family-fun-games-wheel-raffle': Gamepad2,
  'family-fun-ambient-movie-challenge': CloudRain,
  'reconcile-balance-live-fx': Scale,
  'full-backup-v2-archive': HardDriveDownload,
  'shared-household-workspace': Home,
  'cloud-sync-local-modules': Cloud,
  'csv-automatch-multicurrency': FileSpreadsheet,
  'budget-rollover-zakat-haul': Calculator,
  'simple-mode-perf-wa-guide': SlidersHorizontal,
  'whatsapp-web-2way-capture': MessageCircle,
  'merchant-analytics-vehicle-log': Car,
  'leftover-meal-advisor': ChefHat,
  'kids-mission-allowance-board': Award,
  'itemized-split-bill-wa': Receipt,
  'whatsapp-web-automation': Send,
  'streak-hemat-celengan': Flame,
  'keuangan-wrapped': Presentation,
  'meal-planner-dapur': UtensilsCrossed,
  'quick-ai-ledger': NotebookPen,
  'overview-analytics-health': PieChart,
  'multi-sources-transfers': Landmark,
  'budgets-salary-split': Wallet,
  'shopping-trolley-staples': ShoppingCart,
  'goals-sinking-simulators': Target,
  'wealth-debts-zakat': HandCoins,
  'reminders-cashflow-calendar': CalendarClock,
  'sheets-pdf-reports': FileText,
  'family-collab-live-chat': MessagesSquare,
  'document-vault-expiry': FolderLock,
  'pin-security-privacy-pwa': Lock,
  'media-music-radio-youtube-tv': Radio,
};

export function getFeatureIcon(item: Pick<FeatureCatalogItem, 'id' | 'name' | 'group'>): LucideIcon {
  const exact = FEATURE_ID_ICON_MAP[item.id];
  if (exact) return exact;

  const text = item.name.toLowerCase();
  if (/whatsapp|\bwa\b|telegram|pesan/.test(text)) return MessageCircle;
  if (/saldo|reconcile|kurs|valas/.test(text)) return Scale;
  if (/backup|arsip|cadangan|restore/.test(text)) return HardDriveDownload;
  if (/household|keluarga|kolaborasi|bersama/.test(text)) return Home;
  if (/cloud|sinkron/.test(text)) return Cloud;
  if (/csv|excel|sheets|spreadsheet/.test(text)) return FileSpreadsheet;
  if (/pdf|laporan|rekap/.test(text)) return FileText;
  if (/zakat|haul|thr|kalkulator/.test(text)) return Calculator;
  if (/kendaraan|bbm|servis|motor|mobil/.test(text)) return Car;
  if (/merchant|toko/.test(text)) return Store;
  if (/dapur|menu|makan|resep/.test(text)) return UtensilsCrossed;
  if (/belanja|troli|wishlist/.test(text)) return ShoppingCart;
  if (/anak|misi|uang saku/.test(text)) return Award;
  if (/split|struk|tagihan/.test(text)) return Receipt;
  if (/streak|hemat|no-spend/.test(text)) return Flame;
  if (/wrapped|slide/.test(text)) return Presentation;
  if (/target|tabungan|sinking/.test(text)) return Target;
  if (/aset|utang|piutang|cicilan|kekayaan/.test(text)) return HandCoins;
  if (/kalender|pengingat|rutin/.test(text)) return CalendarClock;
  if (/dokumen|garansi|brankas/.test(text)) return FolderLock;
  if (/pin|kunci|privasi|keamanan/.test(text)) return Lock;
  if (/musik|radio|tv|youtube|media/.test(text)) return Radio;
  if (/game|roda|undian|arisan|kuis/.test(text)) return Gamepad2;
  if (/suara|relaksasi|nobar|film/.test(text)) return CloudRain;
  if (/grafik|analitik|ringkasan/.test(text)) return PieChart;

  return FEATURE_GROUP_ICON_MAP[item.group] || LayoutGrid;
}

export function getExpenseCategoryIcon(category: string): LucideIcon {
  return EXPENSE_CATEGORY_ICON_MAP[category] || Wallet;
}
