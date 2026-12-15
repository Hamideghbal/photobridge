// Keep the mutation result independent of the paged list's refresh.
export async function pb2313DeleteOrder(order,request,removed,refresh,explain) {
 const url='/api/lab/orders/'+encodeURIComponent(order.id)
 const cancelled=result=>result?.order?.id===order.id&&result.order.status==='cancelled'
 let confirmed=false,code=''
 try{
  const result=await request(url,{method:'DELETE'})
  confirmed=result?.ok===true&&cancelled(result)
 }catch(error){code=error?.data?.error||error?.message||''}
 if(!confirmed){
  // The delete may have committed before the response was lost. Never retry a DELETE.
  try{confirmed=cancelled(await request(url+'?check='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(8000)}))}catch{}
 }
 if(confirmed)removed()
 try{await refresh()}catch{} // The order list already presents its own retry state.
 if(confirmed)return
 const reasons={
  order_already_downloaded:'این سفارش قبلاً دریافت شده است و امکان حذف آن وجود ندارد.',
  order_print_started:'چاپ این سفارش شروع شده است و امکان حذف آن وجود ندارد.',
  order_not_deletable:'وضعیت سفارش تغییر کرده است و امکان حذف آن در این مرحله وجود ندارد.',
  paid_order_requires_lab:'این سفارش تسویه شده است و حذف مستقیم آن مجاز نیست.',
  courier_already_requested:'برای این سفارش پیک درخواست شده است. ابتدا وضعیت ارسال را تعیین کنید.'
 }
 const message=Object.hasOwn(reasons,code)?reasons[code]:'نتیجهٔ حذف از سرور دریافت نشد. پیش از تلاش دوباره، فهرست سفارش‌ها را به‌روز کنید.'
 await explain(message,{title:'بررسی حذف سفارش',brandLabel:'فوتوبریج · مدیریت سفارش‌ها',acceptLabel:'متوجه شدم'})
}

export function patchLabDelete(source){
 const start='C(le.id);try{await Me(`/api/lab/orders/${le.id}`,{method:"DELETE"})'
 const end='}finally{C("")}}},_a=async le=>'
 const a=source.indexOf(start),b=source.indexOf(end,a)
 if(a<0||b<a||source.lastIndexOf(start)!==a||!source.slice(a,b).includes('حذف سفارش انجام نشد.'))throw Error('R2313 lab delete handler changed')
 const body='C(le.id);try{await pb2313DeleteOrder(le,Me,()=>{f(rows=>rows.filter(row=>row.id!==le.id));if(h?.id===le.id){S(null);I(null)}P(`سفارش #${V(le.number)} از صف حذف شد`)},ye,pb1452ArchiveDialog)'
 return source.slice(0,a)+body+source.slice(b)+'\n;'+pb2313DeleteOrder.toString()+'\n'
}
