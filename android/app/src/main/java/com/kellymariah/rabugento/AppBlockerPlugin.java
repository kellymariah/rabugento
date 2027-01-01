package com.kellymariah.rabugento;

import android.app.Activity;
import android.app.AppOpsManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.net.VpnService;
import android.os.Build;
import android.os.Process;
import android.provider.Settings;
import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import org.json.JSONException;

@CapacitorPlugin(name = "AppBlocker")
public class AppBlockerPlugin extends Plugin {

    private static final String[][] KNOWN_APPS = new String[][] {
        {"com.instagram.android", "Instagram"},
        {"com.zhiliaoapp.musically", "TikTok"},
        {"com.ss.android.ugc.trill", "TikTok (Lite/Global)"},
        {"com.google.android.youtube", "YouTube"},
        {"com.twitter.android", "X (Twitter)"},
        {"com.facebook.katana", "Facebook"},
        {"com.whatsapp", "WhatsApp"},
        {"com.kwai.video", "Kwai"},
        {"com.instagram.barcelona", "Threads"},
        {"com.snapchat.android", "Snapchat"},
        {"com.reddit.frontpage", "Reddit"},
        {"com.pinterest", "Pinterest"},
        {"tv.twitch.android.app", "Twitch"},
        {"com.netflix.mediaclient", "Netflix"},
        {"com.discord", "Discord"},
        {"org.telegram.messenger", "Telegram"},
        {"com.roblox.client", "Roblox"},
        {"com.dts.freefireth", "Free Fire"},
    };

    @PluginMethod
    public void checkPermissions(PluginCall call) {
        Context ctx = getContext();
        JSObject result = new JSObject();
        result.put("usageStats", hasUsageStatsPermission(ctx));
        result.put("overlay", Settings.canDrawOverlays(ctx));
        result.put("vpn", VpnService.prepare(ctx) == null);
        result.put("notificationListener", hasNotificationListenerPermission(ctx));
        call.resolve(result);
    }

    @PluginMethod
    public void requestUsageStatsPermission(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve();
    }

    @PluginMethod
    public void requestOverlayPermission(PluginCall call) {
        Intent intent = new Intent(
            Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
            Uri.parse("package:" + getContext().getPackageName())
        );
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve();
    }

    @PluginMethod
    public void requestVpnPermission(PluginCall call) {
        Intent intent = VpnService.prepare(getContext());
        if (intent == null) {
            JSObject res = new JSObject();
            res.put("granted", true);
            call.resolve(res);
            return;
        }
        startActivityForResult(call, intent, "onVpnPermissionResult");
    }

