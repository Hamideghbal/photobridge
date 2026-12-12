const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
test('R2273 ordinary recovery uses existing shared account proof, admin keeps its existing path',()=>{
 const ui=fs.readFileSync('dist/web/assets/index-UIRefine-v655-r84.js','utf8'),server=fs.readFileSync('dist/api/server.js','utf8');
 assert.match(ui,/F=t==="admin"\?"admin":"account",M=async/);
 assert.match(ui,/typeof v.challengeId!=="string"/);
 assert.match(ui,/typeof v.resetToken!=="string"/);
 assert.match(server,/if\(portal==='account'\)return await sharedResetIdentity\(db,mobile\)/);
 assert.match(server,/await setSharedPassword\(c,locked.user_id,nextPasswordHash,\{proof:true,mobile:locked.mobile\}\)/);
});

test('R2273 cache keys preserve existing initial web revision and include new keys',()=>{
 const html=fs.readFileSync('dist/web/index.html','utf8');
 assert.match(html,/assets\/index-UIRefine-v655-r84\.js\?v=r1159(?:&|["'])/);
 assert.match(html,/index-UIRefine-v655-r84\.js\?[^"'\s>]*&notificationLab=r2272&passwordRecovery=r2273/);
});
