import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const source = readFileSync(new URL('../../mobile/app.config.js', import.meta.url), 'utf8');
const valid = {
  RIDESHARE_LOCAL_RELEASE: '1', EXPO_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test', GOOGLE_MAPS_ANDROID_API_KEY: `AIza${'A'.repeat(35)}`,
};
function config(env) {
  const context = { process: { env }, module: { exports: {} } };
  vm.runInNewContext(source, context);
  return context.module.exports.expo;
}
test('standalone config fails closed for missing or privileged client values', () => {
  assert.throws(() => config({ RIDESHARE_LOCAL_RELEASE: '1' }), /require/);
  assert.throws(() => config({ ...valid, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_test_only' }), /require/);
  assert.throws(() => config({ ...valid, EXPO_PUBLIC_SERVER_PASSWORD: 'not-a-real-password' }), /Unexpected public/);
});
test('EAS builds enforce the same environment checks', () => {
  assert.throws(() => config({ EAS_BUILD: 'true' }), /require/);
  assert.equal(config({ ...valid, EAS_BUILD: 'true' }).android.package, 'com.ridesharepro.app');
});
test('release identity and native launch assets are configured', () => {
  const app = config(valid);
  assert.equal(app.name, 'RideShare Pro'); assert.equal(app.version, '1.0.1');
  assert.equal(app.android.versionCode, 2);
  assert.equal(app.android.allowBackup, false);
  for (const name of ['icon.png', 'adaptive-foreground.png', 'splash-mark.png']) {
    const png = readFileSync(new URL(`../../mobile/assets/${name}`, import.meta.url));
    assert.equal(png.readUInt32BE(16), 1024); assert.equal(png.readUInt32BE(20), 1024);
  }
});
test('preview produces a standalone APK and retains a consistent local signing identity', () => {
  const profile = JSON.parse(readFileSync(new URL('../../mobile/eas.json', import.meta.url))).build.preview;
  assert.equal(profile.developmentClient, false); assert.equal(profile.android.buildType, 'apk');
  assert.equal(profile.credentialsSource, 'local'); assert.equal(profile.distribution, 'internal');
});
