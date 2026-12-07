import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ShieldCheck,
  Lock,
  Mail,
  KeyRound,
  Smartphone,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  LogOut,
  Flame,
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

export default function AuthVaultGate({ children }) {
  const [phase, setPhase] = useState('loading');
  const phaseRef = useRef('loading');
  const setVaultPhase = useCallback((nextPhase) => {
    phaseRef.current = nextPhase;
    setPhase(nextPhase);
  }, []);
  // phases: 'loading' | 'unconfigured' | 'claim_owner' | 'login' | 'mfa_challenge' | 'password_recovery' | 'ready'

  const [session, setSession] = useState(null);
  const [aalInfo, setAalInfo] = useState({ currentLevel: 'aal1', nextLevel: 'aal1' });
  const [verifiedTotpFactors, setVerifiedTotpFactors] = useState([]);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetMode, setResetMode] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const evaluateVaultState = useCallback(async (overrideSession) => {
    if (!isSupabaseConfigured || !supabase) {
      setVaultPhase('unconfigured');
      return;
    }

    let activeSession = null;
    try {
      activeSession =
        overrideSession !== undefined
          ? overrideSession
          : (await supabase.auth.getSession()).data?.session || null;

      setSession(activeSession);

      if (!activeSession || activeSession.user?.is_anonymous) {
        if (activeSession?.user?.is_anonymous) {
          await supabase.auth.signOut();
        }
        const { data: statusData, error: rpcErr } = await supabase.rpc('get_vault_status');
        const vStatus = !rpcErr && statusData ? statusData : { is_claimed: true, is_owner: false };
        setVaultPhase(vStatus.is_claimed ? 'login' : 'claim_owner');
        return;
      }

      const { data: authedStatus } = await supabase.rpc('get_vault_status');
      if (authedStatus && !authedStatus.is_owner) {
        await supabase.auth.signOut();
        setError('Access denied: LiveLikeAMonk is permanently locked to its single owner.');
        setVaultPhase('login');
        return;
      }

      const [{ data: aal }, { data: factors }] = await Promise.all([
        supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
        supabase.auth.mfa.listFactors(),
      ]);

      const totpVerified = (factors?.totp || []).filter((f) => f.status === 'verified');
      setVerifiedTotpFactors(totpVerified);
      setAalInfo({
        currentLevel: aal?.currentLevel || 'aal1',
        nextLevel: aal?.nextLevel || 'aal1',
      });

      if (aal?.nextLevel === 'aal2' && aal?.currentLevel !== 'aal2') {
        setVaultPhase('mfa_challenge');
        return;
      }

      setVaultPhase('ready');
    } catch (err) {
      // Never kick a persisted active session back to login on a transient offline/wake network blip
      if (activeSession && !activeSession.user?.is_anonymous) {
        if (phaseRef.current === 'ready' || activeSession.user?.aal === 'aal2') {
          setVaultPhase('ready');
          setTimeout(() => {
            evaluateVaultState();
          }, 3000);
          return;
        }
      }
      setError(err?.message || 'Unable to verify vault security state.');
      setVaultPhase('login');
    }
  }, [setVaultPhase]);

  useEffect(() => {
    evaluateVaultState();

    if (!supabase) return undefined;
    const { data: listener } = supabase.auth.onAuthStateChange((event, newSession) => {
      if (event === 'PASSWORD_RECOVERY') {
        setSession(newSession);
        setPhase('password_recovery');
        return;
      }
      if (event === 'SIGNED_OUT') {
        setSession(null);
        evaluateVaultState(null);
        return;
      }
      if (
        event === 'SIGNED_IN' ||
        event === 'MFA_CHALLENGE_VERIFIED' ||
        event === 'TOKEN_REFRESHED'
      ) {
        evaluateVaultState(newSession);
      }
    });

    return () => listener?.subscription?.unsubscribe();
  }, [evaluateVaultState]);

  const handleClaimOwner = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const cleanEmail = email.trim().toLowerCase();
    if (password.length < 10) {
      setError('Use a strong password of at least 10 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const redirectUrl = `${window.location.origin}${window.location.pathname}`;
      const { data, error: signUpErr } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: { emailRedirectTo: redirectUrl },
      });
      if (signUpErr) throw signUpErr;
      if (data?.session) {
        await evaluateVaultState(data.session);
      } else {
        setNotice('Owner account created! Confirm via email, then sign in below.');
        setPhase('login');
      }
    } catch (err) {
      setError(err?.message || 'Could not initialize owner account.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignIn = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      if (resetMode) {
        const redirectUrl = `${window.location.origin}${window.location.pathname}`;
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: redirectUrl,
        });
        if (resetErr) throw resetErr;
        setNotice('Password recovery link sent to your owner email.');
        setResetMode(false);
      } else {
        const { data, error: loginErr } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (loginErr) throw loginErr;
        await evaluateVaultState(data.session);
      }
    } catch (err) {
      setError(err?.message || 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyMfa = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const factor = verifiedTotpFactors[0];
      if (!factor) throw new Error('No verified TOTP factor found on this account.');

      const { data: challengeData, error: chErr } = await supabase.auth.mfa.challenge({
        factorId: factor.id,
      });
      if (chErr) throw chErr;

      const { error: verErr } = await supabase.auth.mfa.verify({
        factorId: factor.id,
        challengeId: challengeData.id,
        code: totpCode.trim(),
      });
      if (verErr) throw verErr;

      setTotpCode('');
      await evaluateVaultState();
    } catch (err) {
      setError(err?.message || 'Invalid 6-digit authenticator code.');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateRecoveredPassword = async (e) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 10) {
      setError('Password must be at least 10 characters.');
      return;
    }
    setBusy(true);
    try {
      const { error: updErr } = await supabase.auth.updateUser({ password: newPassword });
      if (updErr) throw updErr;
      setNewPassword('');
      await evaluateVaultState();
    } catch (err) {
      setError(err?.message || 'Failed to update password.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    if (supabase) await supabase.auth.signOut();
    setSession(null);
    setTotpCode('');
    setPassword('');
    setPhase('login');
  };

  if (phase === 'ready' && session) {
    return children({
      session,
      aalInfo,
      verifiedTotpFactors,
      refreshSecurityState: () => evaluateVaultState(),
      signOut: handleSignOut,
    });
  }

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-zinc-800/80 bg-zinc-950/90 p-6 sm:p-8 shadow-2xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
            <Flame className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-zinc-100">LiveLikeAMonk</h1>
            <p className="text-xs text-zinc-400">
              Private Fitness, Nutrition & Joyful Living Sanctuary
            </p>
          </div>
        </div>

        {phase === 'loading' && (
          <div className="py-10 text-center text-sm text-zinc-400">
            Verifying single-owner vault & TOTP security…
          </div>
        )}

        {phase === 'unconfigured' && (
          <div className="space-y-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
            <p className="font-semibold">Supabase environment variables missing</p>
            <p>
              Set <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
              <code className="font-mono">VITE_SUPABASE_PUBLISHABLE_KEY</code> in{' '}
              <code className="font-mono">.env</code> (or GitHub Actions Variables).
            </p>
          </div>
        )}

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-400" />
            <span>{notice}</span>
          </div>
        )}

        {phase === 'login' && (
          <form onSubmit={handleSignIn} className="space-y-4">
            <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-3 text-xs text-zinc-400 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>
                Uses your existing <strong className="text-zinc-200">VaultLedger</strong> owner
                login & TOTP 2FA (`aal2`), isolated inside dedicated <code className="font-mono">life_*</code> tables.
              </span>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">Owner Email</label>
              <div className="relative">
                <Mail className="h-4 w-4 text-zinc-500 absolute left-3 top-2.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 pl-9 pr-3 py-2 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            {!resetMode && (
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">Password</label>
                <div className="relative">
                  <KeyRound className="h-4 w-4 text-zinc-500 absolute left-3 top-2.5" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900 pl-9 pr-3 py-2 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50 transition"
            >
              <span>{busy ? 'Signing in…' : resetMode ? 'Send Recovery Link' : 'Unlock Sanctuary'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setResetMode((v) => !v);
                setError('');
                setNotice('');
              }}
              className="w-full text-center text-xs text-zinc-500 hover:text-zinc-300"
            >
              {resetMode ? 'Back to password sign-in' : 'Forgot password?'}
            </button>
          </form>
        )}

        {phase === 'claim_owner' && (
          <form onSubmit={handleClaimOwner} className="space-y-4">
            <p className="text-xs text-zinc-400">
              Initialize the single permanent owner account for this vault:
            </p>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Owner email"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100"
            />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 10 chars)"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100"
            />
            <input
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm password"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
            >
              {busy ? 'Sealing Vault…' : 'Claim Permanent Owner Vault'}
            </button>
          </form>
        )}

        {phase === 'mfa_challenge' && (
          <form onSubmit={handleVerifyMfa} className="space-y-4">
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-xs text-emerald-200 flex items-start gap-2.5">
              <Smartphone className="h-4 w-4 mt-0.5 text-emerald-400 shrink-0" />
              <div>
                <p className="font-semibold">TOTP 2FA Required (`aal2`)</p>
                <p className="text-emerald-200/80 mt-0.5">
                  Enter the 6-digit code from your authenticator app to unlock Postgres RLS.
                </p>
              </div>
            </div>

            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              autoFocus
              required
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
              placeholder="000000"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-center font-mono text-xl tracking-[0.4em] text-zinc-100 focus:border-emerald-500 focus:outline-none"
            />

            <button
              type="submit"
              disabled={busy || totpCode.length !== 6}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              <Lock className="h-4 w-4" />
              <span>{busy ? 'Verifying…' : 'Verify 2FA & Enter'}</span>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              className="w-full flex items-center justify-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-300"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>
          </form>
        )}

        {phase === 'password_recovery' && (
          <form onSubmit={handleUpdateRecoveredPassword} className="space-y-4">
            <p className="text-xs text-zinc-400">Choose a new strong owner password:</p>
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 10 chars)"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950"
            >
              {busy ? 'Updating…' : 'Save New Password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
