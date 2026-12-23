// R2362: allocate distinct Windows-ready names before a new print order is sent.
const splitName=value=>{
 const name=String(value||'photo'),dot=name.lastIndexOf('.');
 return dot>0?{stem:name.slice(0,dot),ext:name.slice(dot)}:{stem:name,ext:''};
};
const copyMarker=/((?:\s*=\s*|\s+_\s+)\d{1,2})$/;
function keyOf(name){
 const {stem}=splitName(name);
 // Prepared JPEGs can collapse distinct source extensions; Windows folds case.
 return stem.replace(copyMarker,'').normalize('NFC').replace(/[^\p{L}\p{N}._ -]+/gu,'_').replace(/[. ]+$/,'').toLocaleLowerCase('en-US');
}
function renamed(name,number){
 const {stem,ext}=splitName(name),marker=stem.match(copyMarker)?.[0]||'',base=marker?stem.slice(0,-marker.length):stem;
 const suffix='_'+number;
 return base.slice(0,Math.max(1,110-ext.length-marker.length-suffix.length))+suffix+marker+ext;
}
export function planUniquePrintNames(rows){
 const names=row=>[row.original_name,row.print_name].filter(Boolean);
 const keys=row=>new Set(names(row).map(keyOf));
 const reserved=new Set(rows.flatMap(row=>[...keys(row)])),used=new Set(),changes=[];
 for(const row of rows){
  const current=keys(row);
  if(![...current].some(key=>used.has(key))){for(const key of current)used.add(key);continue;}
  let candidate,number=2;
  do{
   candidate={id:row.id,original_name:renamed(row.original_name,number),print_name:row.print_name?renamed(row.print_name,number):row.print_name};
   number++;
  }while([...keys(candidate)].some(key=>used.has(key)||reserved.has(key)));
  for(const key of keys(candidate))used.add(key);
  changes.push(candidate);
 }
 return changes;
}
export async function makePrintOrderNamesUnique(c,{orderId,labId,customerId}){
 // Only the just-uploaded order, within its existing submit transaction.
 const order=await c.query("SELECT id FROM orders WHERE id=$1 AND lab_id=$2 AND customer_id=$3 AND status='uploading' AND COALESCE(mode,'print')='print' FOR UPDATE",[orderId,labId,customerId]);
 if(order.rowCount!==1)throw Error('print_order_not_uploading');
 const files=await c.query("SELECT id,original_name,print_name FROM order_files WHERE order_id=$1 AND lab_id=$2 AND customer_id=$3 AND original_state='active' ORDER BY created_at,id FOR UPDATE",[orderId,labId,customerId]);
 const changes=planUniquePrintNames(files.rows);
 for(const row of changes){
  const result=await c.query("UPDATE order_files SET original_name=$4,print_name=$5 WHERE id=$1 AND order_id=$2 AND lab_id=$3 AND customer_id=$6 AND original_state='active'",[row.id,orderId,labId,row.original_name,row.print_name??null,customerId]);
  if(result.rowCount!==1)throw Error('print_name_update_failed');
 }
 return changes.length;
}
