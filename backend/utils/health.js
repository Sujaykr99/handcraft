// One bounded, shared database probe per cache window, even under concurrent checks.
function createHealthCheck(connection, {cacheMs=5000,timeoutMs=2000}={}) {
  let draining=false
  let cached=null
  let pending=null
  async function ready() {
    if(draining || connection.readyState !== 1 || !connection.db) return false
    if(cached && Date.now()<cached.until) return cached.ok
    if(!pending) pending=(async()=>{
      let timer
      let ok=false
      try {
        await Promise.race([
          connection.db.command({ping:1},{timeoutMS:Math.max(1,timeoutMs-100)}),
          new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('probe_timeout')),timeoutMs)}),
        ])
        ok=true
      } catch { /* Health responses never expose database or credential details. */ }
      finally { clearTimeout(timer) }
      cached={ok,until:Date.now()+cacheMs}
      return ok
    })().finally(()=>{pending=null})
    const ok=await pending
    return !draining && connection.readyState===1 && ok
  }
  return {
    ready,
    drain(){draining=true;cached=null},
    async handler(req,res) {
      const ok=await ready()
      res.set('Cache-Control','no-store').status(ok?200:503).json({ok})
    },
  }
}
module.exports={createHealthCheck}
