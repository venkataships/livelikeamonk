export function getLocalDateStr(dateObj = new Date()) {
  const yr = dateObj.getFullYear();
  const mo = String(dateObj.getMonth() + 1).padStart(2, '0');
  const da = String(dateObj.getDate()).padStart(2, '0');
  return `${yr}-${mo}-${da}`;
}

export function shiftDateStr(baseDateStr, deltaDays) {
  const [y, m, d] = baseDateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  return getLocalDateStr(dt);
}

export function formatShortDate(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function daysBetween(earlierStr, laterStr) {
  if (!earlierStr || !laterStr) return null;
  const [y1, m1, d1] = earlierStr.split('-').map(Number);
  const [y2, m2, d2] = laterStr.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / 86400000);
}

export const SPLIT_META = {
  push: {
    label: 'Push',
    subtitle: 'Chest • Shoulders • Triceps',
    color: 'emerald',
    badgeClass: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  },
  pull: {
    label: 'Pull',
    subtitle: 'Back • Rear Delts • Biceps',
    color: 'sky',
    badgeClass: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
  },
  legs: {
    label: 'Legs',
    subtitle: 'Quads • Hamstrings • Glutes • Calves',
    color: 'violet',
    badgeClass: 'border-violet-500/30 bg-violet-500/10 text-violet-300',
  },
  core: {
    label: 'Core & Conditioning',
    subtitle: 'Abs • Carries • Zone-2 Cardio',
    color: 'amber',
    badgeClass: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  },
  rescue: {
    label: '15-Min Rescue',
    subtitle: 'Low-Energy Bodyweight & Mobility',
    color: 'fuchsia',
    badgeClass: 'border-fuchsia-500/30 bg-fuchsia-500/10 text-fuchsia-300',
  },
  cardio: {
    label: 'Cardio / Walk',
    subtitle: 'Aerobic Base & Recovery',
    color: 'cyan',
    badgeClass: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300',
  },
  custom: {
    label: 'Custom Session',
    subtitle: 'Freestyle Workout',
    color: 'zinc',
    badgeClass: 'border-zinc-700 bg-zinc-800 text-zinc-300',
  },
};

export function computeWorkoutQueueState(workoutLogs = [], splitRotation = ['push', 'pull', 'legs', 'core'], todayStr = getLocalDateStr()) {
  const rotation =
    Array.isArray(splitRotation) && splitRotation.length > 0
      ? splitRotation
      : ['push', 'pull', 'legs', 'core'];

  const sorted = [...workoutLogs].sort((a, b) =>
    String(b.workout_date).localeCompare(String(a.workout_date))
  );

  const workedOutToday = sorted.some((w) => w.workout_date === todayStr);
  const yesterdayStr = shiftDateStr(todayStr, -1);
  const workedOutYesterday = sorted.some((w) => w.workout_date === yesterdayStr);

  // Find most recent main-rotation workout to advance queue
  const lastRotationLog = sorted.find((w) => rotation.includes(w.split_key) && !w.is_rescue);
  let nextSplit = rotation[0];
  if (lastRotationLog) {
    const idx = rotation.indexOf(lastRotationLog.split_key);
    nextSplit = rotation[(idx + 1) % rotation.length];
  }

  const lastWorkout = sorted[0] || null;
  const daysSinceLastWorkout = lastWorkout
    ? daysBetween(lastWorkout.workout_date, todayStr)
    : null;

  // Never Miss Twice logic:
  // If user has prior workouts (or wants to start) and didn't train yesterday AND hasn't trained today yet
  const neverMissTwiceAlert =
    !workedOutToday &&
    !workedOutYesterday &&
    (daysSinceLastWorkout === null || daysSinceLastWorkout >= 2);

  const missedYesterdayNudge =
    !workedOutToday && !workedOutYesterday && daysSinceLastWorkout === 2;

  // Count workouts in rolling 7 days
  const weekStartStr = shiftDateStr(todayStr, -6);
  const workoutsLast7Days = sorted.filter((w) => w.workout_date >= weekStartStr).length;

  // Consecutive active week streak or day-pair consistency
  let noDoubleMissStreakDays = 0;
  for (let i = 0; i < 60; i++) {
    const d1 = shiftDateStr(todayStr, -i);
    const d2 = shiftDateStr(todayStr, -(i + 1));
    const hit1 = sorted.some((w) => w.workout_date === d1);
    const hit2 = sorted.some((w) => w.workout_date === d2);
    if (hit1 || hit2) {
      noDoubleMissStreakDays += 1;
    } else {
      break;
    }
  }

  return {
    nextSplit,
    workedOutToday,
    workedOutYesterday,
    lastWorkout,
    daysSinceLastWorkout,
    neverMissTwiceAlert,
    missedYesterdayNudge,
    workoutsLast7Days,
    noDoubleMissStreakDays,
  };
}

