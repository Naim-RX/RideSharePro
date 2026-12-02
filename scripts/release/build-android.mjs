import { existsSync, mkdirSync, copyFileSync, writeFileSync, readFileSync } from 'node:fs';
import { resolve, delimiter } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { prepareSigning, root, mobile } from './prepare-signing.mjs';
import { validateSupabaseConfig } from '../../mobile/src/services/supabaseConfig.mjs';

if (existsSync(resolve(mobile, '.env.production'))) process.loadEnvFile(resolve(mobile, '.env.production'));
if (existsSync(resolve(mobile, '.env'))) process.loadEnvFile(resolve(mobile, '.env'));
const config = validateSupabaseConfig(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
if (new URL(config.url).protocol !== 'https:') throw new Error('Standalone builds require a hosted HTTPS Supabase endpoint.');
if (!/^AIza[\w-]{35}$/.test(process.env.GOOGLE_MAPS_ANDROID_API_KEY || '')) throw new Error('A restricted Android Maps key is required.');
const allowed = ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY'];
if (Object.keys(process.env).some(name => name.startsWith('EXPO_PUBLIC_') && !allowed.includes(name))) throw new Error('Unexpected public environment variable. Review it before release.');
const { env: signing, report } = prepareSigning();
const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || resolve(process.env.LOCALAPPDATA || '', 'Android/Sdk');
if (!existsSync(sdk)) throw new Error('Set ANDROID_HOME to the Android SDK directory.');
const env = { ...signing, ANDROID_HOME: sdk, ANDROID_SDK_ROOT: sdk, NODE_ENV: 'production', CI: '1', Path: `${resolve(signing.JAVA_HOME, 'bin')}${delimiter}${process.env.Path || process.env.PATH}` };
const require = createRequire(import.meta.url);
function run(command, args, cwd) {
  const result = spawnSync(command, args, { cwd, env, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} failed with exit code ${result.status}`);
}
run(process.execPath, [require.resolve('expo/bin/cli'), 'prebuild', '--platform', 'android', '--no-install', '--no-clean'], mobile);
run(resolve(signing.JAVA_HOME, 'bin', process.platform === 'win32' ? 'java.exe' : 'java'), ['-Xmx64m', '-Xms64m', '-Dorg.gradle.appname=gradlew', '-jar', resolve(mobile, 'android/gradle/wrapper/gradle-wrapper.jar'), ':app:assembleRelease', '-PreactNativeArchitectures=arm64-v8a,x86_64', '--no-daemon', '--max-workers=2'], resolve(mobile, 'android'));
const apk = resolve(mobile, 'android/app/build/outputs/apk/release/app-release.apk');
if (!existsSync(apk)) throw new Error('Gradle did not produce the expected APK.');
const artifacts = resolve(root, 'artifacts/android');
mkdirSync(artifacts, { recursive: true });
const destination = resolve(artifacts, 'RideSharePro-1.0.1-preview.apk');
copyFileSync(apk, destination);
const sha256 = createHash('sha256').update(readFileSync(destination)).digest('hex');
writeFileSync(resolve(artifacts, 'release.json'), JSON.stringify({ ...report, apk: 'RideSharePro-1.0.1-preview.apk', apkSha256: sha256, abis: ['arm64-v8a', 'x86_64'] }, null, 2) + '\n');
console.log('PASS: signed standalone APK generated at artifacts/android/RideSharePro-1.0.1-preview.apk');
