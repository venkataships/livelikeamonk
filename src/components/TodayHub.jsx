import { useEffect, useMemo, useState } from 'react';
import {
  Flame,
  Dumbbell,
  Utensils,
  Droplets,
  Footprints,
  Sun,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Zap,
  Scale,
  Trophy,
  HeartHandshake,
  ArrowRight,
  Compass,
  Smartphone,
  Clock,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Scatter,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  SPLIT_META,
  computeChoreDueInfo,
  computeReadinessAdvice,
  computeWeightMovingAverageSeries,
  computeWorkoutQueueState,
  formatShortDate,
  shiftDateStr,
} from '../lib/lifeAnalytics';

const RATING_PILLS = [1, 2, 3, 4, 5];

const SLIP_PRESETS = [
  {
    label: '📱 Morning phone (20m)',
    impulse_type: 'morning_phone',
    occurred_time: '08:30',
    duration_minutes: '20',
    halt_trigger: 'autopilot',
    description: 'Woke up and scrolled phone in bed',
  },
  {
    label: '🌀 Scroll loop (15m)',
    impulse_type: 'doomscrolling',
    occurred_time: '',
    duration_minutes: '15',
    halt_trigger: 'lonely_bored',
    description: 'Got pulled into a mindless scroll loop',
  },
  {
    label: '🌙 Late bedtime scroll (30m)',
    impulse_type: 'late_sleep',
    occurred_time: '',
    duration_minutes: '30',
    halt_trigger: 'tired',
    description: 'Stayed up scrolling instead of sleeping',
  },
  {
    label: '🍪 Mindless snack',
    impulse_type: 'food_craving',
    occurred_time: '',
    duration_minutes: '10',
    halt_trigger: 'hungry',
    description: 'Mindless snacking out of habit or stress',
  },
];

