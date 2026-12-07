import { useEffect, useMemo, useState } from 'react';
import {
  Wind,
  BookOpen,
  ShieldAlert,
  Play,
  RotateCcw,
  Sparkles,
  CheckCircle2,
  Trash2,
} from 'lucide-react';
import { formatShortDate, shiftDateStr } from '../lib/lifeAnalytics';
import LifeGameResetSection from './LifeGameResetSection';

const HALT_META = {
  autopilot: {
    label: 'Autopilot / Wake-Up Reflex',
    swap: 'Charge phone across the room or outside the bedroom; drink 1 glass of water + get 2 mins of daylight before unlocking.',
  },
  hungry: {
    label: 'Hungry / Blood Sugar Dip',
    swap: 'Drink 12oz cold water + eat 20–25g protein (Greek yogurt, boiled eggs, or whey shake) before deciding.',
  },
  angry_stressed: {
    label: 'Stressed / Overstimulated',
    swap: 'Do 4 rounds of Box Breathing (4s inhale • 4s hold • 4s exhale • 4s hold) + step outside for 3 minutes.',
  },
  lonely_bored: {
    label: 'Bored / Understimulated',
    swap: 'Open your 5-Minute Joy Menu, put on one favorite song, or text a friend instead of numbing out.',
  },
  tired: {
    label: 'Tired / Decision Fatigue',
    swap: 'Brush teeth early, dim lights, read 5 pages of fiction, and give yourself permission to sleep.',
  },
};

const IMPULSE_LABELS = {
  morning_phone: 'Morning Phone in Bed',
  doomscrolling: 'Doomscrolling / Screen Loop',
  food_craving: 'Mindless Snacking / Takeout Craving',
  skip_workout: 'Urge to Skip Workout',
  procrastination: 'Procrastination / Focus Drift',
  sleep_drift: 'Wake-Up / Sleep Schedule Drift',
  late_sleep: 'Revenge Bedtime Procrastination',
  impulse_spend: 'Impulse Purchase',
  other: 'Other Habit Moment',
};

const QUICK_MOMENT_PRESETS = [
  {
    label: 'Morning Phone in Bed (20m)',
    impulse_type: 'morning_phone',
    halt_trigger: 'autopilot',
    occurred_time: '08:30',
    duration_minutes: '20',
    outcome: 'acted',
    description: 'Woke up and looked at phone in bed',
    tomorrow_fix: 'Charge phone outside bedroom or across the room',
  },
  {
    label: 'Midday Scroll Loop (15m)',
    impulse_type: 'doomscrolling',
    halt_trigger: 'lonely_bored',
    occurred_time: '',
    duration_minutes: '15',
    outcome: 'acted',
    description: 'Got pulled into mindless scrolling',
    tomorrow_fix: 'Take a 3-min stretch or water break instead',
  },
  {
    label: 'Late Night Scroll (30m)',
    impulse_type: 'late_sleep',
    halt_trigger: 'tired',
    occurred_time: '',
    duration_minutes: '30',
    outcome: 'acted',
    description: 'Stayed up scrolling past target bedtime',
    tomorrow_fix: 'Set bedtime alarm and switch to physical book',
  },
  {
    label: 'Skipped Routine',
    impulse_type: 'skip_workout',
    halt_trigger: 'tired',
    occurred_time: '',
    duration_minutes: '',
    outcome: 'acted',
    description: 'Skipped planned routine due to low energy',
    tomorrow_fix: 'Do the 15-Min Rescue workout to protect Never Miss Twice',
  },
];

