import React,{useEffect,useMemo,useState} from "react";
import privacyMarkdown from "../legal/privacy-policy.md?raw";
import termsMarkdown from "../legal/terms-of-use.md?raw";
import {LEGAL_DOCS,parseLegalMarkdown,safeLegalHref} from "../lib/legalMarkdown.js";
import {useLanguage} from "../components/LanguagePicker.jsx";
import {copyText} from "../qol/qol.js";

// Plain-language paraphrases of the documents below. Summary only:
// no new rules, rights or promises beyond the legal text itself.
const SUMMARIES={
 privacy:[
  "We handle account, game, security and website-activity information to run Puppy Clicker, protect accounts, and answer support and privacy requests.",
  "Leaderboard participation is opt-in. Community chat is screened and is not end-to-end encrypted.",
  "Website activity records are kept for a limited time — the policy below gives the periods — and you can use the Privacy Center to exercise your privacy rights.",
  "Asking for erasure starts a reviewed process; it does not delete your account automatically, and some records may be kept where the law allows or requires it. Deleting your Paw ID removes your account and its linked cloud progress for Pup Clinker and Puppy Clicker. It does not delete saves stored only on your device, or separate Kitty Tap progress."],
 terms:[
  "Keep your Paw ID sign-in details secure. One Paw ID works across Pup Clinker, Puppy Clicker and Kitty Tap — each game keeps its own progress.",
  "Play fair: PupEye protects the game economy, and suspicious transactions may be rejected.",
  "Chat is screened and is not end-to-end encrypted. Be kind, and do not share personal information — yours or anyone else's.",
  "If you are below the age where you can consent to online services where you live, a parent or guardian must agree and supervise.",
  "Donations are voluntary and grant no items, currency or advantages. Treats are virtual, with no cash value and no real-money prizes.",
  "Use the Privacy Center for data requests. Erasure is reviewed and does not instantly delete your account. Deleting your Paw ID removes your account and its linked cloud progress for Pup Clinker and Puppy Clicker. It does not delete saves stored only on your device, or separate Kitty Tap progress."]
};
const EFFECTIVE_DATE={privacy:"Effective December 28, 2026 · Version 3",terms:"Effective December 6, 2026 · Version 2"};
const WHAT_CHANGED={
 privacy:"What changed in Version 3: plainly discloses the staff sign-in log, network-check and advertising providers, adds legal bases and retention periods, and documents the new data export, what-we-hold summary and reviewed erasure tools in the Privacy Center.",
 terms:"What changed in Version 2: added age eligibility, expanded the community chat rules, and added donations and virtual currency."};

