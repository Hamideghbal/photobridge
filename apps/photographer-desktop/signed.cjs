const fs=require('node:fs/promises')
const crypto=require('node:crypto')
const path=require('node:path')
const trust=require('./trust.cjs')
const url='https://photobridge.ir/api/public/photographer-desktop-release'
async function download(root,version,request=fetch,key=trust.PUBLIC_KEY){
  const get=(route,timeout)=>request(route,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(timeout)})
  const response=await get(url,20000)
  if(!response.ok)throw Error('manifest_unavailable')
  const m=await response.json()
  if(!trust.valid(m,key))throw Error('invalid_signature')
  if(!trust.newer(m.version,version))return null
  const res=await get(url+'/download',600000)
  if(!res.ok||Number(res.headers.get('content-length'))!==m.size)throw Error('invalid_size')
  const dir=await fs.mkdtemp(path.join(root,'photo-update-'))
  const file=path.join(dir,'PhotoBridge-Photographer-Setup-'+m.version+'-x64.exe')
  const handle=await fs.open(file,'wx',0o600)
  const hash=crypto.createHash('sha256')
  let size=0
  try{
    try{
      for await(const chunk of res.body){
        size+=chunk.length
        if(size>m.size)throw Error('invalid_size')
        hash.update(chunk)
        await handle.writeFile(chunk)
      }
      await handle.sync()
    }finally{await handle.close()}
    if(size!==m.size||hash.digest('hex')!==m.sha256)throw Error('invalid_hash')
    return {file,manifest:m}
  }catch(error){await fs.unlink(file).catch(()=>{});throw error}
}
module.exports={download}
