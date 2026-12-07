// Manual M0 backup: the operator must first stop all database writers.
// Credentials are supplied only via mongodump's private YAML config file.
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto'),{spawn}=require('node:child_process')
const {encrypt,decrypt}=require('../utils/backupEncryption')
const {createReadStream}=require('node:fs')
async function hash(file){const value=crypto.createHash('sha256');for await(const chunk of createReadStream(file))value.update(chunk);return value.digest('hex')}
function run(exe,args){return new Promise((resolve,reject)=>{const child=spawn(exe,args,{shell:false,windowsHide:true,stdio:'ignore'});const timer=setTimeout(()=>{child.kill();reject(new Error('mongodump timed out'))},10*60000);child.on('error',()=>{clearTimeout(timer);reject(new Error('Could not start mongodump'))});child.on('exit',code=>{clearTimeout(timer);code===0?resolve():reject(new Error('mongodump failed; check private configuration and database access'))})})}
async function main(){
  const args=process.argv.slice(2),get=name=>{const i=args.indexOf(name);return i>=0?args[i+1]:undefined}
  const config=get('--config'),tools=get('--tools'),directory=get('--directory'),keyFile=get('--key-file'),database=get('--database'),copy=get('--copy-directory')
  if(!config||!tools||!directory||!keyFile||!database||!args.includes('--writers-stopped'))throw new Error('Required: --config PRIVATE_YAML --tools TOOLS_BIN --directory PRIVATE_OUTPUT --key-file KEY --database NAME --writers-stopped; optional --copy-directory OFF_DEVICE_FOLDER')
  if(!/^[a-zA-Z0-9_-]+$/.test(database))throw new Error('Invalid database name')
  const repo=path.resolve(__dirname,'../..').toLowerCase()
  for(const file of [config,directory,keyFile,...(copy?[copy]:[])]){const p=path.resolve(file).toLowerCase();if(p===repo||p.startsWith(repo+path.sep))throw new Error('Private files must be outside the repository')}
  await fs.mkdir(directory,{recursive:true,mode:0o700})
  const stem=path.join(directory,`handart-${database}-${new Date().toISOString().replace(/[:.]/g,'-')}-${crypto.randomUUID()}`)
  const plain=stem+'.archive.gz',encrypted=plain+'.enc',verified=stem+'.verify',key=await fs.readFile(keyFile)
  if(key.length!==32)throw new Error('Invalid backup key')
  try{
    await run(path.join(tools,process.platform==='win32'?'mongodump.exe':'mongodump'),[`--config=${config}`,`--db=${database}`,'--gzip',`--archive=${plain}`])
    await encrypt(plain,encrypted,key);await decrypt(encrypted,verified,key)
    const originalHash=await hash(plain);if(originalHash!==await hash(verified))throw new Error('Encryption verification failed')
    const manifest={createdAt:new Date().toISOString(),database,archiveSha256:originalHash,encryptedSha256:await hash(encrypted),encryptionRoundTripVerified:true,databaseRestoreVerified:false,offDeviceCopy:false}
    if(copy){await fs.copyFile(encrypted,path.join(copy,path.basename(encrypted)),require('node:fs').constants.COPYFILE_EXCL);if(await hash(path.join(copy,path.basename(encrypted)))!==manifest.encryptedSha256)throw new Error('Off-device copy verification failed');manifest.offDeviceCopy=true}
    await fs.writeFile(stem+'.manifest.json',JSON.stringify(manifest,null,2),{flag:'wx',mode:0o600})
    console.log('Encrypted backup created and encryption round-trip verified. Resume the API, then test a database restore in isolation. Off-device copy: '+manifest.offDeviceCopy)
  }finally{key.fill(0);await fs.unlink(plain).catch(()=>{});await fs.unlink(verified).catch(()=>{})}
}
main().catch(e=>{console.error(e.message);console.error('If you stopped the API, remember to resume it.');process.exitCode=1})
