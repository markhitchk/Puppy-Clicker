// Account Migration (admin-only v1) shared state machine and validation.
//
// One definition used by the Admin UI, the /api/admin actions, and tests.
// The SQL migration enforces the same transitions server-side; this module
// exists so the UI never offers an action the database would reject.
//
// Proof rule (existing recovery policy, unchanged): a support/contact email
// is NOT proof of ownership. Migrations recorded with only that proof can be
// drafted and previewed, but can never be approved or executed.

export const MIGRATION_STATES=[
 "draft","awaiting_proof","pending_review","ready","executing","verifying",
 "completed","needs_info","rejected","cancelled","failed","expired",
];

export const MIGRATION_TERMINAL_STATES=["completed","rejected","cancelled","expired"];

// Legal transitions. executing/verifying are entered only inside the
// execute RPC transaction; staff actions never set them directly.
export const MIGRATION_TRANSITIONS={
 draft:["awaiting_proof","pending_review","cancelled","expired"],
 awaiting_proof:["pending_review","needs_info","cancelled","expired"],
 needs_info:["awaiting_proof","pending_review","cancelled","expired"],
 pending_review:["ready","needs_info","rejected","cancelled","expired"],
 ready:["executing","pending_review","cancelled","expired"],
 executing:["verifying","failed"],
 verifying:["completed","failed"],
 failed:["ready","cancelled","expired"],
 completed:[],
 rejected:[],
 cancelled:[],
 expired:[],
};

export const MIGRATION_STATE_LABELS={
 draft:"Draft",
 awaiting_proof:"Awaiting proof",
 pending_review:"Pending review",
 ready:"Ready to execute",
 executing:"Executing",
 verifying:"Verifying",
 completed:"Completed",
 needs_info:"Needs more info",
 rejected:"Rejected",
 cancelled:"Cancelled",
 failed:"Failed — retryable",
 expired:"Expired",
};

export const MIGRATION_MODES=["combine","replace"];

// Proof methods staff can record. Only the first four can ever approve.
export const MIGRATION_PROOF_METHODS=[
 "signed_in_both",
 "discord_match",
 "verified_recovery_email",
 "staff_manual_review",
 "support_email_only",
 "none",
];
export const MIGRATION_PROOF_LABELS={
 signed_in_both:"Player signed in to both accounts",
 discord_match:"Same Discord linked to both accounts",
 verified_recovery_email:"Verified recovery email confirmed",
 staff_manual_review:"Staff manual ownership review",
 support_email_only:"Support email only (not proof)",
 none:"No proof recorded yet",
};
export const MIGRATION_SUFFICIENT_PROOF=[
 "signed_in_both","discord_match","verified_recovery_email","staff_manual_review",
];

export const isTerminalMigrationState=state=>MIGRATION_TERMINAL_STATES.includes(state);
export const canTransitionMigration=(from,to)=>
 (MIGRATION_TRANSITIONS[from]||[]).includes(to);
export const hasSufficientProof=method=>MIGRATION_SUFFICIENT_PROOF.includes(method);

// Staff actions the Admin UI/API may request, mapped to the state each one
// moves a migration into. Execute is separate: it runs the merge RPC.
export const MIGRATION_STAFF_ACTIONS={
 "migration-submit":"pending_review",
 "migration-await-proof":"awaiting_proof",
 "migration-needs-info":"needs_info",
 "migration-approve":"ready",
 "migration-reject":"rejected",
 "migration-cancel":"cancelled",
 "migration-retry":"ready",
};

const USERNAME_PATTERN=/^[A-Za-z0-9_.-]{2,32}$/;
const FRIEND_CODE_PATTERN=/^PUP-[A-Za-z0-9-]{3,40}$/i;

// Normalize an admin create request. Returns {value} or {error:code} using
// shared-catalog error codes; never throws, so API and UI share the rules.
export function validateMigrationCreate(body){
 const source=String(body?.source||"").trim();
 const target=String(body?.target||"").trim();
 const mode=String(body?.mode||"combine").trim();
 const proofMethod=String(body?.proofMethod||"none").trim();
 const proofNote=String(body?.proofNote||"").trim();
 if(!source||!(USERNAME_PATTERN.test(source)||FRIEND_CODE_PATTERN.test(source)))
  return {error:"MIGRATION_SOURCE_INVALID"};
 if(!target||!USERNAME_PATTERN.test(target))
  return {error:"MIGRATION_TARGET_INVALID"};
 if(source.toLowerCase()===target.toLowerCase())
  return {error:"MIGRATION_SAME_ACCOUNT"};
 if(!MIGRATION_MODES.includes(mode))return {error:"MIGRATION_MODE_INVALID"};
 if(!MIGRATION_PROOF_METHODS.includes(proofMethod))
  return {error:"MIGRATION_PROOF_INVALID"};
 if(proofNote.length>500)return {error:"NOTE_TOO_LONG"};
 if(hasSufficientProof(proofMethod)&&proofNote.length<5)
  return {error:"MIGRATION_PROOF_NOTE_REQUIRED"};
 return {value:{
  source,target,mode,proofMethod,proofNote:proofNote||null,
  draft:body?.draft===true,
 }};
}

// Typed confirmation for execute: staff must type the source username
// exactly (case-insensitive). Enforced again in SQL.
export function migrationConfirmationMatches(confirmation,sourceUsername){
 return typeof confirmation==="string"&&typeof sourceUsername==="string"&&
  confirmation.trim().toLowerCase()===sourceUsername.trim().toLowerCase()&&
  sourceUsername.trim().length>0;
}

// Rows for the preview comparison table. Preview JSON comes from the SQL
// preview RPC: {totals:{source:{},target:{},result:{}},conflicts:[...]}.
export const MIGRATION_PREVIEW_ROWS=[
 ["treats","Treats"],["lifetimeTreats","Lifetime Treats"],
 ["totalTaps","Total taps"],["xp","Player XP"],["bones","Bones"],
 ["pupCoins","Pup Coins"],["casinoChips","Casino chips"],
 ["upgradeTickets","Upgrade tickets"],["unlockedPuppies","Puppies unlocked"],
 ["achievements","Achievements"],["accessories","Accessories owned"],
];
export function migrationPreviewRows(preview){
 const totals=preview?.totals||{};
 return MIGRATION_PREVIEW_ROWS.map(([key,label])=>({
  key,label,
  source:totals.source?.[key]??null,
  target:totals.target?.[key]??null,
  result:totals.result?.[key]??null,
 }));
}
export const migrationBlockingConflicts=preview=>
 (preview?.conflicts||[]).filter(c=>c?.blocking===true);
