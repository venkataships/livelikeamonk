import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  Send,
  Plus,
  Trash2,
  ChefHat,
  Dumbbell,
  Wind,
  Trophy,
  AlertCircle,
  CheckCircle2,
  MessageSquare,
} from 'lucide-react';
import { supabasePublishableKey, supabaseUrl } from '../lib/supabase';

const GEMINI_MODELS = [
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen',
    badge: 'Default • Fast & Credit-Light',
  },
  {
    id: 'gemini-4-neon',
    label: 'Gemini 4 Neon',
    badge: 'Deep Planner • Medium Thinking',
  },
  {
    id: 'gemini-4-argon',
    label: 'Gemini 4 Argon',
    badge: 'Interactive Reasoning',
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash-Lite',
    badge: 'Ultra-Fast • Lowest Cost',
  },
];

const COACH_MODES = [
  { id: 'kitchen', label: '15-Min Kitchen Chef', icon: ChefHat },
  { id: 'workout', label: 'Workout Planner', icon: Dumbbell },
  { id: 'mindfulness', label: 'Urge Surf & Calm', icon: Wind },
  { id: 'coach', label: 'Weekly Monk Coach', icon: Trophy },
];

const QUICK_PROMPTS = [
  {
    mode: 'kitchen',
    title: '15-Min High-Protein Meal from Pantry',
    prompt:
      'Look at my In-Stock pantry items and how much protein I have left today. Suggest 3 tasty, nutrient-rich meals I can cook in 15 minutes with step-by-step instructions and approximate macros.',
  },
  {
    mode: 'workout',
    title: 'Plan My Next Workout + Overload',
    prompt:
      'Review my recent logged workouts, split rotation, and today’s morning readiness (sleep/energy/soreness). Give me a concrete gameplan for today’s workout with exact target sets, reps, and overload cues.',
  },
  {
    mode: 'kitchen',
    title: 'High-Protein Grocery Restock Plan',
    prompt:
      'Audit my pantry (including items marked Running Low or Out) and build a high-leverage weekly grocery list focused on easy 30–40g protein meals, gut fiber, and zero food waste.',
  },
  {
    mode: 'mindfulness',
    title: 'Help Me Surf an Impulse Right Now',
    prompt:
      'I’m feeling strong friction/cravings right now (check my recent HALT triggers and time of day). Walk me through a calm 5-minute Monk reset and give me one easy swap.',
  },
  {
    mode: 'coach',
    title: '7-Day Monk Scorecard & Joy Audit',
    prompt:
      'Review my past 7 days across workouts, protein, chores, impulses, and joy sessions. Highlight what’s working, spot any bottleneck, and suggest 2 energizing priorities for the next 3 days.',
  },
];

