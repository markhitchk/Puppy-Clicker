import {useEffect,useState} from 'react';
import {Platform} from 'react-native';
import {client} from '../lib/supabase.js';
export function usePuppyRarity(){
 const [catalog,setCatalog]=useState({rows:[],loading:true,error:false});
 useEffect(()=>{
  let alive=true, request=0;
  async function refresh(){
   const current=++request;
   try{
    const {data,error}=await client.rpc('pup_rarity_public');
    if(error||!Array.isArray(data))throw Error('Catalog unavailable');
    if(alive&&request===current)setCatalog({rows:data,loading:false,error:false});
   }catch{if(alive&&request===current)setCatalog({rows:[],loading:false,error:true});}
  }
  void refresh();
  // Window focus is a browser-only signal. Guarded exactly like the phase-4
  // matchMedia guard so native never touches window listeners; web behavior
  // is unchanged.
  const webFocus=Platform.OS==='web'&&typeof window!=='undefined'&&typeof window.addEventListener==='function';
  if(webFocus)window.addEventListener('focus',refresh);
  return ()=>{alive=false;if(webFocus)window.removeEventListener('focus',refresh);};
 },[]);
 return catalog;
}
