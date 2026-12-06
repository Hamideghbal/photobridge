import fs from 'node:fs';
import { brotliCompressSync, gzipSync } from 'node:zlib';

const primary = 'dist/web/photobridge-r1147-lab-admin-header.js';
let header = fs.readFileSync(primary, 'utf8');
if (!header.includes('/* R2221 marketer header */')) {
    const start = header.indexOf('function secondary(h){');
    const end = header.indexOf(' if(!source)', start);
    if (start < 0 || end < 0) throw Error('Lab secondary header anchor missing');
    const legacy = header.slice(start, end);
    const secondary = legacy
        .replace('function secondary(h){', `function secondary(h){
 /* R2221 marketer header */
 const marketer=h.closest('.labRoleWorkspace')?.querySelector('[data-marketer-secondary]');`)
        .replace('if(pb2077NativeSettings(h))return;', 'if(!marketer&&pb2077NativeSettings(h))return;')
        .replace("if(/^\\/lab\\/archive(?:\\/|$)/.test(location.pathname)||h.querySelector('.labArchiveHeaderBtn.active')){",
            "if(!marketer&&(/^\\/lab\\/archive(?:\\/|$)/.test(location.pathname)||h.querySelector('.labArchiveHeaderBtn.active'))){")
        .replace(/const source=([^;\n]+);/, 'const source=marketer||($1);');
    if (!secondary.includes('const source=marketer||')) throw Error('Lab secondary source missing');
    header = header.slice(0, start) + secondary + header.slice(end);
    const active = "const active=original?original.classList.contains('active')";
    if (!header.includes(active)) throw Error('Lab primary active style anchor missing');
    header = header.replace(active,
        "const active=h.closest('.labRoleWorkspace')?.hasAttribute('data-marketer-open')?button.hasAttribute('data-lab-marketers'):original?original.classList.contains('active')");
    fs.writeFileSync(primary, header);
}

const third = 'dist/web/photobridge-r1372-third-header.js';
let actions = fs.readFileSync(third, 'utf8');
if (!actions.includes('/* R2221 marketer controls */')) {
    const source = 'function buttonSource(root){';
    const clear = "root.querySelector('.pb1372ThirdHeader')?.remove();";
    const render = " row.classList.toggle('pb1376ActionRow',data.kind==='pricing');";
    if (![source, clear, render].every(anchor => actions.includes(anchor))) throw Error('Lab third header anchors missing');
    actions = actions
        .replace(source, `/* R2221 marketer controls */
function restoreMarketerTools(row){
 if(!row?._marketerHome)return;
 const toolbar=row.querySelector('[data-marketer-toolbar]');
 if(toolbar)row._marketerHome.append(toolbar);
 row._marketerHome=null;
}
function buttonSource(root){
 const workspace=root.querySelector('[data-marketer-workspace]');
 if(workspace){
  const source=workspace.querySelector('[data-marketer-tools="active"]');
  return source?{source,kind:'marketers'}:null;
 }`)
        .replace(clear, "const row=root.querySelector('.pb1372ThirdHeader');restoreMarketerTools(row);row?.remove();")
        .replace(render, ` if(data.kind==='marketers'){
  if(row._marketerHome!==data.source){
   restoreMarketerTools(row);
   const toolbar=data.source.querySelector('#account-toolbar');if(!toolbar)return;
   toolbar.dataset.marketerToolbar='';row.replaceChildren(toolbar);row._marketerHome=data.source;
   row._kind='marketers';row._originals=[];
  }
  row.classList.add('pb1376ActionRow');
  const top=Math.ceil(second.getBoundingClientRect().bottom)+'px';if(row.style.top!==top)row.style.top=top;
  const edge=Math.ceil(row.getBoundingClientRect().bottom)+'px';
  if(root.style.getPropertyValue('--pb1375-fade-top')!==edge)root.style.setProperty('--pb1375-fade-top',edge);
  root.classList.add('pb1372HasThird');return;
 }
 restoreMarketerTools(row);
` + render);
    fs.writeFileSync(third, actions);
}

// Release stages normalize the asset query strings before applying their own versions.
const entry = 'dist/web/index.html';
const page = fs.readFileSync(entry, 'utf8');
const updated = page.replace(
    /(photobridge-r(?:1147-lab-admin-header|1372-third-header)\.js\?[^"']+)/g,
    asset => asset.includes('&marketers=r2221') ? asset : asset + '&marketers=r2221'
);
if (updated !== page) fs.writeFileSync(entry, updated);

// The server prefers precompressed siblings when browsers advertise them.
for (const path of [primary, third, entry]) {
    const bytes = fs.readFileSync(path);
    for (const [suffix, compress] of [['.br', brotliCompressSync], ['.gz', gzipSync]]) {
        if (fs.existsSync(path + suffix)) fs.writeFileSync(path + suffix, compress(bytes));
    }
}
