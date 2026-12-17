import {
  MealDayKey,
  MealIngredientItem,
  MealSlotKey,
  PlannedMealItem,
  WeeklyMealGrid,
} from '../types/finance';

export const MEAL_DAYS: Array<{ key: MealDayKey; label: string; shortLabel: string }> = [
  { key: 'senin', label: 'Senin', shortLabel: 'Sen' },
  { key: 'selasa', label: 'Selasa', shortLabel: 'Sel' },
  { key: 'rabu', label: 'Rabu', shortLabel: 'Rab' },
  { key: 'kamis', label: 'Kamis', shortLabel: 'Kam' },
  { key: 'jumat', label: 'Jumat', shortLabel: 'Jum' },
  { key: 'sabtu', label: 'Sabtu', shortLabel: 'Sab' },
  { key: 'minggu', label: 'Minggu', shortLabel: 'Min' },
];

export const MEAL_SLOTS: Array<{ key: MealSlotKey; label: string }> = [
  { key: 'sarapan', label: 'Sarapan' },
  { key: 'siang', label: 'Makan Siang' },
  { key: 'malam', label: 'Makan Malam' },
];

export interface MealRecipeTemplate {
  id: string;
  dishName: string;
  slotHint: MealSlotKey;
  notes: string;
  ingredients: Array<{ name: string; qtyLabel: string; estimatedPrice: number }>;
}

export const NUSANTARA_MEAL_TEMPLATES: MealRecipeTemplate[] = [
  {
    id: 'nasi_goreng_telur',
    dishName: 'Nasi Goreng Kampung & Telur Ceplok',
    slotHint: 'sarapan',
    notes: 'Cepat 15 menit untuk sarapan keluarga',
    ingredients: [
      { name: 'Telur Ayam Negeri', qtyLabel: '4 butir', estimatedPrice: 12000 },
      { name: 'Bawang Merah & Bawang Putih', qtyLabel: '1 paket', estimatedPrice: 8000 },
      { name: 'Kecap Manis & Daun Bawang', qtyLabel: 'secukupnya', estimatedPrice: 6000 },
    ],
  },
  {
    id: 'roti_panggang_pisang',
    dishName: 'Roti Panggang Telur & Susu Hangat',
    slotHint: 'sarapan',
    notes: 'Praktis sebelum anak berangkat sekolah',
    ingredients: [
      { name: 'Roti Tawar Gandum', qtyLabel: '1 bungkus', estimatedPrice: 16000 },
      { name: 'Susu UHT Keluarga', qtyLabel: '1 liter', estimatedPrice: 19000 },
      { name: 'Pisang Cavendish / Lokal', qtyLabel: '1 sisir', estimatedPrice: 18000 },
    ],
  },
  {
    id: 'bubur_ayam_sederhana',
    dishName: 'Bubur Ayam Rumahan & Kerupuk',
    slotHint: 'sarapan',
    notes: 'Hangat & hemat untuk pagi hari',
    ingredients: [
      { name: 'Fillet Dada Ayam', qtyLabel: '250 gr', estimatedPrice: 18000 },
      { name: 'Daun Seledri & Bawang Goreng', qtyLabel: '1 paket', estimatedPrice: 6000 },
    ],
  },
  {
    id: 'sayur_sop_ayam',
    dishName: 'Sayur Sop Wortel & Ayam Goreng',
    slotHint: 'siang',
    notes: 'Menu seimbang ramah anak',
    ingredients: [
      { name: 'Ayam Potong Segar', qtyLabel: '500 gr', estimatedPrice: 24000 },
      { name: 'Paket Sayur Sop (Wortel, Kentang, Kol)', qtyLabel: '1 bungkus', estimatedPrice: 12000 },
      { name: 'Tempe Papan', qtyLabel: '1 papan', estimatedPrice: 6000 },
    ],
  },
  {
    id: 'tumis_kangkung_lele',
    dishName: 'Tumis Kangkung & Lele Goreng Sambal',
    slotHint: 'siang',
    notes: 'Hemat bergizi, cocok makan siang bersama',
    ingredients: [
      { name: 'Ikan Lele Segar Bersih', qtyLabel: '500 gr', estimatedPrice: 18000 },
      { name: 'Kangkung Segar', qtyLabel: '2 ikat', estimatedPrice: 8000 },
      { name: 'Cabai Merah, Tomat & Terasi', qtyLabel: '1 paket', estimatedPrice: 10000 },
    ],
  },
  {
    id: 'soto_ayam_lamongan',
    dishName: 'Soto Ayam Kuning & Telur Rebus',
    slotHint: 'siang',
    notes: 'Bisa untuk makan siang dan sore',
    ingredients: [
      { name: 'Ayam Kampung / Pejantan', qtyLabel: '500 gr', estimatedPrice: 32000 },
      { name: 'Soun, Tauge & Kol', qtyLabel: '1 paket', estimatedPrice: 9000 },
      { name: 'Bumbu Soto Kuning & Jeruk Nipis', qtyLabel: '1 paket', estimatedPrice: 8000 },
    ],
  },
  {
    id: 'capcay_telur_tahu',
    dishName: 'Capcay Sayur Kuah & Tahu Bakso',
    slotHint: 'malam',
    notes: 'Ringan namun kaya sayur di malam hari',
    ingredients: [
      { name: 'Sawi Hijau, Brokoli & Wortel', qtyLabel: '1 paket', estimatedPrice: 15000 },
      { name: 'Tahu Putih Segar', qtyLabel: '1 bungkus', estimatedPrice: 7000 },
      { name: 'Bakso Sapi / Ayam', qtyLabel: '1 pack', estimatedPrice: 18000 },
    ],
  },
  {
    id: 'ayam_teriyaki_brokoli',
    dishName: 'Ayam Kecap Bawang Bombay & Tumis Buncis',
    slotHint: 'malam',
    notes: 'Favorit keluarga di malam hari',
    ingredients: [
      { name: 'Paha Ayam Fillet', qtyLabel: '400 gr', estimatedPrice: 25000 },
      { name: 'Buncis Muda & Bawang Bombay', qtyLabel: '1 paket', estimatedPrice: 11000 },
      { name: 'Saus Tiram & Kecap', qtyLabel: 'secukupnya', estimatedPrice: 8000 },
    ],
  },
  {
    id: 'ikan_kembung_asem',
    dishName: 'Ikan Kembung Bakar & Sayur Asem',
    slotHint: 'malam',
    notes: 'Segar dengan sambal kecap',
    ingredients: [
      { name: 'Ikan Kembung Segar', qtyLabel: '500 gr', estimatedPrice: 24000 },
      { name: 'Paket Sayur Asem (Jagung, Labu, Melinjo)', qtyLabel: '1 bungkus', estimatedPrice: 12000 },
      { name: 'Tahu Putih & Tempe', qtyLabel: '1 paket', estimatedPrice: 10000 },
    ],
  },
];

