import React from 'react';
import {NativeModules} from 'react-native';
import PuppyStartupScreen from './PuppyStartupScreen.jsx';
import {publicStartupIssue} from './startupErrors.js';

// React render failures are recoverable only by remounting the UI. This boundary
// must not touch encrypted saves, reset identities or upload diagnostics.
export default class PuppyErrorBoundary extends React.Component {
 constructor(props){super(props);this.state={failed:false,retryIndex:0};}
 static getDerivedStateFromError(){return {failed:true};}
 componentDidCatch(error){
  // Always log the real error so a console screenshot can identify it;
  // the player-facing screen stays plain-language (PUPPY-CRASH-902).
  console.error("PUPPY-CRASH-902",error?.stack||String(error));
  // Stale-chunk failures after a deploy recover with one fresh reload.
  const message=String(error?.message||error||"");
  if(typeof window!=="undefined"&&/dynamically imported module|Loading chunk|Importing a module script failed/i.test(message)){
   try{
    if(!sessionStorage.getItem("puppy-chunk-reload")){
     sessionStorage.setItem("puppy-chunk-reload","1");
     window.location.reload();
     return;
    }
   }catch{}
  }
  // A safe local marker, not a stack trace, is best effort; never block UI.
  try{Promise.resolve(NativeModules.PuppyBetaAccount?.recordStartupCrash?.('PUPPY-CRASH-902')).catch(()=>{});}catch{}
 }
 retry=()=>{
  // A second failure after a remount means remounting cannot fix it
  // (stale chunks / wedged state): reload the page once instead.
  if(this.state.retryIndex>=1&&typeof window!=="undefined"){
   window.location.reload();
   return;
  }
  // Do not wipe PupEye sessions or local settings on errors.
  // Clear only the operational crash marker after an explicit retry.
  try{
   Promise.resolve(NativeModules.PuppyBetaAccount?.clearStartupCrash?.())
    .catch(()=>{})
    .finally(()=>this.setState(s=>({failed:false,retryIndex:s.retryIndex+1})));
  }catch{this.setState(s=>({failed:false,retryIndex:s.retryIndex+1}));}
 };
 render(){
  if(this.state.failed)return <PuppyStartupScreen phase="crash" issue={publicStartupIssue('PUPPY-CRASH-902')} retry={this.retry}/>;
  return <React.Fragment key={this.state.retryIndex}>{this.props.children}</React.Fragment>;
 }
}
