import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {ownsDesktopPanel} from './enable-r2282-desktop-panel-isolation.mjs';

test('outer desktop panel owns chooser; embedded, standalone and mobile retain their route',()=>{
 for(const key of ['print','gallery','store','crm','calendar']){
  const q='workspace=print&pbDesktopPanel='+key;
  assert.equal(ownsDesktopPanel(q,true,true),true);
  assert.equal(ownsDesktopPanel(q,false,true),false);
  assert.equal(ownsDesktopPanel(q,true,false),false);
  assert.equal(ownsDesktopPanel(q+'&pbDesktopContent=1',true,true),false);
 }
 assert.equal(ownsDesktopPanel('workspace=print&pbLabChooser=1',true,true),false);
});
test('final page has early scoped panel isolation and fresh compressed assets',()=>{
 const root='dist/web/';
 const html=fs.readFileSync(root+'index.html','utf8');
 assert.ok(html.indexOf('id="pb2282PanelIsolation"')<html.indexOf('</head>'));
 assert.ok(html.indexOf('id="pb2282PanelBoot"')<html.indexOf('</head>'));
 assert.match(html,/\.pb1126ContentPanel:has\(> \.pb1126Loading:not\(\[hidden\]\)\) > iframe/);
 assert.match(html,/html\.pb1126Embedded body:has\(> #pbR99LabChooser:not\(\[hidden\]\)\) > #root/);
 for(const name of ['index.html','photobridge-r1126-desktop-navigation.js','photobridge-v904r99-lab-chooser.js']){
  const f=root+name,b=fs.readFileSync(f);
  assert.deepEqual(zlib.gunzipSync(fs.readFileSync(f+'.gz')),b);
  assert.deepEqual(zlib.brotliDecompressSync(fs.readFileSync(f+'.br')),b);
  if(name.endsWith('.js')){
   new Function(b.toString());
   assert.match(html,new RegExp(name.replaceAll('.','[.]')+'\\?[^"]*&panelIsolation=r2282'));
  }
 }
});
