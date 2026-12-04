// 30-habit Dopamine-Healing to Brain-Rotting spectrum
// Ranked by % dopamine-healing (baseline dopamine recovery, mental clarity, and focus)

export const DOPAMINE_HABITS = [
  // Top Dopamine-Healing (1–15)
  { id: 'physical_book', rank: 1, label: 'Reading a physical book', healingPct: 98.2, tier: 'healing', quick: true },
  { id: 'walk_no_headphones', rank: 2, label: 'Walking outside without headphones', healingPct: 96.4, tier: 'healing', quick: true },
  { id: 'sleep_8h', rank: 3, label: '8 hours of consistent sleep', healingPct: 95.7, tier: 'healing', quick: true, autoKey: 'sleep' },
  { id: 'morning_sunlight', rank: 4, label: 'Morning sunlight before screens', healingPct: 94.3, tier: 'healing', quick: true, autoKey: 'sunlight' },
  { id: 'silence_15m', rank: 5, label: 'Sitting in silence for 15 minutes', healingPct: 93.1, tier: 'healing', quick: true },
  { id: 'deep_conversation', rank: 6, label: 'Deep, unhurried conversation', healingPct: 91.4, tier: 'healing', quick: false },
  { id: 'strength_movement', rank: 7, label: 'Strength training or movement', healingPct: 89.8, tier: 'healing', quick: true, autoKey: 'workout' },
  { id: 'paper_journaling', rank: 8, label: 'Writing thoughts on paper', healingPct: 88.2, tier: 'healing', quick: true },
  { id: 'single_tasking', rank: 9, label: 'Single-tasking on one project', healingPct: 86.0, tier: 'healing', quick: false },
  { id: 'time_in_nature', rank: 10, label: 'Spending time in nature', healingPct: 84.1, tier: 'healing', quick: false },
  { id: 'learn_skill', rank: 11, label: 'Learning a new language or skill', healingPct: 81.5, tier: 'healing', quick: false },
  { id: 'cook_whole_meals', rank: 12, label: 'Cooking whole meals slowly', healingPct: 78.9, tier: 'healing', quick: false },
  { id: 'play_instrument', rank: 13, label: 'Playing an instrument', healingPct: 76.2, tier: 'healing', quick: false },
  { id: 'mindful_breathing', rank: 14, label: 'Practicing mindful breathing', healingPct: 73.5, tier: 'healing', quick: false, autoKey: 'mindful' },
  { id: 'phone_other_room', rank: 15, label: 'Phone in another room while working', healingPct: 70.8, tier: 'healing', quick: true },

  // Middle / Moderate Zone (16–21)
  { id: 'long_podcasts', rank: 16, label: 'Listening to long-form podcasts', healingPct: 63.4, tier: 'neutral', quick: true },
  { id: 'classic_films', rank: 17, label: 'Watching classic films', healingPct: 59.1, tier: 'neutral', quick: true },
  { id: 'comfort_shows', rank: 18, label: 'Re-watching comfort shows', healingPct: 54.0, tier: 'neutral', quick: true },
  { id: 'casual_games', rank: 19, label: 'Casual video games', healingPct: 48.5, tier: 'neutral', quick: true },
  { id: 'late_coffee', rank: 20, label: 'Drinking coffee after 2 PM', healingPct: 43.2, tier: 'neutral', quick: true },
  { id: 'news_once', rank: 21, label: 'Checking news once a day', healingPct: 38.7, tier: 'neutral', quick: true },

  // Dopamine-Draining / Brain-Rotting (22–30)
  { id: 'multitask_music', rank: 22, label: 'Multitasking with background music', healingPct: 33.9, tier: 'drain', quick: false },
  { id: 'buying_unread_books', rank: 23, label: 'Buying books without reading them', healingPct: 29.4, tier: 'drain', quick: false },
  { id: 'tabs_40_plus', rank: 24, label: 'Keeping 40+ browser tabs open', healingPct: 25.1, tier: 'drain', quick: true },
  { id: 'notifications_3m', rank: 25, label: 'Checking notifications every 3 minutes', healingPct: 20.6, tier: 'drain', quick: true },
  { id: 'arguing_online', rank: 26, label: 'Arguing with strangers online', healingPct: 16.2, tier: 'drain', quick: false },
  { id: 'midnight_doomscroll', rank: 27, label: 'Doomscrolling in bed past midnight', healingPct: 11.8, tier: 'drain', quick: true },
  { id: 'day_trading_betting', rank: 28, label: 'Day trading or betting on phone', healingPct: 8.4, tier: 'drain', quick: true },
  { id: 'reels_tiktok_3h', rank: 29, label: '3+ hours of 15-second Reels/TikToks', healingPct: 5.3, tier: 'drain', quick: true },
  { id: 'short_clips_2x', rank: 30, label: 'Watching short-form clips at 2x speed', healingPct: 3.1, tier: 'drain', quick: true },
];

