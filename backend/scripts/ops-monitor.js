// Run on a separate always-on machine so a sleeping/crashed API can be detected.
require('dotenv').config({quiet:true})
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os')
const mongoose=require('mongoose')
const {randomUUID}=require('node:crypto')
const {operationalChecks,checkHealth}=require('../utils/operationalChecks')
const {validEmail}=require('../utils/orderEmails')
const {sendEmail,emailReady}=require('../utils/emailWorker')
const directory=process.env.OPS_MONITOR_DIRECTORY||path.join(os.homedir(),'.handart-monitor')
async function tick(){
  const report={apiHealthy:await checkHealth('https://handart-backend.onrender.com/health')}
  try{await mongoose.connect(process.env.MONGO_URI,{serverSelectionTimeoutMS:5000,maxPoolSize:1});Object.assign(report,await operationalChecks(mongoose.connection.db));report.databaseHealthy=true}
  catch{report.databaseHealthy=false}finally{await mongoose.disconnect()}
  const problem=!report.apiHealthy||!report.databaseHealthy||Object.entries(report).some(([k,v])=>!k.endsWith('Healthy')&&v>0)
  console.log(JSON.stringify({checkedAt:new Date().toISOString(),...report}))
  const file=path.join(directory,'state.json')
  const prior=await fs.readFile(file,'utf8').then(JSON.parse).catch(()=>({}))
  if(!problem||Date.now()-(prior.lastAttempt||0)<3600000)return
  if(!emailReady()||!validEmail(process.env.OPS_ALERT_EMAIL)){console.error('Alert delivery not configured');return}
  // Persist before sending: never repeatedly email after an uncertain response.
  await fs.writeFile(file,JSON.stringify({lastAttempt:Date.now()}),{mode:0o600})
  const text='HandArt needs attention. Counts only (no customer details):\n'+JSON.stringify(report,null,2)+'\nCheck service logs and /admin/reviews. This is not a payment reconciliation report.'
  await sendEmail({recipient:{email:process.env.OPS_ALERT_EMAIL},subject:'HandArt operational alert',textContent:text,htmlContent:'<p>HandArt needs attention. Check the plain-text summary and service logs.</p>',audience:'operations',idempotencyKey:randomUUID()})
}
async function main(){
  await fs.mkdir(directory,{recursive:true,mode:0o700})
  const lock=await fs.open(path.join(directory,'monitor.lock'),'wx',0o600)
  await lock.writeFile(String(process.pid))
  try{do{await tick().catch(()=>console.error('Monitor/alert failed; inspect configuration without exposing secrets.'));if(!process.argv.includes('--watch'))break;await new Promise(resolve=>setTimeout(resolve,60000))}while(true)}
  finally{await lock.close();await fs.unlink(path.join(directory,'monitor.lock'))}
}
main().catch(()=>{console.error('Monitor could not start. Check configuration or an existing monitor.lock; remove a stale lock only after confirming no monitor is running.');process.exitCode=1})
