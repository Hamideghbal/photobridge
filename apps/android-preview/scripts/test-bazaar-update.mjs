import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { verifyUpdateIdentity } from './check-bazaar-update.mjs';
const baseline = JSON.parse(await fs.readFile(new URL('../bazaar-release-baseline.json', import.meta.url), 'utf8'));
const fingerprint=baseline.certificateSha256;
const fixture={baseline,expectedFingerprint:fingerprint,
 gradle:"applicationId 'ir.photobridge.preview'\nversionCode 14\nversionName '0.6.4'",
 badging:"package: name='ir.photobridge.preview' versionCode='14' versionName='0.6.4' platformBuildVersionName='15'",
 signature:"Signer #1 certificate SHA-256 digest: "+fingerprint+"\n"};
test('same package, same signature, higher version',()=>assert.equal(verifyUpdateIdentity(fixture).versionCode,14));
test('changed package is rejected',()=>assert.throws(()=>verifyUpdateIdentity({...fixture,badging:fixture.badging.replace('ir.photobridge.preview','ir.photobridge.new')}),/Package ID changed/));
test('old version rejected',()=>assert.throws(()=>verifyUpdateIdentity({...fixture,gradle:fixture.gradle.replace('14','13'),badging:fixture.badging.replace("'14'","'13'")}),/Version code/));
test('different certificate rejected even if CI secret matches',()=>assert.throws(()=>verifyUpdateIdentity({...fixture,signature:fixture.signature.replace(fingerprint,'a'.repeat(64)),expectedFingerprint:'a'.repeat(64)}),/original Bazaar APK/));
test('missing certificate rejected',()=>assert.throws(()=>verifyUpdateIdentity({...fixture,signature:''}),/exactly one/));
test('mismatched CI secret rejected',()=>assert.throws(()=>verifyUpdateIdentity({...fixture,expectedFingerprint:'b'.repeat(64)}),/CI signing secret/));
test('debug APK rejected',()=>assert.throws(()=>verifyUpdateIdentity({...fixture,badging:fixture.badging+'\napplication-debuggable'}),/Debuggable/));
test('APK version metadata mismatch rejected',()=>assert.throws(()=>verifyUpdateIdentity({...fixture,badging:fixture.badging.replace('0.6.4','0.6.5')}),/version name mismatch/));
test('multiple signers rejected',()=>assert.throws(()=>verifyUpdateIdentity({...fixture,signature:fixture.signature+'Signer #2 certificate SHA-256 digest: '+fingerprint+'\n'}),/exactly one/));
