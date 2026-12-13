import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {restorePrintView} from './enable-r2281-desktop-print-refresh.mjs';

const chooser='/photographer/orders/flow?workspace=print&pbLabChooser=1&pbDesktopContent=1';
const lab='/photographer/orders/flow?workspace=print&pbDesktopContent=1&pbEntryDone=lab';
test('explicit desktop chooser wins over previously selected lab on refresh',()=>{
 assert.equal(restorePrintView(lab,'print','pbDesktopPanel=print&pbDesktopPrintView=chooser'),chooser);
 assert.equal(restorePrintView(lab,'print','pbDesktopPanel=print&pbLabChooser=1'),chooser);
 assert.equal(restorePrintView(lab,'print','pbDesktopPrintView=lab&pbLabChooser=1'),lab);
 assert.equal(restorePrintView(lab,'print','pbDesktopPanel=print'),lab);
 assert.equal(restorePrintView('/equipment-rental/book','store','pbDesktopPrintView=chooser'),'/equipment-rental/book');
});
const root='dist/web/';
const nav=root+'photobridge-r1126-desktop-navigation.js';
test('final desktop controller persists the view and restores it before navigating',()=>{
 const source=fs.readFileSync(nav,'utf8');
 new Function(source);
 assert.match(source,/restorePrintView\(restoredPrint,key,query\.toString\(\)\)\|\|/);
 assert.match(source,/function openPrintChooser\(doc\)\{\s*(?:document\.documentElement\.classList\.add\('pb2283SecondaryBlocked'\);\s*)?if\(doc\?\.querySelector\("#pbR99LabChooser,\.photographerPrintModeNav"\)\)rememberPrintView\("chooser"\)/);
 assert.match(source,/rememberPrintView\('lab'\)/);
 assert.match(source,/syncPrintView\(panel\);fadeWorkspace\(panel\)/);
 // Execute the real bundled helper with isolated browser stand-ins.
 const start=source.indexOf('function rememberPrintView(');
 const end=source.indexOf('function syncPrintView(',start);
 assert.ok(start>=0&&end>start);
 const location={href:'https://panel.test/photographer/orders/flow?pbDesktopPanel=print'};
 const history={state:{pb1126Panel:'print'},replaceState(state,title,url){location.href=String(url)}};
 const remember=new Function('location','history',source.slice(start,end)+';return rememberPrintView')(location,history);
 remember('chooser'); assert.equal(new URL(location.href).searchParams.get('pbDesktopPrintView'),'chooser');
 remember('lab'); assert.equal(new URL(location.href).searchParams.get('pbDesktopPrintView'),'lab');
 location.href='https://panel.test/photographer/gallery?pbDesktopPanel=gallery';
 remember('chooser'); assert.equal(new URL(location.href).searchParams.get('pbDesktopPrintView'),null);
});
test('refresh mask is present before app markup and delivery assets are current',()=>{
 const html=fs.readFileSync(root+'index.html','utf8');
 assert.ok(html.indexOf('id="pb2281RefreshShield"')<html.indexOf('</head>'));
 assert.ok(html.indexOf('id="pb2281RefreshBoot"')<html.indexOf('</head>'));
 assert.match(html,/z-index:2147483647;display:grid;place-items:center/);
 assert.match(html,/setTimeout\(release,12000\)/);
 assert.match(html,/photobridge-r1126-desktop-navigation\.js\?[^"]*&refresh=r2281"/);
 for(const path of [nav,root+'index.html']){
  const b=fs.readFileSync(path);
  assert.deepEqual(zlib.gunzipSync(fs.readFileSync(path+'.gz')),b);
  assert.deepEqual(zlib.brotliDecompressSync(fs.readFileSync(path+'.br')),b);
 }
});
