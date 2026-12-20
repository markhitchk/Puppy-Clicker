import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
 MIGRATION_STATES,MIGRATION_TRANSITIONS,MIGRATION_TERMINAL_STATES,
 canTransitionMigration,isTerminalMigrationState,hasSufficientProof,
 validateMigrationCreate,migrationConfirmationMatches,
 migrationPreviewRows,migrationBlockingConflicts,
} from '../src/lib/accountMigration.js';
import {validateMigrationAction} from '../../api/_lib/accountMigrationAdmin.js';

test('migration state machine covers every state and terminal states are closed',()=>{
 assert.deepEqual(Object.keys(MIGRATION_TRANSITIONS).sort(),[...MIGRATION_STATES].sort());
 for(const state of MIGRATION_TERMINAL_STATES){
  assert.equal(isTerminalMigrationState(state),true,state);
  assert.deepEqual(MIGRATION_TRANSITIONS[state],[],state+' must have no exits');
 }
 for(const [from,tos] of Object.entries(MIGRATION_TRANSITIONS))
  for(const to of tos)assert.ok(MIGRATION_STATES.includes(to),from+' -> '+to);
});

test('legal migration path draft to completed, illegal jumps refused',()=>{
 const path=['draft','awaiting_proof','pending_review','ready','executing','verifying','completed'];
 for(let i=0;i<path.length-1;i++)
  assert.equal(canTransitionMigration(path[i],path[i+1]),true,path[i]+' -> '+path[i+1]);
 assert.equal(canTransitionMigration('draft','ready'),false);
 assert.equal(canTransitionMigration('draft','executing'),false);
 assert.equal(canTransitionMigration('pending_review','executing'),false);
 assert.equal(canTransitionMigration('ready','completed'),false);
 assert.equal(canTransitionMigration('completed','ready'),false);
 assert.equal(canTransitionMigration('failed','ready'),true,'failed is retryable');
 assert.equal(canTransitionMigration('needs_info','pending_review'),true);
});

test('support email alone is never sufficient proof',()=>{
 assert.equal(hasSufficientProof('support_email_only'),false);
 assert.equal(hasSufficientProof('none'),false);
 for(const method of ['signed_in_both','discord_match','verified_recovery_email','staff_manual_review'])
  assert.equal(hasSufficientProof(method),true,method);
});

test('create validation accepts username or friend code source',()=>{
 const byName=validateMigrationCreate({source:'old_pup',target:'new_pup',mode:'combine',
  proofMethod:'signed_in_both',proofNote:'Signed in to both on Discord call'});
 assert.equal(byName.error,undefined);
 assert.equal(byName.value.mode,'combine');
 const byCode=validateMigrationCreate({source:'PUP-AA0A-8E3B-F959',target:'new_pup',
  mode:'replace',proofMethod:'none'});
 assert.equal(byCode.error,undefined);
 assert.equal(byCode.value.mode,'replace');
});

test('create validation rejects same account, bad mode, missing proof note',()=>{
 assert.equal(validateMigrationCreate({source:'same',target:'SAME'}).error,
  'MIGRATION_SAME_ACCOUNT');
 assert.equal(validateMigrationCreate({source:'old',target:'new',mode:'merge'}).error,
  'MIGRATION_MODE_INVALID');
 assert.equal(validateMigrationCreate({source:'old',target:'new',
  proofMethod:'discord_match',proofNote:'x'}).error,'MIGRATION_PROOF_NOTE_REQUIRED');
 assert.equal(validateMigrationCreate({source:'!!',target:'new'}).error,
  'MIGRATION_SOURCE_INVALID');
 assert.equal(validateMigrationCreate({source:'old',target:'PUP-AAAA-BBBB'}).error,
  undefined,'friend-code-shaped target is still a username-shaped string check only');
});

test('typed confirmation must match the source username',()=>{
 assert.equal(migrationConfirmationMatches('soohiablue1324','soohiablue1324'),true);
 assert.equal(migrationConfirmationMatches(' SoohiaBlue1324 ','soohiablue1324'),true);
 assert.equal(migrationConfirmationMatches('soohiabkir1356','soohiablue1324'),false);
 assert.equal(migrationConfirmationMatches('','soohiablue1324'),false);
 assert.equal(migrationConfirmationMatches(null,'soohiablue1324'),false);
});

test('preview rows and blocking conflicts shape the admin table',()=>{
 const preview={totals:{source:{treats:1606,totalTaps:803},target:{treats:258,totalTaps:129},
  result:{treats:1864,totalTaps:932}},
  conflicts:[{code:'unknown_save_key',blocking:true},{code:'parental_settings',blocking:false}]};
 const rows=migrationPreviewRows(preview);
 assert.deepEqual(rows.find(r=>r.key==='treats'),
  {key:'treats',label:'Treats',source:1606,target:258,result:1864});
 assert.equal(migrationBlockingConflicts(preview).length,1);
 assert.equal(migrationBlockingConflicts(null).length,0);
});

test('api action validation: ids, confirmation, unknown actions',()=>{
 const id='123e4567-e89b-12d3-a456-426614174000';
 assert.deepEqual(validateMigrationAction({action:'migration-list'}),
  {type:'migration-list'});
 assert.deepEqual(validateMigrationAction({action:'migration-execute',migrationId:id,
  confirmation:'old_pup'}),{type:'migration-execute',migrationId:id,confirmation:'old_pup'});
 assert.throws(()=>validateMigrationAction({action:'migration-execute',migrationId:id}),
  /MIGRATION_CONFIRMATION_REQUIRED/);
 assert.throws(()=>validateMigrationAction({action:'migration-approve',migrationId:'nope'}),
  /MIGRATION_NOT_FOUND/);
 assert.equal(validateMigrationAction({action:'users'}),null,
  'non-migration actions fall through to the existing admin dispatcher');
});

test('sql migration enforces staff-only access and fail-closed merge',()=>{
 const sql=readFileSync(new URL(
  '../supabase/migrations/20261220140000_pup_account_migrations.sql',import.meta.url),'utf8');
 assert.match(sql,/create table if not exists public\.pup_account_migrations/);
 assert.match(sql,/create table if not exists public\.pup_account_migration_events/);
 assert.match(sql,/enable row level security/);
 assert.match(sql,/revoke all on table public\.pup_account_migrations from public,anon,authenticated/);
 assert.match(sql,/security definer/);
 assert.match(sql,/unknown_save_key/,'unknown save keys must block, never drop silently');
 assert.match(sql,/support_email_only/,'proof rule must be enforced in SQL');
 assert.doesNotMatch(sql,/grant[^;]*to (anon|authenticated)/,
  'no player-facing grants');
});
