package com.kellymariah.rabugento;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.net.VpnService;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.Set;

public class RabugentoGuardService extends Service {
    public static final String EXTRA_PACKAGES = "guarded_packages";
    public static final String EXTRA_DOMAINS = "guarded_domains";
    public static final String EXTRA_BLOCK_BROWSERS = "block_browsers";
    public static final String EXTRA_BLOCK_NOTIFICATIONS = "block_notifications";
    public static final String EXTRA_BLOCK_AT = "block_at_millis";
    public static final String EXTRA_STOP_AT = "stop_at_millis";
    public static final String EXTRA_KEEP_ALIVE_ON_SWIPE = "keep_alive_on_swipe";
    public static final String EXTRA_LABEL = "session_label";

    private static final String GUARD_CHANNEL_ID = "rabugento_guard_service";
    private static final int NOTIFICATION_ID = 9001;
    private static final long POLL_INTERVAL_MS = 1000L;
    private static final long EJECT_COOLDOWN_MS = 2500L;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Set<String> guardedPackages = new HashSet<>();
    private final ArrayList<String> guardedDomains = new ArrayList<>();
    private boolean blockBrowsers = false;
    private boolean blockNotifications = false;
    private boolean keepAliveOnSwipe = false;
    private boolean vpnStarted = false;
    private boolean notificationsCleared = false;
    private long blockAtMillis = 0L;
    private long stopAtMillis = 0L;
    private long lastEjectAtMillis = 0L;
    private String lastForegroundPackage = null;
    private boolean isRunning = false;

