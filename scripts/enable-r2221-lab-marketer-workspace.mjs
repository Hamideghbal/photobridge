import fs from 'node:fs';
import { brotliCompressSync, gzipSync } from 'node:zlib';

function patchHeaders(root) {
const primary = root + '/photobridge-r1147-lab-admin-header.js';
let header = fs.readFileSync(primary, 'utf8');
if (!header.includes('/* R2221 marketer header */')) {
    const start = header.indexOf('function secondary(h){');
    const end = header.indexOf(' if(!source)', start);
    if (start < 0 || end < 0) throw Error('Lab secondary header anchor missing');
    const legacy = header.slice(start, end);
    const secondary = legacy
        .replace('function secondary(h){', `function secondary(h){
 /* R2221 marketer header */
 const marketerRoot=h.closest('.labRoleWorkspace');
 const marketer=marketerRoot?.querySelector('[data-marketer-secondary]');
 const marketerPending=marketerRoot?.hasAttribute('data-marketer-open')&&!marketer;`)
        .replace('if(pb2077NativeSettings(h))return;', 'if(!marketer&&!marketerPending&&pb2077NativeSettings(h))return;')
        .replace("if(/^\\/lab\\/archive(?:\\/|$)/.test(location.pathname)||h.querySelector('.labArchiveHeaderBtn.active')){",
            "if(!marketer&&(/^\\/lab\\/archive(?:\\/|$)/.test(location.pathname)||h.querySelector('.labArchiveHeaderBtn.active'))){")
        .replace(/const source=([^;\n]+);/, 'const source=marketer||(marketerPending?null:($1));');
    if (!secondary.includes('const source=marketer||')) throw Error('Lab secondary source missing');
    header = header.slice(0, start) + secondary + header.slice(end);
    const active = "const active=original?original.classList.contains('active')";
    if (!header.includes(active)) throw Error('Lab primary active style anchor missing');
    header = header.replace(active,
        "const active=h.closest('.labRoleWorkspace')?.hasAttribute('data-marketer-open')?button.hasAttribute('data-lab-marketers'):original?original.classList.contains('active')");
    fs.writeFileSync(primary, header);
}
if (!header.includes('/* R2225 marketer excludes order launchers */')) {
    header = header.replace('const isQueue=','const isQueue=!location.hash.startsWith("#marketers/")&&');
    header = header.replace('if(retainedIntake)row.prepend(retainedIntake);','if(retainedIntake&&!location.hash.startsWith("#marketers/"))row.prepend(retainedIntake);');
    header += '\n/* R2225 marketer excludes order launchers */\n';
    fs.writeFileSync(primary, header);
}

const third = root + '/photobridge-r1372-third-header.js';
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
 const home=row._marketerHome;
 const toolbar=row.querySelector('[data-marketer-toolbar]');
 if(toolbar&&home.isConnected&&home._marketerToolbar===toolbar)home.append(toolbar);
 row._marketerHome=null;
 row.removeAttribute('data-marketer-header');
}
function buttonSource(root){
 const workspace=root.querySelector('[data-marketer-workspace]');
 if(workspace){
  const source=workspace.querySelector('[data-marketer-tools="active"]');
  return source?{source,kind:'marketers'}:null;
 }`)
        .replace(clear, "const row=root.querySelector('.pb1372ThirdHeader');restoreMarketerTools(row);row?.remove();")
        .replace(render, ` if(data.kind==='marketers'){
  // Reclaim the original live DOM even if the host detached or rebuilt the row.
  const toolbar=data.source._marketerToolbar||data.source.querySelector('#account-toolbar');
  if(!toolbar)return;
  data.source._marketerToolbar=toolbar;
  if(row._marketerHome!==data.source||toolbar.parentElement!==row){
   if(row._marketerHome!==data.source)restoreMarketerTools(row);
   toolbar.dataset.marketerToolbar='';row.replaceChildren(toolbar);row._marketerHome=data.source;
   row._kind='marketers';row._originals=[];
  }
  row.dataset.marketerHeader='';
  row.classList.remove('pb1376ActionRow');
  const top=Math.ceil(second.getBoundingClientRect().bottom)+'px';if(row.style.top!==top)row.style.top=top;
  const edge=Math.ceil(row.getBoundingClientRect().bottom)+'px';
  if(root.style.getPropertyValue('--pb1375-fade-top')!==edge)root.style.setProperty('--pb1375-fade-top',edge);
  root.classList.add('pb1372HasThird');
  if(typeof ResizeObserver!=='undefined'){resize||=new ResizeObserver(schedule);if(resize._second!==second||resize._row!==row){resize.disconnect();resize.observe(second);resize.observe(row);resize._second=second;resize._row=row}}
  return;
 }
 restoreMarketerTools(row);
` + render);
    actions=actions.replace("attributeFilter:['disabled','aria-selected']","attributeFilter:['disabled','aria-selected','data-marketer-tools']")
        .replace("addEventListener('popstate',schedule);","addEventListener('popstate',schedule);addEventListener('hashchange',schedule);");
    fs.writeFileSync(third, actions);
}

// Release stages normalize the asset query strings before applying their own versions.
const entry = root + '/index.html';
const page = fs.readFileSync(entry, 'utf8');
const updated = page.replace(
    /(photobridge-r(?:1147-lab-admin-header|1372-third-header)\.js\?[^"']+)/g,
    asset => asset.replace(/&marketers=r\d+/g,'') + '&marketers=r2225'
);
if (updated !== page) fs.writeFileSync(entry, updated);

// The server prefers precompressed siblings when browsers advertise them.
for (const path of [primary, third, entry]) {
    const bytes = fs.readFileSync(path);
    for (const [suffix, compress] of [['.br', brotliCompressSync], ['.gz', gzipSync]]) {
        if (fs.existsSync(path + suffix)) fs.writeFileSync(path + suffix, compress(bytes));
    }
}

}
patchHeaders('dist/web');
export { patchHeaders };
