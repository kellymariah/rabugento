import { Capacitor, registerPlugin } from '@capacitor/core';

export interface SocialAppPreset {
  id: string;
  label: string;
  packages: string[];
  domains: string[];
}

export const SOCIAL_APP_PRESETS: SocialAppPreset[] = [
  {
    id: 'instagram',
    label: 'Instagram',
    packages: ['com.instagram.android'],
    domains: ['instagram.com', 'cdninstagram.com'],
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    packages: ['com.zhiliaoapp.musically', 'com.ss.android.ugc.trill'],
    domains: ['tiktok.com', 'tiktokv.com', 'tiktokcdn.com'],
  },
  {
    id: 'youtube',
    label: 'YouTube',
    packages: ['com.google.android.youtube'],
    domains: ['youtube.com', 'youtu.be', 'm.youtube.com'],
  },
  {
    id: 'discord',
    label: 'Discord',
    packages: ['com.discord'],
    domains: ['discord.com', 'discord.gg', 'discordapp.com'],
  },
  {
    id: 'twitter',
    label: 'X (Twitter)',
    packages: ['com.twitter.android'],
    domains: ['x.com', 'twitter.com', 't.co'],
  },
  {
    id: 'facebook',
    label: 'Facebook',
    packages: ['com.facebook.katana'],
    domains: ['facebook.com', 'fb.com', 'm.facebook.com'],
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    packages: ['com.whatsapp'],
    domains: ['web.whatsapp.com', 'whatsapp.com'],
  },
  {
    id: 'kwai',
    label: 'Kwai',
    packages: ['com.kwai.video'],
    domains: ['kwai.com', 'kwai-pro.com'],
  },
  {
    id: 'threads',
    label: 'Threads',
    packages: ['com.instagram.barcelona'],
    domains: ['threads.net', 'threads.com'],
  },
  {
    id: 'snapchat',
    label: 'Snapchat',
    packages: ['com.snapchat.android'],
    domains: ['snapchat.com'],
  },
  {
    id: 'reddit',
    label: 'Reddit',
    packages: ['com.reddit.frontpage'],
    domains: ['reddit.com', 'redd.it'],
  },
  {
    id: 'pinterest',
    label: 'Pinterest',
    packages: ['com.pinterest'],
    domains: ['pinterest.com', 'pin.it'],
  },
  {
    id: 'twitch',
    label: 'Twitch',
    packages: ['tv.twitch.android.app'],
    domains: ['twitch.tv'],
  },
  {
    id: 'netflix',
    label: 'Netflix',
    packages: ['com.netflix.mediaclient'],
    domains: ['netflix.com'],
  },
  {
    id: 'telegram',
    label: 'Telegram',
    packages: ['org.telegram.messenger'],
    domains: ['web.telegram.org', 't.me'],
  },
  {
    id: 'roblox',
    label: 'Roblox',
    packages: ['com.roblox.client'],
    domains: ['roblox.com'],
  },
  {
    id: 'freefire',
    label: 'Free Fire',
    packages: ['com.dts.freefireth'],
    domains: ['ff.garena.com'],
  },
];

export interface BlockerPermissions {
  usageStats: boolean;
  overlay: boolean;
  vpn: boolean;
  notificationListener: boolean;
}

export type GuardMode = 'no_open' | 'app_time';

export interface NativeGuardStatus {
  active: boolean;
  sessionId: string;
  mode: GuardMode;
  usedSeconds: number;
  limitSeconds: number;
  violationAttempts: number;
  unlockedByPin: boolean;
  completed: boolean;
}

interface AppBlockerPluginInterface {
  checkPermissions(): Promise<BlockerPermissions>;
  requestUsageStatsPermission(): Promise<void>;
  requestOverlayPermission(): Promise<void>;
  requestVpnPermission(): Promise<{ granted: boolean }>;
  requestNotificationListenerPermission(): Promise<void>;
  startGuard(options: {
    packages: string[];
    domains: string[];
    blockBrowsers: boolean;
    blockNotifications: boolean;
    blockAtMillis: number;
    stopAtMillis?: number;
    limitMillis?: number;
    mode?: GuardMode;
    pinHash?: string;
    sessionId?: string;
    keepAliveOnSwipe?: boolean;
    sessionLabel: string;
  }): Promise<{ started: boolean }>;
  getGuardStatus(): Promise<NativeGuardStatus>;
  testWhistle(): Promise<void>;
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

export function resolveGuardedDomains(selectedIds: string[]): string[] {
  const domainSet = new Set<string>();
  for (const id of selectedIds) {
    const preset = SOCIAL_APP_PRESETS.find((p) => p.id === id);
    if (preset) {
      for (const domain of preset.domains) domainSet.add(domain);
    }
  }
  return Array.from(domainSet);
}

export async function checkBlockerPermissions(): Promise<BlockerPermissions> {
  if (!isAndroidNative()) {
    return { usageStats: false, overlay: false, vpn: false, notificationListener: false };
  }
  try {
    return await AppBlocker.checkPermissions();
  } catch {
    return { usageStats: false, overlay: false, vpn: false, notificationListener: false };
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

export async function requestVpnPermission(): Promise<boolean> {
  if (!isAndroidNative()) return false;
  try {
    const res = await AppBlocker.requestVpnPermission();
    return Boolean(res?.granted);
  } catch {
    return false;
  }
}

export async function requestNotificationListenerPermission(): Promise<void> {
  if (!isAndroidNative()) return;
  try {
    await AppBlocker.requestNotificationListenerPermission();
  } catch {
    // Ignore on unsupported platforms
  }
}

export async function startAppGuard(params: {
  selectedAppIds: string[];
  blockBrowsers: boolean;
  blockNotifications: boolean;
  blockAtMillis: number;
  stopAtMillis?: number;
  limitMillis?: number;
  mode?: GuardMode;
  pinHash?: string | null;
  sessionId?: string;
  keepAliveOnSwipe?: boolean;
  sessionLabel: string;
}): Promise<boolean> {
  if (!isAndroidNative()) return false;
  const packages = resolveGuardedPackages(params.selectedAppIds);
  const domains = resolveGuardedDomains(params.selectedAppIds);
  if (packages.length === 0 && domains.length === 0) return false;
  try {
    const res = await AppBlocker.startGuard({
      packages,
      domains,
      blockBrowsers: params.blockBrowsers,
      blockNotifications: params.blockNotifications,
      blockAtMillis: params.blockAtMillis,
      stopAtMillis: params.stopAtMillis ?? 0,
      limitMillis: params.limitMillis ?? 0,
      mode: params.mode ?? 'no_open',
      pinHash: params.pinHash ?? '',
      sessionId: params.sessionId ?? '',
      keepAliveOnSwipe: Boolean(params.keepAliveOnSwipe),
      sessionLabel: params.sessionLabel,
    });
    return Boolean(res?.started);
  } catch {
    return false;
  }
}

export async function getNativeGuardStatus(): Promise<NativeGuardStatus | null> {
  if (!isAndroidNative()) return null;
  try {
    return await AppBlocker.getGuardStatus();
  } catch {
    return null;
  }
}

export async function testNativeWhistle(): Promise<void> {
  if (!isAndroidNative()) return;
  try {
    await AppBlocker.testWhistle();
  } catch {
    // Ignore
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
