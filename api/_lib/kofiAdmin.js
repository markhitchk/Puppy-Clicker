// Ko-fi Admin actions, delegated from api/admin.js by `kofi-` prefix
// (same pattern as alt-review- / accountMigrationAdmin). Staff gating is
// re-checked in SQL (puppy_web.kofi_actor); revoke + product-code mapping
// are Developer-only there. Audit rows are written inside the RPCs and
// never contain buyer email or the verification token.
import {AdminError,UUID_PATTERN} from "./adminPolicy.js";

const KNOWN={
 STAFF_REQUIRED:403,DEVELOPER_REQUIRED:403,
 KOFI_ORDER_NOT_FOUND:404,KOFI_PRODUCT_NOT_FOUND:404,
 KOFI_PRODUCT_CODE_INVALID:400,KOFI_REVOKE_REASON_REQUIRED:400,
 KOFI_RECIPIENT_REQUIRED:409,KOFI_CLOUD_SAVE_REQUIRED:409,
 KOFI_BALANCE_LIMIT:409,
};

async function rpc(db,name,args){
 const {data,error}=await db.rpc(name,args);
 if(error){
  const code=Object.keys(KNOWN).find(k=>String(error.message||"").includes(k));
  throw new AdminError(code?KNOWN[code]:503,code||"KOFI_ADMIN_UNAVAILABLE");
 }
 return data;
}

export async function kofiAdminAction(db,actor,body){
 const type=body?.action;
 if(type==="kofi-list"){
  const query=typeof body.query==="string"?body.query.slice(0,120):null;
  return rpc(db,"pup_kofi_admin_list",{p_actor:actor.account.id,p_query:query});
 }
 if(type==="kofi-fulfill"){
  if(typeof body.orderId!=="string"||!UUID_PATTERN.test(body.orderId))
   throw new AdminError(400,"KOFI_ORDER_NOT_FOUND");
  const username=typeof body.username==="string"?body.username.trim().slice(0,64):"";
  if(!username)throw new AdminError(400,"KOFI_USERNAME_REQUIRED");
  const puppy=typeof body.puppy==="string"&&body.puppy.trim()
   ?body.puppy.trim().slice(0,64):null;
  return rpc(db,"pup_kofi_admin_fulfill",{
   p_actor:actor.account.id,p_order:body.orderId,
   p_username:username,p_puppy:puppy});
 }
 if(type==="kofi-revoke"){
  const transactionId=typeof body.transactionId==="string"
   ?body.transactionId.trim().slice(0,128):"";
  if(!transactionId)throw new AdminError(400,"KOFI_ORDER_NOT_FOUND");
  const reason=typeof body.reason==="string"?body.reason.trim().slice(0,500):"";
  return rpc(db,"pup_kofi_admin_revoke",{
   p_actor:actor.account.id,p_transaction_id:transactionId,
   p_reason:reason,p_block_shop:body.blockShop===true});
 }
 if(type==="kofi-product-code"){
  const productKey=typeof body.productKey==="string"?body.productKey.slice(0,64):"";
  const code=typeof body.directLinkCode==="string"
   ?body.directLinkCode.trim().slice(0,128):"";
  return rpc(db,"pup_kofi_admin_product_code",{
   p_actor:actor.account.id,p_product_key:productKey,
   p_direct_link_code:code||null});
 }
 throw new AdminError(400,"INVALID_ADMIN_ACTION");
}
