import { useState } from 'react';
import { X, Download, Save, Copy, Check, HeartPulse, Trash2 } from 'lucide-react';

export default function ProfileSettingsModal({
  profile,
  onClose,
  onSaveProfile,
  onExportBackup,
  onResetAllData,
}) {
  const totalHeight = profile.height_inches ? Number(profile.height_inches) : null;
  const initFt = totalHeight !== null ? String(Math.floor(totalHeight / 12)) : '';
  const initIn = totalHeight !== null ? String(Math.round((totalHeight % 12) * 10) / 10) : '';

  const [form, setForm] = useState({
    display_name: profile.display_name || 'Monk',
    height_ft: initFt,
    height_in: initIn,
    starting_weight_lbs: profile.starting_weight_lbs ?? '',
    goal_weight_lbs: profile.goal_weight_lbs ?? '',
    age: profile.age ?? '',
    protein_target_g: profile.protein_target_g || 150,
    calories_target: profile.calories_target || 2200,
    fiber_target_g: profile.fiber_target_g || 30,
    veggie_target_servings: profile.veggie_target_servings || 4,
    water_target_oz: profile.water_target_oz || 96,
    steps_target: profile.steps_target || 8500,
    weekly_workout_target: profile.weekly_workout_target || 4,
    screen_time_target_minutes: profile.screen_time_target_minutes || 120,
    dietary_notes: profile.dietary_notes || '',
    north_star:
      profile.north_star || 'Strong body, calm mind, nutrient-rich meals, joyful days.',
  });
  const [saving, setSaving] = useState(false);
  const [copiedShortcut, setCopiedShortcut] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);

  const handleConfirmReset = async () => {
    if (!onResetAllData) return;
    setResetting(true);
    try {
      await onResetAllData();
      setConfirmReset(false);
      onClose();
    } finally {
      setResetting(false);
    }
  };

  const shortcutTemplate =
    'livelikeamonk://health-sync?weight=178.4&steps=6500&sleep=7.5&screen_time=120';

  const handleCopyShortcut = async () => {
    try {
      await navigator.clipboard.writeText(shortcutTemplate);
      setCopiedShortcut(true);
      setTimeout(() => setCopiedShortcut(false), 2500);
    } catch {
      // Ignore clipboard errors
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const hasFt = form.height_ft !== '' && form.height_ft !== null;
      const hasIn = form.height_in !== '' && form.height_in !== null;
      const computedHeight =
        hasFt || hasIn
          ? Math.round(
              ((Number(form.height_ft) || 0) * 12 + (Number(form.height_in) || 0)) * 10
            ) / 10
          : null;

      await onSaveProfile({
        display_name: form.display_name.trim() || 'Monk',
        height_inches: computedHeight,
        starting_weight_lbs:
          form.starting_weight_lbs === '' ? null : Number(form.starting_weight_lbs),
        goal_weight_lbs: form.goal_weight_lbs === '' ? null : Number(form.goal_weight_lbs),
        age: form.age === '' ? null : Math.round(Number(form.age)),
        protein_target_g: Number(form.protein_target_g || 150),
        calories_target: Number(form.calories_target || 2200),
        fiber_target_g: Number(form.fiber_target_g || 30),
        veggie_target_servings: Number(form.veggie_target_servings || 4),
        water_target_oz: Number(form.water_target_oz || 96),
        steps_target: Number(form.steps_target || 8500),
        weekly_workout_target: Number(form.weekly_workout_target || 4),
        screen_time_target_minutes: Math.min(
          720,
          Math.max(15, Number(form.screen_time_target_minutes || 120))
        ),
        dietary_notes: form.dietary_notes.trim(),
        north_star: form.north_star.trim(),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-950 p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-zinc-100">
            Body Baseline, Targets &amp; Apple Health Sync
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Body Baseline */}
          <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/45 p-3.5 space-y-2.5">
            <div className="font-semibold text-zinc-200">Body Baseline (Shared with AI Coach)</div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div>
                <label className="block text-zinc-400 mb-1">Height (ft)</label>
                <input
                  type="number"
                  min="3"
                  max="8"
                  value={form.height_ft}
                  onChange={(e) => setForm({ ...form, height_ft: e.target.value })}
                  placeholder="5"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Height (in)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="11.5"
                  value={form.height_in}
                  onChange={(e) => setForm({ ...form, height_in: e.target.value })}
                  placeholder="10"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Start Wt (lbs)</label>
                <input
                  type="number"
                  step="0.1"
                  value={form.starting_weight_lbs}
                  onChange={(e) => setForm({ ...form, starting_weight_lbs: e.target.value })}
                  placeholder="182"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Goal Wt (lbs)</label>
                <input
                  type="number"
                  step="0.1"
                  value={form.goal_weight_lbs}
                  onChange={(e) => setForm({ ...form, goal_weight_lbs: e.target.value })}
                  placeholder="170"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-zinc-100"
                />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-zinc-400 mb-1">Age</label>
                <input
                  type="number"
                  min="13"
                  max="120"
                  value={form.age}
                  onChange={(e) => setForm({ ...form, age: e.target.value })}
                  placeholder="32"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-zinc-100"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-zinc-400 mb-1">Daily Protein (g)</label>
              <input
                type="number"
                value={form.protein_target_g}
                onChange={(e) => setForm({ ...form, protein_target_g: e.target.value })}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
              />
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Daily Calories</label>
              <input
                type="number"
                value={form.calories_target}
                onChange={(e) => setForm({ ...form, calories_target: e.target.value })}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
              />
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Fiber (g)</label>
              <input
                type="number"
                value={form.fiber_target_g}
                onChange={(e) => setForm({ ...form, fiber_target_g: e.target.value })}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
              />
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Water (oz)</label>
              <input
                type="number"
                value={form.water_target_oz}
                onChange={(e) => setForm({ ...form, water_target_oz: e.target.value })}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
              />
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Steps Target</label>
              <input
                type="number"
                value={form.steps_target}
                onChange={(e) => setForm({ ...form, steps_target: e.target.value })}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
              />
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Workouts / Week</label>
              <input
                type="number"
                min="1"
                max="7"
                value={form.weekly_workout_target}
                onChange={(e) => setForm({ ...form, weekly_workout_target: e.target.value })}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
              />
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Screen Time Goal (mins)</label>
              <input
                type="number"
                min="15"
                max="720"
                step="15"
                value={form.screen_time_target_minutes}
                onChange={(e) =>
                  setForm({ ...form, screen_time_target_minutes: e.target.value })
                }
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-zinc-400 mb-1">
              Dietary Notes &amp; Kitchen Preferences (shared with AI Chef)
            </label>
            <input
              type="text"
              value={form.dietary_notes}
              onChange={(e) => setForm({ ...form, dietary_notes: e.target.value })}
              placeholder="e.g. High-protein, love Indian/Mediterranean flavors, minimal added sugar, air-fryer friendly…"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
            />
          </div>

          <div>
            <label className="block text-zinc-400 mb-1">Personal North Star Mantra</label>
            <input
              type="text"
              value={form.north_star}
              onChange={(e) => setForm({ ...form, north_star: e.target.value })}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
            />
          </div>

          {/* Free Apple Health Sync via iOS Shortcuts */}
          <div className="rounded-xl border border-sky-500/25 bg-sky-500/10 p-3.5 space-y-2 text-[11px] text-sky-200">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold flex items-center gap-1.5">
                <HeartPulse className="h-3.5 w-3.5 text-sky-400" />
                <span>Apple Health Sync (Free via iOS Shortcuts)</span>
              </span>
              <button
                type="button"
                onClick={handleCopyShortcut}
                className="inline-flex items-center gap-1 rounded-lg border border-sky-500/35 bg-sky-500/15 px-2 py-0.5 text-[10px] font-medium text-sky-200 hover:bg-sky-500/25"
              >
                {copiedShortcut ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-400" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>Copy Shortcut URL</span>
                  </>
                )}
              </button>
            </div>
            <p className="text-sky-200/85 leading-relaxed">
              Apple reserves direct HealthKit API for $99/yr Developer accounts, so LiveLikeAMonk
              supports free 1-tap sync from the built-in iPhone <strong>Shortcuts</strong> app:
            </p>
            <ol className="list-decimal pl-4 space-y-0.5 text-sky-200/85">
              <li>Open iPhone <strong>Shortcuts → +</strong> → add <strong>Find Health Samples</strong> (Weight, Steps, Sleep).</li>
              <li>Add <strong>Open URLs</strong> pointing to:</li>
            </ol>
            <code className="block rounded-lg bg-zinc-950/70 px-2.5 py-1.5 font-mono text-[10px] text-emerald-300 break-all">
              {shortcutTemplate}
            </code>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-zinc-800">
            <button
              type="button"
              onClick={onExportBackup}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 font-medium text-zinc-300 hover:bg-zinc-800"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export JSON Backup</span>
            </button>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 font-semibold text-zinc-950 hover:bg-emerald-400"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'Saving…' : 'Save Targets'}</span>
            </button>
          </div>

          {/* Start Fresh Reset (Strictly Isolated to LiveLikeAMonk life_* Tables) */}
          {onResetAllData && (
            <div className="rounded-xl border border-rose-500/25 bg-rose-500/5 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-rose-300">Start Fresh (Reset LiveLikeAMonk)</div>
                  <div className="text-[11px] text-zinc-400">
                    Clears only your LiveLikeAMonk logs &amp; templates (never touches Personal Finance).
                  </div>
                </div>
                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 text-[11px] font-medium text-rose-300 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Clear Data</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="rounded-lg border border-zinc-700 px-2.5 py-1 text-[11px] text-zinc-300"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={resetting}
                      onClick={handleConfirmReset}
                      className="rounded-lg bg-rose-500 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-400 disabled:opacity-50"
                    >
                      {resetting ? 'Clearing…' : 'Confirm Clear'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
