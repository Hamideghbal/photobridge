const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('marketer installed web app entry is independent and pickup dock shows scoped pending data',()=>{
 const html=read('dist/api/lab-marketer-portal.html'),js=read('dist/web/lab-marketers-r2221.js'),api=read('dist/api/lab-marketers.js');
 assert.match(read('dist/web/index.html'),/lab-marketer-app-entry-r2226\.js/);
 assert.match(read('dist/web/lab-marketer-app-entry-r2226.js'),/href='\/lab\/marketer'/);
 for(const id of ['pickup-count','pickup-notice-text','pickup-requests-view','pickup-request-cards','pickup-enable-notifications'])assert(html.includes('id="'+id+'"'));
 assert.match(js,/120000/);assert.match(js,/30000/);assert.match(js,/Notification\.requestPermission/);
 assert.match(api,/listPendingPickups\(pool,labId,marketerId/);
 assert.match(api,/o\.status='ready' AND r\.requested_at IS NOT NULL/);
 assert.match(api,/ofi\.lab_id=\$1 AND ofi\.order_id=p\.id/);
});