    @ActivityCallback
    private void onVpnPermissionResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject res = new JSObject();
        boolean granted = result.getResultCode() == Activity.RESULT_OK
            || VpnService.prepare(getContext()) == null;
        res.put("granted", granted);
        call.resolve(res);
    }

    @PluginMethod
    public void requestNotificationListenerPermission(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve();
    }

    @PluginMethod
    public void getInstalledSocialApps(PluginCall call) {
        PackageManager pm = getContext().getPackageManager();
        JSArray apps = new JSArray();
        for (String[] entry : KNOWN_APPS) {
            String pkg = entry[0];
            String label = entry[1];
            boolean installed = isPackageInstalled(pm, pkg);
            JSObject item = new JSObject();
            item.put("packageName", pkg);
            item.put("name", label);
            item.put("installed", installed);
            apps.put(item);
        }
        JSObject result = new JSObject();
        result.put("apps", apps);
        call.resolve(result);
    }

    @PluginMethod
    public void startGuard(PluginCall call) {
        Context ctx = getContext();
        ArrayList<String> packages = readStringList(call.getArray("packages"));
        ArrayList<String> domains = readStringList(call.getArray("domains"));
        boolean blockBrowsers = Boolean.TRUE.equals(call.getBoolean("blockBrowsers", false));
        boolean blockNotifications = Boolean.TRUE.equals(call.getBoolean("blockNotifications", false));

        String mode = call.getString("mode", RabugentoGuardService.MODE_NO_OPEN);
        boolean hasUsage = hasUsageStatsPermission(ctx);
        boolean needsOverlay = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q;
        boolean canEjectApps = !packages.isEmpty()
            && hasUsage
            && (!needsOverlay || Settings.canDrawOverlays(ctx));
        boolean canBlockBrowsers = blockBrowsers
            && !domains.isEmpty()
            && VpnService.prepare(ctx) == null;
        boolean canBlockNotifications = blockNotifications
            && !packages.isEmpty()
            && hasNotificationListenerPermission(ctx);

        // Mode app_time MUST have UsageStats permission (and packages) to measure foreground usage
        if (RabugentoGuardService.MODE_APP_TIME.equals(mode) && (packages.isEmpty() || !hasUsage)) {
            JSObject result = new JSObject();
            result.put("started", false);
            call.resolve(result);
            return;
        }

        if (!canEjectApps && !canBlockBrowsers && !canBlockNotifications) {
            JSObject result = new JSObject();
            result.put("started", false);
            call.resolve(result);
            return;
        }

        long blockAt = readLong(call, "blockAtMillis", System.currentTimeMillis());
        long stopAt = readLong(call, "stopAtMillis", 0L);
        long limitMillis = readLong(call, "limitMillis", 0L);
        String pinHash = call.getString("pinHash", "");
        String sessionId = call.getString("sessionId", "");
        boolean keepAliveOnSwipe = Boolean.TRUE.equals(call.getBoolean("keepAliveOnSwipe", false));
        String label = call.getString("sessionLabel", "Sessão ativa");

        Intent serviceIntent = new Intent(ctx, RabugentoGuardService.class);
        serviceIntent.putStringArrayListExtra(RabugentoGuardService.EXTRA_PACKAGES, packages);
        serviceIntent.putStringArrayListExtra(RabugentoGuardService.EXTRA_DOMAINS, domains);
        serviceIntent.putExtra(RabugentoGuardService.EXTRA_BLOCK_BROWSERS, canBlockBrowsers);
        serviceIntent.putExtra(RabugentoGuardService.EXTRA_BLOCK_NOTIFICATIONS, canBlockNotifications);
        serviceIntent.putExtra(RabugentoGuardService.EXTRA_KEEP_ALIVE_ON_SWIPE, keepAliveOnSwipe);
        serviceIntent.putExtra(RabugentoGuardService.EXTRA_MODE, mode);
        serviceIntent.putExtra(RabugentoGuardService.EXTRA_PIN_HASH, pinHash);
        serviceIntent.putExtra(RabugentoGuardService.EXTRA_SESSION_ID, sessionId);
        serviceIntent.putExtra(RabugentoGuardService.EXTRA_LIMIT_MILLIS, limitMillis);
        serviceIntent.putExtra(RabugentoGuardService.EXTRA_BLOCK_AT, blockAt);
        serviceIntent.putExtra(RabugentoGuardService.EXTRA_STOP_AT, stopAt);
        serviceIntent.putExtra(RabugentoGuardService.EXTRA_LABEL, label);

        ContextCompat.startForegroundService(ctx, serviceIntent);
        JSObject result = new JSObject();
        result.put("started", true);
        call.resolve(result);
    }

    @PluginMethod
    public void getGuardStatus(PluginCall call) {
        JSObject result = new JSObject();
        result.put("active", RabugentoGuardService.statusActive);
        result.put("sessionId", RabugentoGuardService.statusSessionId);
        result.put("mode", RabugentoGuardService.statusMode);
        result.put("usedSeconds", (int) (RabugentoGuardService.statusUsedMillis / 1000L));
        result.put("limitSeconds", (int) (RabugentoGuardService.statusLimitMillis / 1000L));
        result.put("violationAttempts", RabugentoGuardService.statusViolationAttempts);
        result.put("unlockedByPin", RabugentoGuardService.statusUnlockedByPin);
        result.put("completed", RabugentoGuardService.statusCompleted);
        call.resolve(result);
    }

    @PluginMethod
    public void testWhistle(PluginCall call) {
        RabugentoGuardService.playWhistleAndVibrate(getContext());
        call.resolve();
    }

    @PluginMethod
    public void stopGuard(PluginCall call) {
        Context ctx = getContext();
        BlockerState.stop();
        ctx.stopService(new Intent(ctx, RabugentoGuardService.class));
        Intent vpnStop = new Intent(ctx, RabugentoVpnService.class);
        vpnStop.setAction(RabugentoVpnService.ACTION_STOP);
        try {
            ctx.startService(vpnStop);
        } catch (Exception ignored) {
            ctx.stopService(new Intent(ctx, RabugentoVpnService.class));
        }
        call.resolve();
    }

    private ArrayList<String> readStringList(JSArray raw) {
        ArrayList<String> out = new ArrayList<>();
        if (raw == null) return out;
        for (int i = 0; i < raw.length(); i++) {
            try {
                String val = raw.getString(i);
                if (val != null && !val.trim().isEmpty()) {
                    out.add(val.trim());
                }
            } catch (JSONException ignored) {
                // Skip invalid entries
            }
        }
        return out;
    }

    private long readLong(PluginCall call, String key, long defaultValue) {
        Object raw = call.getData() != null ? call.getData().opt(key) : null;
        if (raw instanceof Number) {
            return ((Number) raw).longValue();
        }
        if (raw instanceof String) {
            try {
                return Long.parseLong((String) raw);
            } catch (NumberFormatException ignored) {
                return defaultValue;
            }
        }
        return defaultValue;
    }

    private boolean isPackageInstalled(PackageManager pm, String packageName) {
        try {
            pm.getApplicationInfo(packageName, 0);
            return true;
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }

    private boolean hasUsageStatsPermission(Context context) {
        AppOpsManager appOps = (AppOpsManager) context.getSystemService(Context.APP_OPS_SERVICE);
        if (appOps == null) return false;
        int mode;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            mode = appOps.unsafeCheckOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(),
                context.getPackageName()
            );
        } else {
            mode = appOps.checkOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(),
                context.getPackageName()
            );
        }
        return mode == AppOpsManager.MODE_ALLOWED;
    }

    private boolean hasNotificationListenerPermission(Context context) {
        String enabled = Settings.Secure.getString(
            context.getContentResolver(),
            "enabled_notification_listeners"
        );
        if (enabled == null || enabled.isEmpty()) return false;
        ComponentName cn = new ComponentName(context, RabugentoNotificationListener.class);
        return enabled.contains(cn.flattenToString())
            || enabled.contains(cn.flattenToShortString());
    }
}
