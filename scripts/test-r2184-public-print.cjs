'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {test} = require('node:test');
const {patchPublicPrintUi, patchPublicPrintServer} = require('./r2184-public-print.cjs');

const read = file => fs.readFileSync(file, 'utf8');
const between = (source, start, end) => {
    const from = source.indexOf(start), to = source.indexOf(end, from + start.length);
    assert(from >= 0 && to > from);
    return source.slice(from, to);
};

test('public lab pages return to their own page and the order close link rejects off-site destinations', async () => {
    const {renderLabPage} = await import('../dist/api/lab-site-content.js');
    const lab = {name: 'نمونه', slug: 'lab', walkin_enabled: true};
    assert.match(renderLabPage(lab, {}, 'https://photobridge.ir', {pathname: '/photo-printing'}).html,
        /href="\/walkin\/lab\?returnTo=%2Fphoto-printing"/);
    const helper = between(read('scripts/r2184-public-print-ui.js.txt'), 'function pb2184WalkinReturnLocation(', 'function PB2184WalkinHeader(');
    function destination(search, referrer = '') {
        return vm.runInNewContext(helper + '\npb2184WalkinReturnLocation()', {
            URL, URLSearchParams, location:{origin:'https://lab.example',search}, document:{referrer}
        });
    }
    assert.equal(destination('?returnTo=%2Fphoto-printing'), '/photo-printing');
    assert.equal(destination('?returnTo=//evil.example'), '/');
    assert.equal(destination('?returnTo=https://lab.example//evil.example'), '/');
    assert.equal(destination('?returnTo=/walkin/lab', 'https://lab.example/prices'), '/prices');
    assert.equal(destination('', 'https://other.example/'), '/');
});

test('the public order payload enables verified custom sizes and removes the photo-only product checkbox', () => {
    const source = read('dist/web/assets/index-UIRefine-v655-r84.js');
    const panel = between(source, 'function sw({slug:t})', 'function ');
    assert.equal(patchPublicPrintUi(source, ''), source);
    assert.match(panel, /pb2184Contact\)return e\.jsx\(PB2184WalkinDetails/);
    assert.match(panel, /title:"انتخاب عکس‌ها"/);
    assert.match(panel, /printSizeId:Z\.sizeId==="__custom__"\?null:Z\.sizeId,customSize:Z\.sizeId/);
    assert.doesNotMatch(panel, /pb1781WithoutPrint|walkinBrandIcon|withoutPrint:/);
    assert.match(read('dist/web/index.html'), /walkinOrder=r2184/);
});

