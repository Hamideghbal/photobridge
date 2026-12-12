const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const m={exports:{}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,"../app/src/main/assets/offline-shell.js"),"utf8"),{module:m,location:{origin:"https://photobridge.ir",pathname:"/photographer"},window:{get top(){return this}}});
const {valid,scrub,routes,portalForPath}=m.exports;
test("local account must be previously verified and role scoped",()=>{const d={user:{userId:"1",labRole:"customer",labId:"2"}};assert.equal(valid("photographer",d),"photographer|1|2||");assert.equal(valid("lab",d),null);assert.equal(valid("photographer",{user:{...d.user,mustChangePassword:true}}),null);assert.equal(portalForPath("/rental/bookings"),"rental");assert.equal(routes["/api/rental/overview"],"rental")});
test("local snapshots never retain credentials, private URLs or payment details",()=>{const d=scrub({name:"studio",token:"x",password:"x",payment_iban:"x",orders:[{id:"one",url:"https://private.example",status:"ready"}]});assert.equal(d.name,"studio");assert.equal(d.token,undefined);assert.equal(d.password,undefined);assert.equal(d.payment_iban,undefined);assert.equal(d.orders[0].url,"");assert.equal(d.orders[0].status,"ready")});

test("reopen previously verified account while offline; reject changes and uncached routes",async()=>{
 const code=fs.readFileSync(path.join(__dirname,"../app/src/main/assets/offline-shell.js"),"utf8");
 const stored=new Map(),storage={getItem:k=>stored.get(k)||null,setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)};
 const account={user:{userId:"u1",labRole:"customer",labId:"l1"},lab:{id:"l1",name:"Lab"}};
 stored.set("pbAndroidShellV2",JSON.stringify({photographer:{key:"photographer|u1|l1||",verified:Date.now(),me:account,cache:{"/api/customer/orders":{data:{labId:"l1",orders:[{id:"old",status:"ready"}]}}}}}));
 let live=0;const win={pbAndroidOfflineShell:true,fetch:async()=>{live++;throw Error("unexpected network")}};win.top=win;
 const loc={origin:"https://photobridge.ir",pathname:"/photographer/orders",href:"https://photobridge.ir/photographer/orders"};
 vm.runInNewContext(code,{window:win,location:loc,document:{addEventListener(){}},localStorage:storage,URL,Headers,Response,Date,setTimeout,console});
 const opts={headers:{"x-photobridge-portal":"photographer"}};
 assert.equal((await (await win.fetch("/api/auth/me",opts)).json()).user.userId,"u1");
 assert.equal((await (await win.fetch("/api/customer/orders?_lab=l1&_seq=9",opts)).json()).orders[0].id,"old");
 assert.equal((await win.fetch("/api/customer/orders?_lab=l2",opts)).status,503);
 assert.equal((await win.fetch("/api/customer/orders/old",{...opts,method:"PATCH"})).status,503);
 assert.equal((await win.fetch("/api/auth/customer-login",{...opts,method:"POST"})).status,503);
 assert.equal((await (await win.fetch("/api/auth/me",{headers:{"x-photobridge-portal":"lab"}})).json()),null);
 assert.equal(live,0);
 stored.set("pbAndroidShellV2",JSON.stringify({photographer:{key:"x",verified:Date.now()-8*86400000,me:account,cache:{}}}));
 assert.equal(await (await win.fetch("/api/auth/me",opts)).json(),null);
});

test("live verified order data survives restart and becomes local read-only data",async()=>{
 const code=fs.readFileSync(path.join(__dirname,"../app/src/main/assets/offline-shell.js"),"utf8");
 const stored=new Map(),storage={getItem:k=>stored.get(k)||null,setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)};
 const account={user:{userId:"u1",labRole:"customer",labId:"l1"},lab:{id:"l1",name:"Lab"}};
 let live=0;
 const win={fetch:async input=>{live++;const url=new URL(input,"https://photobridge.ir");return new Response(JSON.stringify(url.pathname==="/api/auth/me"?account:{labId:"l1",orders:[{id:"old",status:"ready",token:"private"}]}),{status:200})}};win.top=win;
 const loc={origin:"https://photobridge.ir",pathname:"/photographer/orders",href:"https://photobridge.ir/photographer/orders"};
 const make=window=>vm.runInNewContext(code,{window,location:loc,document:{addEventListener(){}},localStorage:storage,URL,Headers,Response,Date,setTimeout,console});
 make(win);await win.fetch("/api/customer/orders?_lab=l1",{headers:{"x-photobridge-portal":"photographer"}});
 for(let i=0;i<30&&!JSON.parse(stored.get("pbAndroidShellV2")||"{}").photographer?.cache?.["/api/customer/orders"];i++)await new Promise(r=>setTimeout(r,10));
 const d=JSON.parse(stored.get("pbAndroidShellV2"));assert.equal(d.photographer.cache["/api/customer/orders"].data.orders[0].token,undefined);
 const local={pbAndroidOfflineShell:true,fetch:async()=>{throw Error("unexpected network")}};local.top=local;make(local);
 assert.equal((await (await local.fetch("/api/auth/me")).json()).user.userId,"u1");
 assert.equal((await (await local.fetch("/api/customer/orders?_lab=l1")).json()).orders[0].status,"ready");
 assert.ok(live>=3);
});

