package com.kellymariah.rabugento;

import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import java.lang.ref.WeakReference;

/**
 * Silences notifications from guarded apps while Rabugento's blocking window is active.
 */
public class RabugentoNotificationListener extends NotificationListenerService {
    private static volatile WeakReference<RabugentoNotificationListener> instanceRef =
        new WeakReference<>(null);

    @Override
    public void onListenerConnected() {
        super.onListenerConnected();
        instanceRef = new WeakReference<>(this);
        clearActiveGuardedNotifications();
    }

    @Override
    public void onListenerDisconnected() {
        instanceRef = new WeakReference<>(null);
        super.onListenerDisconnected();
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        if (sbn == null) return;
        if (BlockerState.shouldBlockNotification(sbn.getPackageName())) {
            try {
                cancelNotification(sbn.getKey());
            } catch (Exception ignored) {
                // Best-effort cancellation
            }
        }
    }

    public static void clearActiveGuardedNotifications() {
        RabugentoNotificationListener listener = instanceRef.get();
        if (listener == null) return;
        try {
            StatusBarNotification[] active = listener.getActiveNotifications();
            if (active == null) return;
            for (StatusBarNotification sbn : active) {
                if (sbn != null && BlockerState.shouldBlockNotification(sbn.getPackageName())) {
                    listener.cancelNotification(sbn.getKey());
                }
            }
        } catch (Exception ignored) {
            // Listener may not be bound yet
        }
    }
}
