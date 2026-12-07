import { useCallback, useEffect, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import {
  Flame,
  LayoutDashboard,
  Dumbbell,
  Utensils,
  Home,
  Wind,
  HeartHandshake,
  Sparkles,
  Sun,
  Moon,
  SlidersHorizontal,
  LogOut,
  ShieldCheck,
  RefreshCw,
  Fingerprint,
  Lock,
  LayoutGrid,
  X,
} from 'lucide-react';
import AuthVaultGate from './components/AuthVaultGate';
import VaultLockScreen from './components/VaultLockScreen';
import BiometricLockModal from './components/BiometricLockModal';
import TodayHub from './components/TodayHub';
import WorkoutsTab from './components/WorkoutsTab';
import NutritionTab from './components/NutritionTab';
import ChoresTab from './components/ChoresTab';
import MindfulnessTab from './components/MindfulnessTab';
import JoyHobbiesTab from './components/JoyHobbiesTab';
import CoachTab from './components/CoachTab';
import ProfileSettingsModal from './components/ProfileSettingsModal';
import { supabase } from './lib/supabase';
import { applyTheme, loadTheme, saveTheme } from './lib/theme';
import { getLocalDateStr } from './lib/lifeAnalytics';
import { DOPAMINE_HABIT_MAP } from './lib/dopamineHabits';
import {
  getSavedBiometricCredential,
  isNativeApp,
  isPersistedScreenLocked,
  loadLockSettings,
  saveLockSettings,
  setPersistedScreenLocked,
} from './lib/screenLock';
import { syncNativeStatusBar, triggerLightHaptic } from './lib/nativeReminders';
import {
  STARTER_CHORES,
  STARTER_HOBBIES,
  STARTER_PANTRY_ITEMS,
  STARTER_WORKOUT_TEMPLATES,
} from './lib/starterPack';

const DEFAULT_PROFILE = {
  display_name: 'Monk',
  height_inches: null,
  starting_weight_lbs: null,
  goal_weight_lbs: null,
  age: null,
  protein_target_g: 150,
  calories_target: 2200,
  fiber_target_g: 30,
  veggie_target_servings: 4,
  water_target_oz: 96,
  steps_target: 8500,
  weekly_workout_target: 4,
  screen_time_target_minutes: 120,
  split_rotation: ['push', 'pull', 'legs', 'core'],
  dietary_notes: '',
  north_star: 'Strong body, calm mind, nutrient-rich meals, joyful days.',
  life_game: {},
  reset_protocol: {},
};

function parseHealthSyncUrl(rawUrl) {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl, window.location.origin);
    const isHealthScheme =
      parsed.protocol === 'livelikeamonk:' &&
      (parsed.hostname === 'health-sync' || parsed.pathname.includes('health-sync'));
    const p = parsed.searchParams;
    const rawWeight = p.get('weight') ?? p.get('sync_weight');
    const rawSteps = p.get('steps') ?? p.get('sync_steps');
    const rawSleep = p.get('sleep') ?? p.get('sync_sleep');
    const rawWaist = p.get('waist') ?? p.get('sync_waist');
    const rawScreen = p.get('screen_time') ?? p.get('screentime') ?? p.get('sync_screen_time');
    const rawPickups = p.get('pickups') ?? p.get('sync_pickups');

    if (
      !isHealthScheme &&
      rawWeight === null &&
      rawSteps === null &&
      rawSleep === null &&
      rawWaist === null &&
      rawScreen === null &&
      rawPickups === null
    ) {
      return null;
    }

    const patch = {};
    const summaryParts = [];

    if (rawWeight !== null && rawWeight !== '') {
      const w = Number(rawWeight);
      if (Number.isFinite(w) && w > 40 && w < 600) {
        patch.bodyweight_lbs = Math.round(w * 10) / 10;
        summaryParts.push(`${patch.bodyweight_lbs} lbs`);
      }
    }
    if (rawSteps !== null && rawSteps !== '') {
      const st = Math.round(Number(rawSteps));
      if (Number.isFinite(st) && st >= 0 && st <= 100000) {
        patch.steps = st;
        summaryParts.push(`${st.toLocaleString()} steps`);
      }
    }
    if (rawSleep !== null && rawSleep !== '') {
      const sl = Number(rawSleep);
      if (Number.isFinite(sl) && sl >= 0 && sl <= 24) {
        patch.sleep_hours = Math.round(sl * 10) / 10;
        summaryParts.push(`${patch.sleep_hours}h sleep`);
      }
    }
    if (rawWaist !== null && rawWaist !== '') {
      const wa = Number(rawWaist);
      if (Number.isFinite(wa) && wa > 15 && wa < 80) {
        patch.waist_inches = Math.round(wa * 10) / 10;
        summaryParts.push(`${patch.waist_inches}" waist`);
      }
    }
    if (rawScreen !== null && rawScreen !== '') {
      const sc = Math.round(Number(rawScreen));
      if (Number.isFinite(sc) && sc >= 0 && sc <= 1440) {
        patch.screen_time_minutes = sc;
        const hrs = Math.floor(sc / 60);
        const mins = sc % 60;
        summaryParts.push(`${hrs > 0 ? `${hrs}h ` : ''}${mins}m screen time`);
      }
    }
    if (rawPickups !== null && rawPickups !== '') {
      const pk = Math.round(Number(rawPickups));
      if (Number.isFinite(pk) && pk >= 0 && pk <= 1000) {
        patch.phone_pickups = pk;
        summaryParts.push(`${pk} pickups`);
      }
    }

    if (Object.keys(patch).length === 0) return null;
    return { patch, summary: summaryParts.join(' • ') };
  } catch {
    return null;
  }
}

