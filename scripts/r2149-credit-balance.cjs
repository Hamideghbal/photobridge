'use strict';
function once(s,a,b,label){const count=s.split(a).length-1;if(count!==1)throw Error('[R2149] '+label+' count '+count);return s.replace(a,()=>b)}
function pb2149Balances(balance){const signed=Number(balance)||0;return {accountBalance:signed,debt:Math.max(0,signed),creditBalance:Math.max(0,-signed)}}
function pb2149Server(s){
 if(s.includes('/* PB2149 allow Lab credit balance */'))return s;
 const a=s.indexOf("if (req.method === 'POST' && url.pathname === '/api/lab/finance/payments')"),b=s.indexOf("if (req.method === 'GET' && url.pathname === '/api/lab/finance/customer-statement')",a);
 if(a<0||b<=a)throw Error('[R2149] Lab payment route missing');
 let p=s.slice(a,b);
 p=once(p,'if (amount <= 0 || (!invoiceId && !customerId))','if (!Number.isSafeInteger(amount) || amount <= 0 || (!invoiceId && !customerId))','valid payment amount');
 p=once(p,"available = Math.max(0, await customerReceivableBalance(c, labId, customer.id));","available = await customerReceivableBalance(c, labId, customer.id);",'signed previous balance');
 const limit=/if \(amount > available\) \{\s*await c\.query\('ROLLBACK'\);\s*return sendJson\(res, 409, \{ error: 'payment_exceeds_balance', balance: available \}\);\s*\}/g;
 if([...p.matchAll(limit)].length!==1)throw Error('[R2149] excess payment guard missing');
 p=p.replace(limit,'/* PB2149 allow Lab credit balance */');
 // One receipt and one balanced transaction for the complete payment.
 p=once(p,'const result={payment:{...payment,transaction_id:transactionId},balance:available-amount};',
 'const account=pb2149Balances(await customerReceivableBalance(c,labId,customer.id));\n                const result={payment:{...payment,transaction_id:transactionId},balance:inv?Math.max(0,available-amount):account.accountBalance,...account};','confirmed account credit');
 s=s.slice(0,a)+p+s.slice(b);
 const old='receivable: Math.max(0, Number(receivable.rows[0]?.balance || 0)), expenses, accrualProfit:';
 const newSummary='receivable: customers.rows.reduce((sum,row)=>sum+pb2149Balances(row.balance).debt,0), customerCredit: customers.rows.reduce((sum,row)=>sum+pb2149Balances(row.balance).creditBalance,0), expenses, accrualProfit:';
 s=once(s,old,newSummary,'separate debtor and creditor totals');
 return pb2149Balances.toString()+'\n'+s;
}
function pb2149BalanceLabel(value,format){const n=Number(value)||0;return n<0?format(-n)+' بستانکار':n>0?format(n)+' بدهکار':'تسویه'}
function pb2149Ui(s){
 if(s.includes('/* PB2149 credit balance presentation */'))return s;
 const a=s.indexOf('function ub({role:t,'),b=s.indexOf('}function hb(',a);
 if(a<0||b<=a)throw Error('[R2149] finance region');
 let p=s.slice(a,b+1);
 p=once(p,'children:"مانده بدهی"}),e.jsx("b",{children:Xe(_pb1177Customer.balance)})','children:Number(_pb1177Customer.balance)<0?"بستانکاری":"مانده بدهی"}),e.jsx("b",{children:Xe(Math.abs(Number(_pb1177Customer.balance)||0))})','receipt customer balance');
 p=once(p,'children:Xe((Tn=_.summary)==null?void 0:Tn.closing)','children:pb2149BalanceLabel((Tn=_.summary)==null?void 0:Tn.closing,Xe)','statement closing');
 p=once(p,'className:Number(Je.balance)>0?"financeDue":"",children:Xe(Je.balance)','className:Number(Je.balance)>0?"financeDue":Number(Je.balance)<0?"pb2149Creditor":"",children:pb2149BalanceLabel(Je.balance,Xe)','statement row balance');
 if(!p.includes('children:Xe(_.opening)'))throw Error('[R2149] statement opening missing');p=p.replaceAll('children:Xe(_.opening)','children:pb2149BalanceLabel(_.opening,Xe)');
 // The legacy picker is replaced by a shared searchable picker in the production bundle.
 // Rewrite its old label only when present; statement and receipt metrics are mandatory.
 p=p.replaceAll('$'+'{Je.name} · مانده '+'$'+'{Xe(Je.balance)}','$'+'{Je.name} · '+'$'+'{pb2149BalanceLabel(Je.balance,Xe)}');
 const formStart=p.indexOf('title:"ثبت دریافت از عکاسی"'),formEnd=p.indexOf('ae&&e.jsxs(',formStart);
 if(formStart<0||formEnd<=formStart)throw Error('[R2149] payment form missing');
 let form=p.slice(formStart,formEnd);
 form=once(form,'e.jsxs("div",{className:"modalActions",children:[','e.jsx("small",{className:"pb2149PaymentHint",children:"پرداخت بیش از بدهی، به‌عنوان بستانکاری در حساب عکاسی ثبت می‌شود."}),e.jsxs("div",{className:"modalActions",children:[','payment credit hint');
 p=p.slice(0,formStart)+form+p.slice(formEnd);
 return s.slice(0,a)+p+s.slice(b+1)+'\n'+pb2149BalanceLabel.toString()+'\n/* PB2149 credit balance presentation */\n';
}
module.exports={pb2149Server,pb2149Ui,pb2149Balances,pb2149BalanceLabel};
