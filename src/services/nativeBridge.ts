import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { LocalNotifications } from '@capacitor/local-notifications';

export type VibrationLevel = 'warn1' | 'warn2' | 'scandal';

export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}

export async function triggerVibration(level: VibrationLevel): Promise<boolean> {
  if (isNativeApp()) {
    try {
      if (level === 'warn1') {
        await Haptics.vibrate({ duration: 280 });
      } else if (level === 'warn2') {
        await Haptics.impact({ style: ImpactStyle.Heavy });
        await Haptics.vibrate({ duration: 450 });
      } else {
        await Haptics.vibrate({ duration: 900 });
      }
      return true;
    } catch {
      return false;
    }
  }

  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    const patterns: Record<VibrationLevel, number[]> = {
      warn1: [240],
      warn2: [260, 120, 320],
      scandal: [450, 100, 450, 100, 600],
    };
    return navigator.vibrate(patterns[level]);
  }

  return false;
}

export function stopVibration(): void {
  if (!isNativeApp() && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(0);
  }
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (isNativeApp()) {
    try {
      const result = await LocalNotifications.requestPermissions();
      if (result.display !== 'granted') return false;
      const exact = await LocalNotifications.checkExactNotificationSetting();
      if (exact.exact_alarm !== 'granted') {
        await LocalNotifications.changeExactNotificationSetting();
      }
      return true;
    } catch {
      return false;
    }
  }

  if (typeof window !== 'undefined' && 'Notification' in window) {
    if (Notification.permission === 'granted') return true;
    if (Notification.permission === 'denied') return false;
    const res = await Notification.requestPermission();
    return res === 'granted';
  }

  return false;
}

export async function sendAlertNotification(
  title: string,
  body: string,
  id: number
): Promise<void> {
  if (isNativeApp()) {
    try {
      await LocalNotifications.schedule({
        notifications: [
          {
            id,
            title,
            body,
            schedule: { at: new Date(Date.now() + 50) },
          },
        ],
      });
    } catch {
      // Ignore native notification errors
    }
    return;
  }

  if (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    Notification.permission === 'granted'
  ) {
    try {
      new Notification(title, {
        body,
        icon: './icon.svg',
        tag: `rabugento-${id}`,
      });
    } catch {
      // Some mobile browsers require ServiceWorkerRegistration.showNotification
    }
  }
}

export async function scheduleNativeSessionAlerts(
  requestedSeconds: number,
  warn2DelaySec: number,
  scandalDelaySec: number
): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await cancelNativeSessionAlerts();
    const now = Date.now();
    await LocalNotifications.schedule({
      notifications: [
        {
          id: 101,
          title: 'Rabugento — 1º aviso',
          body: 'Seu tempo acabou. Já pode largar a tela!',
          schedule: { at: new Date(now + requestedSeconds * 1000), allowWhileIdle: true },
        },
        {
          id: 102,
          title: 'Rabugento — 2º aviso!',
          body: 'Ainda na tela? No próximo aviso eu faço escândalo!',
          schedule: {
            at: new Date(now + (requestedSeconds + warn2DelaySec) * 1000),
            allowWhileIdle: true,
          },
        },
        {
          id: 103,
          title: 'RABUGENTO — MODO ESCÂNDALO!',
          body: 'CHEGA DE TELA! Fecha isso AGORA!',
          schedule: {
            at: new Date(now + (requestedSeconds + warn2DelaySec + scandalDelaySec) * 1000),
            allowWhileIdle: true,
          },
        },
      ],
    });
  } catch {
    // Ignore if permissions were not granted
  }
}

export async function cancelNativeSessionAlerts(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await LocalNotifications.cancel({
      notifications: [{ id: 101 }, { id: 102 }, { id: 103 }],
    });
  } catch {
    // Ignore
  }
}
