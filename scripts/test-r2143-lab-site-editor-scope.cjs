const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{Readable}=require('node:stream');
const labId='11111111-1111-4111-8111-111111111111',wrongId='22222222-2222-4222-8222-222222222222',token='A'.repeat(43),origin='https://photobridge.ir';
function request(fields,overrides={}){const req=Readable.from([Buffer.from(new URLSearchParams(fields).toString())]);req.method='POST';req.headers={origin,'content-type':'application/x-www-form-urlencoded',cookie:'photobridge_lab_session=wrong-cookie',...overrides};return req}
test('R2143: scoped navigation validates origin, bounded form, token and exact account',async()=>{
 const {readLabSiteScopedForm,attachLabSiteScope,labSiteScopeMatches}=await import('../dist/api/lab-site-editor-scope.js');
 const req=request({token,labId}),scope=await readLabSiteScopedForm(req,origin);
 assert.deepEqual(scope,{token,labId});attachLabSiteScope(req,scope);
 assert.equal(req.headers.authorization,'Bearer '+token);assert.equal(req.headers['x-photobridge-impersonation'],'1');assert.equal(req.headers['x-photobridge-impersonation-lab-id'],labId);
 assert.equal(req.headers.cookie,'photobridge_lab_session=wrong-cookie');
 assert(labSiteScopeMatches({labId,labRole:'lab_admin'},scope));
 assert(!labSiteScopeMatches({labId:wrongId,labRole:'lab_admin'},scope));
 assert(!labSiteScopeMatches({labId,labRole:'customer'},scope));assert(!labSiteScopeMatches(null,scope));
 for(const r of [request({token,labId},{origin:'https://evil.example'}),request({token,labId},{origin:'null'}),request({token,labId},{'content-type':'application/json'}),request({token:'x',labId}),request({token,labId:'x'}),request([['token',token],['labId',labId],['labId',wrongId]]),request({token:'x'.repeat(600),labId})])assert.equal(await readLabSiteScopedForm(r,origin),null);
});
test('R2143: browser scope is explicit, never put in URL, and invalid temporary sessions do not use normal account',()=>{
 const source=fs.readFileSync('dist/web/photobridge-r2143-lab-site-scope.js','utf8'),storage=new Map(),forms=[],win={};
 const document={body:{append(f){forms.push(f)}},createElement(tag){return tag==='form'?{children:[],append(x){this.children.push(x)},submit(){this.submitted=true},remove(){}}:{}},addEventListener(){}};
 vm.runInNewContext(source,{window:win,sessionStorage:{getItem:key=>storage.get(key)||null},location:{pathname:'/lab/site-editor'},document,setTimeout:fn=>fn()});
 const scope=win.PBLabSiteScope;assert.equal(scope.read(),null);
 storage.set('photobridge_admin_impersonation',JSON.stringify({role:'lab',labId}));storage.set('lablink_test_session',token);
 const selected=scope.read();assert.equal(selected.labId,labId);assert.equal(scope.headers(selected).authorization,'Bearer '+token);
 scope.post('/lab/site-preview',selected,'pb-site-preview');assert.equal(forms[0].action,'/lab/site-preview');assert.equal(forms[0].method,'POST');assert.equal(forms[0].target,'pb-site-preview');assert.equal(forms[0].children.find(x=>x.name==='token').value,token);assert(forms[0].submitted);
 assert.throws(()=>scope.post('https://evil.example',selected));
 storage.set('lablink_test_session','expired-or-invalid');assert(scope.read().invalid);assert.throws(()=>scope.headers(scope.read()));
});
test('R2143: final route and editor enforce identical account before display or write',async()=>{
 const server=fs.readFileSync('dist/api/server.js','utf8'),editor=fs.readFileSync('dist/web/lab-site-editor.js','utf8'),shell=fs.readFileSync('dist/web/lab-site-editor.html','utf8'),index=fs.readFileSync('dist/web/index.html','utf8');
 assert.match(server,/scope=await readLabSiteScopedForm\(req,new URL\(PUBLIC_APP_URL\)\.origin\)/);
 assert.match(server,/const actor=await auth\(req\);if\(!labSiteScopeMatches\(actor,scope\)\)/);
 assert.match(server,/form-action 'self'/);
 assert.match(editor,/doc\.body\?\.dataset\.siteLabId!==String\(state\.lab\.id\)/);
 assert.match(editor,/x-photobridge-site-lab-id/);assert.match(editor,/PBLabSiteScope\.post\('\/lab\/site-preview'/);
 assert.match(shell,/src="about:blank" data-preview-src="\/lab\/site-preview"/);assert.match(index,/photobridge-r2143-lab-site-scope\.js\?v=r2143/);
 const {renderLabPage}=await import('../dist/api/lab-site-content.js'),lab={id:labId,name:'مثبت',mosbat_one_domain:true,slug:'oneplus',walkin_enabled:true};
 assert.match(renderLabPage(lab,{},origin,{preview:true}).html,new RegExp('data-site-lab-id="'+labId+'"'));
 assert.doesNotMatch(renderLabPage(lab,{},origin,{hostname:'onepluslab.ir'}).html,/data-site-lab-id/);
 const {handleLabSiteManagement}=await import('../dist/api/lab-site-management.js');
 const res={setHeader(){}};
 await handleLabSiteManagement({method:'PUT',headers:{origin,'x-photobridge-site-lab-id':labId}},res,new URL(origin+'/api/lab/site'),{labId:wrongId,labRole:'lab_admin'},{sendJson:(r,status,body)=>{r.status=status;r.body=body},pool:{query(){throw Error('wrong account must not reach database')}}});
 assert.equal(res.status,409);assert.equal(res.body.error,'site_lab_scope_changed');
});
