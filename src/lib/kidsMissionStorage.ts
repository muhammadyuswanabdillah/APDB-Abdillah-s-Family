import { getTodayDateString } from './constants';

export type KidMissionCategory = 'ibadah' | 'rumah' | 'belajar' | 'kebaikan';
export type KidMissionStatus = 'pending' | 'completed' | 'claimed';

export interface KidProfile {
  id: string;
  name: string;
  weeklyAllowanceTarget: number;
  linkedGoalId: string;
}

export interface KidMissionItem {
  id: string;
  kidId: string;
  title: string;
  category: KidMissionCategory;
  rewardAmount: number;
  status: KidMissionStatus;
  completedDate: string;
}

export interface KidsMissionStore {
  kids: KidProfile[];
  missions: KidMissionItem[];
}

export const MISSION_CATEGORY_LABELS: Record<KidMissionCategory, string> = {
  ibadah: 'Ibadah',
  rumah: 'Tugas Rumah',
  belajar: 'Belajar',
  kebaikan: 'Kebaikan',
};

function getStorageKey(uid: string): string {
  return `kas-keluarga-kids-missions-v1:${uid || 'default'}`;
}

export function getDefaultKidsMissionStore(): KidsMissionStore {
  return {
    kids: [],
    missions: [],
  };
}

export function getSavedKidsMissionStore(uid: string): KidsMissionStore {
  if (typeof window === 'undefined') return getDefaultKidsMissionStore();
  try {
    const raw = window.localStorage.getItem(getStorageKey(uid));
    if (!raw) return getDefaultKidsMissionStore();
    const parsed = JSON.parse(raw) as Partial<KidsMissionStore>;
    return {
      kids: Array.isArray(parsed.kids) ? parsed.kids : [],
      missions: Array.isArray(parsed.missions) ? parsed.missions : [],
    };
  } catch {
    return getDefaultKidsMissionStore();
  }
}

export function saveKidsMissionStore(uid: string, store: KidsMissionStore): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getStorageKey(uid), JSON.stringify(store));
  } catch {
    // ignore storage errors
  }
}

export function createStarterKidsMissionStore(defaultGoalId = ''): KidsMissionStore {
  const kidId = 'kid-utama';
  return {
    kids: [
      {
        id: kidId,
        name: 'Kakak',
        weeklyAllowanceTarget: 50000,
        linkedGoalId: defaultGoalId,
      },
    ],
    missions: [
      {
        id: 'misi-1',
        kidId,
        title: 'Rapikan kamar & tempat tidur setiap pagi',
        category: 'rumah',
        rewardAmount: 5000,
        status: 'pending',
        completedDate: '',
      },
      {
        id: 'misi-2',
        kidId,
        title: 'Membaca buku atau belajar 30 menit',
        category: 'belajar',
        rewardAmount: 5000,
        status: 'pending',
        completedDate: '',
      },
      {
        id: 'misi-3',
        kidId,
        title: 'Membantu mencuci piring / menyapu ruang tengah',
        category: 'rumah',
        rewardAmount: 7000,
        status: 'pending',
        completedDate: '',
      },
      {
        id: 'misi-4',
        kidId,
        title: 'Shalat tepat waktu & mengaji harian',
        category: 'ibadah',
        rewardAmount: 5000,
        status: 'completed',
        completedDate: getTodayDateString(),
      },
      {
        id: 'misi-5',
        kidId,
        title: 'Berbagi & membantu adik tanpa diminta',
        category: 'kebaikan',
        rewardAmount: 5000,
        status: 'pending',
        completedDate: '',
      },
    ],
  };
}
