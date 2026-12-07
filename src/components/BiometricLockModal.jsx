import { useEffect, useState } from 'react';
import {
  X,
  Fingerprint,
  ScanFace,
  ShieldCheck,
  Lock,
  Smartphone,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Bell,
} from 'lucide-react';
import {
  getBiometricLabel,
  getSavedBiometricCredential,
  isNativeApp,
  isPlatformBiometricSupported,
  registerDeviceBiometric,
  removeSavedBiometricCredential,
  verifyDeviceBiometric,
} from '../lib/screenLock';
import {
  loadReminderSettings,
  saveAndScheduleReminders,
  sendTestNotification,
} from '../lib/nativeReminders';

const TIMEOUT_OPTIONS = [
  { value: 0, label: 'Off (Never auto-lock)' },
  { value: 1, label: '1 minute' },
  { value: 5, label: '5 minutes' },
  { value: 15, label: '15 minutes' },
  { value: 30, label: '30 minutes' },
];

export default function BiometricLockModal({
  user,
  aalInfo,
  lockSettings,
  onUpdateLockSettings,
  onLockNow,
  onBiometricStatusChange,
  onClose,
}) {
  const [supported, setSupported] = useState(false);
  const [checking, setChecking] = useState(true);
  const [credential, setCredential] = useState(() => getSavedBiometricCredential(user?.id));
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [reminders, setReminders] = useState(() => loadReminderSettings());
  const [savingReminders, setSavingReminders] = useState(false);
  const nativeMode = isNativeApp();

  const biometricLabel = getBiometricLabel();
  const isMobileFace = /Face/i.test(biometricLabel);

  const formatTimeVal = (h, m) =>
    `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

  const handleToggleOrTimeReminder = async (key, patch) => {
    let next;
    if (key === 'fullPack') {
      next = {
        ...reminders,
        morning: { ...reminders.morning, enabled: true },
        midday: { ...reminders.midday, enabled: true },
        workout: { ...reminders.workout, enabled: true },
        evening: { ...reminders.evening, enabled: true },
        bedtime: { ...reminders.bedtime, enabled: true },
        autopilotInterrupts: true,
      };
    } else if (key === 'autopilotInterrupts') {
      next = { ...reminders, autopilotInterrupts: Boolean(patch) };
    } else {
      next = {
        ...reminders,
        [key]: { ...reminders[key], ...patch },
      };
    }
    setReminders(next);
    setError('');
    setNotice('');
    setSavingReminders(true);
    try {
      const res = await saveAndScheduleReminders(next);
      if (res.native) {
        setNotice(
          res.scheduledCount > 0
            ? `Scheduled ${res.scheduledCount} daily iPhone reminder${res.scheduledCount === 1 ? '' : 's'}!`
            : 'Daily iPhone reminders paused.'
        );
      } else if (key === 'fullPack') {
        setNotice('Full Accountability Pack saved (active inside native iPhone app).');
      } else if (key === 'autopilotInterrupts') {
        setNotice(
          next.autopilotInterrupts
            ? 'Autopilot Interrupt preference saved (active inside native iPhone app).'
            : 'Autopilot Interrupts turned off.'
        );
      }
    } catch (err) {
      setError(err?.message || 'Could not update reminders.');
    } finally {
      setSavingReminders(false);
    }
  };

  const handleTestNotification = async () => {
    setError('');
    setNotice('');
    try {
      await sendTestNotification();
      setNotice('Test notification scheduled — watch your banner in 3 seconds!');
    } catch (err) {
      setError(err?.message || 'Could not send test notification.');
    }
  };

  useEffect(() => {
    let mounted = true;
    (async () => {
      const ok = await isPlatformBiometricSupported();
      if (mounted) {
        setSupported(ok);
        setChecking(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const handleEnableBiometric = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const saved = await registerDeviceBiometric(user);
      setCredential(saved);
      if (onBiometricStatusChange) onBiometricStatusChange(true);
      setNotice(
        `${biometricLabel} enabled on this device! Your session stays signed in — you’ll just tap ${biometricLabel} whenever the screen locks.`
      );
    } catch (err) {
      if (err?.name === 'NotAllowedError') {
        setError(`${biometricLabel} setup was cancelled. Tap again when ready.`);
      } else {
        setError(err?.message || `Could not enable ${biometricLabel}.`);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleTestBiometric = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await verifyDeviceBiometric(user?.id);
      setNotice(`${biometricLabel} verified cleanly on this device!`);
    } catch (err) {
      setError(err?.message || `${biometricLabel} test failed.`);
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveBiometric = () => {
    removeSavedBiometricCredential();
    setCredential(null);
    if (onBiometricStatusChange) onBiometricStatusChange(false);
    setNotice(`${biometricLabel} removed from this device.`);
    setError('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-950 p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-400">
              {isMobileFace ? (
                <ScanFace className="h-4 w-4" />
              ) : (
                <Fingerprint className="h-4 w-4" />
              )}
            </div>
            <div>
              <h3 className="text-sm font-bold text-zinc-100">
                Touch ID / Face ID &amp; Auto-Lock
              </h3>
              <p className="text-[11px] text-zinc-400">
                Stay signed in — unlock privately with device biometrics
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-xs text-emerald-200 flex items-start gap-2.5">
          <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">
              Session Persisted ({aalInfo.currentLevel === 'aal2' ? 'AAL2 2FA Active' : 'Owner RLS'})
            </p>
            <p className="text-emerald-200/80 mt-0.5">
              You do <strong>not</strong> need to re-enter your email, password, or 2FA code on
              future visits. Your browser remembers your encrypted session until you explicitly click
              Sign Out.
            </p>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-400" />
            <span>{notice}</span>
          </div>
        )}

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-zinc-100">
                {biometricLabel} Screen Unlock
              </div>
              <div className="text-[11px] text-zinc-400">
                Uses Apple Secure Enclave / Android Biometrics via WebAuthn on this device.
              </div>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                credential
                  ? 'border border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                  : 'border border-zinc-700 bg-zinc-800 text-zinc-400'
              }`}
            >
              {credential ? 'Enabled' : 'Not Set Up'}
            </span>
          </div>

          {checking ? (
            <p className="text-xs text-zinc-500">Checking device biometric support…</p>
          ) : !supported ? (
            <p className="text-xs text-amber-300">
              Platform biometrics weren’t detected in this browser. Use Safari/Chrome over HTTPS on
              a Mac with Touch ID or phone with Face ID / Fingerprint.
            </p>
          ) : credential ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleTestBiometric}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                {isMobileFace ? (
                  <ScanFace className="h-3.5 w-3.5" />
                ) : (
                  <Fingerprint className="h-3.5 w-3.5" />
                )}
                <span>{busy ? 'Verifying…' : `Test ${biometricLabel}`}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLockNow('Locked manually to test biometric screen lock.');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>Lock Screen Now</span>
              </button>
              <button
                type="button"
                onClick={handleRemoveBiometric}
                className="ml-auto inline-flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-2.5 py-2 text-xs text-rose-300 hover:bg-rose-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Remove</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={handleEnableBiometric}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              {isMobileFace ? (
                <ScanFace className="h-4 w-4" />
              ) : (
                <Fingerprint className="h-4 w-4" />
              )}
              <span>
                {busy
                  ? `Setting up ${biometricLabel}…`
                  : `Enable ${biometricLabel} on This Device`}
              </span>
            </button>
          )}
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 space-y-3 text-xs">
          <div className="font-semibold text-zinc-100">Auto-Lock Behavior (This Device)</div>

          <div className="flex items-center justify-between gap-3">
            <label className="text-zinc-300">Auto-lock after inactivity</label>
            <select
              value={lockSettings.timeoutMinutes}
              onChange={(e) =>
                onUpdateLockSettings({
                  ...lockSettings,
                  timeoutMinutes: Number(e.target.value),
                })
              }
              className="rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-100"
            >
              {TIMEOUT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-start gap-2.5 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={Boolean(lockSettings.lockOnTabHide)}
              onChange={(e) =>
                onUpdateLockSettings({
                  ...lockSettings,
                  lockOnTabHide: e.target.checked,
                })
              }
              className="mt-0.5 rounded"
            />
            <span className="text-zinc-300 leading-relaxed">
              <strong>Lock immediately when switching apps / hiding tab</strong>
              <span className="block text-[11px] text-zinc-500">
                Recommended on iPhone so reopening LiveLikeAMonk always prompts Face ID.
              </span>
            </span>
          </label>
        </div>

        {/* iPhone Daily Reminders (Local Notifications) */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold text-zinc-100">
              <Bell className="h-3.5 w-3.5 text-amber-400" />
              <span>iPhone Daily Reminders (Local Notifications)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={savingReminders}
                onClick={() => handleToggleOrTimeReminder('fullPack')}
                className="rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                Enable Full Accountability Pack
              </button>
              {nativeMode && (
                <button
                  type="button"
                  onClick={handleTestNotification}
                  className="rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[11px] text-zinc-200 hover:bg-zinc-800"
                >
                  Test (3s)
                </button>
              )}
            </div>
          </div>

          {!nativeMode && (
            <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
              Native iPhone app feature — once opened from Xcode on your iPhone, toggle daily Face
              ID + scheduled reminders right here.
            </div>
          )}

          <div className="space-y-2.5">
            {[
              { key: 'morning', label: 'Morning Gameplan (8:30 AM)' },
              { key: 'midday', label: 'Midday Focus & Market Check (1:30 PM)' },
              { key: 'workout', label: 'Never Miss Twice Workout (6:30 PM)' },
              { key: 'evening', label: 'Evening Debrief & Quick Dump (8:30 PM)' },
              { key: 'bedtime', label: 'Phone Outside Bedroom (10:15 PM)' },
            ].map((item) => {
              const cfg = reminders[item.key];
              return (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800/70 bg-zinc-950/50 px-3 py-2"
                >
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={savingReminders}
                      checked={Boolean(cfg.enabled)}
                      onChange={(e) =>
                        handleToggleOrTimeReminder(item.key, { enabled: e.target.checked })
                      }
                      className="rounded"
                    />
                    <span className="text-zinc-200 font-medium">{item.label}</span>
                  </label>
                  <input
                    type="time"
                    disabled={savingReminders}
                    value={formatTimeVal(cfg.hour, cfg.minute)}
                    onChange={(e) => {
                      const [h, m] = e.target.value.split(':').map(Number);
                      if (Number.isFinite(h) && Number.isFinite(m)) {
                        handleToggleOrTimeReminder(item.key, { hour: h, minute: m });
                      }
                    }}
                    className="rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1 text-[11px] tabular-nums text-zinc-100"
                  />
                </div>
              );
            })}

            <label className="flex items-start gap-2.5 cursor-pointer rounded-lg border border-zinc-800/70 bg-zinc-950/50 px-3 py-2.5">
              <input
                type="checkbox"
                disabled={savingReminders}
                checked={Boolean(reminders.autopilotInterrupts)}
                onChange={(e) =>
                  handleToggleOrTimeReminder('autopilotInterrupts', e.target.checked)
                }
                className="mt-0.5 rounded"
              />
              <span className="min-w-0 flex-1">
                <span className="block text-zinc-200 font-medium">
                  Autopilot Interrupts (6× Daily Pattern Breaks)
                </span>
                <span className="block text-[10px] text-zinc-400 mt-0.5">
                  11:00 AM · 1:30 PM · 3:15 PM · 5:00 PM · 7:30 PM · 9:00 PM
                </span>
              </span>
            </label>
          </div>
        </div>

        <div className="rounded-xl border border-sky-500/25 bg-sky-500/10 p-3.5 text-[11px] text-sky-200 flex items-start gap-2.5">
          <Smartphone className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">Native iPhone App &amp; Home Screen Setup:</p>
            <p className="text-sky-200/85 leading-relaxed">
              In the native Xcode iPhone app, <strong>Face ID</strong> auto-prompts on launch and
              supports local daily reminders. On Safari Web, tap{' '}
              <strong>Share → Add to Home Screen</strong>, sign in once inside the Home Screen
              icon, and enable Face ID here.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
