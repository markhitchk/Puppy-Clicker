import {useEffect,useState} from "react";
import {verifyPuppySession} from "../game/web/puppyOAuth.js";
import {client} from "../lib/supabase.js";
import {KOFI_BOUND_DISCLOSURE,KOFI_PRODUCTS,KOFI_SELLABLE_PUPPIES,kofiProductUrl} from "../lib/kofiCatalog.js";

// Event settings stay null while loading and when the lookup fails, so show a
// fallback instead of "Checking…" forever when the lookup never succeeds.
export function EventAvailabilityMessage({settings}){
 const [slow,setSlow]=useState(false);
 useEffect(()=>{if(settings)return;const timer=setTimeout(()=>setSlow(true),8000);return()=>clearTimeout(timer);},[settings]);
 if(settings)return "This event is currently disabled. Your collected gifts are preserved.";
 return slow?"We couldn't check event availability right now. Please refresh to try again.":"Checking event availability…";
}
export function SupportPage(){
 return <div className="landing"><section className="portal-card"><p className="eyebrow"><i className="fas fa-paw" aria-hidden="true"/> HELP & SUPPORT</p><h1>Support</h1><p>Find help, recover your account, or read the legal pages. Never share your password or Parental PIN with support.</p><p><a className="cta cta-primary" href="/help">Help &amp; Support topics</a> <a className="cta cta-secondary" href="/recovery">Account recovery</a> <a className="cta cta-secondary" href="/legal">Legal</a></p></section><section className="portal-card"><p className="eyebrow"><i className="fas fa-heart" aria-hidden="true"/> SUPPORT THE GAME</p><h2>Support Puppy Clicker</h2><p>Enjoying Puppy Clicker? Your voluntary support helps Harley's Studios maintain and improve the game.</p><p>Voluntary donations are optional and do not grant in-game items, currency, or gameplay advantages. Ko-fi Shop purchases below are separate and deliver the listed items.</p><a className="cta cta-secondary" href="/donate">Donate on Ko-fi</a></section></div>;
}
export function TransparencyPage(){
 return <div className="landing"><section className="portal-card"><p className="eyebrow"><i className="fas fa-clipboard-list" aria-hidden="true"/> TRANSPARENCY</p><h1>Transparency Reports</h1><p>One report per incident, listed by report ID.</p><p><a className="cta cta-secondary" href="#TR-2026-1207-001">TR-2026-1207-001 — Auth webhook leak &amp; spam — Dec 7, 2026 — Resolved</a></p></section><section className="portal-card" id="TR-2026-1207-001"><p className="eyebrow"><i className="fas fa-clipboard-list" aria-hidden="true"/> TRANSPARENCY REPORT</p><h2>Transparency Report</h2><p><strong>Report ID:</strong> TR-2026-1207-001<br/><strong>Incident date:</strong> December 7, 2026<br/><strong>Published:</strong> December 8, 2026<br/><strong>Status:</strong> Resolved</p><h3>What happened</h3><p>On December 7, 2026, someone used a leaked Discord webhook URL to post spam into our staff-only #auth-log channel. The posts pinged @everyone and linked to an unrelated Discord server. It happened twice, at about 5:05 PM and 5:11 PM Pacific. At about 5:16 PM the webhook was deleted and the spam stopped.</p><h3>How it happened</h3><p>The webhook URL had been written directly into our source code in an earlier update. We later moved it into Supabase Vault, where secrets belong, but the old copy stayed visible in the Git history of our public GitHub repository. That is where the attacker found it.</p><h3>What was not affected</h3><p>A Discord webhook is write-only: it can post messages, but it cannot read messages, pull data, or access accounts. No player data, accounts, saves, or other systems were accessed. The impact was limited to spam in a staff channel and a temporary gap in our Discord auth notifications while the webhook was replaced. Signing in and playing were never affected.</p><h3>Timeline (Pacific)</h3><p><strong>Dec 7, 5:05 PM</strong> — First spam posts appear in #auth-log.<br/><strong>Dec 7, 5:11 PM</strong> — Second spam burst.<br/><strong>Dec 7, 5:16 PM</strong> — Webhook deleted; spam stops; auth notifications to Discord pause.<br/><strong>Dec 7, evening</strong> — Investigation confirms the leaked webhook and where it came from.<br/><strong>Dec 8, 1:51 AM</strong> — New webhook created and stored as a brand-new secret in Supabase Vault; notifications restored and verified.<br/><strong>Dec 8, 1:54–1:59 AM</strong> — Spam posts removed, the channel history was re-sent through the new webhook with its original times, and recovery was marked complete.</p><h3>What we changed</h3><p>The replacement webhook URL lives only in Supabase Vault and was never written into code, chat, or this page. Our rule going forward: webhook URLs and other secrets are never committed to the repository, not even in server-only code.</p></section></div>;
}
function usePupAccount(){
 const [account,setAccount]=useState(null);
 const [checked,setChecked]=useState(false);
 useEffect(()=>{
  let live=true;
  (async()=>{
   try{
    const {data}=await client.auth.getSession();
    if(data?.session){
     const verified=await verifyPuppySession(client);
     if(live)setAccount(verified);
    }
   }catch{}
   if(live)setChecked(true);
  })();
  return()=>{live=false;};
 },[]);
 return {account,checked};
}

