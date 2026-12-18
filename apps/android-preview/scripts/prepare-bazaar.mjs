import {verifyBuiltUpdate} from './check-bazaar-update.mjs';
import fs from 'node:fs/promises';import crypto from 'node:crypto';import assert from 'node:assert/strict';
const [apk,certFile,badgingFile]=process.argv.slice(2);
assert.equal(process.env.PB_RELEASE_CHANNEL,'bazaar');
const gradle=await fs.readFile('app/build.gradle','utf8');
const {packageName,versionName,versionCode,certificateSha256:cert}=await verifyBuiltUpdate({gradle,badgingFile,certFile,expectedFingerprint:process.env.PB_ANDROID_CERT_SHA256});
const data=await fs.readFile(apk);const sha=crypto.createHash('sha256').update(data).digest('hex');
const name='PhotoBridge-Bazaar-'+versionName+'.apk';
await fs.mkdir('bazaar-output',{recursive:true});await fs.writeFile('bazaar-output/'+name,data);
await fs.writeFile('bazaar-output/SHA256SUMS.txt',sha+'  '+name+'\n');
await fs.writeFile('bazaar-output/build-info.json',JSON.stringify({channel:'bazaar',status:'review-candidate-not-approved',packageName,versionName,versionCode,sha256:sha,certificateSha256:cert},null,2));
await fs.copyFile('BAZAAR-REVIEW.md','bazaar-output/BAZAAR-REVIEW.md');

await fs.copyFile('BAZAAR-REVIEWER.md','bazaar-output/BAZAAR-REVIEWER.md');
const manifest=JSON.parse(await fs.readFile('app/src/main/assets/bundled-ui/manifest.json','utf8'));
const fonts=Object.keys(manifest.files).filter(p=>/\.(?:woff2?|ttf|otf)$/i.test(p)).sort();
const deps=Array.from(gradle.matchAll(/^\s*implementation\s+'([^']+)'/gm),m=>m[1]);
await fs.writeFile('bazaar-output/ASSET-INVENTORY.json',JSON.stringify({status:'inventory-only-license-review-required',webRevision:manifest.revision,bundledFonts:fonts,directAndroidDependencies:deps,notes:'Transitive dependencies, embedded fonts and non-font media rights require separate verification.'},null,2));

await fs.copyFile('BAZAAR-UPDATE-CONTINUITY.md','bazaar-output/BAZAAR-UPDATE-CONTINUITY.md');
await fs.copyFile('bazaar-release-baseline.json','bazaar-output/bazaar-release-baseline.json');
