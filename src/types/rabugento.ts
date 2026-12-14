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
}

export interface ActiveSession {
  id: string;
  reasonId: ReasonId;
  reasonLabel: string;
  requestedSeconds: number;
  startedAt: number;
  isDemoMode: boolean;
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