// Shared Ko-fi Store section: /store page and the /donate page render the
// same cards from the one catalog, so prices/links/pictures cannot fork.
// Hidden entirely for hideDonationMessages / Easy Mode accounts.
export function KofiStoreSection({account,checked,heading="Ko-fi Shop"}){
 const [copied,setCopied]=useState("");
 const [puppyName,setPuppyName]=useState("");
 const parental=account?.parentalSettings||{};
 const shopHidden=parental.hideDonationMessages===true||parental.easyMode===true;
 const message=account?.username?"Pup Account: "+account.username+(puppyName.trim()?"\nPuppy: "+puppyName.trim():""):"";
 const copy=async(label,value)=>{
  try{await navigator.clipboard.writeText(value);setCopied(label);}
  catch{setCopied("");}
 };
 if(!checked||shopHidden)return null;
 return <section aria-label="Ko-fi shop items" className="kofi-store">
  <h2><i className="fas fa-bag-shopping" aria-hidden="true"/> {heading}</h2>
  <p>Optional supporter packs and puppies, delivered in-game to the Pup Account you name
   in your Ko-fi message. Puppy Clicker is free to play — every puppy below can also be
   unlocked free in-game with its Puppy Code, and pack contents can be earned in-game.
   Please only buy if you are an adult or have a parent/guardian's permission.
   Buying for someone else? Name their Pup Account — items bind to the recipient.</p>
  <div className="kofi-store-grid">{KOFI_PRODUCTS.map(product=><article key={product.key} className="kofi-store-card">
   <img src={product.image} alt={product.name+" — $"+product.priceUsd} width="512" height="512" loading="lazy"/>
   <h3>{product.name}</h3>
   <p className="kofi-store-price">${product.priceUsd}</p>
   {product.grants?<p className="kofi-store-contents">{product.grants.map(g=>g.label).join(" + ")}</p>
    :<><p className="kofi-store-contents">Pick one {product.rarity} puppy. Already own its bound copy? You get {product.conversionCoins} Pup Coins instead.</p>
     <details className="kofi-store-puppies"><summary>{product.rarity} puppies</summary>
      <p>{KOFI_SELLABLE_PUPPIES.filter(pup=>pup.rarity===product.rarity).map(pup=>pup.name).join(", ")}</p></details></>}
   <a className="cta cta-primary kofi-store-buy" href={kofiProductUrl(product)} target="_blank" rel="noopener noreferrer">
    <i className="fas fa-cart-shopping" aria-hidden="true"/> Buy on Ko-fi</a>
  </article>)}</div>
  <p><i className="fas fa-lock" aria-hidden="true"/> {KOFI_BOUND_DISCLOSURE}</p>
  <p>Purchased Treats are spendable Treats only — no lifetime, prestige or leaderboard
   credit. Once delivered they mix with your other Treats and can be spent anywhere
   in-game, including Gacha and chip conversion.</p>
  {account?<div className="donate-prefill">
   <p>For a shop order, copy this into the Ko-fi message box. Add a puppy name for puppy tiers:</p>
   <label className="donate-prefill-field"><span>Puppy (puppy tiers only)</span>
    <input value={puppyName} maxLength={64} onChange={event=>setPuppyName(event.target.value)}
     placeholder="e.g. Ice Cream"/></label>
   <label className="donate-prefill-field"><span>Ko-fi message</span>
    <input readOnly value={message} onFocus={event=>event.target.select()}/>
    <button type="button" onClick={()=>copy("Ko-fi message",message)}>Copy</button></label>
   {copied?<p role="status">Copied {copied}.</p>:null}
  </div>:<p className="donate-prefill">In the Ko-fi message box write exactly
   <strong> Pup Account: your-username</strong> — and for puppy tiers
   <strong> Puppy: puppy-name</strong> — so delivery goes to the right account.
   Missing or wrong details are held for manual delivery, never guessed.</p>}
 </section>;
}

