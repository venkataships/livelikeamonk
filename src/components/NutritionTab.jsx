import { useMemo, useState } from 'react';
import {
  Utensils,
  Sparkles,
  Plus,
  Trash2,
  ShoppingCart,
  Check,
  Copy,
  ChefHat,
  Package,
} from 'lucide-react';
import { formatShortDate } from '../lib/lifeAnalytics';

const QUICK_MEAL_PRESETS = [
  {
    label: 'Protein Shake + Banana',
    slot: 'post_workout',
    protein_g: 32,
    calories: 270,
    fiber_g: 4,
    veggie_servings: 1,
    quality_tag: 'whole_food',
  },
  {
    label: '3 Pasture Eggs + Sourdough Toast + Greens',
    slot: 'breakfast',
    protein_g: 25,
    calories: 410,
    fiber_g: 5,
    veggie_servings: 1.5,
    quality_tag: 'whole_food',
  },
  {
    label: 'Greek Yogurt Bowl + Blueberries + Chia',
    slot: 'breakfast',
    protein_g: 24,
    calories: 290,
    fiber_g: 6,
    veggie_servings: 1,
    quality_tag: 'whole_food',
  },
  {
    label: 'Grilled Chicken / Tofu + Rice + Roasted Veggies',
    slot: 'lunch',
    protein_g: 44,
    calories: 560,
    fiber_g: 8,
    veggie_servings: 2,
    quality_tag: 'whole_food',
  },
  {
    label: 'Red Lentil Dal + Paneer + Warm Roti / Quinoa',
    slot: 'dinner',
    protein_g: 36,
    calories: 540,
    fiber_g: 11,
    veggie_servings: 1.5,
    quality_tag: 'whole_food',
  },
];

const PANTRY_STATUS_ORDER = ['in_stock', 'low', 'out'];
const STATUS_BADGE = {
  in_stock: {
    label: 'In Stock',
    cls: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
  },
  low: {
    label: 'Running Low',
    cls: 'border-amber-500/35 bg-amber-500/15 text-amber-300',
  },
  out: {
    label: 'Out',
    cls: 'border-rose-500/35 bg-rose-500/15 text-rose-300',
  },
};

const CATEGORY_LABELS = {
  protein: 'Proteins',
  dairy_eggs: 'Dairy & Eggs',
  produce: 'Produce & Greens',
  grains_legumes: 'Grains & Legumes',
  fats_spices: 'Healthy Fats & Spices',
  other: 'Other Staples',
};

