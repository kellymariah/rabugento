import type {
  ActiveSession,
  AuthSession,
  LocalAccount,
  RabugentoSettings,
  SessionRecord,
} from '../types/rabugento';

const SETTINGS_KEY = 'rabugento:settings:v1';
const HISTORY_KEY = 'rabugento:history:v1';
const ACTIVE_SESSION_KEY = 'rabugento:activeSession:v1';
const PIN_LOCK_KEY = 'rabugento:pinLock:v1';
const ACCOUNTS_KEY = 'rabugento:accounts:v1';
const AUTH_SESSION_KEY = 'rabugento:authSession:v1';
const AUTH_LOCK_KEY = 'rabugento:authLock:v1';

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
  parentAccountEmail: null,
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

function historyKeyFor(email?: string | null): string {
  const normalized = email ? normalizeEmail(email) : '';
  return normalized ? `${HISTORY_KEY}:${normalized}` : HISTORY_KEY;
}

export function loadHistory(email?: string | null): SessionRecord[] {
  try {
    const raw = localStorage.getItem(historyKeyFor(email));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SessionRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHistory(records: SessionRecord[], email?: string | null): void {
  try {
    localStorage.setItem(historyKeyFor(email), JSON.stringify(records.slice(0, 60)));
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

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function generateSalt(): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`;
}

async function hashLocalPassword(password: string, salt: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoder = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      encoder.encode(password),
      'PBKDF2',
      false,
      ['deriveBits']
    );
    const derived = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: encoder.encode(`rabugento-auth-v1:${salt}`),
        iterations: 100_000,
        hash: 'SHA-256',
      },
      keyMaterial,
      256
    );
    return Array.from(new Uint8Array(derived))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  const salted = `rabugento-auth-v1:${salt}:${password}`;
  let hash = 2166136261;
  for (let i = 0; i < salted.length; i++) {
    hash ^= salted.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv1a:${(hash >>> 0).toString(16)}`;
}

function loadLocalAccounts(): Record<string, LocalAccount> {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, LocalAccount>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveLocalAccounts(accounts: Record<string, LocalAccount>): boolean {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
    return true;
  } catch {
    return false;
  }
}

export function hasAnyLocalAccount(): boolean {
  return Object.keys(loadLocalAccounts()).length > 0;
}

export function loadAuthSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (!parsed || typeof parsed.email !== 'string' || !parsed.email) return null;
    return {
      email: parsed.email,
      loggedInAt: typeof parsed.loggedInAt === 'number' ? parsed.loggedInAt : Date.now(),
    };
  } catch {
    return null;
  }
}

function saveAuthSession(session: AuthSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(AUTH_SESSION_KEY);
    } else {
      localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage quota issues
  }
}

export function logoutLocalAccount(): void {
  saveAuthSession(null);
}

export function loadAuthLockState(): PinLockState {
  try {
    const raw = localStorage.getItem(AUTH_LOCK_KEY);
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

export function recordAuthFailure(): PinLockState {
  const prev = loadAuthLockState();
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
    localStorage.setItem(AUTH_LOCK_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage issues
  }
  return next;
}

export function resetAuthFailures(): void {
  try {
    localStorage.removeItem(AUTH_LOCK_KEY);
  } catch {
    // Ignore storage issues
  }
}

export async function registerLocalAccount(
  rawEmail: string,
  password: string
): Promise<{ ok: true; session: AuthSession } | { ok: false; error: string }> {
  const email = normalizeEmail(rawEmail);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'Digite um e-mail válido.' };
  }
  if (password.length < 6) {
    return { ok: false, error: 'A senha precisa ter pelo menos 6 caracteres.' };
  }
  const accounts = loadLocalAccounts();
  const isFirstAccount = Object.keys(accounts).length === 0;
  if (accounts[email]) {
    return { ok: false, error: 'Já existe uma conta com este e-mail neste aparelho.' };
  }
  const salt = generateSalt();
  const passwordHash = await hashLocalPassword(password, salt);
  accounts[email] = {
    email,
    passwordHash,
    salt,
    createdAt: Date.now(),
  };
  if (!saveLocalAccounts(accounts)) {
    return {
      ok: false,
      error: 'Não foi possível salvar a conta neste aparelho (armazenamento indisponível).',
    };
  }
  if (isFirstAccount) {
    try {
      const legacyRaw = localStorage.getItem(HISTORY_KEY);
      if (legacyRaw) {
        localStorage.setItem(historyKeyFor(email), legacyRaw);
        localStorage.removeItem(HISTORY_KEY);
      }
    } catch {
      // Ignore storage migration errors
    }
  }
  resetAuthFailures();
  const session: AuthSession = { email, loggedInAt: Date.now() };
  saveAuthSession(session);
  return { ok: true, session };
}

export async function loginLocalAccount(
  rawEmail: string,
  password: string
): Promise<{ ok: true; session: AuthSession } | { ok: false; error: string; lockedUntil?: number }> {
  const lock = loadAuthLockState();
  if (lock.lockedUntil > Date.now()) {
    return {
      ok: false,
      error: 'Muitas tentativas incorretas. Aguarde para tentar novamente.',
      lockedUntil: lock.lockedUntil,
    };
  }
  const email = normalizeEmail(rawEmail);
  const accounts = loadLocalAccounts();
  const account = accounts[email];
  if (!account) {
    const next = recordAuthFailure();
    return {
      ok: false,
      error: 'E-mail ou senha incorretos.',
      lockedUntil: next.lockedUntil,
    };
  }
  const candidate = await hashLocalPassword(password, account.salt);
  if (candidate !== account.passwordHash) {
    const next = recordAuthFailure();
    return {
      ok: false,
      error:
        next.lockedUntil > Date.now()
          ? 'Muitas tentativas incorretas. Aguarde para tentar novamente.'
          : 'E-mail ou senha incorretos.',
      lockedUntil: next.lockedUntil,
    };
  }
  resetAuthFailures();
  const session: AuthSession = { email, loggedInAt: Date.now() };
  saveAuthSession(session);
  return { ok: true, session };
}

export async function verifyLocalAccountPassword(
  rawEmail: string,
  password: string
): Promise<{ ok: boolean; error?: string; lockedUntil?: number }> {
  const lock = loadAuthLockState();
  if (lock.lockedUntil > Date.now()) {
    return {
      ok: false,
      error: 'Muitas tentativas incorretas. Aguarde para tentar novamente.',
      lockedUntil: lock.lockedUntil,
    };
  }
  const email = normalizeEmail(rawEmail);
  const accounts = loadLocalAccounts();
  const account = accounts[email];
  if (!account) {
    return { ok: false, error: 'Conta dos pais não encontrada neste aparelho.' };
  }
  const candidate = await hashLocalPassword(password, account.salt);
  if (candidate !== account.passwordHash) {
    const next = recordAuthFailure();
    return {
      ok: false,
      error:
        next.lockedUntil > Date.now()
          ? 'Muitas tentativas incorretas. Aguarde para tentar novamente.'
          : 'Senha da conta dos pais incorreta.',
      lockedUntil: next.lockedUntil,
    };
  }
  resetAuthFailures();
  return { ok: true };
}
