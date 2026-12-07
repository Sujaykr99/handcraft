const crypto=require('node:crypto'),fs=require('node:fs'),fsp=require('node:fs/promises')
const {pipeline}=require('node:stream/promises')
const MAGIC=Buffer.from('HANDART1')
async function encrypt(input,output,key){
  if(key.length!==32)throw new Error('A 32-byte backup key is required')
  const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',key,iv)
  cipher.setAAD(MAGIC)
  let created=false
  try{
    const handle=await fsp.open(output,'wx',0o600);created=true;await handle.write(Buffer.concat([MAGIC,iv]));await handle.close()
    await pipeline(fs.createReadStream(input),cipher,fs.createWriteStream(output,{flags:'a'}))
    await fsp.appendFile(output,cipher.getAuthTag())
  }catch(e){if(created)await fsp.unlink(output).catch(()=>{});throw e}
}
async function decrypt(input,output,key){
  if(key.length!==32)throw new Error('A 32-byte backup key is required')
  const handle=await fsp.open(input,'r');let head=Buffer.alloc(20),tag=Buffer.alloc(16),size
  try{size=(await handle.stat()).size;if(size<36)throw new Error('Invalid archive');await handle.read(head,0,20,0);await handle.read(tag,0,16,size-16)}finally{await handle.close()}
  if(!head.subarray(0,8).equals(MAGIC))throw new Error('Invalid archive format')
  const decipher=crypto.createDecipheriv('aes-256-gcm',key,head.subarray(8));decipher.setAAD(MAGIC);decipher.setAuthTag(tag)
  const temp=output+'.'+crypto.randomUUID()+'.partial'
  try{
    await pipeline(fs.createReadStream(input,{start:20,end:size-17}),decipher,fs.createWriteStream(temp,{flags:'wx',mode:0o600}))
    // COPYFILE_EXCL preserves an existing restore destination. Publish only after authentication.
    await fsp.copyFile(temp,output,fs.constants.COPYFILE_EXCL)
  }finally{await fsp.unlink(temp).catch(()=>{})}
}
module.exports={encrypt,decrypt}