// No raw HTML injection. Markdown source text is always rendered through React escaping.
function Inline({value}){
 const source=String(value||"");
 const parts=[];let cursor=0;
 const token=/\[([^\]\n]{1,180})\]\(([^)\n]{1,500})\)|\*\*([^*\n]+)\*\*|`([^`\n]+)`|\*([^*\n]+)\*/g;
 let match;
 while((match=token.exec(source))){
  if(match.index>cursor)parts.push(source.slice(cursor,match.index));
  if(match[1]!==undefined){
   const href=safeLegalHref(match[2]);
   parts.push(href?<a key={match.index} className="pup-link-button legal-inline-button" href={href} rel={href.startsWith("https://")?"noopener noreferrer":undefined} target={href.startsWith("https://")?"_blank":undefined}>{match[1]}</a>:match[1]);
  }else if(match[3]!==undefined)parts.push(<strong key={match.index}>{match[3]}</strong>);
  else if(match[4]!==undefined)parts.push(<code key={match.index}>{match[4]}</code>);
  else parts.push(<em key={match.index}>{match[5]}</em>);
  cursor=token.lastIndex;
 }
 if(cursor<source.length)parts.push(source.slice(cursor));
 return <>{parts}</>;
}
function RenderBlock({block,copied,onCopyLink}){
 if(block.kind==="heading"){
  const content=<Inline value={block.title}/>;
  if(block.level===1)return <h1 id={block.id}>{content}</h1>;
  const copyButton=<button type="button" className="legal-copy-link"
   aria-label={"Copy link to section: "+block.title}
   onClick={()=>onCopyLink(block)}>{copied===block.id?"Link copied":copied==="fallback-"+block.id?"Link in address bar":<><i className="fas fa-link" aria-hidden="true"/> Copy link</>}</button>;
  if(block.level===2)return <h2 id={block.id}>{content} {copyButton}</h2>;
  if(block.level===3)return <h3 id={block.id}>{content} {copyButton}</h3>;
  return <h4 id={block.id}>{content} {copyButton}</h4>;
 }
 if(block.kind==="quote")return <blockquote><Inline value={block.text}/></blockquote>;
 if(block.kind==="rule")return <hr/>;
 if(block.kind==="code")return <pre><code>{block.text}</code></pre>;
 if(block.kind==="list"||block.kind==="ordered"){
  const Tag=block.kind==="ordered"?"ol":"ul";
  return <Tag>{block.items.map((text,i)=><li key={i}><Inline value={text}/></li>)}</Tag>;
 }
 return <p><Inline value={block.text}/></p>;
}
export default function LegalReader({type="privacy"}){
 const {t:tr}=useLanguage();
 const kind=Object.hasOwn(LEGAL_DOCS,type)?type:"privacy";
 const doc=LEGAL_DOCS[kind];
 const [contentsOpen,setContentsOpen]=useState(false);
 const [readProgress,setReadProgress]=useState(0);
 useEffect(()=>{
  const update=()=>{
   const el=document.documentElement;
   const max=el.scrollHeight-el.clientHeight;
   setReadProgress(max>0?Math.min(100,Math.max(0,Math.round(el.scrollTop/max*100))):0);
  };
  update();
  window.addEventListener("scroll",update,{passive:true});
  window.addEventListener("resize",update);
  return()=>{window.removeEventListener("scroll",update);window.removeEventListener("resize",update);};
 },[kind]);
 const [copied,setCopied]=useState("");
 const copySectionLink=async block=>{
  const url=window.location.origin+window.location.pathname+"#"+block.id;
  if(await copyText(url))setCopied(block.id);
  else{window.location.hash=block.id;setCopied("fallback-"+block.id);}
 };
 const parsed=useMemo(()=>parseLegalMarkdown(kind==="terms"?termsMarkdown:privacyMarkdown),[kind]);
 return <div className="legal-shell" id="legal-top">
  <div className="legal-reading-progress" role="progressbar" aria-label="Reading progress"
   aria-valuemin={0} aria-valuemax={100} aria-valuenow={readProgress}>
   <span style={{width:readProgress+"%"}}/>
  </div>
  <div className="legal-hero"><p className="eyebrow"><i className="fas fa-paw" aria-hidden="true"/> PUPPY CLICKER · LEGAL</p><p className="legal-hero-title">{tr("legalTitle")}</p>
   <p>{tr("legalIntro")}</p>
   <nav aria-label="Legal documents" className="legal-tabs">
    <a className="pup-link-button" href="/legal/privacy" aria-current={kind==="privacy"?"page":undefined}><i className="fas fa-lock" aria-hidden="true"/> {tr("privacy")}</a>
    <a className="pup-link-button" href="/legal/terms" aria-current={kind==="terms"?"page":undefined}><i className="fas fa-scroll" aria-hidden="true"/> {tr("terms")}</a>
    <a className="pup-link-button" href="/privacy">{tr("websitePrivacy")}</a>
   </nav>
  </div>
  <div className="legal-layout">
    <aside className="legal-contents" aria-label="Document contents">
     <button className="legal-contents-toggle" aria-expanded={contentsOpen} onClick={()=>setContentsOpen(v=>!v)}>{tr("contents")} <span aria-hidden="true">{contentsOpen?"−":"+"}</span></button>
     <nav className={contentsOpen?"is-open":""} aria-label="On this page">
      {parsed.headings.filter(h=>h.level>1).map(h=><a key={h.id} className="pup-link-button" href={"#"+h.id} onClick={()=>setContentsOpen(false)}>{h.title}</a>)}
     </nav>
    </aside>
    <article className="legal-article" aria-label={doc.title}>
     <p className="legal-language">{tr("documentLanguage")}</p>
     <nav className="legal-jump-chips" aria-label="Jump to a section">
      {parsed.headings.filter(h=>h.level===2).map(h=><a key={h.id} className="pup-link-button" href={"#"+h.id}>{h.title}</a>)}
     </nav>
     {parsed.blocks.map((block,i)=><React.Fragment key={block.id||i}>
      <RenderBlock block={block} copied={copied} onCopyLink={copySectionLink}/>
      {block.kind==="heading"&&block.level===1?<section className="legal-summary" aria-labelledby="legal-summary-title">
       <h2 id="legal-summary-title">The short version</h2>
       <p className="legal-summary-date">{EFFECTIVE_DATE[kind]}</p>
       <p className="legal-summary-changed">{WHAT_CHANGED[kind]}</p>
       <ul>{SUMMARIES[kind].map(line=><li key={line}>{line}</li>)}</ul>
       <p>This summary is here to help you read the document below; it does not replace it.</p>
      </section>:null}
     </React.Fragment>)}
     <footer className="legal-document-footer">
      <span className="legal-document-brand"><i className="fas fa-paw" aria-hidden="true"/> Puppy Clicker · Harley's Studios</span>
      <nav aria-label="Document actions" className="legal-document-actions">
       <a className="pup-link-button" href={kind==="terms"?"/legal/privacy":"/legal/terms"}>{kind==="terms"?tr("privacy"):tr("terms")}</a>
       <a className="pup-link-button" href="/account/privacy">Privacy Center</a>
       <a className="pup-link-button" href="#legal-top"><i className="fas fa-arrow-up" aria-hidden="true"/> Back to top</a>
       <button className="pup-link-button is-primary" type="button" onClick={()=>window.print()}>{tr("print")}</button>
      </nav>
     </footer>
    </article>
   </div>
 </div>;
}
