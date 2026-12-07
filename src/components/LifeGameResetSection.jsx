import { useEffect, useState } from 'react';
import {
  Bell,
  ChevronDown,
  ChevronUp,
  Compass,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { AUTOPILOT_INTERRUPTS } from '../lib/nativeReminders';

const DEFAULT_GAME = {
  vision: '',
  anti_vision: '',
  identity_statement: '',
  internal_enemy: '',
  one_year_goal: '',
  one_month_project: '',
  daily_levers: [],
  constraints: '',
};

const DEFAULT_PROTOCOL = {
  // Part 1: Morning Excavation
  tolerated_dissatisfaction: '',
  three_complaints: '',
  behavior_reveals_want: '',
  unbearable_truth: '',
  anti_vision_5y: '',
  anti_vision_10y_cost: '',
  identity_to_release: '',
  vision_3y_tuesday: '',
  identity_new: '',
  one_week_action: '',
  // Part 2: Daytime Interrupt Reflections
  daytime_notes: '',
  // Part 3: Evening Synthesis
  why_stuck: '',
  internal_enemy: '',
  anti_vision_sentence: '',
  vision_sentence: '',
  one_year_lens: '',
  one_month_lens: '',
  daily_levers_text: '',
  constraints_text: '',
  completed_at: null,
};

export default function LifeGameResetSection({
  profile,
  onSaveProfile,
  onOpenReminders,
}) {
  const existingGame =
    profile?.life_game && typeof profile.life_game === 'object' ? profile.life_game : {};
  const existingProtocol =
    profile?.reset_protocol && typeof profile.reset_protocol === 'object'
      ? profile.reset_protocol
      : {};

  const hasSavedGame = Boolean(
    existingGame.vision?.trim() ||
      existingGame.anti_vision?.trim() ||
      (Array.isArray(existingGame.daily_levers) && existingGame.daily_levers.length > 0)
  );

  const [open, setOpen] = useState(!hasSavedGame);
  const [activeView, setActiveView] = useState('board'); // 'board' | 'reset'
  const [editingBoard, setEditingBoard] = useState(!hasSavedGame);
  const [resetPhase, setResetPhase] = useState(1); // 1 | 2 | 3

  const [gameForm, setGameForm] = useState({ ...DEFAULT_GAME, ...existingGame });
  const [newLeverText, setNewLeverText] = useState('');
  const [protocolForm, setProtocolForm] = useState({ ...DEFAULT_PROTOCOL, ...existingProtocol });
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    setGameForm({
      ...DEFAULT_GAME,
      ...existingGame,
      daily_levers: Array.isArray(existingGame.daily_levers)
        ? existingGame.daily_levers
        : [],
    });
    setProtocolForm({ ...DEFAULT_PROTOCOL, ...existingProtocol });
  }, [profile]);

  const leversList = Array.isArray(gameForm.daily_levers)
    ? gameForm.daily_levers.filter(Boolean)
    : [];

  const summaryText = hasSavedGame
    ? [
        existingGame.one_month_project?.trim()
          ? `Boss Fight: ${existingGame.one_month_project.trim()}`
          : '',
        Array.isArray(existingGame.daily_levers) && existingGame.daily_levers.length > 0
          ? `${existingGame.daily_levers.length} daily lever${existingGame.daily_levers.length > 1 ? 's' : ''}`
          : '',
        existingProtocol.completed_at ? '1-Day Reset saved' : '',
      ]
        .filter(Boolean)
        .join(' · ') || 'Your 6-Part Life Game & Identity Shift'
    : '6-Part Life Game Board + Guided 1-Day Reset Protocol';

  const handleAddLever = () => {
    const clean = newLeverText.trim();
    if (!clean || leversList.length >= 4) return;
    setGameForm((g) => ({
      ...g,
      daily_levers: [...leversList, clean],
    }));
    setNewLeverText('');
  };

  const handleSaveBoard = async (e) => {
    e.preventDefault();
    if (!onSaveProfile) return;
    setSaving(true);
    setSavedNotice('');
    try {
      const cleanedGame = {
        vision: gameForm.vision.trim(),
        anti_vision: gameForm.anti_vision.trim(),
        identity_statement: gameForm.identity_statement.trim(),
        internal_enemy: gameForm.internal_enemy.trim(),
        one_year_goal: gameForm.one_year_goal.trim(),
        one_month_project: gameForm.one_month_project.trim(),
        daily_levers: leversList.slice(0, 4),
        constraints: gameForm.constraints.trim(),
      };
      await onSaveProfile({
        life_game: cleanedGame,
        ...(cleanedGame.vision ? { north_star: cleanedGame.vision } : {}),
      });
      setEditingBoard(false);
      setSavedNotice('Life Game saved.');
      setTimeout(() => setSavedNotice(''), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveProtocol = async (launchBoard = false) => {
    if (!onSaveProfile) return;
    setSaving(true);
    setSavedNotice('');
    try {
      const nextProtocol = {
        ...protocolForm,
        ...(launchBoard ? { completed_at: new Date().toISOString() } : {}),
      };

      const patch = { reset_protocol: nextProtocol };
      if (launchBoard) {
        const parsedLevers = protocolForm.daily_levers_text
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean)
          .slice(0, 4);

        const distilledGame = {
          vision:
            protocolForm.vision_sentence.trim() ||
            gameForm.vision.trim(),
          anti_vision:
            protocolForm.anti_vision_sentence.trim() ||
            gameForm.anti_vision.trim(),
          identity_statement:
            protocolForm.identity_new.trim() ||
            gameForm.identity_statement.trim(),
          internal_enemy:
            protocolForm.internal_enemy.trim() ||
            gameForm.internal_enemy.trim(),
          one_year_goal:
            protocolForm.one_year_lens.trim() ||
            gameForm.one_year_goal.trim(),
          one_month_project:
            protocolForm.one_month_lens.trim() ||
            gameForm.one_month_project.trim(),
          daily_levers: parsedLevers.length > 0 ? parsedLevers : leversList,
          constraints:
            protocolForm.constraints_text.trim() ||
            gameForm.constraints.trim(),
        };
        patch.life_game = distilledGame;
        if (distilledGame.vision) patch.north_star = distilledGame.vision;
      }

      await onSaveProfile(patch);
      if (launchBoard) {
        setActiveView('board');
        setEditingBoard(false);
        setSavedNotice('1-Day Reset distilled into your Life Game!');
      } else {
        setSavedNotice('Reset progress saved.');
      }
      setTimeout(() => setSavedNotice(''), 3500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-2xl border border-zinc-800/75 bg-zinc-950/80 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-zinc-900/40 transition"
      >
        <div className="flex-1 min-w-0">
          <div className="text-xs sm:text-sm font-semibold text-zinc-100 flex items-center gap-2">
            <Compass className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>Life Game &amp; 1-Day Reset Protocol</span>
          </div>
          <div className="text-[11px] text-zinc-500 truncate mt-0.5">{summaryText}</div>
        </div>
        {open ? (
          <ChevronUp className="h-4 w-4 text-zinc-400 shrink-0" />
        ) : (
          <ChevronDown className="h-4 w-4 text-zinc-400 shrink-0" />
        )}
      </button>

      {open && (
        <div className="px-4 pb-5 pt-3 border-t border-zinc-800/70 space-y-4">
          {/* Sub-navigation + Saved Toast */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveView('board')}
                className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                  activeView === 'board'
                    ? 'bg-emerald-500 text-zinc-950 font-semibold'
                    : 'border border-zinc-800/70 bg-zinc-900/60 text-zinc-300 hover:bg-zinc-800'
                }`}
              >
                6-Part Life Game
              </button>
              <button
                type="button"
                onClick={() => setActiveView('reset')}
                className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                  activeView === 'reset'
                    ? 'bg-emerald-500 text-zinc-950 font-semibold'
                    : 'border border-zinc-800/70 bg-zinc-900/60 text-zinc-300 hover:bg-zinc-800'
                }`}
              >
                1-Day Reset Protocol
              </button>
            </div>

            {savedNotice && (
              <span className="text-xs font-medium text-emerald-400">✓ {savedNotice}</span>
            )}
          </div>

          {/* =============================================================== */}
          {/* VIEW A: 6-PART LIFE GAME BOARD                                  */}
          {/* =============================================================== */}
          {activeView === 'board' && (
            <div>
              {!editingBoard && hasSavedGame ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] text-zinc-400">
                      Turn life into a clear game — vision is how you win; anti-vision is what’s at stake.
                    </p>
                    <button
                      type="button"
                      onClick={() => setEditingBoard(true)}
                      className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-zinc-800/70 bg-zinc-900/60 px-2.5 py-1 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>Edit</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    {gameForm.vision && (
                      <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3.5 space-y-1">
                        <div className="text-[11px] font-semibold text-emerald-300">
                          Vision (How You Win)
                        </div>
                        <p className="text-zinc-200 leading-relaxed">{gameForm.vision}</p>
                      </div>
                    )}
                    {gameForm.anti_vision && (
                      <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 p-3.5 space-y-1">
                        <div className="text-[11px] font-semibold text-rose-300">
                          Anti-Vision (What’s at Stake)
                        </div>
                        <p className="text-zinc-200 leading-relaxed">{gameForm.anti_vision}</p>
                      </div>
                    )}
                    {gameForm.identity_statement && (
                      <div className="rounded-xl border border-zinc-800/70 bg-zinc-900/45 p-3.5 space-y-1">
                        <div className="text-[11px] font-semibold text-sky-400">
                          Identity Shift
                        </div>
                        <p className="text-zinc-200">{gameForm.identity_statement}</p>
                      </div>
                    )}
                    {gameForm.internal_enemy && (
                      <div className="rounded-xl border border-zinc-800/70 bg-zinc-900/45 p-3.5 space-y-1">
                        <div className="text-[11px] font-semibold text-amber-400">
                          Internal Enemy (Pattern to Break)
                        </div>
                        <p className="text-zinc-200">{gameForm.internal_enemy}</p>
                      </div>
                    )}
                    {gameForm.one_year_goal && (
                      <div className="rounded-xl border border-zinc-800/70 bg-zinc-900/45 p-3.5 space-y-1">
                        <div className="text-[11px] font-semibold text-zinc-400">
                          1-Year Mission
                        </div>
                        <p className="text-zinc-200">{gameForm.one_year_goal}</p>
                      </div>
                    )}
                    {gameForm.one_month_project && (
                      <div className="rounded-xl border border-zinc-800/70 bg-zinc-900/45 p-3.5 space-y-1">
                        <div className="text-[11px] font-semibold text-violet-400">
                          1-Month Boss Fight
                        </div>
                        <p className="text-zinc-200">{gameForm.one_month_project}</p>
                      </div>
                    )}
                  </div>

                  {(leversList.length > 0 || gameForm.constraints) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      {leversList.length > 0 && (
                        <div className="rounded-xl border border-zinc-800/70 bg-zinc-900/45 p-3.5 space-y-1.5">
                          <div className="text-[11px] font-semibold text-emerald-400">
                            Daily Levers (Quests)
                          </div>
                          <ul className="list-disc pl-4 space-y-1 text-zinc-200">
                            {leversList.map((l) => (
                              <li key={l}>{l}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {gameForm.constraints && (
                        <div className="rounded-xl border border-zinc-800/70 bg-zinc-900/45 p-3.5 space-y-1">
                          <div className="text-[11px] font-semibold text-zinc-400">
                            Constraints (Non-Negotiable Rules)
                          </div>
                          <p className="text-zinc-200 leading-relaxed">{gameForm.constraints}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <form onSubmit={handleSaveBoard} className="space-y-3 text-xs">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-zinc-300 font-medium mb-1">
                        Vision (1 sentence — how you win)
                      </label>
                      <textarea
                        rows={2}
                        value={gameForm.vision}
                        onChange={(e) => setGameForm({ ...gameForm, vision: e.target.value })}
                        placeholder="e.g. Strong, energized, deeply present at work and at home every day."
                        className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-zinc-300 font-medium mb-1">
                        Anti-Vision (1 sentence — what you refuse to let life become)
                      </label>
                      <textarea
                        rows={2}
                        value={gameForm.anti_vision}
                        onChange={(e) =>
                          setGameForm({ ...gameForm, anti_vision: e.target.value })
                        }
                        placeholder="e.g. Wasting mornings glued to screens, feeling drained, and trading aliveness for autopilot."
                        className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-zinc-400 mb-1">
                        Identity Statement (“I am the type of person who…”)
                      </label>
                      <input
                        type="text"
                        value={gameForm.identity_statement}
                        onChange={(e) =>
                          setGameForm({ ...gameForm, identity_statement: e.target.value })
                        }
                        placeholder="I am the type of person who protects my mornings and acts with calm intent."
                        className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-zinc-400 mb-1">
                        Internal Enemy (Pattern to outgrow)
                      </label>
                      <input
                        type="text"
                        value={gameForm.internal_enemy}
                        onChange={(e) =>
                          setGameForm({ ...gameForm, internal_enemy: e.target.value })
                        }
                        placeholder="e.g. Seeking instant stimulation / market noise when avoiding deep work"
                        className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-zinc-400 mb-1">1-Year Mission (Concrete lens)</label>
                      <input
                        type="text"
                        value={gameForm.one_year_goal}
                        onChange={(e) =>
                          setGameForm({ ...gameForm, one_year_goal: e.target.value })
                        }
                        placeholder="e.g. Lean, energetic, consistent 4x/wk training & calm focused mornings"
                        className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-zinc-400 mb-1">1-Month Boss Fight</label>
                      <input
                        type="text"
                        value={gameForm.one_month_project}
                        onChange={(e) =>
                          setGameForm({ ...gameForm, one_month_project: e.target.value })
                        }
                        placeholder="e.g. 21 phone-free mornings & zero market checking before deep work"
                        className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
                      />
                    </div>
                  </div>

                  {/* Daily Levers Builder (2-3 Quests shown on TodayHub) */}
                  <div className="rounded-xl border border-zinc-800/70 bg-zinc-900/45 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="font-medium text-zinc-200">
                        Daily Levers (2–3 Quests shown on Today screen, max 4)
                      </label>
                      <span className="text-[11px] text-zinc-500">{leversList.length}/4</span>
                    </div>
                    {leversList.length > 0 && (
                      <div className="space-y-1.5">
                        {leversList.map((lever, idx) => (
                          <div
                            key={`${lever}-${idx}`}
                            className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800/70 bg-zinc-950/60 px-3 py-1.5"
                          >
                            <span className="text-zinc-200 min-w-0 flex-1">{lever}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setGameForm((g) => ({
                                  ...g,
                                  daily_levers: leversList.filter((_, i) => i !== idx),
                                }))
                              }
                              className="text-zinc-500 hover:text-rose-400 shrink-0"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    {leversList.length < 4 && (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={newLeverText}
                          onChange={(e) => setNewLeverText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddLever();
                            }
                          }}
                          placeholder="e.g. 90m focused work before opening markets"
                          className="flex-1 min-w-0 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-zinc-100"
                        />
                        <button
                          type="button"
                          onClick={handleAddLever}
                          className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-zinc-200 hover:bg-zinc-700"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Add</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-zinc-400 mb-1">
                      Constraints (Rules you won’t sacrifice)
                    </label>
                    <input
                      type="text"
                      value={gameForm.constraints}
                      onChange={(e) => setGameForm({ ...gameForm, constraints: e.target.value })}
                      placeholder="e.g. No phone in bed · Screens off 10:30 PM · Never miss twice"
                      className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    {hasSavedGame && (
                      <button
                        type="button"
                        onClick={() => setEditingBoard(false)}
                        className="rounded-xl border border-zinc-800 px-3 py-2 text-xs text-zinc-400"
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>{saving ? 'Saving…' : 'Save Life Game'}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* =============================================================== */}
          {/* VIEW B: GUIDED 1-DAY RESET PROTOCOL (3 PHASES)                  */}
          {/* =============================================================== */}
          {activeView === 'reset' && (
            <div className="space-y-4 text-xs">
              <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-2.5 text-[11px] text-amber-200 leading-relaxed">
                <strong>Recommended:</strong> Sit with pen &amp; paper for 15–30 minutes without AI
                first — then capture your sharpest answers here so LiveLikeAMonk keeps them alive every day.
              </div>

              {/* 3-Phase Switcher */}
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 1, title: '1. Morning', sub: 'Excavation' },
                  { id: 2, title: '2. Daytime', sub: 'Interrupts' },
                  { id: 3, title: '3. Evening', sub: 'Synthesis' },
                ].map((ph) => (
                  <button
                    key={ph.id}
                    type="button"
                    onClick={() => setResetPhase(ph.id)}
                    className={`rounded-xl border px-2.5 py-2 text-left transition ${
                      resetPhase === ph.id
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'border-zinc-800/70 bg-zinc-900/50 text-zinc-400 hover:bg-zinc-900'
                    }`}
                  >
                    <div className="font-semibold">{ph.title}</div>
                    <div className="text-[10px] opacity-80">{ph.sub}</div>
                  </button>
                ))}
              </div>

              {resetPhase === 1 && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-zinc-300 font-medium mb-1">
                      What dull, persistent dissatisfaction have you learned to tolerate?
                    </label>
                    <textarea
                      rows={2}
                      value={protocolForm.tolerated_dissatisfaction}
                      onChange={(e) =>
                        setProtocolForm({
                          ...protocolForm,
                          tolerated_dissatisfaction: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-300 font-medium mb-1">
                      What 3 complaints do you repeat most — and what does your behavior reveal you actually want?
                    </label>
                    <textarea
                      rows={2}
                      value={protocolForm.three_complaints}
                      onChange={(e) =>
                        setProtocolForm({ ...protocolForm, three_complaints: e.target.value })
                      }
                      placeholder="Complaints + the hidden safety/comfort goal behind them…"
                      className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-300 font-medium mb-1">
                      What truth about your current life would be hardest to admit to someone you respect?
                    </label>
                    <textarea
                      rows={2}
                      value={protocolForm.unbearable_truth}
                      onChange={(e) =>
                        setProtocolForm({ ...protocolForm, unbearable_truth: e.target.value })
                      }
                      className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-rose-300 font-medium mb-1">
                        Anti-Vision (5 Years Unchanged): Describe an average Tuesday
                      </label>
                      <textarea
                        rows={3}
                        value={protocolForm.anti_vision_5y}
                        onChange={(e) =>
                          setProtocolForm({ ...protocolForm, anti_vision_5y: e.target.value })
                        }
                        placeholder="Waking up, body energy, work hours, 10pm feeling…"
                        className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-emerald-300 font-medium mb-1">
                        Vision MVP (3 Years Ahead): Your ideal Tuesday if you snapped your fingers
                      </label>
                      <textarea
                        rows={3}
                        value={protocolForm.vision_3y_tuesday}
                        onChange={(e) =>
                          setProtocolForm({ ...protocolForm, vision_3y_tuesday: e.target.value })
                        }
                        placeholder="Ignore realism — what life genuinely pulls you forward?"
                        className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-zinc-300 font-medium mb-1">
                        Old identity to release (“I am the type of person who…”)
                      </label>
                      <input
                        type="text"
                        value={protocolForm.identity_to_release}
                        onChange={(e) =>
                          setProtocolForm({
                            ...protocolForm,
                            identity_to_release: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-zinc-300 font-medium mb-1">
                        New identity statement (“I am the type of person who…”)
                      </label>
                      <input
                        type="text"
                        value={protocolForm.identity_new}
                        onChange={(e) =>
                          setProtocolForm({ ...protocolForm, identity_new: e.target.value })
                        }
                        className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
                      />
                    </div>
                  </div>
                </div>
              )}

              {resetPhase === 2 && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800/70 bg-zinc-900/45 p-3">
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-zinc-200">
                        Break Autopilot Throughout the Day
                      </div>
                      <p className="text-[11px] text-zinc-400">
                        Get these 6 pattern-breaking prompts automatically on your iPhone.
                      </p>
                    </div>
                    {onOpenReminders && (
                      <button
                        type="button"
                        onClick={onOpenReminders}
                        className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
                      >
                        <Bell className="h-3.5 w-3.5" />
                        <span>Enable iPhone Alerts</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    {AUTOPILOT_INTERRUPTS.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-start gap-2.5 rounded-xl border border-zinc-800/60 bg-zinc-900/35 px-3 py-2"
                      >
                        <span className="font-mono text-[11px] font-semibold text-emerald-400 shrink-0 mt-0.5">
                          {item.timeLabel}
                        </span>
                        <span className="text-zinc-200 leading-snug">{item.body}</span>
                      </div>
                    ))}
                  </div>

                  <div>
                    <label className="block text-zinc-300 font-medium mb-1">
                      Daytime Contemplation Notes (Where did you trade aliveness for safety?)
                    </label>
                    <textarea
                      rows={3}
                      value={protocolForm.daytime_notes}
                      onChange={(e) =>
                        setProtocolForm({ ...protocolForm, daytime_notes: e.target.value })
                      }
                      placeholder="Jot down patterns noticed at 11am, 3pm, or evening…"
                      className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
                    />
                  </div>
                </div>
              )}

              {resetPhase === 3 && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-zinc-300 font-medium mb-1">
                        Why have you really been stuck?
                      </label>
                      <textarea
                        rows={2}
                        value={protocolForm.why_stuck}
                        onChange={(e) =>
                          setProtocolForm({ ...protocolForm, why_stuck: e.target.value })
                        }
                        className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-amber-300 font-medium mb-1">
                        Name your internal enemy (the pattern running the show)
                      </label>
                      <textarea
                        rows={2}
                        value={protocolForm.internal_enemy}
                        onChange={(e) =>
                          setProtocolForm({ ...protocolForm, internal_enemy: e.target.value })
                        }
                        className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-rose-300 font-medium mb-1">
                        Compressed Anti-Vision (1 sentence you refuse to allow)
                      </label>
                      <textarea
                        rows={2}
                        value={protocolForm.anti_vision_sentence}
                        onChange={(e) =>
                          setProtocolForm({
                            ...protocolForm,
                            anti_vision_sentence: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-emerald-300 font-medium mb-1">
                        Compressed Vision MVP (1 sentence you are building toward)
                      </label>
                      <textarea
                        rows={2}
                        value={protocolForm.vision_sentence}
                        onChange={(e) =>
                          setProtocolForm({ ...protocolForm, vision_sentence: e.target.value })
                        }
                        className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-zinc-300 font-medium mb-1">
                        1-Year Lens (What must be true in 1 year?)
                      </label>
                      <input
                        type="text"
                        value={protocolForm.one_year_lens}
                        onChange={(e) =>
                          setProtocolForm({ ...protocolForm, one_year_lens: e.target.value })
                        }
                        className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-zinc-300 font-medium mb-1">
                        1-Month Boss Fight (What makes the 1-year lens possible?)
                      </label>
                      <input
                        type="text"
                        value={protocolForm.one_month_lens}
                        onChange={(e) =>
                          setProtocolForm({ ...protocolForm, one_month_lens: e.target.value })
                        }
                        className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-zinc-300 font-medium mb-1">
                      2–3 Daily Levers for Tomorrow (one per line — synced to Today screen)
                    </label>
                    <textarea
                      rows={3}
                      value={protocolForm.daily_levers_text}
                      onChange={(e) =>
                        setProtocolForm({ ...protocolForm, daily_levers_text: e.target.value })
                      }
                      placeholder={"Phone-free first 30 mins + sunlight\n90m deep work block before opening markets\n20m+ workout or walk without headphones"}
                      className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
                    />
                  </div>

                  <div>
                    <label className="block text-zinc-300 font-medium mb-1">
                      Non-Negotiable Constraints
                    </label>
                    <input
                      type="text"
                      value={protocolForm.constraints_text}
                      onChange={(e) =>
                        setProtocolForm({ ...protocolForm, constraints_text: e.target.value })
                      }
                      placeholder="No screens in bed · Never miss twice"
                      className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100"
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-800/60">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveProtocol(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800/70 bg-zinc-900/60 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{saving ? 'Saving…' : 'Save Progress'}</span>
                </button>

                {resetPhase < 3 ? (
                  <button
                    type="button"
                    onClick={() => setResetPhase((p) => Math.min(3, p + 1))}
                    className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
                  >
                    Next Phase →
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveProtocol(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{saving ? 'Saving…' : 'Save & Launch Life Game'}</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
