import { useCallback, useEffect, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import {
  Flame,
  Lock,
  Fingerprint,
  ScanFace,
  KeyRound,
  LogOut,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';
import { verifyOwnerPassword } from '../lib/supabase';
import {
  getBiometricLabel,
  getSavedBiometricCredential,
  isNativeApp,
  isPlatformBiometricSupported,
  verifyDeviceBiometric,
} from '../lib/screenLock';

export default function VaultLockScreen({
  user,
  lockReason,
  onUnlock,
  onFullSignOut,
}) {
  const [checkingBiometric, setCheckingBiometric] = useState(true);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [hasBiometricEnrolled, setHasBiometricEnrolled] = useState(false);
  const [showPasswordFallback, setShowPasswordFallback] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [error, setError] = useState('');
  const autoPromptedRef = useRef(false);
  const promptingRef = useRef(false);

  const biometricLabel = getBiometricLabel();
  const isMobileFace = /Face/i.test(biometricLabel);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const supported = await isPlatformBiometricSupported();
        const saved = getSavedBiometricCredential(user?.id);
        if (mounted) {
          setBiometricAvailable(supported);
          // On the native iPhone app, always enable Face ID whenever device supports it
          setHasBiometricEnrolled(isNativeApp() ? Boolean(supported) : Boolean(supported && saved));
        }
      } finally {
        if (mounted) {
          setCheckingBiometric(false);
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, [user?.id]);

  const handleBiometricUnlock = useCallback(async () => {
    if (promptingRef.current) return;
    promptingRef.current = true;
    setError('');
    setBiometricBusy(true);
    try {
      await verifyDeviceBiometric(user?.id);
      onUnlock();
    } catch (err) {
      if (err?.name === 'NotAllowedError') {
        setError(
          `${biometricLabel} prompt was cancelled or timed out. Tap again to retry.`
        );
      } else {
        setError(
          err?.message || `${biometricLabel} verification failed. Tap again to retry.`
        );
      }
    } finally {
      promptingRef.current = false;
      setBiometricBusy(false);
    }
  }, [user?.id, biometricLabel, onUnlock]);

  // On native iOS app, auto-prompt Face ID safely in foreground (initial open + every return from background)
  useEffect(() => {
    if (!isNativeApp() || !hasBiometricEnrolled) return undefined;

    let timerId = null;
    const triggerForegroundFaceId = () => {
      if (document.hidden || promptingRef.current || autoPromptedRef.current) return;
      autoPromptedRef.current = true;
      setError('');
      if (timerId) clearTimeout(timerId);
      timerId = setTimeout(() => {
        if (!document.hidden && !promptingRef.current) {
          handleBiometricUnlock();
        }
      }, 250);
    };

    triggerForegroundFaceId();

    const handleVisibility = () => {
      if (document.hidden) {
        autoPromptedRef.current = false;
      } else {
        triggerForegroundFaceId();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    let appStateHandle = null;
    CapApp.addListener('appStateChange', ({ isActive }) => {
      if (!isActive) {
        autoPromptedRef.current = false;
        if (timerId) clearTimeout(timerId);
      } else {
        triggerForegroundFaceId();
      }
    })
      .then((handle) => {
        appStateHandle = handle;
      })
      .catch(() => {});

    return () => {
      if (timerId) clearTimeout(timerId);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (appStateHandle && typeof appStateHandle.remove === 'function') {
        appStateHandle.remove();
      }
    };
  }, [hasBiometricEnrolled, handleBiometricUnlock]);

  const handlePasswordUnlock = async (e) => {
    e.preventDefault();
    if (!password) return;
    setError('');
    setBusy(true);
    try {
      await verifyOwnerPassword(user?.email || '', password);
      setPassword('');
      onUnlock();
    } catch (err) {
      setError(err?.message || 'Incorrect master password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#09090b] px-4 py-12 text-zinc-100">
      <div className="pointer-events-none absolute top-1/4 h-96 w-96 -translate-y-1/2 rounded-full bg-emerald-500/5 blur-3xl" />

      <div className="relative w-full max-w-md rounded-2xl border border-zinc-800/90 bg-zinc-950/95 p-7 shadow-2xl">
        <div className="mb-6 flex items-center justify-between border-b border-zinc-800/80 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-400">
              <Flame className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight text-zinc-100">LiveLikeAMonk</div>
              <div className="text-[11px] text-zinc-500">Sanctuary Screen Locked</div>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-medium text-amber-300">
            <Lock className="h-2.5 w-2.5" />
            Protected
          </span>
        </div>

        <div className="mb-5">
          <h1 className="text-base font-semibold text-zinc-100">Welcome Back</h1>
          <p className="mt-1 text-xs leading-relaxed text-zinc-400">
            {lockReason || 'Locked automatically for privacy.'} Your session stays signed in for{' '}
            <span className="font-mono text-zinc-300">{user?.email}</span> — no 2FA re-entry needed.
          </p>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {hasBiometricEnrolled && (
          <div className="mb-4 space-y-3">
            <button
              type="button"
              disabled={biometricBusy || busy}
              onClick={handleBiometricUnlock}
              className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-emerald-500 px-4 py-3.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {isMobileFace ? (
                <ScanFace className="h-5 w-5" />
              ) : (
                <Fingerprint className="h-5 w-5" />
              )}
              {biometricBusy ? `Waiting for ${biometricLabel}…` : `Unlock with ${biometricLabel}`}
            </button>

            <div className="text-center">
              <button
                type="button"
                onClick={() => setShowPasswordFallback((v) => !v)}
                className="text-[11px] text-zinc-500 hover:text-zinc-300 transition"
              >
                {showPasswordFallback ? 'Hide master password' : 'Use master password instead'}
              </button>
            </div>
          </div>
        )}

        {!checkingBiometric && (!hasBiometricEnrolled || showPasswordFallback) && (
          <form onSubmit={handlePasswordUnlock} className="space-y-3.5">
            <label className="block text-xs font-medium text-zinc-300">
              Master Password
              <div className="relative mt-1.5">
                <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
                <input
                  type="password"
                  required
                  autoFocus={!hasBiometricEnrolled}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900/70 py-2 pl-9 pr-3 text-sm text-zinc-100 placeholder-zinc-600 focus:border-emerald-500/60 focus:outline-none"
                />
              </div>
            </label>

            <button
              type="submit"
              disabled={busy || biometricBusy}
              className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition disabled:opacity-50 ${
                hasBiometricEnrolled
                  ? 'border border-zinc-700 bg-zinc-900 text-zinc-100 hover:bg-zinc-800'
                  : 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400'
              }`}
            >
              {busy ? 'Verifying Password…' : 'Unlock with Password'}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </form>
        )}

        {!checkingBiometric && biometricAvailable && !hasBiometricEnrolled && (
          <p className="mt-4 rounded-xl border border-zinc-800/80 bg-zinc-900/40 px-3 py-2 text-[11px] text-zinc-400">
            Tip: After unlocking, tap <strong>Biometrics</strong> in the header to enable 1-tap{' '}
            <strong>{biometricLabel}</strong> unlock on this device.
          </p>
        )}

        <div className="mt-5 flex items-center justify-between border-t border-zinc-900 pt-4 text-xs">
          <span className="text-[11px] text-zinc-600">Shortcut: ⌘⇧L to lock anytime</span>
          <button
            type="button"
            onClick={onFullSignOut}
            className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-rose-300"
          >
            <LogOut className="h-3.5 w-3.5" />
            Full Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}
