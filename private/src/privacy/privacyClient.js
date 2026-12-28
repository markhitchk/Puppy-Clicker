// Privacy Center API client. `list`/`create` keep their original contract
// (resolve to the requests array); `summary`/`export` resolve to the full
// response body so callers can use summary/export/filename. Errors carry
// the HTTP status (e.g. 429 for a rate-limited export) and the server error
// code on the thrown Error for callers that need to branch on them.
export async function privacyApi(client,action,payload={}){
 if(!client)throw Error('PRIVACY_UNAVAILABLE');
 const {data,error}=await client.auth.getSession();
 const token=data?.session?.access_token;
 if(error||!token)throw Error('PRIVACY_AUTH_REQUIRED');
 const res=await fetch('/api/privacy',{
  method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
  credentials:'same-origin',cache:'no-store',body:JSON.stringify({action,...payload})
 });
 const json=await res.json().catch(()=>null);
 if(!res.ok||json?.ok!==true){
  const failure=Error(json?.error||'PRIVACY_UNAVAILABLE');
  failure.status=res.status;
  failure.code=json?.error||null;
  throw failure;
 }
 if(action==='summary'||action==='export')return json;
 return json.requests||[];
}
