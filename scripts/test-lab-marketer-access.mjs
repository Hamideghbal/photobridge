import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import pg from 'pg';
import { handleLabMarketers, handleMarketerPortal } from '../dist/api/lab-marketers.js';

const connectionString = process.env.PB_MARKETER_TEST_DATABASE_URL;

test('lab marketer settings, invitations, and scoped access', { skip: !connectionString }, async () => {
    const schema = 'marketer_test_' + randomUUID().replaceAll('-', '');
    const database = new pg.Pool({ connectionString });
    await database.query(`CREATE SCHEMA "${schema}"`);
    const pool = new pg.Pool({ connectionString, options: `-c search_path=${schema}` });
    try {
        await pool.query(`
            CREATE TABLE labs(id uuid PRIMARY KEY,name text,slug text,active boolean DEFAULT true,suspended boolean DEFAULT false,
                service_only boolean DEFAULT false,active_from timestamptz,active_until timestamptz);
            CREATE TABLE users(id uuid PRIMARY KEY,name text,mobile text,active boolean DEFAULT true);
            CREATE TABLE lab_memberships(lab_id uuid,user_id uuid,role text,active boolean DEFAULT true);
            CREATE TABLE photographer_profiles(user_id uuid PRIMARY KEY);
            CREATE TABLE orders(id uuid PRIMARY KEY,lab_id uuid,source text,walkin_customer_mobile text,
                customer_id uuid,number bigint,mode text DEFAULT 'print',delivery text DEFAULT 'pickup',
                status text DEFAULT 'ready',updated_at timestamptz DEFAULT now(),priority text DEFAULT 'normal');
            CREATE TABLE order_files(id uuid PRIMARY KEY,lab_id uuid,order_id uuid,print_size_id text,print_type text,chassis boolean DEFAULT false,print_copies integer DEFAULT 1);
            CREATE TABLE invoices(id uuid PRIMARY KEY,lab_id uuid,order_id uuid,customer_id uuid,number bigint,
                created_at timestamptz,issued_at timestamptz,total bigint,items jsonb DEFAULT '[]'::jsonb);
            CREATE TABLE finance_corrections(lab_id uuid,target_type text,target_id uuid,correction_kind text,amount bigint)
        `);
        const firstLab = randomUUID();
        const secondLab = randomUUID();
        await pool.query("INSERT INTO labs(id,name,slug) VALUES($1,'لابراتوار یک','first'),($2,'لابراتوار دو','second')", [firstLab, secondLab]);
        for (const migration of ['2184_lab_marketers', '2200_lab_marketer_accounts', '2220_lab_marketer_access', '2221_lab_marketer_workspace','2228_lab_marketer_pickup_confirmation']) {
            await pool.query(await readFile(new URL('../migrations/' + migration + '.sql', import.meta.url), 'utf8'));
        }
        const userId = randomUUID();
        const admin = { userId, labRole: 'lab_admin', labId: firstLab };
        await pool.query("INSERT INTO lab_memberships(lab_id,user_id,role) VALUES($1,$2,'lab_admin'),($3,$2,'lab_admin')",
            [firstLab, userId, secondLab]);

        let sms;
        let smsError;
        const origin = 'https://photobridge.example';
        const dependencies = {
            pool, publicUrl: origin, audit: async () => {},
            sendSms: async args => {
                if (smsError) throw smsError;
                sms = args;
            },
            bodyJson: async req => req.body,
            sendJson: (res, status, data) => Object.assign(res, { status, data })
        };
        async function request(handler, path, { method = 'GET', body, actor = admin, cookie, requestOrigin = origin, extraHeaders = {} } = {}) {
            const req = { method, body, headers: { origin: requestOrigin, host: new URL(origin).host, cookie, ...extraHeaders } };
            const res = { headers: {}, setHeader(name, value) { this.headers[name.toLowerCase()] = value; } };
            const url = new URL(path, origin);
            const adminHandler = handler === handleLabMarketers;
            url.pathname = (adminHandler ? '/api/lab/marketers' : '/api/lab/marketer-portal') + url.pathname;
            if (path === '') url.pathname = url.pathname.slice(0, -1);
            const handled = await (adminHandler ? handler(req, res, url, actor, dependencies) : handler(req, res, url, dependencies));
            assert.equal(handled, true);
            return res;
        }
        const manage = (path, options) => request(handleLabMarketers, path, options);
        const portal = (path, options) => request(handleMarketerPortal, path, options);
        const access = enabled => ({ method: 'PUT', body: { enabled } });
        const invite = id => manage('/' + id + '/invitation', { method: 'POST' });
        const password = 'marketer-test-password';
        const accept = token => portal('/accept', { method: 'POST', body: { token, password } });
        const login = (value = password, slug = 'first') =>
            portal('/login', { method: 'POST', body: { slug, mobile: '09120000001', password: value } });
        const smsToken = () => new URLSearchParams(new URL(sms.message.split('\n').at(-1)).hash.slice(1)).get('invite');

        assert.deepEqual((await manage('/access')).data, { enabled: false, manageable: true, available: false });
        assert.equal((await manage('')).status, 404);
        assert.equal((await manage('/access', { ...access(true), actor: { ...admin, labRole: 'customer' } })).status, 404);
        assert.equal((await manage('/access', { ...access(true), requestOrigin: 'https://other.example' })).status, 403);
        assert.equal((await manage('/access', access(true))).data.available, true);
        assert.equal((await manage('/access', { actor: { ...admin, labId: secondLab } })).data.available, false);

        const create = (name, mobile) => manage('', { method: 'POST', body: { name, mobile, notes: 'یادداشت داخلی' } });
        const first = (await create('بازاریاب یک', '09120000001')).data.id;
        const other = (await create('بازاریاب دو', '09120000002')).data.id;
        const foreign = randomUUID();
        await pool.query("INSERT INTO lab_marketers(lab_id,id,name,mobile) VALUES($1,$2,'بازاریاب آزمایشگاه دوم','09120000001')",
            [secondLab, foreign]);
        assert.equal((await invite(foreign)).status, 404);

        const orderIds = [];
        const photographerIds = [];
        for (const [marketer, name, total] of [[first, 'عکاس یک', 1000], [other, 'عکاس دو', 17000]]) {
            const photographer = randomUUID();
            const order = randomUUID();
            orderIds.push(order);
            photographerIds.push(photographer);
            await pool.query("INSERT INTO users(id,name,mobile) VALUES($1,$2,'09123334444')", [photographer, name]);
            await pool.query('INSERT INTO photographer_profiles(user_id) VALUES($1)', [photographer]);
            await pool.query("INSERT INTO lab_memberships(lab_id,user_id,role) VALUES($1,$2,'customer')", [firstLab, photographer]);
            await pool.query("INSERT INTO lab_marketer_assignments(lab_id,photographer_id,marketer_id,rate,starts_at) VALUES($1,$2,$3,10,now()-interval '1 day')",
                [firstLab, photographer, marketer]);
            await pool.query("INSERT INTO orders(id,lab_id,source,customer_id,number) VALUES($1,$2,'online',$3,17)", [order, firstLab, photographer]);
            await pool.query("INSERT INTO invoices(id,lab_id,order_id,customer_id,number,created_at,issued_at,total) VALUES($1,$2,$3,$4,17,now(),now(),$5)", [randomUUID(), firstLab, order, photographer, total]);
        }
        await pool.query("INSERT INTO lab_marketer_payments(lab_id,id,marketer_id,amount,method,note,paid_on,created_by) VALUES($1,$2,$3,30,'cash','یادداشت داخلی',now(),$4)",
            [firstLab, randomUUID(), first, userId]);
        assert.equal((await manage('')).data.marketers.length, 2);

        // R2222: manager date range is applied before pagination, not to the visible page.
        const today = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
        const accountPath = '/' + first + '/statement';
        await pool.query('UPDATE invoices SET items=$1 WHERE order_id=$2',[JSON.stringify([{description:'چاپ 20×30',quantity:3,internal:'private'}]),orderIds[0]]);
        const nativeCall=(path,method,body,options={})=>manage('/upload',{method:'POST',body:{path,method,body},...options});
        assert.equal((await nativeCall('/access','PUT',{enabled:true})).data.nativeConfirmed,true);
        const nativeHeaders={'x-photobridge-portal':'lab','x-photobridge-device-id':'pblab-test-device','content-type':'application/json'};
        assert.equal((await nativeCall('/access','PUT',{enabled:true},{requestOrigin:null,extraHeaders:nativeHeaders})).data.nativeConfirmed,true);
        assert.equal((await nativeCall('/access','PUT',{enabled:true},{requestOrigin:null})).status,403);
        assert.equal((await nativeCall('/access','PUT',{enabled:true},{requestOrigin:null,extraHeaders:{...nativeHeaders,'sec-fetch-site':'cross-site'}})).status,403);
        assert.equal((await nativeCall('/access','PUT',{enabled:true},{requestOrigin:null,extraHeaders:nativeHeaders,actor:null})).status,404);
        assert.equal((await nativeCall('/'+foreign,'PUT',{name:'bad',mobile:'09120000003'})).status,404);
        assert.equal((await nativeCall('/access','GET',{})).status,400);
        assert.equal((await nativeCall('/access','PUT',{enabled:false},{requestOrigin:'https://other.example'})).status,403);
        const allAccount = (await manage(accountPath)).data;
        assert.deepEqual(allAccount.lines[0].items,[{description:'چاپ 20×30',quantity:3}]);
        assert.deepEqual([allAccount.total,allAccount.paid,allAccount.balance],['100','30','70']);
        const inRange = (await manage(accountPath+'?from='+today+'&to='+today)).data;
        assert.equal(inRange.count,1);assert.equal(inRange.range_total,'100');
        assert.equal(inRange.lines[0].photographer,'عکاس یک');
        const emptyRange=(await manage(accountPath+'?from=2001-01-01&to=2001-01-02')).data;
        assert.equal(emptyRange.count,0);assert.equal(emptyRange.payment_count,0);
        assert.deepEqual([emptyRange.range_total,emptyRange.range_paid,emptyRange.range_net],['0','0','0']);
        assert.deepEqual([emptyRange.total,emptyRange.paid,emptyRange.balance],['100','30','70']);
        assert.equal((await manage(accountPath+'?from=2026-02-30&to=2026-03-01')).status,400);
        assert.equal((await manage(accountPath+'?from=2026-12-01')).status,400);
        assert.equal((await manage(accountPath+'?from=2026-12-02&to=2026-12-01')).status,400);
        assert.equal((await manage('/'+foreign+'/statement?from='+today+'&to='+today)).status,404);

        smsError = new Error('service_wallet_insufficient');
        assert.equal((await invite(first)).status, 402);
        smsError = null;
        assert.equal((await invite(first)).status, 200);
        assert.equal(sms.mobile, '09120000001');
        assert.equal(sms.chargeLabId, firstLab);
        const token = smsToken();
        assert.equal((await invite(first)).status, 429);
        const results = await Promise.all([accept(token), accept(token)]);
        assert.deepEqual(results.map(result => result.status).sort(), [200, 404]);
        const header = results.find(result => result.status === 200).headers['set-cookie'];
        assert.match(header, /HttpOnly; SameSite=Strict; Path=\/api\/lab\/marketer-portal/);
        const cookie = header.split(';')[0];
        assert.equal((await portal('')).status, 401);
        const profile = (await portal('', { cookie })).data;
        assert.equal(profile.profile.name, 'بازاریاب یک');
        assert.equal(Object.hasOwn(profile.profile, 'notes'), false);
        assert.deepEqual(profile.photographers.map(row => row.name), ['عکاس یک']);
        const ledger = (await portal('/statement?marketerId=' + other + '&labId=' + secondLab, { cookie })).data;
        assert.deepEqual([ledger.total, ledger.paid, ledger.balance], ['100', '30', '70']);
        assert.deepEqual(ledger.lines.map(line => line.photographer), ['عکاس یک']);
        assert.equal(Object.hasOwn(ledger.lines[0], 'items'), false);
        assert.equal(Object.hasOwn(ledger.payments[0], 'note'), false);
        assert.equal((await portal('/' + other + '/statement', { cookie })).status, 404);
        assert.equal((await portal('/statement', { cookie, method: 'PUT' })).status, 404);
        assert.equal((await manage('/' + first + '/statement', { actor: null, cookie })).status, 404);
        assert.deepEqual((await portal('/orders', { cookie })).data.orders, []);
        for (const [index, marketerId] of [first, other].entries()) {
            assert.equal((await manage('/assignments/' + photographerIds[index], {
                method: 'PUT', body: { marketerId, expectedMarketerId: marketerId, rate: '10', handlesPickup: true }
            })).status, 200);
        }
        assert.equal((await nativeCall('/assignments/'+photographerIds[0],'PUT',{marketerId:first,expectedMarketerId:first,rate:'10',handlesPickup:false})).data.nativeConfirmed,true);
        assert.deepEqual((await portal('/orders', { cookie })).data.orders,[]);
        assert.equal((await nativeCall('/assignments/'+photographerIds[0],'PUT',{marketerId:first,expectedMarketerId:first,rate:'10',handlesPickup:true})).data.nativeConfirmed,true);
        assert.deepEqual((await portal('/orders?marketerId=' + other, { cookie })).data.orders.map(order => order.photographer), ['عکاس یک']);
        await pool.query("UPDATE orders SET status='printing' WHERE id=$1", [orderIds[0]]);
        assert.equal((await manage('/orders/' + orderIds[0] + '/pickup', { method: 'POST' })).status, 409);
        await pool.query("UPDATE orders SET status='ready' WHERE id=$1", [orderIds[0]]);
        sms = null;
        assert.deepEqual((await manage('/orders/' + orderIds[0] + '/pickup', { method: 'POST' })).data, { smsSent: true });
        assert.equal(sms.mobile, '09120000001');
        assert.equal(sms.purpose, 'lab_marketer_pickup');
        sms = null;
        assert.deepEqual((await manage('/orders/' + orderIds[0] + '/pickup', { method: 'POST' })).data, { smsSent: true });
        assert.equal(sms, null);
        assert.ok((await portal('/orders', { cookie })).data.orders[0].requested_at);
        await pool.query("INSERT INTO order_files(id,lab_id,order_id,print_size_id,print_type,print_copies) VALUES($1,$2,$3,'20x30','matte',3)",[randomUUID(),firstLab,orderIds[0]]);
        await pool.query("INSERT INTO order_files(id,lab_id,order_id,print_size_id,print_type,print_copies) VALUES($1,$2,$3,'30x40','matte',8)",[randomUUID(),firstLab,orderIds[1]]);
        await manage('/orders/' + orderIds[1] + '/pickup', { method: 'POST' });
        const pickupPending=(await portal('/requests?marketerId='+other,{cookie})).data;
        assert.equal(pickupPending.count,1);assert.equal(pickupPending.requests[0].photographer,'عکاس یک');
        assert.equal(pickupPending.requests[0].files,1);assert.equal(pickupPending.requests[0].copies,3);
        assert.equal(pickupPending.requests[0].items[0].size,'20x30');
        assert.equal((await portal('/requests')).status,401);
        const acceptPath='/requests/'+orderIds[0]+'/accept',handoverPath='/orders/'+orderIds[0]+'/handover';
        assert.equal((await manage(handoverPath,{method:'POST'})).status,409);
        assert.equal((await portal(acceptPath,{method:'POST'})).status,401);
        assert.equal((await portal('/requests/'+orderIds[1]+'/accept',{method:'POST',cookie})).status,409);
        const accepted=await portal(acceptPath,{method:'POST',cookie});
        assert.equal(accepted.status,200);assert.ok(accepted.data.accepted_at);
        assert.equal((await portal(acceptPath,{method:'POST',cookie})).data.accepted_at,accepted.data.accepted_at);
        assert.equal((await portal('/requests',{cookie})).data.unconfirmed_count,0);
        const acknowledged=(await manage('/orders')).data.orders.find(x=>x.id===orderIds[0]);
        assert.ok(acknowledged.accepted_at);assert.equal(acknowledged.handover_confirmed_at,null);
        const handover=await nativeCall(handoverPath,'POST',{});
        assert.equal(handover.status,200);assert.ok(handover.data.handover_confirmed_at);
        assert.equal((await manage(handoverPath,{method:'POST'})).data.handover_confirmed_at,handover.data.handover_confirmed_at);
        assert.equal((await portal('/requests',{cookie})).data.count,0);
        assert.equal((await pool.query('SELECT status FROM orders WHERE id=$1',[orderIds[0]])).rows[0].status,'ready');
        await pool.query("UPDATE orders SET status='completed' WHERE id=$1",[orderIds[0]]);
        assert.equal((await portal('/requests',{cookie})).data.count,0);
        assert.equal((await login('wrong-password')).status, 401);
        assert.equal((await login(password, 'second')).status, 401);
        assert.equal((await portal('/logout', { method: 'POST', cookie })).status, 200);
        const returned = await login();
        assert.equal(returned.status, 200);
        const permanentCookie = returned.headers['set-cookie'].split(';')[0];
        assert.equal((await portal('', { cookie: permanentCookie })).status, 200);


        await pool.query('UPDATE labs SET suspended=true WHERE id=$1', [firstLab]);
        assert.equal((await portal('', { cookie: permanentCookie })).status, 401);
        await pool.query('UPDATE labs SET suspended=false WHERE id=$1', [firstLab]);
        assert.equal((await manage('/' + first + '/invitation', { method: 'DELETE' })).status, 200);
        assert.equal((await portal('', { cookie })).status, 401);

        assert.equal((await invite(first)).status, 200);
        const pending = smsToken();
        assert.equal((await manage('/access', access(false))).status, 200);
        assert.equal((await manage('/access', access(true))).status, 200);
        assert.equal((await accept(pending)).status, 404);
        assert.equal((await manage('')).data.marketers.length, 2);

        assert.equal((await invite(first)).status, 200);
        const expiryTest = smsToken();
        const { rows } = await pool.query("SELECT invite_expires_at='infinity' AS permanent FROM lab_marketer_access WHERE lab_id=$1", [firstLab]);
        assert.equal(rows[0].permanent, true);
        await pool.query("UPDATE lab_marketer_access SET invite_expires_at=now()-interval '1 second',invite_sent_at=NULL WHERE lab_id=$1", [firstLab]);
        assert.equal((await accept(expiryTest)).status, 404);
        assert.equal((await invite(first)).status, 200);
        const newSession = (await accept(smsToken())).headers['set-cookie'].split(';')[0];
        await manage('/' + first, { method: 'PUT', body: { name: 'بازاریاب یک', mobile: '09120000003' } });
        await manage('/' + first, { method: 'PUT', body: { name: 'بازاریاب یک', mobile: '09120000001' } });
        assert.equal((await portal('', { cookie: newSession })).status, 401);
    } finally {
        await pool.end();
        await database.query(`DROP SCHEMA "${schema}" CASCADE`);
        await database.end();
    }
});
