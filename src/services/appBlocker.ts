import { Capacitor, registerPlugin } from '@capacitor/core';

export interface SocialAppPreset {
  id: string;
  label: string;
  packages: string[];
}

export const SOCIAL_APP_PRESETS: SocialAppPreset[] = [
  { id: 'instagram', label: 'Instagram', packages: ['com.instagram.android'] },
  {
    id: 'tiktok',
    label: 'TikTok',
    packages: ['com.zhiliaoapp.musically', 'com.ss.android.ugc.trill'],
  },
  { id: 'youtube', label: 'YouTube', packages: ['com.google.android.youtube'] },
  { id: 'twitter', label: 'X (Twitter)', packages: ['com.twitter.android'] },
  { id: 'facebook', label: 'Facebook', packages: ['com.facebook.katana'] },
  { id: 'whatsapp', label: 'WhatsApp', packages: ['com.whatsapp'] },
  { id: 'kwai', label: 'Kwai', packages: ['com.kwai.video'] },
  { id: 'threads', label: 'Threads', packages: ['com.instagram.barcelona'] },
  { id: 'snapchat', label: 'Snapchat', packages: ['com.snapchat.android'] },
  { id: 'reddit', label: 'Reddit', packages: ['com.reddit.frontpage'] },
  { id: 'pinterest', label: 'Pinterest', packages: ['com.pinterest'] },
  { id: 'twitch', label: 'Twitch', packages: ['tv.twitch.android.app'] },
  { id: 'netflix', label: 'Netflix', packages: ['com.netflix.mediaclient'] },
];

export interface BlockerPermissions {
  usageStats: boolean;
  overlay: boolean;
}

interface AppBlockerPluginInterface {
  checkPermissions(): Promise<BlockerPermissions>;
  requestUsageStatsPermission(): Promise<void>;
  requestOverlayPermission(): Promise<void>;
  startGuard(options: {
    packages: string[];
    blockAtMillis: number;
    sessionLabel: string;
  }): Promise<void>;
  stopGuard(): Promise<void>;
}

const AppBlocker = registerPlugin<AppBlockerPluginInterface>('AppBlocker');

export function isAndroidNative(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function resolveGuardedPackages(selectedIds: string[]): string[] {
  const pkgSet = new Set<string>();
  for (const id of selectedIds) {
    const preset = SOCIAL_APP_PRESETS.find((p) => p.id === id);
    if (preset) {
      for (const pkg of preset.packages) pkgSet.add(pkg);
    } else if (id.includes('.')) {
      pkgSet.add(id);
    }
  }
  return Array.from(pkgSet);
}

export async function checkBlockerPermissions(): Promise<BlockerPermissions> {
  if (!isAndroidNative()) {
    return { usageStats: false, overlay: false };
  }
  try {
    return await AppBlocker.checkPermissions();
  } catch {
    return { usageStats: false, overlay: false };
  }
}

export async function requestUsageStatsPermission(): Promise<void> {
  if (!isAndroidNative()) return;
  try {
    await AppBlocker.requestUsageStatsPermission();
  } catch {
    // Ignore on unsupported platforms
  }
}

export async function requestOverlayPermission(): Promise<void> {
  if (!isAndroidNative()) return;
  try {
    await AppBlocker.requestOverlayPermission();
  } catch {
    // Ignore on unsupported platforms
  }
}

export async function startAppGuard(params: {
  selectedAppIds: string[];
  blockAtMillis: number;
  sessionLabel: string;
}): Promise<void> {
  if (!isAndroidNative()) return;
  const packages = resolveGuardedPackages(params.selectedAppIds);
  if (packages.length === 0) return;
  try {
    await AppBlocker.startGuard({
      packages,
      blockAtMillis: params.blockAtMillis,
      sessionLabel: params.sessionLabel,
    });
  } catch {
    // Ignore if permissions are missing
  }
}

export async function stopAppGuard(): Promise<void> {
  if (!isAndroidNative()) return;
  try {
    await AppBlocker.stopGuard();
  } catch {
    // Ignore
  }
}
