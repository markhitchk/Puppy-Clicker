// PupEye AI Security Flag enforcement.
//
// private/security/ai-security-flag.json is our own bot/AI security flag: an audited
// inventory of what the install/build scripts do, with a Git blob
// SHA-1 for every listed file. This test fails when a listed file
// changes without the flag being updated, so script behavior
// (network / env / child processes / writes / deletes) gets
// re-audited in the same commit instead of drifting silently.
//
// If this test fails: re-audit the changed file, update
// private/security/ai-security-flag.json (hash + audited date/commit) and private/security/AI-SECURITY.md
// in the same commit. Do not just paste the new hash in.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const root=new URL('../../',import.meta.url);
const flag=JSON.parse(readFileSync(new URL('private/security/ai-security-flag.json',root),'utf8'));

const gitBlobSha=(bytes)=>createHash('sha1')
  .update(`blob ${bytes.length}\0`).update(bytes).digest('hex');

test('ai security flag: schema and owner authorization present',()=>{
  assert.equal(flag.schema,'harleys-studios/ai-security-flag');
  assert.equal(flag.repo,'markhitchk/Puppy-Clicker');
  assert.equal(flag.ownerAuthorization.buildAndTest,true);
  assert.ok(flag.audited.commit,'flag must name the audited commit');
});

test('ai security flag: every listed file matches its audited hash',()=>{
  const entries=Object.entries(flag.files);
  assert.ok(entries.length>=10,'flag must cover the build scripts');
  for(const [path,expected] of entries){
    const actual=gitBlobSha(readFileSync(new URL(path,root)));
    assert.equal(actual,expected,
      `${path} changed since the ${flag.audited.date} audit. `+
      'Re-audit it (network/env/child processes/writes/deletes), then '+
      'update private/security/ai-security-flag.json + private/security/AI-SECURITY.md in the same commit.');
  }
});

test('ai security flag: package.json scripts match the audited inventory',()=>{
  const pkg=JSON.parse(readFileSync(new URL('package.json',root),'utf8'));
  const audited=new Set(flag.scripts.map(s=>s.path));
  for(const [name,command] of Object.entries(pkg.scripts)){
    for(const match of command.matchAll(/private\/scripts\/[\w.-]+/g)){
      assert.ok(audited.has(match[0]),
        `package.json "${name}" runs ${match[0]}, which is not in the `+
        'AI security flag inventory. Audit it and add it to '+
        'private/security/ai-security-flag.json before shipping.');
    }
  }
});

test('ai security flag: no new dependency install scripts',()=>{
  const lock=JSON.parse(readFileSync(new URL('package-lock.json',root),'utf8'));
  const known=new Set(flag.dependencyInstallScripts.map(d=>d.package));
  for(const [path,meta] of Object.entries(lock.packages)){
    if(path && meta.hasInstallScript){
      const pkg=path.split('node_modules/').pop();
      assert.ok(known.has(pkg),
        `${path} gained an install script. Audit what it runs, then `+
        'add it to dependencyInstallScripts in private/security/ai-security-flag.json.');
    }
  }
});
