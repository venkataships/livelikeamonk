import { useState } from 'react';
import {
  HeartHandshake,
  Sparkles,
  Plus,
  CheckCircle2,
  Trash2,
  Star,
} from 'lucide-react';
import { formatShortDate } from '../lib/lifeAnalytics';

const BUCKET_META = {
  '5_min': {
    title: '5-Minute Sparks',
    subtitle: 'Instant mood resets between meetings or when urge-surfing',
    badge: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  },
  '30_min': {
    title: '30-Minute Flow',
    subtitle: 'Evening hobbies & creative rituals instead of passive scrolling',
    badge: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
  },
  weekend: {
    title: 'Weekend Adventures',
    subtitle: 'Deeper joy, nature, friendships & exploration',
    badge: 'border-fuchsia-500/30 bg-fuchsia-500/10 text-fuchsia-300',
  },
};

const CATEGORY_LABELS = {
  movement_outdoors: 'Outdoors & Play',
  creative: 'Creative & Music',
  culinary: 'Culinary & Tea/Coffee',
  reading_learning: 'Reading & Curiosity',
  social: 'Friends & Connection',
  restorative: 'Restorative Calm',
};

export default function JoyHobbiesTab({
  todayStr,
  hobbies,
  joyLogs,
  onAddHobby,
  onDeleteHobby,
  onLogJoySession,
  onDeleteJoyLog,
  onAskCoach,
}) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('creative');
  const [timeBucket, setTimeBucket] = useState('30_min');
  const [joySpark, setJoySpark] = useState('');

  const [freeformJoy, setFreeformJoy] = useState('');
  const [freeformMin, setFreeformMin] = useState(30);

  const handleAddHobby = async (e) => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    await onAddHobby({
      title: clean,
      category,
      time_bucket: timeBucket,
      joy_spark: joySpark.trim(),
      is_active: true,
    });
    setTitle('');
    setJoySpark('');
  };

  const handleQuickEnjoy = async (hobby) => {
    const defaultMin =
      hobby.time_bucket === '5_min' ? 10 : hobby.time_bucket === '30_min' ? 30 : 90;
    await onLogJoySession({
      hobby,
      log_date: todayStr,
      activity: hobby.title,
      duration_minutes: defaultMin,
      joy_rating: 5,
      note: '',
    });
  };

  const handleFreeformJoy = async (e) => {
    e.preventDefault();
    const clean = freeformJoy.trim();
    if (!clean) return;
    await onLogJoySession({
      hobby: null,
      log_date: todayStr,
      activity: clean,
      duration_minutes: Math.max(5, Number(freeformMin || 20)),
      joy_rating: 5,
      note: '',
    });
    setFreeformJoy('');
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-fuchsia-500/30 bg-fuchsia-500/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-fuchsia-200 font-semibold text-sm">
            <HeartHandshake className="h-4 w-4 text-fuchsia-400" />
            <span>Your Personal Joy & Hobby Menu</span>
          </div>
          <p className="text-xs text-zinc-300 max-w-2xl">
            Discipline isn’t punishment—fitness, tidy spaces, and good food exist to fuel a joyful
            life. Keep low-friction hobbies ready by time bucket so free time turns into genuine
            aliveness.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            onAskCoach(
              'coach',
              'Suggest 5 fresh, low-friction hobbies or joyful rituals tailored to someone getting back into fitness, loving good food, and wanting restorative screen-free evenings and weekends.'
            )
          }
          className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-fuchsia-400 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-fuchsia-300"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Brainstorm New Hobbies</span>
        </button>
      </div>

      {/* Joy Menu Columns: 5-Min / 30-Min / Weekend */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {Object.entries(BUCKET_META).map(([bucketKey, meta]) => {
          const items = hobbies.filter((h) => h.is_active && h.time_bucket === bucketKey);
          return (
            <div
              key={bucketKey}
              className="rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-5 space-y-3"
            >
              <div>
                <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badge}`}>
                  {meta.title}
                </span>
                <p className="mt-1 text-xs text-zinc-400">{meta.subtitle}</p>
              </div>

              {items.length === 0 ? (
                <p className="text-xs text-zinc-500 pt-2">
                  Add an activity to this time bucket below!
                </p>
              ) : (
                <div className="space-y-2.5 pt-1">
                  {items.map((h) => (
                    <div
                      key={h.id}
                      className="rounded-xl border border-zinc-800/70 bg-zinc-900/45 p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-zinc-100">{h.title}</div>
                          <div className="text-[11px] text-zinc-500">
                            {CATEGORY_LABELS[h.category] || h.category} • {h.sessions_logged || 0}{' '}
                            sessions
                            {h.last_enjoyed_date
                              ? ` • Last ${formatShortDate(h.last_enjoyed_date)}`
                              : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteHobby(h.id)}
                          className="p-1 text-zinc-500 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {h.joy_spark && (
                        <p className="text-[11px] text-zinc-400 italic">“{h.joy_spark}”</p>
                      )}
                      <button
                        type="button"
                        onClick={() => handleQuickEnjoy(h)}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20 transition"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Enjoyed Today</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add to Joy Menu + Recent Joy Moments */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={handleAddHobby}
          className="lg:col-span-6 rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-5 space-y-3"
        >
          <h3 className="text-sm font-semibold text-zinc-100">Add a Hobby or Joy Ritual</h3>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Sketching, Guitar practice, Pickleball, Pour-over coffee ritual…"
            className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <select
              value={timeBucket}
              onChange={(e) => setTimeBucket(e.target.value)}
              className="rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100"
            >
              <option value="5_min">5-Minute Spark</option>
              <option value="30_min">30-Minute Flow</option>
              <option value="weekend">Weekend Adventure</option>
            </select>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100"
            >
              {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <input
            type="text"
            value={joySpark}
            onChange={(e) => setJoySpark(e.target.value)}
            placeholder="Why this energizes you (optional)…"
            className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add to Joy Menu</span>
          </button>
        </form>

        <div className="lg:col-span-6 rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-5 space-y-4">
          <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
            <Star className="h-4 w-4 text-amber-400" />
            <span>Joy Moments Timeline</span>
          </h3>

          <form onSubmit={handleFreeformJoy} className="flex gap-2">
            <input
              type="text"
              value={freeformJoy}
              onChange={(e) => setFreeformJoy(e.target.value)}
              placeholder="Capture a spontaneous joyful moment today…"
              className="flex-1 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-100"
            />
            <input
              type="number"
              min="5"
              max="480"
              value={freeformMin}
              onChange={(e) => setFreeformMin(e.target.value)}
              className="w-16 rounded-xl border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-xs tabular-nums text-zinc-100"
            />
            <button
              type="submit"
              className="rounded-xl bg-fuchsia-400 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-fuchsia-300"
            >
              Log
            </button>
          </form>

          {joyLogs.length === 0 ? (
            <p className="text-xs text-zinc-500">
              Tap <em>Enjoyed Today</em> on any card above or log a spontaneous moment here.
            </p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {joyLogs.slice(0, 12).map((j) => (
                <div
                  key={j.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800/70 bg-zinc-900/40 px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-mono text-[11px] text-zinc-500 mr-2">
                      {formatShortDate(j.log_date)}
                    </span>
                    <span className="font-medium text-zinc-100">{j.activity}</span>
                    <span className="text-zinc-400 ml-2">• {j.duration_minutes}m</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteJoyLog(j.id)}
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
    </div>
  );
}
