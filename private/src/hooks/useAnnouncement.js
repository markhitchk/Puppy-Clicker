import {useEffect,useState} from 'react';
import {client} from '../lib/supabase.js';
import {normalizeAnnouncement} from '../../supabase/functions/_shared/announcement.js';
export {normalizeAnnouncement};
// Reusable in-game announcement set from the admin portal
// (public.pup_announcement). Returns null when nothing is live.
export default function useAnnouncement(){
 const [announcement,setAnnouncement]=useState(null);
 useEffect(()=>{
  if(typeof window==='undefined')return undefined;
  let alive=true,sequence=0;
  const refresh=async()=>{const id=++sequence;try{const {data,error}=await client.rpc('pup_announcement_public');if(alive&&id===sequence)setAnnouncement(error?null:normalizeAnnouncement(data));}catch{if(alive&&id===sequence)setAnnouncement(null);}};
  void refresh();const timer=setInterval(refresh,60000);window.addEventListener('focus',refresh);
  return()=>{alive=false;clearInterval(timer);window.removeEventListener('focus',refresh);};
 },[]);
 return announcement;
}
