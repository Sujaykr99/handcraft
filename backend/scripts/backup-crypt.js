const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto')
const {encrypt,decrypt}=require('../utils/backupEncryption')
async function main(){
  const [action,input,output,keyFile]=process.argv.slice(2)
  const repo=path.resolve(__dirname,'../..').toLowerCase()
  const outside=value=>{const resolved=path.resolve(value).toLowerCase();if(resolved===repo||resolved.startsWith(repo+path.sep))throw new Error('Backup files and keys must be outside the repository')}
  if(action==='keygen'&&input){outside(input);await fs.writeFile(input,crypto.randomBytes(32),{flag:'wx',mode:0o600});console.log('Backup key created. Keep it separately from encrypted archives.');return}
  if(!['encrypt','decrypt'].includes(action)||!input||!output||!keyFile)throw new Error('Usage: node scripts/backup-crypt.js keygen KEYFILE, or encrypt|decrypt INPUT OUTPUT KEYFILE')
  outside(input);outside(output);outside(keyFile)
  const key=await fs.readFile(keyFile)
  try{await (action==='encrypt'?encrypt:decrypt)(input,output,key)}finally{key.fill(0)}
  console.log(action==='encrypt'?'Encrypted archive created. Test restoration before relying on it.':'Archive authenticated and decrypted. Restore only into an isolated database.')
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