export function StorePage(){
 const {account,checked}=usePupAccount();
 const parental=account?.parentalSettings||{};
 const shopHidden=checked&&(parental.hideDonationMessages===true||parental.easyMode===true);
 return <div className="landing donate-page"><section className="portal-card donate-card">
  <p className="eyebrow"><i className="fas fa-bag-shopping" aria-hidden="true"/> PUPPY CLICKER STORE</p>
  <h1>Store</h1>
  {shopHidden?<p>The store is hidden on this account by Parental Controls. Puppy Clicker is free to play — everything in the store can be earned in-game.</p>
   :<KofiStoreSection account={account} checked={checked} heading="Items"/>}
  <p className="donate-guidance">Just want to support the game without items? <a href="/donate">Donate on Ko-fi</a>.</p>
 </section></div>;
}

export function DonatePage(){
 // Ko-fi's embed is cross-origin and accepts no prefill parameters, so the
 // page cannot fill its fields. Instead, show the signed-in player's Pup
 // Account details ready to copy into Ko-fi's Display name / message fields,
 // so a donation can be matched to their account.
 const {account,checked}=usePupAccount();
 const [includeAccount,setIncludeAccount]=useState(true);
 const [copied,setCopied]=useState("");
 const displayName=account?.displayName?.trim()||account?.username||"";
 const message=account?.username?"Pup Account: "+account.username:"";
 const copy=async(label,value)=>{
  try{await navigator.clipboard.writeText(value);setCopied(label);}
  catch{setCopied("");}
 };
 const prefillField=(label,value)=>value?<label className="donate-prefill-field"><span>{label}</span><input readOnly value={value} onFocus={event=>event.target.select()}/><button type="button" onClick={()=>copy(label,value)}>Copy</button></label>:null;
 return <div className="landing donate-page"><section className="portal-card donate-card"><p className="eyebrow"><i className="fas fa-heart" aria-hidden="true"/> SUPPORT THE GAME</p><h1>Donate to Puppy Clicker</h1><p>Enjoying Puppy Clicker? Your voluntary support helps Harley's Studios maintain and improve the game. Donations are optional and do not grant in-game items, currency, or gameplay advantages.</p>{checked&&account?<div className="donate-prefill"><label className="donate-prefill-toggle"><input type="checkbox" checked={includeAccount} onChange={event=>setIncludeAccount(event.target.checked)}/> Include my Pup Account info</label>{includeAccount?<><p>Ko-fi's form can't be prefilled from here, so copy these into its Display name and Your message fields:</p>{prefillField("Display name",displayName)}{prefillField("Your message",message)}{copied?<p role="status">Copied {copied}.</p>:null}</>:null}</div>:checked?<p className="donate-prefill"><a href="/account">Sign in to your Pup Account</a> and this page will show your account details ready to copy into Ko-fi's form.</p>:null}<KofiStoreSection account={account} checked={checked}/><p className="donate-guidance">Choose a one-time or monthly amount in the Ko-fi form below — any amount helps, and donating is always optional. The Ko-fi page name is <strong>HARLEY-THE-GAMER</strong>, Harley's Studios' Ko-fi page.</p><p className="donate-fallback">Checkout not loading below? <a href="https://ko-fi.com/harleytg_#checkoutModal" target="_blank" rel="noopener noreferrer">Open the Ko-fi checkout <i className="fas fa-arrow-up-right-from-square" aria-hidden="true"/></a></p><div className="donate-frame-wrap"><iframe className="donate-frame" title="Donate to Puppy Clicker on Ko-fi" src="https://ko-fi.com/harleytg_/?hidefeed=true&widget=true&embed=true&preview=true" loading="lazy" allow="payment *" referrerPolicy="strict-origin-when-cross-origin"/></div></section></div>;
}
