const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm')
const {EventEmitter}=require('node:events')
const {createUiUpdater,readPage}=require('../ui-update.cjs')
const old='2026-12-19-r2345-photographer-polish',target='2026-12-19-r2347-photographer-auto-ui'
test('download while subframes are loading or editor open, apply automatically as soon as safe',async()=>{
 let rev=old,safe=false,ready=true,mainLoading=true,prepared=0,committed=0,reloads=0,notice=0,checks=[]
 const wc=Object.assign(new EventEmitter(),{getURL:()=> 'https://photobridge.ir/photographer',isLoading:()=>true,isLoadingMainFrame:()=>mainLoading,executeJavaScript:async code=>code.includes('showApplied')?(notice++,undefined):{revision:rev,ready,safe,reason:'editing'},reloadIgnoringCache(){reloads++;rev=target;this.emit('did-finish-load')}})
 const shell={getManifest:async()=>({revision:target}),prepare:async()=>{prepared++;return true},commit:()=>{committed++;return true}}
 const u=createUiUpdater({win:{webContents:wc},ses:{},shell,online:()=>true,delay:async()=>{},now:()=>100000,onCheck:x=>checks.push(x)})
 assert.equal((await u.run()).status,'deferred');assert.equal(prepared,1);assert.equal(committed,0)
 mainLoading=false;assert.equal((await u.run()).status,'deferred');assert.equal(prepared,2);assert.equal(reloads,0)
 safe=true;assert.equal((await u.run()).status,'applied');assert.equal(committed,1);assert.equal(reloads,1);assert.equal(notice,1)
 assert.equal(checks.at(-1).applied,true)
})
test('network/staging failure remains visible in diagnostic status and auto retry works',async()=>{
 let rev=old,fails=true,reloads=0,checks=[]
 const wc=Object.assign(new EventEmitter(),{getURL:()=> 'https://photobridge.ir/equipment-rental/book',isLoading:()=>false,executeJavaScript:async code=>code.includes('showApplied')?undefined:{revision:rev,ready:true,safe:true},reloadIgnoringCache(){reloads++;rev=target;this.emit('did-finish-load')}})
 const u=createUiUpdater({win:{webContents:wc},ses:{},shell:{getManifest:async()=>({revision:target}),prepare:async()=>{if(fails)throw Error('network');return true},commit:()=>true},online:()=>true,delay:async()=>{},onCheck:x=>checks.push(x)})
 assert.equal((await u.run()).status,'error');assert.match(checks.at(-1).reason,/downloading: network/);assert.equal(reloads,0)
 fails=false;assert.equal((await u.run()).status,'applied');assert.equal(reloads,1)
})
test('idle empty login is safe; selected files and actual edits cannot be bypassed by legacy ready flag',()=>{
 let time=100000,files=[],values=[],login=true,legacy=false
 const el={getClientRects:()=>[1],ownerDocument:{defaultView:{getComputedStyle:()=>({visibility:'visible'})}}}
 const doc={readyState:'complete',hidden:false,body:{},documentElement:{classList:{contains:()=>false}},addEventListener(){},querySelector:s=>s.includes('meta[')?{content:old}:null,querySelectorAll:s=>s==='input[type=file]'?files:s==='.unifiedLoginPage'&&login?[el]:s==='.unifiedLoginPage input:not([type=hidden])'?values:[]}
 const ctx=vm.createContext({window:{pb2324UiSafe:()=>legacy},document:doc,location:{pathname:'/photographer'},Date:{now:()=>time},WeakSet})
 const read=()=>vm.runInContext('('+readPage.toString()+')(true)',ctx)
 assert.equal(read().safe,false);time+=9000;assert.equal(read().safe,true)
 values=[{value:'entered password'}];assert.equal(read().safe,false)
 legacy=true;files=[{files:[{}]}];assert.equal(read().safe,false);assert.equal(read().reason,'editing')
})
