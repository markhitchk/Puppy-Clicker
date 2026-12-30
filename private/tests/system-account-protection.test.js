import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {isReservedName,isReservedNameChange,normalizeName}
 from '../supabase/functions/_shared/reserved-names.js';
import {canSanction,canModifyRole,isProtectedAccount}
 from '../../api/_lib/adminPolicy.js';
import {canForceSignOut} from '../../api/_lib/supportApi.js';
import {isAltReviewExcluded} from '../src/lib/altReview.js';
import {AUTH_ERRORS as FRONTEND} from '../src/game/web/auth-errors.js';
import {AUTH_ERRORS as FUNCTION}
 from '../supabase/functions/_shared/auth-errors.ts';

const read=(path)=>readFileSync(new URL(path,import.meta.url),'utf8');

test('reserved names normalize case and separators',()=>{
 for(const name of ['system','System','SYSTEM','official','support','admin',
  'moderator','staff','developer','pupeye','puppy_clicker','Puppy-Clicker',
  'PUPPY CLICKER','puppyclicker','harleytg','Harley-TG','harley.tg'])
  assert.equal(isReservedName(name),true,name);
 for(const name of ['systemfan','xsystem','officialpup','harley','puppy',
  'supportpup','admin2',''])
  assert.equal(isReservedName(name),false,name);
 assert.equal(normalizeName('Puppy_Clicker!'),'puppyclicker');
});

test('reserved change exempts only the existing owner name',()=>{
 assert.equal(isReservedNameChange('system','system'),false);
 assert.equal(isReservedNameChange('HarleyTG','harleytg'),false);
 assert.equal(isReservedNameChange('system','someplayer'),true);
 assert.equal(isReservedNameChange('official',null),true);
 assert.equal(isReservedNameChange('newname','system'),false);
});

test('protected target blocks sanction, role change and force sign-out',()=>{
 assert.equal(isProtectedAccount({is_protected:true}),true);
 assert.equal(isProtectedAccount({is_protected:false}),false);
 assert.equal(isProtectedAccount(null),false);
 // Even a DEVELOPER cannot sanction or re-role a protected account.
 assert.equal(canSanction('DEVELOPER',null,'actor','target',true),false);
 assert.equal(canSanction('ADMIN',null,'actor','target',true),false);
 assert.equal(canSanction('DEVELOPER',null,'actor','target',false),true);
 assert.equal(canModifyRole('DEVELOPER','ADMIN','actor','target',true),false);
 assert.equal(canModifyRole('DEVELOPER','ADMIN','actor','target',false),true);
 assert.equal(canForceSignOut('SUPPORT',null,'actor','target',true),false);
 assert.equal(canForceSignOut('SUPPORT',null,'actor','target',false),true);
});

test('alt review excludes protected accounts',()=>{
 assert.equal(isAltReviewExcluded(
  {id:'1',status:'active',username:'system',isProtected:true}),true);
 assert.equal(isAltReviewExcluded(
  {id:'2',status:'active',username:'player1',isProtected:false}),false);
});

test('SYSTEM_ACCOUNT_PROTECTED is in both catalog copies identically',()=>{
 assert.ok(FRONTEND.SYSTEM_ACCOUNT_PROTECTED);
 assert.deepEqual(FRONTEND.SYSTEM_ACCOUNT_PROTECTED,
  FUNCTION.SYSTEM_ACCOUNT_PROTECTED);
 assert.match(FRONTEND.SYSTEM_ACCOUNT_PROTECTED.user,/official/i);
});

test('admin/support/migration/alt/gifts/chat gates are wired',()=>{
 const admin=read('../../api/admin.js');
 assert.match(admin,/SYSTEM_ACCOUNT_PROTECTED/);
 assert.match(admin,/is_protected/);
 const support=read('../../api/_lib/supportApi.js');
 assert.match(support,/SYSTEM_ACCOUNT_PROTECTED/);
 const migrationAdmin=read('../../api/_lib/accountMigrationAdmin.js');
 assert.match(migrationAdmin,/SYSTEM_ACCOUNT_PROTECTED:403/);
 const alt=read('../../api/_lib/altReviewAdmin.js');
 assert.match(alt,/isProtected:a\.is_protected===true/);
 assert.match(alt,/a\.isProtected!==true/);
 const gifts=read('../../api/gifts.js');
 assert.match(gifts,/actor\.account\.is_protected===true/);
 assert.match(gifts,/target\?\.is_protected===true/);
 const chat=read('../../api/chat.js');
 assert.match(chat,/rejectProtectedChat\(account\)/);
});