export default function TodayHub({
  todayStr,
  profile,
  checkins,
  workoutLogs,
  meals,
  chores,
  impulseLogs,
  joyLogs,
  isStarterEmpty,
  seedingStarter,
  onLoadStarterBlueprint,
  onSaveCheckin,
  onAddImpulseLog,
  onOpenTab,
  onLaunchWorkout,
  onAskCoach,
}) {
  const todayCheckin = useMemo(
    () => checkins.find((c) => c.log_date === todayStr) || null,
    [checkins, todayStr]
  );

  const [draft, setDraft] = useState({
    sleep_hours: '',
    wake_time: '',
    morning_phone_minutes: '',
    sleep_quality: 4,
    energy_level: 4,
    soreness_level: 2,
    mood_score: 4,
    bodyweight_lbs: '',
    waist_inches: '',
    steps: 0,
    water_oz: 0,
    sunlight_done: false,
    win_of_day: '',
  });
  const [saving, setSaving] = useState(false);

  // Quick Habit & Drift Log state
  const [slipDraft, setSlipDraft] = useState({
    impulse_type: 'morning_phone',
    halt_trigger: 'autopilot',
    description: '',
    occurred_time: '',
    duration_minutes: '',
    tomorrow_fix: '',
  });
  const [savingSlip, setSavingSlip] = useState(false);
  const [slipSavedMsg, setSlipSavedMsg] = useState(false);

  useEffect(() => {
    if (todayCheckin) {
      setDraft({
        sleep_hours: todayCheckin.sleep_hours ?? '',
        wake_time: todayCheckin.wake_time || '',
        morning_phone_minutes:
          todayCheckin.morning_phone_minutes === null ||
          todayCheckin.morning_phone_minutes === undefined
            ? ''
            : String(todayCheckin.morning_phone_minutes),
        sleep_quality: todayCheckin.sleep_quality ?? 4,
        energy_level: todayCheckin.energy_level ?? 4,
        soreness_level: todayCheckin.soreness_level ?? 2,
        mood_score: todayCheckin.mood_score ?? 4,
        bodyweight_lbs: todayCheckin.bodyweight_lbs ?? '',
        waist_inches: todayCheckin.waist_inches ?? '',
        steps: Number(todayCheckin.steps || 0),
        water_oz: Number(todayCheckin.water_oz || 0),
        sunlight_done: Boolean(todayCheckin.sunlight_done),
        win_of_day: todayCheckin.win_of_day || '',
      });
    }
  }, [todayCheckin]);

  const queueState = useMemo(
    () => computeWorkoutQueueState(workoutLogs, profile.split_rotation, todayStr),
    [workoutLogs, profile.split_rotation, todayStr]
  );

  const todayMeals = useMemo(
    () => meals.filter((m) => m.meal_date === todayStr),
    [meals, todayStr]
  );

  const todayNutrition = useMemo(
    () =>
      todayMeals.reduce(
        (acc, m) => ({
          protein_g: acc.protein_g + (Number(m.protein_g) || 0),
          calories: acc.calories + (Number(m.calories) || 0),
          fiber_g: acc.fiber_g + (Number(m.fiber_g) || 0),
          veggies: acc.veggies + (Number(m.veggie_servings) || 0),
        }),
        { protein_g: 0, calories: 0, fiber_g: 0, veggies: 0 }
      ),
    [todayMeals]
  );

  const dueChores = useMemo(
    () =>
      chores
        .filter((c) => c.is_active)
        .map((c) => ({ ...c, due: computeChoreDueInfo(c, todayStr) }))
        .filter((c) => c.due.isDue),
    [chores, todayStr]
  );

  const readiness = useMemo(
    () => computeReadinessAdvice(todayCheckin),
    [todayCheckin]
  );

  const weightSeries = useMemo(
    () => computeWeightMovingAverageSeries(checkins, todayStr, 21),
    [checkins, todayStr]
  );
  const hasWeightPoints = useMemo(
    () => weightSeries.some((p) => p.weight !== null),
    [weightSeries]
  );

  // 14-day Protein & Workout Consistency Series
  const consistencySeries = useMemo(() => {
    const out = [];
    for (let i = 13; i >= 0; i--) {
      const d = shiftDateStr(todayStr, -i);
      const dayProt = meals
        .filter((m) => m.meal_date === d)
        .reduce((s, m) => s + (Number(m.protein_g) || 0), 0);
      const didWorkout = workoutLogs.some((w) => w.workout_date === d);
      out.push({
        date: d,
        label: formatShortDate(d),
        protein: dayProt,
        workoutBonus: didWorkout ? 1 : 0,
      });
    }
    return out;
  }, [meals, workoutLogs, todayStr]);

  // Weekly Monk Scorecard (rolling 7 days)
  const scorecard = useMemo(() => {
    const weekStart = shiftDateStr(todayStr, -6);
    const wkWorkouts = workoutLogs.filter((w) => w.workout_date >= weekStart).length;
    const wkMealDays = new Set(
      meals.filter((m) => m.meal_date >= weekStart).map((m) => m.meal_date)
    ).size;
    const wkProteinTotal = meals
      .filter((m) => m.meal_date >= weekStart)
      .reduce((s, m) => s + (Number(m.protein_g) || 0), 0);
    const avgProtein = wkMealDays > 0 ? Math.round(wkProteinTotal / wkMealDays) : 0;

    const wkImpulses = impulseLogs.filter((x) => x.log_date >= weekStart);
    const surfedCount = wkImpulses.filter((x) => x.outcome !== 'acted').length;
    const surfRate =
      wkImpulses.length > 0 ? Math.round((surfedCount / wkImpulses.length) * 100) : 100;

    const wkJoyCount = joyLogs.filter((j) => j.log_date >= weekStart).length;

    return {
      wkWorkouts,
      avgProtein,
      surfRate,
      surfedCount,
      totalImpulses: wkImpulses.length,
      wkJoyCount,
    };
  }, [workoutLogs, meals, impulseLogs, joyLogs, todayStr]);

  const quickPatch = async (patch) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    setSaving(true);
    try {
      await onSaveCheckin({
        log_date: todayStr,
        sleep_hours: next.sleep_hours === '' ? null : Number(next.sleep_hours),
        wake_time: next.wake_time || null,
        morning_phone_minutes:
          next.morning_phone_minutes === '' || next.morning_phone_minutes === null
            ? null
            : Math.max(0, Number(next.morning_phone_minutes)),
        sleep_quality: Number(next.sleep_quality || 4),
        energy_level: Number(next.energy_level || 4),
        soreness_level: Number(next.soreness_level || 2),
        mood_score: Number(next.mood_score || 4),
        bodyweight_lbs: next.bodyweight_lbs === '' ? null : Number(next.bodyweight_lbs),
        waist_inches: next.waist_inches === '' ? null : Number(next.waist_inches),
        steps: Math.max(0, Number(next.steps || 0)),
        water_oz: Math.max(0, Number(next.water_oz || 0)),
        sunlight_done: Boolean(next.sunlight_done),
        win_of_day: next.win_of_day || '',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCheckinSubmit = async (e) => {
    e.preventDefault();
    await quickPatch({});
  };

  const todaySlips = useMemo(
    () => impulseLogs.filter((item) => item.log_date === todayStr).slice(0, 2),
    [impulseLogs, todayStr]
  );

  const yesterdayReminderFix = useMemo(() => {
    const yesterdayStr = shiftDateStr(todayStr, -1);
    return (
      impulseLogs.find(
        (item) => item.log_date === yesterdayStr && item.tomorrow_fix && item.tomorrow_fix.trim()
      )?.tomorrow_fix || ''
    );
  }, [impulseLogs, todayStr]);

  const handleQuickSlipSubmit = async (e) => {
    e.preventDefault();
    const cleanDesc = slipDraft.description.trim();
    if (!cleanDesc || !onAddImpulseLog) return;
    setSavingSlip(true);
    try {
      await onAddImpulseLog({
        log_date: todayStr,
        impulse_type: slipDraft.impulse_type,
        description: cleanDesc,
        halt_trigger: slipDraft.halt_trigger,
        intensity: 3,
        outcome: 'acted',
        occurred_time: slipDraft.occurred_time || '',
        duration_minutes:
          slipDraft.duration_minutes === ''
            ? null
            : Math.max(0, Number(slipDraft.duration_minutes)),
        tomorrow_fix: slipDraft.tomorrow_fix.trim(),
        swap_action: '',
        takeaway: '',
      });
      setSlipDraft((prev) => ({
        ...prev,
        description: '',
        occurred_time: '',
        duration_minutes: '',
        tomorrow_fix: '',
      }));
      setSlipSavedMsg(true);
      setTimeout(() => setSlipSavedMsg(false), 3000);
    } finally {
      setSavingSlip(false);
    }
  };

  const nextSplitInfo = SPLIT_META[queueState.nextSplit] || SPLIT_META.push;
  const proteinPct = Math.min(
    100,
    Math.round((todayNutrition.protein_g / (profile.protein_target_g || 150)) * 100)
  );
  const waterPct = Math.min(
    100,
    Math.round(((Number(draft.water_oz) || 0) / (profile.water_target_oz || 96)) * 100)
  );
  const stepsPct = Math.min(
    100,
    Math.round(((Number(draft.steps) || 0) / (profile.steps_target || 8500)) * 100)
  );
  const workoutPct = Math.min(
    100,
    Math.round((queueState.workoutsLast7Days / (profile.weekly_workout_target || 4)) * 100)
  );

  return (
    <div className="space-y-6">
      {/* First-Run Starter Blueprint Banner */}
      {isStarterEmpty && (
        <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-emerald-300 font-semibold text-sm">
              <Sparkles className="h-4 w-4" />
              <span>Welcome to LiveLikeAMonk — Load Your Starter Blueprint?</span>
            </div>
            <p className="text-xs text-zinc-300 max-w-2xl">
              Pre-populate your <strong>Push / Pull / Legs / Core + 15-Min Rescue</strong> workout
              templates, nutrient-rich pantry staples, light household upkeep habits, and a 5-min /
              30-min / weekend Joy Menu in one click. Everything stays 100% editable.
            </p>
          </div>
          <button
            type="button"
            disabled={seedingStarter}
            onClick={onLoadStarterBlueprint}
            className="shrink-0 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50 transition"
          >
            <Sparkles className="h-4 w-4" />
            <span>{seedingStarter ? 'Loading Blueprint…' : 'Load Monk Starter Blueprint'}</span>
          </button>
        </div>
      )}

      {/* Never Miss Twice / Workout Queue Hero Banner */}
      <div
        className={`rounded-2xl border p-5 ${
          queueState.workedOutToday
            ? 'border-emerald-500/30 bg-emerald-500/10'
            : queueState.neverMissTwiceAlert
            ? 'border-amber-500/40 bg-amber-500/10'
            : 'border-zinc-800 bg-zinc-950/80'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              {queueState.workedOutToday ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Today’s Workout Complete
                </span>
              ) : queueState.neverMissTwiceAlert ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Never Miss Twice Rule Active
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-sky-300">
                  <Flame className="h-3.5 w-3.5" />
                  Momentum Intact ({queueState.noDoubleMissStreakDays}d no-double-miss streak)
                </span>
              )}

              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${nextSplitInfo.badgeClass}`}>
                Next Up: {nextSplitInfo.label}
              </span>
            </div>

            <h2 className="text-base sm:text-lg font-bold text-zinc-100">
              {queueState.workedOutToday
                ? 'Strong work showing up today — refuel with protein, water & joyful rest.'
                : queueState.daysSinceLastWorkout === null
                ? `Start your comeback today with ${nextSplitInfo.label} (${nextSplitInfo.subtitle}).`
                : queueState.neverMissTwiceAlert
                ? `It’s been ${queueState.daysSinceLastWorkout} days since your last session — protect the chain today!`
                : `Yesterday’s momentum is banking for you. Queued next: ${nextSplitInfo.label}.`}
            </h2>

            <p className="text-xs text-zinc-400">
              {profile.north_star || 'Strong body, calm mind, nutrient-rich meals, joyful days.'}
            </p>
          </div>

          {!queueState.workedOutToday && (
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => onLaunchWorkout(queueState.nextSplit)}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 transition"
              >
                <Dumbbell className="h-4 w-4" />
                <span>Start {nextSplitInfo.label}</span>
              </button>
              <button
                type="button"
                onClick={() => onLaunchWorkout('rescue')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-fuchsia-500/40 bg-fuchsia-500/10 px-3.5 py-2.5 text-xs font-medium text-fuchsia-200 hover:bg-fuchsia-500/20 transition"
              >
                <Zap className="h-3.5 w-3.5 text-fuchsia-400" />
                <span>15-Min Rescue</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 4 Daily Anchors */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => onOpenTab('workouts')}
          className="text-left rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-4 hover:border-zinc-700 transition"
        >
          <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
            <span className="font-medium">7-Day Workouts</span>
            <Dumbbell className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold tabular-nums text-zinc-100">
            {queueState.workoutsLast7Days}
            <span className="text-sm font-normal text-zinc-500">
              {' '}
              / {profile.weekly_workout_target || 4}
            </span>
          </div>
          <div className="mt-2.5 h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{ width: `${workoutPct}%` }}
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenTab('nutrition')}
          className="text-left rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-4 hover:border-zinc-700 transition"
        >
          <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
            <span className="font-medium">Protein Today</span>
            <Utensils className="h-4 w-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold tabular-nums text-zinc-100">
            {todayNutrition.protein_g}g
            <span className="text-sm font-normal text-zinc-500">
              {' '}
              / {profile.protein_target_g || 150}g
            </span>
          </div>
          <div className="mt-2.5 h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-amber-400 transition-all"
              style={{ width: `${proteinPct}%` }}
            />
          </div>
        </button>

        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
            <span className="font-medium">Hydration</span>
            <Droplets className="h-4 w-4 text-sky-400" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div className="text-2xl font-bold tabular-nums text-zinc-100">
              {draft.water_oz || 0}
              <span className="text-sm font-normal text-zinc-500">
                {' '}
                / {profile.water_target_oz || 96} oz
              </span>
            </div>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => quickPatch({ water_oz: (Number(draft.water_oz) || 0) + 12 })}
                className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium text-sky-300 hover:bg-sky-500/20"
              >
                +12oz
              </button>
            </div>
          </div>
          <div className="mt-2.5 h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-sky-400 transition-all"
              style={{ width: `${waterPct}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
            <span className="font-medium">Daily Steps</span>
            <Footprints className="h-4 w-4 text-violet-400" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div className="text-2xl font-bold tabular-nums text-zinc-100">
              {(Number(draft.steps) || 0).toLocaleString()}
              <span className="text-xs font-normal text-zinc-500">
                {' '}
                / {(profile.steps_target || 8500).toLocaleString()}
              </span>
            </div>
            <button
              type="button"
              onClick={() => quickPatch({ steps: (Number(draft.steps) || 0) + 2000 })}
              className="rounded-lg border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 text-[11px] font-medium text-violet-300 hover:bg-violet-500/20"
            >
              +2k
            </button>
          </div>
          <div className="mt-2.5 h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-violet-400 transition-all"
              style={{ width: `${stepsPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Morning Readiness Check-in + Weekly Monk Scorecard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={handleCheckinSubmit}
          className="lg:col-span-7 rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-zinc-100">
                Morning Readiness & Body Check-In ({formatShortDate(todayStr)})
              </h3>
              <p className="text-xs text-zinc-400">
                5-second pulse check to calibrate workout intensity & track your 7-day trend.
              </p>
            </div>
            <button
              type="button"
              onClick={() => quickPatch({ sunlight_done: !draft.sunlight_done })}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                draft.sunlight_done
                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                  : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              <span>{draft.sunlight_done ? 'Morning Sunlight Done' : 'Log Morning Sunlight'}</span>
            </button>
          </div>

          {/* Readiness Pill Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { key: 'sleep_quality', label: 'Sleep Quality', low: 'Poor', high: 'Deep' },
              { key: 'energy_level', label: 'Energy', low: 'Drained', high: 'Charged' },
              { key: 'soreness_level', label: 'Muscle Soreness', low: 'Fresh', high: 'Very Sore' },
              { key: 'mood_score', label: 'Mood & Calm', low: 'Heavy', high: 'Joyful' },
            ].map((item) => (
              <div
                key={item.key}
                className="rounded-xl border border-zinc-800/70 bg-zinc-900/45 p-3 space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-300">{item.label}</span>
                  <span className="text-[11px] text-zinc-500">
                    1={item.low} • 5={item.high}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {RATING_PILLS.map((val) => {
                    const active = Number(draft[item.key]) === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setDraft((d) => ({ ...d, [item.key]: val }))}
                        className={`rounded-lg py-1 text-xs font-semibold transition ${
                          active
                            ? 'bg-emerald-500 text-zinc-950'
                            : 'bg-zinc-800/80 text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {val}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Morning Wake & Phone-in-Bed Check */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-zinc-800/70 bg-zinc-900/45 p-3">
            <div>
              <label className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-300 mb-1">
                <Clock className="h-3.5 w-3.5 text-sky-400" />
                <span>Wake-Up Time</span>
              </label>
              <input
                type="time"
                value={draft.wake_time}
                onChange={(e) => setDraft((d) => ({ ...d, wake_time: e.target.value }))}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs tabular-nums text-zinc-100"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-300">
                  <Smartphone className="h-3.5 w-3.5 text-amber-400" />
                  <span>Phone in Bed (mins)</span>
                </label>
                {draft.morning_phone_minutes !== '' &&
                  Number(draft.morning_phone_minutes) === 0 && (
                    <span className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                      Phone-free!
                    </span>
                  )}
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min="0"
                  max="300"
                  value={draft.morning_phone_minutes}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, morning_phone_minutes: e.target.value }))
                  }
                  placeholder="0"
                  className="w-16 rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs tabular-nums text-zinc-100"
                />
                {[0, 10, 20, 30].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => quickPatch({ morning_phone_minutes: String(m) })}
                    className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                      draft.morning_phone_minutes !== '' &&
                      Number(draft.morning_phone_minutes) === m
                        ? m === 0
                          ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                          : 'border-amber-500 bg-amber-500/20 text-amber-300'
                        : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Numeric Inputs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Sleep (hrs)</label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="16"
                value={draft.sleep_hours}
                onChange={(e) => setDraft((d) => ({ ...d, sleep_hours: e.target.value }))}
                placeholder="7.5"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-sm tabular-nums text-zinc-100"
              />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Scale Weight (lbs)</label>
              <input
                type="number"
                step="0.1"
                value={draft.bodyweight_lbs}
                onChange={(e) => setDraft((d) => ({ ...d, bodyweight_lbs: e.target.value }))}
                placeholder="e.g. 178.4"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-sm tabular-nums text-zinc-100"
              />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Waist (in)</label>
              <input
                type="number"
                step="0.1"
                value={draft.waist_inches}
                onChange={(e) => setDraft((d) => ({ ...d, waist_inches: e.target.value }))}
                placeholder="Optional"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-sm tabular-nums text-zinc-100"
              />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Steps Total</label>
              <input
                type="number"
                step="100"
                value={draft.steps}
                onChange={(e) => setDraft((d) => ({ ...d, steps: e.target.value }))}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-sm tabular-nums text-zinc-100"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <input
              type="text"
              value={draft.win_of_day}
              onChange={(e) => setDraft((d) => ({ ...d, win_of_day: e.target.value }))}
              placeholder="Today’s #1 intention or small joyful win…"
              className="flex-1 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100"
            />
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              {saving ? 'Saving…' : todayCheckin ? 'Update Check-In' : 'Save Check-In'}
            </button>
          </div>

          {/* Readiness Coach Callout */}
          <div
            className={`rounded-xl border p-3 text-xs ${
              readiness.tone === 'emerald'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                : readiness.tone === 'amber'
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                : 'border-zinc-800 bg-zinc-900/60 text-zinc-300'
            }`}
          >
            <p className="font-semibold">{readiness.headline}</p>
            <p className="mt-0.5 opacity-90">{readiness.detail}</p>
          </div>
        </form>

        {/* Right Column: Weekly Monk Scorecard + Due Chores & Quick AI Kitchen Prompt */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-amber-400" />
                <h3 className="text-sm font-semibold text-zinc-100">Rolling 7-Day Monk Scorecard</h3>
              </div>
              <button
                type="button"
                onClick={() =>
                  onAskCoach(
                    'coach',
                    'Give me a concise 7-day Monk Review across my workouts, protein consistency, sleep/readiness, impulses, and joy moments, plus 2 gentle focus points for the next 3 days.'
                  )
                }
                className="text-[11px] font-medium text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1"
              >
                <Sparkles className="h-3 w-3" />
                <span>AI Weekly Review</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-zinc-800/70 bg-zinc-900/45 p-3">
                <span className="text-zinc-400">Workouts Hit</span>
                <div className="mt-1 text-lg font-bold tabular-nums text-zinc-100">
                  {scorecard.wkWorkouts} / {profile.weekly_workout_target || 4}
                </div>
              </div>
              <div className="rounded-xl border border-zinc-800/70 bg-zinc-900/45 p-3">
                <span className="text-zinc-400">Avg Logged Protein</span>
                <div className="mt-1 text-lg font-bold tabular-nums text-zinc-100">
                  {scorecard.avgProtein}g
                  <span className="text-xs font-normal text-zinc-500"> / day</span>
                </div>
              </div>
              <div className="rounded-xl border border-zinc-800/70 bg-zinc-900/45 p-3">
                <span className="text-zinc-400">Urges Surfed</span>
                <div className="mt-1 text-lg font-bold tabular-nums text-emerald-400">
                  {scorecard.surfRate}%
                  <span className="text-xs font-normal text-zinc-500">
                    {' '}
                    ({scorecard.surfedCount}/{scorecard.totalImpulses})
                  </span>
                </div>
              </div>
              <div className="rounded-xl border border-zinc-800/70 bg-zinc-900/45 p-3">
                <span className="text-zinc-400">Joy & Hobby Sessions</span>
                <div className="mt-1 text-lg font-bold tabular-nums text-fuchsia-300">
                  {scorecard.wkJoyCount}
                  <span className="text-xs font-normal text-zinc-500"> this week</span>
                </div>
              </div>
            </div>

            {/* Quick Action Bridges */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  onAskCoach(
                    'kitchen',
                    'Look at my In-Stock pantry items and how much protein I still need today. Suggest 3 tasty, nutrient-rich meals or snacks I can make in 15 minutes or less.'
                  )
                }
                className="w-full flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/15 transition"
              >
                <span className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-emerald-400" />
                  <span>What 15-min high-protein meal can I make right now?</span>
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>

              <div className="flex items-center justify-between rounded-xl border border-zinc-800/80 bg-zinc-900/40 px-3.5 py-2.5 text-xs">
                <span className="text-zinc-300 flex items-center gap-2">
                  <Compass className="h-4 w-4 text-sky-400" />
                  <span>
                    Household Upkeep:{' '}
                    <strong>{dueChores.length}</strong> task{dueChores.length === 1 ? '' : 's'} due
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => onOpenTab('chores')}
                  className="text-sky-400 hover:text-sky-300 font-medium"
                >
                  Open Chores →
                </button>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-zinc-800/80 bg-zinc-900/40 px-3.5 py-2.5 text-xs">
                <span className="text-zinc-300 flex items-center gap-2">
                  <HeartHandshake className="h-4 w-4 text-fuchsia-400" />
                  <span>Free 20 mins? Pick from your Joy Menu instead of scrolling</span>
                </span>
                <button
                  type="button"
                  onClick={() => onOpenTab('joy')}
                  className="text-fuchsia-400 hover:text-fuchsia-300 font-medium"
                >
                  Joy Menu →
                </button>
              </div>
            </div>
          </div>

          {/* Quick Habit & Drift Log Card */}
          <div className="rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                  <Smartphone className="h-4 w-4 text-amber-400" />
                  <span>Quick Habit &amp; Drift Log</span>
                </h3>
                <p className="text-[11px] text-zinc-400">
                  Capture morning phone scroll, drift, or slips honestly—zero guilt.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenTab('mindfulness')}
                className="text-[11px] font-medium text-emerald-400 hover:text-emerald-300 shrink-0"
              >
                Full Timeline →
              </button>
            </div>

            {yesterdayReminderFix && (
              <div className="rounded-xl border border-sky-500/25 bg-sky-500/10 px-3 py-2 text-[11px] text-sky-200">
                <span className="font-semibold">Yesterday’s Tiny Fix Note: </span>
                {yesterdayReminderFix}
              </div>
            )}

            <div className="flex flex-wrap gap-1.5">
              {SLIP_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    setSlipDraft((prev) => ({
                      ...prev,
                      impulse_type: preset.impulse_type,
                      halt_trigger: preset.halt_trigger,
                      occurred_time: preset.occurred_time || prev.occurred_time,
                      duration_minutes: preset.duration_minutes,
                      description: preset.description,
                    }))
                  }
                  className="rounded-lg border border-zinc-800 bg-zinc-900/70 px-2.5 py-1 text-[11px] text-zinc-300 hover:border-amber-500/40 hover:text-amber-300 transition"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleQuickSlipSubmit} className="space-y-2.5">
              <input
                type="text"
                required
                value={slipDraft.description}
                onChange={(e) =>
                  setSlipDraft((prev) => ({ ...prev, description: e.target.value }))
                }
                placeholder="e.g. Woke up at 8:30 and looked at phone for 20 mins"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100"
              />

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] text-zinc-500 mb-1">Time</label>
                  <input
                    type="time"
                    value={slipDraft.occurred_time}
                    onChange={(e) =>
                      setSlipDraft((prev) => ({ ...prev, occurred_time: e.target.value }))
                    }
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs tabular-nums text-zinc-100"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-zinc-500 mb-1">Duration (mins)</label>
                  <input
                    type="number"
                    min="0"
                    max="600"
                    value={slipDraft.duration_minutes}
                    onChange={(e) =>
                      setSlipDraft((prev) => ({ ...prev, duration_minutes: e.target.value }))
                    }
                    placeholder="20"
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs tabular-nums text-zinc-100"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1 flex items-end">
                  <button
                    type="submit"
                    disabled={savingSlip || !slipDraft.description.trim()}
                    className="w-full rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-300 disabled:opacity-50"
                  >
                    {savingSlip ? 'Logging…' : 'Log Moment'}
                  </button>
                </div>
              </div>

              <input
                type="text"
                value={slipDraft.tomorrow_fix}
                onChange={(e) =>
                  setSlipDraft((prev) => ({ ...prev, tomorrow_fix: e.target.value }))
                }
                placeholder="Tiny fix for tomorrow (optional): e.g. Charge phone outside bedroom tonight"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-100"
              />
            </form>

            {slipSavedMsg && (
              <div className="flex items-center gap-1.5 text-xs text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Logged! Awareness is half the habit win.</span>
              </div>
            )}

            {todaySlips.length > 0 && (
              <div className="pt-2 border-t border-zinc-800/80 space-y-1.5">
                <div className="text-[11px] font-medium text-zinc-400">Logged Today</div>
                {todaySlips.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-xl border border-zinc-800/70 bg-zinc-900/40 px-3 py-2 text-[11px] space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-zinc-200 font-medium">
                      <span className="truncate">{s.description}</span>
                      {(s.occurred_time || s.duration_minutes !== null) && (
                        <span className="font-mono text-[10px] text-amber-300 shrink-0">
                          {[
                            s.occurred_time,
                            s.duration_minutes !== null && s.duration_minutes !== undefined
                              ? `${s.duration_minutes}m`
                              : '',
                          ]
                            .filter(Boolean)
                            .join(' • ')}
                        </span>
                      )}
                    </div>
                    {s.tomorrow_fix && (
                      <div className="text-[10px] text-emerald-300/90">
                        Tomorrow fix: {s.tomorrow_fix}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Trend Charts: 7-Day Weight Moving Average & 14-Day Protein Consistency */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                <Scale className="h-4 w-4 text-emerald-400" />
                <span>Scale Weight vs. 7-Day Moving Average</span>
              </h3>
              <p className="text-xs text-zinc-400">
                Filters out daily water/sodium noise just like a 7-day EMA.
              </p>
            </div>
          </div>
          {hasWeightPoints ? (
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={weightSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#a1a1aa' }} />
                  <YAxis
                    domain={['dataMin - 2', 'dataMax + 2']}
                    tick={{ fontSize: 11, fill: '#a1a1aa' }}
                    width={42}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#09090b',
                      border: '1px solid #27272a',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Scatter name="Daily Scale (lbs)" dataKey="weight" fill="#71717a" />
                  <Line
                    type="monotone"
                    name="7-Day Avg (lbs)"
                    dataKey="ma7"
                    stroke="#10b981"
                    strokeWidth={2.5}
                    dot={false}
                    connectNulls
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-52 flex items-center justify-center rounded-xl border border-dashed border-zinc-800 text-xs text-zinc-500">
              Log your scale weight in the Morning Check-In above to plot your 7-day EMA trendline.
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                <Utensils className="h-4 w-4 text-amber-400" />
                <span>14-Day Protein & Training Consistency</span>
              </h3>
              <p className="text-xs text-zinc-400">
                Daily protein grams logged (target: {profile.protein_target_g || 150}g).
              </p>
            </div>
          </div>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={consistencySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#a1a1aa' }} />
                <YAxis tick={{ fontSize: 11, fill: '#a1a1aa' }} width={38} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#09090b',
                    border: '1px solid #27272a',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="protein" name="Protein (g)" fill="#f59e0b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
