'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {pb2149Server,pb2149Ui,pb2149Balances,pb2149BalanceLabel}=require('./r2149-credit-balance.cjs');
async function exercise(server,{amount,opening,invoice=null,replay=null}){
 const start=server.indexOf("if (req.method === 'POST' && url.pathname === '/api/lab/finance/payments')"),end=server.indexOf("if (req.method === 'GET' && url.pathname === '/api/lab/finance/customer-statement')",start);
 let balance=opening,inserted=0,transactions=0,finished=0,commits=0;
 const payment={id:'payment',paid_at:'2026-12-01',amount};
 const c={release(){},async query(sql,args){
  if(sql==='COMMIT'){commits++;return {}}
  if(sql.includes('SELECT i.*'))return {rowCount:1,rows:[{id:'invoice',customer_id:'customer',customer_name:'Studio',number:25,total:invoice.total,paid:invoice.paid}]};
  if(sql.includes('SELECT u.id,u.name'))return {rowCount:1,rows:[{id:'customer',name:'Studio'}]};
  if(sql.includes('INSERT INTO finance_payments')){inserted++;assert.equal(args[3],amount);return {rows:[payment]}}
  return {};
 }};
 const deps={req:{method:'POST'},url:{pathname:'/api/lab/finance/payments'},res:{},labId:'lab',a:{userId:'operator'},pool:{connect:async()=>c},bodyJson:async()=>({amount,customerId:'customer',invoiceId:invoice?'invoice':'',method:'cash'}),sendJson:(_,status,result)=>({status,result}),beginDesktopOperation:async()=>replay?{replayed:true,status:201,response:replay}:null,finishDesktopOperation:async()=>{finished++},labFinanceCustomerNameSql:()=> 'u.name',customerReceivableBalance:async()=>balance,postBalancedFinanceTransaction:async(_,args)=>{transactions++;assert.equal(args.lines.length,2);assert.equal(args.lines[0].debit,amount);assert.equal(args.lines[1].credit,amount);balance-=amount;return 'transaction'},audit:async()=>{},pb2149Balances};
 const run=new Function(...Object.keys(deps),'return (async()=>{'+server.slice(start,end)+'})()');
 const response=await run(...Object.values(deps));return {response,balance,inserted,transactions,finished,commits};
}
test('real Lab payment route: overpayment, repeat credit, invoice selection, partial debt, replay',async()=>{
 const server=fs.readFileSync('dist/api/server.js','utf8');
 for(const [amount,opening,invoice,remaining,credit] of [[1200,1000,null,-200,200],[100, -200,null,-300,300],[1200,1000,{total:1000,paid:0},-200,200],[1200,2000,{total:1000,paid:0},800,0],[1000,1000,null,0,0],[400,1000,null,600,0]]){
  const r=await exercise(server,{amount,opening,invoice});assert.equal(r.response.status,201);assert.equal(r.balance,remaining);assert.equal(r.response.result.creditBalance,credit);assert.equal(r.response.result.accountBalance,remaining);assert.equal(r.inserted,1);assert.equal(r.transactions,1);assert.equal(r.finished,1);assert.equal(r.commits,1);
 }
 const rejected=await exercise(server,{amount:0,opening:1000});assert.equal(rejected.response.status,400);assert.equal(rejected.inserted,0);
 const result={payment:{id:'payment'},creditBalance:200};
 const replay=await exercise(server,{amount:1200,opening:-200,replay:result});assert.deepEqual(replay.response.result,result);assert.equal(replay.inserted,0);assert.equal(replay.transactions,0);
});
test('signed ledger netting and visible credit labels; final assets installed',()=>{
 assert.deepEqual(pb2149Balances(-200),{accountBalance:-200,debt:0,creditBalance:200});
 assert.equal(pb2149BalanceLabel(-200,String),'200 بستانکار');assert.equal(pb2149BalanceLabel(0,String),'تسویه');
 const server=fs.readFileSync('dist/api/server.js','utf8');assert.equal(pb2149Server(server),server);assert(server.includes('customerCredit: customers.rows.reduce'));
 for(const root of ['dist/web','dist/web/lab-desktop-ui']){
  const ui=fs.readFileSync(root+'/assets/index-UIRefine-v655-r84.js','utf8'),html=fs.readFileSync(root+'/index.html','utf8');
  assert.equal(pb2149Ui(ui),ui);assert(ui.includes('pb2149BalanceLabel(Je.balance,Xe)'));assert(ui.includes('pb2149PaymentHint'));assert(html.includes('creditBalance=r2149'));
  if(root.endsWith('lab-desktop-ui')){assert(html.includes('pb2149ModalSizing'));assert(html.includes('height:fit-content!important'));assert(html.includes('scrollbar-gutter:auto!important'));assert(html.includes('overflow-y:auto!important'))}
 }
});
