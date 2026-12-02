export function patchPhotoTariffManagement(ui, once, region) {
    ui = region(ui, 'function pb1543CatalogDialog(', 'function PB1543OpeningDebtPreview(', block => {
        block = once(block, 'confirmation=false}', 'confirmation=false,allowEmpty=false,inputMode}');
        block = once(block, 'input.required=true;', 'input.required=!allowEmpty;if(inputMode)input.inputMode=inputMode;');
        block = once(block, "input.placeholder='نام مدل را وارد کنید';", String.raw`input.placeholder=inputMode==='numeric'?'مبلغ را وارد کنید':inputLabel+' را وارد کنید';if(inputMode==='numeric'){const formatAmount=raw=>{const digits=ss(raw).replace(/[,٬\s]/g,'');return /^\d+$/.test(digits)?digits.replace(/\B(?=(\d{3})+(?!\d))/g,','):digits===''?'':raw};input.value=formatAmount(input.value);input.addEventListener('input',()=>{const before=input.value,pos=input.selectionStart;const right=pos===null?0:ss(before.slice(pos)).replace(/\D/g,'').length;const after=formatAmount(before);if(after===before)return;input.value=after;if(pos!==null){let cursor=after.length,left=right;while(cursor>0&&left>0){if(/\d/.test(after[--cursor]))left--;}input.setSelectionRange(cursor,cursor);}});}`);
        block = once(block, 'if(!confirmation&&!value)', 'if(!confirmation&&!allowEmpty&&!value)');
        return once(block, "code==='print_catalog_duplicate_name'?", "code==='invalid_tariff_value'?'مبلغ معتبر به تومان وارد کنید.':code==='print_catalog_duplicate_name'?");
    });
    const retouchButton = 'e.jsx("button",{type:"button",className:"pbActionButton secondary",onClick:pb2167Papers.editRetouchPrice,children:pb2167Papers.retouchPrice===null?"قیمت ثابت روتوش":"قیمت ثابت روتوش · "+Lu(pb2167Papers.retouchPrice)}),';
    const createPaperButton = 'children:"+ افزودن نوع کاغذ"}),';
    ui = region(ui, 'function tw(', 'function Na(', block => {
        block = once(block, createPaperButton, createPaperButton + retouchButton);
        block = once(block, 'pb2167TariffChanges(F)', 'pb2167TariffChanges(F,pb2167Papers.papers)');
        return once(block, 'fieldKey:k,label:E})}),', 'fieldKey:k,label:E})}),e.jsx(PB2168PaperActions,{fieldKey:k,catalog:pb2167Papers}),');
    });
    ui = region(ui, 'function Qj(', 'function Zj(', block => {
        block = once(block, createPaperButton, createPaperButton + retouchButton);
        block = once(block, 'pb2167TariffChanges(I)', 'pb2167TariffChanges(I,pb2167Papers.papers)');
        return once(block, 'fields:pb1777Fields,value:', 'fields:pb1777Fields,papers:pb2167Papers,value:');
    });
    return region(ui, 'function PB1797WalkinTable(', '\n}', block => {
        block = once(block, '{rows,fields,value,', '{rows,fields,papers,value,');
        return once(block, "fieldKey:key,label})}),", "fieldKey:key,label})}),papers&&e.jsx(PB2168PaperActions,{fieldKey:key,catalog:papers}),");
    });
}

