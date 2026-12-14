package com.kellymariah.rabugento;

import android.app.AppOpsManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Process;
import android.provider.Settings;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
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
    };

    @PluginMethod
    public void checkPermissions(PluginCall call) {
        JSObject result = new JSObject();
        result.put("usageStats", hasUsageStatsPermission(getContext()));
        result.put("overlay", Settings.canDrawOverlays(getContext()));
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
        JSArray rawPackages = call.getArray("packages");
        ArrayList<String> packages = new ArrayList<>();
        if (rawPackages != null) {
            for (int i = 0; i < rawPackages.length(); i++) {
                try {
                    String pkg = rawPackages.getString(i);
                    if (pkg != null && !pkg.trim().isEmpty()) {
                        packages.add(pkg.trim());
                    }
                } catch (JSONException ignored) {
                    // Skip invalid entries
                }
            }
        }

        boolean needsOverlay = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q;
        if (packages.isEmpty()
                || !hasUsageStatsPermission(getContext())
                || (needsOverlay && !Settings.canDrawOverlays(getContext()))) {
            JSObject result = new JSObject();
            result.put("started", false);
            call.resolve(result);
            return;
        }

        Long blockAt = call.getLong("blockAtMillis", System.currentTimeMillis());
        String label = call.getString("sessionLabel", "Sessão ativa");

        Intent serviceIntent = new Intent(getContext(), RabugentoGuardService.class);
        serviceIntent.putStringArrayListExtra(RabugentoGuardService.EXTRA_PACKAGES, packages);
        serviceIntent.putExtra(RabugentoGuardService.EXTRA_BLOCK_AT, blockAt != null ? blockAt : System.currentTimeMillis());
        serviceIntent.putExtra(RabugentoGuardService.EXTRA_LABEL, label);

        ContextCompat.startForegroundService(getContext(), serviceIntent);
        JSObject result = new JSObject();
        result.put("started", true);
        call.resolve(result);
    }

    @PluginMethod
    public void stopGuard(PluginCall call) {
        Intent serviceIntent = new Intent(getContext(), RabugentoGuardService.class);
        getContext().stopService(serviceIntent);
        call.resolve();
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
}
