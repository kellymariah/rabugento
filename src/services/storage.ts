import type { RabugentoSettings, SessionRecord } from '../types/rabugento';

const SETTINGS_KEY = 'rabugento:settings:v1';
const HISTORY_KEY = 'rabugento:history:v1';

export const DEFAULT_SETTINGS: RabugentoSettings = {
  warn2DelaySec: 60,
  scandalDelaySec: 60,
  soundStyle: 'siren',
  volume: 0.85,
  holdToStopScandal: true,
  notificationsEnabled: false,
  guardedApps: ['instagram', 'tiktok'],
  ejectStage: 'scandal',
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
