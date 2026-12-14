const fs=require('node:fs')
const path=require('node:path')
const crypto=require('node:crypto')
const trust=require('./trust.cjs')
function sign(bytes,version,privateKey,publicKey=trust.PUBLIC_KEY){
 const m={protocol:1,channel:'photographer',version,size:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')}
 m.signature=crypto.sign(null,Buffer.from(trust.payload(m)),privateKey).toString('base64')
 if(!trust.valid(m,publicKey))throw Error('The signing key does not match PhotoBridge')
 return m
}
if(require.main===module){
 const version=require('./package.json').version
 const base=path.join(__dirname,'dist','PhotoBridge-Photographer-Setup-'+version+'-x64')
 const key=process.env.PB_UPDATE_PRIVATE_KEY_PATH
 if(!key)throw Error('Set PB_UPDATE_PRIVATE_KEY_PATH to the local Ed25519 PEM file')
 const m=sign(fs.readFileSync(base+'.exe'),version,crypto.createPrivateKey({key:fs.readFileSync(key),passphrase:process.env.PB_UPDATE_PASSPHRASE}))
 fs.writeFileSync(base+'.json',JSON.stringify(m,null,2))
 console.log('Signed',base+'.json')
}
module.exports={sign}
