import { MealIngredientItem, MealSlotKey } from '../types/finance';
import { NUSANTARA_MEAL_TEMPLATES } from './mealPlannerStorage';

export interface LeftoverMealSuggestion {
  id: string;
  dish: string;
  reason: string;
  slotHint: MealSlotKey;
  matchScorePct: number;
  matchedIngredients: string[];
  missingIngredients: MealIngredientItem[];
  estimatedExtraCost: number;
  estimatedSavingsVsEatOut: number;
  source: 'local' | 'ai';
}

interface ExtraRecipeSeed {
  id: string;
  dish: string;
  slotHint: MealSlotKey;
  ingredients: MealIngredientItem[];
}

const LEFTOVER_RECIPE_SEEDS: ExtraRecipeSeed[] = [
  {
    id: 'nasi-goreng-kulkas',
    dish: 'Nasi Goreng Telur Sisa Kulkas',
    slotHint: 'sarapan',
    ingredients: [
      { id: 'ngk-1', name: 'Nasi putih', qtyLabel: '2 piring', estimatedPrice: 5000 },
      { id: 'ngk-2', name: 'Telur ayam', qtyLabel: '2 butir', estimatedPrice: 4000 },
      { id: 'ngk-3', name: 'Bawang merah & putih', qtyLabel: '1 porsi', estimatedPrice: 3000 },
      { id: 'ngk-4', name: 'Kecap manis', qtyLabel: '2 sdm', estimatedPrice: 2000 },
    ],
  },
  {
    id: 'orek-tempe-tahu',
    dish: 'Orek Tempe Tahu Kecap Pedas',
    slotHint: 'siang',
    ingredients: [
      { id: 'ott-1', name: 'Tempe', qtyLabel: '1 papan', estimatedPrice: 6000 },
      { id: 'ott-2', name: 'Tahu putih', qtyLabel: '4 potong', estimatedPrice: 6000 },
      { id: 'ott-3', name: 'Cabai & bawang', qtyLabel: '1 porsi', estimatedPrice: 4000 },
      { id: 'ott-4', name: 'Kecap manis', qtyLabel: '3 sdm', estimatedPrice: 2000 },
    ],
  },
  {
    id: 'sup-telur-wortel',
    dish: 'Sup Telur Wortel Kol Hangat',
    slotHint: 'malam',
    ingredients: [
      { id: 'stw-1', name: 'Telur ayam', qtyLabel: '2 butir', estimatedPrice: 4000 },
      { id: 'stw-2', name: 'Wortel', qtyLabel: '2 buah', estimatedPrice: 4000 },
      { id: 'stw-3', name: 'Kol', qtyLabel: '1/4 buah', estimatedPrice: 4000 },
      { id: 'stw-4', name: 'Bawang putih & daun bawang', qtyLabel: '1 porsi', estimatedPrice: 3000 },
    ],
  },
  {
    id: 'cah-kangkung-ayam',
    dish: 'Cah Kangkung Suwir Ayam',
    slotHint: 'siang',
    ingredients: [
      { id: 'cka-1', name: 'Kangkung', qtyLabel: '2 ikat', estimatedPrice: 6000 },
      { id: 'cka-2', name: 'Ayam fillet', qtyLabel: '150 gr', estimatedPrice: 12000 },
      { id: 'cka-3', name: 'Bawang putih & saus tiram', qtyLabel: '1 porsi', estimatedPrice: 4000 },
    ],
  },
  {
    id: 'dadar-mie-sayur',
    dish: 'Telur Dadar Mie & Sayuran',
    slotHint: 'sarapan',
    ingredients: [
      { id: 'dms-1', name: 'Mie instan / telur', qtyLabel: '1 bungkus', estimatedPrice: 3500 },
      { id: 'dms-2', name: 'Telur ayam', qtyLabel: '2 butir', estimatedPrice: 4000 },
      { id: 'dms-3', name: 'Daun bawang / wortel', qtyLabel: '1 porsi', estimatedPrice: 3000 },
    ],
  },
  {
    id: 'sambal-goreng-kentang',
    dish: 'Kentang Balado Tahu Rumahan',
    slotHint: 'malam',
    ingredients: [
      { id: 'sgk-1', name: 'Kentang', qtyLabel: '500 gr', estimatedPrice: 10000 },
      { id: 'sgk-2', name: 'Tahu putih', qtyLabel: '5 potong', estimatedPrice: 6000 },
      { id: 'sgk-3', name: 'Cabai merah & bawang', qtyLabel: '1 paket', estimatedPrice: 5000 },
    ],
  },
];