export function createEmptyWeeklyMealGrid(): WeeklyMealGrid {
  return {
    senin: { sarapan: null, siang: null, malam: null },
    selasa: { sarapan: null, siang: null, malam: null },
    rabu: { sarapan: null, siang: null, malam: null },
    kamis: { sarapan: null, siang: null, malam: null },
    jumat: { sarapan: null, siang: null, malam: null },
    sabtu: { sarapan: null, siang: null, malam: null },
    minggu: { sarapan: null, siang: null, malam: null },
  };
}

function toPlannedMeal(tpl: MealRecipeTemplate, suffix: string): PlannedMealItem {
  return {
    dishName: tpl.dishName,
    notes: tpl.notes,
    ingredients: tpl.ingredients.map((ing, idx) => ({
      id: `ing-${tpl.id}-${suffix}-${idx}`,
      name: ing.name,
      qtyLabel: ing.qtyLabel,
      estimatedPrice: ing.estimatedPrice,
    })),
  };
}

export function createStarterWeeklyMealGrid(): WeeklyMealGrid {
  const getTpl = (id: string) =>
    NUSANTARA_MEAL_TEMPLATES.find((t) => t.id === id) || NUSANTARA_MEAL_TEMPLATES[0];

  return {
    senin: {
      sarapan: toPlannedMeal(getTpl('nasi_goreng_telur'), 'sen1'),
      siang: toPlannedMeal(getTpl('sayur_sop_ayam'), 'sen2'),
      malam: toPlannedMeal(getTpl('capcay_telur_tahu'), 'sen3'),
    },
    selasa: {
      sarapan: toPlannedMeal(getTpl('roti_panggang_pisang'), 'sel1'),
      siang: toPlannedMeal(getTpl('tumis_kangkung_lele'), 'sel2'),
      malam: toPlannedMeal(getTpl('ayam_teriyaki_brokoli'), 'sel3'),
    },
    rabu: {
      sarapan: toPlannedMeal(getTpl('bubur_ayam_sederhana'), 'rab1'),
      siang: toPlannedMeal(getTpl('soto_ayam_lamongan'), 'rab2'),
      malam: toPlannedMeal(getTpl('ikan_kembung_asem'), 'rab3'),
    },
    kamis: {
      sarapan: toPlannedMeal(getTpl('nasi_goreng_telur'), 'kam1'),
      siang: toPlannedMeal(getTpl('sayur_sop_ayam'), 'kam2'),
      malam: toPlannedMeal(getTpl('capcay_telur_tahu'), 'kam3'),
    },
    jumat: {
      sarapan: toPlannedMeal(getTpl('roti_panggang_pisang'), 'jum1'),
      siang: toPlannedMeal(getTpl('tumis_kangkung_lele'), 'jum2'),
      malam: toPlannedMeal(getTpl('ayam_teriyaki_brokoli'), 'jum3'),
    },
    sabtu: {
      sarapan: toPlannedMeal(getTpl('bubur_ayam_sederhana'), 'sab1'),
      siang: toPlannedMeal(getTpl('soto_ayam_lamongan'), 'sab2'),
      malam: toPlannedMeal(getTpl('ikan_kembung_asem'), 'sab3'),
    },
    minggu: {
      sarapan: toPlannedMeal(getTpl('nasi_goreng_telur'), 'min1'),
      siang: toPlannedMeal(getTpl('sayur_sop_ayam'), 'min2'),
      malam: toPlannedMeal(getTpl('ayam_teriyaki_brokoli'), 'min3'),
    },
  };
}

