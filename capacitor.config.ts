import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.kellymariah.rabugento',
  appName: 'Rabugento',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_rabugento',
      iconColor: '#ef4444',
      sound: 'scandal_alarm.wav',
    },
  },
};

export default config;
