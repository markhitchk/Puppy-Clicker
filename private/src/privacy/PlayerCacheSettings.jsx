import React,{useCallback,useEffect,useState} from 'react';
import {initPlayerCache} from '../storage/playerCacheWeb.js';
import {gameplayOutboxDiagnostics,retryDeadLetteredIntents}
 from '../game/src/state/gameplayOutbox.js';

const LABELS={customization:'Appearance & language',qol:'Favorites & view state',
 notificationDisplay:'Notification display',appReminder:'App reminders',
 contentCache:'Roster & rewards cache',creatorDraft:'Creator draft',
 cookieDecision:'Cookie choice',guestSave:'Guest progress (protected)',
 gameplayOutbox:'Queued gameplay actions (protected)',ephemeral:'Temporary session data',
 authSession:'Sign-in session (protected)'};
export const formatCacheBytes=bytes=>{
 if(!Number.isFinite(bytes)||bytes<=0)return '0 B';
 if(bytes<1024)return bytes+' B';
 if(bytes<1024*1024)return (bytes/1024).toFixed(1)+' KB';
 return (bytes/(1024*1024)).toFixed(2)+' MB';
};
// Player Cache v2 diagnostics: per-category size/count, queued and
// dead-lettered gameplay actions, last migration, allowlist-safe clear.
// Queued/dead-lettered actions are never clearable here (never lose
// taps); dead-lettered actions can be re-queued, never deleted.
export default function PlayerCacheSettings({accountId=null,mockData=null}){
 const [data,setData]=useState(mockData);
 const [confirmClear,setConfirmClear]=useState(null);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const [error,setError]=useState('');
 const refresh=useCallback(async()=>{
  if(mockData){setData(mockData);return;}
  try{
   const cache=await initPlayerCache();
   const outbox=await gameplayOutboxDiagnostics(accountId).catch(
    ()=>({queued:0,deadLetter:0,lastErrorCode:null}));
   setData({...cache.diagnostics(),outbox});
  }catch{setError('Player cache diagnostics are unavailable in this browser.');}
 },[accountId,mockData]);
 useEffect(()=>{void refresh();},[refresh]);
 const clear=async category=>{
  setBusy(true);setError('');setMessage('');
  try{
   const cache=await initPlayerCache();
   await cache.clearCategory(category,{accountId});
   setMessage((LABELS[category]||category)+' cache cleared on this browser.');
   setConfirmClear(null);
   await refresh();
  }catch{setError('That cache category could not be cleared. Nothing else was changed.');}
  finally{setBusy(false);}
 };
 const retryDead=async()=>{
  if(!accountId)return;
  setBusy(true);setError('');setMessage('');
  try{
   const count=await retryDeadLetteredIntents(accountId);
   setMessage(count?count+' parked action'+(count===1?'':'s')+
    ' re-queued. Open Play to sync.':'No parked actions to retry.');
   await refresh();
  }catch{setError('Parked actions could not be re-queued. They are still saved on this device.');}
  finally{setBusy(false);}
 };
 const migration=data?.lastMigration;
 return <div className="browser-settings-diagnostics" data-testid="player-cache-diagnostics">
  <h3><i className="fas fa-database" aria-hidden="true"/> Player cache on this browser</h3>
  <p className="browser-settings-detail">Cached on this browser only. Clearing a category never deletes your Pup Account, cloud progress, guest progress or queued actions.</p>
  {!data?<p className="browser-settings-detail">Checking player cache…</p>:
   data.categories.length?data.categories.map(cat=>
    <div className="browser-settings-cache-row" key={cat.id}>
     <span><strong>{LABELS[cat.id]||cat.id}</strong>
      <small>{cat.count} item{cat.count===1?'':'s'} · {formatCacheBytes(cat.bytes)}</small></span>
     {confirmClear===cat.id?
      <span className="browser-settings-reset">
       <button className="browser-settings-action" type="button" disabled={busy}
        onClick={()=>void clear(cat.id)}>{busy?'Clearing…':'Confirm clear'}</button>
       <button className="browser-settings-action secondary" type="button" disabled={busy}
        onClick={()=>setConfirmClear(null)}>Cancel</button>
      </span>:
      cat.clearable?
      <button className="browser-settings-action secondary" type="button"
       disabled={busy||!cat.count}
       aria-label={'Clear '+(LABELS[cat.id]||cat.id)+' cache'}
       onClick={()=>setConfirmClear(cat.id)}>Clear</button>:
      <span className="browser-settings-detail"><i className="fas fa-lock" aria-hidden="true"/> Protected</span>}
    </div>):
   <p className="browser-settings-detail">No player cache entries yet on this browser.</p>}
  {data?<>
   <p className="browser-settings-detail">Queued actions waiting to sync: <strong>{data.outbox?.queued??0}</strong> · Parked (couldn't sync): <strong>{data.outbox?.deadLetter??0}</strong>
    {data.outbox?.lastErrorCode?' · Last sync error: '+data.outbox.lastErrorCode:''}</p>
   {(data.outbox?.deadLetter??0)>0&&accountId?
    <button className="browser-settings-action secondary" type="button" disabled={busy}
     onClick={()=>void retryDead()}>Retry parked actions</button>:null}
   <p className="browser-settings-detail">Last cache update: <strong>{migration?
    new Date(migration.at).toLocaleString()+' · v'+migration.from+' → v'+migration.to+
    (migration.failed?.length?' · '+migration.failed.length+' kept in old format':'')
    :'None yet'}</strong></p>
  </>:null}
  {error?<p role="alert" className="puppy-cookie-error">{error}</p>:null}
  {message?<p role="status" className="browser-settings-feedback">{message}</p>:null}
 </div>;
}
