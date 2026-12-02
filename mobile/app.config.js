if (process.env.RIDESHARE_LOCAL_RELEASE === '1' || process.env.EAS_BUILD === 'true') {
  if (!/^https:\/\//.test(process.env.EXPO_PUBLIC_SUPABASE_URL || '') ||
      !/^sb_publishable_[\w-]+$/.test(process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '') ||
      !/^AIza[\w-]{35}$/.test(process.env.GOOGLE_MAPS_ANDROID_API_KEY || '')) {
    throw new Error('Standalone builds require the hosted Supabase URL, publishable key and restricted Android Maps key.');
  }
  const allowed = ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY'];
  if (Object.keys(process.env).some(name => name.startsWith('EXPO_PUBLIC_') && !allowed.includes(name))) {
    throw new Error('Unexpected public environment variable. Review it before release.');
  }
}

module.exports = {
  expo: {
    name: 'RideShare Pro',
    slug: 'rideshare-pro',
    version: '1.0.0',
    icon: './assets/icon.png',
    orientation: 'portrait',
    userInterfaceStyle: 'light',
    backgroundColor: '#F5F7F6',
    plugins: [
      ['react-native-maps', { androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_ANDROID_API_KEY || '' }],
      ['expo-splash-screen', { backgroundColor: '#FFFFFF', image: './assets/splash-mark.png', imageWidth: 160 }],
      './plugins/withWindowsCMake',
      './plugins/withLocalReleaseSigning',
    ],
    extra: { googleMapsAndroidConfigured: Boolean(process.env.GOOGLE_MAPS_ANDROID_API_KEY) },
    android: {
      package: 'com.ridesharepro.app', versionCode: 1, allowBackup: false,
      adaptiveIcon: { foregroundImage: './assets/adaptive-foreground.png', backgroundColor: '#087F5B' },
      softwareKeyboardLayoutMode: 'resize',
      blockedPermissions: [
        'android.permission.ACCESS_FINE_LOCATION', 'android.permission.ACCESS_COARSE_LOCATION',
        'android.permission.ACCESS_BACKGROUND_LOCATION', 'android.permission.RECORD_AUDIO',
        'android.permission.CAMERA', 'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE', 'android.permission.READ_MEDIA_IMAGES',
        'android.permission.READ_MEDIA_VIDEO', 'android.permission.READ_MEDIA_AUDIO',
        'android.permission.SYSTEM_ALERT_WINDOW', 'android.permission.VIBRATE',
        'android.permission.POST_NOTIFICATIONS',
        'android.permission.RECEIVE_BOOT_COMPLETED', 'android.permission.FOREGROUND_SERVICE',
        'android.permission.WAKE_LOCK',
      ],
    },
    ios: { bundleIdentifier: 'com.ridesharepro.app', supportsTablet: true },
  },
};
