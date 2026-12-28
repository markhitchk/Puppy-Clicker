import test from 'node:test';
import assert from 'node:assert/strict';
import {validatePrivacyReview} from '../../api/_lib/privacyReview.js';
test('erasure cannot be marked completed through staff triage',()=>{
 assert.throws(()=>validatePrivacyReview('erase','received','completed','Manual review'),/PRIVACY_ERASURE_VERIFICATION_REQUIRED/);
});
test('erase can be triaged or denied, but only the erasure pipeline completes it',()=>{
 for(const state of ['received','identity_review','awaiting_review','in_progress','ready','failed'])
  assert.throws(()=>validatePrivacyReview('erase',state,'completed','Manual review'),/PRIVACY_ERASURE_VERIFICATION_REQUIRED/);
 assert.deepEqual(validatePrivacyReview('erase','received','in_progress','checking identity'),{state:'in_progress',reason:'checking identity'});
 assert.deepEqual(validatePrivacyReview('erase','in_progress','denied','identity not verified'),{state:'denied',reason:'identity not verified'});
});
test('status changes require meaningful reasons and no reopen of closed request',()=>{
 assert.throws(()=>validatePrivacyReview('access','received','completed','x'),/PRIVACY_REVIEW_INVALID/);
 assert.throws(()=>validatePrivacyReview('access','completed','in_progress','reason here'),/PRIVACY_REQUEST_CLOSED/);
 assert.deepEqual(validatePrivacyReview('access','received','in_progress','reviewing now'),{state:'in_progress',reason:'reviewing now'});
});
