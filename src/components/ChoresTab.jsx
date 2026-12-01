import { useEffect, useMemo, useState } from 'react';
import {
  Sparkles,
  CheckCircle2,
  Clock,
  Plus,
  Trash2,
  Play,
  RotateCcw,
  Home,
} from 'lucide-react';
import { computeChoreDueInfo, formatShortDate } from '../lib/lifeAnalytics';

const ZONE_LABELS = {
  kitchen: 'Kitchen & Dining',
  living_bed: 'Living & Bedroom',
  laundry_bath: 'Laundry & Bath',
  admin_errands: 'Admin & Errands',
  outdoors: 'Outdoors & Car',
};

const CADENCE_LABELS = {
  daily: 'Daily',
  every_3_days: 'Every 3 Days',
  weekly: 'Weekly',
  biweekly: 'Every 2 Weeks',
  monthly: 'Monthly',
};

export default function ChoresTab({
  todayStr,
  chores,
  onCompleteChore,
  onAddChore,
  onDeleteChore,
}) {
  const [title, setTitle] = useState('');
  const [zone, setZone] = useState('kitchen');
  const [cadence, setCadence] = useState('weekly');
  const [estMin, setEstMin] = useState(10);

  // 10-Minute Monk Tidy Sprint Timer
  const [sprintSecs, setSprintSecs] = useState(600);
  const [sprintRunning, setSprintRunning] = useState(false);

  useEffect(() => {
    if (!sprintRunning || sprintSecs <= 0) {
      if (sprintSecs <= 0) setSprintRunning(false);
      return undefined;
    }
    const id = setInterval(() => {
      setSprintSecs((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [sprintRunning, sprintSecs]);

  const enriched = useMemo(
    () =>
      chores
        .filter((c) => c.is_active)
        .map((c) => ({ ...c, due: computeChoreDueInfo(c, todayStr) }))
        .sort((a, b) => a.due.daysRemaining - b.due.daysRemaining),
    [chores, todayStr]
  );

  const dueList = enriched.filter((c) => c.due.isDue);
  const upcomingList = enriched.filter((c) => !c.due.isDue);

  const handleAdd = async (e) => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    await onAddChore({
      title: clean,
      zone,
      cadence,
      estimated_minutes: Math.max(1, Number(estMin || 10)),
      is_active: true,
    });
    setTitle('');
  };

  return (
    <div className="space-y-6">
      {/* 10-Min Monk Tidy Sprint Hero */}
      <div className="rounded-2xl border border-sky-500/30 bg-sky-500/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sky-300 font-semibold text-sm">
            <Sparkles className="h-4 w-4" />
            <span>10-Minute Calm Space Reset Sprint</span>
          </div>
          <p className="text-xs text-zinc-300 max-w-xl">
            Outer order creates inner calm. Put on one song or podcast, start a 10-minute timer, and
            knock out small resets before they pile up into weekend dread.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <span className="font-mono text-2xl font-bold tabular-nums text-zinc-100">
            {String(Math.floor(sprintSecs / 60)).padStart(2, '0')}:
            {String(sprintSecs % 60).padStart(2, '0')}
          </span>
          <button
            type="button"
            onClick={() => setSprintRunning((r) => !r)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-400 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-sky-300"
          >
            <Play className="h-3.5 w-3.5" />
            <span>{sprintRunning ? 'Pause' : 'Start 10m Sprint'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSprintRunning(false);
              setSprintSecs(600);
            }}
            className="rounded-xl border border-zinc-700 bg-zinc-900 p-2 text-zinc-300 hover:bg-zinc-800"
            title="Reset 10m timer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Add Recurring Chore */}
      <form
        onSubmit={handleAdd}
        className="rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-5 space-y-3"
      >
        <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
          <Home className="h-4 w-4 text-emerald-400" />
          <span>Add Recurring Upkeep Ritual</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Wash bedsheets, Water plants, Wipe stove & counters…"
            className="sm:col-span-5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100"
          />
          <select
            value={zone}
            onChange={(e) => setZone(e.target.value)}
            className="sm:col-span-3 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100"
          >
            {Object.entries(ZONE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <select
            value={cadence}
            onChange={(e) => setCadence(e.target.value)}
            className="sm:col-span-2 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100"
          >
            {Object.entries(CADENCE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <div className="sm:col-span-2 flex gap-2">
            <input
              type="number"
              min="1"
              max="180"
              value={estMin}
              onChange={(e) => setEstMin(e.target.value)}
              className="w-16 rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-xs tabular-nums text-zinc-100"
              title="Minutes"
            />
            <button
              type="submit"
              className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          </div>
        </div>
      </form>

      {/* Due Today vs Upcoming */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-zinc-100">
            Due Today & Ready ({dueList.length})
          </h3>
          {dueList.length === 0 ? (
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-4 text-xs text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>Your space is completely caught up today — go enjoy a hobby or walk!</span>
            </div>
          ) : (
            <div className="space-y-2.5">
              {dueList.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-3"
                >
                  <div>
                    <div className="text-xs font-semibold text-zinc-100">{c.title}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
                      <span>{ZONE_LABELS[c.zone] || c.zone}</span>
                      <span>• {CADENCE_LABELS[c.cadence]}</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" /> {c.estimated_minutes}m
                      </span>
                      <span className="text-amber-400 font-medium">• {c.due.statusLabel}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onCompleteChore(c)}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Done</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteChore(c.id)}
                      className="p-1 text-zinc-500 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-zinc-100">
            Completed & On Schedule ({upcomingList.length})
          </h3>
          {upcomingList.length === 0 ? (
            <p className="text-xs text-zinc-500">
              Completed chores move here automatically until their next scheduled cycle.
            </p>
          ) : (
            <div className="space-y-2.5">
              {upcomingList.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800/60 bg-zinc-900/30 p-3"
                >
                  <div>
                    <div className="text-xs font-medium text-zinc-200">{c.title}</div>
                    <div className="mt-0.5 text-[11px] text-zinc-500">
                      {CADENCE_LABELS[c.cadence]} • Last done{' '}
                      {formatShortDate(c.last_completed_date)} • Streak {c.streak_count || 1}×
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] text-emerald-300">
                      {c.due.statusLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteChore(c.id)}
                      className="p-1 text-zinc-500 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