function renderInline(text) {
  const parts = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const tok = match[0];
    if (tok.startsWith('**') && tok.endsWith('**')) {
      parts.push(
        <strong key={`b-${key++}`} className="font-semibold text-zinc-100">
          {tok.slice(2, -2)}
        </strong>
      );
    } else {
      parts.push(
        <code
          key={`c-${key++}`}
          className="rounded bg-zinc-800/90 px-1.5 py-0.5 font-mono text-[11px] text-emerald-300"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function FormattedReply({ text }) {
  const lines = String(text || '').split('\n');
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      i += 1;
      continue;
    }

    if (trimmed.startsWith('### ')) {
      blocks.push(
        <h4 key={`h4-${i}`} className="pt-2 text-xs font-bold text-emerald-300">
          {renderInline(trimmed.slice(4))}
        </h4>
      );
      i += 1;
      continue;
    }
    if (trimmed.startsWith('## ') || trimmed.startsWith('# ')) {
      const clean = trimmed.replace(/^#+\s*/, '');
      blocks.push(
        <h3 key={`h3-${i}`} className="pt-2 text-sm font-bold text-zinc-100">
          {renderInline(clean)}
        </h3>
      );
      i += 1;
      continue;
    }

    if (trimmed.startsWith('- ') || trimmed.startsWith('* ') || trimmed.startsWith('• ')) {
      const items = [];
      while (
        i < lines.length &&
        (lines[i].trim().startsWith('- ') ||
          lines[i].trim().startsWith('* ') ||
          lines[i].trim().startsWith('• '))
      ) {
        items.push(lines[i].trim().slice(2));
        i += 1;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="my-1.5 list-disc space-y-1 pl-5 text-zinc-300">
          {items.map((it, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(it)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    if (/^\d+\.\s/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s/, ''));
        i += 1;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="my-1.5 list-decimal space-y-1 pl-5 text-zinc-300">
          {items.map((it, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(it)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    blocks.push(
      <p key={`p-${i}`} className="leading-relaxed text-zinc-300">
        {renderInline(trimmed)}
      </p>
    );
    i += 1;
  }

  return <div className="space-y-1.5 text-xs sm:text-[13px]">{blocks}</div>;
}

export default function CoachTab({
  supabase,
  todayStr,
  initialMode,
  initialPrompt,
  onConsumedPrompt,
}) {
  const [selectedModel, setSelectedModel] = useState('gemini-4-hydrogen');
  const [mode, setMode] = useState(initialMode || 'kitchen');
  const [status, setStatus] = useState({ checking: true, configured: false, error: '' });

  const [threads, setThreads] = useState([]);
  const [activeThreadId, setActiveThreadId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [streamingStatus, setStreamingStatus] = useState('');
  const [chatError, setChatError] = useState('');

  const skipLoadRef = useRef(null);
  const endRef = useRef(null);

  const checkStatus = useCallback(async () => {
    setStatus((s) => ({ ...s, checking: true, error: '' }));
    try {
      const { data, error } = await supabase.functions.invoke('life-coach', {
        body: { action: 'status' },
      });
      if (error) throw error;
      setStatus({
        checking: false,
        configured: Boolean(data?.configured),
        error: '',
      });
    } catch (err) {
      setStatus({
        checking: false,
        configured: false,
        error: err?.message || 'Could not reach life-coach Edge Function.',
      });
    }
  }, [supabase]);

  useEffect(() => {
    checkStatus();
  }, [checkStatus]);

  // Load saved threads
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from('life_coach_threads')
        .select('*')
        .order('updated_at', { ascending: false })
        .limit(30);
      if (!cancelled && data) {
        setThreads(data);
        if (data.length > 0 && !activeThreadId && !initialPrompt) {
          setActiveThreadId(data[0].id);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase]);

  // Load messages when activeThreadId changes
  useEffect(() => {
    if (!activeThreadId) {
      setMessages([]);
      return undefined;
    }
    if (skipLoadRef.current === activeThreadId) {
      skipLoadRef.current = null;
      return undefined;
    }
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from('life_coach_messages')
        .select('*')
        .eq('thread_id', activeThreadId)
        .order('created_at', { ascending: true });
      if (!cancelled && data) {
        setMessages(
          data.map((m) => ({
            id: m.id,
            role: m.role,
            text: m.content,
            model: m.model || '',
            fallbackNote: m.fallback_note || '',
          }))
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeThreadId, supabase]);

  useEffect(() => {
    if (initialMode) setMode(initialMode);
    if (initialPrompt) {
      setDraft(initialPrompt);
      if (onConsumedPrompt) onConsumedPrompt();
    }
  }, [initialMode, initialPrompt, onConsumedPrompt]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText]);

  const sendMessage = async (textToSend, modeOverride) => {
    const clean = String(textToSend || '').trim();
    if (!clean || sending) return;

    const effectiveMode = modeOverride || mode;
    const nextHistory = [...messages, { role: 'user', text: clean }];
    setMessages(nextHistory);
    setDraft('');
    setSending(true);
    setChatError('');
    setStreamingText('');
    setStreamingStatus('Connecting to Gemini…');

    try {
      let threadId = activeThreadId;
      const nowIso = new Date().toISOString();

      if (!threadId) {
        const title = clean.length > 56 ? `${clean.slice(0, 56)}…` : clean;
        const { data: created, error: thErr } = await supabase
          .from('life_coach_threads')
          .insert({ title, mode: effectiveMode, updated_at: nowIso })
          .select('*')
          .single();
        if (thErr) throw thErr;
        threadId = created.id;
        skipLoadRef.current = threadId;
        setActiveThreadId(threadId);
        setThreads((prev) => [created, ...prev]);
      }

      await supabase.from('life_coach_messages').insert({
        thread_id: threadId,
        role: 'user',
        content: clean,
      });

      await supabase
        .from('life_coach_threads')
        .update({ updated_at: nowIso })
        .eq('id', threadId);

      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token;
      if (!accessToken) throw new Error('Session expired — please sign in again.');

      const resp = await fetch(`${supabaseUrl}/functions/v1/life-coach`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          apikey: supabasePublishableKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'chat',
          stream: true,
          model: selectedModel,
          mode: effectiveMode,
          localDate: todayStr,
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
        }),
      });

      const contentType = resp.headers.get('content-type') || '';
      if (!resp.ok) {
        const errJson = await resp.json().catch(() => ({}));
        throw new Error(errJson?.error || `Edge Function status ${resp.status}`);
      }

      let replyText = '';
      let usedModel = selectedModel;
      let fallbackNote = '';
      let usage = null;

      if (contentType.includes('text/event-stream') && resp.body) {
        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';

          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith('data:')) continue;
            const payload = line.slice(5).trim();
            if (!payload || payload === '[DONE]') continue;
            let evt;
            try {
              evt = JSON.parse(payload);
            } catch {
              continue;
            }
            if (evt.type === 'status' && evt.text) {
              setStreamingStatus(evt.text);
            } else if (evt.type === 'delta' && evt.text) {
              replyText += evt.text;
              setStreamingText(replyText);
            } else if (evt.type === 'done') {
              if (evt.model) usedModel = evt.model;
              if (evt.fallbackNote) fallbackNote = evt.fallbackNote;
              if (evt.usage) usage = evt.usage;
              if (!replyText && evt.reply) replyText = evt.reply;
            } else if (evt.type === 'error') {
              throw new Error(evt.error || 'Gemini stream error');
            }
          }
        }
      } else {
        const json = await resp.json();
        if (!json.ok) throw new Error(json.error || 'Gemini request failed');
        replyText = json.reply || '';
        usedModel = json.model || selectedModel;
        usage = json.usage || null;
      }

      if (replyText) {
        await supabase.from('life_coach_messages').insert({
          thread_id: threadId,
          role: 'assistant',
          content: replyText,
          model: usedModel,
          fallback_note: fallbackNote || null,
          usage,
        });
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', text: replyText, model: usedModel, fallbackNote },
        ]);
      }
    } catch (err) {
      setChatError(err?.message || 'Failed to get response from Gemini.');
    } finally {
      setSending(false);
      setStreamingText('');
      setStreamingStatus('');
    }
  };

  const handleNewChat = () => {
    setActiveThreadId(null);
    setMessages([]);
    setChatError('');
  };

  const handleDeleteThread = async (id) => {
    await supabase.from('life_coach_threads').delete().eq('id', id);
    setThreads((prev) => prev.filter((t) => t.id !== id));
    if (activeThreadId === id) {
      setActiveThreadId(null);
      setMessages([]);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left Sidebar: Threads & Quick Prompts */}
      <div className="lg:col-span-4 space-y-4">
        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
              <Sparkles className="h-4 w-4 text-emerald-400" />
              <span>Gemini 4 Engine ($10/mo Credits)</span>
            </div>
            {!status.checking && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                  status.configured
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                }`}
              >
                {status.configured ? (
                  <>
                    <CheckCircle2 className="h-3 w-3" /> Live
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-3 w-3" /> Key Needed
                  </>
                )}
              </span>
            )}
          </div>

          <select
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100"
          >
            {GEMINI_MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label} — {m.badge}
              </option>
            ))}
          </select>

          {!status.checking && !status.configured && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-[11px] text-amber-200 space-y-1">
              <p className="font-semibold">Connect Your $10/mo Google Credits:</p>
              <p>
                Create an API key in Google AI Studio linked to{' '}
                <code className="font-mono">trademonkbilling</code>, then set{' '}
                <code className="font-mono">GEMINI_API_KEY</code> in Supabase → Project Settings →
                Edge Functions → Secrets.
              </p>
            </div>
          )}
        </div>

        {/* 1-Tap Context-Aware Prompts */}
        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-4 space-y-2.5">
          <div className="text-xs font-semibold text-zinc-200">1-Tap Smart Prompts</div>
          {QUICK_PROMPTS.map((qp) => (
            <button
              key={qp.title}
              type="button"
              onClick={() => {
                setMode(qp.mode);
                sendMessage(qp.prompt, qp.mode);
              }}
              disabled={sending}
              className="w-full text-left rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-2.5 text-xs text-zinc-200 hover:border-emerald-500/40 hover:bg-zinc-900 transition"
            >
              <div className="font-medium text-emerald-300">{qp.title}</div>
              <div className="text-[11px] text-zinc-400 line-clamp-2 mt-0.5">{qp.prompt}</div>
            </button>
          ))}
        </div>

        {/* Saved Threads */}
        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-200">Saved Conversations</span>
            <button
              type="button"
              onClick={handleNewChat}
              className="inline-flex items-center gap-1 rounded-lg bg-zinc-800 px-2 py-1 text-[11px] text-zinc-200 hover:bg-zinc-700"
            >
              <Plus className="h-3 w-3" /> New
            </button>
          </div>

          {threads.length === 0 ? (
            <p className="text-xs text-zinc-500">Conversations save privately under AAL2 RLS.</p>
          ) : (
            <div className="space-y-1.5 max-h-56 overflow-y-auto">
              {threads.map((t) => (
                <div
                  key={t.id}
                  className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs cursor-pointer ${
                    activeThreadId === t.id
                      ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-200'
                      : 'bg-zinc-900/40 text-zinc-300 hover:bg-zinc-900'
                  }`}
                  onClick={() => setActiveThreadId(t.id)}
                >
                  <span className="truncate flex items-center gap-1.5">
                    <MessageSquare className="h-3 w-3 shrink-0 opacity-70" />
                    <span className="truncate">{t.title}</span>
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteThread(t.id);
                    }}
                    className="p-0.5 text-zinc-500 hover:text-rose-400"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right Main Chat Canvas */}
      <div className="lg:col-span-8 rounded-2xl border border-zinc-800/80 bg-zinc-950/80 flex flex-col min-h-[600px]">
        {/* Mode Bar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-zinc-800/80 p-4">
          {COACH_MODES.map((m) => {
            const Icon = m.icon;
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'border-emerald-500 bg-emerald-500 text-zinc-950 font-semibold'
                    : 'border-zinc-800 bg-zinc-900/60 text-zinc-300 hover:border-zinc-700'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 max-h-[520px]">
          {messages.length === 0 && !sending && (
            <div className="py-12 text-center space-y-2 max-w-md mx-auto">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                <Sparkles className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-semibold text-zinc-100">
                Your Live Pantry, Workout & Joy Coach
              </h3>
              <p className="text-xs text-zinc-400">
                Gemini automatically sees your <strong>In-Stock pantry staples</strong>, remaining
                daily protein target, recent Push/Pull/Legs lifts, morning readiness, and HALT
                triggers. Ask anything below!
              </p>
            </div>
          )}

          {messages.map((m, idx) => (
            <div
              key={m.id || idx}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-3 ${
                  m.role === 'user'
                    ? 'bg-emerald-500 text-zinc-950 text-xs font-medium'
                    : 'border border-zinc-800 bg-zinc-900/65 text-zinc-200'
                }`}
              >
                {m.role === 'user' ? (
                  <p className="whitespace-pre-wrap">{m.text}</p>
                ) : (
                  <>
                    <FormattedReply text={m.text} />
                    {m.model && (
                      <div className="mt-2 pt-2 border-t border-zinc-800/80 text-[10px] text-zinc-500">
                        Answered by <span className="font-mono">{m.model}</span>
                        {m.fallbackNote ? ` • ${m.fallbackNote}` : ''}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          ))}

          {sending && (
            <div className="flex justify-start">
              <div className="max-w-[88%] rounded-2xl border border-emerald-500/30 bg-zinc-900/70 px-4 py-3 space-y-2">
                {streamingText ? (
                  <FormattedReply text={streamingText} />
                ) : (
                  <p className="text-xs text-emerald-300 animate-pulse">
                    {streamingStatus || 'Thinking…'}
                  </p>
                )}
              </div>
            </div>
          )}

          {chatError && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
              {chatError}
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Input Box */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(draft);
          }}
          className="border-t border-zinc-800/80 p-4 flex gap-2.5"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              mode === 'kitchen'
                ? 'Ask e.g. "I have eggs, spinach, Greek yogurt & sourdough—what quick dinner hits 40g protein?"'
                : 'Ask about today’s workout, meal macros, urge surfing, or weekly gameplan…'
            }
            className="flex-1 min-w-0 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50 transition"
          >
            <Send className="h-3.5 w-3.5" />
            <span>Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}
