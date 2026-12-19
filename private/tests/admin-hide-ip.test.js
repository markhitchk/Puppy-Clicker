import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const read=(path)=>readFileSync(new URL(path,import.meta.url),"utf8");
const adminApi=read("../../api/admin.js");
const altApi=read("../../api/_lib/altReviewAdmin.js");
const portal=read("../src/admin/AdminPortal.jsx");
const activity=read("../src/admin/AdminActivity.jsx");

test("admin API strips player IPs from every response surface",()=>{
  // Users directory: connection/network carry no ip field.
  assert.ok(!adminApi.includes("ip:session.ip_address"));
  assert.ok(!adminApi.includes("ip:n.ip_address"));
  // Activity sessions/events and IP-ban list never select ip_address.
  assert.ok(!adminApi.includes('select("id,account_uuid,ip_address'));
  assert.ok(!adminApi.includes('select("id,ip_address,reason'));
  assert.ok(!/path,ip_address,user_agent/.test(adminApi));
  // No IP-location lookup action or audit detail echo.
  assert.ok(!adminApi.includes("user-ip-location"));
  assert.ok(!adminApi.includes("ipAddress:ip"));
  assert.ok(!adminApi.includes("ipAddress:row.ip_address"));
  // JSON detail/evidence (audit, PupEye, fairplay) is IP-stripped.
  assert.match(adminApi,/stripIpFields\(e\.detail\)/);
  assert.match(adminApi,/stripIpFields\(rows\|\|\[\]\)/);
  assert.match(adminApi,/stripIpFields\(overview\?\.players/);
  // Enforcement internals remain: ban insert/lookup still use ip_address.
  assert.match(adminApi,/ip_address:ip,reason/);
  assert.match(adminApi,/\.eq\("ip_address",ip\)/);
});

test("alt review evidence sent to the browser has no raw IPs",()=>{
  assert.match(altApi,/stripIpEvidence\(c\.evidence\)/);
  assert.match(altApi,/stripIpEvidence\(caseRow\.evidence\)/);
  // Detection still groups server-side from session/event IPs.
  assert.match(altApi,/row\.ips\.push\(e\.ip_address\)/);
});

test("admin UI renders no player IP or IP location",()=>{
  for(const source of [portal,activity]){
    assert.ok(!source.includes("ip_address"),"no ip_address rendering");
    assert.ok(!source.includes("IP unavailable"));
    assert.ok(!source.includes("lastIp"));
    assert.ok(!source.includes("user-ip-location"));
    assert.ok(!source.includes("Look up location"));
  }
  assert.ok(!activity.includes("device or IP"));
  assert.ok(!portal.includes("IP address / location"));
  // IP ban form (admin-typed input) and lift action remain available.
  assert.match(portal,/Ban IP/);
  assert.match(portal,/Lift ban/);
});
