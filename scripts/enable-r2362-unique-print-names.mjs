import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const file='dist/api/server.js';
let s=fs.readFileSync(file,'utf8');
if(!s.includes('/* R2362 distinct print names */')){
 const start=s.indexOf('const submitCustomerOrder ='),end=s.indexOf('const customerReceiptPresign =',start);
 if(start<0||end<=start)throw Error('R2362 customer submit route missing');
 let part=s.slice(start,end);
 const anchor='const stockReq = albumMode ?';
 if(part.split(anchor).length!==2)throw Error('R2362 submit transaction anchor changed');
 part=part.replace(anchor,"/* R2362 distinct print names */\n                if(!albumMode)await makePrintOrderNamesUnique(c,{orderId:submitCustomerOrder[1],labId,customerId:a.userId});\n                "+anchor);
 s="import {makePrintOrderNamesUnique} from './unique-print-names.js';\n"+s.slice(0,start)+part+s.slice(end);
 fs.writeFileSync(file,s);
}
execFileSync(process.execPath,['--check',file],{stdio:'inherit'});
