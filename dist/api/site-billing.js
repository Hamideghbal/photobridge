// All amounts are integer tomans. Discounts apply to the application only.
const settingsKey = 'website_pricing_v1';
const fields = ['labSetup','labMonthly','shopSetup','shopMonthly'];
const defaults = Object.fromEntries(fields.map(key => [key,0]));

export function validateRates(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input) ||
        Object.keys(input).length !== fields.length ||
        !fields.every(k=>Number.isSafeInteger(input[k]) && input[k]>=0 && input[k]<=100000000000))
        return null;
    return Object.fromEntries(fields.map(k=>[k,input[k]]));
}

export async function manageSiteRates(req,res,a,{pool,sendJson,bodyJson,audit,publicOrigin}) {
    res.setHeader('Cache-Control','private, no-store');
    if (a?.platformRole!=='platform_admin') return sendJson(res,403,{error:'forbidden'});
    if (req.method==='GET') {
        const q=await pool.query('SELECT value FROM platform_settings WHERE key=$1',[settingsKey]);
        return sendJson(res,200,{rates:q.rows[0]?.value??defaults});
    }
    if(req.method!=='PUT') return sendJson(res,405,{error:'method_not_allowed'});
    if(req.headers.origin && req.headers.origin!==publicOrigin) return sendJson(res,403,{error:'invalid_origin'});
    if(!String(req.headers['content-type']||'').startsWith('application/json')) return sendJson(res,415,{error:'json_required'});
    const b=await bodyJson(req,5000),rates=validateRates(b?.rates),previous=validateRates(b?.previous);
    if(!rates||!previous) return sendJson(res,400,{error:'invalid_site_rates'});
    const q=await pool.query(`INSERT INTO platform_settings(key,value,updated_at) VALUES($1,$2::jsonb,now())
        ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value,updated_at=now()
        WHERE platform_settings.value=$3::jsonb RETURNING value`,
        [settingsKey,JSON.stringify(rates),JSON.stringify(previous)]);
    if(!q.rowCount) return sendJson(res,409,{error:'site_rates_changed'});
    await audit(a.userId,undefined,'website_pricing.update','platform_settings',undefined,{previous,rates});
    return sendJson(res,200,{rates:q.rows[0].value});
}

export async function siteRates(db,kind,id) {
    if(!['lab','shop'].includes(kind)) throw Error('invalid_site_owner');
    const lab=kind==='lab';
    const activation=lab
        ? "EXISTS(SELECT 1 FROM platform_settings WHERE key='lab_optional_features:'||$1::text AND value->'siteEnabled'='true'::jsonb)"
        : "EXISTS(SELECT 1 FROM equipment_store_domains WHERE shop_id=$1::uuid AND active AND verified_at IS NOT NULL AND routed_at IS NOT NULL AND released_at IS NULL)";
    const renewals=lab?'subscription_renewals':'equipment_rental_subscription_renewals';
    const owner=lab?'lab_id':'shop_id';
    const q=await db.query(`SELECT value,
      ${activation} AS enabled,
      EXISTS(SELECT 1 FROM site_setup_exemptions WHERE kind=$2 AND owner_id=$1::uuid)
      OR EXISTS(SELECT 1 FROM ${renewals} WHERE ${owner}=$1::uuid AND site_setup_amount>0 AND status='approved') AS covered,
      EXISTS(SELECT 1 FROM ${renewals} WHERE ${owner}=$1::uuid AND site_setup_amount>0 AND status IN ('pending','payment_pending')) AS pending
      FROM platform_settings WHERE key=$3`,[id,kind,settingsKey]);
    const row=q.rows[0];
    if(!row?.enabled) return {setup:0,monthly:0,pending:false};
    const rates=validateRates(row.value);
    if(!rates) throw Error('invalid_site_rates');
    return {setup:row.covered?0:rates[kind+'Setup'],monthly:rates[kind+'Monthly'],pending:row.pending};
}

export function siteQuote(rates,months,application) {
    const setup=rates.setup,maintenance=rates.monthly*Number(months);
    const price=application+setup+maintenance;
    if(![application,setup,maintenance,price].every(v=>Number.isSafeInteger(v)&&v>=0)) throw Error('invalid_quote');
    return {application_price:application,site_setup_amount:setup,site_maintenance_amount:maintenance,price};
}

export async function checkoutSite(db,kind,id,plan,application,expectedAmount) {
    const rates=await siteRates(db,kind,id);
    const quote=siteQuote(rates,plan.months,application);
    if(rates.pending && quote.site_setup_amount>0)
        throw Object.assign(Error('site_setup_pending'),{status:409});
    // An old client must refresh the price before accepting a new fee.
    if((expectedAmount!==undefined || quote.price!==application) && Number(expectedAmount)!==quote.price)
        throw Object.assign(Error('subscription_price_changed'),{status:409});
    return quote;
}
