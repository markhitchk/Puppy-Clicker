// React Native variant of the Supabase auth storage, selected by Metro's
// platform resolution (see authStoragePlatform.js for the web variant).
//
// Why this exists: the browser vault in authStorage.js keeps its AES-GCM
// key in IndexedDB and ciphertext in localStorage, with an in-memory Map
// as the fail-closed fallback. React Native has none of those backing
// APIs, so in the app every session fell back to memory and died on cold
// start — players had to sign in again on every launch. This variant runs
// the same factory (same AES-GCM scheme, same "puppy-auth-aesgcm-v1:"
// ciphertext format, same fail-closed rule) with native pieces injected:
//
// - storage: AsyncStorage (the app's established persistence package —
//   mobile/platform.js uses it for the legacy client's session too). The
//   factory awaits storage calls, so its async interface fits directly.
// - keyProvider: a raw 32-byte vault key generated once with expo-crypto
//   randomness and kept in AsyncStorage under its own key — the native
//   analogue of the web vault's IndexedDB-held key. (AsyncStorage is
//   app-sandboxed on Android; the key never leaves the device.)
// - cryptoApi: WebCrypto-shaped shim. getRandomValues comes from
//   expo-crypto (the same source mobile/platform.js shims in for PKCE);
//   subtle.encrypt/decrypt come from the pure-JS AES-256-GCM in
//   authAesGcm.js, cross-checked byte for byte against WebCrypto in
//   tests/authStorage-native-crypto.test.js.
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import {createEncryptedAuthStorage} from "./authStorage.js";
import {aesGcmEncrypt,aesGcmDecrypt} from "./authAesGcm.js";

const VAULT_KEY_STORAGE_KEY="puppy-clicker-auth-vault-key-v1";

const toHex=bytes=>Array.from(bytes,byte=>byte.toString(16).padStart(2,"0")).join("");
const fromHex=hex=>{
 const out=new Uint8Array(hex.length/2);
 for(let i=0;i<out.length;i++)out[i]=parseInt(hex.slice(i*2,i*2+2),16);
 return out;
};

async function getNativeVaultKey(){
 const stored=await AsyncStorage.getItem(VAULT_KEY_STORAGE_KEY);
 if(stored&&/^[0-9a-f]{64}$/.test(stored))return fromHex(stored);
 const fresh=Crypto.getRandomValues(new Uint8Array(32));
 await AsyncStorage.setItem(VAULT_KEY_STORAGE_KEY,toHex(fresh));
 return fresh;
}

const nativeCryptoApi={
 getRandomValues:array=>Crypto.getRandomValues(array),
 subtle:{
  encrypt:(params,key,data)=>aesGcmEncrypt(key,params.iv,data,params.additionalData),
  decrypt:(params,key,data)=>aesGcmDecrypt(key,params.iv,data,params.additionalData),
 },
};

export const authStorage=createEncryptedAuthStorage({
 storage:AsyncStorage,
 cryptoApi:nativeCryptoApi,
 keyProvider:getNativeVaultKey,
});
