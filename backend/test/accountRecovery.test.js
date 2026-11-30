const {test}=require('node:test')
const assert=require('node:assert/strict')
const mongoose=require('mongoose')
const bcrypt=require('bcryptjs')
const {createHash}=require('node:crypto')
const User=require('../models/User')
const {issueLink,resetPassword,verifyEmail}=require('../utils/accountRecovery')

test('account recovery links and session revocation',{skip:!process.env.TEST_MONGO_URI},async t=>{
  const keys=['ORDER_EMAILS_ENABLED','BREVO_API_KEY','EMAIL_FROM_ADDRESS','FRONTEND_URL']
  const previous=Object.fromEntries(keys.map(k=>[k,process.env[k]]))
  Object.assign(process.env,{ORDER_EMAILS_ENABLED:'true',BREVO_API_KEY:'fake',EMAIL_FROM_ADDRESS:'sender@example.com',FRONTEND_URL:'https://shop.example.com'})
  await mongoose.connect(process.env.TEST_MONGO_URI,{dbName:'handart_recovery_test_'+new mongoose.Types.ObjectId()})
  t.after(async()=>{await mongoose.connection.dropDatabase();await mongoose.disconnect();for(const[k,v]of Object.entries(previous)){if(v===undefined)delete process.env[k];else process.env[k]=v}})
  await User.init()
  const user=await User.create({name:'Test',email:'buyer@example.com',password:await bcrypt.hash('old-password',10)})
  let messages=[]
  const send=async job=>{messages.push(job);return {messageId:'fake'}}
  const token=()=>messages.at(-1).textContent.match(/#token=([a-f0-9]{64})/)[1]
  const cooldown=async kind=>User.updateOne({_id:user._id},{$unset:{[kind+'IssuedAt']:1}})

  await t.test('unknown addresses send nothing; concurrent requests send only one hashed token',async()=>{
    await issueLink('absent@example.com','reset',{send});assert.equal(messages.length,0)
    await Promise.all([issueLink(user.email,'reset',{send}),issueLink(user.email,'reset',{send})]);assert.equal(messages.length,1)
    const stored=await User.findById(user._id).select('+resetHash').lean()
    assert.equal(stored.resetHash,createHash('sha256').update(token()).digest('hex'))
    assert.equal((await User.findById(user._id).lean()).resetHash,undefined)
  })
  await t.test('single-use reset revokes sessions and rejects concurrent/reused links',async()=>{
    const value=token()
    const results=await Promise.allSettled([resetPassword(value,'new-password-1'),resetPassword(value,'new-password-2')])
    assert.equal(results.filter(x=>x.status==='fulfilled').length,1)
    const updated=await User.findById(user._id).select('+tokenVersion')
    assert.equal(updated.tokenVersion,1)
    assert.ok(await bcrypt.compare('new-password-1',updated.password)||await bcrypt.compare('new-password-2',updated.password))
    await assert.rejects(resetPassword(value,'new-password'),/invalid or expired/)
  })
  await t.test('expired links and oversized UTF-8 passwords reject',async()=>{
    await cooldown('reset');await issueLink(user.email,'reset',{send})
    await assert.rejects(resetPassword(token(),'😀'.repeat(20)),/72 UTF-8/)
    await User.updateOne({_id:user._id},{$set:{resetExpires:new Date(0)}})
    await assert.rejects(resetPassword(token(),'valid-password'),/invalid or expired/)
    await assert.rejects(resetPassword({$ne:null},'valid-password'),/invalid or expired/)
  })
  await t.test('verification is explicit, one-use and separate from reset tokens',async()=>{
    await issueLink(user.email,'verify',{send});const value=token()
    assert.equal((await User.findById(user._id)).emailVerifiedAt,null)
    await assert.rejects(resetPassword(value,'valid-password'),/invalid or expired/)
    await verifyEmail(value)
    assert.ok((await User.findById(user._id)).emailVerifiedAt)
    await assert.rejects(verifyEmail(value),/invalid or expired/)
  })
  await t.test('provider failure does not change the password; resend replaces the old token',async()=>{
    const before=(await User.findById(user._id)).password
    await cooldown('reset')
    await assert.rejects(issueLink(user.email,'reset',{send:async()=>{throw new Error('offline')}}),/offline/)
    assert.equal((await User.findById(user._id)).password,before)
    await cooldown('reset');await issueLink(user.email,'reset',{send});const old=token()
    await cooldown('reset');await issueLink(user.email,'reset',{send})
    await assert.rejects(resetPassword(old,'valid-password'),/invalid or expired/)
    await resetPassword(token(),'final-password')
  })
  await t.test('HTTP routes protect verification and reject revoked sessions',async()=>{
    const express=require('express')
    const jwt=require('jsonwebtoken')
    const previousSecret=process.env.JWT_SECRET
    process.env.JWT_SECRET='isolated-test-secret'
    const app=express();app.use(express.json());app.use('/api/auth',require('../routes/auth'))
    app.use((err,req,res,next)=>res.status(err.status||500).json({message:err.message}))
    const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve))
    try {
      const url=`http://127.0.0.1:${server.address().port}/api/auth`
      const anon=await fetch(url+'/request-verification',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})
      assert.equal(anon.status,401)
      const old=jwt.sign({id:String(user._id),version:0},process.env.JWT_SECRET)
      const rejected=await fetch(url+'/me',{headers:{Authorization:`Bearer ${old}`}})
      assert.equal(rejected.status,401)
      const reset=await fetch(url+'/reset-password',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:'bad',password:'password-new'})})
      assert.equal(reset.status,400)
      const unknown=await fetch(url+'/forgot-password',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'unknown@example.com'})})
      assert.equal(unknown.status,200)
      assert.match((await unknown.json()).message,/If this email is registered/)
    } finally {
      await new Promise(resolve=>server.close(resolve))
      if(previousSecret===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=previousSecret
    }
  })
})