export function findLastExercisePerformance(exerciseName, workoutLogs = []) {
  if (!exerciseName) return null;
  const needle = exerciseName.trim().toLowerCase();
  const sorted = [...workoutLogs].sort((a, b) =>
    String(b.workout_date).localeCompare(String(a.workout_date))
  );

  for (const w of sorted) {
    const exList = Array.isArray(w.exercises) ? w.exercises : [];
    const match = exList.find(
      (ex) => String(ex?.name || '').trim().toLowerCase() === needle
    );
    if (match) {
      const sets = Array.isArray(match.sets) ? match.sets : [];
      const bestSet = sets.reduce((best, s) => {
        const wt = Number(s?.weight) || 0;
        const rp = Number(s?.reps) || 0;
        if (!best || wt > best.weight || (wt === best.weight && rp > best.reps)) {
          return { weight: wt, reps: rp };
        }
        return best;
      }, null);

      return {
        date: w.workout_date,
        setsCount: sets.length || 3,
        bestWeight: bestSet?.weight ?? Number(match.best_weight || 0),
        bestReps: bestSet?.reps ?? Number(match.best_reps || 0),
        sets,
      };
    }
  }
  return null;
}

export function computeWeightMovingAverageSeries(checkins = [], todayStr = getLocalDateStr(), days = 21) {
  const byDate = new Map();
  for (const c of checkins) {
    if (c.bodyweight_lbs !== null && c.bodyweight_lbs !== undefined && Number(c.bodyweight_lbs) > 0) {
      byDate.set(c.log_date, Number(c.bodyweight_lbs));
    }
  }

  // Build chronological series covering last `days` days
  const allDates = [];
  for (let i = days - 1; i >= 0; i--) {
    allDates.push(shiftDateStr(todayStr, -i));
  }

  return allDates.map((d, idx) => {
    const raw = byDate.get(d) ?? null;
    // Compute 7-day rolling window average across available logged weights in [idx-6 .. idx]
    const windowVals = [];
    for (let j = Math.max(0, idx - 6); j <= idx; j++) {
      const v = byDate.get(allDates[j]);
      if (v !== undefined && v !== null) windowVals.push(v);
    }
    const ma7 =
      windowVals.length > 0
        ? Math.round((windowVals.reduce((s, v) => s + v, 0) / windowVals.length) * 10) / 10
        : null;

    return {
      date: d,
      label: formatShortDate(d),
      weight: raw,
      ma7,
    };
  });
}

export function computeChoreDueInfo(chore, todayStr = getLocalDateStr()) {
  const cadenceDaysMap = {
    daily: 1,
    every_3_days: 3,
    weekly: 7,
    biweekly: 14,
    monthly: 30,
  };
  const interval = cadenceDaysMap[chore.cadence] || 7;
  if (!chore.last_completed_date) {
    return { isDue: true, daysRemaining: 0, statusLabel: 'Due today' };
  }
  const elapsed = daysBetween(chore.last_completed_date, todayStr) ?? 0;
  const remaining = interval - elapsed;
  if (elapsed === 0) {
    return { isDue: false, daysRemaining: interval, statusLabel: 'Done today' };
  }
  if (remaining <= 0) {
    return {
      isDue: true,
      daysRemaining: remaining,
      statusLabel: remaining === 0 ? 'Due today' : `Overdue ${Math.abs(remaining)}d`,
    };
  }
  return {
    isDue: false,
    daysRemaining: remaining,
    statusLabel: `In ${remaining}d`,
  };
}

export function computeReadinessAdvice(checkin) {
  if (!checkin) {
    return {
      tone: 'neutral',
      headline: 'Log your 5-second morning check-in',
      detail: 'Rate sleep, energy, and muscle soreness so today’s workout intensity adapts automatically.',
    };
  }
  const sleepQ = Number(checkin.sleep_quality || 3);
  const energy = Number(checkin.energy_level || 3);
  const soreness = Number(checkin.soreness_level || 2);

  if (sleepQ <= 2 || energy <= 2 || soreness >= 4) {
    return {
      tone: 'amber',
      headline: 'Recovery-First Day Detected',
      detail:
        'Sleep or energy is low (or soreness is high). Swap to the 15-Min Rescue session or keep RPE around 6–7 + a sunlit walk so you protect momentum without burning out.',
    };
  }
  if (sleepQ >= 4 && energy >= 4 && soreness <= 2) {
    return {
      tone: 'emerald',
      headline: 'Prime Readiness — Progressive Overload Window',
      detail:
        'Recovery signals are strong! Aim to beat last session by +1 rep or +2.5–5 lbs on your main compound lift today.',
    };
  }
  return {
    tone: 'sky',
    headline: 'Steady Monk Readiness',
    detail:
      'Solid baseline today. Hit crisp form on your scheduled split, anchor meals with 35–40g protein, and get outdoor steps.',
  };
}
