import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { triggerLightHaptic } from '../lib/nativeReminders';

function getCurrentLocalTimeHHMM() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export default function QuickLifeDumpCard({
  supabase,
  todayStr,
  todayCheckin,
  workedOutToday,
  todayMeals,
  todayProteinG,
  lifeGame,
  completedLevers,
  onApplyQuickLog,
}) {
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [appliedItems, setAppliedItems] = useState([]);
  const [warmReply, setWarmReply] = useState('');
  const [followUps, setFollowUps] = useState([]);
  const [threadHistory, setThreadHistory] = useState([]);

  const hasActiveResult =
    Boolean(warmReply) || appliedItems.length > 0 || followUps.length > 0;

  const currentStateSnapshot = useMemo(
    () => ({
      wake_time: todayCheckin?.wake_time || null,
      morning_phone_minutes: todayCheckin?.morning_phone_minutes ?? null,
      sunlight_done: Boolean(todayCheckin?.sunlight_done),
      sleep_hours: todayCheckin?.sleep_hours ?? null,
      energy_level: todayCheckin?.energy_level ?? null,
      mood_score: todayCheckin?.mood_score ?? null,
      water_oz: Number(todayCheckin?.water_oz || 0),
      steps: Number(todayCheckin?.steps || 0),
      screen_time_minutes: todayCheckin?.screen_time_minutes ?? null,
      gratitude_logged: Boolean(todayCheckin?.gratitude_note?.trim()),
      win_logged: Boolean(todayCheckin?.win_of_day?.trim()),
      worked_out_today: Boolean(workedOutToday),
      meals_logged_today: (todayMeals || []).map((m) => m.description).slice(0, 6),
      protein_g_today: Number(todayProteinG || 0),
      dopamine_habits_count: Array.isArray(todayCheckin?.dopamine_habits)
        ? todayCheckin.dopamine_habits.length
        : 0,
      daily_levers: Array.isArray(lifeGame?.daily_levers) ? lifeGame.daily_levers : [],
      completed_levers: Array.isArray(completedLevers) ? completedLevers : [],
    }),
    [todayCheckin, workedOutToday, todayMeals, todayProteinG, lifeGame, completedLevers]
  );

  const submitNote = async (noteText, isFollowUpChip = false) => {
    const clean = String(noteText || '').trim();
    if (!clean || submitting || !supabase) return;

    setSubmitting(true);
    setErrorMsg('');
    if (isFollowUpChip) {
      triggerLightHaptic();
    }

    try {
      const localTime = getCurrentLocalTimeHHMM();
      const { data, error } = await supabase.functions.invoke('life-coach', {
        body: {
          action: 'quick_log',
          text: clean,
          localDate: todayStr,
          localTime,
          currentState: currentStateSnapshot,
          conversationHistory: threadHistory,
        },
      });

      if (error) throw error;
      if (!data?.ok || !data?.parsed) {
        throw new Error(data?.error || 'Could not parse your update right now.');
      }

      const parsed = data.parsed;
      const newlyApplied = await onApplyQuickLog(parsed, localTime);
      triggerLightHaptic();

      setAppliedItems((prev) => {
        const merged = [...prev];
        for (const item of newlyApplied) {
          if (!merged.includes(item)) merged.push(item);
        }
        return merged;
      });
      setWarmReply(parsed.warm_reply || 'Updated your day.');

      const nextFollowUps = Array.isArray(parsed.follow_up_questions)
        ? parsed.follow_up_questions
        : [];
      setFollowUps(nextFollowUps);

      const assistantSummary = [
        parsed.warm_reply || '',
        ...nextFollowUps.map((q) => q.question),
      ]
        .filter(Boolean)
        .join(' ');

      setThreadHistory((prev) =>
        [
          ...prev,
          { role: 'user', text: clean },
          ...(assistantSummary ? [{ role: 'assistant', text: assistantSummary }] : []),
        ].slice(-6)
      );

      if (!isFollowUpChip) {
        setText('');
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Could not log note right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitForm = async (e) => {
    e.preventDefault();
    await submitNote(text, false);
  };

  const handleClearSession = () => {
    setWarmReply('');
    setAppliedItems([]);
    setFollowUps([]);
    setThreadHistory([]);
    setErrorMsg('');
  };

  return (
    <section className="rounded-2xl border border-emerald-500/25 bg-zinc-950/90 p-3.5 sm:p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-100">
            <Sparkles className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
            <span>Quick Life Dump</span>
          </div>
          <p className="text-[11px] text-zinc-500 mt-0.5 leading-snug">
            Type or dictate anything — auto-fills your day &amp; asks quick follow-ups
          </p>
        </div>

        {hasActiveResult && (
          <button
            type="button"
            onClick={handleClearSession}
            className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-zinc-800/70 bg-zinc-900/60 px-2 py-1 text-[11px] text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 transition"
          >
            <X className="h-3 w-3" />
            <span>Done</span>
          </button>
        )}
      </div>

      <form onSubmit={handleSubmitForm} className="space-y-2">
        <div className="flex flex-col sm:flex-row gap-2">
          <textarea
            rows={2}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                submitNote(text, false);
              }
            }}
            placeholder={
              hasActiveResult
                ? 'Reply to follow-up or add anything else…'
                : "How are you feeling, what did you eat, or do? (e.g. 'Woke up 7:15, got sun, ate 3 eggs & yogurt, walked 20m, feeling calm')"
            }
            className="flex-1 min-w-0 w-full rounded-xl border border-zinc-800/80 bg-zinc-900/50 px-3 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:border-emerald-500/60 focus:outline-none resize-none"
          />
          <button
            type="submit"
            disabled={submitting || !text.trim()}
            className="shrink-0 sm:self-end inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50 transition"
          >
            {submitting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Logging…</span>
              </>
            ) : (
              <>
                <Send className="h-3.5 w-3.5" />
                <span>Log with AI</span>
              </>
            )}
          </button>
        </div>
      </form>

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {errorMsg}
        </div>
      )}

      {hasActiveResult && (
        <div className="rounded-xl border border-zinc-800/70 bg-zinc-900/45 p-3 space-y-2.5">
          {warmReply && (
            <p className="text-xs text-zinc-200 leading-relaxed">{warmReply}</p>
          )}

          {appliedItems.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {appliedItems.map((item) => (
                <span
                  key={item}
                  className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300"
                >
                  <CheckCircle2 className="h-3 w-3 shrink-0" />
                  <span>{item}</span>
                </span>
              ))}
            </div>
          )}

          {followUps.length > 0 && (
            <div className="pt-2 border-t border-zinc-800/60 space-y-2.5">
              {followUps.map((q) => (
                <div key={q.question} className="space-y-1.5">
                  <div className="text-xs font-medium text-zinc-300">{q.question}</div>
                  {q.quick_replies?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {q.quick_replies.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          disabled={submitting}
                          onClick={() => {
                            if (chip.toLowerCase() === 'skip') {
                              setFollowUps((prev) =>
                                prev.filter((item) => item.question !== q.question)
                              );
                              return;
                            }
                            submitNote(`${q.question} -> ${chip}`, true);
                          }}
                          className="rounded-full border border-zinc-800/70 bg-zinc-900/60 px-2.5 py-1 text-[11px] font-medium text-zinc-200 hover:bg-zinc-800 transition disabled:opacity-50"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
