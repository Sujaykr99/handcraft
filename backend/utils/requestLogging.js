const {randomUUID}=require('node:crypto')
function requestLogging({write=entry=>console.error(JSON.stringify(entry)),record=()=>{},slowMs=5000}={}) {
  return (req,res,next)=>{
    const started=performance.now()
    const requestId=randomUUID() // Never trust an incoming request ID.
    req.requestId=requestId
    res.setHeader('X-Request-ID',requestId)
    res.once('finish',()=>{
      const durationMs=Math.round(performance.now()-started)
      if(res.statusCode<500 && durationMs<slowMs) return
      // Only static route groups, never URLs, query strings, IDs, cookies or bodies.
      const group=/^\/api\/(auth|products|orders|payments|bag|users)(?:\/|$)/.exec(req.originalUrl || '')?.[1] || 'other'
      write({event:res.statusCode>=500?'request_failed':'request_slow',requestId,group,
        method:['GET','POST','PUT','PATCH','DELETE','HEAD','OPTIONS'].includes(req.method)?req.method:'OTHER',status:res.statusCode,durationMs})
      if(res.statusCode>=500)Promise.resolve().then(()=>record()).catch(()=>{})
    })
    next()
  }
}
module.exports={requestLogging}
