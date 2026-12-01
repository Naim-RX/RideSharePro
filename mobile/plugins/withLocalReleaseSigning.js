const { withAppBuildGradle, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');
const fs = require('node:fs');
const path = require('node:path');

module.exports = function withLocalReleaseSigning(config) {
  config = withDangerousMod(config, ['android', result => {
    const rulesFile = path.join(result.modRequest.platformProjectRoot, 'app/proguard-rules.pro');
    const marker = '# RideShare Room reflection constructor';
    const rules = fs.readFileSync(rulesFile, 'utf8');
    if (!rules.includes(marker)) fs.appendFileSync(rulesFile, `\n${marker}\n-keep class androidx.work.impl.WorkDatabase_Impl { *; }\n`);
    return result;
  }]);
  config = withAndroidManifest(config, result => {
    const app = result.modResults.manifest.application[0].$;
    app['android:usesCleartextTraffic'] = 'false';
    return result;
  });
  if (process.env.RIDESHARE_LOCAL_RELEASE !== '1') return config;
  return withAppBuildGradle(config, result => {
    let source = result.modResults.contents;
    const marker = '// RideShare local release signing';
    if (!source.includes(marker)) {
      source += `\n${marker}\nandroid {\n  signingConfigs {\n    release {\n      def keyPath = System.getenv('RIDESHARE_ANDROID_KEYSTORE')\n      if (keyPath) {\n        storeFile file(keyPath)\n        storePassword System.getenv('RIDESHARE_ANDROID_STORE_PASSWORD')\n        keyAlias System.getenv('RIDESHARE_ANDROID_KEY_ALIAS')\n        keyPassword System.getenv('RIDESHARE_ANDROID_KEY_PASSWORD')\n      }\n    }\n  }\n  buildTypes.release.signingConfig = signingConfigs.release\n}\n`;
    }
    result.modResults.contents = source;
    return result;
  });
};
