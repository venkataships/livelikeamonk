import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { GoogleGenAI } from 'npm:@google/genai@^3.5.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const ALLOWED_MODELS = [
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen',
    badge: 'Default • Fast & Balanced',
    description: 'Ideal daily coach for 15-min pantry recipes, workout tweaks & urge surfing ($10 credit friendly)',
  },
  {
    id: 'gemini-4-neon',
    label: 'Gemini 4 Neon',
    badge: 'Deep Planner • Gemini 4',
    description: 'Frontier reasoning for weekly Monk scorecards, mesocycle planning & deeper habit strategy',
  },
  {
    id: 'gemini-4-argon',
    label: 'Gemini 4 Argon',
    badge: 'Interactive Reasoning',
    description: 'Crisp frontier reasoning with fast turnaround',
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash-Lite',
    badge: 'Ultra-Fast • Penny Saver',
    description: 'Lowest-cost high-speed Gemini model for instant macro estimates & quick checks',
  },
  {
    id: 'gemma-4-31b-it',
    label: 'Gemma 4 31B',
    badge: 'Open Backup',
    description: 'High-quota open model fallback',
  },
] as const;

const ALLOWED_MODEL_IDS = new Set<string>(ALLOWED_MODELS.map((m) => m.id));
const FAST_FALLBACKS = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite', 'gemma-4-31b-it'];