test("only previously loaded lab is eligible for offline selection",()=>{
 const {cachedLab}=m.exports;
 assert.equal(cachedLab({me:{user:{labId:"l1"}},cache:{"/api/customer/home":{data:{contextLabId:"l1",lab:{id:"l1"}}}}}),"l1");
 assert.equal(cachedLab({me:{user:{labId:"l2"}},cache:{"/api/customer/home":{data:{contextLabId:"l1"}}}}),"");
 assert.equal(cachedLab({me:{user:{labId:"l1"}},cache:{}}),"");
});
test("local lab selection never sends a POST to the server",async()=>{
 const code=fs.readFileSync(path.join(__dirname,"../app/src/main/assets/offline-shell.js"),"utf8");
 const stored=new Map(),storage={getItem:k=>stored.get(k)||null,setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)};
 const account={user:{userId:"u1",labRole:"customer",labId:"l1"},lab:{id:"l1",name:"Lab"}};
 stored.set("pbAndroidShellV2",JSON.stringify({photographer:{key:"photographer|u1|l1||",verified:Date.now(),me:account,cache:{"/api/customer/home":{data:{contextLabId:"l1",lab:account.lab}}}}}));
 let live=0;const win={pbAndroidOfflineShell:true,fetch:async()=>{live++;throw Error("unexpected network")}};win.top=win;
 const loc={origin:"https://photobridge.ir",pathname:"/photographer/orders",href:"https://photobridge.ir/photographer/orders"};
 vm.runInNewContext(code,{window:win,location:loc,document:{addEventListener(){}},localStorage:storage,sessionStorage:storage,URL,Headers,Response,Date,setTimeout,console});
 const opts={method:"POST",headers:{"x-photobridge-portal":"photographer"}};
 assert.equal((await(await win.fetch("/api/customer/labs/l1/select",opts)).json()).localOnly,true);
 assert.equal((await win.fetch("/api/customer/labs/l2/select",opts)).status,503);
 assert.equal(live,0);
});

test("gallery list is locally cacheable without public access tokens",()=>{assert.equal(routes["/api/customer/client-galleries"],"photographer");const x=scrub({galleries:[{id:"g1",public_token:"secret",title:"A"}]});assert.equal(x.galleries[0].public_token,undefined);assert.equal(x.galleries[0].title,"A")});


test("Bazaar channel removes previous personal snapshots and does not restore offline identity",async()=>{
 const code=fs.readFileSync(path.join(__dirname,"../app/src/main/assets/offline-shell.js"),"utf8");
 const stored=new Map([["pbAndroidShellV2",JSON.stringify({photographer:{key:"photographer|u1|l1||",verified:Date.now(),me:{user:{userId:"u1",labRole:"customer",labId:"l1"}},cache:{}}})],["pbAndroidOfflineOrdersV1","{}"]]);
 const storage={getItem:k=>stored.get(k)||null,setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)};
 const win={pbAndroidBazaar:true,pbAndroidOfflineShell:true,fetch:async()=>{throw Error("unexpected network")}};win.top=win;
 vm.runInNewContext(code,{window:win,location:{origin:"https://photobridge.ir",pathname:"/photographer/orders",href:"https://photobridge.ir/photographer/orders"},document:{addEventListener(){}},localStorage:storage,URL,Headers,Response,Date,setTimeout,console});
 assert.equal(stored.has("pbAndroidShellV2"),false);assert.equal(stored.has("pbAndroidOfflineOrdersV1"),false);
 assert.equal(await (await win.fetch("/api/auth/me",{headers:{"x-photobridge-portal":"photographer"}})).json(),null);
});