export function parseFridgeTokens(rawInput: string): string[] {
  return Array.from(
    new Set(
      rawInput
        .split(/[,;\n/]+/)
        .map((s) => s.trim().toLowerCase())
        .filter((s) => s.length >= 2),
    ),
  );
}

export function matchLeftoverRecipes(params: {
  ingredientsText: string;
  weeklyKitchenBudget?: number;
  limit?: number;
}): LeftoverMealSuggestion[] {
  const tokens = parseFridgeTokens(params.ingredientsText);
  const weeklyBudget = params.weeklyKitchenBudget || 0;
  const maxPerMeal = weeklyBudget > 0 ? Math.max(15000, Math.round(weeklyBudget / 10)) : 999_999;

  const combinedPool: ExtraRecipeSeed[] = [
    ...LEFTOVER_RECIPE_SEEDS,
    ...NUSANTARA_MEAL_TEMPLATES.map((tpl) => ({
      id: `tpl-${tpl.id}`,
      dish: tpl.dishName,
      slotHint: tpl.slotHint,
      ingredients: tpl.ingredients.map((ing, idx) => ({
        id: `tpl-${tpl.id}-ing-${idx}`,
        name: ing.name,
        qtyLabel: ing.qtyLabel,
        estimatedPrice: ing.estimatedPrice,
      })),
    })),
  ];

  const scored: LeftoverMealSuggestion[] = combinedPool.map((seed) => {
    const matchedIngredients: string[] = [];
    const missingIngredients: MealIngredientItem[] = [];

    for (const ing of seed.ingredients) {
      const ingLower = ing.name.toLowerCase();
      const matched =
        tokens.length > 0 &&
        tokens.some((tok) => ingLower.includes(tok) || tok.includes(ingLower.split(' ')[0]));
      if (matched) {
        matchedIngredients.push(ing.name);
      } else {
        missingIngredients.push(ing);
      }
    }

    const totalCount = Math.max(1, seed.ingredients.length);
    const matchScorePct = Math.round((matchedIngredients.length / totalCount) * 100);
    const estimatedExtraCost = missingIngredients.reduce((s, i) => s + i.estimatedPrice, 0);
    const eatOutBaseline = 45000;
    const estimatedSavingsVsEatOut = Math.max(0, eatOutBaseline - estimatedExtraCost);

    const reason =
      matchedIngredients.length > 0
        ? `Memanfaatkan ${matchedIngredients.join(', ')} yang sudah ada di rumah sehingga tambahan belanja cukup hemat.`
        : 'Pilihan menu harian hemat yang mudah dimasak dari bahan pasar sederhana.';

    return {
      id: seed.id,
      dish: seed.dish,
      reason,
      slotHint: seed.slotHint,
      matchScorePct,
      matchedIngredients,
      missingIngredients,
      estimatedExtraCost,
      estimatedSavingsVsEatOut,
      source: 'local',
    };
  });

  return scored
    .sort((a, b) => {
      if (b.matchScorePct !== a.matchScorePct) return b.matchScorePct - a.matchScorePct;
      const aFits = a.estimatedExtraCost <= maxPerMeal ? 1 : 0;
      const bFits = b.estimatedExtraCost <= maxPerMeal ? 1 : 0;
      if (bFits !== aFits) return bFits - aFits;
      return a.estimatedExtraCost - b.estimatedExtraCost;
    })
    .slice(0, params.limit || 4);
}
