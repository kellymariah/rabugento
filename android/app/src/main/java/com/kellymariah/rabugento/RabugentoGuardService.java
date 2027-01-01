package com.kellymariah.rabugento;

import android.app.KeyguardManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioTrack;
import android.net.VpnService;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.provider.Settings;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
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
    public static final String EXTRA_LIMIT_MILLIS = "limit_millis";
    public static final String EXTRA_MODE = "guard_mode"; // "no_open" | "app_time"
    public static final String EXTRA_PIN_HASH = "pin_hash";
    public static final String EXTRA_SESSION_ID = "session_id";
    public static final String EXTRA_KEEP_ALIVE_ON_SWIPE = "keep_alive_on_swipe";
    public static final String EXTRA_LABEL = "session_label";

    public static final String MODE_NO_OPEN = "no_open";
    public static final String MODE_APP_TIME = "app_time";

    private static final String GUARD_CHANNEL_ID = "rabugento_guard_service";
    private static final String CONGRATS_CHANNEL_ID = "rabugento_congrats_channel";
    private static final int NOTIFICATION_ID = 9001;
    private static final int CONGRATS_NOTIFICATION_ID = 9002;
    private static final long POLL_INTERVAL_MS = 1000L;
    private static final long ALARM_COOLDOWN_MS = 3500L;
    private static final String PIN_PREFS_NAME = "rabugento_pin_throttle";
    private static final String KEY_PIN_ATTEMPTS = "failed_attempts";
    private static final String KEY_PIN_LOCKED_UNTIL = "locked_until";
    private static final int PIN_MAX_ATTEMPTS = 5;
    private static final long PIN_BASE_COOLDOWN_MS = 30_000L;
    private static final long PIN_MAX_COOLDOWN_MS = 300_000L;

    // Shared runtime status readable by AppBlockerPlugin.getGuardStatus()
    public static volatile boolean statusActive = false;
    public static volatile String statusSessionId = "";
    public static volatile String statusMode = MODE_NO_OPEN;
    public static volatile long statusUsedMillis = 0L;
    public static volatile long statusLimitMillis = 0L;
    public static volatile int statusViolationAttempts = 0;
    public static volatile boolean statusUnlockedByPin = false;
    public static volatile boolean statusCompleted = false;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Set<String> guardedPackages = new HashSet<>();
    private final ArrayList<String> guardedDomains = new ArrayList<>();
    private boolean blockBrowsers = false;
    private boolean blockNotifications = false;
    private boolean keepAliveOnSwipe = false;
    private boolean vpnStarted = false;
    private boolean notificationsCleared = false;
    private String mode = MODE_NO_OPEN;
    private String pinHash = null;
    private long blockAtMillis = 0L;
    private long stopAtMillis = 0L;
    private long limitMillis = 0L;
    private long usedMillis = 0L;
    private long lastAlarmAtMillis = 0L;
    private String lastForegroundPackage = null;
    private boolean isRunning = false;

    private WindowManager windowManager = null;
    private View overlayView = null;
    private TextView overlayErrorText = null;
    private EditText overlayPinInput = null;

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
        mode = intent.getStringExtra(EXTRA_MODE);
        if (mode == null || (!MODE_NO_OPEN.equals(mode) && !MODE_APP_TIME.equals(mode))) {
            mode = MODE_NO_OPEN;
        }
        pinHash = intent.getStringExtra(EXTRA_PIN_HASH);
        if (pinHash != null && pinHash.trim().isEmpty()) {
            pinHash = null;
        }
        String sessionId = intent.getStringExtra(EXTRA_SESSION_ID);
        if (sessionId == null) {
            sessionId = "";
        }
        blockAtMillis = intent.getLongExtra(EXTRA_BLOCK_AT, System.currentTimeMillis());
        stopAtMillis = intent.getLongExtra(EXTRA_STOP_AT, 0L);
        limitMillis = intent.getLongExtra(EXTRA_LIMIT_MILLIS, 0L);
        usedMillis = 0L;

        String label = intent.getStringExtra(EXTRA_LABEL);
        if (label == null || label.isEmpty()) {
            label = MODE_NO_OPEN.equals(mode) ? "Tempo sem abrir apps" : "Contando tempo dos apps";
        }

        if (guardedPackages.isEmpty() && (!blockBrowsers || guardedDomains.isEmpty())) {
            stopSelf();
            return START_NOT_STICKY;
        }

        if (MODE_NO_OPEN.equals(mode)) {
            BlockerState.start(guardedPackages, blockAtMillis, stopAtMillis, blockNotifications);
        } else {
            // In app_time mode, start muting/blocking only after limitMillis is reached
            BlockerState.start(guardedPackages, Long.MAX_VALUE, 0L, blockNotifications);
        }

        ensureChannels();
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

        statusActive = true;
        statusSessionId = sessionId;
        statusMode = mode;
        statusUsedMillis = 0L;
        statusLimitMillis = limitMillis;
        statusViolationAttempts = 0;
        statusUnlockedByPin = false;
        statusCompleted = false;

        isRunning = true;
        vpnStarted = false;
        notificationsCleared = false;
        lastForegroundPackage = null;
        lastAlarmAtMillis = 0L;
        removeOverlay();
        handler.removeCallbacks(pollRunnable);
        handler.post(pollRunnable);

        return START_NOT_STICKY;
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        if (!keepAliveOnSwipe) {
            stopVpnBlocker();
            BlockerState.stop();
            removeOverlay();
            statusActive = false;
            stopSelf();
        }
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public void onDestroy() {
        isRunning = false;
        statusActive = false;
        handler.removeCallbacks(pollRunnable);
        removeOverlay();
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

        // Mode 1 (no_open): ends automatically at stopAtMillis with congrats notification
        if (MODE_NO_OPEN.equals(mode) && stopAtMillis > 0L && now >= stopAtMillis) {
            isRunning = false;
            statusActive = false;
            statusCompleted = true;
            handler.removeCallbacks(pollRunnable);
            removeOverlay();
            stopVpnBlocker();
            BlockerState.stop();
            if (statusViolationAttempts == 0) {
                sendCongratsNotification(
                    "Parabéns! Meta cumprida no Rabugento",
                    "Você cumpriu o tempo combinado sem abrir os apps bloqueados!"
                );
            } else {
                sendCongratsNotification(
                    "Tempo encerrado no Rabugento",
                    "O bloqueio terminou. Houve "
                        + statusViolationAttempts
                        + " tentativa(s) de abrir app bloqueado."
                );
            }
            stopSelf();
            return;
        }

        boolean screenActive = isScreenInteractiveAndUnlocked();
        String fgPackage = screenActive ? detectForegroundPackage(now) : null;
        boolean inGuardedApp = screenActive
            && fgPackage != null
            && guardedPackages.contains(fgPackage);

        boolean shouldBlockNow;
        if (MODE_APP_TIME.equals(mode)) {
            if (inGuardedApp && overlayView == null) {
                usedMillis += POLL_INTERVAL_MS;
                statusUsedMillis = usedMillis;
            }
            shouldBlockNow = limitMillis > 0L && usedMillis >= limitMillis;
            if (shouldBlockNow && !notificationsCleared) {
                BlockerState.start(guardedPackages, now, 0L, blockNotifications);
            }
        } else {
            shouldBlockNow = now >= blockAtMillis;
        }

        if (!shouldBlockNow) {
            return;
        }

        if (blockNotifications && !notificationsCleared) {
            notificationsCleared = true;
            RabugentoNotificationListener.clearActiveGuardedNotifications();
        }

        if (blockBrowsers && !guardedDomains.isEmpty() && !vpnStarted) {
            startVpnBlocker();
        }

        // Only whistle and show the blocking overlay when the user actually tries to open/use a blocked app
        if (inGuardedApp) {
            if (overlayView == null) {
                statusViolationAttempts += 1;
                showBlockOverlay();
            }
            if (now - lastAlarmAtMillis >= ALARM_COOLDOWN_MS) {
                lastAlarmAtMillis = now;
                playWhistleAndVibrate(this);
            }
        } else if (overlayView != null) {
            removeOverlay();
        }
    }

    private boolean isScreenInteractiveAndUnlocked() {
        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (pm != null && !pm.isInteractive()) {
            return false;
        }
        KeyguardManager km = (KeyguardManager) getSystemService(Context.KEYGUARD_SERVICE);
        return km == null || !km.isKeyguardLocked();
    }

    private void showBlockOverlay() {
        if (overlayView != null) return;

        if (!Settings.canDrawOverlays(this)) {
            ejectToHomeAndApp();
            return;
        }

        try {
            windowManager = (WindowManager) getSystemService(WINDOW_SERVICE);
            if (windowManager == null) {
                ejectToHomeAndApp();
                return;
            }

            final float density = getResources().getDisplayMetrics().density;
            int pad = (int) (24 * density);

            LinearLayout root = new LinearLayout(this);
            root.setOrientation(LinearLayout.VERTICAL);
            root.setGravity(Gravity.CENTER);
            root.setBackgroundColor(Color.parseColor("#F5110F14"));
            root.setPadding(pad, pad, pad, pad);

            LinearLayout card = new LinearLayout(this);
            card.setOrientation(LinearLayout.VERTICAL);
            card.setGravity(Gravity.CENTER_HORIZONTAL);
            card.setPadding(pad, pad, pad, pad);
            GradientDrawable cardBg = new GradientDrawable();
            cardBg.setColor(Color.parseColor("#1C1917"));
            cardBg.setCornerRadius(24 * density);
            cardBg.setStroke((int) (2 * density), Color.parseColor("#EF4444"));
            card.setBackground(cardBg);

            TextView badge = new TextView(this);
            badge.setText("APITO DO RABUGENTO");
            badge.setTextColor(Color.parseColor("#FCA5A5"));
            badge.setTextSize(12f);
            badge.setTypeface(Typeface.DEFAULT_BOLD);
            badge.setGravity(Gravity.CENTER);
            card.addView(badge);

            TextView title = new TextView(this);
            title.setText("App bloqueado!");
            title.setTextColor(Color.parseColor("#FBBF24"));
            title.setTextSize(26f);
            title.setTypeface(Typeface.DEFAULT_BOLD);
            title.setGravity(Gravity.CENTER);
            title.setPadding(0, (int) (10 * density), 0, (int) (8 * density));
            card.addView(title);

            TextView subtitle = new TextView(this);
            subtitle.setText(
                MODE_NO_OPEN.equals(mode)
                    ? "Este app está no tempo sem abrir. Fecha isso e respeita o combinado!"
                    : "Seu tempo de uso desse app acabou! Chega de tela por agora."
            );
            subtitle.setTextColor(Color.parseColor("#E7E5E4"));
            subtitle.setTextSize(15f);
            subtitle.setGravity(Gravity.CENTER);
            subtitle.setPadding(0, 0, 0, (int) (20 * density));
            card.addView(subtitle);

            Button leaveBtn = new Button(this);
            leaveBtn.setText("Sair do app agora");
            leaveBtn.setTextColor(Color.parseColor("#110F14"));
            leaveBtn.setTypeface(Typeface.DEFAULT_BOLD);
            leaveBtn.setAllCaps(false);
            GradientDrawable btnBg = new GradientDrawable();
            btnBg.setColor(Color.parseColor("#FBBF24"));
            btnBg.setCornerRadius(16 * density);
            leaveBtn.setBackground(btnBg);
            LinearLayout.LayoutParams btnParams = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            );
            btnParams.bottomMargin = (int) (12 * density);
            leaveBtn.setLayoutParams(btnParams);
            leaveBtn.setOnClickListener(v -> {
                removeOverlay();
                ejectToHomeOnly();
            });
            card.addView(leaveBtn);

            if (pinHash != null && !pinHash.isEmpty()) {
                TextView pinLabel = new TextView(this);
                pinLabel.setText("Ou desbloqueie com a senha (PIN):");
                pinLabel.setTextColor(Color.parseColor("#A8A29E"));
                pinLabel.setTextSize(12f);
                pinLabel.setGravity(Gravity.CENTER);
                pinLabel.setPadding(0, (int) (6 * density), 0, (int) (6 * density));
                card.addView(pinLabel);

                EditText pinInput = new EditText(this);
                pinInput.setHint("Digite o PIN");
                pinInput.setHintTextColor(Color.parseColor("#78716C"));
                pinInput.setTextColor(Color.WHITE);
                pinInput.setGravity(Gravity.CENTER);
                pinInput.setInputType(
                    InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_VARIATION_PASSWORD
                );
                GradientDrawable inputBg = new GradientDrawable();
                inputBg.setColor(Color.parseColor("#0C0A09"));
                inputBg.setCornerRadius(12 * density);
                inputBg.setStroke((int) density, Color.parseColor("#57534E"));
                pinInput.setBackground(inputBg);
                pinInput.setPadding((int) (12 * density), (int) (10 * density), (int) (12 * density), (int) (10 * density));
                LinearLayout.LayoutParams inputParams = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                );
                inputParams.bottomMargin = (int) (10 * density);
                pinInput.setLayoutParams(inputParams);
                overlayPinInput = pinInput;
                card.addView(pinInput);

                TextView errView = new TextView(this);
                errView.setTextColor(Color.parseColor("#F87171"));
                errView.setTextSize(12f);
                errView.setGravity(Gravity.CENTER);
                errView.setVisibility(View.GONE);
                overlayErrorText = errView;
                card.addView(errView);

                Button unlockBtn = new Button(this);
                unlockBtn.setText("Desbloquear com PIN");
                unlockBtn.setTextColor(Color.WHITE);
                unlockBtn.setTypeface(Typeface.DEFAULT_BOLD);
                unlockBtn.setAllCaps(false);
                GradientDrawable unlockBg = new GradientDrawable();
                unlockBg.setColor(Color.parseColor("#292524"));
                unlockBg.setCornerRadius(14 * density);
                unlockBg.setStroke((int) density, Color.parseColor("#57534E"));
                unlockBtn.setBackground(unlockBg);
                unlockBtn.setLayoutParams(new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ));
                unlockBtn.setOnClickListener(v -> {
                    SharedPreferences prefs = getSharedPreferences(PIN_PREFS_NAME, MODE_PRIVATE);
                    long nowMs = System.currentTimeMillis();
                    long lockedUntil = prefs.getLong(KEY_PIN_LOCKED_UNTIL, 0L);
                    if (nowMs < lockedUntil) {
                        long waitSec = Math.max(1L, (lockedUntil - nowMs + 999L) / 1000L);
                        if (overlayErrorText != null) {
                            overlayErrorText.setText("Muitas tentativas. Aguarde " + waitSec + "s.");
                            overlayErrorText.setVisibility(View.VISIBLE);
                        }
                        return;
                    }

                    String entered = overlayPinInput != null
                        ? overlayPinInput.getText().toString().trim()
                        : "";
                    if (verifyPinHash(entered, pinHash)) {
                        prefs.edit()
                            .putInt(KEY_PIN_ATTEMPTS, 0)
                            .putLong(KEY_PIN_LOCKED_UNTIL, 0L)
                            .apply();
                        statusUnlockedByPin = true;
                        isRunning = false;
                        statusActive = false;
                        handler.removeCallbacks(pollRunnable);
                        removeOverlay();
                        stopVpnBlocker();
                        BlockerState.stop();
                        stopSelf();
                    } else if (overlayErrorText != null) {
                        int attempts = prefs.getInt(KEY_PIN_ATTEMPTS, 0) + 1;
                        long nextLockUntil = 0L;
                        if (attempts >= PIN_MAX_ATTEMPTS) {
                            int exp = Math.min(attempts - PIN_MAX_ATTEMPTS, 4);
                            long cooldownMs = Math.min(
                                PIN_MAX_COOLDOWN_MS,
                                PIN_BASE_COOLDOWN_MS * (1L << exp)
                            );
                            nextLockUntil = nowMs + cooldownMs;
                            long waitSec = Math.max(1L, (cooldownMs + 999L) / 1000L);
                            overlayErrorText.setText("Muitas tentativas. Aguarde " + waitSec + "s.");
                        } else {
                            int remaining = PIN_MAX_ATTEMPTS - attempts;
                            overlayErrorText.setText(
                                "PIN incorreto! Restam " + remaining + " tentativa(s)."
                            );
                        }
                        prefs.edit()
                            .putInt(KEY_PIN_ATTEMPTS, attempts)
                            .putLong(KEY_PIN_LOCKED_UNTIL, nextLockUntil)
                            .apply();
                        overlayErrorText.setVisibility(View.VISIBLE);
                        if (overlayPinInput != null) {
                            overlayPinInput.setText("");
                        }
                    }
                });
                card.addView(unlockBtn);
            }

            LinearLayout.LayoutParams cardParams = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            );
            root.addView(card, cardParams);

            int overlayType = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                : WindowManager.LayoutParams.TYPE_PHONE;

            int windowFlags = pinHash != null && !pinHash.isEmpty()
                ? WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
                : (WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
                    | WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE);

            WindowManager.LayoutParams params = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.MATCH_PARENT,
                overlayType,
                windowFlags,
                PixelFormat.TRANSLUCENT
            );
            params.gravity = Gravity.CENTER;

            windowManager.addView(root, params);
            overlayView = root;
        } catch (Exception ignored) {
            ejectToHomeAndApp();
        }
    }

    private void removeOverlay() {
        if (overlayView != null && windowManager != null) {
            try {
                windowManager.removeView(overlayView);
            } catch (Exception ignored) {
                // Ignore if already detached
            }
        }
        overlayView = null;
        overlayErrorText = null;
        overlayPinInput = null;
    }

    public static void playWhistleAndVibrate(Context ctx) {
        // Native vibration
        try {
            long[] pattern = new long[] {0, 260, 120, 320, 120, 360};
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                VibratorManager vm = (VibratorManager) ctx.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                if (vm != null) {
                    vm.getDefaultVibrator().vibrate(VibrationEffect.createWaveform(pattern, -1));
                }
            } else {
                Vibrator vib = (Vibrator) ctx.getSystemService(Context.VIBRATOR_SERVICE);
                if (vib != null) {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        vib.vibrate(VibrationEffect.createWaveform(pattern, -1));
                    } else {
                        vib.vibrate(pattern, -1);
                    }
                }
            }
        } catch (Exception ignored) {
            // Best-effort vibration
        }

        // Native loud whistle sound via AudioTrack (works even when WebView is in background)
        new Thread(() -> {
            AudioTrack track = null;
            try {
                int sampleRate = 44100;
                int durationMs = 900;
                int numSamples = (sampleRate * durationMs) / 1000;
                short[] samples = new short[numSamples];
                double phase = 0.0;

                for (int i = 0; i < numSamples; i++) {
                    double t = (double) i / sampleRate;
                    // Two crisp referee-whistle blasts: 0..0.38s and 0.48..0.88s
                    boolean active = (t < 0.38) || (t >= 0.48 && t < 0.88);
                    if (!active) {
                        samples[i] = 0;
                        continue;
                    }
                    // Pea-whistle trill modulation around 2750 Hz
                    double freq = 2750.0 + 190.0 * Math.sin(2.0 * Math.PI * 38.0 * t);
                    phase += (2.0 * Math.PI * freq) / sampleRate;
                    double env = 1.0;
                    double localT = t < 0.38 ? t : (t - 0.48);
                    double segLen = t < 0.38 ? 0.38 : 0.40;
                    if (localT < 0.02) env = localT / 0.02;
                    else if (localT > segLen - 0.03) env = Math.max(0.0, (segLen - localT) / 0.03);
                    double wave = 0.82 * Math.sin(phase) + 0.18 * Math.sin(phase * 2.0);
                    samples[i] = (short) (wave * env * Short.MAX_VALUE * 0.9);
                }

                AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build();
                AudioFormat format = new AudioFormat.Builder()
                    .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .setSampleRate(sampleRate)
                    .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                    .build();

                track = new AudioTrack(
                    attrs,
                    format,
                    samples.length * 2,
                    AudioTrack.MODE_STATIC,
                    android.media.AudioManager.AUDIO_SESSION_ID_GENERATE
                );
                track.write(samples, 0, samples.length);
                track.play();
                Thread.sleep(durationMs + 120);
            } catch (Exception ignored) {
                // Best-effort native whistle
            } finally {
                if (track != null) {
                    try {
                        track.stop();
                        track.release();
                    } catch (Exception ignored) {
                        // Ignore cleanup errors
                    }
                }
            }
        }, "RabugentoWhistle").start();
    }

    private static boolean verifyPinHash(String enteredPin, String expectedHash) {
        if (enteredPin == null || enteredPin.isEmpty() || expectedHash == null) return false;
        try {
            String salted = "rabugento-pin-v1:" + enteredPin.trim();
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(salted.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : digest) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString().equalsIgnoreCase(expectedHash);
        } catch (Exception e) {
            return false;
        }
    }

    private void startVpnBlocker() {
        try {
            if (VpnService.prepare(this) != null) {
                return;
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

        long lookback = lastForegroundPackage == null ? 60L * 60L * 1000L : 10_000L;
        UsageEvents events = usm.queryEvents(now - lookback, now);
        if (events == null) return lastForegroundPackage;
        UsageEvents.Event event = new UsageEvents.Event();
        while (events.hasNextEvent()) {
            events.getNextEvent(event);
            int type = event.getEventType();
            if (type == UsageEvents.Event.ACTIVITY_RESUMED
                    || type == UsageEvents.Event.MOVE_TO_FOREGROUND) {
                String pkg = event.getPackageName();
                if (pkg != null && !"com.android.systemui".equals(pkg)) {
                    lastForegroundPackage = pkg;
                }
            }
        }
        return lastForegroundPackage;
    }

    private void ejectToHomeOnly() {
        try {
            Intent homeIntent = new Intent(Intent.ACTION_MAIN);
            homeIntent.addCategory(Intent.CATEGORY_HOME);
            homeIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(homeIntent);
        } catch (Exception ignored) {
            // Best-effort home ejection
        }
    }

    private void ejectToHomeAndApp() {
        ejectToHomeOnly();
        try {
            Intent appIntent = new Intent(this, MainActivity.class);
            appIntent.addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK
                    | Intent.FLAG_ACTIVITY_SINGLE_TOP
                    | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT
            );
            startActivity(appIntent);
        } catch (Exception ignored) {
            // Best-effort app foreground
        }
    }

    private void sendCongratsNotification(String title, String body) {
        try {
            Intent openApp = new Intent(this, MainActivity.class);
            PendingIntent pi = PendingIntent.getActivity(
                this,
                1,
                openApp,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            Notification notif = new NotificationCompat.Builder(this, CONGRATS_CHANNEL_ID)
                .setContentTitle(title)
                .setContentText(body)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setAutoCancel(true)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setContentIntent(pi)
                .build();
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.notify(CONGRATS_NOTIFICATION_ID, notif);
            }
        } catch (Exception ignored) {
            // Best-effort congrats notification
        }
    }

    private void ensureChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager == null) return;

            NotificationChannel guardChannel = new NotificationChannel(
                GUARD_CHANNEL_ID,
                "Rabugento — Vigia de Apps",
                NotificationManager.IMPORTANCE_LOW
            );
            guardChannel.setDescription("Mantém o Rabugento vigiando os apps escolhidos durante a sessão");
            manager.createNotificationChannel(guardChannel);

            NotificationChannel congratsChannel = new NotificationChannel(
                CONGRATS_CHANNEL_ID,
                "Rabugento — Parabéns e Metas",
                NotificationManager.IMPORTANCE_HIGH
            );
            congratsChannel.setDescription("Avisa quando você cumpre o limite combinado no Rabugento");
            manager.createNotificationChannel(congratsChannel);
        }
    }

    private Notification buildNotification(String label, int appCount) {
        Intent openApp = new Intent(this, MainActivity.class);
        PendingIntent pi = PendingIntent.getActivity(
            this,
            0,
            openApp,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        String subtitle = MODE_NO_OPEN.equals(mode)
            ? "Tempo sem abrir " + appCount + (appCount == 1 ? " app" : " apps")
            : "Contando tempo de " + appCount + (appCount == 1 ? " app" : " apps");

        return new NotificationCompat.Builder(this, GUARD_CHANNEL_ID)
            .setContentTitle("Rabugento vigiando — " + label)
            .setContentText(subtitle)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setOngoing(true)
            .setContentIntent(pi)
            .build();
    }
}
