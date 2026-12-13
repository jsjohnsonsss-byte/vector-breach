import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.vectorbreach.game',
  appName: 'Vector Breach',
  webDir: 'dist',
  android: {
    backgroundColor: '#050508',
    allowMixedContent: false,
    webContentsDebuggingEnabled: true,
  },
  server: { androidScheme: 'https' },
};

export default config;
