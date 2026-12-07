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
  ChevronDown,
  ChevronUp,
  Plus,
  Heart,
  Pencil,
  Copy,
  Check,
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
import DopamineClarityCard from './DopamineClarityCard';
import QuickLifeDumpCard from './QuickLifeDumpCard';
import LifeGameLeversCard from './LifeGameLeversCard';

const RATING_PILLS = [1, 2, 3, 4, 5];

const SLIP_PRESETS = [
  {
    label: 'Scroll loop (15m)',
    impulse_type: 'doomscrolling',
    occurred_time: '',
    duration_minutes: '15',
    halt_trigger: 'lonely_bored',
    description: 'Got pulled into a mindless scroll loop',
  },
  {
    label: 'Late bedtime scroll (30m)',
    impulse_type: 'late_sleep',
    occurred_time: '',
    duration_minutes: '30',
    halt_trigger: 'tired',
    description: 'Stayed up scrolling instead of sleeping',
  },
  {
    label: 'Mindless snack',
    impulse_type: 'food_craving',
    occurred_time: '',
    duration_minutes: '10',
    halt_trigger: 'hungry',
    description: 'Mindless snacking out of habit or stress',
  },
  {
    label: 'Skipped break',
    impulse_type: 'procrastination',
    occurred_time: '',
    duration_minutes: '15',
    halt_trigger: 'stressed',
    description: 'Kept pushing through stress without pausing',
  },
];