export function patchPhotographerTariffs(ui, once, region) {
    return region(ui, 'function ej(', 'function vh(', block => {
        block = once(block, 'const ot=T.reduce', `const pb2168Retouch=pb1781Catalog.retouchPrice??null;
const pb2168PaperLabel=key=>pb1781Catalog.papers?.find(paper=>'paper:'+paper.id===key)?.name||Da[key]||'کاغذ سفارشی';
const pb2168PaperRate=(sizeId,key)=>pb1781Catalog.paperRates?.[sizeId]?.[key];
const pb2168PaperOptions=(group,defaults)=>[...defaults,...Object.keys(pb1781Catalog.paperRates?.[group.sizeId]||{})];
const ot=T.reduce`);
        block = once(block, 'Nt=P==null?void 0:P[ge];', 'Nt=ge?.startsWith("paper:")?pb2168PaperRate(ue.sizeId,ge):P?.[ge];if(Ye.retouch&&!(Ye.withoutPrint&&(Be||bt))){if(pb2168Retouch===null)oe=!0;else b+=pb2168Retouch;}');
        block = once(block, 'printType:_t,chassis:yt,frame:Tt,', 'printType:_t,chassis:yt,frame:Tt,...(tt.retouch===true&&!(tt.withoutPrint&&(yt||Tt))?{retouch:true}:{}),');
        block = once(block, 'V(js(ue).length||Kr(t).length)', 'V((js(ue).length||Kr(t).length)+Object.keys(pb1781Catalog.paperRates?.[ue.id]||{}).length)');
        block = once(block, 'oe=js(ge)[0]||Kr(t)[0]||"luster"', 'oe=js(ge)[0]||Object.keys(pb1781Catalog.paperRates?.[ge.id]||{})[0]||Kr(t)[0]||"luster"');
        block = once(block, 'const b=Qv(ue,t),oe=', 'const b=pb2168PaperOptions(ue,Qv(ue,t)),oe=');
        block = once(block, 'Da[Be]||Be', 'pb2168PaperLabel(Be)');
        block = once(block, 'Da[tt]||tt', 'pb2168PaperLabel(tt)');
        block = block.replaceAll('Da[ue.paperType]||ue.paperType', 'pb2168PaperLabel(ue.paperType)');
        // Keep the existing chassis/frame row independent; retouch belongs beside the per-photo selector.
        const retouchVisible = '(!Be.isAddonOnly&&(pb2168Retouch!==null||Be.retouch))';
        const retouchToggle = retouchVisible+'&&e.jsxs("label",{className:"pb2170RetouchInline",title:pb2168Retouch===null?"روتوش":"روتوش · "+Lu(pb2168Retouch),style:{display:"inline-flex",alignItems:"center",justifyContent:"center",gap:4,minWidth:0,minHeight:36,padding:"0 6px",border:"1px solid #d8e0ea",borderRadius:9,boxSizing:"border-box",whiteSpace:"nowrap",background:Be.retouch?"#eaf2ff":"#fff",fontSize:11},children:[e.jsx("input",{type:"checkbox",style:{width:16,height:16,minWidth:16,margin:0,flexShrink:0},checked:Be.retouch===true,disabled:!!(W||PB1854snapshot?.orderId||(Be.withoutPrint&&!Be.retouch)),onChange:tt=>pb1781FileSet(ue.id,Be.id,"retouch",tt.target.checked)}),e.jsxs("span",{style:{display:"flex",flexDirection:"column",lineHeight:1.2},children:["روتوش",pb2168Retouch!==null&&e.jsx("small",{style:{fontSize:9},children:Lu(pb2168Retouch)})]})]})';
        return region(block, 'className:"simplePrintPhotoCopies"', 'className:"simplePrintPhotoAddonOverrides"', controls => {
            controls = once(controls, 'e.jsxs("label",{className:"simplePrintPhotoPaper",children:[e.jsx("span",{children:"نوع کاغذ"}),',
                'e.jsxs("div",{className:"simplePrintPhotoPaper",children:[e.jsx("span",{children:"نوع کاغذ"}),e.jsxs("div",{className:"pb2170PaperRetouchRow",style:{display:"grid",gridTemplateColumns:'+retouchVisible+'?"minmax(0,1fr) auto":"minmax(0,1fr)",gap:5,alignItems:"end",minWidth:0},children:[');
            return once(controls, 'onChange:tt=>Ie(ue.id,Be.id,tt===ue.paperType?"":tt)})]}),',
                'onChange:tt=>Ie(ue.id,Be.id,tt===ue.paperType?"":tt)}),'+retouchToggle+']})]}),');
        });
    });
}

export function patchPhotoTicketLabels(ui) {
    return ui.replaceAll(/Da\[(file|le|T|K)\.print_type\]/g, (_, file) =>
        '(' + file + '.addon_selection?.paper?.name||Da[' + file + '.print_type])')
         .replaceAll("file.frame&&e.jsx('span',{children:'قاب دارد'})",
            "file.frame&&e.jsx('span',{children:'قاب دارد'}),file.addon_selection?.retouch&&e.jsx('span',{children:'روتوش'})")
        .replaceAll('${le.frame?" · قاب":""}', '${le.frame?" · قاب":""}${le.addon_selection?.retouch?" · روتوش":""}');
}
