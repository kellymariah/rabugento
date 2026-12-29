package com.kellymariah.rabugento;

import java.util.Collection;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;

/**
 * Thread-safe shared state between RabugentoGuardService and RabugentoNotificationListener.
 */
public final class BlockerState {
    private static volatile boolean active = false;
    private static volatile boolean blockNotifications = false;
    private static volatile long blockAtMillis = 0L;
    private static volatile Set<String> guardedPackages = Collections.emptySet();

    private BlockerState() {}

    public static void start(Collection<String> packages, long blockAt, boolean muteNotifications) {
        Set<String> copy = new HashSet<>();
        if (packages != null) {
            copy.addAll(packages);
        }
        guardedPackages = Collections.unmodifiableSet(copy);
        blockAtMillis = blockAt;
        blockNotifications = muteNotifications;
        active = !copy.isEmpty();
    }

    public static void stop() {
        active = false;
        blockNotifications = false;
        blockAtMillis = 0L;
        guardedPackages = Collections.emptySet();
    }

    public static boolean shouldBlockNotification(String packageName) {
        if (!active || !blockNotifications || packageName == null) {
            return false;
        }
        if (System.currentTimeMillis() < blockAtMillis) {
            return false;
        }
        return guardedPackages.contains(packageName);
    }
}
