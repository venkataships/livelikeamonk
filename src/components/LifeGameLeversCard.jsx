import { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  ShieldAlert,
  Sparkles,
  Target,
} from 'lucide-react';
import { triggerLightHaptic } from '../lib/nativeReminders';

export default function LifeGameLeversCard({
  lifeGame,
  completedLevers,
  saving,
  onToggleLever,
  onOpenLifeGame,
}) {
  const [showCompass, setShowCompass] = useState(false);

  const game = lifeGame && typeof lifeGame === 'object' ? lifeGame : {};
  const dailyLevers = Array.isArray(game.daily_levers)
    ? game.daily_levers.map((x) => String(x || '').trim()).filter(Boolean)
    : [];
  const hasVision = Boolean(game.vision?.trim() || game.anti_vision?.trim());
  const completedSet = new Set(Array.isArray(completedLevers) ? completedLevers : []);

  if (dailyLevers.length === 0 && !hasVision) {
    return (
      <section className="rounded-2xl border border-zinc-800/60 bg-zinc-950/75 px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <Compass className="h-4 w-4 text-emerald-400 shrink-0" />
          <p className="text-xs text-zinc-400 leading-snug">
            Define your <strong className="text-zinc-200">6-Part Life Game</strong> &amp; 2–3 Daily Levers (or run the 1-Day Reset)
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenLifeGame}
          className="shrink-0 rounded-xl border border-zinc-800/70 bg-zinc-900/60 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-zinc-800 transition"
        >
          Set Up →
        </button>
      </section>
    );
  }

  const doneCount = dailyLevers.filter((l) => completedSet.has(l)).length;
  const allDone = dailyLevers.length > 0 && doneCount === dailyLevers.length;

  return (
    <section className="rounded-2xl border border-zinc-800/60 bg-zinc-950/75 p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-zinc-100 flex items-center gap-1.5">
              <Target className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              <span>Daily Levers (Quests)</span>
            </span>
            {dailyLevers.length > 0 && (
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                  allDone
                    ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                    : 'border-zinc-800/70 bg-zinc-900/60 text-zinc-400'
                }`}
              >
                {doneCount}/{dailyLevers.length} done
              </span>
            )}
          </div>
          {game.one_month_project?.trim() && (
            <p className="text-[11px] text-zinc-500 mt-0.5 leading-snug">
              1-Mo Boss Fight: {game.one_month_project.trim()}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenLifeGame}
          className="shrink-0 text-[11px] font-medium text-zinc-400 hover:text-emerald-400 transition"
        >
          Life Game →
        </button>
      </div>

      {dailyLevers.length > 0 && (
        <div className="space-y-1.5">
          {dailyLevers.map((lever) => {
            const done = completedSet.has(lever);
            return (
              <button
                key={lever}
                type="button"
                disabled={saving}
                onClick={() => {
                  triggerLightHaptic();
                  onToggleLever(lever);
                }}
                className={`w-full flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs transition ${
                  done
                    ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-200'
                    : 'border-zinc-800/60 bg-zinc-900/45 text-zinc-200 hover:bg-zinc-900/80'
                }`}
              >
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                    done
                      ? 'border-emerald-400 bg-emerald-500 text-zinc-950'
                      : 'border-zinc-600 bg-transparent'
                  }`}
                >
                  {done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                </span>
                <span className={`min-w-0 flex-1 leading-snug ${done ? 'line-through opacity-80' : ''}`}>
                  {lever}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {(hasVision || game.constraints?.trim()) && (
        <div className="pt-0.5">
          <button
            type="button"
            onClick={() => setShowCompass((v) => !v)}
            className="inline-flex items-center gap-1 text-[11px] text-zinc-500 hover:text-zinc-300 transition"
          >
            {showCompass ? (
              <>
                <ChevronUp className="h-3 w-3" />
                <span>Hide Vision &amp; Stakes</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3 w-3" />
                <span>View Vision &amp; Anti-Vision</span>
              </>
            )}
          </button>

          {showCompass && (
            <div className="mt-2 rounded-xl border border-zinc-800/60 bg-zinc-900/45 p-3 space-y-2 text-[11px]">
              {game.vision?.trim() && (
                <div className="flex items-start gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <span className="font-semibold text-emerald-300">How You Win: </span>
                    <span className="text-zinc-300">{game.vision}</span>
                  </div>
                </div>
              )}
              {game.anti_vision?.trim() && (
                <div className="flex items-start gap-2">
                  <ShieldAlert className="h-3.5 w-3.5 text-rose-400 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <span className="font-semibold text-rose-300">What’s at Stake: </span>
                    <span className="text-zinc-300">{game.anti_vision}</span>
                  </div>
                </div>
              )}
              {game.constraints?.trim() && (
                <div className="text-zinc-400">
                  <strong className="text-zinc-300">Non-Negotiables: </strong>
                  {game.constraints}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
