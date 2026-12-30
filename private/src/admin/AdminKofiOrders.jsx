import React,{useCallback,useEffect,useState} from "react";
import {KOFI_PRODUCTS} from "../lib/kofiCatalog.js";
import {formatTime} from "./adminPresentation.js";

const productName=key=>KOFI_PRODUCTS.find(p=>p.key===key)?.name||key;
const summaryText=value=>{
 if(!value)return "";
 if(Array.isArray(value))return value.join(", ");
 if(typeof value==="object")return Object.entries(value)
  .map(([k,v])=>k+": "+(Array.isArray(v)?v.join(", "):String(v))).join(" · ");
 return String(value);
};

export default function AdminKofiOrders({request,role}){
 const developer=role==="DEVELOPER";
 const [data,setData]=useState({orders:[],products:[],pendingCount:0});
 const [query,setQuery]=useState("");
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [message,setMessage]=useState("");
 const [forms,setForms]=useState({});
 const [codes,setCodes]=useState({});
 const [revoke,setRevoke]=useState({transactionId:"",reason:"",blockShop:false});

 const load=useCallback(async(nextQuery=query)=>{
  setBusy(true);setError("");
  try{
   const result=await request({action:"kofi-list",query:nextQuery||null});
   setData({orders:result.orders||[],products:result.products||[],
    pendingCount:result.pendingCount||0});
   setCodes(Object.fromEntries((result.products||[])
    .map(p=>[p.product_key,p.direct_link_code||""])));
  }catch(e){setError("Ko-fi orders could not load: "+(e.message||"unavailable"));}
  finally{setBusy(false);}
 },[request,query]);

 useEffect(()=>{void load("");},[]); // initial queue only; search is explicit

 const act=async(body,success)=>{
  if(busy)return null;
  setBusy(true);setError("");setMessage("");
  try{
   const result=await request(body);
   setMessage(typeof success==="function"?success(result):success);
   await load();
   return result;
  }catch(e){setError("Ko-fi action failed: "+(e.message||"unavailable"));return null;}
  finally{setBusy(false);}
 };
 const formFor=order=>forms[order.id]||{
  username:order.recipient_username||"",puppy:order.puppy_id||""};
 const setForm=(order,key,value)=>setForms(old=>({
  ...old,[order.id]:{...formFor(order),[key]:value}}));

 return <section className="pup-admin-panel" aria-label="Ko-fi orders">
  <div className="pup-admin-section-heading">
   <h2><i className="fas fa-bag-shopping" aria-hidden="true"/> Ko-fi orders</h2>
   <span className="pup-admin-status">{data.pendingCount} pending</span>
  </div>
  <p className="pup-admin-note">Pending orders were paid but not delivered — fix the Pup Account
   username or puppy name and fulfill. Never guess an account. Buyer email is shown only for
   manual delivery and refund matching. The Ko-fi verification token lives in Supabase Vault
   and is never entered or shown here.</p>
  {error?<p className="pup-admin-error" role="alert">{error}</p>:null}
  {message?<p className="pup-admin-success" role="status">{message}</p>:null}
  <form className="pup-admin-section-heading" onSubmit={event=>{
   event.preventDefault();void load(query);}}>
   <input aria-label="Search Ko-fi orders" type="search" value={query} maxLength={120}
    onChange={e=>setQuery(e.target.value)}
    placeholder="Search transaction, username, buyer email or status…"/>
   <button type="submit" disabled={busy}>
    <i className="fas fa-magnifying-glass" aria-hidden="true"/> Search</button>
   <button type="button" disabled={busy} onClick={()=>{setQuery("");void load("");}}>
    <i className="fas fa-rotate-right" aria-hidden="true"/> Refresh</button>
  </form>

  {!data.orders.length?<p className="pup-admin-empty">No Ko-fi orders found.</p>:null}
  {data.orders.map(order=>{
   const form=formFor(order);
   return <article key={order.id} className="pup-admin-panel"
    aria-label={"Ko-fi order "+(order.kofi_transaction_id||order.id)}>
    <div className="pup-admin-section-heading">
     <h3>{(order.product_keys||[]).map(productName).join(", ")||order.type||"Ko-fi payment"}</h3>
     <span className={"pup-admin-status"+(order.status==="pending"?" danger":"")}>
      {order.status}{order.pending_reason?" · "+order.pending_reason:""}</span>
    </div>
    <p className="pup-admin-note">
     {order.amount!=null?order.currency+" "+order.amount+" · ":""}
     Transaction {order.kofi_transaction_id||"—"} · {formatTime(order.created_at)}
     {order.granted_at?" · granted "+formatTime(order.granted_at):""}
     {order.revoked_at?" · revoked "+formatTime(order.revoked_at):""}
    </p>
    <p className="pup-admin-note">Buyer: {order.buyer_name||"—"}
     {order.buyer_email?" · "+order.buyer_email:""}
     {order.recipient_username?" · Pup Account @"+order.recipient_username:""}
     {order.puppy_id?" · Puppy "+order.puppy_id:""}</p>
    {order.message?<p className="pup-admin-note">Message: {order.message}</p>:null}
    {summaryText(order.grant_summary)?
     <p className="pup-admin-note">Granted: {summaryText(order.grant_summary)}</p>:null}
    {summaryText(order.shortfall)?
     <p className="pup-admin-note">Chargeback shortfall written off: {summaryText(order.shortfall)}</p>:null}
    {order.revoke_reason?
     <p className="pup-admin-note">Revoke reason: {order.revoke_reason}</p>:null}
    {order.status==="pending"?<form className="pup-admin-migration-form"
     onSubmit={event=>{event.preventDefault();void act(
      {action:"kofi-fulfill",orderId:order.id,username:form.username.trim(),
       puppy:form.puppy.trim()||null},
      result=>result.status==="granted"
       ?"Order delivered. The player got a notifications-panel alert."
       :"Still pending: "+(result.reason||result.status));}}>
     <label>Pup Account username or friend code
      <input required maxLength={64} value={form.username} disabled={busy}
       onChange={e=>setForm(order,"username",e.target.value)}
       placeholder="exact_username"/>
     </label>
     <label>Puppy name (puppy tiers only)
      <input maxLength={64} value={form.puppy} disabled={busy}
       onChange={e=>setForm(order,"puppy",e.target.value)}
       placeholder="e.g. Ice Cream"/>
     </label>
     <button type="submit" disabled={busy||!form.username.trim()}>
      <i className="fas fa-gift" aria-hidden="true"/> Fulfill order</button>
    </form>:null}
   </article>;
  })}

  <h3><i className="fas fa-link" aria-hidden="true"/> Product mapping</h3>
  <p className="pup-admin-note">Create the 10 products in Ko-fi Shop first, then paste each
   product's direct link code here. Unmapped products queue as pending instead of granting.
   {developer?"":" Developer only."}</p>
  <div className="pup-admin-table-wrap"><table className="pup-admin-table">
   <thead><tr><th>Product</th><th>Price</th><th>Direct link code</th><th>Action</th></tr></thead>
   <tbody>{KOFI_PRODUCTS.map(product=>{
    const row=data.products.find(p=>p.product_key===product.key);
    return <tr key={product.key}>
     <td><strong>{product.name}</strong><small>{product.key}</small></td>
     <td>${product.priceUsd}</td>
     <td><input aria-label={"Direct link code for "+product.name} maxLength={128}
      value={codes[product.key]??row?.direct_link_code??""}
      disabled={busy||!developer}
      onChange={e=>setCodes(old=>({...old,[product.key]:e.target.value}))}
      placeholder="Not mapped yet"/></td>
     <td><button type="button" disabled={busy||!developer}
      onClick={()=>void act({action:"kofi-product-code",productKey:product.key,
       directLinkCode:(codes[product.key]||"").trim()||null},
       product.name+" mapping saved.")}>Save</button></td>
    </tr>;
   })}</tbody>
  </table></div>

  <h3><i className="fas fa-rotate-left" aria-hidden="true"/> Refund / chargeback revocation</h3>
  <p className="pup-admin-note">Ko-fi sends no refund webhook. After refunding in Ko-fi/PayPal,
   revoke here by transaction ID: bound items are removed, earned copies stay, currency
   deducts floor-at-zero, and the player gets a notifications-panel alert.
   {developer?"":" Developer only."}</p>
  <form className="pup-admin-migration-form" onSubmit={event=>{
   event.preventDefault();
   if(!globalThis.confirm?.("Revoke this Ko-fi purchase? Delivered bound items will be removed."))
    return;
   void act({action:"kofi-revoke",transactionId:revoke.transactionId.trim(),
    reason:revoke.reason.trim(),blockShop:revoke.blockShop},
    result=>result.status==="duplicate"?"That order was already revoked.":
     "Purchase revoked and player alerted.");
  }}>
   <label>Ko-fi transaction ID
    <input required maxLength={128} value={revoke.transactionId}
     disabled={busy||!developer}
     onChange={e=>setRevoke(old=>({...old,transactionId:e.target.value}))}/>
   </label>
   <label>Reason
    <input required minLength={3} maxLength={500} value={revoke.reason}
     disabled={busy||!developer} placeholder="Refund / chargeback reference"
     onChange={e=>setRevoke(old=>({...old,reason:e.target.value}))}/>
   </label>
   <label className="pup-admin-migration-check">
    <input type="checkbox" checked={revoke.blockShop} disabled={busy||!developer}
     onChange={e=>setRevoke(old=>({...old,blockShop:e.target.checked}))}/>
    Also block this buyer/account from the Ko-fi shop (repeat chargeback)
   </label>
   <button type="submit" disabled={busy||!developer||
    !revoke.transactionId.trim()||revoke.reason.trim().length<3}>
    <i className="fas fa-ban" aria-hidden="true"/> Revoke purchase</button>
  </form>
 </section>;
}
