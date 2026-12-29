// Server side of Account Migration (admin-only v1). Runs inside the
// existing /api/admin function (no new Vercel function). All state changes
// go through security-definer RPCs that enforce the state machine, proof
// rule, merge rules, and one-transaction execute in SQL; this module only
// validates input, checks staff role, and maps RPC errors to catalog codes.
//
// Execution is staff-approved only. A support/contact email is not proof
// of ownership and can never approve a migration (enforced again in SQL).
import {AdminError,UUID_PATTERN} from "./adminPolicy.js";
import {
 MIGRATION_STAFF_ACTIONS,validateMigrationCreate,
} from "../../private/src/lib/accountMigration.js";

const TRANSITION_ACTIONS=Object.keys(MIGRATION_STAFF_ACTIONS);
const RPC_ERROR_STATUS={
 MIGRATION_NOT_FOUND:404,
 MIGRATION_SOURCE_NOT_FOUND:404,
 MIGRATION_TARGET_NOT_FOUND:404,
 MIGRATION_SAME_ACCOUNT:400,
 MIGRATION_SOURCE_INVALID:400,
 MIGRATION_TARGET_INVALID:400,
 MIGRATION_MODE_INVALID:400,
 MIGRATION_PROOF_INVALID:400,
 MIGRATION_PROOF_NOTE_REQUIRED:400,
 MIGRATION_PROOF_INSUFFICIENT:409,
 MIGRATION_CONFIRMATION_REQUIRED:400,
 MIGRATION_CONFIRMATION_MISMATCH:400,
 MIGRATION_STATE_INVALID:409,
 MIGRATION_BLOCKED:409,
 MIGRATION_EXPIRED:409,
 MIGRATION_ALREADY_ACTIVE:409,
 SYSTEM_ACCOUNT_PROTECTED:403,
 NOTE_TOO_LONG:400,
};

export function validateMigrationAction(body){
 const type=body?.action;
 if(typeof type!=="string"||!type.startsWith("migration-"))return null;
 if(type==="migration-list")return {type};
 if(type==="migration-create"){
  const {value,error}=validateMigrationCreate(body);
  if(error)throw new AdminError(RPC_ERROR_STATUS[error]||400,error);
  return {type,...value};
 }
 if(["migration-get","migration-preview","migration-execute",...TRANSITION_ACTIONS]
   .includes(type)){
  if(typeof body.migrationId!=="string"||!UUID_PATTERN.test(body.migrationId))
   throw new AdminError(404,"MIGRATION_NOT_FOUND");
  const note=String(body.note||"").trim();
  if(note.length>500)throw new AdminError(400,"NOTE_TOO_LONG");
  if(type==="migration-execute"){
   const confirmation=String(body.confirmation||"").trim();
   if(!confirmation)throw new AdminError(400,"MIGRATION_CONFIRMATION_REQUIRED");
   return {type,migrationId:body.migrationId,confirmation};
  }
  return {type,migrationId:body.migrationId,note:note||null};
 }
 throw new AdminError(400,"INVALID_ADMIN_ACTION");
}

function rpcError(error){
 const message=String(error?.message||"");
 for(const code of Object.keys(RPC_ERROR_STATUS))
  if(message.includes(code))return new AdminError(RPC_ERROR_STATUS[code],code);
 return new AdminError(503,"MIGRATION_UNAVAILABLE");
}
async function rpc(db,name,args){
 const {data,error}=await db.rpc(name,args);
 if(error)throw rpcError(error);
 return data;
}
const requireDeveloper=(actor)=>{
 if(actor?.role!=="DEVELOPER")
  throw new AdminError(403,"DEVELOPER_ROLE_REQUIRED");
};

export async function accountMigrationAction(db,actor,body,audit){
 const input=validateMigrationAction(body);
 if(!input)return null;
 const actorId=actor.player.id;
 if(input.type==="migration-list")
  return {migrations:await rpc(db,"pup_account_migration_list",{p_actor:actorId})};
 if(input.type==="migration-create"){
  const migration=await rpc(db,"pup_account_migration_create",{
   p_actor:actorId,p_source:input.source,p_target:input.target,
   p_mode:input.mode,p_proof_method:input.proofMethod,
   p_proof_note:input.proofNote,p_draft:input.draft,
  });
  if(audit)await audit(db,actor,null,"WEB_ACCOUNT_MIGRATION_CREATED",{
   migrationId:migration.id,reference:migration.reference,
   source:migration.sourceUsername,target:migration.targetUsername,mode:input.mode});
  return {migration};
 }
 if(input.type==="migration-get")
  return {migration:await rpc(db,"pup_account_migration_get",
   {p_actor:actorId,p_migration:input.migrationId})};
 if(input.type==="migration-preview")
  return {migration:await rpc(db,"pup_account_migration_preview",
   {p_actor:actorId,p_migration:input.migrationId})};
 if(input.type==="migration-execute"){
  // Deleting the source account is Developer-only, on top of staff access
  // and the typed source-username confirmation enforced in SQL.
  requireDeveloper(actor);
  let migration;
  try{
   migration=await rpc(db,"pup_account_migration_execute",{
    p_actor:actorId,p_migration:input.migrationId,
    p_confirmation:input.confirmation,
   });
  }catch(error){
   // The execute transaction rolled back, so it cannot record its own
   // failure. Record it in a separate call so the migration lands in the
   // retryable failed state with the error code, then surface the error.
   if(error instanceof AdminError&&error.code!=="MIGRATION_UNAVAILABLE"){
    try{await rpc(db,"pup_account_migration_record_failure",{
     p_actor:actorId,p_migration:input.migrationId,p_error_code:error.code});
    }catch{/* original error wins; state stays ready and retryable */}
   }
   throw error;
  }
  return {migration};
 }
 // Staff state transitions. Approve (to ready) is Developer-only.
 if(input.type==="migration-approve")requireDeveloper(actor);
 const migration=await rpc(db,"pup_account_migration_transition",{
  p_actor:actorId,p_migration:input.migrationId,
  p_to_state:MIGRATION_STAFF_ACTIONS[input.type],p_note:input.note,
 });
 if(audit)await audit(db,actor,null,"WEB_ACCOUNT_MIGRATION_"+input.type
  .replace("migration-","").replaceAll("-","_").toUpperCase(),{
  migrationId:migration.id,reference:migration.reference,state:migration.state});
 return {migration};
}
