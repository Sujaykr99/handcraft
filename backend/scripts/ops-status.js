// Read-only operational summary. Never prints customer data, URIs or provider keys.
require('dotenv').config({quiet:true})
const mongoose=require('mongoose')
async function main() {
  await mongoose.connect(process.env.MONGO_URI,{serverSelectionTimeoutMS:5000,maxPoolSize:2})
  try {
    const db=mongoose.connection.db
    const older=new Date(Date.now()-15*60000)
    const checks=[
      ['paymentReview','orders',{status:'payment_review'}],
      ['overdueReservations','checkouts',{state:'reserved',expiresAt:{$lt:new Date(Date.now()-2*60000)}}],
      ['emailNeedsReview','emailjobs',{status:{$in:['failed','review']}}],
      ['overdueEmailJobs','emailjobs',{status:{$in:['pending','sending']},nextAttemptAt:{$lt:older}}],
      ['refundNeedsReview','refunds',{state:{$in:['failed','review']}}],
      ['overdueRefundJobs','refunds',{state:{$in:['queued','pending']},nextAttemptAt:{$lt:older}}],
      ['negativeStock','products',{stock:{$lt:0}}],
      ['openReviewReports','reviewreports',{status:'open'}],
    ]
    const report={checkedAt:new Date().toISOString()}
    for(const[name,collection,filter]of checks) report[name]=await db.collection(collection).countDocuments(filter,{maxTimeMS:5000})
    console.log(JSON.stringify(report,null,2))
    if(checks.some(([name])=>report[name]>0)) process.exitCode=2
  } finally {await mongoose.disconnect()}
}
main().catch(()=>{console.error('Operational check failed. Check database access and service logs.');process.exitCode=1})
