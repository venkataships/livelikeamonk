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
