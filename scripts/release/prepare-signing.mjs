import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, X509Certificate } from 'node:crypto';
import { execFileSync } from 'node:child_process';

export const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
export const mobile = resolve(root, 'mobile');
export function prepareSigning() {
  const privateDirectory = resolve(mobile, '.release');
  const credentialsPath = resolve(mobile, 'credentials.json');
  mkdirSync(privateDirectory, { recursive: true });
  const javaHome = process.env.JAVA_HOME || 'C:/Program Files/Android/Android Studio/jbr';
  const keytool = resolve(javaHome, 'bin', process.platform === 'win32' ? 'keytool.exe' : 'keytool');
  let credentials;
  if (existsSync(credentialsPath)) {
    credentials = JSON.parse(readFileSync(credentialsPath, 'utf8'));
  } else {
    const keystorePath = '.release/rideshare-release.jks';
    if (existsSync(resolve(mobile, keystorePath))) throw new Error('Existing keystore has no credentials.json. Restore its credentials; do not replace the signing identity.');
    const password = randomBytes(32).toString('base64url');
    credentials = { android: { keystore: { keystorePath, keystorePassword: password, keyAlias: 'rideshare-pro', keyPassword: password } } };
    const env = { ...process.env, RIDESHARE_KEY_PASSWORD: password };
    execFileSync(keytool, ['-genkeypair', '-keystore', resolve(mobile, keystorePath), '-alias', 'rideshare-pro', '-keyalg', 'RSA', '-keysize', '3072', '-validity', '10000', '-storetype', 'JKS', '-dname', 'CN=RideShare Pro, OU=Android, O=RideShare Pro, C=BD', '-storepass:env', 'RIDESHARE_KEY_PASSWORD', '-keypass:env', 'RIDESHARE_KEY_PASSWORD', '-noprompt'], { env, stdio: 'pipe' });
    writeFileSync(credentialsPath, JSON.stringify(credentials, null, 2) + '\n', { mode: 0o600 });
  }
  const key = credentials.android?.keystore;
  if (!key?.keystorePath || !key.keystorePassword || !key.keyAlias || !key.keyPassword) throw new Error('Invalid local signing credentials.');
  const keystore = resolve(mobile, key.keystorePath);
  if (!existsSync(keystore)) throw new Error('Signing keystore is missing. Restore it rather than generating another identity.');
  const env = {
    ...process.env, JAVA_HOME: javaHome, RIDESHARE_LOCAL_RELEASE: '1',
    RIDESHARE_ANDROID_KEYSTORE: keystore, RIDESHARE_ANDROID_STORE_PASSWORD: key.keystorePassword,
    RIDESHARE_ANDROID_KEY_ALIAS: key.keyAlias, RIDESHARE_ANDROID_KEY_PASSWORD: key.keyPassword,
  };
  const certificate = execFileSync(keytool, ['-exportcert', '-rfc', '-keystore', keystore, '-alias', key.keyAlias, '-storepass:env', 'RIDESHARE_ANDROID_STORE_PASSWORD'], { env, encoding: 'utf8', stdio: 'pipe' });
  const x509 = new X509Certificate(certificate);
  const report = { package: 'com.ridesharepro.app', sha1: x509.fingerprint, sha256: x509.fingerprint256, certificateExpires: x509.validTo };
  writeFileSync(resolve(privateDirectory, 'certificate.json'), JSON.stringify(report, null, 2) + '\n');
  return { env, report };
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(JSON.stringify(prepareSigning().report, null, 2));
}