export default function NutritionTab({
  supabase,
  todayStr,
  profile,
  meals,
  pantryItems,
  onAddMeal,
  onDeleteMeal,
  onAddPantryItem,
  onCyclePantryStatus,
  onDeletePantryItem,
  onAskCoach,
}) {
  const [mealSlot, setMealSlot] = useState('lunch');
  const [description, setDescription] = useState('');
  const [proteinG, setProteinG] = useState('');
  const [calories, setCalories] = useState('');
  const [fiberG, setFiberG] = useState('');
  const [veggieServings, setVeggieServings] = useState('');
  const [qualityTag, setQualityTag] = useState('whole_food');
  const [aiEstimated, setAiEstimated] = useState(false);
  const [aiSummary, setAiSummary] = useState('');
  const [estimating, setEstimating] = useState(false);
  const [estimateError, setEstimateError] = useState('');
  const [savingMeal, setSavingMeal] = useState(false);

  // Pantry form
  const [newPantryName, setNewPantryName] = useState('');
  const [newPantryCat, setNewPantryCat] = useState('protein');
  const [copiedGrocery, setCopiedGrocery] = useState(false);

  const todayMeals = useMemo(
    () => meals.filter((m) => m.meal_date === todayStr),
    [meals, todayStr]
  );

  const totals = useMemo(
    () =>
      todayMeals.reduce(
        (acc, m) => ({
          protein: acc.protein + (Number(m.protein_g) || 0),
          calories: acc.calories + (Number(m.calories) || 0),
          fiber: acc.fiber + (Number(m.fiber_g) || 0),
          veggies: acc.veggies + (Number(m.veggie_servings) || 0),
        }),
        { protein: 0, calories: 0, fiber: 0, veggies: 0 }
      ),
    [todayMeals]
  );

  const groceryShortlist = useMemo(
    () => pantryItems.filter((p) => p.status === 'low' || p.status === 'out'),
    [pantryItems]
  );

  const handleAiEstimate = async () => {
    const clean = description.trim();
    if (!clean) {
      setEstimateError('Type what you ate first (e.g. "3 eggs, avocado toast, cup Greek yogurt").');
      return;
    }
    setEstimating(true);
    setEstimateError('');
    setAiSummary('');
    try {
      const { data, error } = await supabase.functions.invoke('life-coach', {
        body: { action: 'estimate_meal', description: clean },
      });
      if (error) throw error;
      if (!data?.ok) {
        throw new Error(data?.error || 'Could not estimate macros.');
      }
      const est = data.estimate;
      setProteinG(String(est.protein_g ?? 0));
      setCalories(String(est.calories ?? 0));
      setFiberG(String(est.fiber_g ?? 0));
      setVeggieServings(String(est.veggie_servings ?? 0));
      setQualityTag(est.quality_tag || 'whole_food');
      setAiEstimated(true);
      setAiSummary(est.summary || '');
    } catch (err) {
      setEstimateError(err?.message || 'AI macro estimate unavailable.');
    } finally {
      setEstimating(false);
    }
  };

  const handleSubmitMeal = async (e) => {
    e.preventDefault();
    if (!description.trim()) return;
    setSavingMeal(true);
    try {
      await onAddMeal({
        meal_date: todayStr,
        meal_slot: mealSlot,
        description: description.trim(),
        protein_g: Math.max(0, Number(proteinG) || 0),
        calories: Math.max(0, Number(calories) || 0),
        fiber_g: Math.max(0, Number(fiberG) || 0),
        veggie_servings: Math.max(0, Number(veggieServings) || 0),
        quality_tag: qualityTag,
        ai_estimated: aiEstimated,
      });
      setDescription('');
      setProteinG('');
      setCalories('');
      setFiberG('');
      setVeggieServings('');
      setAiEstimated(false);
      setAiSummary('');
    } finally {
      setSavingMeal(false);
    }
  };

  const handlePresetAdd = async (preset) => {
    await onAddMeal({
      meal_date: todayStr,
      meal_slot: preset.slot,
      description: preset.label,
      protein_g: preset.protein_g,
      calories: preset.calories,
      fiber_g: preset.fiber_g,
      veggie_servings: preset.veggie_servings,
      quality_tag: preset.quality_tag,
      ai_estimated: false,
    });
  };

  const handleAddPantry = async (e) => {
    e.preventDefault();
    const clean = newPantryName.trim();
    if (!clean) return;
    await onAddPantryItem({
      name: clean,
      category: newPantryCat,
      status: 'in_stock',
      is_staple: true,
      quantity_note: '',
    });
    setNewPantryName('');
  };

  const copyGroceryList = async () => {
    const text = groceryShortlist
      .map((item) => `- [ ] ${item.name} (${item.status === 'out' ? 'Out' : 'Running low'})`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedGrocery(true);
      setTimeout(() => setCopiedGrocery(false), 2500);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const remainingProtein = Math.max(0, (profile.protein_target_g || 150) - totals.protein);

  return (
    <div className="space-y-6">
      {/* Daily Nutrition Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          {
            label: 'Protein Anchor',
            value: `${totals.protein}g`,
            target: `${profile.protein_target_g || 150}g`,
            pct: Math.min(100, Math.round((totals.protein / (profile.protein_target_g || 150)) * 100)),
            bar: 'bg-emerald-500',
          },
          {
            label: 'Energy Intake',
            value: `${totals.calories}`,
            target: `${profile.calories_target || 2200} kcal`,
            pct: Math.min(100, Math.round((totals.calories / (profile.calories_target || 2200)) * 100)),
            bar: 'bg-amber-400',
          },
          {
            label: 'Gut Fiber',
            value: `${totals.fiber}g`,
            target: `${profile.fiber_target_g || 30}g`,
            pct: Math.min(100, Math.round((totals.fiber / (profile.fiber_target_g || 30)) * 100)),
            bar: 'bg-sky-400',
          },
          {
            label: 'Plants & Produce',
            value: `${totals.veggies}`,
            target: `${profile.veggie_target_servings || 4} servings`,
            pct: Math.min(
              100,
              Math.round((totals.veggies / (profile.veggie_target_servings || 4)) * 100)
            ),
            bar: 'bg-violet-400',
          },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-4"
          >
            <div className="text-xs text-zinc-400 font-medium">{card.label}</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-zinc-100">
              {card.value}
              <span className="text-xs font-normal text-zinc-500"> / {card.target}</span>
            </div>
            <div className="mt-2.5 h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
              <div className={`h-full rounded-full ${card.bar}`} style={{ width: `${card.pct}%` }} />
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Meal Logger + Quick Presets */}
        <div className="min-w-0 lg:col-span-7 space-y-5">
          <form
            onSubmit={handleSubmitMeal}
            className="rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                  <Utensils className="h-4 w-4 text-amber-400" />
                  <span>Frictionless Meal Logger</span>
                </h3>
                <p className="text-xs text-zinc-400">
                  Type plain English and click <strong>AI Estimate</strong> (Gemini 3.5 Flash-Lite) —
                  zero tedious calorie math.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAiEstimate}
                disabled={estimating}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{estimating ? 'Estimating…' : 'AI Estimate Macros'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <select
                value={mealSlot}
                onChange={(e) => setMealSlot(e.target.value)}
                className="sm:col-span-3 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100"
              >
                <option value="breakfast">Breakfast</option>
                <option value="lunch">Lunch</option>
                <option value="dinner">Dinner</option>
                <option value="post_workout">Post-Workout</option>
                <option value="snack">Snack</option>
              </select>
              <input
                type="text"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder='e.g. "250g Greek yogurt, scoop whey, handful walnuts & berries"'
                className="sm:col-span-9 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100"
              />
            </div>

            {estimateError && <p className="text-xs text-rose-400">{estimateError}</p>}
            {aiSummary && (
              <p className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                ✨ {aiSummary}
              </p>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Protein (g)</label>
                <input
                  type="number"
                  value={proteinG}
                  onChange={(e) => setProteinG(e.target.value)}
                  placeholder="35"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs tabular-nums text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Calories</label>
                <input
                  type="number"
                  value={calories}
                  onChange={(e) => setCalories(e.target.value)}
                  placeholder="480"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs tabular-nums text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Fiber (g)</label>
                <input
                  type="number"
                  value={fiberG}
                  onChange={(e) => setFiberG(e.target.value)}
                  placeholder="6"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs tabular-nums text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Plants/Veg</label>
                <input
                  type="number"
                  step="0.5"
                  value={veggieServings}
                  onChange={(e) => setVeggieServings(e.target.value)}
                  placeholder="1.5"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs tabular-nums text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Quality</label>
                <select
                  value={qualityTag}
                  onChange={(e) => setQualityTag(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-100"
                >
                  <option value="whole_food">Whole Food</option>
                  <option value="balanced">Balanced</option>
                  <option value="treat">Joyful Treat</option>
                  <option value="takeout">Takeout</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingMeal}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{savingMeal ? 'Logging…' : 'Log Meal'}</span>
            </button>

            {/* 1-Tap Staples (Clean Horizontal Scroll Strip) */}
            <div className="pt-2 border-t border-zinc-800/60 space-y-1.5">
              <div className="text-[11px] text-zinc-500">Quick high-protein staples:</div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {QUICK_MEAL_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => handlePresetAdd(p)}
                    className="shrink-0 rounded-full border border-zinc-800 bg-zinc-900/70 px-3 py-1 text-[11px] text-zinc-300 hover:border-emerald-500/40 hover:text-emerald-300 transition"
                  >
                    + {p.label.split('+')[0].trim()} ({p.protein_g}g)
                  </button>
                ))}
              </div>
            </div>
          </form>

          {/* Today & Recent Meals */}
          <div className="rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-5 space-y-3">
            <h3 className="text-sm font-semibold text-zinc-100">Recent Logged Meals</h3>
            {meals.length === 0 ? (
              <p className="text-xs text-zinc-500">
                No meals logged yet — tap a quick staple above or describe your meal!
              </p>
            ) : (
              <div className="divide-y divide-zinc-800/70">
                {meals.slice(0, 16).map((m) => (
                  <div key={m.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-mono text-zinc-500">
                          {formatShortDate(m.meal_date)}
                        </span>
                        <span className="rounded-md bg-zinc-800 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-zinc-300">
                          {m.meal_slot.replace('_', ' ')}
                        </span>
                        <span className="text-xs font-medium text-zinc-100">{m.description}</span>
                      </div>
                      <div className="text-[11px] text-zinc-400 tabular-nums">
                        <strong className="text-emerald-400">{m.protein_g}g protein</strong> •{' '}
                        {m.calories} kcal • {m.fiber_g}g fiber • {m.veggie_servings} veg
                        {m.ai_estimated && (
                          <span className="ml-1.5 text-emerald-300/80">• ✨ AI est</span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteMeal(m.id)}
                      className="p-1 text-zinc-500 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Smart Pantry + AI Kitchen Chef Bridge + Auto Grocery Shortlist */}
        <div className="min-w-0 lg:col-span-5 space-y-5">
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-emerald-300 font-semibold text-sm">
              <ChefHat className="h-4 w-4" />
              <span>AI Kitchen Chef (Uses Your Live Pantry)</span>
            </div>
            <p className="text-xs text-zinc-300">
              Remaining protein target today: <strong>{remainingProtein}g</strong>. Ask Gemini 4 to
              design a fast, flavorful recipe from what’s currently <em>In Stock</em> below.
            </p>
            <button
              type="button"
              onClick={() =>
                onAskCoach(
                  'kitchen',
                  `I still need about ${remainingProtein}g of protein today. Using ONLY my In-Stock pantry items (plus basic spices), give me 2 delicious 15-minute meal ideas with exact quick steps and approximate macros.`
                )
              }
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 transition"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>What Can I Cook in 15 Mins Right Now?</span>
            </button>
          </div>

          <div className="rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                <Package className="h-4 w-4 text-sky-400" />
                <span>Smart Pantry Inventory</span>
              </h3>
              <span className="text-[11px] text-zinc-500">Tap badge to cycle status</span>
            </div>

            <form onSubmit={handleAddPantry} className="flex flex-wrap sm:flex-nowrap gap-2">
              <input
                type="text"
                value={newPantryName}
                onChange={(e) => setNewPantryName(e.target.value)}
                placeholder="Add staple (e.g. Salmon, Tempeh, Kimchi)…"
                className="flex-1 min-w-0 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-100"
              />
              <select
                value={newPantryCat}
                onChange={(e) => setNewPantryCat(e.target.value)}
                className="rounded-xl border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-100"
              >
                {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="rounded-xl bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
              >
                Add
              </button>
            </form>

            {pantryItems.length === 0 ? (
              <p className="text-xs text-zinc-500">
                Load the Starter Blueprint on Today Hub or add your go-to staples above.
              </p>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {pantryItems.map((item) => {
                  const st = STATUS_BADGE[item.status] || STATUS_BADGE.in_stock;
                  const nextStatus =
                    PANTRY_STATUS_ORDER[
                      (PANTRY_STATUS_ORDER.indexOf(item.status) + 1) % PANTRY_STATUS_ORDER.length
                    ];
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800/70 bg-zinc-900/40 px-3 py-2"
                    >
                      <div>
                        <div className="text-xs font-medium text-zinc-100">{item.name}</div>
                        <div className="text-[10px] text-zinc-500">
                          {CATEGORY_LABELS[item.category] || item.category}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onCyclePantryStatus(item.id, nextStatus)}
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition ${st.cls}`}
                        >
                          {st.label}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeletePantryItem(item.id)}
                          className="p-1 text-zinc-500 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Auto Grocery Shortlist */}
          <div className="rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                <ShoppingCart className="h-4 w-4 text-amber-400" />
                <span>Auto Grocery Shortlist ({groceryShortlist.length})</span>
              </h3>
              {groceryShortlist.length > 0 && (
                <button
                  type="button"
                  onClick={copyGroceryList}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[11px] text-zinc-300 hover:bg-zinc-800"
                >
                  {copiedGrocery ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Copy List</span>
                    </>
                  )}
                </button>
              )}
            </div>
            {groceryShortlist.length === 0 ? (
              <p className="text-xs text-zinc-500">
                All staples stocked! Mark any item above as <em>Running Low</em> or <em>Out</em> to
                queue it here automatically.
              </p>
            ) : (
              <ul className="space-y-1.5 text-xs text-zinc-300">
                {groceryShortlist.map((g) => (
                  <li key={g.id} className="flex items-center justify-between">
                    <span>• {g.name}</span>
                    <span
                      className={`text-[11px] ${
                        g.status === 'out' ? 'text-rose-400' : 'text-amber-400'
                      }`}
                    >
                      {g.status === 'out' ? 'Out' : 'Running low'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
