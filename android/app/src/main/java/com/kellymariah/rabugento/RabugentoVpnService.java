package com.kellymariah.rabugento;

import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.VpnService;
import android.os.ParcelFileDescriptor;
import android.system.OsConstants;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Local-only DNS VpnService that blocks selected social-media domains in any browser
 * without routing non-DNS traffic or sending data to any external VPN server.
 */
public class RabugentoVpnService extends VpnService {
    public static final String ACTION_START = "com.kellymariah.rabugento.VPN_START";
    public static final String ACTION_STOP = "com.kellymariah.rabugento.VPN_STOP";
    public static final String EXTRA_DOMAINS = "blocked_domains";
    public static final String EXTRA_KEEP_ALIVE_ON_SWIPE = "keep_alive_on_swipe";

    private static final String VPN_ADDRESS = "10.215.173.1";
    private static final String VIRTUAL_DNS = "10.215.173.2";
    private static final String UPSTREAM_DNS_PRIMARY = "1.1.1.1";
    private static final String UPSTREAM_DNS_FALLBACK = "8.8.8.8";
    private static final int DNS_PORT = 53;
    private static final int DNS_TIMEOUT_MS = 3000;

    private final Set<String> blockedDomains = new HashSet<>();
    private final Object writeLock = new Object();
    private volatile boolean running = false;
    private volatile boolean keepAliveOnSwipe = false;
    private ParcelFileDescriptor vpnInterface;
    private Thread readerThread;
    private ExecutorService dnsExecutor;

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || ACTION_STOP.equals(intent.getAction())) {
            stopVpn();
            stopSelf();
            return START_NOT_STICKY;
        }

        keepAliveOnSwipe = intent.getBooleanExtra(EXTRA_KEEP_ALIVE_ON_SWIPE, false);
        ArrayList<String> domains = intent.getStringArrayListExtra(EXTRA_DOMAINS);
        synchronized (blockedDomains) {
            blockedDomains.clear();
            if (domains != null) {
                for (String d : domains) {
                    if (d != null && !d.trim().isEmpty()) {
                        blockedDomains.add(d.trim().toLowerCase(Locale.ROOT));
                    }
                }
            }
        }

        if (blockedDomains.isEmpty()) {
            stopVpn();
            stopSelf();
            return START_NOT_STICKY;
        }

        if (!running) {
            startVpn();
        }
        return START_NOT_STICKY;
    }

    @Override
    public void onRevoke() {
        stopVpn();
        stopSelf();
        super.onRevoke();
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        if (!keepAliveOnSwipe) {
            stopVpn();
            stopSelf();
        }
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public void onDestroy() {
        stopVpn();
        super.onDestroy();
    }

    private void startVpn() {
        Builder builder = new Builder()
            .setSession("Rabugento — Bloqueio de Sites")
            .setBlocking(true)
            .addAddress(VPN_ADDRESS, 32)
            .addDnsServer(VIRTUAL_DNS)
            .addRoute(VIRTUAL_DNS, 32)
            .allowFamily(OsConstants.AF_INET6);

        try {
            builder.addDisallowedApplication(getPackageName());
        } catch (PackageManager.NameNotFoundException ignored) {
            // Safe to ignore
        }

        ParcelFileDescriptor pfd = builder.establish();
        if (pfd == null) {
            stopSelf();
            return;
        }

        vpnInterface = pfd;
        running = true;
        dnsExecutor = Executors.newFixedThreadPool(8);

        final FileInputStream in = new FileInputStream(pfd.getFileDescriptor());
        final FileOutputStream out = new FileOutputStream(pfd.getFileDescriptor());

        readerThread = new Thread(() -> runPacketLoop(in, out), "RabugentoVpnReader");
        readerThread.start();
    }

    private void stopVpn() {
        running = false;
        if (dnsExecutor != null) {
            dnsExecutor.shutdownNow();
            dnsExecutor = null;
        }
        if (vpnInterface != null) {
            try {
                vpnInterface.close();
            } catch (IOException ignored) {
                // Ignore close error
            }
            vpnInterface = null;
        }
        if (readerThread != null) {
            readerThread.interrupt();
            readerThread = null;
        }
    }

    private void runPacketLoop(FileInputStream in, FileOutputStream out) {
        byte[] buffer = new byte[4096];
        while (running) {
            try {
                int len = in.read(buffer);
                if (len < 0) {
                    break;
                }
                if (len == 0) {
                    try {
                        Thread.sleep(50);
                    } catch (InterruptedException ignored) {
                        break;
                    }
                    continue;
                }
                byte[] packet = new byte[len];
                System.arraycopy(buffer, 0, packet, 0, len);
                ExecutorService exec = dnsExecutor;
                if (exec != null && !exec.isShutdown()) {
                    exec.execute(() -> handlePacket(packet, out));
                }
            } catch (IOException e) {
                if (running) {
                    break;
                }
            }
        }
    }

    private void handlePacket(byte[] packet, FileOutputStream out) {
        if (packet.length < 28) return;
        int version = (packet[0] >> 4) & 0x0F;
        if (version != 4) return; // IPv4 only
        int ihl = (packet[0] & 0x0F) * 4;
        if (ihl < 20 || packet.length < ihl + 8) return;
        int protocol = packet[9] & 0xFF;
        if (protocol != 17) return; // UDP only

        int srcPort = ((packet[ihl] & 0xFF) << 8) | (packet[ihl + 1] & 0xFF);
        int dstPort = ((packet[ihl + 2] & 0xFF) << 8) | (packet[ihl + 3] & 0xFF);
        if (dstPort != DNS_PORT) return;

        int udpLen = ((packet[ihl + 4] & 0xFF) << 8) | (packet[ihl + 5] & 0xFF);
        int dnsOffset = ihl + 8;
        int dnsLen = Math.min(udpLen - 8, packet.length - dnsOffset);
        if (dnsLen < 12) return;

        byte[] dnsQuery = new byte[dnsLen];
        System.arraycopy(packet, dnsOffset, dnsQuery, 0, dnsLen);

        String domain = parseDnsQueryName(dnsQuery);
        byte[] dnsResponse;
        if (domain != null && isDomainBlocked(domain)) {
            dnsResponse = buildNxDomainResponse(dnsQuery);
        } else {
            dnsResponse = forwardDnsQuery(dnsQuery);
        }

        if (dnsResponse == null) return;

        byte[] responsePacket = buildIpv4UdpResponse(
            packet,
            ihl,
            dstPort,
            srcPort,
            dnsResponse
        );
        synchronized (writeLock) {
            if (!running) return;
            try {
                out.write(responsePacket);
            } catch (IOException ignored) {
                // Interface closed
            }
        }
    }

    private boolean isDomainBlocked(String domain) {
        String normalized = domain.toLowerCase(Locale.ROOT);
        synchronized (blockedDomains) {
            if (blockedDomains.contains(normalized)) return true;
            for (String blocked : blockedDomains) {
                if (normalized.endsWith("." + blocked)) {
                    return true;
                }
            }
        }
        return false;
    }

    private String parseDnsQueryName(byte[] dns) {
        int pos = 12;
        StringBuilder sb = new StringBuilder();
        while (pos < dns.length) {
            int labelLen = dns[pos] & 0xFF;
            if (labelLen == 0) break;
            if ((labelLen & 0xC0) != 0) break; // Compression pointer unexpected in question
            pos++;
            if (pos + labelLen > dns.length) return null;
            if (sb.length() > 0) sb.append('.');
            for (int i = 0; i < labelLen; i++) {
                sb.append((char) (dns[pos + i] & 0xFF));
            }
            pos += labelLen;
        }
        return sb.length() > 0 ? sb.toString() : null;
    }

    private byte[] buildNxDomainResponse(byte[] query) {
        byte[] resp = new byte[query.length];
        System.arraycopy(query, 0, resp, 0, query.length);
        // Set QR=1 (response), preserve RD, set RA=1 and RCODE=3 (NXDOMAIN)
        resp[2] = (byte) ((query[2] & 0x01) | 0x81);
        resp[3] = (byte) 0x83;
        // ANCOUNT = 0, NSCOUNT = 0, ARCOUNT = 0
        resp[6] = 0;
        resp[7] = 0;
        resp[8] = 0;
        resp[9] = 0;
        resp[10] = 0;
        resp[11] = 0;
        return resp;
    }

    private byte[] forwardDnsQuery(byte[] query) {
        byte[] result = queryUpstream(query, UPSTREAM_DNS_PRIMARY);
        if (result != null) return result;
        return queryUpstream(query, UPSTREAM_DNS_FALLBACK);
    }

    private byte[] queryUpstream(byte[] query, String upstreamIp) {
        try (DatagramSocket socket = new DatagramSocket()) {
            if (!protect(socket)) {
                return null;
            }
            socket.setSoTimeout(DNS_TIMEOUT_MS);
            InetAddress addr = InetAddress.getByName(upstreamIp);
            DatagramPacket outPacket = new DatagramPacket(query, query.length, addr, DNS_PORT);
            socket.send(outPacket);

            byte[] buf = new byte[2048];
            DatagramPacket inPacket = new DatagramPacket(buf, buf.length);
            socket.receive(inPacket);

            byte[] resp = new byte[inPacket.getLength()];
            System.arraycopy(buf, 0, resp, 0, inPacket.getLength());
            return resp;
        } catch (IOException e) {
            return null;
        }
    }

    private byte[] buildIpv4UdpResponse(
        byte[] request,
        int reqIhl,
        int srcPort,
        int dstPort,
        byte[] payload
    ) {
        int ipHeaderLen = 20;
        int udpLen = 8 + payload.length;
        int totalLen = ipHeaderLen + udpLen;
        byte[] resp = new byte[totalLen];

        // IPv4 header
        resp[0] = 0x45;
        resp[1] = 0x00;
        resp[2] = (byte) ((totalLen >> 8) & 0xFF);
        resp[3] = (byte) (totalLen & 0xFF);
        resp[4] = 0x00;
        resp[5] = 0x00;
        resp[6] = 0x40; // Don't Fragment
        resp[7] = 0x00;
        resp[8] = 64;   // TTL
        resp[9] = 17;   // UDP
        resp[10] = 0;
        resp[11] = 0;
        // Swap src and dst IP addresses
        System.arraycopy(request, 16, resp, 12, 4);
        System.arraycopy(request, 12, resp, 16, 4);

        int checksum = computeIpv4Checksum(resp, ipHeaderLen);
        resp[10] = (byte) ((checksum >> 8) & 0xFF);
        resp[11] = (byte) (checksum & 0xFF);

        // UDP header (checksum 0 is valid for IPv4 UDP per RFC 768)
        resp[20] = (byte) ((srcPort >> 8) & 0xFF);
        resp[21] = (byte) (srcPort & 0xFF);
        resp[22] = (byte) ((dstPort >> 8) & 0xFF);
        resp[23] = (byte) (dstPort & 0xFF);
        resp[24] = (byte) ((udpLen >> 8) & 0xFF);
        resp[25] = (byte) (udpLen & 0xFF);
        resp[26] = 0;
        resp[27] = 0;

        System.arraycopy(payload, 0, resp, 28, payload.length);
        return resp;
    }

    private int computeIpv4Checksum(byte[] header, int len) {
        int sum = 0;
        for (int i = 0; i < len; i += 2) {
            int word = ((header[i] & 0xFF) << 8) | (header[i + 1] & 0xFF);
            sum += word;
            while ((sum >> 16) != 0) {
                sum = (sum & 0xFFFF) + (sum >> 16);
            }
        }
        return (~sum) & 0xFFFF;
    }
}