function getMealPlanKey(uid: string): string {
  return `kas_keluarga_meal_plan_v1_${uid || 'default'}`;
}

export function getSavedWeeklyMealPlan(uid: string): WeeklyMealGrid {
  try {
    const raw = window.localStorage.getItem(getMealPlanKey(uid));
    if (!raw) return createEmptyWeeklyMealGrid();
    const parsed = JSON.parse(raw) as Partial<WeeklyMealGrid>;
    const base = createEmptyWeeklyMealGrid();
    for (const day of MEAL_DAYS) {
      const dayData = parsed?.[day.key];
      if (!dayData || typeof dayData !== 'object') continue;
      for (const slot of MEAL_SLOTS) {
        const entry = dayData[slot.key];
        if (entry && typeof entry.dishName === 'string' && entry.dishName.trim()) {
          base[day.key][slot.key] = {
            dishName: entry.dishName.trim().slice(0, 100),
            notes: typeof entry.notes === 'string' ? entry.notes.slice(0, 160) : '',
            ingredients: Array.isArray(entry.ingredients)
              ? entry.ingredients
                  .filter(
                    (ing): ing is MealIngredientItem =>
                      Boolean(ing && typeof ing.name === 'string' && ing.name.trim()),
                  )
                  .slice(0, 15)
              : [],
          };
        }
      }
    }
    return base;
  } catch {
    return createEmptyWeeklyMealGrid();
  }
}

export function saveWeeklyMealPlan(uid: string, plan: WeeklyMealGrid): void {
  try {
    window.localStorage.setItem(getMealPlanKey(uid), JSON.stringify(plan));
  } catch {
    // ignore quota errors
  }
}

export interface AggregatedKitchenIngredient {
  key: string;
  name: string;
  qtyLabels: string[];
  occurrences: number;
  totalEstimatedCost: number;
  alreadyInShoppingList: boolean;
}

export function aggregateMealIngredients(
  plan: WeeklyMealGrid,
  existingShoppingTitles: string[],
): AggregatedKitchenIngredient[] {
  const existingSet = new Set(
    existingShoppingTitles.map((t) => t.trim().toLowerCase()).filter(Boolean),
  );
  const map = new Map<string, AggregatedKitchenIngredient>();

  for (const day of MEAL_DAYS) {
    for (const slot of MEAL_SLOTS) {
      const meal = plan[day.key]?.[slot.key];
      if (!meal) continue;
      for (const ing of meal.ingredients) {
        const cleanName = ing.name.trim();
        if (!cleanName) continue;
        const key = cleanName.toLowerCase();
        const prev = map.get(key);
        if (prev) {
          prev.occurrences += 1;
          prev.totalEstimatedCost += Math.max(0, Math.round(ing.estimatedPrice || 0));
          if (ing.qtyLabel && !prev.qtyLabels.includes(ing.qtyLabel)) {
            prev.qtyLabels.push(ing.qtyLabel);
          }
        } else {
          map.set(key, {
            key,
            name: cleanName,
            qtyLabels: ing.qtyLabel ? [ing.qtyLabel] : [],
            occurrences: 1,
            totalEstimatedCost: Math.max(0, Math.round(ing.estimatedPrice || 0)),
            alreadyInShoppingList: existingSet.has(key),
          });
        }
      }
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => Number(a.alreadyInShoppingList) - Number(b.alreadyInShoppingList) || b.totalEstimatedCost - a.totalEstimatedCost,
  );
}
