import fs from 'node:fs';
import zlib from 'node:zlib';

function once(source, before, after) {
    if (source.split(before).length !== 2) throw Error('R2127 anchor ' + before.slice(0, 110));
    return source.replace(before, () => after);
}

export function beginAccountChecks(portals, verify) {
    const state = { accounts: [], pending: true, uncertain: false, update: null };
    const share = result => {
        if (result?.uncertain) state.uncertain = true;
        else if (result) state.accounts.push(result);
        state.update?.();
    };
    state.done = Promise.all(portals.map(portal =>
        Promise.resolve().then(() => verify(portal)).then(share, () => share({ uncertain: true }))
    )).then(() => {
        state.pending = false;
        state.update?.();
    });
    return state;
}

export function patchPicker(source) {
    if (source.includes('/* PB2127 progressive account checks */')) return source;
    const compact = source.includes("\n function choose(accounts,");
    const apply = (text, before, after) => once(text, compact ? before.replace(/^ /gm, '') : before, after);
    source = apply(source,
        "  function choose(accounts,uncertain=false,message='',newLogin=false){",
        '  /* PB2127 progressive account checks */\n  ' + beginAccountChecks.toString() +
        "\n  function choose(accounts,uncertain=false,message='',newLogin=false,probes=null){");
    source = apply(source,
        "        if(message||uncertain){const notice=document.createElement('p');notice.className='pb2090AccountNotice';notice.textContent=message||'بررسی بعضی حساب‌ها کامل نشد. می‌توانید دوباره بررسی کنید.';panel.append(notice);}",
        "        const notice=document.createElement('p');notice.className='pb2090AccountNotice';notice.setAttribute('role','status');panel.append(notice);");
    source = apply(source, '        for(const account of accounts){',
        "        let action;\n        const addAccount=account=>{\n          if(selected||accountButtons.some(button=>button.dataset.portal===account.portal))return;");
    source = apply(source, '          accountButtons.push(button);panel.append(button);',
        "          const later=Array.from(panel.querySelectorAll('.pb2087AccountOption')).find(option=>portals.indexOf(option.dataset.portal)>portals.indexOf(account.portal));\n          accountButtons.push(button);panel.insertBefore(button,later||action);");
    source = apply(source, "        const action=document.createElement('button');action.type='button';action.className='pb2090AccountRetry pb2093LoginAction';",
        "        action=document.createElement('button');action.type='button';action.className='pb2090AccountRetry pb2093LoginAction';");
    source = apply(source,
        "        if(!newLogin&&(uncertain||message)){const retry=document.createElement('button');retry.type='button';retry.className='pb2090AccountRetry';retry.textContent='بررسی دوباره حساب‌ها';retry.addEventListener('click',()=>{if(selected)return;selected=true;resolve('retry')});panel.append(retry);}",
        `        const retry=document.createElement('button');
        retry.type='button';retry.className='pb2090AccountRetry';retry.textContent='بررسی دوباره حساب‌ها';
        retry.addEventListener('click',()=>{if(selected)return;selected=true;resolve('retry')});
        panel.append(retry);
        const repaint=()=>{
          if(chooser!==dialog||selected)return;
          for(const account of accounts)addAccount(account);
          const pending=Boolean(probes?.pending),failed=probes?.uncertain||uncertain;
          notice.textContent=pending?'در حال بررسی حساب‌های فعال…':message||(failed?'بررسی بعضی حساب‌ها کامل نشد. می‌توانید دوباره بررسی کنید.':'');
          notice.hidden=!notice.textContent;
          action.disabled=pending;
          retry.hidden=newLogin||pending||!(failed||message);
        };
        if(probes)probes.update=repaint;
        repaint();`);
    return apply(source,
        `        const results=await Promise.all(portals.map(portal=>validSession(portal)));
        if(sensitive()||document.hidden){needsResume=true;return}
        const accounts=results.filter(x=>x&&!x.uncertain),uncertain=results.some(x=>x?.uncertain);
        if(!accounts.length&&!uncertain&&!message){try{localStorage.removeItem(KEY)}catch{}}
        // R2090: never enter a role based on last preference, response timing,
        // or the number of verified sessions. Even one verified role is offered.
        let selected=await choose(accounts,uncertain,message);`,
        `        const probes=beginAccountChecks(portals,portal=>validSession(portal));
        const {accounts}=probes;
        // Only accounts already verified by the server can be selected.
        let selected=await choose(accounts,false,message,false,probes);
        probes.update=null;
        if(sensitive()||document.hidden){needsResume=true;return}
        if(!accounts.length&&!probes.pending&&!probes.uncertain&&!message){try{localStorage.removeItem(KEY)}catch{}}`);
}