test('edge auth gates: sign-in lock, reserved names, referral drop',()=>{
 const auth=read('../supabase/functions/pup-web-auth/index.ts');
 assert.match(auth,/account\?\.is_protected===true/);
 assert.match(auth,/isReservedName\(username\)/);
 assert.match(auth,/isReservedNameChange\(username,account\.username\)/);
 const join=read('../supabase/functions/pup-web-auth/joinSource.ts');
 assert.match(join,/inviter\.is_protected!==true/);
 const cross=read('../supabase/functions/pup-web-auth/crossPlay.ts');
 assert.match(cross,/isReservedNameChange\(name\.trim\(\),account\.display_name\)/);
 const discord=read('../supabase/functions/pup-web-auth/discordRegistration.ts');
 assert.match(discord,/isReservedName\(body\.username\)/);
 assert.match(discord,/account\?\.is_protected===true/);
 const register=read('../supabase/functions/pupeye-register/index.ts');
 assert.match(register,/SYSTEM_ACCOUNT_PROTECTED/);
 assert.match(register,/isReservedNameChange\(username, player\?\.username\)/);
 const androidDiscord=read('../supabase/functions/pupeye-auth-discord/index.ts');
 assert.match(androidDiscord,/existingAccount\?\.is_protected === true/);
 assert.match(androidDiscord,/isReservedNameChange\(username, existingAccount\?\.username\)/);
});

test('exchange and support-ban reject protected peers/targets',()=>{
 const exchange=read('../supabase/functions/pup-exchange/index.ts');
 assert.match(exchange,/a\.data\.is_protected===true/);
 assert.match(exchange,/rejectProtectedPeer/);
 assert.match(exchange,/account\.is_protected===true/);
 const supportBan=read('../supabase/functions/pupeye-support-ban/index.ts');
 assert.match(supportBan,/rejectProtectedTargets/);
 assert.match(supportBan,/SYSTEM_ACCOUNT_PROTECTED/);
});

test('migration adds flag, triggers, cleanup and leaderboard exclusion',()=>{
 const sql=read(
  '../supabase/migrations/20261229140000_system_account_protection.sql');
 assert.match(sql,/add column if not exists is_protected boolean/);
 assert.match(sql,/lower\(username\)='system'/);
 assert.match(sql,/create or replace view public\.pup_accounts/);
 assert.match(sql,/pup_is_protected_account/);
 assert.match(sql,/pupeye_ban_targets_reject_protected/);
 assert.match(sql,/pup_account_migrations_reject_protected/);
 assert.match(sql,/drop_protected_inviter/);
 assert.match(sql,/pup_exchange_connections_reject_protected/);
 assert.match(sql,/pup_exchange_offers_reject_protected/);
 assert.match(sql,/pup_social_memberships_reject_protected/);
 assert.match(sql,/participants_force_protected_excluded/);
 assert.match(sql,/insert into puppy_leaderboard\.participants/);
 assert.match(sql,/pup_system_notifications/);
 assert.match(sql,/SYSTEM_ACCOUNT_PROTECTED/);
 // Owner unlock documented, no web unprotect surface.
 assert.match(sql,/OWNER UNLOCK/);
});

test('invite copy no longer promises referral earning or visibility',()=>{
 const invite=read('../src/pages/SystemInvitePage.jsx');
 assert.match(invite,/earns @system no referral rewards/);
 assert.doesNotMatch(invite,/@system can see/);
 const register=read('../src/account/WebRegister.jsx');
 assert.match(register,/earns no referral rewards/);
 assert.match(register,/inviterName\.toLowerCase\(\)==="system"/);
});

test('admin/support directories expose isProtected for the UI',()=>{
 const admin=read('../../api/admin.js');
 assert.match(admin,/isProtected:a\.is_protected===true/);
 assert.match(admin,/profile_avatar_path,is_protected/);
 assert.match(admin,/isProtected:protectedIds\.has\(r\.account_uuid\)/);
 const support=read('../../api/_lib/supportApi.js');
 assert.match(support,/isProtected: account\.is_protected === true/);
 assert.match(support,/profile_avatar_path,is_protected/);
});

test('protected row shows Protected, not Suspend/Ban/role Save',()=>{
 const portal=read('../src/admin/AdminPortal.jsx');
 // Actions cell: protected branch renders badge instead of the buttons.
 assert.match(portal,/user\.isProtected\?<span className="pup-admin-status neutral"[^>]*>.*Protected<\/span>:<>/);
 assert.match(portal,/>Suspend<\/button>/);
 assert.match(portal,/>Ban account<\/button>/);
 // Role editor is not offered for protected accounts.
 assert.match(portal,/user\.isProtected\?<>\{user\.role\}<small>Protected — role locked<\/small>/);
 // Direct ban-page URL is blocked too, with protected wording.
 assert.match(portal,/target\.isProtected\|\|target\.id===staff\.playerUuid/);
 assert.match(portal,/Protected official account — it cannot be suspended or banned/);
 assert.match(portal,/SYSTEM_ACCOUNT_PROTECTED:"This is a protected official account/);
});

test('support/gifts/privacy screens respect protected accounts',()=>{
 const support=read('../src/admin/SupportPortal.jsx');
 assert.match(support,/disabled=\{busy\|\|user\.id===staff\.playerUuid\|\|user\.isProtected\}/);
 assert.match(support,/user\.isProtected\|\|STAFF_TARGET_ROLES\.includes\(user\.role\)/);
 const gifts=read('../src/admin/AdminPuppyGifts.jsx');
 assert.match(gifts,/filter\(u=>u\.status==="active"&&!u\.isProtected\)/);
 const privacy=read('../src/admin/AdminPrivacy.jsx');
 assert.match(privacy,/r\.isProtected\|\|preview\.account\?\.isProtected/);
 assert.match(privacy,/Protected official account — it cannot be erased/);
});
