import {normalizePupFriendCode,isValidPupFriendCode} from '../native/src/components/pupFriendCode.js';
// Invite links come in two styles: v1 is the player's friend code
// (PUP-XXXX-XXXX-XXXX), v2 is their public username. Both are accepted
// everywhere; the server verifies the inviter actually exists and is active.
const USERNAME_PATTERN=/^[A-Za-z0-9_-]{3,20}$/;
export function isInviteUsername(value){
 return typeof value==='string'&&USERNAME_PATTERN.test(value.trim());
}
export function readInviteCode(search=globalThis.location?.search||''){
 const raw=new URLSearchParams(search).get('invite');
 if(typeof raw!=='string')return null;
 const code=normalizePupFriendCode(raw);
 if(isValidPupFriendCode(code))return code;
 const name=raw.trim();
 return isInviteUsername(name)?name:null;
}
export function friendInviteUrl(value){
 if(typeof value!=='string')return '';
 const code=normalizePupFriendCode(value);
 const ref=isValidPupFriendCode(code)?code:(isInviteUsername(value)?value.trim():'');
 if(!ref)return '';
 const url=new URL('/account','https://puppy-clicker.vercel.app');
 url.searchParams.set('mode','register');url.searchParams.set('invite',ref);return url.toString();
}
