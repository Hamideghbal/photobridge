// Shared, independently configured sale and rental reach. The server is authoritative.
export function normalizeReach(input, fallback={mode:'all',provinces:[],cities:[]}){
  const x=input&&typeof input==='object'&&!Array.isArray(input)?input:fallback;
  const mode=['all','local','selected'].includes(x.mode)?x.mode:'all';
  const clean=list=>[...new Set((Array.isArray(list)?list:[]).map(v=>String(v||'').trim()).filter(Boolean))].slice(0,100);
  return {mode,provinces:clean(x.provinces),cities:clean(x.cities)};
}
// Normalize equivalent Persian/Arabic spellings and administrative prefixes,
// without guessing a city or treating an empty location as eligible.
const locationKey=value=>String(value||'').normalize('NFKC')
  .replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\u0640\u064b-\u065f\u0670]/g,'')
  .replace(/[\s\u200c\u200d\u200e\u200f\u202a-\u202e\u2066-\u2069]+/g,'');
const provinceKey=value=>locationKey(String(value||'').trim().replace(/^استان[\s\u200c:：]+/,''));
const cityKey=value=>locationKey(String(value||'').trim().replace(/^(?:شهرستان|شهر)[\s\u200c:：]+/,''));
export function reachAllows(shop,channel,location){
  if(!shop||shop.active===false||shop[`${channel}_enabled`]===false)return false;
  const reach=normalizeReach(shop[`${channel}_reach`]);
  if(reach.mode==='all')return true;
  const province=provinceKey(location?.province),city=cityKey(location?.city);
  if(!province)return false;
  if(reach.mode==='local')return Boolean(city)&&province===provinceKey(shop.province)&&city===cityKey(shop.city);
  return reach.provinces.some(name=>provinceKey(name)===province)||
    Boolean(city)&&reach.cities.some(pair=>{const parts=String(pair).split('/');return parts.length===2&&provinceKey(parts[0])===province&&cityKey(parts[1])===city});
}
// The same decision is used for discovery cards and collaboration POST/PUT.
// Store approval and OTP remain independent access gates.
export function collaborationReach(shop,location,available){
  if(!shop||!available)return {allowed:false,reason:'rental_shop_unavailable'};
  const channel=['frame','chassis','frame_chassis'].includes(shop.business_category)||shop.rental_enabled===false&&shop.sale_enabled===true?'sale':'rental';
  if(shop[`${channel}_enabled`]===false)return {allowed:false,reason:'rental_shop_unavailable'};
  if(reachAllows(shop,channel,location))return {allowed:true,reason:null};
  const reach=normalizeReach(shop[`${channel}_reach`]);
  if(!provinceKey(location?.province)||(!cityKey(location?.city)&&(reach.mode==='local'||reach.mode==='selected'&&reach.cities.some(pair=>provinceKey(String(pair).split('/')[0])===provinceKey(location?.province)))))return {allowed:false,reason:'rental_photographer_location_required'};
  return {allowed:false,reason:'rental_shop_scope_forbidden'};
}
export function discountedAmount(gross,permanent,birthday){
  const amount=Math.max(0,Math.round(Number(gross)||0));
  const pct=Math.max(0,Math.min(100,Math.max(Number(permanent)||0,Number(birthday)||0)));
  const discount=Math.min(amount,Math.round(amount*pct/100));
  return {grossAmount:amount,discountPercent:pct,discountAmount:discount,totalAmount:amount-discount,
    discountReason:pct?Number(birthday)>=Number(permanent)?'birthday':'permanent':null};
}
