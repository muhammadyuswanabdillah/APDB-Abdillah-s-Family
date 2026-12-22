import { FormEvent, useMemo, useState } from 'react';
import { Car, Fuel, Plus, Trash2, Wrench } from 'lucide-react';
import { formatRupiah, formatShortDate, getCurrentMonthKey, getTodayDateString } from '../lib/constants';
import {
  computeVehicleStats,
  createStarterVehicleStore,
  FamilyVehicle,
  getSavedVehicleStore,
  saveVehicleStore,
  VehicleExpenseLog,
  VehicleKind,
  VehicleLogKind,
  VehicleLogStore,
} from '../lib/vehicleLogStorage';

interface VehicleLogPanelProps {
  uid: string;
}

export function VehicleLogPanel({ uid }: VehicleLogPanelProps) {
  const monthKey = getCurrentMonthKey();
  const [store, setStore] = useState<VehicleLogStore>(() => getSavedVehicleStore(uid));
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(
    () => getSavedVehicleStore(uid).vehicles[0]?.id || '',
  );
  const [showVehicleForm, setShowVehicleForm] = useState(false);
  const [showLogForm, setShowLogForm] = useState(false);

  // Vehicle form state
  const [vehName, setVehName] = useState('');
  const [vehPlate, setVehPlate] = useState('');
  const [vehKind, setVehKind] = useState<VehicleKind>('motor');
  const [vehOdo, setVehOdo] = useState('');
  const [vehInterval, setVehInterval] = useState('2000');

  // Log form state
  const [logKind, setLogKind] = useState<VehicleLogKind>('fuel');
  const [logDate, setLogDate] = useState(getTodayDateString());
  const [logOdo, setLogOdo] = useState('');
  const [logLiters, setLogLiters] = useState('');
  const [logAmount, setLogAmount] = useState('');
  const [logPlace, setLogPlace] = useState('');
  const [logNotes, setLogNotes] = useState('');

  function persist(next: VehicleLogStore) {
    setStore(next);
    saveVehicleStore(uid, next);
  }

  const activeVehicle = useMemo(
    () => store.vehicles.find((v) => v.id === selectedVehicleId) || store.vehicles[0] || null,
    [store.vehicles, selectedVehicleId],
  );

  const activeStats = useMemo(
    () =>
      activeVehicle ? computeVehicleStats(activeVehicle, store.logs, monthKey) : null,
    [activeVehicle, store.logs, monthKey],
  );

  const activeLogs = useMemo(
    () =>
      activeVehicle
        ? store.logs
            .filter((l) => l.vehicleId === activeVehicle.id)
            .sort((a, b) => b.date.localeCompare(a.date) || b.odometerKm - a.odometerKm)
        : [],
    [activeVehicle, store.logs],
  );

  function handleAddVehicle(e: FormEvent) {
    e.preventDefault();
    if (!vehName.trim()) return;
    const odo = Math.max(0, Math.round(Number(vehOdo) || 0));
    const interval = Math.max(500, Math.round(Number(vehInterval) || (vehKind === 'motor' ? 2000 : 5000)));
    const created: FamilyVehicle = {
      id: `veh-${Date.now()}`,
      name: vehName.trim().slice(0, 50),
      plateNumber: vehPlate.trim().toUpperCase().slice(0, 18),
      kind: vehKind,
      currentOdometerKm: odo,
      serviceIntervalKm: interval,
      lastServiceOdometerKm: odo,
      lastServiceDate: getTodayDateString(),
    };
    const next = { ...store, vehicles: [...store.vehicles, created] };
    persist(next);
    setSelectedVehicleId(created.id);
    setVehName('');
    setVehPlate('');
    setVehOdo('');
    setShowVehicleForm(false);
  }

  function handleAddLog(e: FormEvent) {
    e.preventDefault();
    if (!activeVehicle) return;
    const amount = Math.max(0, Math.round(Number(logAmount) || 0));
    if (amount <= 0) return;
    const odo = Math.max(0, Math.round(Number(logOdo) || activeVehicle.currentOdometerKm));
    const liters = logKind === 'fuel' ? Math.max(0, Number(logLiters) || 0) : 0;

    const newLog: VehicleExpenseLog = {
      id: `vlog-${Date.now()}`,
      vehicleId: activeVehicle.id,
      kind: logKind,
      date: logDate,
      odometerKm: odo,
      liters,
      amount,
      place: logPlace.trim().slice(0, 60) || (logKind === 'fuel' ? 'SPBU' : 'Bengkel'),
      notes: logNotes.trim().slice(0, 120),
    };

    const nextVehicles = store.vehicles.map((v) => {
      if (v.id !== activeVehicle.id) return v;
      return {
        ...v,
        currentOdometerKm: Math.max(v.currentOdometerKm, odo),
        ...(logKind === 'service'
          ? { lastServiceOdometerKm: Math.max(v.lastServiceOdometerKm, odo), lastServiceDate: logDate }
          : {}),
      };
    });

    persist({ vehicles: nextVehicles, logs: [newLog, ...store.logs] });
    setLogAmount('');
    setLogLiters('');
    setLogPlace('');
    setLogNotes('');
    setShowLogForm(false);
  }

  function handleDeleteLog(id: string) {
    persist({ ...store, logs: store.logs.filter((l) => l.id !== id) });
  }

  function handleSeedSample() {
    const starter = createStarterVehicleStore();
    persist(starter);
    setSelectedVehicleId(starter.vehicles[0]?.id || '');
  }

  return (
    <section className="space-y-5">
      <div className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-ink">
              Log Kendaraan Keluarga (BBM, Kilometer &amp; Servis)
            </h3>
            <p className="text-xs text-ink-subtle mt-0.5">
              Pantau efisiensi bahan bakar (km/L), biaya per km, dan pengingat jadwal ganti oli / servis berkala.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {store.vehicles.length === 0 && (
              <button
                type="button"
                onClick={handleSeedSample}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-line bg-surface hover:bg-surface-hover text-ink transition-colors"
              >
                Isi Contoh
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowVehicleForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-brand text-white hover:bg-brand-hover transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Kendaraan</span>
            </button>
          </div>
        </div>

        {showVehicleForm && (
          <form onSubmit={handleAddVehicle} className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 border-t border-line-subtle pt-4">
            <input
              type="text"
              required
              value={vehName}
              onChange={(e) => setVehName(e.target.value)}
              placeholder="Nama kendaraan (mis. Vario 160)"
              className="sm:col-span-2 px-3 py-2 text-xs rounded-lg border border-line bg-surface text-ink"
            />
            <input
              type="text"
              value={vehPlate}
              onChange={(e) => setVehPlate(e.target.value)}
              placeholder="Plat nomor"
              className="px-3 py-2 text-xs rounded-lg border border-line bg-surface text-ink uppercase"
            />
            <select
              value={vehKind}
              onChange={(e) => {
                const k = e.target.value as VehicleKind;
                setVehKind(k);
                setVehInterval(k === 'motor' ? '2000' : '5000');
              }}
              className="px-3 py-2 text-xs rounded-lg border border-line bg-surface text-ink"
            >
              <option value="motor">Motor</option>
              <option value="mobil">Mobil</option>
            </select>
            <input
              type="number"
              min="0"
              value={vehOdo}
              onChange={(e) => setVehOdo(e.target.value)}
              placeholder="Odometer (km)"
              className="px-3 py-2 text-xs rounded-lg border border-line bg-surface text-ink font-mono"
            />
            <input
              type="number"
              min="500"
              value={vehInterval}
              onChange={(e) => setVehInterval(e.target.value)}
              placeholder="Interval servis (km)"
              className="px-3 py-2 text-xs rounded-lg border border-line bg-surface text-ink font-mono"
            />
            <div className="sm:col-span-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowVehicleForm(false)}
                className="px-3 py-2 text-xs font-medium text-ink-muted hover:text-ink"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-brand text-white hover:bg-brand-hover"
              >
                Simpan Kendaraan
              </button>
            </div>
          </form>
        )}

        {store.vehicles.length === 0 ? (
          <div className="py-8 text-center border-t border-line-subtle space-y-1.5">
            <Car className="w-8 h-8 mx-auto text-ink-subtle opacity-60" />
            <p className="text-sm font-medium text-ink">Belum ada kendaraan terdaftar</p>
            <p className="text-xs text-ink-subtle">
              Tambahkan motor atau mobil keluarga untuk mulai melacak BBM dan jadwal ganti oli.
            </p>
          </div>
        ) : (
          <div className="space-y-4 border-t border-line-subtle pt-4">
            {/* Vehicle Selector Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {store.vehicles.map((v) => {
                  const selected = activeVehicle?.id === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVehicleId(v.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                        selected
                          ? 'bg-brand text-white'
                          : 'bg-surface-hover text-ink-muted hover:text-ink'
                      }`}
                    >
                      {v.name} {v.plateNumber ? `· ${v.plateNumber}` : ''}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => {
                  setLogOdo(String(activeVehicle?.currentOdometerKm || ''));
                  setShowLogForm((v) => !v);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-brand/40 text-brand-ink hover:bg-brand-soft/60 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Catat BBM / Servis</span>
              </button>
            </div>

            {activeVehicle && activeStats && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                <div className="py-2 border-t border-line-subtle">
                  <p className="text-[11px] text-ink-subtle">Odometer Saat Ini</p>
                  <p className="text-base font-bold font-mono tabular-nums text-ink">
                    {activeVehicle.currentOdometerKm.toLocaleString('id-ID')} km
                  </p>
                </div>
                <div className="py-2 border-t border-line-subtle">
                  <p className="text-[11px] text-ink-subtle">Efisiensi BBM</p>
                  <p className="text-base font-bold font-mono tabular-nums text-ink">
                    {activeStats.avgKmPerLiter ? `${activeStats.avgKmPerLiter} km/L` : 'Perlu 2 log'}
                  </p>
                  {activeStats.costPerKm && (
                    <p className="text-[11px] text-ink-subtle font-mono tabular-nums">
                      ≈ {formatRupiah(activeStats.costPerKm)}/km
                    </p>
                  )}
                </div>
                <div className="py-2 border-t border-line-subtle">
                  <p className="text-[11px] text-ink-subtle">Total Bulan Ini</p>
                  <p className="text-base font-bold font-mono tabular-nums text-ink">
                    {formatRupiah(activeStats.monthTotalSpent)}
                  </p>
                </div>
                <div className="py-2 border-t border-line-subtle">
                  <p className="text-[11px] text-ink-subtle">Jadwal Servis / Oli</p>
                  <p
                    className={`text-base font-bold font-mono tabular-nums ${
                      activeStats.serviceDueSoon
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {activeStats.kmUntilNextService <= 0
                      ? `Lewat ${Math.abs(activeStats.kmUntilNextService)} km`
                      : `Sisa ${activeStats.kmUntilNextService.toLocaleString('id-ID')} km`}
                  </p>
                </div>
              </div>
            )}

            {showLogForm && activeVehicle && (
              <form onSubmit={handleAddLog} className="grid grid-cols-1 sm:grid-cols-6 gap-2.5 border-t border-line-subtle pt-4">
                <select
                  value={logKind}
                  onChange={(e) => setLogKind(e.target.value as VehicleLogKind)}
                  className="px-3 py-2 text-xs rounded-lg border border-line bg-surface text-ink"
                >
                  <option value="fuel">Isi BBM</option>
                  <option value="service">Servis / Oli</option>
                  <option value="tax_park">Parkir / Tol</option>
                </select>
                <input
                  type="date"
                  value={logDate}
                  onChange={(e) => setLogDate(e.target.value)}
                  className="px-3 py-2 text-xs rounded-lg border border-line bg-surface text-ink font-mono"
                />
                <input
                  type="number"
                  min="0"
                  value={logOdo}
                  onChange={(e) => setLogOdo(e.target.value)}
                  placeholder="Odometer km"
                  className="px-3 py-2 text-xs rounded-lg border border-line bg-surface text-ink font-mono"
                />
                {logKind === 'fuel' && (
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={logLiters}
                    onChange={(e) => setLogLiters(e.target.value)}
                    placeholder="Liter BBM"
                    className="px-3 py-2 text-xs rounded-lg border border-line bg-surface text-ink font-mono"
                  />
                )}
                <input
                  type="number"
                  required
                  min="1"
                  value={logAmount}
                  onChange={(e) => setLogAmount(e.target.value)}
                  placeholder="Biaya (Rp)"
                  className="px-3 py-2 text-xs rounded-lg border border-line bg-surface text-ink font-mono"
                />
                <input
                  type="text"
                  value={logPlace}
                  onChange={(e) => setLogPlace(e.target.value)}
                  placeholder={logKind === 'fuel' ? 'Nama SPBU' : 'Nama Bengkel'}
                  className="px-3 py-2 text-xs rounded-lg border border-line bg-surface text-ink"
                />
                <div className="sm:col-span-6 flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={logNotes}
                    onChange={(e) => setLogNotes(e.target.value)}
                    placeholder="Catatan singkat (mis. ganti oli + filter udara)"
                    className="flex-1 px-3 py-2 text-xs rounded-lg border border-line bg-surface text-ink"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-brand text-white hover:bg-brand-hover whitespace-nowrap"
                  >
                    Simpan Log
                  </button>
                </div>
              </form>
            )}

            {/* Logs list */}
            {activeLogs.length > 0 && (
              <div className="divide-y divide-line-subtle border-t border-line-subtle">
                {activeLogs.slice(0, 12).map((log) => (
                  <div key={log.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {log.kind === 'fuel' ? (
                        <Fuel className="w-4 h-4 text-brand shrink-0" />
                      ) : (
                        <Wrench className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="font-medium text-ink truncate">
                          {log.kind === 'fuel' ? 'Isi BBM' : log.kind === 'service' ? 'Servis / Oli' : 'Parkir / Tol'} · {log.place}
                        </p>
                        <p className="text-[11px] text-ink-subtle font-mono tabular-nums">
                          {formatShortDate(log.date)} · {log.odometerKm.toLocaleString('id-ID')} km
                          {log.liters > 0 ? ` · ${log.liters} L` : ''}
                          {log.notes ? ` · ${log.notes}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="font-mono font-semibold tabular-nums text-ink">
                        {formatRupiah(log.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteLog(log.id)}
                        className="p-1 text-ink-subtle hover:text-red-600 dark:hover:text-red-400"
                        aria-label="Hapus catatan kendaraan"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
