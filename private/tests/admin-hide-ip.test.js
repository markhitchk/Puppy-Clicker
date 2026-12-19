import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

// Mark's call (2026-12-19): IP address + location stay VISIBLE in Admin.
// This guards the revert of the brief IP-hiding change (1dd07b0).
const read=(path)=>readFileSync(new URL(path,import.meta.url),"utf8");
const adminApi=read("../../api/admin.js");
const portal=read("../src/admin/AdminPortal.jsx");
const activity=read("../src/admin/AdminActivity.jsx");

test("admin API returns player IPs and IP location lookup",()=>{
  assert.ok(adminApi.includes("ip:session.ip_address")||adminApi.includes("ip_address"));
  assert.ok(adminApi.includes("user-ip-location"));
  assert.ok(!adminApi.includes("stripIpFields"));
});

test("admin UI renders player IP and location",()=>{
  assert.ok(portal.includes("Look up location"));
  assert.ok(activity.includes("ip_address")||activity.toLowerCase().includes("ip"));
  assert.ok(!portal.includes("Player IP addresses and locations are hidden"));
});
