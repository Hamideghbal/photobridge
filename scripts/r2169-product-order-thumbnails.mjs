export const productImageFiles = ['assets/photobridge-r2169-chassis.webp', 'assets/photobridge-r2169-frame.webp'];

export function patchProductOrderThumbnails(ui, once) {
    const draftAnchor = 'children:Be.thumbUrl?e.jsx("img",{src:Be.thumbUrl,alt:""}):e.jsx("span",{children:"IMG"})';
    ui = once(ui, draftAnchor, 'children:pb2169ProductImages(Be,true).length?e.jsx(PB2169ProductImages,{images:pb2169ProductImages(Be,true)}):'+draftAnchor.slice('children:'.length));
    for (const [component, thumbClass, onOpen] of [
        ['yv', 'customerOrderDetailThumb ready', 'onOpen'],
        ['qu', 'zoomablePhoto', 'onOpen']
    ]) {
        const original = 'function ' + component + '({file:';
        const legacy = 'PB2169Original_' + component;
        ui = once(ui, original, `function ${component}(props) {
    const images = pb2169ProductImages(props.file);
    if (!images.length) return e.jsx(${legacy},props);
    if (!props.${onOpen}) return e.jsx(PB2169ProductImages,{images});
    return e.jsx('button',{
        type:'button',className:'${thumbClass}',onClick:props.${onOpen},
        style:{width:'100%',height:'100%',padding:0,border:0,background:'transparent'},
        'aria-label':images.map(([,label])=>label).join(' و '),
        children:e.jsx(PB2169ProductImages,{images})
    });
}
function ${legacy}({file:`);
    }
    return ui;
}
