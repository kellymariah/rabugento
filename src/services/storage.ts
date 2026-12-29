import type { ActiveSession, RabugentoSettings, SessionRecord } from '../types/rabugento';

const SETTINGS_KEY = 'rabugento:settings:v1';
const HISTORY_KEY = 'rabugento:history:v1';
const ACTIVE_SESSION_KEY = 'rabugento:activeSession:v1';
const PIN_LOCK_KEY = 'rabugento:pinLock:v1';

export interface PinLockState {
  failedAttempts: number;
  lockedUntil: number;
}

export const DEFAULT_SETTINGS: RabugentoSettings = {
  warn2DelaySec: 60,
  scandalDelaySec: 60,
  soundStyle: 'siren',
  volume: 0.85,
  holdToStopScandal: true,
  notificationsEnabled: false,
  guardedApps: ['instagram', 'tiktok'],
  ejectStage: 'scandal',
  blockBrowsers: true,
  blockNotifications: true,
  parentalLockEnabled: false,
  parentalPinHash: null,
};

export function loadSettings(): RabugentoSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<RabugentoSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: RabugentoSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota issues
  }
}

export function loadHistory(): SessionRecord[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SessionRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHistory(records: SessionRecord[]): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(records.slice(0, 60)));
  } catch {
    // Ignore storage quota issues
  }
}

export function loadActiveSession(): ActiveSession | null {
  try {
    const raw = localStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveSession;
    if (!parsed || typeof parsed.startedAt !== 'number') return null;
    if (
      parsed.immediateBlock &&
      Date.now() >= parsed.startedAt + parsed.requestedSeconds * 1000
    ) {
      localStorage.removeItem(ACTIVE_SESSION_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveActiveSession(session: ActiveSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(ACTIVE_SESSION_KEY);
    } else {
      localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage quota issues
  }
}

export async function hashParentalPin(pin: string): Promise<string> {
  const salted = `rabugento-pin-v1:${pin.trim()}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(salted);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let hash = 2166136261;
  for (let i = 0; i < salted.length; i++) {
    hash ^= salted.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv1a:${(hash >>> 0).toString(16)}`;
}

export async function verifyParentalPin(
  pin: string,
  expectedHash: string | null
): Promise<boolean> {
  if (!expectedHash) return false;
  const candidate = await hashParentalPin(pin);
  return candidate === expectedHash;
}

export function loadPinLockState(): PinLockState {
  try {
    const raw = localStorage.getItem(PIN_LOCK_KEY);
    if (!raw) return { failedAttempts: 0, lockedUntil: 0 };
    const parsed = JSON.parse(raw) as Partial<PinLockState>;
    return {
      failedAttempts: typeof parsed.failedAttempts === 'number' ? parsed.failedAttempts : 0,
      lockedUntil: typeof parsed.lockedUntil === 'number' ? parsed.lockedUntil : 0,
    };
  } catch {
    return { failedAttempts: 0, lockedUntil: 0 };
  }
}

export function recordPinFailure(): PinLockState {
  const prev = loadPinLockState();
  const failedAttempts = prev.failedAttempts + 1;
  let cooldownMs = 0;
  if (failedAttempts >= 10) {
    cooldownMs = 5 * 60 * 1000;
  } else if (failedAttempts >= 7) {
    cooldownMs = 60 * 1000;
  } else if (failedAttempts >= 5) {
    cooldownMs = 30 * 1000;
  }
  const next: PinLockState = {
    failedAttempts,
    lockedUntil: cooldownMs > 0 ? Date.now() + cooldownMs : 0,
  };
  try {
    localStorage.setItem(PIN_LOCK_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota issues
  }
  return next;
}

export function resetPinFailures(): void {
  try {
    localStorage.removeItem(PIN_LOCK_KEY);
  } catch {
    // Ignore storage issues
  }
}
