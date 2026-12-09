import { LayoutMode, ThemeId } from '../types/finance';

export interface ThemeOption {
  id: ThemeId;
  name: string;
  description: string;
  isDark: boolean;
  previewBg: string;
  previewSurface: string;
  previewAccent: string;
  previewBorder: string;
}

export interface LayoutOption {
  id: LayoutMode;
  name: string;
  description: string;
}

export const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'emerald',
    name: 'Zamrud Terang',
    description: 'Bersih dan seimbang dengan aksen hijau zamrud.',
    isDark: false,
    previewBg: '#f8fafc',
    previewSurface: '#ffffff',
    previewAccent: '#0f766e',
    previewBorder: '#e2e8f0',
  },
  {
    id: 'ocean',
    name: 'Samudra Biru',
    description: 'Nuansa biru modern yang tenang dan profesional.',
    isDark: false,
    previewBg: '#f8fafc',
    previewSurface: '#ffffff',
    previewAccent: '#1d4ed8',
    previewBorder: '#dbeafe',
  },
  {
    id: 'sand',
    name: 'Krem Hangat',
    description: 'Kertas hangat yang nyaman untuk pencatatan harian.',
    isDark: false,
    previewBg: '#faf7f2',
    previewSurface: '#ffffff',
    previewAccent: '#b45309',
    previewBorder: '#e7e0d3',
  },
  {
    id: 'midnight',
    name: 'Malam Gelap',
    description: 'Mode gelap kontras tinggi yang nyaman di malam hari.',
    isDark: true,
    previewBg: '#090d16',
    previewSurface: '#111827',
    previewAccent: '#14b8a6',
    previewBorder: '#1e293b',
  },
];

export const LAYOUT_OPTIONS: LayoutOption[] = [
  {
    id: 'sidebar',
    name: 'Sidebar Klasik',
    description: 'Menu di sisi kiri desktop dengan ringkasan kategori di sisi utama.',
  },
  {
    id: 'topnav',
    name: 'Atas Terpadu',
    description: 'Navigasi penuh di atas agar tabel dan grafik lebih lapang.',
  },
  {
    id: 'compact',
    name: 'Ringkas & Padat',
    description: 'Prioritaskan saldo, transaksi terbaru, dan baris data lebih rapat.',
  },
];

const THEME_STORAGE_KEY = 'kas_keluarga_theme_v1';
const LAYOUT_STORAGE_KEY = 'kas_keluarga_layout_v1';

const VALID_THEMES: ThemeId[] = ['emerald', 'ocean', 'sand', 'midnight'];
const VALID_LAYOUTS: LayoutMode[] = ['sidebar', 'topnav', 'compact'];

export function getSavedTheme(): ThemeId {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY) as ThemeId | null;
    if (raw && VALID_THEMES.includes(raw)) return raw;
  } catch {
    // ignore storage errors
  }
  return 'emerald';
}

export function getSavedLayout(): LayoutMode {
  try {
    const raw = window.localStorage.getItem(LAYOUT_STORAGE_KEY) as LayoutMode | null;
    if (raw && VALID_LAYOUTS.includes(raw)) return raw;
  } catch {
    // ignore storage errors
  }
  return 'sidebar';
}

export function saveThemePreference(theme: ThemeId): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // ignore storage errors
  }
}

export function saveLayoutPreference(layout: LayoutMode): void {
  try {
    window.localStorage.setItem(LAYOUT_STORAGE_KEY, layout);
  } catch {
    // ignore storage errors
  }
}

export function applyThemeToDocument(theme: ThemeId): void {
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  const isDark = theme === 'midnight';
  root.classList.toggle('dark', isDark);
  root.style.colorScheme = isDark ? 'dark' : 'light';
}
