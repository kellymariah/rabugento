export type EscalationStage = 'idle' | 'watching' | 'warn1' | 'warn2' | 'scandal';

export type SoundStyle = 'siren' | 'horn' | 'chaos';

export type ReasonId =
  | 'redes'
  | 'videos'
  | 'olhadinha'
  | 'jogos'
  | 'trabalho'
  | 'outro';

export interface ReasonOption {
  id: ReasonId;
  label: string;
  grumpyReply: string;
}

export type EjectStage = 'warn1' | 'scandal';

export interface RabugentoSettings {
  /** Seconds between warning 1 (limit reached) and warning 2 */
  warn2DelaySec: number;
  /** Seconds between warning 2 and warning 3 (scandal) */
  scandalDelaySec: number;
  /** Sound style for the 3rd warning scandal */
  soundStyle: SoundStyle;
  /** Alarm volume 0.2 to 1.0 */
  volume: number;
  /** Require holding the stop button for 2 seconds during scandal */
  holdToStopScandal: boolean;
  /** Enable browser/native notifications */
  notificationsEnabled: boolean;
  /** Social apps guarded/ejected on Android when time runs out */
  guardedApps: string[];
  /** Stage at which Android ejects the user from guarded apps */
  ejectStage: EjectStage;
  /** Block selected social sites in Android browsers via local DNS VpnService */
  blockBrowsers: boolean;
  /** Silence notifications from selected apps during blocking */
  blockNotifications: boolean;
  /** Parental PIN lock enabled (protects settings & early exit) */
  parentalLockEnabled: boolean;
  /** SHA-256 hash of the 4-digit parental PIN */
  parentalPinHash: string | null;
  /** Parent account email bound to Parental Mode (prevents kids from hijacking the PIN) */
  parentAccountEmail: string | null;
}

export interface ActiveSession {
  id: string;
  reasonId: ReasonId;
  reasonLabel: string;
  requestedSeconds: number;
  startedAt: number;
  isDemoMode: boolean;
  /** Immediate focus lock: blocks guarded apps, sites & notifications from second 0 */
  immediateBlock?: boolean;
  /** Explicit session mode: 'no_open' (tempo sem abrir apps) | 'app_time' (contando tempo dos apps) */
  mode?: 'no_open' | 'app_time';
  /** Local account email that started this session (null = guest session) */
  ownerEmail?: string | null;
  /** Effective delays in seconds for this session */
  warn2DelaySec: number;
  scandalDelaySec: number;
}

export type SessionOutcome = 'respected' | 'warned' | 'scandal';

export interface SessionRecord {
  id: string;
  reasonId: ReasonId;
  reasonLabel: string;
  requestedSeconds: number;
  actualSeconds: number;
  warningsTriggered: 0 | 1 | 2 | 3;
  outcome: SessionOutcome;
  startedAt: number;
  endedAt: number;
  isDemoMode: boolean;
}

export interface LocalAccount {
  email: string;
  passwordHash: string;
  salt: string;
  createdAt: number;
}

export interface AuthSession {
  email: string;
  loggedInAt: number;
}
