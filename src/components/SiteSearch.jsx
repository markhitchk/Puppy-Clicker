import React,{useEffect,useMemo,useRef,useState} from "react";
import roster from "../data/roster.js";
import {QOL_KEYS,SITE_PAGES,puppySearchEntries,readJson,rememberRecent,searchEntries} from "../qol/qol.js";

const ENTRIES=[...SITE_PAGES,...puppySearchEntries(roster)];
const isTyping=el=>el&&(el.isContentEditable||/INPUT|TEXTAREA|SELECT/.test(el.tagName));
export default function SiteSearch(){
 const [open,setOpen]=useState(false),[query,setQuery]=useState(""),[active,setActive]=useState(0);
 const inputRef=useRef(null),triggerRef=useRef(null),dialogRef=useRef(null);
 const recent=useMemo(()=>open?readJson(QOL_KEYS.recentSearches,[]):[],[open]);
 const results=useMemo(()=>{
  if(query.trim())return searchEntries(ENTRIES,query,12);
  const recentEntries=recent.map(href=>ENTRIES.find(e=>e.href===href)).filter(Boolean);
  return [...recentEntries,...SITE_PAGES.filter(p=>!recent.includes(p.href))].slice(0,10);
 },[query,recent]);
 useEffect(()=>{
  const onKey=event=>{
   if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="k"&&!isTyping(event.target)){
    event.preventDefault();triggerRef.current=null;setOpen(true);
   }
  };
  const onOpen=event=>{triggerRef.current=event.detail?.returnFocus||null;setOpen(true);};
  window.addEventListener("keydown",onKey);
  window.addEventListener("puppy-open-site-search",onOpen);
  return()=>{window.removeEventListener("keydown",onKey);window.removeEventListener("puppy-open-site-search",onOpen);};
 },[]);
 useEffect(()=>{
  if(!open)return;
  setActive(0);
  const dialog=dialogRef.current;
  if(dialog&&!dialog.open)dialog.showModal();
  inputRef.current?.focus();
  return()=>{if(dialog?.open)dialog.close();triggerRef.current?.focus?.({preventScroll:true});};
 },[open]);
 const close=()=>{setOpen(false);setQuery("");};
 const go=entry=>{
  if(!entry)return;
  rememberRecent(QOL_KEYS.recentSearches,entry.href,8);
  window.location.assign(entry.href);
 };
 // Dialog only: the Search entry lives at the top of the Menu (drawer on
 // narrow screens, More list on desktop) and opens this via the
 // puppy-open-site-search event; Ctrl/Cmd+K works from anywhere.
 return <>
  {open?<dialog ref={dialogRef} className="site-search-dialog" aria-label="Search Puppy Clicker"
   onCancel={event=>{event.preventDefault();close();}}
   onClick={event=>{if(event.target===event.currentTarget)close();}}>
   <div className="site-search-box" role="search">
    <label htmlFor="site-search-input">Search puppies, pages, settings and help</label>
    <input id="site-search-input" ref={inputRef} type="search" value={query} autoComplete="off"
     placeholder="Try Frost, rewards, winter snow…" role="combobox" aria-expanded="true"
     aria-controls="site-search-results" aria-activedescendant={results[active]?"site-search-"+active:undefined}
     onChange={event=>{setQuery(event.target.value);setActive(0);}}
     onKeyDown={event=>{
      if(event.key==="ArrowDown"){event.preventDefault();setActive(a=>Math.min(a+1,results.length-1));}
      else if(event.key==="ArrowUp"){event.preventDefault();setActive(a=>Math.max(a-1,0));}
      else if(event.key==="Enter"){event.preventDefault();go(results[active]);}
      else if(event.key==="Escape"){event.preventDefault();close();}
     }}/>
    {!query.trim()&&recent.length?<p className="site-search-hint">Recent first</p>:null}
    <ul id="site-search-results" className="site-search-results" role="listbox" aria-label="Search results">
     {results.map((entry,i)=><li key={entry.href+entry.title} id={"site-search-"+i} role="option" aria-selected={i===active}>
      <a href={entry.href} className={i===active?"is-active":""} onMouseEnter={()=>setActive(i)}
       onClick={event=>{event.preventDefault();go(entry);}}>
       <strong>{entry.title}</strong><span>{entry.kind} · {entry.subtitle}</span></a></li>)}
    </ul>
    {!results.length?<p role="status">No matches. Try a puppy name, Rewards, Settings, or Recovery.</p>:null}
    <button type="button" className="site-search-close" onClick={close}>Close search</button>
   </div>
  </dialog>:null}
 </>;
}
