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
function selectKey(){
 if(process.env.PB_UPDATE_PRIVATE_KEY_PATH)return process.env.PB_UPDATE_PRIVATE_KEY_PATH
 if(process.platform!=='win32')throw Error('Set PB_UPDATE_PRIVATE_KEY_PATH to a private PEM file')
 const script=`
 Add-Type -AssemblyName System.Windows.Forms
 $dialog=New-Object System.Windows.Forms.OpenFileDialog
 $dialog.Title='Choose your PhotoBridge Ed25519 private key'
 $dialog.Filter='PEM private key (*.pem)|*.pem|All files (*.*)|*.*'
 if($dialog.ShowDialog() -eq 'OK'){
   [Console]::Write([Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($dialog.FileName)))
 }`
 const result=require('node:child_process').execFileSync(path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe'),['-NoProfile','-STA','-Command',script],{encoding:'ascii'})
 return Buffer.from(result.trim(),'base64').toString('utf8')
}
// Optional offline enrollment. Never silently replace the key pinned by installed clients.
function createSigningPair(folder,passphrase){
 if(!passphrase||passphrase.length<16)throw Error('Use at least 16 characters for the new key password.')
 const pair=crypto.generateKeyPairSync('ed25519')
 const dir=fs.mkdtempSync(path.join(folder,'PhotoBridge-Photographer-Keys-'))
 fs.writeFileSync(path.join(dir,'private.pem'),pair.privateKey.export({format:'pem',type:'pkcs8',cipher:'aes-256-cbc',passphrase}),{flag:'wx',mode:0o600})
 fs.writeFileSync(path.join(dir,'public.pem'),pair.publicKey.export({format:'pem',type:'spki'}),{flag:'wx'})
 return dir
}
function run(){
 if(process.argv.includes('--new-key')){
  const dir=createSigningPair(require('node:os').homedir(),process.env.PB_UPDATE_PASSPHRASE)
  console.log('Encrypted signing pair saved locally in',dir)
  console.log('Only public.pem can be shared. This key is NOT trusted until enrolled in a future release.')
  return
 }
 const version=require('./package.json').version
 const base=path.join(__dirname,'dist','PhotoBridge-Photographer-Setup-'+version+'-x64')
 const bytes=fs.readFileSync(base+'.exe')
 if(process.argv.includes('--offline')){
  const expected=fs.readFileSync(path.join(__dirname,'dist','SHA256.txt'),'utf8').trim().split(/\s+/)
  if(expected.length!==2||expected[1]!==path.basename(base+'.exe')||expected[0].toLowerCase()!==crypto.createHash('sha256').update(bytes).digest('hex'))
    throw Error('Installer checksum mismatch. Extract a fresh copy of the ZIP.')
 }
 const key=selectKey()
 if(!key||!fs.statSync(key,{throwIfNoEntry:false})?.isFile())throw Error('Select the private PEM file, not a drive or folder.')
 let privateKey
 try{privateKey=crypto.createPrivateKey({key:fs.readFileSync(key),passphrase:process.env.PB_UPDATE_PASSPHRASE})}
 catch{throw Error('Cannot read private key. For encrypted PEM set PB_UPDATE_PASSPHRASE locally.')}
 const m=sign(bytes,version,privateKey)
 fs.writeFileSync(base+'.json',JSON.stringify(m,null,2))
 console.log('Signed',base+'.json')
}
if(require.main===module){
 try{run()}catch(e){console.error(e.message);process.exitCode=1}
}
module.exports={sign,createSigningPair}
