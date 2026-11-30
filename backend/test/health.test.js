const {test}=require('node:test')
const assert=require('node:assert/strict')
const {EventEmitter}=require('node:events')
const {createHealthCheck}=require('../utils/health')
const {requestLogging}=require('../utils/requestLogging')

test('health shares concurrent probes, caches and drains',async()=>{
  let calls=0
  const connection={readyState:1,db:{command:async()=>{calls++;await new Promise(r=>setTimeout(r,5));return{ok:1}}}}
  const check=createHealthCheck(connection)
  assert.deepEqual(await Promise.all(Array.from({length:20},()=>check.ready())),Array(20).fill(true))
  assert.equal(calls,1)
  assert.equal(await check.ready(),true);assert.equal(calls,1)
  connection.readyState=0;assert.equal(await check.ready(),false)
  connection.readyState=1;check.drain();assert.equal(await check.ready(),false)
})
test('health rejects failed and stalled database probes without leaking errors',async()=>{
  const failed=createHealthCheck({readyState:1,db:{command:async()=>{throw new Error('secret database URI')}}})
  assert.equal(await failed.ready(),false)
  const stalled=createHealthCheck({readyState:1,db:{command:()=>new Promise(()=>{})}},{timeoutMs:20})
  const started=Date.now();assert.equal(await stalled.ready(),false);assert.ok(Date.now()-started<1000)
})
test('health responds with no-store and correct readiness status',async()=>{
  const check=createHealthCheck({readyState:0})
  const response={set(k,v){this[k]=v;return this},status(code){this.code=code;return this},json(body){this.body=body}}
  await check.handler({},response)
  assert.equal(response.code,503);assert.deepEqual(response.body,{ok:false});assert.equal(response['Cache-Control'],'no-store')
})
test('failure logs contain correlation IDs but no request secrets or customer URLs',()=>{
  const logs=[];const res=new EventEmitter();res.statusCode=500
  res.setHeader=(k,v)=>{res[k]=v}
  const req={method:'POST',originalUrl:'/api/auth/reset-password?token=SECRET',body:{password:'SECRET'},headers:{'x-request-id':'SECRET'}}
  let next=false;requestLogging({write:x=>logs.push(x)})(req,res,()=>{next=true});res.emit('finish')
  assert.equal(next,true);assert.equal(logs.length,1);assert.equal(logs[0].group,'auth')
  assert.equal(logs[0].requestId,res['X-Request-ID']);assert.equal(JSON.stringify(logs).includes('SECRET'),false)
})