const TABS = [
  { id: 'today', label: 'Today Hub', icon: LayoutDashboard },
  { id: 'workouts', label: 'Workouts', icon: Dumbbell },
  { id: 'nutrition', label: 'Nutrition & Pantry', icon: Utensils },
  { id: 'chores', label: 'Calm Chores', icon: Home },
  { id: 'mindfulness', label: 'Mind & Impulses', icon: Wind },
  { id: 'joy', label: 'Joy & Hobbies', icon: HeartHandshake },
  { id: 'coach', label: 'Gemini Coach', icon: Sparkles },
];

function SanctuaryShell({ session, aalInfo, signOut }) {
  const [theme, setTheme] = useState(() => loadTheme());
  const [activeTab, setActiveTab] = useState('today');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [biometricModalOpen, setBiometricModalOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  const selectTab = useCallback((tabId) => {
    triggerLightHaptic();
    setActiveTab(tabId);
    setMobileMoreOpen(false);
  }, []);

  // Screen Lock & WebAuthn Touch ID / Face ID state
  const [lockSettings, setLockSettings] = useState(() => loadLockSettings());
  const [isScreenLocked, setIsScreenLocked] = useState(() => isPersistedScreenLocked());
  const [lockReason, setLockReason] = useState(() =>
    isPersistedScreenLocked() ? 'Sanctuary screen remained locked across refresh.' : ''
  );
  const [hasBiometricEnrolled, setHasBiometricEnrolled] = useState(() =>
    Boolean(getSavedBiometricCredential(session?.user?.id))
  );
  const lastActivityAtRef = useRef(Date.now());

  const triggerScreenLock = useCallback((reason = 'Locked automatically due to inactivity.') => {
    setPersistedScreenLocked(true);
    setLockReason(reason);
    setIsScreenLocked(true);
  }, []);

  const handleUnlockScreen = useCallback(() => {
    lastActivityAtRef.current = Date.now();
    setPersistedScreenLocked(false);
    setLockReason('');
    setIsScreenLocked(false);
  }, []);

  const handleUpdateLockSettings = useCallback((nextSettings) => {
    const saved = saveLockSettings(nextSettings);
    setLockSettings(saved);
    lastActivityAtRef.current = Date.now();
  }, []);

  const handleFullSignOut = useCallback(() => {
    setPersistedScreenLocked(false);
    signOut();
  }, [signOut]);

  useEffect(() => {
    setHasBiometricEnrolled(Boolean(getSavedBiometricCredential(session?.user?.id)));
  }, [session?.user?.id]);

  // Activity tracker, auto-lock timer, optional tab-hide lock, and Cmd+Shift+L shortcut
  useEffect(() => {
    if (isScreenLocked) return undefined;

    lastActivityAtRef.current = Date.now();
    let lastTouchWrite = 0;

    const recordActivity = () => {
      const now = Date.now();
      if (now - lastTouchWrite >= 1000) {
        lastTouchWrite = now;
        lastActivityAtRef.current = now;
      }
    };

    const checkIdle = () => {
      const mins = Number(lockSettings.timeoutMinutes);
      if (mins > 0 && Date.now() - lastActivityAtRef.current >= mins * 60 * 1000) {
        triggerScreenLock(`Locked after ${mins} minute${mins === 1 ? '' : 's'} of inactivity.`);
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (lockSettings.lockOnTabHide) {
          triggerScreenLock('Locked automatically when switching apps or hiding tab.');
        }
      } else {
        checkIdle();
      }
    };

    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        triggerScreenLock('Locked via keyboard shortcut (⌘⇧L).');
        return;
      }
      recordActivity();
    };

    window.addEventListener('mousemove', recordActivity, { passive: true });
    window.addEventListener('mousedown', recordActivity, { passive: true });
    window.addEventListener('touchstart', recordActivity, { passive: true });
    window.addEventListener('scroll', recordActivity, { passive: true });
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    const intervalId = setInterval(checkIdle, 15000);

    let appStateHandle = null;
    if (isNativeApp()) {
      CapApp.addListener('appStateChange', ({ isActive }) => {
        if (!isActive) {
          if (lockSettings.lockOnTabHide) {
            triggerScreenLock('Locked automatically when leaving LiveLikeAMonk.');
          }
        } else {
          checkIdle();
        }
      })
        .then((handle) => {
          appStateHandle = handle;
        })
        .catch(() => {});
    }

    return () => {
      window.removeEventListener('mousemove', recordActivity);
      window.removeEventListener('mousedown', recordActivity);
      window.removeEventListener('touchstart', recordActivity);
      window.removeEventListener('scroll', recordActivity);
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearInterval(intervalId);
      if (appStateHandle && typeof appStateHandle.remove === 'function') {
        appStateHandle.remove();
      }
    };
  }, [isScreenLocked, lockSettings.timeoutMinutes, lockSettings.lockOnTabHide, triggerScreenLock]);

  const [todayStr] = useState(() => getLocalDateStr());
  const [loading, setLoading] = useState(true);
  const [seedingStarter, setSeedingStarter] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');
  const [healthSyncNotice, setHealthSyncNotice] = useState('');
  const [pendingHealthSync, setPendingHealthSync] = useState(null);

  // Vault State
  const [profile, setProfile] = useState(DEFAULT_PROFILE);
  const [checkins, setCheckins] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [workoutLogs, setWorkoutLogs] = useState([]);
  const [meals, setMeals] = useState([]);
  const [pantryItems, setPantryItems] = useState([]);
  const [chores, setChores] = useState([]);
  const [impulseLogs, setImpulseLogs] = useState([]);
  const [hobbies, setHobbies] = useState([]);
  const [joyLogs, setJoyLogs] = useState([]);

  // Cross-tab bridges
  const [pendingWorkoutSplit, setPendingWorkoutSplit] = useState('');
  const [coachBridge, setCoachBridge] = useState({ mode: 'kitchen', prompt: '' });

  useEffect(() => {
    applyTheme(theme);
    syncNativeStatusBar(theme);
  }, [theme]);

  const fetchAllData = useCallback(async () => {
    setLoading(true);
    setErrorBanner('');
    try {
      const [
        profRes,
        chkRes,
        tplRes,
        wkRes,
        mealRes,
        panRes,
        chRes,
        impRes,
        hobRes,
        joyRes,
      ] = await Promise.all([
        supabase.from('life_profile').select('*').maybeSingle(),
        supabase
          .from('life_daily_checkins')
          .select('*')
          .order('log_date', { ascending: false })
          .limit(60),
        supabase
          .from('life_workout_templates')
          .select('*')
          .order('sort_order', { ascending: true }),
        supabase
          .from('life_workout_logs')
          .select('*')
          .order('workout_date', { ascending: false })
          .limit(90),
        supabase
          .from('life_meals')
          .select('*')
          .order('meal_date', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(120),
        supabase
          .from('life_pantry_items')
          .select('*')
          .order('category', { ascending: true })
          .order('name', { ascending: true }),
        supabase.from('life_chores').select('*').order('created_at', { ascending: true }),
        supabase
          .from('life_impulse_logs')
          .select('*')
          .order('logged_at', { ascending: false })
          .limit(60),
        supabase.from('life_hobbies').select('*').order('created_at', { ascending: true }),
        supabase
          .from('life_joy_logs')
          .select('*')
          .order('log_date', { ascending: false })
          .limit(60),
      ]);

      if (profRes.error) throw profRes.error;

      if (profRes.data) {
        setProfile(profRes.data);
      } else {
        const { data: initProf } = await supabase
          .from('life_profile')
          .upsert({ user_id: session.user.id, ...DEFAULT_PROFILE })
          .select('*')
          .single();
        if (initProf) setProfile(initProf);
      }

      setCheckins(chkRes.data || []);
      setTemplates(tplRes.data || []);
      setWorkoutLogs(wkRes.data || []);
      setMeals(mealRes.data || []);
      setPantryItems(panRes.data || []);
      setChores(chRes.data || []);
      setImpulseLogs(impRes.data || []);
      setHobbies(hobRes.data || []);
      setJoyLogs(joyRes.data || []);
    } catch (err) {
      setErrorBanner(err?.message || 'Could not load LiveLikeAMonk data.');
    } finally {
      setLoading(false);
    }
  }, [session.user.id]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  const handleLoadStarterBlueprint = async () => {
    setSeedingStarter(true);
    setErrorBanner('');
    try {
      const ops = [];
      if (templates.length === 0) {
        ops.push(supabase.from('life_workout_templates').insert(STARTER_WORKOUT_TEMPLATES));
      }
      if (pantryItems.length === 0) {
        ops.push(supabase.from('life_pantry_items').insert(STARTER_PANTRY_ITEMS));
      }
      if (chores.length === 0) {
        ops.push(supabase.from('life_chores').insert(STARTER_CHORES));
      }
      if (hobbies.length === 0) {
        ops.push(supabase.from('life_hobbies').insert(STARTER_HOBBIES));
      }
      await Promise.all(ops);
      await fetchAllData();
    } catch (err) {
      setErrorBanner(err?.message || 'Failed to seed starter blueprint.');
    } finally {
      setSeedingStarter(false);
    }
  };

  // CRUD Handlers
  const handleSaveProfile = async (patch) => {
    const { data, error } = await supabase
      .from('life_profile')
      .upsert(
        { user_id: session.user.id, ...profile, ...patch, updated_at: new Date().toISOString() },
        { onConflict: 'user_id' }
      )
      .select('*')
      .single();
    if (error) {
      setErrorBanner(error.message);
      return;
    }
    if (data) setProfile(data);
  };

  const handleSaveCheckin = async (payload) => {
    const existing = checkins.find((c) => c.log_date === payload.log_date);
    const merged = {
      ...(existing || {}),
      ...payload,
      user_id: session.user.id,
      updated_at: new Date().toISOString(),
    };
    delete merged.id;

    const { data, error } = await supabase
      .from('life_daily_checkins')
      .upsert(merged, { onConflict: 'user_id,log_date' })
      .select('*')
      .single();

    if (error) {
      setErrorBanner(error.message);
      return;
    }
    if (data) {
      setCheckins((prev) => {
        const filtered = prev.filter((c) => c.log_date !== data.log_date);
        return [data, ...filtered].sort((a, b) =>
          String(b.log_date).localeCompare(String(a.log_date))
        );
      });
    }
  };

  // Capture Apple Health Shortcut deep-links (livelikeamonk://health-sync?...) or web query params
  useEffect(() => {
    const webParsed = parseHealthSyncUrl(window.location.href);
    if (webParsed) {
      setPendingHealthSync(webParsed);
      const cleanUrl = `${window.location.pathname}${window.location.hash || ''}`;
      window.history.replaceState({}, document.title, cleanUrl);
    }

    if (!isNativeApp()) return undefined;

    CapApp.getLaunchUrl()
      .then((res) => {
        if (res?.url) {
          const parsed = parseHealthSyncUrl(res.url);
          if (parsed) setPendingHealthSync(parsed);
        }
      })
      .catch(() => {});

    let urlHandle = null;
    CapApp.addListener('appUrlOpen', ({ url }) => {
      const parsed = parseHealthSyncUrl(url);
      if (parsed) setPendingHealthSync(parsed);
    })
      .then((handle) => {
        urlHandle = handle;
      })
      .catch(() => {});

    return () => {
      if (urlHandle && typeof urlHandle.remove === 'function') {
        urlHandle.remove();
      }
    };
  }, []);

  // Apply queued Apple Health sync safely once initial checkins have loaded
  useEffect(() => {
    if (loading || !pendingHealthSync) return;
    const { patch, summary } = pendingHealthSync;
    setPendingHealthSync(null);
    handleSaveCheckin({ log_date: todayStr, ...patch }).then(() => {
      setHealthSyncNotice(`Synced from Apple Health: ${summary}`);
      setTimeout(() => setHealthSyncNotice(''), 6000);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, pendingHealthSync, todayStr]);

  const handleSaveWorkoutLog = async (payload) => {
    const { data, error } = await supabase
      .from('life_workout_logs')
      .insert(payload)
      .select('*')
      .single();
    if (error) {
      setErrorBanner(error.message);
      return;
    }
    if (data) setWorkoutLogs((prev) => [data, ...prev]);
  };

  const handleDeleteWorkoutLog = async (id) => {
    await supabase.from('life_workout_logs').delete().eq('id', id);
    setWorkoutLogs((prev) => prev.filter((w) => w.id !== id));
  };

  const handleSaveTemplate = async (tpl) => {
    if (tpl.id) {
      const { data } = await supabase
        .from('life_workout_templates')
        .update({
          name: tpl.name,
          estimated_minutes: tpl.estimated_minutes,
          exercises: tpl.exercises,
        })
        .eq('id', tpl.id)
        .select('*')
        .single();
      if (data) {
        setTemplates((prev) => prev.map((x) => (x.id === data.id ? data : x)));
      }
    } else {
      const { data } = await supabase
        .from('life_workout_templates')
        .insert({
          split_key: tpl.split_key,
          name: tpl.name,
          is_rescue: tpl.is_rescue,
          estimated_minutes: tpl.estimated_minutes,
          exercises: tpl.exercises,
          sort_order: tpl.sort_order,
        })
        .select('*')
        .single();
      if (data) setTemplates((prev) => [...prev, data]);
    }
  };

  const handleAddMeal = async (payload) => {
    const { data, error } = await supabase
      .from('life_meals')
      .insert(payload)
      .select('*')
      .single();
    if (error) {
      setErrorBanner(error.message);
      return;
    }
    if (data) setMeals((prev) => [data, ...prev]);
  };

  const handleDeleteMeal = async (id) => {
    await supabase.from('life_meals').delete().eq('id', id);
    setMeals((prev) => prev.filter((m) => m.id !== id));
  };

  const handleAddPantryItem = async (payload) => {
    const { data, error } = await supabase
      .from('life_pantry_items')
      .insert(payload)
      .select('*')
      .single();
    if (error) {
      setErrorBanner(error.message);
      return;
    }
    if (data) setPantryItems((prev) => [...prev, data]);
  };

  const handleCyclePantryStatus = async (id, nextStatus) => {
    const { data } = await supabase
      .from('life_pantry_items')
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select('*')
      .single();
    if (data) {
      setPantryItems((prev) => prev.map((p) => (p.id === id ? data : p)));
    }
  };

  const handleDeletePantryItem = async (id) => {
    await supabase.from('life_pantry_items').delete().eq('id', id);
    setPantryItems((prev) => prev.filter((p) => p.id !== id));
  };

  const handleCompleteChore = async (chore) => {
    const nextStreak = (Number(chore.streak_count) || 0) + 1;
    const { data } = await supabase
      .from('life_chores')
      .update({ last_completed_date: todayStr, streak_count: nextStreak })
      .eq('id', chore.id)
      .select('*')
      .single();
    if (data) {
      setChores((prev) => prev.map((c) => (c.id === chore.id ? data : c)));
    }
  };

  const handleAddChore = async (payload) => {
    const { data } = await supabase
      .from('life_chores')
      .insert(payload)
      .select('*')
      .single();
    if (data) setChores((prev) => [...prev, data]);
  };

  const handleDeleteChore = async (id) => {
    await supabase.from('life_chores').delete().eq('id', id);
    setChores((prev) => prev.filter((c) => c.id !== id));
  };

  const handleAddImpulseLog = async (payload) => {
    const { data } = await supabase
      .from('life_impulse_logs')
      .insert(payload)
      .select('*')
      .single();
    if (data) setImpulseLogs((prev) => [data, ...prev]);
  };

  const handleDeleteImpulseLog = async (id) => {
    await supabase.from('life_impulse_logs').delete().eq('id', id);
    setImpulseLogs((prev) => prev.filter((i) => i.id !== id));
  };

  const handleAddHobby = async (payload) => {
    const { data } = await supabase
      .from('life_hobbies')
      .insert(payload)
      .select('*')
      .single();
    if (data) setHobbies((prev) => [...prev, data]);
  };

  const handleDeleteHobby = async (id) => {
    await supabase.from('life_hobbies').delete().eq('id', id);
    setHobbies((prev) => prev.filter((h) => h.id !== id));
  };

  const handleLogJoySession = async ({ hobby, log_date, activity, duration_minutes, joy_rating, note }) => {
    const { data: joyRow } = await supabase
      .from('life_joy_logs')
      .insert({
        hobby_id: hobby?.id || null,
        log_date,
        activity,
        duration_minutes,
        joy_rating,
        note,
      })
      .select('*')
      .single();
    if (joyRow) setJoyLogs((prev) => [joyRow, ...prev]);

    if (hobby?.id) {
      const { data: updatedHobby } = await supabase
        .from('life_hobbies')
        .update({
          sessions_logged: (Number(hobby.sessions_logged) || 0) + 1,
          last_enjoyed_date: log_date,
        })
        .eq('id', hobby.id)
        .select('*')
        .single();
      if (updatedHobby) {
        setHobbies((prev) => prev.map((h) => (h.id === hobby.id ? updatedHobby : h)));
      }
    }
  };

  const handleDeleteJoyLog = async (id) => {
    await supabase.from('life_joy_logs').delete().eq('id', id);
    setJoyLogs((prev) => prev.filter((j) => j.id !== id));
  };

  const handleExportBackup = () => {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            exported_at: new Date().toISOString(),
            app: 'LiveLikeAMonk',
            profile,
            checkins,
            templates,
            workoutLogs,
            meals,
            pantryItems,
            chores,
            impulseLogs,
            hobbies,
            joyLogs,
          },
          null,
          2
        ),
      ],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `livelikeamonk-backup-${todayStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const launchWorkout = (splitKey) => {
    setPendingWorkoutSplit(splitKey);
    setActiveTab('workouts');
  };

  const askCoach = (mode, prompt) => {
    setCoachBridge({ mode, prompt });
    setActiveTab('coach');
  };

  const handleApplyQuickLog = async (parsed, localTime) => {
    const existingCheckin = checkins.find((c) => c.log_date === todayStr) || null;
    const patch = parsed?.checkin_patch || {};
    const dopamineToAdd = Array.isArray(parsed?.dopamine_habits_to_add)
      ? parsed.dopamine_habits_to_add
      : [];

    const checkinUpdate = {};
    const appliedItems = [];

    const directFields = [
      ['wake_time', (v) => `Woke up ${v}`],
      ['morning_phone_minutes', (v) => (Number(v) === 0 ? 'Phone-free morning' : `Morning phone ${v}m`)],
      ['sunlight_done', (v) => (v ? 'Morning sunlight' : null)],
      ['sleep_hours', (v) => `${v}h sleep`],
      ['sleep_quality', (v) => `Sleep ${v}/5`],
      ['energy_level', (v) => `Energy ${v}/5`],
      ['soreness_level', (v) => `Soreness ${v}/5`],
      ['mood_score', (v) => `Mood ${v}/5`],
      ['bodyweight_lbs', (v) => `${v} lbs`],
      ['waist_inches', (v) => `${v}" waist`],
      ['screen_time_minutes', (v) => `Screen time ${v}m`],
      ['phone_pickups', (v) => `${v} pickups`],
      ['gratitude_note', () => 'Gratitude note'],
      ['win_of_day', () => 'Win of the day'],
    ];

    for (const [key, formatter] of directFields) {
      const val = patch[key];
      if (val !== null && val !== undefined && val !== '') {
        checkinUpdate[key] = val;
        const label = formatter(val);
        if (label) appliedItems.push(label);
      }
    }

    if (patch.water_oz_delta !== null && patch.water_oz_delta !== undefined) {
      const delta = Math.max(0, Number(patch.water_oz_delta) || 0);
      if (delta > 0) {
        checkinUpdate.water_oz = (Number(existingCheckin?.water_oz) || 0) + delta;
        appliedItems.push(`+${delta} oz water`);
      }
    }

    if (patch.steps_total !== null && patch.steps_total !== undefined) {
      checkinUpdate.steps = Math.max(0, Number(patch.steps_total) || 0);
      appliedItems.push(`${checkinUpdate.steps.toLocaleString()} steps`);
    } else if (patch.steps_delta !== null && patch.steps_delta !== undefined) {
      const delta = Math.max(0, Number(patch.steps_delta) || 0);
      if (delta > 0) {
        checkinUpdate.steps = (Number(existingCheckin?.steps) || 0) + delta;
        appliedItems.push(`+${delta.toLocaleString()} steps`);
      }
    }

    if (patch.mindfulness_minutes_delta !== null && patch.mindfulness_minutes_delta !== undefined) {
      const delta = Math.max(0, Number(patch.mindfulness_minutes_delta) || 0);
      if (delta > 0) {
        checkinUpdate.mindfulness_minutes =
          (Number(existingCheckin?.mindfulness_minutes) || 0) + delta;
        appliedItems.push(`+${delta}m mindfulness`);
      }
    }

    if (patch.journal_snippet) {
      const stamp = localTime ? `[${localTime}] ` : '';
      const entryLine = `${stamp}${patch.journal_snippet}`;
      checkinUpdate.journal_entry = existingCheckin?.journal_entry
        ? `${existingCheckin.journal_entry}\n${entryLine}`
        : entryLine;
      appliedItems.push('Journal note');
    }

    if (dopamineToAdd.length > 0) {
      const existingHabits = Array.isArray(existingCheckin?.dopamine_habits)
        ? existingCheckin.dopamine_habits
        : [];
      const mergedHabits = Array.from(new Set([...existingHabits, ...dopamineToAdd]));
      if (mergedHabits.length !== existingHabits.length) {
        checkinUpdate.dopamine_habits = mergedHabits;
        for (const id of dopamineToAdd) {
          if (!existingHabits.includes(id)) {
            appliedItems.push(DOPAMINE_HABIT_MAP[id]?.label || id);
          }
        }
      }
    }

    const leversToMark = Array.isArray(parsed?.completed_levers_to_mark)
      ? parsed.completed_levers_to_mark
      : [];
    if (leversToMark.length > 0) {
      const existingLevers = Array.isArray(existingCheckin?.completed_levers)
        ? existingCheckin.completed_levers
        : [];
      const mergedLevers = Array.from(new Set([...existingLevers, ...leversToMark]));
      if (mergedLevers.length !== existingLevers.length) {
        checkinUpdate.completed_levers = mergedLevers;
        for (const lever of leversToMark) {
          if (!existingLevers.includes(lever)) {
            appliedItems.push(`Lever: ${lever}`);
          }
        }
      }
    }

    if (Object.keys(checkinUpdate).length > 0) {
      await handleSaveCheckin({ log_date: todayStr, ...checkinUpdate });
    }

    for (const m of parsed?.meals || []) {
      await handleAddMeal({ meal_date: todayStr, ...m });
      appliedItems.push(`Meal: ${m.description} (${m.protein_g}g P)`);
    }

    for (const w of parsed?.workouts || []) {
      await handleSaveWorkoutLog({ workout_date: todayStr, exercises: [], ...w });
      appliedItems.push(`Workout: ${w.title}`);
    }

    for (const imp of parsed?.impulses || []) {
      await handleAddImpulseLog({
        log_date: todayStr,
        occurred_time: imp.occurred_time || '',
        swap_action: '',
        takeaway: '',
        ...imp,
      });
      appliedItems.push(`Mindfulness: ${imp.description}`);
    }

    for (const j of parsed?.joy_activities || []) {
      await handleLogJoySession({ hobby: null, log_date: todayStr, ...j });
      appliedItems.push(`Joy: ${j.activity}`);
    }

    return appliedItems;
  };

  const handleResetAllLifeData = async () => {
    setErrorBanner('');
    const uid = session.user.id;
    const lifeTables = [
      'life_coach_messages',
      'life_coach_threads',
      'life_joy_logs',
      'life_hobbies',
      'life_impulse_logs',
      'life_chores',
      'life_pantry_items',
      'life_meals',
      'life_workout_logs',
      'life_workout_templates',
      'life_daily_checkins',
      'life_profile',
    ];
    try {
      for (const table of lifeTables) {
        const { error } = await supabase.from(table).delete().eq('user_id', uid);
        if (error) throw new Error(`${table}: ${error.message}`);
      }
      setProfile(DEFAULT_PROFILE);
      setCheckins([]);
      setTemplates([]);
      setWorkoutLogs([]);
      setMeals([]);
      setPantryItems([]);
      setChores([]);
      setImpulseLogs([]);
      setHobbies([]);
      setJoyLogs([]);
      setHealthSyncNotice('All LiveLikeAMonk data cleared — ready for a fresh start!');
      setTimeout(() => setHealthSyncNotice(''), 6000);
    } catch (err) {
      setErrorBanner(err?.message || 'Could not clear LiveLikeAMonk data.');
    }
  };

  const isStarterEmpty =
    !loading &&
    templates.length === 0 &&
    pantryItems.length === 0 &&
    chores.length === 0 &&
    hobbies.length === 0;

  if (isScreenLocked) {
    return (
      <VaultLockScreen
        user={session.user}
        lockReason={lockReason}
        onUnlock={handleUnlockScreen}
        onFullSignOut={handleFullSignOut}
      />
    );
  }

  const moreTabActive = ['mindfulness', 'chores', 'joy'].includes(activeTab);

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[#09090b] text-zinc-100">
      {/* Top Fixed (Mobile) / Sticky (Desktop) Bar */}
      <header className="fixed top-0 inset-x-0 md:sticky z-30 border-b border-zinc-800/60 bg-[#09090b]/95 backdrop-blur-lg">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-safe pb-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
              <Flame className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-bold tracking-tight text-zinc-100">
                  LiveLikeAMonk
                </h1>
                <span className="hidden md:inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                  <ShieldCheck className="h-3 w-3" />
                  {aalInfo.currentLevel === 'aal2' ? 'AAL2 Locked' : 'Owner RLS'}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 hidden md:block">
                Fitness • Whole-Food Nutrition • Calm Space • Joyful Life
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={fetchAllData}
              className="hidden md:inline-flex rounded-xl border border-zinc-800/80 bg-zinc-900/70 p-2 text-zinc-400 hover:text-zinc-200"
              title="Refresh data"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => setTheme((t) => saveTheme(t === 'dark' ? 'light' : 'dark'))}
              className="rounded-xl border border-zinc-800/80 bg-zinc-900/70 p-2 text-zinc-400 hover:text-zinc-200"
              title="Toggle Dark / Light theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setBiometricModalOpen(true)}
              className="hidden md:inline-flex relative items-center gap-1.5 rounded-xl border border-zinc-800/80 bg-zinc-900/70 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
              title="Touch ID / Face ID & Auto-Lock"
            >
              <Fingerprint className={`h-3.5 w-3.5 ${hasBiometricEnrolled ? 'text-emerald-400' : ''}`} />
              <span>Biometrics</span>
              {hasBiometricEnrolled && (
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              )}
            </button>
            <button
              type="button"
              onClick={() => triggerScreenLock('Locked manually.')}
              className="rounded-xl border border-zinc-800/80 bg-zinc-900/70 p-2 text-zinc-400 hover:text-emerald-400"
              title="Lock screen (⌘⇧L)"
            >
              <Lock className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="hidden md:inline-flex items-center gap-1.5 rounded-xl border border-zinc-800/80 bg-zinc-900/70 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Targets</span>
            </button>
            <button
              type="button"
              onClick={handleFullSignOut}
              className="hidden md:inline-flex rounded-xl border border-zinc-800/80 bg-zinc-900/70 p-2 text-zinc-400 hover:text-rose-400"
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Desktop Navigation Tabs */}
        <div className="hidden md:flex mx-auto max-w-7xl px-4 sm:px-6 pb-2.5 items-center gap-1.5 overflow-x-auto">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => selectTab(tab.id)}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition ${
                  active
                    ? 'bg-emerald-500 text-zinc-950 font-semibold shadow-sm'
                    : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="w-full mx-auto max-w-7xl px-3.5 sm:px-6 pt-mobile-header pb-24 md:pb-8">
        {healthSyncNotice && (
          <div className="mb-4 rounded-xl border border-emerald-500/35 bg-emerald-500/15 p-3 text-xs text-emerald-200">
            ✨ {healthSyncNotice}
          </div>
        )}
        {errorBanner && (
          <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
            {errorBanner}
          </div>
        )}

        {activeTab === 'today' && (
          <TodayHub
            supabase={supabase}
            todayStr={todayStr}
            profile={profile}
            checkins={checkins}
            workoutLogs={workoutLogs}
            meals={meals}
            chores={chores}
            impulseLogs={impulseLogs}
            joyLogs={joyLogs}
            isStarterEmpty={isStarterEmpty}
            seedingStarter={seedingStarter}
            onLoadStarterBlueprint={handleLoadStarterBlueprint}
            onSaveCheckin={handleSaveCheckin}
            onAddImpulseLog={handleAddImpulseLog}
            onApplyQuickLog={handleApplyQuickLog}
            onOpenLifeGame={() => selectTab('mindfulness')}
            onOpenTab={setActiveTab}
            onLaunchWorkout={launchWorkout}
            onAskCoach={askCoach}
          />
        )}

        {activeTab === 'workouts' && (
          <WorkoutsTab
            todayStr={todayStr}
            profile={profile}
            templates={templates}
            workoutLogs={workoutLogs}
            initialSplit={pendingWorkoutSplit}
            onConsumedInitialSplit={() => setPendingWorkoutSplit('')}
            onSaveWorkoutLog={handleSaveWorkoutLog}
            onDeleteWorkoutLog={handleDeleteWorkoutLog}
            onSaveTemplate={handleSaveTemplate}
            onAskCoach={askCoach}
          />
        )}

        {activeTab === 'nutrition' && (
          <NutritionTab
            supabase={supabase}
            todayStr={todayStr}
            profile={profile}
            meals={meals}
            pantryItems={pantryItems}
            onAddMeal={handleAddMeal}
            onDeleteMeal={handleDeleteMeal}
            onAddPantryItem={handleAddPantryItem}
            onCyclePantryStatus={handleCyclePantryStatus}
            onDeletePantryItem={handleDeletePantryItem}
            onAskCoach={askCoach}
          />
        )}

        {activeTab === 'chores' && (
          <ChoresTab
            todayStr={todayStr}
            chores={chores}
            onCompleteChore={handleCompleteChore}
            onAddChore={handleAddChore}
            onDeleteChore={handleDeleteChore}
          />
        )}

        {activeTab === 'mindfulness' && (
          <MindfulnessTab
            todayStr={todayStr}
            profile={profile}
            checkins={checkins}
            impulseLogs={impulseLogs}
            onSaveProfile={handleSaveProfile}
            onOpenReminders={() => setBiometricModalOpen(true)}
            onSaveCheckin={handleSaveCheckin}
            onAddImpulseLog={handleAddImpulseLog}
            onDeleteImpulseLog={handleDeleteImpulseLog}
            onAskCoach={askCoach}
          />
        )}

        {activeTab === 'joy' && (
          <JoyHobbiesTab
            todayStr={todayStr}
            hobbies={hobbies}
            joyLogs={joyLogs}
            onAddHobby={handleAddHobby}
            onDeleteHobby={handleDeleteHobby}
            onLogJoySession={handleLogJoySession}
            onDeleteJoyLog={handleDeleteJoyLog}
            onAskCoach={askCoach}
          />
        )}

        {activeTab === 'coach' && (
          <CoachTab
            supabase={supabase}
            todayStr={todayStr}
            initialMode={coachBridge.mode}
            initialPrompt={coachBridge.prompt}
            onConsumedPrompt={() => setCoachBridge((prev) => ({ ...prev, prompt: '' }))}
          />
        )}
      </main>

      {settingsOpen && (
        <ProfileSettingsModal
          profile={profile}
          onClose={() => setSettingsOpen(false)}
          onSaveProfile={handleSaveProfile}
          onExportBackup={handleExportBackup}
          onResetAllData={handleResetAllLifeData}
        />
      )}

      {biometricModalOpen && (
        <BiometricLockModal
          user={session.user}
          aalInfo={aalInfo}
          lockSettings={lockSettings}
          onUpdateLockSettings={handleUpdateLockSettings}
          onLockNow={triggerScreenLock}
          onBiometricStatusChange={setHasBiometricEnrolled}
          onClose={() => setBiometricModalOpen(false)}
        />
      )}

      {/* Mobile "More" Bottom Sheet */}
      {mobileMoreOpen && (
        <div
          className="md:hidden fixed inset-0 z-40 flex items-end bg-black/75"
          onClick={() => setMobileMoreOpen(false)}
        >
          <div
            className="w-full rounded-t-3xl border-t border-zinc-800 bg-zinc-950 p-5 pb-safe space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-1">
              <span className="text-sm font-bold text-zinc-100">More Sanctuary Pillars</span>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {[
                { id: 'mindfulness', label: 'Mind & Impulses', icon: Wind, sub: 'Journal, HALT & Urge Surfing' },
                { id: 'chores', label: 'Calm Chores', icon: Home, sub: '10-Min Tidy Sprint & Upkeep' },
                { id: 'joy', label: 'Joy & Hobbies', icon: HeartHandshake, sub: '5-Min / 30-Min / Weekend Menu' },
              ].map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectTab(item.id)}
                    className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition ${
                      active
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                        : 'border-zinc-800 bg-zinc-900/60 text-zinc-200'
                    }`}
                  >
                    <Icon className={`h-5 w-5 ${active ? 'text-emerald-400' : 'text-zinc-400'}`} />
                    <div>
                      <div className="text-xs font-semibold">{item.label}</div>
                      <div className="text-[11px] text-zinc-400">{item.sub}</div>
                    </div>
                  </button>
                );
              })}

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    triggerLightHaptic();
                    setMobileMoreOpen(false);
                    setBiometricModalOpen(true);
                  }}
                  className="flex items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-xs font-medium text-zinc-200"
                >
                  <Fingerprint className="h-4 w-4 text-emerald-400" />
                  <span>Face ID &amp; Reminders</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerLightHaptic();
                    setMobileMoreOpen(false);
                    setSettingsOpen(true);
                  }}
                  className="flex items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-xs font-medium text-zinc-200"
                >
                  <SlidersHorizontal className="h-4 w-4 text-sky-400" />
                  <span>Targets &amp; Baseline</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerLightHaptic();
                    setMobileMoreOpen(false);
                    fetchAllData();
                  }}
                  className="flex items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-xs font-medium text-zinc-300"
                >
                  <RefreshCw className={`h-4 w-4 text-zinc-400 ${loading ? 'animate-spin' : ''}`} />
                  <span>Refresh Sync</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMoreOpen(false);
                    handleFullSignOut();
                  }}
                  className="flex items-center justify-center gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2.5 text-xs font-medium text-rose-300"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Native-Style Bottom Tab Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-zinc-800/80 bg-[#09090b]/90 backdrop-blur-lg pb-safe">
        <div className="grid grid-cols-5 px-2 pt-1.5">
          {[
            { id: 'today', label: 'Today', icon: LayoutDashboard },
            { id: 'workouts', label: 'Workouts', icon: Dumbbell },
            { id: 'nutrition', label: 'Nutrition', icon: Utensils },
            { id: 'coach', label: 'Coach', icon: Sparkles },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id && !mobileMoreOpen;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 py-1 text-[10px] font-medium transition ${
                  active ? 'text-emerald-400' : 'text-zinc-400'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              triggerLightHaptic();
              setMobileMoreOpen((v) => !v);
            }}
            className={`flex flex-col items-center justify-center gap-1 py-1 text-[10px] font-medium transition ${
              moreTabActive || mobileMoreOpen ? 'text-emerald-400' : 'text-zinc-400'
            }`}
          >
            <LayoutGrid className="h-5 w-5" />
            <span>More</span>
          </button>
        </div>
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <AuthVaultGate>
      {(authProps) => <SanctuaryShell {...authProps} />}
    </AuthVaultGate>
  );
}