function formatDurationHM(totalMins) {
  if (totalMins === null || totalMins === undefined || totalMins === '') return '';
  const m = Math.max(0, Math.round(Number(totalMins) || 0));
  const hrs = Math.floor(m / 60);
  const mins = m % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

function getTimeGreeting() {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good Morning';
  if (hr < 17) return 'Good Afternoon';
  return 'Good Evening';
}

export default function TodayHub({
  supabase,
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
  onApplyQuickLog,
  onOpenLifeGame,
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
    screen_time_minutes: '',
    phone_pickups: '',
    gratitude_note: '',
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
    dopamine_habits: [],
    completed_levers: [],
  });
  const [saving, setSaving] = useState(false);
  const [gratitudeSaved, setGratitudeSaved] = useState(false);
  const [editingPhoneInBed, setEditingPhoneInBed] = useState(false);

  // Overall Daily Phone Screen Time section state
  const [screenTimeOpen, setScreenTimeOpen] = useState(false);
  const [editingScreenTime, setEditingScreenTime] = useState(false);
  const [screenHoursInput, setScreenHoursInput] = useState('');
  const [screenMinsInput, setScreenMinsInput] = useState('');
  const [pickupsInput, setPickupsInput] = useState('');
  const [copiedScreenShortcut, setCopiedScreenShortcut] = useState(false);

  // Calm Progressive Disclosure states (clean by default!)
  const [slipComposerOpen, setSlipComposerOpen] = useState(false);
  const [readinessOpen, setReadinessOpen] = useState(false);
  const [trendsOpen, setTrendsOpen] = useState(false);

  // Quick Habit & Drift Log state
  const [slipDraft, setSlipDraft] = useState({
    impulse_type: 'doomscrolling',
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
      const st =
        todayCheckin.screen_time_minutes === null ||
        todayCheckin.screen_time_minutes === undefined
          ? ''
          : Number(todayCheckin.screen_time_minutes);
      const pk =
        todayCheckin.phone_pickups === null || todayCheckin.phone_pickups === undefined
          ? ''
          : String(todayCheckin.phone_pickups);

      setDraft({
        sleep_hours: todayCheckin.sleep_hours ?? '',
        wake_time: todayCheckin.wake_time || '',
        morning_phone_minutes:
          todayCheckin.morning_phone_minutes === null ||
          todayCheckin.morning_phone_minutes === undefined
            ? ''
            : String(todayCheckin.morning_phone_minutes),
        screen_time_minutes: st === '' ? '' : String(st),
        phone_pickups: pk,
        gratitude_note: todayCheckin.gratitude_note || '',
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
        dopamine_habits: Array.isArray(todayCheckin.dopamine_habits)
          ? todayCheckin.dopamine_habits
          : [],
        completed_levers: Array.isArray(todayCheckin.completed_levers)
          ? todayCheckin.completed_levers
          : [],
      });
      if (st !== '') {
        setScreenHoursInput(String(Math.floor(st / 60)));
        setScreenMinsInput(String(st % 60));
      } else {
        setScreenHoursInput('');
        setScreenMinsInput('');
      }
      setPickupsInput(pk);
    } else {
      setDraft({
        sleep_hours: '',
        wake_time: '',
        morning_phone_minutes: '',
        screen_time_minutes: '',
        phone_pickups: '',
        gratitude_note: '',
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
        dopamine_habits: [],
        completed_levers: [],
      });
      setScreenHoursInput('');
      setScreenMinsInput('');
      setPickupsInput('');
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

  const consistencySeries = useMemo(() => {
    const out = [];
    for (let i = 13; i >= 0; i--) {
      const d = shiftDateStr(todayStr, -i);
      const dayProt = meals
        .filter((m) => m.meal_date === d)
        .reduce((s, m) => s + (Number(m.protein_g) || 0), 0);
      out.push({
        date: d,
        label: formatShortDate(d),
        protein: dayProt,
      });
    }
    return out;
  }, [meals, todayStr]);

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
        screen_time_minutes:
          next.screen_time_minutes === '' || next.screen_time_minutes === null
            ? null
            : Math.min(1440, Math.max(0, Math.round(Number(next.screen_time_minutes)))),
        phone_pickups:
          next.phone_pickups === '' || next.phone_pickups === null
            ? null
            : Math.min(1000, Math.max(0, Math.round(Number(next.phone_pickups)))),
        gratitude_note: next.gratitude_note || '',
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
        dopamine_habits: Array.isArray(next.dopamine_habits) ? next.dopamine_habits : [],
        completed_levers: Array.isArray(next.completed_levers) ? next.completed_levers : [],
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleDopamineHabit = async (habitId) => {
    const current = Array.isArray(draft.dopamine_habits) ? draft.dopamine_habits : [];
    const next = current.includes(habitId)
      ? current.filter((id) => id !== habitId)
      : [...current, habitId];
    await quickPatch({ dopamine_habits: next });
  };

  const handleToggleLever = async (lever) => {
    const current = Array.isArray(draft.completed_levers) ? draft.completed_levers : [];
    const next = current.includes(lever)
      ? current.filter((l) => l !== lever)
      : [...current, lever];
    await quickPatch({ completed_levers: next });
  };

  const handleSaveGratitude = async () => {
    if (draft.gratitude_note === (todayCheckin?.gratitude_note || '')) return;
    await quickPatch({ gratitude_note: draft.gratitude_note.trim() });
    setGratitudeSaved(true);
    setTimeout(() => setGratitudeSaved(false), 2500);
  };

  const handleCheckinSubmit = async (e) => {
    e.preventDefault();
    await quickPatch({});
    setReadinessOpen(false);
  };

  const todaySlips = useMemo(
    () => impulseLogs.filter((item) => item.log_date === todayStr).slice(0, 3),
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
      setSlipComposerOpen(false);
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

  const readinessSummary = useMemo(() => {
    const bits = [];
    if (draft.sleep_hours !== '' && draft.sleep_hours !== null) bits.push(`${draft.sleep_hours}h sleep`);
    if (draft.bodyweight_lbs !== '' && draft.bodyweight_lbs !== null) bits.push(`${draft.bodyweight_lbs} lbs`);
    if (todayCheckin?.energy_level) bits.push(`Energy ${todayCheckin.energy_level}/5`);
    return bits.length > 0 ? bits.join(' · ') : 'Tap to log sleep, weight & energy';
  }, [draft.sleep_hours, draft.bodyweight_lbs, todayCheckin]);

  const screenTimeGoal = profile.screen_time_target_minutes || 120;
  const loggedScreenMinutes =
    draft.screen_time_minutes !== '' && draft.screen_time_minutes !== null
      ? Number(draft.screen_time_minutes)
      : null;

  const screenTimeAvg7d = useMemo(() => {
    const weekStart = shiftDateStr(todayStr, -6);
    const valid = checkins.filter(
      (c) =>
        c.log_date >= weekStart &&
        c.screen_time_minutes !== null &&
        c.screen_time_minutes !== undefined
    );
    if (valid.length === 0) return null;
    return Math.round(
      valid.reduce((s, c) => s + Number(c.screen_time_minutes || 0), 0) / valid.length
    );
  }, [checkins, todayStr]);

  const screenTimeSummary = useMemo(() => {
    const parts = [];
    if (loggedScreenMinutes !== null) {
      parts.push(`${formatDurationHM(loggedScreenMinutes)} / ${formatDurationHM(screenTimeGoal)} goal`);
      if (draft.phone_pickups !== '' && draft.phone_pickups !== null) {
        parts.push(`${draft.phone_pickups} pickups`);
      }
    } else {
      parts.push('Tap to log overall iPhone Screen Time');
    }
    if (screenTimeAvg7d !== null) {
      parts.push(`7d avg ${formatDurationHM(screenTimeAvg7d)}`);
    }
    return parts.join(' · ');
  }, [loggedScreenMinutes, screenTimeGoal, draft.phone_pickups, screenTimeAvg7d]);

  const screenTimeShortcutUrl = 'livelikeamonk://health-sync?screen_time=120&pickups=35';

  const handleSaveScreenTime = async (e) => {
    e.preventDefault();
    const hrs = Math.max(0, Number(screenHoursInput) || 0);
    const mins = Math.max(0, Number(screenMinsInput) || 0);
    const total = Math.min(1440, Math.round(hrs * 60 + mins));
    const pk = pickupsInput === '' ? '' : String(Math.min(1000, Math.max(0, Math.round(Number(pickupsInput) || 0))));
    await quickPatch({
      screen_time_minutes: String(total),
      phone_pickups: pk,
    });
    setEditingScreenTime(false);
  };

  const handleQuickScreenPreset = async (totalMins) => {
    setScreenHoursInput(String(Math.floor(totalMins / 60)));
    setScreenMinsInput(String(totalMins % 60));
    await quickPatch({ screen_time_minutes: String(totalMins) });
    setEditingScreenTime(false);
  };

  const handleCopyScreenShortcut = async () => {
    try {
      await navigator.clipboard.writeText(screenTimeShortcutUrl);
      setCopiedScreenShortcut(true);
      setTimeout(() => setCopiedScreenShortcut(false), 2500);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const phoneInBedLogged = draft.morning_phone_minutes !== '' && !editingPhoneInBed;

  return (
    <div className="w-full max-w-4xl mx-auto space-y-4">
      {/* Slim Starter Blueprint Strip (when DB is completely fresh) */}
      {isStarterEmpty && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-emerald-200 min-w-0 flex-1">
            <Sparkles className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>Fresh slate! Want starter Push/Pull/Legs templates, pantry &amp; joy menu?</span>
          </div>
          <button
            type="button"
            disabled={seedingStarter}
            onClick={onLoadStarterBlueprint}
            className="shrink-0 rounded-xl bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            {seedingStarter ? 'Loading…' : 'Load Starter Blueprint'}
          </button>
        </div>
      )}

      {/* Quick Life Dump: Natural-Language Auto-Populate + Smart Follow-Ups */}
      {onApplyQuickLog && (
        <QuickLifeDumpCard
          supabase={supabase}
          todayStr={todayStr}
          todayCheckin={todayCheckin}
          workedOutToday={queueState.workedOutToday}
          todayMeals={todayMeals}
          todayProteinG={todayNutrition.protein_g}
          lifeGame={profile.life_game}
          completedLevers={draft.completed_levers}
          onApplyQuickLog={onApplyQuickLog}
        />
      )}

      {/* ================================================================= */}
      {/* LAYER 1: CALM MORNING RITUAL & HABIT LOG (Top of Home Screen)     */}
      {/* ================================================================= */}
      <section className="rounded-2xl border border-zinc-800/70 bg-zinc-950/90 p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-tight text-zinc-100">
              {getTimeGreeting()}
            </h2>
            <p className="text-xs text-zinc-500">{formatShortDate(todayStr)} · Morning Ritual</p>
          </div>
          <button
            type="button"
            onClick={() => quickPatch({ sunlight_done: !draft.sunlight_done })}
            className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
              draft.sunlight_done
                ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                : 'border-zinc-800 bg-zinc-900/70 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Sun className="h-3.5 w-3.5" />
            <span>{draft.sunlight_done ? 'Sunlight ✓' : 'Sunlight'}</span>
          </button>
        </div>

        {/* Wake-Up & Phone-in-Bed Clean Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          <div className="flex items-center justify-between gap-2 rounded-xl bg-zinc-900/50 px-3 py-2.5">
            <span className="flex items-center gap-2 text-xs text-zinc-300 shrink-0">
              <Clock className="h-3.5 w-3.5 text-sky-400" />
              <span>Woke up</span>
            </span>
            <input
              type="time"
              value={draft.wake_time}
              onChange={(e) => quickPatch({ wake_time: e.target.value })}
              className="rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs tabular-nums text-zinc-100 max-w-[140px]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-zinc-900/50 px-3 py-2.5">
            <span className="flex items-center gap-2 text-xs text-zinc-300 shrink-0">
              <Smartphone className="h-3.5 w-3.5 text-amber-400" />
              <span>Phone in bed</span>
            </span>

            {phoneInBedLogged ? (
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                    Number(draft.morning_phone_minutes) === 0
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-amber-500/15 text-amber-300'
                  }`}
                >
                  <CheckCircle2 className="h-3 w-3" />
                  <span>
                    {Number(draft.morning_phone_minutes) === 0
                      ? '0m (Phone-free)'
                      : Number(draft.morning_phone_minutes) >= 30
                      ? '30m+ logged'
                      : `${draft.morning_phone_minutes}m logged`}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setEditingPhoneInBed(true)}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 transition"
                >
                  <Pencil className="h-2.5 w-2.5" />
                  <span>Edit</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1">
                {[0, 10, 20, 30].map((m) => {
                  const selected =
                    draft.morning_phone_minutes !== '' &&
                    Number(draft.morning_phone_minutes) === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      disabled={saving}
                      onClick={async () => {
                        await quickPatch({ morning_phone_minutes: String(m) });
                        setEditingPhoneInBed(false);
                      }}
                      className={`rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                        selected
                          ? m === 0
                            ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                            : 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40'
                          : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
                      }`}
                    >
                      {m === 30 ? '30m+' : `${m}m`}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Gentle Morning Gratitude Reflection */}
        <div className="rounded-xl bg-zinc-900/40 px-3.5 py-3 space-y-2 border border-zinc-800/50">
          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-1.5 text-xs text-zinc-300">
              <Heart className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              <span className="italic text-zinc-300">
                Take a quiet breath — what are you grateful for this morning?
              </span>
            </label>
            {gratitudeSaved && (
              <span className="text-[11px] text-emerald-400 shrink-0">Saved ✓</span>
            )}
          </div>
          <input
            type="text"
            value={draft.gratitude_note}
            onChange={(e) => setDraft((d) => ({ ...d, gratitude_note: e.target.value }))}
            onBlur={handleSaveGratitude}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                e.currentTarget.blur();
              }
            }}
            placeholder="Write one simple thing you appreciate today…"
            className="w-full rounded-lg border border-zinc-800/80 bg-zinc-950/80 px-3 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:border-emerald-500/50 focus:outline-none"
          />
        </div>

        {yesterdayReminderFix && (
          <div className="rounded-xl bg-sky-500/10 border border-sky-500/20 px-3.5 py-2 text-xs text-sky-200">
            <span className="font-medium">Note from yesterday: </span>
            {yesterdayReminderFix}
          </div>
        )}

        {/* Today's Logged Moments + Collapsible Quick Moment Logger */}
        {todaySlips.length > 0 && (
          <div className="space-y-1.5">
            {todaySlips.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-zinc-900/40 px-3 py-2 text-xs"
              >
                <span className="text-zinc-300 truncate">{s.description}</span>
                {(s.occurred_time || s.duration_minutes !== null) && (
                  <span className="font-mono text-[11px] text-amber-300 shrink-0">
                    {[
                      s.occurred_time,
                      s.duration_minutes !== null && s.duration_minutes !== undefined
                        ? `${s.duration_minutes}m`
                        : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {slipSavedMsg && (
          <div className="flex items-center gap-1.5 text-xs text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Moment logged — awareness builds momentum.</span>
          </div>
        )}

        <div className="flex items-center justify-between pt-0.5">
          <button
            type="button"
            onClick={() => setSlipComposerOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300 hover:text-emerald-400 transition"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{slipComposerOpen ? 'Hide habit log' : 'Log a habit moment or slip'}</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenTab('mindfulness')}
            className="text-[11px] text-zinc-500 hover:text-zinc-300"
          >
            Timeline →
          </button>
        </div>

        {slipComposerOpen && (
          <div className="pt-3 border-t border-zinc-800/70 space-y-3">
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
                  className="rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-[11px] text-zinc-300 hover:border-amber-500/40 hover:text-amber-300"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleQuickSlipSubmit} className="space-y-2">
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
                <input
                  type="time"
                  value={slipDraft.occurred_time}
                  onChange={(e) =>
                    setSlipDraft((prev) => ({ ...prev, occurred_time: e.target.value }))
                  }
                  className="w-full min-w-0 rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs tabular-nums text-zinc-100"
                />
                <input
                  type="number"
                  min="0"
                  max="600"
                  value={slipDraft.duration_minutes}
                  onChange={(e) =>
                    setSlipDraft((prev) => ({ ...prev, duration_minutes: e.target.value }))
                  }
                  placeholder="Mins"
                  className="w-full min-w-0 rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs tabular-nums text-zinc-100"
                />
                <button
                  type="submit"
                  disabled={savingSlip || !slipDraft.description.trim()}
                  className="col-span-2 sm:col-span-1 rounded-xl bg-amber-400 px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-300 disabled:opacity-50"
                >
                  {savingSlip ? 'Saving…' : 'Log'}
                </button>
              </div>
              <input
                type="text"
                value={slipDraft.tomorrow_fix}
                onChange={(e) =>
                  setSlipDraft((prev) => ({ ...prev, tomorrow_fix: e.target.value }))
                }
                placeholder="Tiny fix for tomorrow (optional)…"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-100"
              />
            </form>
          </div>
        )}
      </section>

      {/* Life Game Daily Levers (2-3 Quests) */}
      <LifeGameLeversCard
        lifeGame={profile.life_game}
        completedLevers={draft.completed_levers}
        saving={saving}
        onToggleLever={handleToggleLever}
        onOpenLifeGame={onOpenLifeGame || (() => onOpenTab('mindfulness'))}
      />

      {/* ================================================================= */}
      {/* LAYER 2: SLEEK WORKOUT STRIP + 4 MINIMAL DAILY ANCHORS            */}
      {/* ================================================================= */}
      <section
        className={`rounded-2xl border px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          queueState.workedOutToday
            ? 'border-emerald-500/25 bg-emerald-500/10'
            : queueState.neverMissTwiceAlert
            ? 'border-amber-500/35 bg-amber-500/10'
            : 'border-zinc-800/70 bg-zinc-950/80'
        }`}
      >
        <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
          {queueState.workedOutToday ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5 sm:mt-0" />
          ) : queueState.neverMissTwiceAlert ? (
            <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
          ) : (
            <Flame className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5 sm:mt-0" />
          )}
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-zinc-100">
              {queueState.workedOutToday
                ? 'Workout Complete Today'
                : `Next Up: ${nextSplitInfo.label}`}
            </div>
            <div className="text-[11px] text-zinc-400 leading-snug mt-0.5">
              {queueState.workedOutToday
                ? 'Refuel with protein, water & calm rest.'
                : queueState.neverMissTwiceAlert
                ? 'Never Miss Twice — even 15 mins keeps the chain alive.'
                : nextSplitInfo.subtitle}
            </div>
          </div>
        </div>

        {!queueState.workedOutToday && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onLaunchWorkout('rescue')}
              className="rounded-xl border border-zinc-800 bg-zinc-900/80 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:text-fuchsia-300"
            >
              15m Rescue
            </button>
            <button
              type="button"
              onClick={() => onLaunchWorkout(queueState.nextSplit)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
            >
              <Dumbbell className="h-3.5 w-3.5" />
              <span>Start</span>
            </button>
          </div>
        )}
      </section>

      {/* Minimal 2x2 Daily Anchor Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={() => onOpenTab('workouts')}
          className="min-w-0 text-left rounded-2xl border border-zinc-800/60 bg-zinc-950/75 p-3.5 sm:p-4 hover:border-zinc-700 transition"
        >
          <div className="flex items-center justify-between text-[11px] text-zinc-400">
            <span className="truncate">Workouts (7d)</span>
            <Dumbbell className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
          </div>
          <div className="mt-1.5 text-xl font-semibold tabular-nums text-zinc-100">
            {queueState.workoutsLast7Days}
            <span className="text-xs font-normal text-zinc-500">
              /{profile.weekly_workout_target || 4}
            </span>
          </div>
          <div className="mt-2.5 h-1 w-full rounded-full bg-zinc-800/80 overflow-hidden">
            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${workoutPct}%` }} />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenTab('nutrition')}
          className="min-w-0 text-left rounded-2xl border border-zinc-800/60 bg-zinc-950/75 p-3.5 sm:p-4 hover:border-zinc-700 transition"
        >
          <div className="flex items-center justify-between text-[11px] text-zinc-400">
            <span className="truncate">Protein</span>
            <Utensils className="h-3.5 w-3.5 text-amber-400 shrink-0" />
          </div>
          <div className="mt-1.5 text-xl font-semibold tabular-nums text-zinc-100">
            {todayNutrition.protein_g}g
            <span className="text-xs font-normal text-zinc-500">
              /{profile.protein_target_g || 150}g
            </span>
          </div>
          <div className="mt-2.5 h-1 w-full rounded-full bg-zinc-800/80 overflow-hidden">
            <div className="h-full rounded-full bg-amber-400" style={{ width: `${proteinPct}%` }} />
          </div>
        </button>

        <div className="min-w-0 rounded-2xl border border-zinc-800/60 bg-zinc-950/75 p-3.5 sm:p-4">
          <div className="flex items-center justify-between text-[11px] text-zinc-400">
            <span className="truncate">Water</span>
            <Droplets className="h-3.5 w-3.5 text-sky-400 shrink-0" />
          </div>
          <div className="mt-1.5 flex items-baseline justify-between gap-1">
            <div className="text-xl font-semibold tabular-nums text-zinc-100 truncate">
              {draft.water_oz || 0}
              <span className="text-xs font-normal text-zinc-500"> oz</span>
            </div>
            <button
              type="button"
              onClick={() => quickPatch({ water_oz: (Number(draft.water_oz) || 0) + 12 })}
              className="shrink-0 rounded-lg bg-sky-500/15 px-2 py-0.5 text-[11px] font-medium text-sky-300 hover:bg-sky-500/25"
            >
              +12
            </button>
          </div>
          <div className="mt-2.5 h-1 w-full rounded-full bg-zinc-800/80 overflow-hidden">
            <div className="h-full rounded-full bg-sky-400" style={{ width: `${waterPct}%` }} />
          </div>
        </div>

        <div className="min-w-0 rounded-2xl border border-zinc-800/60 bg-zinc-950/75 p-3.5 sm:p-4">
          <div className="flex items-center justify-between text-[11px] text-zinc-400">
            <span className="truncate">Steps</span>
            <Footprints className="h-3.5 w-3.5 text-violet-400 shrink-0" />
          </div>
          <div className="mt-1.5 flex items-baseline justify-between gap-1">
            <div className="text-xl font-semibold tabular-nums text-zinc-100 truncate">
              {(Number(draft.steps) || 0).toLocaleString()}
            </div>
            <button
              type="button"
              onClick={() => quickPatch({ steps: (Number(draft.steps) || 0) + 2000 })}
              className="shrink-0 rounded-lg bg-violet-500/15 px-2 py-0.5 text-[11px] font-medium text-violet-300 hover:bg-violet-500/25"
            >
              +2k
            </button>
          </div>
          <div className="mt-2.5 h-1 w-full rounded-full bg-zinc-800/80 overflow-hidden">
            <div className="h-full rounded-full bg-violet-400" style={{ width: `${stepsPct}%` }} />
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* LAYER 3: CLEAN COLLAPSIBLE ACCORDIONS (Zero Visual Clutter)       */}
      {/* ================================================================= */}

      {/* Daily Dopamine Clarity Score + 1-Tap Habit Logger */}
      <DopamineClarityCard
        todayStr={todayStr}
        todayCheckin={todayCheckin}
        manualIds={draft.dopamine_habits}
        workedOutToday={queueState.workedOutToday}
        checkins={checkins}
        workoutLogs={workoutLogs}
        saving={saving}
        onToggleHabit={handleToggleDopamineHabit}
      />

      {/* Accordion 1: Overall Phone Usage / Daily Screen Time */}
      <section className="rounded-2xl border border-zinc-800/60 bg-zinc-950/75 overflow-hidden">
        <button
          type="button"
          onClick={() => setScreenTimeOpen((v) => !v)}
          className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-zinc-900/40 transition"
        >
          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
              <Smartphone className="h-3.5 w-3.5 text-sky-400 shrink-0" />
              <span>Overall Phone Usage (Screen Time)</span>
            </div>
            <div className="text-[11px] text-zinc-500 truncate mt-0.5">{screenTimeSummary}</div>
          </div>
          {screenTimeOpen ? (
            <ChevronUp className="h-4 w-4 text-zinc-400 shrink-0" />
          ) : (
            <ChevronDown className="h-4 w-4 text-zinc-400 shrink-0" />
          )}
        </button>

        {screenTimeOpen && (
          <div className="px-4 pb-4 pt-3 space-y-3.5 border-t border-zinc-800/60">
            {loggedScreenMinutes !== null && !editingScreenTime ? (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-zinc-900/45 px-3.5 py-3">
                  <div className="space-y-0.5">
                    <div className="text-xs text-zinc-400">Logged for today</div>
                    <div className="text-lg font-semibold tabular-nums text-zinc-100 flex items-baseline gap-2">
                      <span>{formatDurationHM(loggedScreenMinutes)}</span>
                      <span
                        className={`text-[11px] font-medium ${
                          loggedScreenMinutes <= screenTimeGoal
                            ? 'text-emerald-400'
                            : 'text-amber-400'
                        }`}
                      >
                        {loggedScreenMinutes <= screenTimeGoal
                          ? `✓ Under ${formatDurationHM(screenTimeGoal)} goal`
                          : `+${formatDurationHM(loggedScreenMinutes - screenTimeGoal)} over goal`}
                      </span>
                    </div>
                    {draft.phone_pickups !== '' && draft.phone_pickups !== null && (
                      <div className="text-[11px] text-zinc-500">
                        {draft.phone_pickups} phone pickups today
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingScreenTime(true)}
                    className="inline-flex items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
                  >
                    <Pencil className="h-3 w-3" />
                    <span>Edit</span>
                  </button>
                </div>

                <div className="h-1.5 w-full rounded-full bg-zinc-800/80 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      loggedScreenMinutes <= screenTimeGoal ? 'bg-emerald-500' : 'bg-amber-400'
                    }`}
                    style={{
                      width: `${Math.min(100, Math.round((loggedScreenMinutes / screenTimeGoal) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            ) : (
              <form onSubmit={handleSaveScreenTime} className="space-y-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-zinc-500 mr-1">Quick total:</span>
                  {[60, 120, 180, 240].map((m) => (
                    <button
                      key={m}
                      type="button"
                      disabled={saving}
                      onClick={() => handleQuickScreenPreset(m)}
                      className="rounded-lg border border-zinc-800 bg-zinc-900/60 px-2.5 py-1 text-[11px] font-medium text-zinc-300 hover:border-sky-500/40 hover:text-sky-300"
                    >
                      {m / 60}h
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Hours</label>
                    <input
                      type="number"
                      min="0"
                      max="24"
                      value={screenHoursInput}
                      onChange={(e) => setScreenHoursInput(e.target.value)}
                      placeholder="2"
                      className="w-full min-w-0 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs tabular-nums text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Minutes</label>
                    <input
                      type="number"
                      min="0"
                      max="59"
                      value={screenMinsInput}
                      onChange={(e) => setScreenMinsInput(e.target.value)}
                      placeholder="15"
                      className="w-full min-w-0 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs tabular-nums text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Pickups (opt.)</label>
                    <input
                      type="number"
                      min="0"
                      max="1000"
                      value={pickupsInput}
                      onChange={(e) => setPickupsInput(e.target.value)}
                      placeholder="35"
                      className="w-full min-w-0 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs tabular-nums text-zinc-100"
                    />
                  </div>
                  <div className="flex items-end gap-1.5">
                    <button
                      type="submit"
                      disabled={saving || (screenHoursInput === '' && screenMinsInput === '')}
                      className="flex-1 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
                    >
                      {saving ? 'Saving…' : 'Save'}
                    </button>
                    {loggedScreenMinutes !== null && (
                      <button
                        type="button"
                        onClick={() => setEditingScreenTime(false)}
                        className="rounded-xl border border-zinc-800 px-2.5 py-2 text-xs text-zinc-400"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              </form>
            )}

            {/* Honest iPhone Screen Time Sync Info + 1-Tap Shortcut Helper */}
            <div className="rounded-xl border border-zinc-800/60 bg-zinc-900/40 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400">
              <p className="leading-snug flex-1 min-w-0">
                iOS keeps Screen Time private from third-party apps &amp; Apple Health. Check{' '}
                <strong className="text-zinc-200">Settings → Screen Time</strong> at night, or log
                via an iPhone Shortcut URL:
              </p>
              <button
                type="button"
                onClick={handleCopyScreenShortcut}
                className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-zinc-300 hover:bg-zinc-800"
              >
                {copiedScreenShortcut ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-400" />
                    <span>Copied URL</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>Copy Shortcut URL</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Accordion 2: Body & Readiness Check-In */}
      <section className="rounded-2xl border border-zinc-800/60 bg-zinc-950/75 overflow-hidden">
        <button
          type="button"
          onClick={() => setReadinessOpen((v) => !v)}
          className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-zinc-900/40 transition"
        >
          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold text-zinc-200">Body &amp; Readiness Check-In</div>
            <div className="text-[11px] text-zinc-500 truncate mt-0.5">{readinessSummary}</div>
          </div>
          {readinessOpen ? (
            <ChevronUp className="h-4 w-4 text-zinc-400 shrink-0" />
          ) : (
            <ChevronDown className="h-4 w-4 text-zinc-400 shrink-0" />
          )}
        </button>

        {readinessOpen && (
          <form onSubmit={handleCheckinSubmit} className="px-4 pb-4 pt-1 space-y-4 border-t border-zinc-800/60">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
              {[
                { key: 'sleep_quality', label: 'Sleep Quality' },
                { key: 'energy_level', label: 'Energy' },
                { key: 'soreness_level', label: 'Soreness (1=Fresh)' },
                { key: 'mood_score', label: 'Mood & Calm' },
              ].map((item) => (
                <div key={item.key} className="rounded-xl bg-zinc-900/45 p-2.5 space-y-1.5">
                  <div className="text-[11px] font-medium text-zinc-400">{item.label}</div>
                  <div className="grid grid-cols-5 gap-1">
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
                              : 'bg-zinc-800/70 text-zinc-400 hover:text-zinc-200'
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

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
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
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs tabular-nums text-zinc-100"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] text-zinc-400">Weight (lbs)</label>
                  {profile.goal_weight_lbs && (
                    <span className="text-[10px] text-emerald-400">
                      Goal {profile.goal_weight_lbs}
                    </span>
                  )}
                </div>
                <input
                  type="number"
                  step="0.1"
                  value={draft.bodyweight_lbs}
                  onChange={(e) => setDraft((d) => ({ ...d, bodyweight_lbs: e.target.value }))}
                  placeholder="178.4"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs tabular-nums text-zinc-100"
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
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs tabular-nums text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Steps</label>
                <input
                  type="number"
                  step="100"
                  value={draft.steps}
                  onChange={(e) => setDraft((d) => ({ ...d, steps: e.target.value }))}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs tabular-nums text-zinc-100"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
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
                {saving ? 'Saving…' : 'Save Check-In'}
              </button>
            </div>

            <div className="rounded-xl bg-zinc-900/60 px-3 py-2.5 text-xs text-zinc-300">
              <span className="font-semibold text-zinc-100">{readiness.headline}: </span>
              {readiness.detail}
            </div>
          </form>
        )}
      </section>

      {/* Accordion 2: 7-Day Monk Scorecard, Shortcuts & Trends */}
      <section className="rounded-2xl border border-zinc-800/60 bg-zinc-950/75 overflow-hidden">
        <button
          type="button"
          onClick={() => setTrendsOpen((v) => !v)}
          className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-zinc-900/40 transition"
        >
          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
              <Trophy className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              <span>7-Day Scorecard &amp; Trends</span>
            </div>
            <div className="text-[11px] text-zinc-500 truncate mt-0.5">
              {scorecard.wkWorkouts}/{profile.weekly_workout_target || 4} workouts · {scorecard.avgProtein}g avg protein · {dueChores.length} chores due · {scorecard.wkJoyCount} joy
            </div>
          </div>
          {trendsOpen ? (
            <ChevronUp className="h-4 w-4 text-zinc-400 shrink-0" />
          ) : (
            <ChevronDown className="h-4 w-4 text-zinc-400 shrink-0" />
          )}
        </button>

        {trendsOpen && (
          <div className="px-4 pb-5 pt-3 space-y-5 border-t border-zinc-800/60">
            {/* Quick Bridges */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <button
                type="button"
                onClick={() =>
                  onAskCoach(
                    'kitchen',
                    'Look at my In-Stock pantry items and remaining protein today. Suggest 2 quick 15-minute high-protein meals.'
                  )
                }
                className="flex items-center justify-between rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2.5 text-emerald-200 hover:bg-emerald-500/15"
              >
                <span className="flex items-center gap-1.5 font-medium">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                  15m AI Meal
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => onOpenTab('chores')}
                className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900/50 px-3 py-2.5 text-zinc-200 hover:bg-zinc-900"
              >
                <span className="flex items-center gap-1.5">
                  <Compass className="h-3.5 w-3.5 text-sky-400" />
                  Chores ({dueChores.length} due)
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-zinc-500" />
              </button>

              <button
                type="button"
                onClick={() => onOpenTab('joy')}
                className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900/50 px-3 py-2.5 text-zinc-200 hover:bg-zinc-900"
              >
                <span className="flex items-center gap-1.5">
                  <HeartHandshake className="h-3.5 w-3.5 text-fuchsia-400" />
                  Joy Menu
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-zinc-500" />
              </button>
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-xl bg-zinc-900/40 p-3.5">
                <div className="text-xs font-medium text-zinc-300 flex items-center gap-1.5 mb-2">
                  <Scale className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Scale Weight vs. 7-Day Avg</span>
                </div>
                {hasWeightPoints ? (
                  <div className="h-44">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={weightSeries}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                        <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#a1a1aa' }} />
                        <YAxis domain={['dataMin - 2', 'dataMax + 2']} tick={{ fontSize: 10, fill: '#a1a1aa' }} width={36} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#09090b',
                            border: '1px solid #27272a',
                            borderRadius: '10px',
                            fontSize: '11px',
                          }}
                        />
                        <Scatter name="Daily (lbs)" dataKey="weight" fill="#71717a" />
                        <Line type="monotone" name="7-Day Avg" dataKey="ma7" stroke="#10b981" strokeWidth={2} dot={false} connectNulls />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-32 flex items-center justify-center text-xs text-zinc-500">
                    Log scale weight to plot your 7-day trend.
                  </div>
                )}
              </div>

              <div className="rounded-xl bg-zinc-900/40 p-3.5">
                <div className="text-xs font-medium text-zinc-300 flex items-center gap-1.5 mb-2">
                  <Utensils className="h-3.5 w-3.5 text-amber-400" />
                  <span>14-Day Protein Consistency</span>
                </div>
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={consistencySeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                      <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#a1a1aa' }} />
                      <YAxis tick={{ fontSize: 10, fill: '#a1a1aa' }} width={34} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#09090b',
                          border: '1px solid #27272a',
                          borderRadius: '10px',
                          fontSize: '11px',
                        }}
                      />
                      <Bar dataKey="protein" name="Protein (g)" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
