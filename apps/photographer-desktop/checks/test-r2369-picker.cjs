const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path')
const {expand}=require('../print-picker.cjs')
test('mixed folders, nested images, identical names and isolated file selection',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'print-picker-'))
 try{
  for(const name of ['A/sub/same.jpg','B/same.jpg','B/no.txt','single.tif','skip.png']){
   const file=path.join(root,name);await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,'test')
  }
  assert.deepEqual((await expand(root,['A','B','single.tif'])).map(x=>x.relative),['A/sub/same.jpg','B/same.jpg','single.tif'])
  assert.deepEqual((await expand(root,['single.tif'])).map(x=>x.relative),['single.tif'])
  await assert.rejects(expand(root,['..']))
 }finally{await fs.rm(root,{recursive:true,force:true})}
})
