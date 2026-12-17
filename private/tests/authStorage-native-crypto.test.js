import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {aesGcmEncrypt,aesGcmDecrypt} from "../src/account/authAesGcm.js";
import {createEncryptedAuthStorage,AUTH_STORAGE_PREFIX} from "../src/account/authStorage.js";

// The React Native auth storage (src/account/authStoragePlatform.native.js) runs
// the same encrypted-storage factory as the web vault, but its
// subtle.encrypt/decrypt are the pure-JS AES-256-GCM in src/account/authAesGcm.js
// (Hermes has no WebCrypto AES-GCM). These tests pin that implementation
// to WebCrypto byte for byte, in both directions, so a native ciphertext
// is indistinguishable from a web one.
const rnd=n=>webcrypto.getRandomValues(new Uint8Array(n));
const importKey=key=>webcrypto.subtle.importKey("raw",key,{name:"AES-GCM"},false,["encrypt","decrypt"]);

test("pure-JS AES-256-GCM matches WebCrypto byte for byte in both directions",async()=>{
 for(let iter=0;iter<60;iter++){
  const key=rnd(32),iv=rnd(12);
  const plain=rnd([0,1,15,16,17,47,64,200][iter%8]);
  const aad=rnd([0,13,29][iter%3]);
  const params=aad.length?{name:"AES-GCM",iv,additionalData:aad}:{name:"AES-GCM",iv};
  const ck=await importKey(key);
  const mine=aesGcmEncrypt(key,iv,plain,aad.length?aad:undefined);
  const theirs=new Uint8Array(await webcrypto.subtle.encrypt(params,ck,plain));
  assert.deepEqual(mine,theirs);
  assert.deepEqual(new Uint8Array(await webcrypto.subtle.decrypt(params,ck,mine)),plain);
  assert.deepEqual(aesGcmDecrypt(key,iv,theirs,aad.length?aad:undefined),plain);
 }
});

test("pure-JS AES-256-GCM rejects tampered ciphertext and wrong keys",async()=>{
 const key=rnd(32),iv=rnd(12),plain=rnd(40);
 const sealed=aesGcmEncrypt(key,iv,plain,new TextEncoder().encode("sb-test-auth-token"));
 const tampered=Uint8Array.from(sealed);tampered[3]^=1;
 assert.throws(()=>aesGcmDecrypt(key,iv,tampered,new TextEncoder().encode("sb-test-auth-token")),/AES_GCM_AUTH_FAILED/);
 assert.throws(()=>aesGcmDecrypt(rnd(32),iv,sealed,new TextEncoder().encode("sb-test-auth-token")),/AES_GCM_AUTH_FAILED/);
 // The storage key is the GCM additional data: a ciphertext written for
 // one key must not authenticate under another, same as the web vault.
 assert.throws(()=>aesGcmDecrypt(key,iv,sealed,new TextEncoder().encode("sb-other-token")),/AES_GCM_AUTH_FAILED/);
});

test("the storage factory runs end to end on async storage + the native crypto shim",async()=>{
 // Mirrors src/account/authStoragePlatform.native.js's injected pieces with an
 // in-memory async store standing in for AsyncStorage: sessions must
 // persist as ciphertext and survive a fresh adapter instance (the cold
 // start that used to sign Android players out).
 const box=new Map();
 const asyncStorage={
  getItem:async k=>box.get(k)??null,
  setItem:async(k,v)=>{box.set(k,String(v));},
  removeItem:async k=>{box.delete(k);},
 };
 const vaultKey=rnd(32);
 const cryptoApi={
  getRandomValues:array=>webcrypto.getRandomValues(array),
  subtle:{
   encrypt:(params,key,data)=>aesGcmEncrypt(key,params.iv,data,params.additionalData),
   decrypt:(params,key,data)=>aesGcmDecrypt(key,params.iv,data,params.additionalData),
  },
 };
 const make=()=>createEncryptedAuthStorage({storage:asyncStorage,cryptoApi,keyProvider:async()=>vaultKey});
 const secret='{"access_token":"NATIVE_ACCESS","refresh_token":"NATIVE_REFRESH"}';
 await make().setItem("sb-test-auth-token",secret);
 const written=box.get("sb-test-auth-token");
 assert.ok(written.startsWith(AUTH_STORAGE_PREFIX));
 assert.ok(!written.includes("NATIVE_ACCESS"));
 assert.equal(await make().getItem("sb-test-auth-token"),secret);
 await make().removeItem("sb-test-auth-token");
 assert.equal(await make().getItem("sb-test-auth-token"),null);
});
