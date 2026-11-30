(()=>{'use strict';const $=s=>document.querySelector(s),bindings=new WeakMap();let current=null,toolbar;
const contextual=()=>document.body.classList.contains('lab-visual-editor');
function dismiss(){
 if(!toolbar)return;
 toolbar.hidden=true;
 current?.target?.classList.remove('site-selected-text');
 current=null;
}
function position(){
 if(!toolbar||!current?.target||toolbar.hidden)return;
 const frame=current.doc.defaultView.frameElement;
 const bounds=frame.getBoundingClientRect(),target=current.target.getBoundingClientRect();
 const top=bounds.top+target.top,bottom=bounds.top+target.bottom;
 if(bottom<=bounds.top||top>=bounds.bottom||!target.width){dismiss();return;}
 const {offsetWidth:width,offsetHeight:height}=toolbar;
 toolbar.style.left=Math.max(8,Math.min(bounds.left+target.right-width,innerWidth-width-8))+'px';
 const preferred=top-height-8>=bounds.top?top-height-8:bottom+8;
 toolbar.style.top=Math.max(8,Math.min(preferred,innerHeight-height-8))+'px';
}
function prepareToolbar(){
 if(toolbar||!contextual())return;
 toolbar=$('#textStylePanel');
 toolbar.classList.add('site-text-toolbar');
 toolbar.setAttribute('role','group');
 toolbar.setAttribute('aria-label','ظاهر متن انتخاب‌شده');
 toolbar.hidden=true;
 const close=document.createElement('button');
 close.type='button';
 close.className='dismiss-text-style';
 close.textContent='بستن';
 close.onclick=dismiss;
 toolbar.append(close);
 document.body.append(toolbar);
 document.addEventListener('pointerdown',event=>{
  if(!toolbar.contains(event.target))dismiss();
 });
 toolbar.addEventListener('keydown',event=>{if(event.key==='Escape')dismiss();});
}
const elements=binding=>[...binding.doc.querySelectorAll('[data-site-style]')].filter(el=>el.dataset.siteStyle===binding.key);
const colorHex=value=>{const parts=value.match(/[\d.]+/g);return parts&&parts.length>=3?'#'+parts.slice(0,3).map(n=>Math.round(Number(n)).toString(16).padStart(2,'0')).join(''):'#192838';};
function sync(){const panel=$('#selectedTextLabel');if(!panel)return;const target=current&&(current.target||elements(current)[0]);for(const id of ['selectedFont','selectedFontSize','selectedTextColor','resetTextStyle'])$('#'+id).disabled=!target;if(!target){panel.textContent='برای انتخاب، روی متن پیش‌نمایش کلیک کنید.';return;}const style=current.config.textStyles?.[current.key]||{},computed=current.doc.defaultView.getComputedStyle(target);panel.textContent='متن انتخاب‌شده: '+target.textContent.trim().slice(0,65);$('#selectedFont').value=style.font||'';$('#selectedFontSize').value=style.size||Math.round(parseFloat(computed.fontSize));$('#selectedTextColor').value=style.color||colorHex(computed.color);}
function paint(binding){for(const el of binding.doc.querySelectorAll('[data-site-style]')){const style=binding.config.textStyles?.[el.dataset.siteStyle]||{};el.style.fontFamily=style.font||'';el.style.fontSize=style.size?style.size+'px':'';el.style.color=style.color||'';}}
function change(prop,value){if(!current?.key)return;const config=current.config;config.textStyles ||= {};const style={...(config.textStyles[current.key]||{})};if(value==='')delete style[prop];else style[prop]=value;config.textStyles[current.key]=style;paint(current);current.mark();position();}
$('#selectedFont')?.addEventListener('change',event=>change('font',event.target.value));$('#selectedFontSize')?.addEventListener('input',event=>{const n=Number(event.target.value);if(event.target.value&&Number.isFinite(n)&&n>=8&&n<=96)change('size',n);});$('#selectedTextColor')?.addEventListener('input',event=>change('color',event.target.value));$('#resetTextStyle')?.addEventListener('click',()=>{if(!current)return;delete current.config.textStyles[current.key];paint(current);current.mark();sync();position();});
window.PBSiteTextEditor={
 dismiss,
 install(doc,config,mark){
  prepareToolbar();
  let binding=bindings.get(doc);
  if(!binding){
   binding={doc,config,mark,key:''};
   bindings.set(doc,binding);
   const select=target=>{
    const node=target?.nodeType===1?target:target?.parentElement;
    const el=node?.closest('[data-site-style]');
    if(!el||toolbar&&(node.closest('[data-site-image]')||$('#positionMode').checked)){
     if(toolbar)dismiss();
     return;
    }
    binding.key=el.dataset.siteStyle;
    binding.target=el;
    current=binding;
    $('#textStylePanel').open=true;
    doc.querySelectorAll('.site-selected-text').forEach(node=>node.classList.remove('site-selected-text'));
    if(toolbar){el.classList.add('site-selected-text');toolbar.hidden=false;}
    else elements(binding).forEach(node=>node.classList.add('site-selected-text'));
    sync();
    position();
   };
   doc.addEventListener('click',event=>select(event.target));
   doc.addEventListener('focusin',event=>select(event.target));
   doc.addEventListener('selectionchange',()=>{
    const selection=doc.getSelection();
    if(selection&&!selection.isCollapsed&&(!toolbar||doc.hasFocus()))select(selection.anchorNode);
   });
   if(toolbar){
    doc.addEventListener('scroll',position,true);
    doc.addEventListener('input',position);
    doc.addEventListener('keydown',event=>{
     if(event.key==='Escape')dismiss();
     if(event.key==='F2'&&!toolbar.hidden){event.preventDefault();$('#selectedFont').focus();}
    });
   }
   const style=doc.createElement('style');
   style.textContent='.site-selected-text{outline:2px solid #315efb!important;outline-offset:3px;border-radius:3px}';
   doc.head.append(style);
  }
  binding.config=config;
  binding.mark=mark;
  paint(binding);
  if(current?.doc===doc){current=binding;sync();position();}
 }
};
sync();
})();
