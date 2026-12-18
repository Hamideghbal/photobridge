import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

export function verifyUpdateIdentity({gradle, badging, signature, expectedFingerprint, baseline}) {
  const declaration = gradle.match(/\bapplicationId\s+'([^']+)'/);
  const declaredName = gradle.match(/\bversionName\s+'([^']+)'/);
  const declaredCode = gradle.match(/\bversionCode\s+(\d+)\b/);
  assert(declaration && declaredName && declaredCode, 'Missing Android identity/version declaration');
  const actual = badging.match(/^package: name='([^']+)' versionCode='(\d+)' versionName='([^']+)'/m);
  assert(actual, 'Missing signed APK package/version metadata');
  const [, packageName, rawCode, versionName] = actual;
  const versionCode = Number(rawCode);
  assert.equal(packageName, baseline.packageName, 'Package ID changed');
  assert.equal(packageName, declaration[1], 'Manifest and Gradle package mismatch');
  assert.equal(versionName, declaredName[1], 'Manifest and Gradle version name mismatch');
  assert.equal(versionCode, Number(declaredCode[1]), 'Manifest and Gradle version code mismatch');
  assert(Number.isSafeInteger(versionCode) && versionCode > baseline.versionCode, 'Version code must exceed last approved Bazaar baseline');
  assert(!/^application-debuggable\b/m.test(badging), 'Debuggable APK cannot be distributed');
  const certs = [...signature.matchAll(/^Signer #\d+ certificate SHA-256 digest: ([a-f0-9]{64})\s*$/gim)];
  assert.equal(certs.length, 1, 'Expected exactly one release signing certificate');
  const certificateSha256 = certs[0][1].toLowerCase();
  assert.equal(certificateSha256, baseline.certificateSha256, 'Certificate differs from original Bazaar APK');
  assert.equal(certificateSha256, expectedFingerprint?.toLowerCase(), 'Certificate differs from CI signing secret');
  return {packageName, versionName, versionCode, certificateSha256};
}

export async function verifyBuiltUpdate({gradle, badgingFile, certFile, expectedFingerprint}) {
  const [baseline, badging, signature] = await Promise.all([
    fs.readFile(new URL('../bazaar-release-baseline.json', import.meta.url), 'utf8').then(JSON.parse),
    fs.readFile(badgingFile, 'utf8'),
    fs.readFile(certFile, 'utf8'),
  ]);
  return verifyUpdateIdentity({gradle, badging, signature, expectedFingerprint, baseline});
}