export const DOPAMINE_HABIT_MAP = Object.fromEntries(
  DOPAMINE_HABITS.map((h) => [h.id, h])
);

/**
 * Returns auto-detected habit IDs already proven by other logs on that day
 * so the user never has to double-log sunlight, 8h sleep, workouts, or mindfulness.
 */
export function getAutoDetectedDopamineIds(checkin, { workedOutOnDate = false } = {}) {
  const auto = new Set();
  if (checkin) {
    const noMorningPhone =
      checkin.morning_phone_minutes === null ||
      checkin.morning_phone_minutes === undefined ||
      Number(checkin.morning_phone_minutes) === 0;
    if (checkin.sunlight_done && noMorningPhone) {
      auto.add('morning_sunlight');
    }
    if (checkin.sleep_hours !== null && checkin.sleep_hours !== undefined && Number(checkin.sleep_hours) >= 7.5) {
      auto.add('sleep_8h');
    }
    if (Number(checkin.mindfulness_minutes || 0) > 0) {
      auto.add('mindful_breathing');
    }
  }
  if (workedOutOnDate) {
    auto.add('strength_movement');
  }
  return auto;
}

/**
 * Computes a transparent 0–100 Daily Dopamine Clarity Score from all manual + auto habits logged for a day.
 */
export function computeDopamineDaySummary(manualIds = [], autoIds = new Set()) {
  const combined = new Set(Array.isArray(manualIds) ? manualIds : []);
  for (const id of autoIds) combined.add(id);

  const items = [];
  for (const id of combined) {
    const habit = DOPAMINE_HABIT_MAP[id];
    if (habit) items.push(habit);
  }

  if (items.length === 0) {
    return {
      score: null,
      totalCount: 0,
      healingCount: 0,
      neutralCount: 0,
      drainCount: 0,
      statusLabel: 'Not logged yet',
      tone: 'neutral',
      activeIds: combined,
    };
  }

  const avg = items.reduce((sum, h) => sum + h.healingPct, 0) / items.length;
  const score = Math.round(avg);
  const healingCount = items.filter((h) => h.tier === 'healing').length;
  const neutralCount = items.filter((h) => h.tier === 'neutral').length;
  const drainCount = items.filter((h) => h.tier === 'drain').length;

  let statusLabel = 'Clear & Grounded';
  let tone = 'emerald';
  if (score >= 82) {
    statusLabel = 'Monk Clarity';
    tone = 'emerald';
  } else if (score >= 68) {
    statusLabel = 'Clear & Steady';
    tone = 'emerald';
  } else if (score >= 45) {
    statusLabel = 'Mixed Focus';
    tone = 'amber';
  } else {
    statusLabel = 'Overstimulated';
    tone = 'rose';
  }

  return {
    score,
    totalCount: items.length,
    healingCount,
    neutralCount,
    drainCount,
    statusLabel,
    tone,
    activeIds: combined,
  };
}
