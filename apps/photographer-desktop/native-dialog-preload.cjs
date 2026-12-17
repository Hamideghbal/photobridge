const {ipcRenderer}=require('electron')
let data
function render(){
 if(!data||document.readyState==='loading')return
 document.getElementById('message').textContent=data.message
 const group=document.getElementById('buttons');group.replaceChildren()
 data.buttons.forEach((text,i)=>{
  const button=document.createElement('button');button.type='button';button.textContent=text
  if(i===0)button.className='primary'
  button.onclick=()=>ipcRenderer.send('pb:project-dialog-answer',i)
  group.append(button)
 })
 group.lastElementChild?.focus()
}
ipcRenderer.on('pb:project-dialog-data',(_,value)=>{data=value;render()})
window.addEventListener('DOMContentLoaded',render)
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&data){e.preventDefault();ipcRenderer.send('pb:project-dialog-answer',data.cancelId)}})