test('public custom dimensions share a scoped size and save atomically without a tariff row', async () => {
    const source = read('dist/api/server.js');
    assert.equal(patchPublicPrintServer(source), source);
    const route = between(source, 'const publicWalkinPresign =', 'const publicWalkinLocal =');
    const helper = between(source, 'async function createAdhocOrderPrintSize(', 'async function ensureFinanceAccounts(');
    const labId = 'lab', orderId = 'a0f409ba-052f-465c-9afd-2dfb9720bea1';
    const order = {id: orderId, lab_id: labId, customer_id:'customer', active: true, walkin_enabled:true};
    const queries = [];
    let failSave = false, allowed = true;
    const client = {
        async query(sql,args) {
            queries.push({sql,args});
            if (failSave && sql.startsWith('INSERT INTO order_files')) throw Error('write_failed');
            return {rowCount:1};
        },
        release() {}
    };
    const base = {uploadToken:'token', name:'photo.jpg', bytes:12, printType:'luster', width:240, height:300};
    async function presign(body) {
        const request = {
            pool:{query: async (sql,args) => {
                if (sql.includes("o.source='walkin'")) {
                    assert.equal(args[2],labId);
                    return {rowCount:allowed?1:0,rows:allowed?[order]:[]};
                }
                if (sql.includes('FROM walkin_prices')) return {rowCount:1,rows:[{value:5000,chassis:null,frame:null}]};
                return client.query(sql,args);
            },connect:async()=>client},
            req:{method:'POST',labDomainId:labId},res:{},url:{pathname:'/api/public/walkin/orders/'+orderId+'/uploads/presign'},
            uploadAvailable:true,storageConfigured:false,MAX_UPLOAD_BYTES:1024,bodyJson:async()=>body,
            tokenHash:token=>token,crypto:{randomUUID:()=>orderId},safeFileName:name=>name,pb2047CleanUploadName:name=>name,
            pb2047UniqueUploadBase:async (_db,_order,_id,name)=>name,localStorageObjectKey:key=>'local/'+key,
            pb1779Snapshot:async()=>({}),sendJson:(_response,status,data)=>({status,data})
        };
        return await vm.runInNewContext(helper+'\n(async()=>{'+route+'})()',request);
    }
    const request = {...base,customSize:{widthCm:22.5,heightCm:31}};
    assert.equal((await presign(request)).status,201);
    assert.equal((await presign({...request,customSize:{widthCm:31,heightCm:22.5}})).status,201);
    const sizes=queries.filter(call=>call.sql.startsWith('INSERT INTO print_sizes'));
    assert.equal(sizes.length,2);
    assert.equal(sizes[0].args[0],sizes[1].args[0]);
    assert.deepEqual(Array.from(sizes[0].args).slice(2,5),[22.5,31,labId]);
    assert.match(sizes[0].sql,/false,\$5/);
    const files=queries.filter(call=>call.sql.startsWith('INSERT INTO order_files'));
    assert.equal(files[0].args[12],sizes[0].args[0]);
    assert.equal(files[0].args[13],'luster');
    assert.equal((await presign({...base,printSizeId:'existing'})).status,201);
    assert.equal((await presign({...request,chassis:true})).status,400);
    assert.equal((await presign({...request,customSize:{widthCm:0.01,heightCm:31}})).status,400);
    failSave=true;
    await assert.rejects(presign(request),/write_failed/);
    assert.equal(queries.at(-1).sql,'ROLLBACK');
    allowed=false;
    assert.equal((await presign(request)).status,403);
});

test('public walk-in header and empty or populated photo toolbar use responsive non-overlapping layout', () => {
    const helpers=read('scripts/r2184-public-print-ui.js.txt');
    const header=between(helpers,'function PB2184WalkinHeader(', 'function PB2184WalkinDetails(');
    const tree=vm.runInNewContext(header+'\nPB2184WalkinHeader({brand:{name:"Lab",logo:"/logo.png"},title:"Photos"})',{
        e:{jsx:(tag,props)=>({tag,props}),jsxs:(tag,props)=>({tag,props})},pb2184WalkinReturnLocation:()=>'/prices'
    });
    assert.equal(tree.props.dir,'rtl');
    assert.equal(tree.props.children.length,3);
    const [logo,title,close]=tree.props.children;
    assert.equal(logo.props.width,64);
    assert.equal(title.props.className,'pb2184WalkinHeading');
    assert.equal(close.props.href,'/prices');
    assert.equal(close.props.style,undefined);
    const panel=between(read('dist/web/assets/index-UIRefine-v655-r84.js'),'function sw({slug:t})','function ');
    assert.match(panel,/className:"pb2184WalkinActions"/);
    assert.match(panel,/className:"secondary pb2184WalkinEdit"/);
    const css=read('dist/web/assets/index-UIRefine-v586.css');
    assert.match(css,/grid-template-columns:64px minmax\(0,1fr\) 44px/);
    assert.match(css,/\.pb2184WalkinClose\{position:static!important/);
    assert.match(css,/grid-template-columns:52px minmax\(0,1fr\) 44px/);
    const html=read('dist/web/index.html');
    assert.match(html,/walkinLayout=r2185/);
    assert.match(html,/<link rel="stylesheet" href="\/photobridge-public-print-r2185\.css\?v=r2185">/);
    const delivered=read('dist/web/photobridge-public-print-r2185.css');
    assert.match(delivered,/\.pb2184WalkinHeading\{text-align:center!important/);
    assert.match(delivered,/button\.pb2184WalkinEdit\{[^}]*background:#eef3ff!important/);
});