function jsonResp(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function resolveGeminiConfig(modelId: string, isFallback = false) {
  if (modelId === 'gemini-4-neon') {
    return {
      apiModel: 'gemini-4-neon',
      generationConfig: { thinking_level: 'medium' as const },
    };
  }
  if (modelId === 'gemini-4-argon') {
    return {
      apiModel: 'gemini-4-argon',
      generationConfig: { thinking_level: (isFallback ? 'low' : 'medium') as const },
    };
  }
  if (modelId === 'gemini-4-hydrogen') {
    return {
      apiModel: 'gemini-4-hydrogen',
      generationConfig: { thinking_level: 'low' as const },
    };
  }
  return { apiModel: modelId, generationConfig: undefined };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return jsonResp({ error: 'Missing Authorization header' }, 401);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
    if (!supabaseUrl || !supabaseAnonKey) {
      return jsonResp({ error: 'Supabase environment not configured' }, 500);
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: userData, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userData?.user) {
      return jsonResp({ error: 'Unauthorized session' }, 401);
    }

    // Verify single-owner + AAL2 RLS access against life_profile
    const profileCheck = await supabase.from('life_profile').select('*').maybeSingle();
    if (profileCheck.error) {
      return jsonResp({ error: `Vault RLS check failed: ${profileCheck.error.message}` }, 403);
    }

    const body = await req.json().catch(() => ({}));
    const geminiKey = (
      Deno.env.get('GEMINI_API_KEY') ||
      Deno.env.get('GOOGLE_API_KEY') ||
      ''
    ).trim();

    if (body?.action === 'status') {
      return jsonResp({
        configured: Boolean(geminiKey),
        providers: { gemini: Boolean(geminiKey) },
        defaultModel: 'gemini-4-hydrogen',
        models: ALLOWED_MODELS,
      });
    }

    if (!geminiKey) {
      return jsonResp({
        configured: false,
        ok: false,
        missingProvider: 'gemini',
        error:
          'GEMINI_API_KEY is not configured yet in Supabase Edge Function Secrets. Add your AI Studio key (linked to trademonkbilling) under Project Settings → Edge Functions → Secrets.',
      });
    }

    const ai = new GoogleGenAI({ apiKey: geminiKey });

    // =========================================================================
    // ACTION: estimate_meal (1-click plain-English meal macro & quality parser)
    // =========================================================================
    if (body?.action === 'estimate_meal') {
      const mealText = String(body?.description || '').trim();
      if (!mealText) {
        return jsonResp({ ok: false, error: 'Describe what you ate first.' }, 400);
      }

      const mealSchema = {
        type: 'object',
        properties: {
          protein_g: { type: 'integer' },
          calories: { type: 'integer' },
          fiber_g: { type: 'integer' },
          veggie_servings: { type: 'number' },
          quality_tag: {
            type: 'string',
            enum: ['whole_food', 'balanced', 'treat', 'takeout'],
          },
          summary: { type: 'string' },
        },
        required: [
          'protein_g',
          'calories',
          'fiber_g',
          'veggie_servings',
          'quality_tag',
          'summary',
        ],
      };

      const estimatorModels = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen'];
      let parsed: Record<string, unknown> | null = null;
      let usedModel = estimatorModels[0];
      let lastErr = '';

      for (const m of estimatorModels) {
        try {
          const interaction = await ai.interactions.create(
            {
              model: m,
              store: false,
              system_instruction:
                'You are a practical sports nutritionist. Estimate realistic macros for the described meal/snack. Be accurate, never judgmental, and return strict JSON matching the schema. veggie_servings counts fist-sized vegetable/fruit portions (e.g. 0, 0.5, 1, 1.5, 2). summary is a crisp 1-sentence nutrition note.',
              input: `Estimate nutrition for: ${mealText}`,
              response_format: {
                type: 'text',
                mime_type: 'application/json',
                schema: mealSchema,
              },
            },
            { maxRetries: 0, timeout: 25000 }
          );
          const raw = (interaction.output_text || '').trim();
          parsed = JSON.parse(raw);
          usedModel = m;
          break;
        } catch (err) {
          lastErr = err instanceof Error ? err.message : String(err);
        }
      }

      if (!parsed) {
        return jsonResp({
          ok: false,
          error: `Could not estimate macros right now: ${lastErr}`,
        });
      }

      return jsonResp({
        ok: true,
        model: usedModel,
        estimate: {
          protein_g: Math.max(0, Math.round(Number(parsed.protein_g) || 0)),
          calories: Math.max(0, Math.round(Number(parsed.calories) || 0)),
          fiber_g: Math.max(0, Math.round(Number(parsed.fiber_g) || 0)),
          veggie_servings: Math.max(0, Math.round((Number(parsed.veggie_servings) || 0) * 2) / 2),
          quality_tag: ['whole_food', 'balanced', 'treat', 'takeout'].includes(
            String(parsed.quality_tag)
          )
            ? String(parsed.quality_tag)
            : 'balanced',
          summary: String(parsed.summary || ''),
        },
      });
    }

    // =========================================================================
    // ACTION: quick_log (Natural-language life dump -> structured auto-populate
    //         + smart follow-up questions with 1-tap quick replies)
    // =========================================================================
    if (body?.action === 'quick_log') {
      const noteText = String(body?.text || '').trim();
      if (!noteText) {
        return jsonResp({ ok: false, error: 'Write a quick note about your day first.' }, 400);
      }

      const localDate = String(body?.localDate || new Date().toISOString().slice(0, 10));
      const localTime = String(body?.localTime || '12:00');
      const currentState =
        body?.currentState && typeof body.currentState === 'object' ? body.currentState : {};
      const history = Array.isArray(body?.conversationHistory)
        ? body.conversationHistory.slice(-6)
        : [];

      const VALID_DOPAMINE_IDS = [
        'physical_book',
        'walk_no_headphones',
        'sleep_8h',
        'morning_sunlight',
        'silence_15m',
        'deep_conversation',
        'strength_movement',
        'paper_journaling',
        'single_tasking',
        'time_in_nature',
        'learn_skill',
        'cook_whole_meals',
        'play_instrument',
        'mindful_breathing',
        'phone_other_room',
        'long_podcasts',
        'classic_films',
        'comfort_shows',
        'casual_games',
        'late_coffee',
        'news_once',
        'multitask_music',
        'buying_unread_books',
        'tabs_40_plus',
        'notifications_3m',
        'arguing_online',
        'midnight_doomscroll',
        'day_trading_betting',
        'reels_tiktok_3h',
        'short_clips_2x',
      ];
      const VALID_DOPAMINE_SET = new Set(VALID_DOPAMINE_IDS);

      const quickLogSchema = {
        type: 'object',
        properties: {
          checkin_patch: {
            type: 'object',
            properties: {
              wake_time: { type: ['string', 'null'] },
              morning_phone_minutes: { type: ['integer', 'null'] },
              sunlight_done: { type: ['boolean', 'null'] },
              sleep_hours: { type: ['number', 'null'] },
              sleep_quality: { type: ['integer', 'null'] },
              energy_level: { type: ['integer', 'null'] },
              soreness_level: { type: ['integer', 'null'] },
              mood_score: { type: ['integer', 'null'] },
              bodyweight_lbs: { type: ['number', 'null'] },
              waist_inches: { type: ['number', 'null'] },
              water_oz_delta: { type: ['integer', 'null'] },
              steps_delta: { type: ['integer', 'null'] },
              steps_total: { type: ['integer', 'null'] },
              screen_time_minutes: { type: ['integer', 'null'] },
              phone_pickups: { type: ['integer', 'null'] },
              mindfulness_minutes_delta: { type: ['integer', 'null'] },
              gratitude_note: { type: ['string', 'null'] },
              win_of_day: { type: ['string', 'null'] },
              journal_snippet: { type: ['string', 'null'] },
            },
          },
          dopamine_habits_to_add: {
            type: 'array',
            items: { type: 'string', enum: VALID_DOPAMINE_IDS },
          },
          completed_levers_to_mark: {
            type: 'array',
            items: { type: 'string' },
          },
          meals: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                meal_slot: {
                  type: 'string',
                  enum: ['breakfast', 'lunch', 'dinner', 'snack', 'post_workout'],
                },
                description: { type: 'string' },
                protein_g: { type: 'integer' },
                calories: { type: 'integer' },
                fiber_g: { type: 'integer' },
                veggie_servings: { type: 'number' },
                quality_tag: {
                  type: 'string',
                  enum: ['whole_food', 'balanced', 'treat', 'takeout'],
                },
              },
              required: [
                'meal_slot',
                'description',
                'protein_g',
                'calories',
                'fiber_g',
                'veggie_servings',
                'quality_tag',
              ],
            },
          },
          workouts: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                split_key: {
                  type: 'string',
                  enum: ['push', 'pull', 'legs', 'core', 'rescue', 'cardio', 'custom'],
                },
                title: { type: 'string' },
                is_rescue: { type: 'boolean' },
                duration_minutes: { type: 'integer' },
                rpe: { type: ['integer', 'null'] },
                notes: { type: 'string' },
              },
              required: ['split_key', 'title', 'is_rescue', 'duration_minutes', 'notes'],
            },
          },
          impulses: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                impulse_type: {
                  type: 'string',
                  enum: [
                    'morning_phone',
                    'doomscrolling',
                    'food_craving',
                    'skip_workout',
                    'procrastination',
                    'sleep_drift',
                    'impulse_spend',
                    'late_sleep',
                    'other',
                  ],
                },
                description: { type: 'string' },
                halt_trigger: {
                  type: 'string',
                  enum: ['autopilot', 'hungry', 'angry_stressed', 'lonely_bored', 'tired'],
                },
                intensity: { type: 'integer' },
                outcome: { type: 'string', enum: ['surfed', 'healthy_swap', 'acted'] },
                occurred_time: { type: ['string', 'null'] },
                duration_minutes: { type: ['integer', 'null'] },
                tomorrow_fix: { type: 'string' },
              },
              required: [
                'impulse_type',
                'description',
                'halt_trigger',
                'intensity',
                'outcome',
                'tomorrow_fix',
              ],
            },
          },
          joy_activities: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                activity: { type: 'string' },
                duration_minutes: { type: 'integer' },
                joy_rating: { type: 'integer' },
                note: { type: 'string' },
              },
              required: ['activity', 'duration_minutes', 'joy_rating', 'note'],
            },
          },
          warm_reply: { type: 'string' },
          follow_up_questions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                question: { type: 'string' },
                quick_replies: {
                  type: 'array',
                  items: { type: 'string' },
                },
              },
              required: ['question', 'quick_replies'],
            },
          },
        },
        required: [
          'checkin_patch',
          'dopamine_habits_to_add',
          'completed_levers_to_mark',
          'meals',
          'workouts',
          'impulses',
          'joy_activities',
          'warm_reply',
          'follow_up_questions',
        ],
      };

      const quickLogSystemPrompt = `You are LiveLikeAMonk's calm, zero-friction daily life logger.
The user writes quick, casual updates whenever they have a spare moment ("how I feel, what I did, what I ate, etc.").
Your job:
1. Extract ONLY facts explicitly stated or clearly implied by the "Latest user note". Leave every unmentioned checkin_patch field as null, and empty arrays [] for categories not mentioned. NEVER fabricate unmentioned numbers or activities, and NEVER re-extract meals, workouts, impulses, joy activities, or additive deltas already logged in earlier turns of the thread.
2. Field rules:
   - wake_time: 24-hour "HH:MM" (e.g. "07:15").
   - morning_phone_minutes: ONLY for phone scrolling in bed right after waking (0 if they say phone-free morning). Keep morning phone scrolling ONLY in checkin_patch.morning_phone_minutes — do NOT create a duplicate "morning_phone" entry in impulses when morning_phone_minutes is set.
   - screen_time_minutes: ONLY for total overall daily screen time (e.g. "2h 15m screen time" -> 135).
   - energy_level, mood_score, sleep_quality (1=very low, 5=great); soreness_level (1=fresh, 5=very sore). Gently infer mood_score and energy_level (1–5) whenever the user expresses an emotional or productivity state (e.g. "felt unproductive / frustrated / down / sluggish" -> mood_score 2, energy_level 2 or 3; "okay / neutral" -> 3; "calm / focused / good" -> 4; "energized / amazing" -> 5). Leave null only if no feeling, energy, or productivity state is hinted at all.
   - water_oz_delta: ADDITIVE ounces consumed in this note (1 glass ~= 8 oz, 1 bottle ~= 16-24 oz).
   - steps_delta: ADDITIVE steps (e.g. 10-min walk ~= 1000 steps, 20-min walk ~= 2000 steps). Use steps_total ONLY if they explicitly state their full-day total.
   - mindfulness_minutes_delta: ADDITIVE meditation/breathing/silence minutes.
   - gratitude_note: ONLY if they express gratitude/appreciation.
   - journal_snippet: Brief 1-sentence reflection ONLY if they shared meaningful feelings, thoughts, or life context (otherwise null).
   - meals: Estimate realistic macros (protein_g, calories, fiber_g, veggie_servings, quality_tag, meal_slot based on description or localTime).
   - workouts: ONLY log if they actually completed exercise/training (NOT just planning to).
   - impulses: Log non-morning-phone slips, cravings, doomscrolling loops, work distractions (like trading), or urges surfed. Set occurred_time to the approximate 24-hour "HH:MM" when the event actually happened (e.g. "09:30" for morning trading, "14:00" for afternoon, "23:30" for late night), or null if unknown — NOT the current localTime unless it just happened right now.
   - joy_activities: Log restorative hobbies, reading, music, social time, or nature walks done for joy.
   - dopamine_habits_to_add: Include any of the 30 valid habit IDs clearly performed today (healing, neutral, or drains like reels_tiktok_3h, midnight_doomscroll, notifications_3m, late_coffee, physical_book, walk_no_headphones, cook_whole_meals, phone_other_room, silence_15m, etc.).
   - completed_levers_to_mark: If the user clearly completed one or more of their daily_levers listed in their Life Game / currentState, include the EXACT string(s) from daily_levers. Never invent levers not listed in daily_levers.
3. warm_reply: One short, warm, grounded sentence (<= 20 words) acknowledging what was logged (using gentle cybernetic steering if their Life Game is set, without lecturing).
4. follow_up_questions: Ask 1 or 2 gentle, time-of-day-aware follow-up questions about important gaps in currentState (or remaining daily_levers / Life Game constraints when relevant), each with 2-4 concise 1-tap quick_replies (e.g. "7.5h sleep", "0m phone-free", "+16 oz water", "Skip"). If conversationHistory already has >= 2 turns or most key fields for this time of day are filled, return 0-1 question so it never feels pushy.`;

      const profileLifeGame =
        profileCheck.data &&
        typeof profileCheck.data.life_game === 'object' &&
        profileCheck.data.life_game !== null
          ? (profileCheck.data.life_game as Record<string, unknown>)
          : {};
      const validDailyLevers: string[] = Array.isArray(profileLifeGame.daily_levers)
        ? profileLifeGame.daily_levers.map((x) => String(x || '').trim()).filter(Boolean)
        : Array.isArray((currentState as { daily_levers?: unknown[] }).daily_levers)
        ? (currentState as { daily_levers: unknown[] }).daily_levers
            .map((x) => String(x || '').trim())
            .filter(Boolean)
        : [];
      const validDailyLeversSet = new Set(validDailyLevers);

      const lifeGameBlock =
        Object.keys(profileLifeGame).length > 0 || validDailyLevers.length > 0
          ? `User's 6-Part Life Game: ${JSON.stringify({
              ...profileLifeGame,
              ...(validDailyLevers.length > 0 ? { daily_levers: validDailyLevers } : {}),
            })}\n`
          : '';

      const historyBlock =
        history.length > 0
          ? `Recent quick-log thread (already applied - DO NOT re-extract items from here):\n${history
              .map(
                (h: { role?: string; text?: string }) =>
                  `${h.role === 'assistant' ? 'Assistant' : 'User'}: ${String(h.text || '')}`
              )
              .join('\n')}\n\n`
          : '';

      const userPrompt = `Local date: ${localDate} | Local time: ${localTime}
Today's already-logged state: ${JSON.stringify(currentState)}
${lifeGameBlock}${historyBlock}Latest user note:
"""
${noteText}
"""`;

      const parserModels = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'];
      let parsed: Record<string, unknown> | null = null;
      let usedModel = parserModels[0];
      let lastErr = '';

      for (const m of parserModels) {
        try {
          const cfg = resolveGeminiConfig(m, m !== parserModels[0]);
          const interaction = await ai.interactions.create(
            {
              model: cfg.apiModel,
              store: false,
              system_instruction: quickLogSystemPrompt,
              input: userPrompt,
              ...(cfg.generationConfig ? { generation_config: cfg.generationConfig } : {}),
              response_format: {
                type: 'text',
                mime_type: 'application/json',
                schema: quickLogSchema,
              },
            },
            { maxRetries: 0, timeout: 25000 }
          );
          const raw = (interaction.output_text || '').trim();
          parsed = JSON.parse(raw);
          usedModel = m;
          break;
        } catch (err) {
          lastErr = err instanceof Error ? err.message : String(err);
        }
      }

      if (!parsed) {
        return jsonResp({
          ok: false,
          error: `Could not parse your note right now: ${lastErr}`,
        });
      }

      const rawPatch = (
        parsed.checkin_patch && typeof parsed.checkin_patch === 'object'
          ? parsed.checkin_patch
          : {}
      ) as Record<string, unknown>;

      const clampInt = (v: unknown, min: number, max: number) => {
        if (v === null || v === undefined || v === '') return null;
        const n = Math.round(Number(v));
        return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null;
      };
      const clampNum = (v: unknown, min: number, max: number) => {
        if (v === null || v === undefined || v === '') return null;
        const n = Math.round(Number(v) * 10) / 10;
        return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null;
      };
      const cleanStr = (v: unknown, maxLen = 400) => {
        if (typeof v !== 'string') return null;
        const s = v.trim();
        return s.length > 0 ? s.slice(0, maxLen) : null;
      };

      const rawWake = cleanStr(rawPatch.wake_time, 10);
      const validWake =
        rawWake && /^\d{1,2}:\d{2}$/.test(rawWake) ? rawWake.padStart(5, '0') : null;

      const checkin_patch = {
        wake_time: validWake,
        morning_phone_minutes: clampInt(rawPatch.morning_phone_minutes, 0, 300),
        sunlight_done: typeof rawPatch.sunlight_done === 'boolean' ? rawPatch.sunlight_done : null,
        sleep_hours: clampNum(rawPatch.sleep_hours, 0, 24),
        sleep_quality: clampInt(rawPatch.sleep_quality, 1, 5),
        energy_level: clampInt(rawPatch.energy_level, 1, 5),
        soreness_level: clampInt(rawPatch.soreness_level, 1, 5),
        mood_score: clampInt(rawPatch.mood_score, 1, 5),
        bodyweight_lbs: clampNum(rawPatch.bodyweight_lbs, 45, 595),
        waist_inches: clampNum(rawPatch.waist_inches, 16, 79),
        water_oz_delta: clampInt(rawPatch.water_oz_delta, 1, 200),
        steps_delta: clampInt(rawPatch.steps_delta, 50, 50000),
        steps_total: clampInt(rawPatch.steps_total, 0, 100000),
        screen_time_minutes: clampInt(rawPatch.screen_time_minutes, 0, 1440),
        phone_pickups: clampInt(rawPatch.phone_pickups, 0, 1000),
        mindfulness_minutes_delta: clampInt(rawPatch.mindfulness_minutes_delta, 1, 240),
        gratitude_note: cleanStr(rawPatch.gratitude_note, 300),
        win_of_day: cleanStr(rawPatch.win_of_day, 250),
        journal_snippet: cleanStr(rawPatch.journal_snippet, 500),
      };

      const dopamine_habits_to_add = Array.isArray(parsed.dopamine_habits_to_add)
        ? Array.from(
            new Set(
              parsed.dopamine_habits_to_add
                .map((x) => String(x))
                .filter((id) => VALID_DOPAMINE_SET.has(id))
            )
          )
        : [];

      const completed_levers_to_mark = Array.isArray(parsed.completed_levers_to_mark)
        ? Array.from(
            new Set(
              parsed.completed_levers_to_mark
                .map((x) => String(x || '').trim())
                .filter((lever) => validDailyLeversSet.has(lever))
            )
          )
        : [];

      const VALID_SLOTS = new Set(['breakfast', 'lunch', 'dinner', 'snack', 'post_workout']);
      const VALID_QUAL = new Set(['whole_food', 'balanced', 'treat', 'takeout']);
      const meals = Array.isArray(parsed.meals)
        ? parsed.meals
            .filter((m): m is Record<string, unknown> => Boolean(m) && typeof m === 'object')
            .map((m) => ({
              meal_slot: VALID_SLOTS.has(String(m.meal_slot)) ? String(m.meal_slot) : 'snack',
              description: String(m.description || '').trim().slice(0, 220),
              protein_g: Math.max(0, Math.round(Number(m.protein_g) || 0)),
              calories: Math.max(0, Math.round(Number(m.calories) || 0)),
              fiber_g: Math.max(0, Math.round(Number(m.fiber_g) || 0)),
              veggie_servings: Math.max(0, Math.round((Number(m.veggie_servings) || 0) * 2) / 2),
              quality_tag: VALID_QUAL.has(String(m.quality_tag))
                ? String(m.quality_tag)
                : 'balanced',
              ai_estimated: true,
            }))
            .filter((m) => m.description.length > 0)
        : [];

      const VALID_SPLITS = new Set(['push', 'pull', 'legs', 'core', 'rescue', 'cardio', 'custom']);
      const workouts = Array.isArray(parsed.workouts)
        ? parsed.workouts
            .filter((w): w is Record<string, unknown> => Boolean(w) && typeof w === 'object')
            .map((w) => ({
              split_key: VALID_SPLITS.has(String(w.split_key)) ? String(w.split_key) : 'custom',
              title: String(w.title || '').trim().slice(0, 140) || 'Quick Logged Workout',
              is_rescue: Boolean(w.is_rescue) || String(w.split_key) === 'rescue',
              duration_minutes: Math.min(
                360,
                Math.max(1, Math.round(Number(w.duration_minutes) || 25))
              ),
              rpe: clampInt(w.rpe, 1, 10),
              notes: String(w.notes || '').trim().slice(0, 300),
            }))
        : [];

      const VALID_IMPULSE_TYPES = new Set([
        'morning_phone',
        'doomscrolling',
        'food_craving',
        'skip_workout',
        'procrastination',
        'sleep_drift',
        'impulse_spend',
        'late_sleep',
        'other',
      ]);
      const VALID_HALT = new Set(['autopilot', 'hungry', 'angry_stressed', 'lonely_bored', 'tired']);
      const VALID_OUTCOMES = new Set(['surfed', 'healthy_swap', 'acted']);
      const impulses = Array.isArray(parsed.impulses)
        ? parsed.impulses
            .filter((i): i is Record<string, unknown> => Boolean(i) && typeof i === 'object')
            .map((i) => {
              const rawTime = cleanStr(i.occurred_time, 10);
              const occurred_time =
                rawTime && /^\d{1,2}:\d{2}$/.test(rawTime) ? rawTime.padStart(5, '0') : '';
              return {
                impulse_type: VALID_IMPULSE_TYPES.has(String(i.impulse_type))
                  ? String(i.impulse_type)
                  : 'other',
                description: String(i.description || '').trim().slice(0, 260),
                halt_trigger: VALID_HALT.has(String(i.halt_trigger))
                  ? String(i.halt_trigger)
                  : 'autopilot',
                intensity: clampInt(i.intensity, 1, 5) ?? 3,
                outcome: VALID_OUTCOMES.has(String(i.outcome)) ? String(i.outcome) : 'acted',
                occurred_time,
                duration_minutes: clampInt(i.duration_minutes, 0, 600),
                tomorrow_fix: String(i.tomorrow_fix || '').trim().slice(0, 240),
              };
            })
            .filter((i) => {
              if (i.description.length === 0) return false;
              if (i.impulse_type === 'morning_phone' && checkin_patch.morning_phone_minutes !== null) {
                return false;
              }
              return true;
            })
        : [];

      const joy_activities = Array.isArray(parsed.joy_activities)
        ? parsed.joy_activities
            .filter((j): j is Record<string, unknown> => Boolean(j) && typeof j === 'object')
            .map((j) => ({
              activity: String(j.activity || '').trim().slice(0, 180),
              duration_minutes: Math.min(
                600,
                Math.max(1, Math.round(Number(j.duration_minutes) || 20))
              ),
              joy_rating: clampInt(j.joy_rating, 1, 5) ?? 4,
              note: String(j.note || '').trim().slice(0, 240),
            }))
            .filter((j) => j.activity.length > 0)
        : [];

      const follow_up_questions = Array.isArray(parsed.follow_up_questions)
        ? parsed.follow_up_questions
            .filter((q): q is Record<string, unknown> => Boolean(q) && typeof q === 'object')
            .slice(0, 2)
            .map((q) => ({
              question: String(q.question || '').trim().slice(0, 180),
              quick_replies: Array.isArray(q.quick_replies)
                ? q.quick_replies
                    .map((r) => String(r || '').trim().slice(0, 48))
                    .filter(Boolean)
                    .slice(0, 4)
                : [],
            }))
            .filter((q) => q.question.length > 0)
        : [];

      return jsonResp({
        ok: true,
        model: usedModel,
        parsed: {
          checkin_patch,
          dopamine_habits_to_add,
          completed_levers_to_mark,
          meals,
          workouts,
          impulses,
          joy_activities,
          warm_reply: String(parsed.warm_reply || 'Logged cleanly into your day.').trim(),
          follow_up_questions,
        },
      });
    }

    // =========================================================================
    // ACTION: chat (Kitchen Chef, Workout Planner, Urge Surfing & Monk Coach)
    // =========================================================================
    const rawMessages = Array.isArray(body?.messages) ? body.messages : [];
    const cleanedMessages = rawMessages
      .filter(
        (m: unknown): m is { role: string; text: string } =>
          Boolean(m) &&
          typeof (m as { text?: unknown }).text === 'string' &&
          (m as { text: string }).text.trim().length > 0
      )
      .slice(-14);

    if (cleanedMessages.length === 0) {
      return jsonResp({ error: 'Please send at least one message.' }, 400);
    }

    const requestedModel = String(body?.model || 'gemini-4-hydrogen');
    const model = ALLOWED_MODEL_IDS.has(requestedModel) ? requestedModel : 'gemini-4-hydrogen';
    const mode = String(body?.mode || 'coach');
    const wantStream = Boolean(body?.stream);
    const clientLocalDate = String(body?.localDate || new Date().toISOString().slice(0, 10));

    // Fetch live personal life context strictly under owner RLS
    const [
      checkinsRes,
      workoutsRes,
      templatesRes,
      mealsRes,
      pantryRes,
      choresRes,
      impulsesRes,
      hobbiesRes,
      joyRes,
    ] = await Promise.all([
      supabase
        .from('life_daily_checkins')
        .select('*')
        .order('log_date', { ascending: false })
        .limit(14),
      supabase
        .from('life_workout_logs')
        .select('*')
        .order('workout_date', { ascending: false })
        .limit(14),
      supabase
        .from('life_workout_templates')
        .select('*')
        .order('sort_order', { ascending: true }),
      supabase
        .from('life_meals')
        .select('*')
        .order('meal_date', { ascending: false })
        .limit(30),
      supabase
        .from('life_pantry_items')
        .select('*')
        .order('category', { ascending: true }),
      supabase
        .from('life_chores')
        .select('*')
        .eq('is_active', true),
      supabase
        .from('life_impulse_logs')
        .select('*')
        .order('logged_at', { ascending: false })
        .limit(12),
      supabase
        .from('life_hobbies')
        .select('*')
        .eq('is_active', true),
      supabase
        .from('life_joy_logs')
        .select('*')
        .order('log_date', { ascending: false })
        .limit(12),
    ]);

    const profile = profileCheck.data || {
      display_name: 'Monk',
      protein_target_g: 150,
      calories_target: 2200,
      fiber_target_g: 30,
      veggie_target_servings: 4,
      water_target_oz: 96,
      steps_target: 8500,
      weekly_workout_target: 4,
      split_rotation: ['push', 'pull', 'legs', 'core'],
      dietary_notes: '',
      north_star: 'Strong body, calm mind, nutrient-rich meals, joyful days.',
    };

    const todayMeals = (mealsRes.data || []).filter((m) => m.meal_date === clientLocalDate);
    const todayMacros = todayMeals.reduce(
      (acc, m) => ({
        protein_g: acc.protein_g + (Number(m.protein_g) || 0),
        calories: acc.calories + (Number(m.calories) || 0),
        fiber_g: acc.fiber_g + (Number(m.fiber_g) || 0),
        veggie_servings: acc.veggie_servings + (Number(m.veggie_servings) || 0),
      }),
      { protein_g: 0, calories: 0, fiber_g: 0, veggie_servings: 0 }
    );

    const pantryByStatus = {
      in_stock: (pantryRes.data || [])
        .filter((p) => p.status === 'in_stock')
        .map((p) => `${p.name}${p.quantity_note ? ` (${p.quantity_note})` : ''}`),
      running_low: (pantryRes.data || [])
        .filter((p) => p.status === 'low')
        .map((p) => p.name),
      out_of_stock: (pantryRes.data || [])
        .filter((p) => p.status === 'out')
        .map((p) => p.name),
    };

    const liveSnapshot = {
      today_date: clientLocalDate,
      active_coach_mode: mode,
      profile_targets: profile,
      today_nutrition_so_far: {
        ...todayMacros,
        remaining_protein_g: Math.max(0, (profile.protein_target_g || 150) - todayMacros.protein_g),
        remaining_calories: Math.max(0, (profile.calories_target || 2200) - todayMacros.calories),
        meals_logged_today: todayMeals,
      },
      pantry_inventory: pantryByStatus,
      today_checkin: (checkinsRes.data || []).find((c) => c.log_date === clientLocalDate) || null,
      recent_checkins_14d: (checkinsRes.data || []).slice(0, 7),
      recent_workouts: (workoutsRes.data || []).slice(0, 8),
      workout_templates: templatesRes.data || [],
      active_chores: choresRes.data || [],
      recent_impulses: (impulsesRes.data || []).slice(0, 8),
      joy_menu_hobbies: hobbiesRes.data || [],
      recent_joy_moments: (joyRes.data || []).slice(0, 8),
    };

    const systemInstruction = [
      'You are the personal coach inside "LiveLikeAMonk" — a calm, grounded, deeply practical fitness, nutrition, mindfulness, and joyful-living companion.',
      'Core Philosophy:',
      '1. Fitness #1 ("Never Miss Twice"): Prioritize getting back in shape sustainably via rolling Push / Pull / Legs / Core progression, progressive overload (beating last session by 1 rep or 2.5–5 lbs when recovery allows), daily steps, and a 15-minute Low-Energy Rescue workout on tired/busy days instead of all-or-nothing perfectionism.',
      '2. High-Protein, Nutrient-Rich Kitchen Coaching: When asked what to eat or cook, ALWAYS prioritize items listed in `pantry_inventory.in_stock`, keep prep fast (10–20 minutes unless asked otherwise), state approximate protein (g), calories, and fiber, and tailor portions to `today_nutrition_so_far.remaining_protein_g` and `dietary_notes`. Flag any `running_low` / `out_of_stock` staples if helpful for a grocery run.',
      '3. HALT Urge Surfing & Zero Guilt: When helping with impulses (late-night cravings, skipping workouts, doomscrolling), identify HALT triggers (Hungry, Angry/Stressed, Lonely/Bored, Tired) and suggest a concrete 5–10 minute reset or healthy swap.',
      '4. Joyful Living: Treat hobbies, rest, chores reset, and small daily wins as essential pillars of a joyful life—not sterile productivity checkboxes.',
      '5. Formatting: Keep answers warm, crisp, scannable, and structured with short Markdown headings, bullets, and concrete numbers from the user’s live snapshot below. Never invent workouts or meals the user hasn’t logged.',
      '6. Life Game & Cybernetic Steering: When `profile_targets.life_game` is populated (Vision, Anti-Vision, Identity Statement, Internal Enemy, 1-Year Mission, 1-Month Boss Fight, Daily Levers, Constraints), anchor coaching, obstacle troubleshooting, and weekly reviews in their own game rules and identity shift rather than generic tips.',
      '',
      '=== LIVE LIVELIKEAMONK SNAPSHOT (RLS-VERIFIED) ===',
      JSON.stringify(liveSnapshot),
    ].join('\n');

    const geminiSteps = cleanedMessages.map((m) => ({
      type: m.role === 'assistant' ? ('model_output' as const) : ('user_input' as const),
      content: [{ type: 'text' as const, text: m.text }],
    }));

    const reqStart = Date.now();

    const streamGeminiModel = async (
      targetModelId: string,
      onDelta: (chunk: string) => void,
      isFallback = false,
      timeoutMs = 95000
    ) => {
      const { apiModel, generationConfig } = resolveGeminiConfig(targetModelId, isFallback);
      const stream = await ai.interactions.create(
        {
          model: apiModel,
          store: false,
          system_instruction: systemInstruction,
          input: geminiSteps,
          stream: true,
          ...(generationConfig ? { generation_config: generationConfig } : {}),
        },
        { maxRetries: 0, timeout: timeoutMs }
      );

      let replyText = '';
      let usage: unknown = null;

      for await (const event of stream) {
        if (event.event_type === 'step.delta') {
          const delta = event.delta as { type?: string; text?: string } | undefined;
          if (delta?.type === 'text' && typeof delta.text === 'string' && delta.text.length > 0) {
            replyText += delta.text;
            onDelta(delta.text);
          }
        } else if (event.event_type === 'interaction.completed') {
          usage = event.interaction?.usage || null;
          if (!replyText && event.interaction?.output_text) {
            replyText = event.interaction.output_text;
            onDelta(replyText);
          }
        } else if (
          event.event_type === 'error' ||
          ['failed', 'cancelled'].includes(String(event.interaction?.status || ''))
        ) {
          const errDetail =
            (event as { error?: { message?: string } }).error?.message ||
            (event.interaction as { error?: { message?: string } } | undefined)?.error?.message ||
            `Gemini interaction ended with status ${event.interaction?.status || 'error'}`;
          throw new Error(String(errDetail));
        }
      }

      return { reply: replyText.trim(), usage };
    };

    if (wantStream) {
      const encoder = new TextEncoder();
      const bodyStream = new ReadableStream({
        async start(controller) {
          let closed = false;
          const sendEvent = (obj: Record<string, unknown>) => {
            if (closed) return;
            try {
              controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));
            } catch {
              closed = true;
            }
          };

          const heartbeat = setInterval(() => {
            if (closed) return;
            try {
              controller.enqueue(encoder.encode(': keepalive\n\n'));
            } catch {
              closed = true;
            }
          }, 8000);

          try {
            let emittedAnyText = false;
            let usedModel = model;
            let fallbackNote = '';
            let finalReply = '';
            let finalUsage: unknown = null;
            const attempts: Array<{ model: string; error: string }> = [];

            const onDelta = (chunk: string) => {
              if (!chunk) return;
              emittedAnyText = true;
              sendEvent({ type: 'delta', text: chunk });
            };

            sendEvent({
              type: 'status',
              model,
              text: `Thinking with ${ALLOWED_MODELS.find((x) => x.id === model)?.label || model}…`,
            });

            try {
              const res = await streamGeminiModel(model, onDelta, false, 95000);
              finalReply = res.reply;
              finalUsage = res.usage;
            } catch (primaryErr) {
              const primaryMsg =
                primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
              attempts.push({ model, error: primaryMsg });

              const shouldFallback =
                !emittedAnyText &&
                Date.now() - reqStart < 90000 &&
                /429|500|502|503|504|RESOURCE_EXHAUSTED|quota|limit:\s*0|high demand|overloaded|timeout|timed out|AbortError|not found|404|permission|403/i.test(
                  primaryMsg
                );

              const chain = FAST_FALLBACKS.filter((m) => m !== model);
              if (shouldFallback && chain.length > 0) {
                for (const fbModel of chain) {
                  if (Date.now() - reqStart >= 105000) break;
                  try {
                    sendEvent({
                      type: 'status',
                      model: fbModel,
                      text: `${model} busy — switching to ${fbModel}…`,
                    });
                    const res = await streamGeminiModel(fbModel, onDelta, true, 30000);
                    usedModel = fbModel;
                    fallbackNote = `${model} was temporarily unavailable. Answered automatically using ${fbModel}.`;
                    finalReply = res.reply;
                    finalUsage = res.usage;
                    break;
                  } catch (fbErr) {
                    const fbMsg = fbErr instanceof Error ? fbErr.message : String(fbErr);
                    attempts.push({ model: fbModel, error: fbMsg });
                  }
                }
              }

              if (!finalReply) {
                const detailText =
                  attempts.length > 1
                    ? 'Gemini API error across models:\n' +
                      attempts.map((a) => `• ${a.model}: ${a.error}`).join('\n')
                    : `Gemini API error (${model}): ${primaryMsg}`;
                sendEvent({ type: 'error', error: detailText });
                return;
              }
            }

            sendEvent({
              type: 'done',
              model: usedModel,
              requestedModel: model,
              fallbackNote: fallbackNote || undefined,
              reply: finalReply,
              usage: finalUsage,
            });
          } catch (streamErr) {
            const msg = streamErr instanceof Error ? streamErr.message : String(streamErr);
            sendEvent({ type: 'error', error: msg });
          } finally {
            clearInterval(heartbeat);
            closed = true;
            try {
              controller.close();
            } catch {
              // Ignore double-close
            }
          }
        },
      });

      return new Response(bodyStream, {
        status: 200,
        headers: {
          ...corsHeaders,
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
        },
      });
    }

    // Non-streaming fallback
    const { apiModel, generationConfig } = resolveGeminiConfig(model, false);
    const interaction = await ai.interactions.create(
      {
        model: apiModel,
        store: false,
        system_instruction: systemInstruction,
        input: geminiSteps,
        ...(generationConfig ? { generation_config: generationConfig } : {}),
      },
      { maxRetries: 0, timeout: 85000 }
    );

    return jsonResp({
      configured: true,
      ok: true,
      reply: interaction.output_text || 'No response text was returned by Gemini.',
      model,
      usage: interaction.usage || null,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Life coach request failed';
    return jsonResp({ configured: true, ok: false, error: message }, 200);
  }
});
