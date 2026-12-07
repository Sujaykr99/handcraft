async function operationalChecks(db){
  const older=new Date(Date.now()-15*60000)
  const checks=[
    ['paymentReview','orders',{status:'payment_review'}],
    ['emailNeedsReview','emailjobs',{status:{$in:['failed','review']}}],
    ['overdueEmailJobs','emailjobs',{status:{$in:['pending','sending']},nextAttemptAt:{$lt:older}}],
    ['negativeStock','products',{stock:{$lt:0}}],
    ['openReviewReports','reviewreports',{status:'open'}],
    ['recentServerErrorMinutes','operationalmetrics',{occurredAt:{$gte:older}}],
    ['overdueCod','orders',{paymentMethod:'cod',status:'confirmed',paymentStatus:'unpaid',codExpiresAt:{$lt:new Date()}}],
  ]
  const result={}
  for(const [name,collection,filter] of checks)result[name]=await db.collection(collection).countDocuments(filter,{maxTimeMS:5000})
  return result
}
async function checkHealth(url,fetcher=fetch){
  try{const response=await fetcher(url,{signal:AbortSignal.timeout(15000)});const body=await response.json();return response.ok&&body.ok===true}catch{return false}
}
module.exports={operationalChecks,checkHealth}
