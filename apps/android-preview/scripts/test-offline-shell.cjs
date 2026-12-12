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
