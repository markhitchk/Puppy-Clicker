import React,{useCallback,useEffect,useMemo,useRef,useState} from "react";
import WebAccountGate,{useWebAccount} from "../native/web/AccountGate.jsx";
import {createChatClient} from "../lib/communityChatClient.js";
import {useLanguage} from "../components/LanguagePicker.jsx";
import {activeMentionQuery,splitChatText} from "../lib/chatMentions.js";
import UserAvatar from "../account/UserAvatar.jsx";
function CommunityChatBody(){
 const {client}=useWebAccount(),request=useMemo(()=>createChatClient(client),[client]);
 const {t:tr}=useLanguage();
 const [catalog,setCatalog]=useState(null),[channel,setChannel]=useState(null);
 const [messages,setMessages]=useState({items:[],own:[]});
 const [body,setBody]=useState(""),[busy,setBusy]=useState(false);
 const [suggestions,setSuggestions]=useState([]);
 const [older,setOlder]=useState({items:[],hasMore:false});
 const [loadingOlder,setLoadingOlder]=useState(false);
 const [blockedPlayers,setBlockedPlayers]=useState([]);
 const composerRef=useRef(null);
 const [error,setError]=useState(""),[notice,setNotice]=useState("");
 const load=useCallback(async()=>{
  try{const data=await request("channels");setCatalog(data);
   setChannel(old=>old||data.channels[0]?.id||null);setError("");
  }catch(e){setError(e.message==="CHAT_NOT_LAUNCHED"?"Community chat is not open yet. Moderation and safety checks are being completed.":e.message);}
 },[request]);
 useEffect(()=>{void load();},[load]);
 const refresh=useCallback(async()=>{
  const selected=catalog?.channels.find(c=>c.id===channel);
  if(!selected||!catalog.joinedServerIds.includes(selected.server_id))return;
  try{setMessages(await request("messages",{channelId:channel}));}
  catch(e){setError(e.message);}
 },[channel,catalog,request]);
 useEffect(()=>{
  void refresh();
  const poll=setInterval(()=>{if(document.visibilityState==="visible")void refresh();},5000);
  const resume=()=>{if(document.visibilityState==="visible")void refresh();};
  document.addEventListener("visibilitychange",resume);
  return()=>{clearInterval(poll);document.removeEventListener("visibilitychange",resume);};
 },[refresh]);
 const action=async(name,params)=>{
  setBusy(true);setError("");
  try{const result=await request(name,params,"POST");setNotice(result.notice||"Action completed.");
   await load();await refresh();return true;}
  catch(e){setError(e.message==="CHAT_RATE_LIMIT"?"Please slow down before submitting another message.":
    e.message==="CHAT_UNKNOWN_MENTION"?tr("chatUnknownMention"):
    e.message==="CHAT_TOO_MANY_MENTIONS"?tr("chatTooManyMentions"):e.message);return false;}
  finally{setBusy(false);}
 };
 const send=async event=>{
  event.preventDefault();if(busy||!body.trim())return;
  const sent=await action("send",{channelId:channel,text:body.trim(),clientKey:crypto.randomUUID()});
  if(sent)setBody("");
 };
 const report=async id=>{
  const reason=window.prompt("Why should staff review this message? (3–300 characters)");
  if(reason)await action("report",{messageId:id,reason});
 };
 const blockAuthor=async id=>{
  if(!window.confirm("Hide this player's messages? You can undo this under Blocked players below."))return;
  await action("block",{messageId:id,blocked:true});
  await refresh();await loadBlocks();
 };
 const loadBlocks=useCallback(async()=>{
  try{const data=await request("blocks");setBlockedPlayers(data.blocks||[]);}catch{setBlockedPlayers([]);}
 },[request]);
 useEffect(()=>{void loadBlocks();},[loadBlocks]);
 const unblock=async accountId=>{
  await action("block",{accountId,blocked:false});
  await loadBlocks();await refresh();
 };
 const loadOlder=async()=>{
  const all=[...older.items,...messages.items];
  const oldest=all[all.length-1];
  if(!oldest||loadingOlder)return;
  setLoadingOlder(true);
  try{
   const data=await request("messages",{channelId:channel,before:oldest.createdAt});
   setOlder(prev=>({items:[...prev.items,...(data.items||[])],hasMore:data.hasMore===true}));
  }catch(e){setError(e.message);}
  finally{setLoadingOlder(false);}
 };
 const selected=catalog?.channels.find(c=>c.id===channel);
 const joined=catalog?.joinedServerIds.includes(selected?.server_id);
 const mentionPrefix=activeMentionQuery(body);
 useEffect(()=>{
  if(!mentionPrefix||!joined||!selected?.writable){setSuggestions([]);return;}
  let live=true;
  const handle=setTimeout(()=>{
   request("mentions",{channelId:channel,prefix:mentionPrefix})
    .then(response=>{if(live)setSuggestions(response.users||[]);})
    .catch(()=>{if(live)setSuggestions([]);});
  },180);
  return ()=>{live=false;clearTimeout(handle);};
 },[mentionPrefix,channel,joined,selected?.writable,request]);
 const insertMention=username=>{
  if(!/^[A-Za-z0-9_-]{3,20}$/.test(username))return;
  setBody(old=>{
   const query=activeMentionQuery(old);
   const next=query===null?(old.trimEnd()?old+" ":"")+"@"+username+" ":
    old.replace(/(^|\s)@[A-Za-z0-9_-]{1,20}$/,(_,lead)=>lead+"@"+username+" ");
   return next.length<=300?next:old;
  });
  setSuggestions([]);
  composerRef.current?.focus();
 };
 return <div className="community-chat-page">
  <header className="community-chat-header"><p className="eyebrow"><i className="fas fa-paw" aria-hidden="true"/> PUPPY CLICKER · PUPEYE</p>
   <h1><i className="fas fa-comments" aria-hidden="true"/> {tr("chat")}</h1>
   <p>{tr("chatSafety")}</p>
  </header>
  {error?<p role="alert" className="community-chat-alert">{error}</p>:null}
  {notice?<p role="status" className="community-chat-note">{notice}</p>:null}
  {catalog?<div className="community-chat-grid">
   <aside className="community-chat-channels" aria-label="Community channels"><h2>Official community</h2>
    {catalog.channels.map(c=><button key={c.id} type="button" aria-pressed={c.id===channel}
     onClick={()=>{setChannel(c.id);setMessages({items:[],own:[]});setOlder({items:[],hasMore:false});}}># {c.slug}</button>)}
   </aside>
   <section className="community-chat-room"><h2># {selected?.title||"Select a channel"}</h2>
    {!catalog.rulesAccepted?<div className="community-chat-rules">
     <h3>{tr("communityRules")}</h3>
     <p>{tr("rulesBody")}</p>
     <button className="cta cta-primary" disabled={busy} type="button" onClick={()=>void action("accept-rules",{})}>{tr("agreeRules")}</button>
     <p><a className="pup-link-button" href="/legal/privacy">Privacy Policy</a> · <a className="pup-link-button" href="/legal/terms">Terms</a></p>
    </div>:!joined?<div className="community-chat-rules">
     <p>{tr("communityJoin")}</p>
     <button className="cta cta-primary" disabled={busy} onClick={()=>void action("join",{serverId:selected.server_id})}>{tr("joinCommunity")}</button>
    </div>:<>
     <div className="community-chat-messages" role="log" aria-live="off">
      {(messages.hasMore||older.hasMore||older.items.length)&&messages.items.length?<button type="button" className="pup-link-button" disabled={loadingOlder||(!messages.hasMore&&!older.hasMore&&older.items.length>0)} onClick={()=>void loadOlder()}>{loadingOlder?"Loading…":(!messages.hasMore&&!older.hasMore&&older.items.length>0)?"Beginning of channel":"Load older messages"}</button>:null}
      {messages.items.length?[...messages.items,...older.items].filter((m,i,all)=>all.findIndex(x=>x.id===m.id)===i).slice().reverse().map(m=><article className="community-chat-message" key={m.id}>
       <div className="chat-message-author"><UserAvatar src={m.avatarUrl} name={m.sender} className="chat-user-avatar-chat"/>
        <div className="chat-message-author-meta"><button type="button" className="chat-author-mention" onClick={()=>insertMention(m.username)} title={"Mention @"+m.username}><strong>{m.sender}</strong></button>
         <small>@{m.username} · {new Date(m.createdAt).toLocaleString()}</small></div></div>
       <p>{splitChatText(m.body).map((part,index)=>part.type==="mention"?<button type="button" className="chat-mention-inline" key={index}
        onClick={()=>insertMention(part.username)} title={"Mention "+part.value}>{part.value}</button>:<React.Fragment key={index}>{part.value}</React.Fragment>)}</p><div className="community-chat-message-actions"><button type="button" onClick={()=>void report(m.id)}>{tr("report")}</button><button type="button" onClick={()=>void blockAuthor(m.id)}>{tr("block")}</button></div>
      </article>):<p>{tr("noMessages")}</p>}
     </div>
     {blockedPlayers.length?<details className="community-chat-own"><summary><i className="fas fa-ban" aria-hidden="true"/> Blocked players ({blockedPlayers.length})</summary>
      {blockedPlayers.map(b=><article key={b.accountId}><p><strong>{b.displayName||("@"+b.username)}</strong> <small>@{b.username}</small></p>
       <button type="button" disabled={busy} onClick={()=>void unblock(b.accountId)}>Unblock</button></article>)}
     </details>:null}
     {messages.own.length?<details className="community-chat-own"><summary>{tr("heldMessages")} ({messages.own.length})</summary>
      {messages.own.map(m=><article key={m.id}><small>{m.status}</small><p>{m.body}</p>{m.reason?<small>{m.reason}</small>:null}</article>)}
     </details>:null}
     {selected.writable?<form onSubmit={send} className="community-chat-form">
      <label htmlFor="chat-text">{tr("yourMessage")}</label>
      <textarea ref={composerRef} id="chat-text" rows={3} maxLength={300} required value={body}
       onChange={e=>setBody(e.target.value)} placeholder={tr("writeMessage")}/>
      {mentionPrefix&&suggestions.length?<div className="chat-mention-suggestions" role="listbox" aria-label="Mention community members">
       {suggestions.map(user=><button key={user.username} role="option" aria-selected="false" type="button"
        onClick={()=>insertMention(user.username)}><UserAvatar src={user.avatarUrl} name={user.displayName}/>
        <span><strong>{user.displayName}</strong><small>@{user.username}</small></span></button>)}
      </div>:null}
      <button className="cta cta-primary" type="submit" disabled={!body.trim()||busy}>{tr("sendReview")}</button>
      <small>{tr("approvalNotice")}</small>
     </form>:<p className="community-chat-note">{tr("announcementsReadonly")}</p>}
    </>}
   </section>
  </div>:null}
 </div>;
}
export default function CommunityChat(){return <WebAccountGate guestTitle="Community Chat"><CommunityChatBody/></WebAccountGate>;}