export function patchServer(source) {
    if (source.includes('/* PB2127 scoped photographer logout */')) return source;
    source = once(source,
        "async function isUnlimitedAdminPhotographer(userId) {\n    const uq = await pool.query",
        "async function isUnlimitedAdminPhotographer(userId, db = pool) {\n    const uq = await db.query");
    source = once(source,
        "const aq = await pool.query(`SELECT mobile FROM users WHERE platform_role='platform_admin' AND active=true AND mobile IS NOT NULL`);",
        "const aq = await db.query(`SELECT mobile FROM users WHERE platform_role='platform_admin' AND active=true AND mobile IS NOT NULL`);");
    // Gallery billing already holds a pool client. Do not acquire another from inside it.
    source = once(source, 'const unlimited = await isUnlimitedAdminPhotographer(userId), standardFee',
        'const unlimited = await isUnlimitedAdminPhotographer(userId, c), standardFee');
    source = once(source,
        "async function serviceWalletSettings() {\n    const q = await pool.query('SELECT value FROM platform_settings WHERE key=$1 LIMIT 1', [SERVICE_WALLET_SETTING_KEY]);",
        "async function serviceWalletSettings(db = pool) {\n    const q = await db.query('SELECT value FROM platform_settings WHERE key=$1 LIMIT 1', [SERVICE_WALLET_SETTING_KEY]);");
    source = once(source,
        '        const cfg = await serviceWalletSettings();\n        if (cfg.customerInitialCredit > 0) {',
        '        const cfg = await serviceWalletSettings(c);\n        if (cfg.customerInitialCredit > 0) {');
    source = once(source, "function clearSessionCookie(res, portal = 'default')", "function clearSessionCookie(res, portal = 'default', includeLegacy = true)");
    source = once(source, "...(portal !== 'default' ? ['lablink_session'] : [])",
        "...(includeLegacy && portal !== 'default' ? ['lablink_session'] : [])");
    return once(source, '    // PB2110 scoped mobile rental logout:',
        `    /* PB2127 scoped photographer logout */
    if (req.method === 'POST' && url.pathname === '/api/auth/logout' && requestPortal(req) === 'photographer' &&
        !bearerToken(req) && !req.headers['x-photobridge-impersonation'] && pb2079PreviewScope(req) === null) {
        const token = cookie(req, sessionCookieName('photographer'));
        if (token) await pool.query('DELETE FROM sessions WHERE token_hash=$1', [tokenHash(token)]);
        clearSessionCookie(res, 'photographer', false);
        return sendJson(res, 200, { ok: true });
    }
    // PB2110 scoped mobile rental logout:`);
}


export function placeLogoutAfterViewport(html) {
    const script = /<script id="pb2112PhotographerLogout">[\s\S]*?<\/script>/;
    const viewport = /<meta\b[^>]*\bname=["']viewport["'][^>]*>/i;
    const logout = script.exec(html), meta = viewport.exec(html);
    if (!logout || !meta || logout.index > meta.index) return html;
    // Mobile browsers can report a desktop-width viewport until this tag is parsed.
    return html.replace(script, '').replace(viewport, tag => tag + logout[0]);
}

function write(path, source) {
    const bytes = Buffer.from(source);
    fs.writeFileSync(path, bytes);
    for (const [suffix, encode] of [['.br', zlib.brotliCompressSync], ['.gz', zlib.gzipSync]]) {
        if (fs.existsSync(path + suffix)) fs.writeFileSync(path + suffix, encode(bytes));
    }
}
export function run() {
    const server = 'dist/api/server.js';
    write(server, patchServer(fs.readFileSync(server, 'utf8')));
    const inline = /(<script id="pb1493MobileSessionResume">)([\s\S]*?)(<\/script>)/g;
    for (const path of ['dist/web/index.html', 'dist/api/equipment-rental-book.html', 'dist/api/equipment-rental-portal.html']) {
        const html = fs.readFileSync(path, 'utf8');
        if ([...html.matchAll(inline)].length !== 1) throw Error('R2127 account picker missing ' + path);
        const picker = html.replace(inline, (_, head, body, tail) => {
            const source = patchPicker(body);
            new Function(source);
            return head + source + tail;
        });
        write(path, placeLogoutAfterViewport(picker));
    }
    console.log('[R2127] progressive verified account picker, scoped logout, and single-client Gallery billing');
}
if (process.argv[1]?.endsWith('enable-r2127-linked-photographer-responsiveness.mjs')) run();
