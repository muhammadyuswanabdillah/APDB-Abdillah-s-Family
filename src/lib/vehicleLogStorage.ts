import { getTodayDateString } from './constants';

export type VehicleKind = 'motor' | 'mobil';
export type VehicleLogKind = 'fuel' | 'service' | 'tax_park';

export interface FamilyVehicle {
  id: string;
  name: string;
  plateNumber: string;
  kind: VehicleKind;
  currentOdometerKm: number;
  serviceIntervalKm: number;
  lastServiceOdometerKm: number;
  lastServiceDate: string;
}

export interface VehicleExpenseLog {
  id: string;
  vehicleId: string;
  kind: VehicleLogKind;
  date: string;
  odometerKm: number;
  liters: number;
  amount: number;
  place: string;
  notes: string;
}

export interface VehicleLogStore {
  vehicles: FamilyVehicle[];
  logs: VehicleExpenseLog[];
}

export interface VehicleComputedStats {
  totalFuelSpent: number;
  totalServiceSpent: number;
  monthTotalSpent: number;
  avgKmPerLiter: number | null;
  costPerKm: number | null;
  kmUntilNextService: number;
  serviceDueSoon: boolean;
}

function getStorageKey(uid: string): string {
  return `kas-keluarga-vehicles-v1:${uid || 'default'}`;
}

export function getDefaultVehicleStore(): VehicleLogStore {
  return {
    vehicles: [],
    logs: [],
  };
}

export function getSavedVehicleStore(uid: string): VehicleLogStore {
  if (typeof window === 'undefined') return getDefaultVehicleStore();
  try {
    const raw = window.localStorage.getItem(getStorageKey(uid));
    if (!raw) return getDefaultVehicleStore();
    const parsed = JSON.parse(raw) as Partial<VehicleLogStore>;
    const vehicles = Array.isArray(parsed.vehicles) ? parsed.vehicles : [];
    const logs = Array.isArray(parsed.logs) ? parsed.logs : [];
    return { vehicles, logs };
  } catch {
    return getDefaultVehicleStore();
  }
}

export function saveVehicleStore(uid: string, store: VehicleLogStore): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getStorageKey(uid), JSON.stringify(store));
  } catch {
    // ignore storage quota errors
  }
}

export function createStarterVehicleStore(): VehicleLogStore {
  const today = getTodayDateString();
  const motorId = 'veh-motor-utama';
  const mobilId = 'veh-mobil-keluarga';
  return {
    vehicles: [
      {
        id: motorId,
        name: 'Motor Harian',
        plateNumber: 'B 1234 XYZ',
        kind: 'motor',
        currentOdometerKm: 18450,
        serviceIntervalKm: 2000,
        lastServiceOdometerKm: 16800,
        lastServiceDate: today,
      },
      {
        id: mobilId,
        name: 'Mobil Keluarga',
        plateNumber: 'B 5678 FAM',
        kind: 'mobil',
        currentOdometerKm: 42300,
        serviceIntervalKm: 5000,
        lastServiceOdometerKm: 39000,
        lastServiceDate: today,
      },
    ],
    logs: [
      {
        id: 'vlog-sample-1',
        vehicleId: motorId,
        kind: 'fuel',
        date: today,
        odometerKm: 18250,
        liters: 4,
        amount: 40000,
        place: 'Pertamina SPBU',
        notes: 'Pertalite full tank',
      },
      {
        id: 'vlog-sample-2',
        vehicleId: motorId,
        kind: 'fuel',
        date: today,
        odometerKm: 18450,
        liters: 4.2,
        amount: 42000,
        place: 'Pertamina SPBU',
        notes: 'Pengisian rutin',
      },
    ],
  };
}

export function computeVehicleStats(
  vehicle: FamilyVehicle,
  logs: VehicleExpenseLog[],
  monthKey: string,
): VehicleComputedStats {
  const vehLogs = logs
    .filter((l) => l.vehicleId === vehicle.id)
    .sort((a, b) => a.odometerKm - b.odometerKm || a.date.localeCompare(b.date));

  const totalFuelSpent = vehLogs
    .filter((l) => l.kind === 'fuel')
    .reduce((sum, l) => sum + l.amount, 0);
  const totalServiceSpent = vehLogs
    .filter((l) => l.kind === 'service')
    .reduce((sum, l) => sum + l.amount, 0);
  const monthTotalSpent = vehLogs
    .filter((l) => l.date.startsWith(monthKey))
    .reduce((sum, l) => sum + l.amount, 0);

  const fuelLogs = vehLogs.filter((l) => l.kind === 'fuel' && l.liters > 0 && l.odometerKm > 0);
  let avgKmPerLiter: number | null = null;
  let costPerKm: number | null = null;

  if (fuelLogs.length >= 2) {
    const distance = fuelLogs[fuelLogs.length - 1].odometerKm - fuelLogs[0].odometerKm;
    const litersAfterFirst = fuelLogs.slice(1).reduce((s, l) => s + l.liters, 0);
    const fuelSpendAfterFirst = fuelLogs.slice(1).reduce((s, l) => s + l.amount, 0);
    if (distance > 0 && litersAfterFirst > 0) {
      avgKmPerLiter = Number((distance / litersAfterFirst).toFixed(1));
      costPerKm = Math.round(fuelSpendAfterFirst / distance);
    }
  }

  const nextServiceAt = vehicle.lastServiceOdometerKm + vehicle.serviceIntervalKm;
  const kmUntilNextService = nextServiceAt - vehicle.currentOdometerKm;

  return {
    totalFuelSpent,
    totalServiceSpent,
    monthTotalSpent,
    avgKmPerLiter,
    costPerKm,
    kmUntilNextService,
    serviceDueSoon: kmUntilNextService <= Math.max(300, vehicle.serviceIntervalKm * 0.15),
  };
}
