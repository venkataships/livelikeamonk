import { Capacitor } from '@capacitor/core';
import { NativeBiometric } from '@capgo/capacitor-native-biometric';

// Device-local Screen Lock, Auto-Lock Preferences & Dual Native Face ID / WebAuthn Biometrics

const LOCK_SETTINGS_KEY = 'livelikeamonk.lock_settings.v1';
const LOCK_STATE_KEY = 'livelikeamonk.screen_locked.v1';
const BIOMETRIC_CRED_KEY = 'livelikeamonk.biometric_cred.v1';

export const DEFAULT_LOCK_SETTINGS = {
  timeoutMinutes: 15, // 1, 2, 5, 10, 15, 30, or 0 (Off)
  lockOnTabHide: false, // Recommended on iPhone so reopening always prompts Face ID
};

export const isNativeApp = () => Capacitor.isNativePlatform();
export const isNativeIos = () =>
  Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios';

function bufferToBase64Url(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUint8Array(base64Url) {
  const padded = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function getBiometricLabel() {
  if (isNativeIos()) return 'Face ID';
  if (typeof navigator === 'undefined') return 'Device Biometrics';
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad/i.test(ua)) return 'Face ID / Touch ID';
  if (/Android/i.test(ua)) return 'Face / Fingerprint Unlock';
  if (/Macintosh|Mac OS X/i.test(ua)) return 'Touch ID';
  return 'Device Biometrics';
}

export function loadLockSettings() {
  try {
    const raw = localStorage.getItem(LOCK_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_LOCK_SETTINGS };
    const parsed = JSON.parse(raw);
    const timeout = Number(parsed.timeoutMinutes);
    return {
      timeoutMinutes:
        Number.isFinite(timeout) && timeout >= 0 ? timeout : DEFAULT_LOCK_SETTINGS.timeoutMinutes,
      lockOnTabHide: Boolean(parsed.lockOnTabHide),
    };
  } catch {
    return { ...DEFAULT_LOCK_SETTINGS };
  }
}

export function saveLockSettings(settings) {
  const clean = {
    timeoutMinutes: Number(settings.timeoutMinutes) >= 0 ? Number(settings.timeoutMinutes) : 15,
    lockOnTabHide: Boolean(settings.lockOnTabHide),
  };
  localStorage.setItem(LOCK_SETTINGS_KEY, JSON.stringify(clean));
  return clean;
}

export function isPersistedScreenLocked() {
  try {
    return localStorage.getItem(LOCK_STATE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setPersistedScreenLocked(locked) {
  try {
    if (locked) {
      localStorage.setItem(LOCK_STATE_KEY, '1');
    } else {
      localStorage.removeItem(LOCK_STATE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export async function isPlatformBiometricSupported() {
  try {
    if (Capacitor.isNativePlatform()) {
      const res = await NativeBiometric.isAvailable({ useFallback: true });
      return Boolean(res?.isAvailable || res?.deviceIsSecure);
    }
    if (
      typeof window === 'undefined' ||
      !window.isSecureContext ||
      typeof window.PublicKeyCredential !== 'function'
    ) {
      return false;
    }
    return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export function getSavedBiometricCredential(userId) {
  try {
    const raw = localStorage.getItem(BIOMETRIC_CRED_KEY);
    if (!raw) {
      if (Capacitor.isNativePlatform()) {
        return {
          mode: 'native',
          credentialId: 'native-biometric',
          userId: userId || null,
          rpId: 'native',
        };
      }
      return null;
    }
    const parsed = JSON.parse(raw);
    if (!parsed?.credentialId) return null;
    if (userId && parsed.userId && parsed.userId !== userId) return null;
    if (parsed.mode === 'native') {
      return Capacitor.isNativePlatform() ? parsed : null;
    }
    if (Capacitor.isNativePlatform()) return null;
    if (parsed.rpId && parsed.rpId !== window.location.hostname) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function removeSavedBiometricCredential() {
  try {
    localStorage.removeItem(BIOMETRIC_CRED_KEY);
  } catch {
    // Ignore
  }
}

export async function registerDeviceBiometric(user) {
  const supported = await isPlatformBiometricSupported();
  if (!supported) {
    throw new Error('Face ID / Touch ID is not available on this device.');
  }

  if (Capacitor.isNativePlatform()) {
    await NativeBiometric.verifyIdentity({
      reason: 'Enable Face ID to unlock LiveLikeAMonk',
      title: 'Enable Face ID',
      useFallback: true,
    });

    const saved = {
      mode: 'native',
      credentialId: 'native-biometric',
      userId: user.id,
      email: user.email,
      rpId: 'native',
      createdAt: new Date().toISOString(),
    };
    localStorage.setItem(BIOMETRIC_CRED_KEY, JSON.stringify(saved));
    return saved;
  }

  const challenge = new Uint8Array(32);
  window.crypto.getRandomValues(challenge);
  const rpId = window.location.hostname;
  const userIdBytes = new TextEncoder().encode(
    `livelikeamonk:${user.id || user.email || 'owner'}`
  );

  const credential = await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: {
        name: 'LiveLikeAMonk',
        id: rpId,
      },
      user: {
        id: userIdBytes,
        name: user.email || 'owner@livelikeamonk',
        displayName: user.email || 'LiveLikeAMonk Owner',
      },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 }, // ES256 (Apple Touch ID / Face ID)
        { type: 'public-key', alg: -257 }, // RS256 fallback
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'preferred',
      },
      timeout: 60000,
      attestation: 'none',
    },
  });

  if (!credential || !credential.rawId) {
    throw new Error('Biometric setup was cancelled.');
  }

  const saved = {
    mode: 'webauthn',
    credentialId: bufferToBase64Url(credential.rawId),
    userId: user.id,
    email: user.email,
    rpId,
    createdAt: new Date().toISOString(),
  };

  localStorage.setItem(BIOMETRIC_CRED_KEY, JSON.stringify(saved));
  return saved;
}

export async function verifyDeviceBiometric(userId) {
  if (Capacitor.isNativePlatform()) {
    await NativeBiometric.verifyIdentity({
      reason: 'Unlock LiveLikeAMonk',
      title: 'LiveLikeAMonk',
      useFallback: true,
      maxAttempts: 3,
    });
    try {
      const existing = localStorage.getItem(BIOMETRIC_CRED_KEY);
      if (!existing && userId) {
        localStorage.setItem(
          BIOMETRIC_CRED_KEY,
          JSON.stringify({
            mode: 'native',
            credentialId: 'native-biometric',
            userId,
            rpId: 'native',
            createdAt: new Date().toISOString(),
          })
        );
      }
    } catch {
      // Ignore storage errors
    }
    return true;
  }

  const saved = getSavedBiometricCredential(userId);
  if (!saved) {
    throw new Error('Face ID / Touch ID is not enabled on this device yet.');
  }

  const challenge = new Uint8Array(32);
  window.crypto.getRandomValues(challenge);
  const expectedChallengeB64 = bufferToBase64Url(challenge.buffer);

  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge,
      rpId: saved.rpId || window.location.hostname,
      allowCredentials: [
        {
          id: base64UrlToUint8Array(saved.credentialId),
          type: 'public-key',
          transports: ['internal'],
        },
      ],
      userVerification: 'required',
      timeout: 60000,
    },
  });

  if (!assertion || !assertion.response?.signature || assertion.response.signature.byteLength === 0) {
    throw new Error('Biometric verification failed.');
  }

  const clientDataText = new TextDecoder().decode(assertion.response.clientDataJSON);
  const clientData = JSON.parse(clientDataText);
  if (
    clientData.type !== 'webauthn.get' ||
    clientData.challenge !== expectedChallengeB64 ||
    clientData.origin !== window.location.origin
  ) {
    throw new Error('Biometric challenge verification mismatch.');
  }

  return true;
}
