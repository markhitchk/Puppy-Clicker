// Pure-JS AES-256-GCM, written for the React Native auth-storage variant
// (src/account/authStoragePlatform.native.js). Hermes has no WebCrypto
// `subtle.encrypt/decrypt` and expo-crypto only offers digests and random
// bytes, so the AES-GCM the encrypted auth storage factory expects has to
// come from somewhere: this module implements FIPS-197 AES-256 (encryption
// direction only — GCM's CTR mode uses it for both directions) and
// SP 800-38D GCM with 12-byte IVs and full 16-byte tags, which is exactly
// the shape src/account/authStorage.js uses on the web (AES-GCM, random 12-byte
// IV, the storage key as additional data). It has no imports so the test
// suite can cross-check it against Node's WebCrypto byte for byte
// (tests/authStorage-native-crypto.test.js).
//
// Key handling mirrors the web vault's contract: keys are raw 32 bytes,
// never exported anywhere else, and decryption throws on any tag mismatch
// instead of returning unauthenticated plaintext.

// GF(2^8) arithmetic for the S-box, computed (not tabulated) so there is
// no 256-entry table to mistype; the cross-check test proves it against
// WebCrypto.
const GF_EXP=new Uint8Array(512),GF_LOG=new Uint8Array(256);
{
 let x=1;
 for(let i=0;i<255;i++){GF_EXP[i]=x;GF_LOG[x]=i;x^=((x<<1)&0xff)^(x&0x80?0x1b:0);}
 for(let i=255;i<512;i++)GF_EXP[i]=GF_EXP[i-255];
}
const gfInv=x=>x===0?0:GF_EXP[255-GF_LOG[x]];
const rotl8=(x,n)=>((x<<n)|(x>>(8-n)))&0xff;
const SBOX=new Uint8Array(256);
for(let i=0;i<256;i++){const inv=gfInv(i);SBOX[i]=inv^rotl8(inv,1)^rotl8(inv,2)^rotl8(inv,3)^rotl8(inv,4)^0x63;}

const xtime=x=>((x<<1)&0xff)^(x&0x80?0x1b:0);

function expandKey(key){
 // AES-256: Nk=8, Nr=14 -> 60 words / 240 bytes of round key material.
 const w=new Uint8Array(240);
 w.set(key.subarray(0,32));
 const rcon=[1,2,4,8,16,32,64];
 for(let i=8;i<60;i++){
  let a=w[(i-1)*4],b=w[(i-1)*4+1],c=w[(i-1)*4+2],d=w[(i-1)*4+3];
  if(i%8===0){const t=SBOX[b]^rcon[i/8-1];b=SBOX[c];c=SBOX[d];d=SBOX[a];a=t;}
  else if(i%4===0){a=SBOX[a];b=SBOX[b];c=SBOX[c];d=SBOX[d];}
  w[i*4]=w[(i-8)*4]^a;w[i*4+1]=w[(i-8)*4+1]^b;w[i*4+2]=w[(i-8)*4+2]^c;w[i*4+3]=w[(i-8)*4+3]^d;
 }
 return w;
}

function encryptBlock(roundKeys,block){
 const s=Uint8Array.from(block);
 const addRoundKey=round=>{for(let i=0;i<16;i++)s[i]^=roundKeys[round*16+i];};
 addRoundKey(0);
 for(let round=1;round<=14;round++){
  for(let i=0;i<16;i++)s[i]=SBOX[s[i]];
  // ShiftRows: state index is r+4c (column-major, as in FIPS-197).
  const t=Uint8Array.from(s);
  for(let r=1;r<4;r++)for(let c=0;c<4;c++)s[r+4*c]=t[r+4*((c+r)%4)];
  if(round<14){
   for(let c=0;c<4;c++){
    const a0=s[4*c],a1=s[4*c+1],a2=s[4*c+2],a3=s[4*c+3];
    const x0=xtime(a0),x1=xtime(a1),x2=xtime(a2),x3=xtime(a3);
    s[4*c]=x0^(x1^a1)^a2^a3;
    s[4*c+1]=a0^x1^(x2^a2)^a3;
    s[4*c+2]=a0^a1^x2^(x3^a3);
    s[4*c+3]=(x0^a0)^a1^a2^x3;
   }
  }
  addRoundKey(round);
 }
 return s;
}

// GF(2^128) multiplication, SP 800-38D Algorithm 1 (bit-reflected).
function gf128Multiply(x,h){
 const z=new Uint8Array(16);
 const v=Uint8Array.from(h);
 for(let i=0;i<128;i++){
  if((x[i>>3]>>(7-(i&7)))&1)for(let j=0;j<16;j++)z[j]^=v[j];
  const lsb=v[15]&1;
  for(let j=15;j>0;j--)v[j]=(v[j]>>1)|((v[j-1]&1)<<7);
  v[0]>>=1;
  if(lsb)v[0]^=0xe1;
 }
 return z;
}

