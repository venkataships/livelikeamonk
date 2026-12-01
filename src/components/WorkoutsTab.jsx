import { useEffect, useMemo, useState } from 'react';
import {
  Dumbbell,
  Zap,
  Timer,
  Plus,
  Trash2,
  CheckCircle2,
  TrendingUp,
  Sparkles,
  Play,
  RotateCcw,
} from 'lucide-react';
import {
  SPLIT_META,
  computeWorkoutQueueState,
  findLastExercisePerformance,
  formatShortDate,
} from '../lib/lifeAnalytics';

const SPLIT_KEYS = ['push', 'pull', 'legs', 'core', 'rescue', 'cardio', 'custom'];

export default function WorkoutsTab({
  todayStr,
  profile,
  templates,
  workoutLogs,
  initialSplit,
  onConsumedInitialSplit,
  onSaveWorkoutLog,
  onDeleteWorkoutLog,
  onSaveTemplate,
  onAskCoach,
}) {
  const queueState = useMemo(
    () => computeWorkoutQueueState(workoutLogs, profile.split_rotation, todayStr),
    [workoutLogs, profile.split_rotation, todayStr]
  );

  const [activeSplit, setActiveSplit] = useState(queueState.nextSplit || 'push');
  const [workoutTitle, setWorkoutTitle] = useState('');
  const [durationMin, setDurationMin] = useState(45);
  const [rpe, setRpe] = useState(7);
  const [notes, setNotes] = useState('');
  const [exerciseRows, setExerciseRows] = useState([]);
  const [newExName, setNewExName] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState('');

  // Built-in Rest Countdown Timer
  const [restSeconds, setRestSeconds] = useState(0);
  const [restRunning, setRestRunning] = useState(false);

  useEffect(() => {
    if (initialSplit) {
      setActiveSplit(initialSplit);
      if (onConsumedInitialSplit) onConsumedInitialSplit();
    }
  }, [initialSplit, onConsumedInitialSplit]);

  // Populate exercise rows from matching template + progressive overload history
  const loadSplitIntoLogger = (splitKey) => {
    const tpl = templates.find((t) => t.split_key === splitKey);
    const meta = SPLIT_META[splitKey] || SPLIT_META.custom;
    setWorkoutTitle(tpl?.name || `${meta.label} Session`);
    setDurationMin(tpl?.estimated_minutes || (splitKey === 'rescue' ? 15 : 45));

    const tplExercises = Array.isArray(tpl?.exercises) ? tpl.exercises : [];
    const hydrated = tplExercises.map((ex) => {
      const lastPerf = findLastExercisePerformance(ex.name, workoutLogs);
      const numSets = Math.max(1, Number(ex.target_sets || lastPerf?.setsCount || 3));
      const defaultWeight = lastPerf?.bestWeight ?? '';
      const numericRepGuess = parseInt(String(ex.target_reps || '10'), 10);
      const defaultReps = lastPerf?.bestReps || (Number.isFinite(numericRepGuess) ? numericRepGuess : 10);

      const sets = Array.from({ length: numSets }, (_, idx) => {
        const prevSet = lastPerf?.sets?.[idx];
        return {
          weight: prevSet?.weight ?? defaultWeight,
          reps: prevSet?.reps ?? defaultReps,
          completed: true,
        };
      });

      return {
        name: ex.name,
        target_reps: ex.target_reps || '8-12',
        rest_sec: ex.rest_sec || 90,
        lastPerf,
        sets,
      };
    });

    setExerciseRows(hydrated);
  };

  useEffect(() => {
    loadSplitIntoLogger(activeSplit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSplit, templates.length]);

  useEffect(() => {
    if (!restRunning || restSeconds <= 0) {
      if (restSeconds <= 0) setRestRunning(false);
      return undefined;
    }
    const id = setInterval(() => {
      setRestSeconds((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [restRunning, restSeconds]);

  const startRestTimer = (secs) => {
    setRestSeconds(secs);
    setRestRunning(true);
  };

  const updateSetField = (exIdx, setIdx, field, val) => {
    setExerciseRows((prev) =>
      prev.map((ex, i) => {
        if (i !== exIdx) return ex;
        const nextSets = ex.sets.map((s, j) => (j === setIdx ? { ...s, [field]: val } : s));
        return { ...ex, sets: nextSets };
      })
    );
  };

  const addSetToExercise = (exIdx) => {
    setExerciseRows((prev) =>
      prev.map((ex, i) => {
        if (i !== exIdx) return ex;
        const last = ex.sets[ex.sets.length - 1] || { weight: '', reps: 10, completed: true };
        return { ...ex, sets: [...ex.sets, { ...last }] };
      })
    );
  };

  const bumpOverload = (exIdx, deltaLbs) => {
    setExerciseRows((prev) =>
      prev.map((ex, i) => {
        if (i !== exIdx) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s) => ({
            ...s,
            weight: Math.max(0, (Number(s.weight) || 0) + deltaLbs),
          })),
        };
      })
    );
  };

  const handleAddExerciseRow = () => {
    const clean = newExName.trim();
    if (!clean) return;
    const lastPerf = findLastExercisePerformance(clean, workoutLogs);
    setExerciseRows((prev) => [
      ...prev,
      {
        name: clean,
        target_reps: '8-12',
        rest_sec: 90,
        lastPerf,
        sets: [
          { weight: lastPerf?.bestWeight ?? '', reps: lastPerf?.bestReps || 10, completed: true },
          { weight: lastPerf?.bestWeight ?? '', reps: lastPerf?.bestReps || 10, completed: true },
          { weight: lastPerf?.bestWeight ?? '', reps: lastPerf?.bestReps || 10, completed: true },
        ],
      },
    ]);
    setNewExName('');
  };

  const removeExerciseRow = (idx) => {
    setExerciseRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveAsTemplate = async () => {
    if (exerciseRows.length === 0) return;
    const existing = templates.find((t) => t.split_key === activeSplit);
    const tplExercises = exerciseRows.map((ex) => ({
      name: ex.name,
      target_sets: ex.sets.length,
      target_reps: ex.target_reps || '8-12',
      rest_sec: ex.rest_sec || 90,
    }));
    await onSaveTemplate({
      id: existing?.id,
      split_key: activeSplit,
      name: workoutTitle || SPLIT_META[activeSplit]?.label || 'Workout',
      is_rescue: activeSplit === 'rescue',
      estimated_minutes: Number(durationMin || 45),
      exercises: tplExercises,
      sort_order: existing?.sort_order ?? 1,
    });
    setSavedBanner('Saved current exercise lineup as your default template for this split!');
    setTimeout(() => setSavedBanner(''), 4000);
  };

  const handleLogWorkout = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSavedBanner('');
    try {
      const cleanedExercises = exerciseRows.map((ex) => {
        const validSets = ex.sets
          .filter((s) => s.completed)
          .map((s) => ({
            weight: Number(s.weight) || 0,
            reps: Number(s.reps) || 0,
            completed: true,
          }));
        const bestWeight = validSets.reduce((m, s) => Math.max(m, s.weight), 0);
        const bestReps = validSets.reduce((m, s) => Math.max(m, s.reps), 0);
        return {
          name: ex.name,
          sets: validSets,
          best_weight: bestWeight,
          best_reps: bestReps,
        };
      });

      await onSaveWorkoutLog({
        workout_date: todayStr,
        split_key: activeSplit,
        title: workoutTitle.trim() || `${SPLIT_META[activeSplit]?.label || 'Workout'}`,
        is_rescue: activeSplit === 'rescue',
        duration_minutes: Math.max(5, Number(durationMin || 30)),
        rpe: Number(rpe || 7),
        exercises: cleanedExercises,
        notes: notes.trim(),
      });
      setNotes('');
      setSavedBanner('Workout logged! Progressive overload memory updated.');
      setTimeout(() => setSavedBanner(''), 5000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Rolling Split Selector & Rest Timer Bar */}
      <div className="rounded-2xl border border-zinc-800/60 bg-zinc-950/80 p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-zinc-100 flex items-center gap-2">
              <Dumbbell className="h-4 w-4 text-emerald-400" />
              <span>Workout Planner</span>
            </h2>
            <p className="text-xs text-zinc-400">
              Next in queue:{' '}
              <strong className="text-emerald-400">
                {SPLIT_META[queueState.nextSplit]?.label}
              </strong>{' '}
              (Push → Pull → Legs → Core)
            </p>
          </div>

          {/* Built-in Rest Countdown */}
          <div className="flex items-center gap-2 rounded-xl border border-zinc-800/70 bg-zinc-900/60 px-3 py-1.5 text-xs self-start md:self-auto">
            <Timer className="h-3.5 w-3.5 text-sky-400" />
            <span className="font-mono font-semibold tabular-nums text-zinc-100 min-w-[42px]">
              {Math.floor(restSeconds / 60)}:{String(restSeconds % 60).padStart(2, '0')}
            </span>
            {[60, 90, 120].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => startRestTimer(s)}
                className="rounded-lg bg-zinc-800 px-2 py-0.5 text-[11px] font-medium text-zinc-300 hover:bg-zinc-700"
              >
                {s}s
              </button>
            ))}
            {restSeconds > 0 && (
              <button
                type="button"
                onClick={() => {
                  setRestRunning(false);
                  setRestSeconds(0);
                }}
                className="text-zinc-400 hover:text-zinc-200"
                title="Reset timer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Clean Single-Row Horizontal Scrollable Split Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {SPLIT_KEYS.map((key) => {
            const meta = SPLIT_META[key];
            const isSelected = activeSplit === key;
            const isQueuedNext = queueState.nextSplit === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveSplit(key)}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                  isSelected
                    ? key === 'rescue'
                      ? 'border-fuchsia-500 bg-fuchsia-500 text-zinc-950 font-semibold'
                      : 'border-emerald-500 bg-emerald-500 text-zinc-950 font-semibold'
                    : 'border-zinc-800/80 bg-zinc-900/60 text-zinc-300 hover:border-zinc-700'
                }`}
              >
                {key === 'rescue' && <Zap className="h-3.5 w-3.5" />}
                <span>{meta.label}</span>
                {isQueuedNext && !isSelected && (
                  <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.2 text-[10px] text-emerald-300">
                    Next
                  </span>
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() =>
              onAskCoach(
                'workout',
                `Customize today’s ${SPLIT_META[activeSplit]?.label} session based on my recent lift numbers, morning readiness, and equipment.`
              )
            }
            className="shrink-0 ml-auto inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>AI Adapt</span>
          </button>
        </div>
      </div>

      {savedBanner && (
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{savedBanner}</span>
        </div>
      )}

      {/* Active Workout Logger */}
      <form
        onSubmit={handleLogWorkout}
        className="rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-5 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-6">
            <label className="block text-[11px] text-zinc-400 mb-1">Session Title</label>
            <input
              type="text"
              value={workoutTitle}
              onChange={(e) => setWorkoutTitle(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm font-medium text-zinc-100"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-[11px] text-zinc-400 mb-1">Duration (mins)</label>
            <input
              type="number"
              min="5"
              max="240"
              value={durationMin}
              onChange={(e) => setDurationMin(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm tabular-nums text-zinc-100"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-[11px] text-zinc-400 mb-1">Effort RPE (1–10)</label>
            <input
              type="number"
              min="1"
              max="10"
              value={rpe}
              onChange={(e) => setRpe(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm tabular-nums text-zinc-100"
            />
          </div>
        </div>

        {/* Exercise Cards */}
        <div className="space-y-3">
          {exerciseRows.map((ex, exIdx) => (
            <div
              key={`${ex.name}-${exIdx}`}
              className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-zinc-100">{ex.name}</div>
                  <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px] text-zinc-400">
                    <span>Target: {ex.target_reps} reps</span>
                    {ex.lastPerf ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-300">
                        <TrendingUp className="h-3 w-3" />
                        Last ({formatShortDate(ex.lastPerf.date)}): {ex.lastPerf.bestWeight} lbs ×{' '}
                        {ex.lastPerf.bestReps}
                      </span>
                    ) : (
                      <span className="text-zinc-500">First time logging — set a smooth baseline</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => bumpOverload(exIdx, 2.5)}
                    className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20"
                  >
                    +2.5 lb
                  </button>
                  <button
                    type="button"
                    onClick={() => bumpOverload(exIdx, 5)}
                    className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20"
                  >
                    +5 lb
                  </button>
                  <button
                    type="button"
                    onClick={() => addSetToExercise(exIdx)}
                    className="rounded-lg border border-zinc-700 bg-zinc-800 px-2 py-1 text-[11px] text-zinc-300 hover:bg-zinc-700"
                  >
                    + Set
                  </button>
                  <button
                    type="button"
                    onClick={() => removeExerciseRow(exIdx)}
                    className="p-1 text-zinc-500 hover:text-rose-400"
                    title="Remove exercise"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                {ex.sets.map((s, sIdx) => (
                  <div
                    key={sIdx}
                    className={`flex items-center gap-1.5 rounded-xl border p-2 ${
                      s.completed
                        ? 'border-zinc-800 bg-zinc-950/70'
                        : 'border-zinc-800/40 bg-zinc-950/30 opacity-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={s.completed}
                      onChange={(e) => updateSetField(exIdx, sIdx, 'completed', e.target.checked)}
                      className="rounded"
                    />
                    <span className="text-[11px] font-mono text-zinc-500 w-5">S{sIdx + 1}</span>
                    <input
                      type="number"
                      step="2.5"
                      placeholder="lbs"
                      value={s.weight}
                      onChange={(e) => updateSetField(exIdx, sIdx, 'weight', e.target.value)}
                      className="flex-1 min-w-0 sm:flex-none sm:w-16 rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1 text-xs tabular-nums text-zinc-100"
                    />
                    <span className="text-[11px] text-zinc-500 shrink-0">×</span>
                    <input
                      type="number"
                      placeholder="reps"
                      value={s.reps}
                      onChange={(e) => updateSetField(exIdx, sIdx, 'reps', e.target.value)}
                      className="flex-1 min-w-0 sm:flex-none sm:w-14 rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1 text-xs tabular-nums text-zinc-100"
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Add Custom Exercise */}
        <div className="flex gap-2">
          <input
            type="text"
            value={newExName}
            onChange={(e) => setNewExName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddExerciseRow();
              }
            }}
            placeholder="Add another exercise (e.g. Bulgarian Split Squat, Dips, Zone-2 Bike)…"
            className="flex-1 min-w-0 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100"
          />
          <button
            type="button"
            onClick={handleAddExerciseRow}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Exercise</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-zinc-800/80">
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Session notes (how joints felt, cues for next time)…"
            className="flex-1 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSaveAsTemplate}
              className="rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2.5 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
            >
              Save as Default Template
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              <span>{saving ? 'Logging…' : 'Complete & Log Workout'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Recent Workout History */}
      <div className="rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-5 space-y-3">
        <h3 className="text-sm font-semibold text-zinc-100">Recent Logged Workouts</h3>
        {workoutLogs.length === 0 ? (
          <p className="text-xs text-zinc-500">
            No sessions logged yet — complete your first workout above (even a 15-Min Rescue counts!).
          </p>
        ) : (
          <div className="divide-y divide-zinc-800/70">
            {workoutLogs.slice(0, 14).map((w) => {
              const meta = SPLIT_META[w.split_key] || SPLIT_META.custom;
              const exList = Array.isArray(w.exercises) ? w.exercises : [];
              const totalVolume = exList.reduce(
                (sum, ex) =>
                  sum +
                  (Array.isArray(ex.sets)
                    ? ex.sets.reduce(
                        (s2, st) => s2 + (Number(st.weight) || 0) * (Number(st.reps) || 0),
                        0
                      )
                    : 0),
                0
              );

              return (
                <div key={w.id} className="py-3 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono text-zinc-400">
                        {formatShortDate(w.workout_date)}
                      </span>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${meta.badgeClass}`}>
                        {meta.label}
                      </span>
                      <span className="text-sm font-semibold text-zinc-100">{w.title}</span>
                      <span className="text-xs text-zinc-400">
                        • {w.duration_minutes}m {w.rpe ? `• RPE ${w.rpe}` : ''}
                        {totalVolume > 0 ? ` • ${totalVolume.toLocaleString()} lbs vol` : ''}
                      </span>
                    </div>
                    {exList.length > 0 && (
                      <p className="text-xs text-zinc-400">
                        {exList
                          .map(
                            (ex) =>
                              `${ex.name}${
                                ex.best_weight ? ` (${ex.best_weight}×${ex.best_reps})` : ''
                              }`
                          )
                          .join(' · ')}
                      </p>
                    )}
                    {w.notes && <p className="text-xs text-zinc-500 italic">“{w.notes}”</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteWorkoutLog(w.id)}
                    className="p-1.5 text-zinc-500 hover:text-rose-400"
                    title="Delete workout log"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