export default function MindfulnessTab({
  todayStr,
  profile,
  checkins,
  impulseLogs,
  onSaveProfile,
  onOpenReminders,
  onSaveCheckin,
  onAddImpulseLog,
  onDeleteImpulseLog,
  onAskCoach,
}) {
  const todayCheckin = useMemo(
    () => checkins.find((c) => c.log_date === todayStr) || null,
    [checkins, todayStr]
  );

  // Journal state
  const [gratitude, setGratitude] = useState('');
  const [journalEntry, setJournalEntry] = useState('');
  const [mindfulMin, setMindfulMin] = useState(5);
  const [savingJournal, setSavingJournal] = useState(false);
  const [journalSaved, setJournalSaved] = useState(false);

  useEffect(() => {
    if (todayCheckin) {
      setGratitude(todayCheckin.gratitude_note || '');
      setJournalEntry(todayCheckin.journal_entry || '');
      setMindfulMin(Number(todayCheckin.mindfulness_minutes || 5));
    }
  }, [todayCheckin]);

  // 10-Minute Urge Surf Timer + Box Breathing Phase
  const [surfSecs, setSurfSecs] = useState(600);
  const [surfRunning, setSurfRunning] = useState(false);
  const [breathTick, setBreathTick] = useState(0);

  useEffect(() => {
    if (!surfRunning || surfSecs <= 0) {
      if (surfSecs <= 0) setSurfRunning(false);
      return undefined;
    }
    const id = setInterval(() => {
      setSurfSecs((s) => (s > 0 ? s - 1 : 0));
      setBreathTick((t) => t + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [surfRunning, surfSecs]);

  const breathPhase = useMemo(() => {
    const cycle = breathTick % 16;
    if (cycle < 4) return 'Inhale slowly (4s)…';
    if (cycle < 8) return 'Hold gently (4s)…';
    if (cycle < 12) return 'Exhale completely (4s)…';
    return 'Rest empty (4s)…';
  }, [breathTick]);

  // Impulse & Habit Moment form
  const [impulseType, setImpulseType] = useState('morning_phone');
  const [impulseDesc, setImpulseDesc] = useState('');
  const [haltTrigger, setHaltTrigger] = useState('autopilot');
  const [intensity, setIntensity] = useState(3);
  const [outcome, setOutcome] = useState('acted');
  const [occurredTime, setOccurredTime] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('');
  const [tomorrowFix, setTomorrowFix] = useState('');
  const [swapAction, setSwapAction] = useState('');

  const handleSaveJournal = async (e) => {
    e.preventDefault();
    setSavingJournal(true);
    try {
      await onSaveCheckin({
        ...(todayCheckin || {}),
        log_date: todayStr,
        gratitude_note: gratitude.trim(),
        journal_entry: journalEntry.trim(),
        mindfulness_minutes: Math.max(0, Number(mindfulMin || 0)),
      });
      setJournalSaved(true);
      setTimeout(() => setJournalSaved(false), 3000);
    } finally {
      setSavingJournal(false);
    }
  };

  const handleLogImpulse = async (e) => {
    e.preventDefault();
    if (!impulseDesc.trim()) return;
    await onAddImpulseLog({
      log_date: todayStr,
      impulse_type: impulseType,
      description: impulseDesc.trim(),
      halt_trigger: haltTrigger,
      intensity: Number(intensity || 3),
      outcome,
      occurred_time: occurredTime || '',
      duration_minutes:
        durationMinutes === '' ? null : Math.max(0, Number(durationMinutes)),
      tomorrow_fix: tomorrowFix.trim(),
      swap_action: swapAction.trim(),
      takeaway: '',
    });
    setImpulseDesc('');
    setOccurredTime('');
    setDurationMinutes('');
    setTomorrowFix('');
    setSwapAction('');
  };

  // Top HALT trigger + 7-day screen/friction & phone-free mornings insight
  const impulseStats = useMemo(() => {
    const weekStart = shiftDateStr(todayStr, -6);
    const wkLogs = impulseLogs.filter((i) => i.log_date >= weekStart);
    const wkMinutes = wkLogs.reduce((sum, i) => sum + (Number(i.duration_minutes) || 0), 0);
    const phoneFreeMornings = checkins.filter(
      (c) =>
        c.log_date >= weekStart &&
        c.morning_phone_minutes !== null &&
        c.morning_phone_minutes !== undefined &&
        Number(c.morning_phone_minutes) === 0
    ).length;

    const surfed = impulseLogs.filter((i) => i.outcome !== 'acted').length;
    const winRate =
      impulseLogs.length > 0 ? Math.round((surfed / impulseLogs.length) * 100) : 100;
    const counts = {};
    for (const i of impulseLogs) {
      counts[i.halt_trigger] = (counts[i.halt_trigger] || 0) + 1;
    }
    const topTrigger = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
    return {
      total: impulseLogs.length,
      wkMinutes,
      phoneFreeMornings,
      winRate,
      topTriggerLabel: topTrigger ? HALT_META[topTrigger]?.label || topTrigger : 'None yet',
    };
  }, [impulseLogs, checkins, todayStr]);

  return (
    <div className="space-y-6">
      {/* Compact 10-Minute Urge Surfing & Box Breathing Bar */}
      <div className="rounded-2xl border border-violet-500/25 bg-violet-500/10 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 text-violet-200 font-semibold text-xs sm:text-sm">
            <Wind className="h-4 w-4 text-violet-400" />
            <span>10-Min Urge Surfing &amp; Box Breathing</span>
          </div>
          {surfRunning ? (
            <p className="text-xs font-semibold text-emerald-300">
              🫁 {breathPhase}
            </p>
          ) : (
            <p className="text-[11px] text-zinc-400">
              Pause for 10 minutes when a craving or scroll loop hits.
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono text-lg font-bold tabular-nums text-zinc-100">
            {String(Math.floor(surfSecs / 60)).padStart(2, '0')}:
            {String(surfSecs % 60).padStart(2, '0')}
          </span>
          <button
            type="button"
            onClick={() => setSurfRunning((r) => !r)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-violet-400 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-violet-300"
          >
            <Play className="h-3.5 w-3.5" />
            <span>{surfRunning ? 'Pause' : 'Start Wave'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSurfRunning(false);
              setSurfSecs(600);
              setBreathTick(0);
            }}
            className="rounded-xl border border-zinc-700 bg-zinc-900 p-1.5 text-zinc-300 hover:bg-zinc-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 6-Part Life Game & Guided 1-Day Reset Protocol */}
      {onSaveProfile && (
        <LifeGameResetSection
          profile={profile}
          onSaveProfile={onSaveProfile}
          onOpenReminders={onOpenReminders}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Daily Monk Journal & Gratitude */}
        <form
          onSubmit={handleSaveJournal}
          className="lg:col-span-6 rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-emerald-400" />
                <span>Daily Monk Journal & Mindfulness ({formatShortDate(todayStr)})</span>
              </h3>
              <p className="text-xs text-zinc-400">
                Clear mental clutter, anchor gratitude, and reflect honestly.
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-zinc-400">Mindful mins:</span>
              <input
                type="number"
                min="0"
                max="180"
                value={mindfulMin}
                onChange={(e) => setMindfulMin(e.target.value)}
                className="w-14 rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1 text-xs tabular-nums text-zinc-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1">
              Gratitude Anchor (1–3 simple things you appreciate today)
            </label>
            <input
              type="text"
              value={gratitude}
              onChange={(e) => setGratitude(e.target.value)}
              placeholder="e.g. Crisp morning air, strong coffee, body capable of lifting…"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1">
              Reflection / Unfiltered Stream of Mind
            </label>
            <textarea
              rows={5}
              value={journalEntry}
              onChange={(e) => setJournalEntry(e.target.value)}
              placeholder="What gave you energy today? What drained you? Any thought loops you want to set down?"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 p-3 text-xs leading-relaxed text-zinc-100"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            {journalSaved ? (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" /> Saved to private journal
              </span>
            ) : (
              <button
                type="button"
                onClick={() =>
                  onAskCoach(
                    'mindfulness',
                    'Read my recent journal reflections and impulse triggers, and give me a calm, compassionate Monk perspective with one grounding habit for tonight.'
                  )
                }
                className="inline-flex items-center gap-1 text-xs text-emerald-400 hover:text-emerald-300"
              >
                <Sparkles className="h-3.5 w-3.5" /> Reflect with AI Monk Coach
              </button>
            )}

            <button
              type="submit"
              disabled={savingJournal}
              className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
            >
              {savingJournal ? 'Saving…' : 'Save Reflection'}
            </button>
          </div>

          {/* Recent Past Journal Snippets */}
          {checkins.filter((c) => c.journal_entry || c.gratitude_note).length > 0 && (
            <div className="pt-3 border-t border-zinc-800/80 space-y-2.5 max-h-60 overflow-y-auto">
              <div className="text-xs font-semibold text-zinc-400">Past Reflections</div>
              {checkins
                .filter((c) => c.journal_entry || c.gratitude_note)
                .slice(0, 6)
                .map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-zinc-800/70 bg-zinc-900/40 p-3 text-xs space-y-1"
                  >
                    <div className="font-mono text-[11px] text-zinc-500">
                      {formatShortDate(c.log_date)}
                    </div>
                    {c.gratitude_note && (
                      <div className="text-emerald-300/90">🙏 {c.gratitude_note}</div>
                    )}
                    {c.journal_entry && <div className="text-zinc-300">{c.journal_entry}</div>}
                  </div>
                ))}
            </div>
          )}
        </form>

        {/* Right: Habit Moments, Friction & HALT Tracker */}
        <div className="lg:col-span-6 rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-amber-400" />
                <span>Habit Moments, Friction &amp; HALT Tracker</span>
              </h3>
              <p className="text-xs text-zinc-400">
                Log morning phone scroll, drift, or surfed urges—spot triggers without guilt.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onAskCoach(
                  'mindfulness',
                  'Analyze my recent wake-up times, morning phone minutes, habit slips, durations, and HALT triggers. Spot the biggest pattern and suggest 2 tiny, zero-guilt environmental tweaks for tomorrow morning.'
                )
              }
              className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20"
            >
              <Sparkles className="h-3 w-3" />
              <span>Spot My Patterns</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5 text-[11px]">
            <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 font-medium text-amber-300">
              {impulseStats.wkMinutes}m logged this week
            </span>
            <span className="rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 font-medium text-sky-300">
              {impulseStats.phoneFreeMornings} phone-free morning
              {impulseStats.phoneFreeMornings === 1 ? '' : 's'} (7d)
            </span>
            {impulseStats.total > 0 && (
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-medium text-emerald-300">
                Surfed {impulseStats.winRate}% • Top: {impulseStats.topTriggerLabel}
              </span>
            )}
          </div>

          {/* 1-Tap Quick Presets */}
          <div className="flex flex-wrap gap-1.5">
            {QUICK_MOMENT_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setImpulseType(preset.impulse_type);
                  setHaltTrigger(preset.halt_trigger);
                  setOccurredTime(preset.occurred_time);
                  setDurationMinutes(preset.duration_minutes);
                  setOutcome(preset.outcome);
                  setImpulseDesc(preset.description);
                  setTomorrowFix(preset.tomorrow_fix);
                }}
                className="rounded-lg border border-zinc-800 bg-zinc-900/70 px-2.5 py-1 text-[11px] text-zinc-300 hover:border-amber-500/40 hover:text-amber-300 transition"
              >
                + {preset.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleLogImpulse} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <select
                value={impulseType}
                onChange={(e) => setImpulseType(e.target.value)}
                className="rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100"
              >
                {Object.entries(IMPULSE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>

              <select
                value={haltTrigger}
                onChange={(e) => setHaltTrigger(e.target.value)}
                className="rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100"
              >
                {Object.entries(HALT_META).map(([k, v]) => (
                  <option key={k} value={k}>
                    Trigger: {v.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Instant Swap Prescription */}
            <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs text-amber-200">
              <span className="font-semibold">Instant Swap Idea: </span>
              {HALT_META[haltTrigger]?.swap}
            </div>

            <input
              type="text"
              required
              value={impulseDesc}
              onChange={(e) => setImpulseDesc(e.target.value)}
              placeholder="What happened? (e.g. Woke up at 8:30 and looked at phone for 20 mins)"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100"
            />

            <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-3">
                <label className="block text-[10px] text-zinc-500 mb-1">Time</label>
                <input
                  type="time"
                  value={occurredTime}
                  onChange={(e) => setOccurredTime(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs tabular-nums text-zinc-100"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[10px] text-zinc-500 mb-1">Duration (m)</label>
                <input
                  type="number"
                  min="0"
                  max="600"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                  placeholder="20"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs tabular-nums text-zinc-100"
                />
              </div>
              <div className="col-span-2 sm:col-span-6">
                <label className="block text-[10px] text-zinc-500 mb-1">Outcome</label>
                <select
                  value={outcome}
                  onChange={(e) => setOutcome(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-100"
                >
                  <option value="acted">📝 Happened (Zero-Guilt Awareness)</option>
                  <option value="surfed">🌊 Surfed &amp; Let It Pass</option>
                  <option value="healthy_swap">🍵 Did a Healthy Swap</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="text"
                value={tomorrowFix}
                onChange={(e) => setTomorrowFix(e.target.value)}
                placeholder="Tiny fix for tomorrow (e.g. Charge phone in kitchen)"
                className="sm:col-span-5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100"
              />
              <input
                type="text"
                value={swapAction}
                onChange={(e) => setSwapAction(e.target.value)}
                placeholder="Notes / what you noticed…"
                className="sm:col-span-5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100"
              />
              <button
                type="submit"
                className="sm:col-span-2 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
              >
                Log
              </button>
            </div>
          </form>

          {/* Recent Impulses & Habit Moments */}
          <div className="space-y-2 max-h-64 overflow-y-auto pt-2 border-t border-zinc-800/80">
            {impulseLogs.length === 0 ? (
              <p className="text-xs text-zinc-500">
                No moments logged yet — tap a quick preset above or log any morning phone drift or urge here.
              </p>
            ) : (
              impulseLogs.slice(0, 12).map((item) => {
                const timeDur = [
                  item.occurred_time,
                  item.duration_minutes !== null && item.duration_minutes !== undefined
                    ? `${item.duration_minutes}m`
                    : '',
                ]
                  .filter(Boolean)
                  .join(' • ');

                return (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-2 rounded-xl border border-zinc-800/70 bg-zinc-900/40 p-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[11px] text-zinc-500">
                          {formatShortDate(item.log_date)}
                        </span>
                        {timeDur && (
                          <span className="rounded-md bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                            {timeDur}
                          </span>
                        )}
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                            item.outcome === 'acted'
                              ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                          }`}
                        >
                          {item.outcome === 'surfed'
                            ? 'Surfed'
                            : item.outcome === 'healthy_swap'
                            ? 'Healthy Swap'
                            : IMPULSE_LABELS[item.impulse_type] || 'Logged'}
                        </span>
                        <span className="font-medium text-zinc-100">{item.description}</span>
                      </div>
                      <div className="text-[11px] text-zinc-400">
                        Trigger: {HALT_META[item.halt_trigger]?.label || item.halt_trigger}
                        {item.swap_action ? ` • Note: ${item.swap_action}` : ''}
                      </div>
                      {item.tomorrow_fix && (
                        <div className="text-[11px] text-emerald-300/90">
                          Fix for tomorrow: {item.tomorrow_fix}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteImpulseLog(item.id)}
                      className="p-1 text-zinc-500 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
