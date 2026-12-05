import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {gzipSync,brotliCompressSync,constants} from 'node:zlib';
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('R2195 anchor missing or repeated: '+a.slice(0,100));return s.replace(a,()=>b)};
export function patchServer(s){
 if(s.includes('const scanAssets2195='))return s;
 const anchor="        return sendJson(res,200,{bookingId,status:String(booking.status||''),items:equipmentRentalOperationalItems(iq.rows,booking).map(x=>{";
 const query=`        // R2195: one scoped, read-only snapshot for fast scans. No customer data.
        const scanAssets2195=booking.status==='reserved'?(await pool.query(\`SELECT a.id,a.shop_id,a.item_id,a.system_code,a.serial_number,a.active,
          equipment_rental_display_name(i.category,i.brand,i.model,i.title,i.shop_id) item_title,
          EXISTS(SELECT 1 FROM equipment_rental_booking_assets ba JOIN equipment_rental_bookings b ON b.id=ba.booking_id
            WHERE ba.shop_id=a.shop_id AND ba.asset_id=a.id AND ba.returned_at IS NULL AND b.status IN ('picked_up','returned')) already_out
          FROM equipment_rental_assets a JOIN equipment_rental_items i ON i.id=a.item_id
          WHERE a.shop_id=$1 AND a.deleted_at IS NULL AND a.item_id=ANY($2::uuid[])\`,[shop.id,[...new Set(iq.rows.map(x=>x.item_id))]])).rows:null;
`;
 return once(s,anchor,query+anchor.replace('items:','scanAssets:scanAssets2195,items:'));
}
export function patchPortal(s,helper){
 if(s.includes('id="pb2195ScanIndexRuntime"'))return s;
 s=once(s,'<script id="pbR85AssetScanRuntime">','<script id="pb2195ScanIndexRuntime">'+helper+'</script>\n<script id="pbR85AssetScanRuntime">');
 const start=s.indexOf('async function scanDialog(booking,mode)'),end=s.indexOf('window.pbR85PrintCommitment=',start);
 if(start<0||end<start)throw Error('R2195 scan bounds');let p=s.slice(start,end);
 p=once(p,'const codes=new Set(),slots=[];',`const codes=new Set(),slots=[];
  const scanShop=String((typeof data!=='undefined'?data?.shop?.id:'')||'');
  const currentShop=()=>String((typeof data!=='undefined'?data?.shop?.id:'')||'');
  const snapshot=typeof data!=='undefined'?data:null;
  let localIndex=window.pb2195ScanIndex.index(snapshot?.assets,scanShop),completeIndex=Array.isArray(snapshot?.assets);
  const sameAccount=()=>currentShop()===scanShop&&!(document.body.classList.contains('pbStoreAccountTransition'));`);
 p=once(p,"if(!r.ok)throw new Error('list');const j=await r.json();","if(!r.ok)throw new Error('list');const j=await r.json();if(Array.isArray(j.scanAssets)&&sameAccount()){localIndex=window.pb2195ScanIndex.index(j.scanAssets,scanShop);completeIndex=true;}");
 const from="state.textContent='در حال بررسی کد…';const r=await fetch('/api/rental/assets/by-code?code='+encodeURIComponent(code),{credentials:'include'});if(!r.ok)throw new Error('unknown');const j=await r.json(),a=j.asset;";
 const to=`if(closed||!sameAccount())throw new Error('account-changed');
     const parsed=window.pb2082QrReader.parseCode(rawText);code=parsed.value;const systemOnly=parsed.systemOnly;
     const hit=localIndex.lookup(code,systemOnly);let a=hit.asset;
     if(!a){
      if(hit.error!=='unknown'||completeIndex||systemOnly)throw new Error(hit.error);
      // Compatibility fallback only when an older native/server snapshot omitted assets.
      state.textContent='در حال دریافت کد از موجودی…';
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),3000);
      try{const r=await fetch('/api/rental/assets/by-code?code='+encodeURIComponent(code),{credentials:'include',signal:controller.signal});if(!r.ok)throw new Error('unknown');a=(await r.json()).asset;}finally{clearTimeout(timer)}
      if(!a||!a.system_code||a.active===false||(a.shop_id&&scanShop&&String(a.shop_id)!==scanShop))throw new Error('unknown');
     }
     if(closed||!sameAccount())throw new Error('account-changed');`;
 p=once(p,from,to);
 p=once(p,"e?.message==='wrong-row'?'این کد متعلق به تجهیز این ردیف نیست.'", "e?.message==='ambiguous'?'سریال مشترک است؛ QR اختصاصی تجهیز را اسکن کنید.':e?.message==='inactive'?'این واحد غیرفعال است.':e?.message==='already-out'?'این واحد هنوز در آفیش دیگری است.':e?.message==='account-changed'?'حساب فروشگاه تغییر کرده است؛ آفیش را دوباره باز کنید.':e?.name==='AbortError'?'فهرست موجودی آماده نیست؛ دوباره آفیش را باز کنید.':e?.message==='wrong-row'?'این کد متعلق به تجهیز این ردیف نیست.'");
 return s.slice(0,start)+p+s.slice(end);
}
function write(path,content){const bytes=Buffer.from(content);fs.writeFileSync(path,bytes);if(fs.existsSync(path+'.gz'))fs.writeFileSync(path+'.gz',gzipSync(bytes));if(fs.existsSync(path+'.br'))fs.writeFileSync(path+'.br',brotliCompressSync(bytes,{params:{[constants.BROTLI_PARAM_QUALITY]:5}}));}
export function run(){
 const helper=fs.readFileSync('scripts/r2195-scan-index.js.txt','utf8');new Function(helper);
 const portal='dist/api/equipment-rental-portal.html',server='dist/api/server.js',html=patchPortal(fs.readFileSync(portal,'utf8'),helper);
 const script=html.match(/<script id="pbR85AssetScanRuntime">([\s\S]*?)<\/script>/)[1];new Function(script);
 write(portal,html);write(server,patchServer(fs.readFileSync(server,'utf8')));
 execFileSync(process.execPath,['--check',server],{stdio:'inherit'});
 execFileSync(process.execPath,['scripts/prepare-store-desktop-ui.mjs'],{stdio:'inherit'});
 console.log('[R2195] instant local equipment scan validation, final server checks preserved');
}
