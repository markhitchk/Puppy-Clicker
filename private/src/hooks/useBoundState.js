import {useEffect,useState} from 'react';
import {NativeModules,Platform} from 'react-native';
import {pupWebApi} from '../lib/pupWebApi.js';

// Per-account Ko-fi bound/tradeable copy state for labelling.
// Web fetches the ledger-backed state from /api/gifts (puppies+accessories).
// Native has no web JWT, so it reads puppy copies from the pup-exchange
// profile snapshot (snapshot().copies) through the signed native bridge —
// the same payload PuppyExchangeScreen uses. That call must stay behind the
// Exchange screen's gate (verified account + legal accepted), so native
// callers opt in with useBoundState(true) only once that gate passes;
// without it native stays empty and labels simply do not render rather
// than guessing. Accessories come from snapshot().accessoryCopies.
// Failure also renders no bound label — server enforcement never depends
// on this hook.
const KEY=process.env.EXPO_PUBLIC_PUPPY_SUPABASE_KEY||
 'sb_publishable_id7zKwH7BPmmohc7T3RZmA_DTjMaFVU';
// Same gate PuppyExchangeScreen uses before signed bridge calls.
export const nativeBoundEnabled=account=>
 account?.status==='VERIFIED'&&account?.legalAccepted===true;
export function useBoundState(nativeEnabled=false){
 const [boundState,setBoundState]=useState({puppies:{},accessories:{}});
 useEffect(()=>{
  let alive=true;
  if(Platform.OS==='web'){
   pupWebApi({action:'bound-state'}).then(data=>{
    if(alive&&data?.boundState)setBoundState({
     puppies:data.boundState.puppies||{},
     accessories:data.boundState.accessories||{},
    });
   }).catch(()=>{});
  }else if(nativeEnabled){
   const bridge=NativeModules.PuppyBetaAccount;
   if(bridge?.exchangeAction){
    Promise.resolve(bridge.exchangeAction(
     JSON.stringify({operation:'profile'}),KEY))
     .then(result=>{
      const parsed=JSON.parse(result?.json||'null');
      if(alive&&parsed&&typeof parsed==='object')
       setBoundState({puppies:parsed.copies||{},
        accessories:parsed.accessoryCopies||{}});
     }).catch(()=>{});
   }
  }
  return ()=>{alive=false;};
 },[nativeEnabled]);
 return boundState;
}