    private final Runnable pollRunnable = new Runnable() {
        @Override
        public void run() {
            if (!isRunning) return;
            checkForegroundApp();
            handler.postDelayed(this, POLL_INTERVAL_MS);
        }
    };

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) {
            stopSelf();
            return START_NOT_STICKY;
        }

        ArrayList<String> list = intent.getStringArrayListExtra(EXTRA_PACKAGES);
        guardedPackages.clear();
        if (list != null) {
            guardedPackages.addAll(list);
        }

        ArrayList<String> domains = intent.getStringArrayListExtra(EXTRA_DOMAINS);
        guardedDomains.clear();
        if (domains != null) {
            guardedDomains.addAll(domains);
        }

        blockBrowsers = intent.getBooleanExtra(EXTRA_BLOCK_BROWSERS, false);
        blockNotifications = intent.getBooleanExtra(EXTRA_BLOCK_NOTIFICATIONS, false);
        keepAliveOnSwipe = intent.getBooleanExtra(EXTRA_KEEP_ALIVE_ON_SWIPE, false);
        blockAtMillis = intent.getLongExtra(EXTRA_BLOCK_AT, System.currentTimeMillis());
        stopAtMillis = intent.getLongExtra(EXTRA_STOP_AT, 0L);
        String label = intent.getStringExtra(EXTRA_LABEL);
        if (label == null || label.isEmpty()) {
            label = "Sessão ativa";
        }

        if (guardedPackages.isEmpty() && (!blockBrowsers || guardedDomains.isEmpty())) {
            stopSelf();
            return START_NOT_STICKY;
        }

        BlockerState.start(guardedPackages, blockAtMillis, stopAtMillis, blockNotifications);

        ensureGuardChannel();
        Notification notification = buildNotification(label, guardedPackages.size());
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
            );
        } else {
            startForeground(NOTIFICATION_ID, notification);
        }

        isRunning = true;
        vpnStarted = false;
        notificationsCleared = false;
        lastForegroundPackage = null;
        lastEjectAtMillis = 0L;
        handler.removeCallbacks(pollRunnable);
        handler.post(pollRunnable);

        return START_NOT_STICKY;
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        // Under Parental Lock, keep the foreground blocker and VPN alive so swiping
        // Rabugento away from Recents cannot bypass the PIN protection.
        if (!keepAliveOnSwipe) {
            stopVpnBlocker();
            BlockerState.stop();
            stopSelf();
        }
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public void onDestroy() {
        isRunning = false;
        handler.removeCallbacks(pollRunnable);
        stopVpnBlocker();
        BlockerState.stop();
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private void checkForegroundApp() {
        long now = System.currentTimeMillis();
        if (stopAtMillis > 0L && now >= stopAtMillis) {
            isRunning = false;
            handler.removeCallbacks(pollRunnable);
            stopVpnBlocker();
            BlockerState.stop();
            stopSelf();
            return;
        }
        // Keep tracking foreground package throughout the session so long stays
        // in Instagram/TikTok are still detected immediately when blockAtMillis arrives.
        String fgPackage = detectForegroundPackage(now);
        if (now < blockAtMillis) {
            return;
        }

        if (blockNotifications && !notificationsCleared) {
            notificationsCleared = true;
            RabugentoNotificationListener.clearActiveGuardedNotifications();
        }

        if (blockBrowsers && !guardedDomains.isEmpty() && !vpnStarted) {
            startVpnBlocker();
        }

        if (now - lastEjectAtMillis < EJECT_COOLDOWN_MS) {
            return;
        }

        if (fgPackage != null && guardedPackages.contains(fgPackage)) {
            lastEjectAtMillis = now;
            ejectAndShowRabugento();
        }
    }

    private void startVpnBlocker() {
        try {
            if (VpnService.prepare(this) != null) {
                return; // VPN permission not granted
            }
            Intent vpnIntent = new Intent(this, RabugentoVpnService.class);
            vpnIntent.setAction(RabugentoVpnService.ACTION_START);
            vpnIntent.putStringArrayListExtra(RabugentoVpnService.EXTRA_DOMAINS, guardedDomains);
            vpnIntent.putExtra(RabugentoVpnService.EXTRA_KEEP_ALIVE_ON_SWIPE, keepAliveOnSwipe);
            startService(vpnIntent);
            vpnStarted = true;
        } catch (Exception ignored) {
            // Best-effort local DNS VPN start
        }
    }

    private void stopVpnBlocker() {
        try {
            Intent vpnIntent = new Intent(this, RabugentoVpnService.class);
            vpnIntent.setAction(RabugentoVpnService.ACTION_STOP);
            startService(vpnIntent);
            vpnStarted = false;
        } catch (Exception ignored) {
            // Best-effort VPN stop
        }
    }

    @Nullable
    private String detectForegroundPackage(long now) {
        UsageStatsManager usm = (UsageStatsManager) getSystemService(Context.USAGE_STATS_SERVICE);
        if (usm == null) return lastForegroundPackage;

        UsageEvents events = usm.queryEvents(now - 10_000L, now);
        if (events == null) return lastForegroundPackage;
        UsageEvents.Event event = new UsageEvents.Event();
        while (events.hasNextEvent()) {
            events.getNextEvent(event);
            int type = event.getEventType();
            if (type == UsageEvents.Event.ACTIVITY_RESUMED
                    || type == UsageEvents.Event.MOVE_TO_FOREGROUND) {
                lastForegroundPackage = event.getPackageName();
            }
        }
        return lastForegroundPackage;
    }

    private void ejectAndShowRabugento() {
        try {
            // Send the user out of the guarded app to the Home screen
            Intent homeIntent = new Intent(Intent.ACTION_MAIN);
            homeIntent.addCategory(Intent.CATEGORY_HOME);
            homeIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(homeIntent);

            // Bring Rabugento to the front so the user sees the scandal/warning screen
            Intent appIntent = new Intent(this, MainActivity.class);
            appIntent.addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK
                    | Intent.FLAG_ACTIVITY_SINGLE_TOP
                    | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT
            );
            startActivity(appIntent);
        } catch (Exception ignored) {
            // Best-effort ejection; depends on overlay permission on Android 10+
        }
    }

    private void ensureGuardChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                GUARD_CHANNEL_ID,
                "Rabugento — Vigia de Apps",
                NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Mantém o Rabugento vigiando os apps escolhidos durante a sessão");
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.createNotificationChannel(channel);
            }
        }
    }

    private Notification buildNotification(String label, int appCount) {
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pendingIntent = PendingIntent.getActivity(this, 0, openIntent, flags);

        String plural = appCount == 1 ? "1 app vigiado" : appCount + " apps vigiados";
        return new NotificationCompat.Builder(this, GUARD_CHANNEL_ID)
            .setContentTitle("Rabugento de olho (" + plural + ")")
            .setContentText(label + " — bloqueio ativo de apps e sites!")
            .setSmallIcon(R.mipmap.ic_launcher)
            .setOngoing(true)
            .setContentIntent(pendingIntent)
            .build();
    }
}