function ghash(h,data){
 // data length is always a multiple of 16 here (callers pad).
 let y=new Uint8Array(16);
 for(let offset=0;offset<data.length;offset+=16){
  for(let j=0;j<16;j++)y[j]^=data[offset+j];
  y=gf128Multiply(y,h);
 }
 return y;
}

const pad16=bytes=>{
 if(bytes.length%16===0)return bytes;
 const out=new Uint8Array(Math.ceil(bytes.length/16)*16);
 out.set(bytes);
 return out;
};

function inc32(block){
 const out=Uint8Array.from(block);
 let n=((out[12]<<24)|(out[13]<<16)|(out[14]<<8)|out[15])>>>0;
 n=(n+1)>>>0;
 out[12]=(n>>>24)&0xff;out[13]=(n>>>16)&0xff;out[14]=(n>>>8)&0xff;out[15]=n&0xff;
 return out;
}

function gctr(roundKeys,initialCounter,data){
 const out=new Uint8Array(data.length);
 let counter=initialCounter;
 for(let offset=0;offset<data.length;offset+=16){
  counter=inc32(counter);
  const keystream=encryptBlock(roundKeys,counter);
  const n=Math.min(16,data.length-offset);
  for(let j=0;j<n;j++)out[offset+j]=data[offset+j]^keystream[j];
 }
 return out;
}

function gcmTag(roundKeys,h,j0,aad,ciphertext){
 const lengths=new Uint8Array(16);
 const writeBits=(offset,bytes)=>{const bits=bytes*8;for(let i=0;i<8;i++)lengths[offset+7-i]=(Math.floor(bits/Math.pow(2,8*i)))&0xff;};
 writeBits(0,aad.length);writeBits(8,ciphertext.length);
 const hashed=ghash(h,concatBytes([pad16(aad),pad16(ciphertext),lengths]));
 const ej0=encryptBlock(roundKeys,j0);
 const tag=new Uint8Array(16);
 for(let j=0;j<16;j++)tag[j]=hashed[j]^ej0[j];
 return tag;
}

function concatBytes(parts){
 const out=new Uint8Array(parts.reduce((sum,p)=>sum+p.length,0));
 let offset=0;
 for(const part of parts){out.set(part,offset);offset+=part.length;}
 return out;
}

const asBytes=value=>value instanceof Uint8Array?value:new Uint8Array(value);

function gcmSetup(key,iv){
 if(key.length!==32)throw Error("AES_GCM_KEY_INVALID");
 if(iv.length!==12)throw Error("AES_GCM_IV_INVALID");
 const roundKeys=expandKey(key);
 const h=encryptBlock(roundKeys,new Uint8Array(16));
 const j0=new Uint8Array(16);
 j0.set(iv);j0[15]=1;
 return {roundKeys,h,j0};
}

// Returns ciphertext||tag, the same layout WebCrypto's subtle.encrypt
// produces for AES-GCM.
export function aesGcmEncrypt(keyBytes,ivBytes,plaintextBytes,additionalData){
 const key=asBytes(keyBytes),iv=asBytes(ivBytes),plain=asBytes(plaintextBytes),aad=additionalData?asBytes(additionalData):new Uint8Array(0);
 const {roundKeys,h,j0}=gcmSetup(key,iv);
 const ciphertext=gctr(roundKeys,j0,plain);
 const tag=gcmTag(roundKeys,h,j0,aad,ciphertext);
 return concatBytes([ciphertext,tag]);
}

// Throws on tag mismatch; never returns unauthenticated plaintext.
export function aesGcmDecrypt(keyBytes,ivBytes,payloadBytes,additionalData){
 const key=asBytes(keyBytes),iv=asBytes(ivBytes),payload=asBytes(payloadBytes),aad=additionalData?asBytes(additionalData):new Uint8Array(0);
 if(payload.length<16)throw Error("AES_GCM_PAYLOAD_INVALID");
 const ciphertext=payload.subarray(0,payload.length-16),tag=payload.subarray(payload.length-16);
 const {roundKeys,h,j0}=gcmSetup(key,iv);
 const expected=gcmTag(roundKeys,h,j0,aad,ciphertext);
 let mismatch=0;
 for(let j=0;j<16;j++)mismatch|=tag[j]^expected[j];
 if(mismatch!==0)throw Error("AES_GCM_AUTH_FAILED");
 return gctr(roundKeys,j0,ciphertext);
}
