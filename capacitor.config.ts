import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Kutucuk — Android (Capacitor) yapılandırması.
 * `npm run build && npx cap sync android` sonrası Android Studio / Gradle ile APK üretilir.
 */
const config: CapacitorConfig = {
  appId: 'com.kutucuk.app',
  appName: 'Kutucuk',
  webDir: 'dist',
  backgroundColor: '#08060c',
  android: {
    backgroundColor: '#08060c',
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
    adjustMarginsForEdgeToEdge: 'auto',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1400,
      launchAutoHide: true,
      backgroundColor: '#08060c',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
      splashFullScreen: true,
      splashImmersive: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#08060c',
      overlaysWebView: false,
    },
    LocalNotifications: {
      iconColor: '#F5B942',
    },
  },
};

export default config;
