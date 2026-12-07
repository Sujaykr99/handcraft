"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {apiRequest} from "@/lib/api";

export default function ReviewModeration(){
  const [data,setData]=useState(null),[error,setError]=useState(""),[page,setPage]=useState(1),[revision,setRevision]=useState(0),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
  useEffect(()=>{let active=true;setError("");setData(null);apiRequest(`/api/admin/reports?page=${page}`).then(result=>{if(active)setData(result);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[page,revision]);
  async function resolve(e,id){e.preventDefault();const form=new FormData(e.currentTarget);setBusy(true);setError("");setMessage("");try{const result=await apiRequest(`/api/admin/reports/${id}/resolve`,"POST",{action:form.get("action"),reason:form.get("reason")});setMessage(result.message);setPage(1);setRevision(v=>v+1);}catch(e){setError(e.message);}finally{setBusy(false);}}
  const button={padding:"12px 18px",borderRadius:8,background:"#913b2b",color:"white",minHeight:44};
  return <main style={{padding:"7rem 1rem 3rem",maxWidth:900,margin:"auto"}}><h1 style={{fontSize:"2rem"}}>Review reports</h1><p>Review the content before taking action. A low rating alone is not a reason to hide a review.</p><Link href="/">Back to store</Link>
    {error&&<p role="alert">{error} <button onClick={()=>setRevision(v=>v+1)}>Retry</button></p>}
    {message&&<p role="status">{message}</p>}{!data&&!error&&<p role="status">Loading reports…</p>}
    {data?.reports.length===0&&<p>No open reports.</p>}
    {data?.reports.map(report=><article key={report._id} style={{border:"1px solid #b77950",borderRadius:16,padding:20,marginTop:24,overflowWrap:"anywhere"}}>
      <h2>Reported review</h2><p><strong>Report:</strong> {report.reason}</p><p><strong>Review:</strong> {report.review?.deleted?"Deleted by buyer":report.review?.text||"Review no longer available"}</p><p>Rating: {report.review?.rating||"—"}/5 · {report.review?.hidden?"Hidden":"Visible"}</p>
      <form onSubmit={e=>resolve(e,report._id)} style={{display:"grid",gap:12,marginTop:16}}>
        <label>Decision<select name="action" required style={{display:"block",padding:12,maxWidth:"100%"}}><option value="dismiss">Dismiss report; keep current visibility</option><option value="hide">Hide review</option></select></label>
        <label>Reason for your decision<textarea name="reason" required minLength={5} maxLength={500} style={{display:"block",width:"100%",padding:12,border:"1px solid #b77950"}}/></label>
        <button style={button} disabled={busy}>Save decision</button>
      </form></article>)}
    {data&&<nav aria-label="Report pages" style={{display:"flex",gap:16,marginTop:24}}><button disabled={page===1||busy} onClick={()=>setPage(v=>v-1)}>Previous</button><span>Page {page}</span><button disabled={!data.hasNext||busy} onClick={()=>setPage(v=>v+1)}>Next</button></nav>}
  </main>;
}
