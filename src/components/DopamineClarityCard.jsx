import { useMemo, useState } from 'react';
import {
  Brain,
  Check,
  ChevronDown,
  ChevronUp,
  Flame,
  Sparkles,
  ZapOff,
} from 'lucide-react';
import {
  DOPAMINE_HABITS,
  DOPAMINE_HABIT_MAP,
  computeDopamineDaySummary,
  getAutoDetectedDopamineIds,
} from '../lib/dopamineHabits';
import { shiftDateStr } from '../lib/lifeAnalytics';
import { triggerLightHaptic } from '../lib/nativeReminders';

const TIER_TABS = [
  { id: 'healing', label: 'Healing', activeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
  { id: 'drain', label: 'Drains', activeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40' },
  { id: 'neutral', label: 'Neutral', activeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
];

export default function DopamineClarityCard({
  todayStr,
  todayCheckin,
  manualIds,
  workedOutToday,
  checkins,
  workoutLogs,
  saving,
  onToggleHabit,
}) {
  const [open, setOpen] = useState(false);
  const [activeTier, setActiveTier] = useState('healing');
  const [showAllInTier, setShowAllInTier] = useState(false);

  const autoIds = useMemo(
    () => getAutoDetectedDopamineIds(todayCheckin, { workedOutOnDate: workedOutToday }),
    [todayCheckin, workedOutToday]
  );

  const todaySummary = useMemo(
    () => computeDopamineDaySummary(manualIds, autoIds),
    [manualIds, autoIds]
  );

  const avg7d = useMemo(() => {
    const weekStart = shiftDateStr(todayStr, -6);
    const workoutDates = new Set(
      (workoutLogs || []).filter((w) => w.log_date >= weekStart).map((w) => w.log_date)
    );
    const scores = [];
    for (const c of checkins || []) {
      if (c.log_date < weekStart) continue;
      const dayAuto = getAutoDetectedDopamineIds(c, {
        workedOutOnDate: workoutDates.has(c.log_date),
      });
      const dayManual = Array.isArray(c.dopamine_habits) ? c.dopamine_habits : [];
      const res = computeDopamineDaySummary(dayManual, dayAuto);
      if (res.score !== null) scores.push(res.score);
    }
    if (scores.length === 0) return null;
    return Math.round(scores.reduce((s, n) => s + n, 0) / scores.length);
  }, [checkins, workoutLogs, todayStr]);

  const tierHabits = useMemo(
    () => DOPAMINE_HABITS.filter((h) => h.tier === activeTier),
    [activeTier]
  );

  const visibleHabits = useMemo(() => {
    if (showAllInTier) return tierHabits;
    return tierHabits.filter((h) => h.quick || todaySummary.activeIds.has(h.id));
  }, [tierHabits, showAllInTier, todaySummary.activeIds]);

  const hiddenCount = tierHabits.length - visibleHabits.length;

  const activeItemsList = useMemo(() => {
    return Array.from(todaySummary.activeIds)
      .map((id) => DOPAMINE_HABIT_MAP[id])
      .filter(Boolean)
      .sort((a, b) => a.rank - b.rank);
  }, [todaySummary.activeIds]);

  const toneBadgeClass =
    todaySummary.tone === 'emerald'
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
      : todaySummary.tone === 'amber'
      ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
      : todaySummary.tone === 'rose'
      ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
      : 'bg-zinc-900/60 text-zinc-400 border-zinc-800/70';

  const toneBarClass =
    todaySummary.tone === 'emerald'
      ? 'bg-emerald-500'
      : todaySummary.tone === 'amber'
      ? 'bg-amber-400'
      : 'bg-rose-500';

  const summarySubline = useMemo(() => {
    if (todaySummary.score === null) {
      return avg7d !== null
        ? `Tap to log healing habits & drains · 7d avg ${avg7d}%`
        : '1-tap logger for dopamine-healing habits & drains';
    }
    const parts = [];
    if (todaySummary.healingCount > 0) parts.push(`${todaySummary.healingCount} healing`);
    if (todaySummary.neutralCount > 0) parts.push(`${todaySummary.neutralCount} neutral`);
    if (todaySummary.drainCount > 0) parts.push(`${todaySummary.drainCount} drain${todaySummary.drainCount > 1 ? 's' : ''}`);
    if (avg7d !== null) parts.push(`7d avg ${avg7d}%`);
    return parts.join(' · ');
  }, [todaySummary, avg7d]);

  const handleHabitTap = (habit) => {
    const isAutoOnly = autoIds.has(habit.id) && !(manualIds || []).includes(habit.id);
    if (isAutoOnly || saving) return;
    triggerLightHaptic();
    onToggleHabit(habit.id);
  };

  return (
    <section className="rounded-2xl border border-zinc-800/60 bg-zinc-950/75 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-zinc-900/40 transition"
      >
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
              <Brain className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              <span>Daily Dopamine Clarity</span>
            </span>
            {todaySummary.score !== null && (
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold tabular-nums ${toneBadgeClass}`}
              >
                <span>{todaySummary.score}%</span>
                <span>·</span>
                <span>{todaySummary.statusLabel}</span>
              </span>
            )}
          </div>
          <div className="text-[11px] text-zinc-500 truncate mt-0.5">{summarySubline}</div>
        </div>
        {open ? (
          <ChevronUp className="h-4 w-4 text-zinc-400 shrink-0" />
        ) : (
          <ChevronDown className="h-4 w-4 text-zinc-400 shrink-0" />
        )}
      </button>

      {todaySummary.score !== null && !open && (
        <div className="h-1 w-full bg-zinc-900/60">
          <div
            className={`h-full transition-all duration-300 ${toneBarClass}`}
            style={{ width: `${todaySummary.score}%` }}
          />
        </div>
      )}

      {open && (
        <div className="px-4 pb-4 pt-3 space-y-3.5 border-t border-zinc-800/60">
          {/* Score Overview Strip */}
          <div className="rounded-xl bg-zinc-900/45 px-3.5 py-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] text-zinc-400">Today’s Clarity Score</div>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-2xl font-bold tabular-nums text-zinc-100">
                    {todaySummary.score !== null ? `${todaySummary.score}%` : '—'}
                  </span>
                  <span className="text-xs font-medium text-zinc-400">
                    {todaySummary.statusLabel}
                  </span>
                </div>
              </div>
              {avg7d !== null && (
                <div className="text-right">
                  <div className="text-[10px] text-zinc-500">7-Day Avg</div>
                  <div className="text-sm font-semibold tabular-nums text-zinc-200">{avg7d}%</div>
                </div>
              )}
            </div>

            {todaySummary.score !== null && (
              <div className="h-1.5 w-full rounded-full bg-zinc-800/80 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${toneBarClass}`}
                  style={{ width: `${todaySummary.score}%` }}
                />
              </div>
            )}

            {/* Active Logged Chips */}
            {activeItemsList.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {activeItemsList.map((h) => {
                  const isAuto = autoIds.has(h.id);
                  const chipColor =
                    h.tier === 'healing'
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                      : h.tier === 'drain'
                      ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                      : 'border-amber-500/30 bg-amber-500/10 text-amber-300';
                  return (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => handleHabitTap(h)}
                      title={
                        isAuto
                          ? 'Auto-credited from today’s check-in / workout'
                          : 'Tap to remove'
                      }
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium transition ${chipColor}`}
                    >
                      <span>{h.label}</span>
                      {isAuto ? (
                        <span className="opacity-70">· Auto</span>
                      ) : (
                        <span className="opacity-70">×</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3-Tier Filter Tabs */}
          <div className="flex items-center gap-1.5">
            {TIER_TABS.map((tab) => {
              const selected = activeTier === tab.id;
              const count = DOPAMINE_HABITS.filter((h) => h.tier === tab.id).length;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTier(tab.id);
                    setShowAllInTier(false);
                  }}
                  className={`flex-1 inline-flex items-center justify-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition ${
                    selected
                      ? tab.activeClass
                      : 'border-zinc-800/70 bg-zinc-900/50 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {tab.id === 'healing' && <Sparkles className="h-3 w-3 shrink-0" />}
                  {tab.id === 'drain' && <ZapOff className="h-3 w-3 shrink-0" />}
                  {tab.id === 'neutral' && <Flame className="h-3 w-3 shrink-0" />}
                  <span>{tab.label}</span>
                  <span className="text-[10px] opacity-70">{count}</span>
                </button>
              );
            })}
          </div>

          {/* 1-Tap Habit Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {visibleHabits.map((habit) => {
              const isManual = (manualIds || []).includes(habit.id);
              const isAuto = autoIds.has(habit.id);
              const isActive = isManual || isAuto;
              const drainPct = Math.round((100 - habit.healingPct) * 10) / 10;

              const activeRowClass =
                habit.tier === 'healing'
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                  : habit.tier === 'drain'
                  ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
                  : 'border-amber-500/40 bg-amber-500/15 text-amber-200';

              const pctBadgeClass =
                habit.tier === 'healing'
                  ? 'text-emerald-400'
                  : habit.tier === 'drain'
                  ? 'text-rose-400'
                  : 'text-amber-400';

              return (
                <button
                  key={habit.id}
                  type="button"
                  disabled={saving}
                  onClick={() => handleHabitTap(habit)}
                  className={`w-full flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                    isActive
                      ? activeRowClass
                      : 'border-zinc-800/60 bg-zinc-900/45 text-zinc-300 hover:bg-zinc-900/80'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0 flex-1">
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        isActive
                          ? habit.tier === 'drain'
                            ? 'border-rose-400 bg-rose-500 text-zinc-950'
                            : habit.tier === 'neutral'
                            ? 'border-amber-400 bg-amber-400 text-zinc-950'
                            : 'border-emerald-400 bg-emerald-500 text-zinc-950'
                          : 'border-zinc-700 bg-transparent'
                      }`}
                    >
                      {isActive && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                    </span>
                    <span className="truncate">{habit.label}</span>
                  </span>

                  <span className={`shrink-0 text-[10px] font-mono font-semibold tabular-nums ${pctBadgeClass}`}>
                    {isAuto && !isManual
                      ? `Auto · ${Math.round(habit.healingPct)}%`
                      : habit.tier === 'drain'
                      ? `${Math.round(drainPct)}% drain`
                      : `${Math.round(habit.healingPct)}%`}
                  </span>
                </button>
              );
            })}
          </div>

          {hiddenCount > 0 ? (
            <button
              type="button"
              onClick={() => setShowAllInTier(true)}
              className="w-full rounded-xl border border-zinc-800/60 bg-zinc-900/40 py-1.5 text-[11px] font-medium text-zinc-400 hover:text-zinc-200 transition"
            >
              Show {hiddenCount} more {activeTier} habit{hiddenCount > 1 ? 's' : ''}
            </button>
          ) : (
            tierHabits.some((h) => !h.quick) && (
              <button
                type="button"
                onClick={() => setShowAllInTier(false)}
                className="w-full rounded-xl border border-zinc-800/60 bg-zinc-900/40 py-1.5 text-[11px] font-medium text-zinc-400 hover:text-zinc-200 transition"
              >
                Show fewer
              </button>
            )
          )}
        </div>
      )}
    </section>
  );
}
