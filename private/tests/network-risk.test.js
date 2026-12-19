import test from "node:test";
import assert from "node:assert/strict";
import {getClientIp, parseProxycheckV3, detectNetworkRisk, parseIpwhoLocation, lookupIpLocation} from "../../api/_lib/networkRisk.js";

test("IP is accepted only from trusted Vercel headers, not arbitrary browser input",()=>{
  const headers={"x-vercel-forwarded-for":"203.0.113.10","x-forwarded-for":"198.51.100.8"};
  assert.equal(getClientIp(headers,false),null);
  assert.equal(getClientIp(headers,true),"203.0.113.10");
  assert.equal(getClientIp({"x-forwarded-for":"127.0.0.1"},true),null);
  assert.equal(getClientIp({"x-forwarded-for":"foo"},true),null);
});

test("separate VPN and hosting, instead of auto-flagging cloud IPs as VPN",()=>{
  const ip="203.0.113.10";
  const hosting=parseProxycheckV3({status:"ok",[ip]:{detections:{
    vpn:false,proxy:false,tor:false,hosting:true,anonymous:false,confidence:88
  }}},ip);
  assert.equal(hosting.hosting,true);
  assert.equal(hosting.vpn,false);
  assert.equal(hosting.status,"detected");

  const vpn=parseProxycheckV3({status:"ok",[ip]:{detections:{
    vpn:true,proxy:false,tor:false,hosting:true,anonymous:true,confidence:93
  }}},ip);
  assert.equal(vpn.vpn,true);
  assert.equal(vpn.confidence,93);
});

test("provider failure or malformed response remains unknown",async()=>{
  const ip="203.0.113.12";
  assert.equal(parseProxycheckV3({status:"denied"},ip).status,"unknown");
  assert.equal(parseProxycheckV3({status:"ok",[ip]:{detections:{}}},ip).status,"unknown");
  assert.equal((await detectNetworkRisk(ip,{fetcher:async()=>{throw Error("simulated outage")}})).status,"unknown");
});

test("provider url is fixed HTTPS endpoint and response classifications are parsed",async()=>{
  const ip="198.51.100.25";
  const result=await detectNetworkRisk(ip,{key:"test-key",fetcher:async(url)=>{
    const parsed=new URL(url);
    assert.equal(parsed.origin,"https://proxycheck.io");
    assert.equal(parsed.pathname,"/v3/"+ip);
    assert.equal(parsed.searchParams.get("key"),"test-key");
    assert.equal(parsed.searchParams.get("tag"),"0");
    return {ok:true,json:async()=>({status:"ok",[ip]:{detections:{
      vpn:false,proxy:true,tor:false,hosting:false,anonymous:true,confidence:90
    }}})};
  }});
  assert.equal(result.proxy,true);
  assert.equal(result.vpn,false);
});

test("keyless VPN check works on free anonymous proxycheck.io tier", async () => {
  const ip = "192.0.2.170";
  let called = 0;
  const result = await detectNetworkRisk(ip, {
    fetcher: async (url) => {
      called += 1;
      const u = new URL(url);
      assert.equal(u.origin, "https://proxycheck.io");
      assert.equal(u.pathname, "/v3/" + ip);
      assert.equal(u.searchParams.has("key"), false);
      return {ok:true,json:async()=>({status:"ok",[ip]:{detections:{
        vpn:true,proxy:false,tor:false,hosting:false,anonymous:true,confidence:92
      }}})};
    },
  });
  assert.equal(called, 1);
  assert.equal(result.vpn, true);
  assert.equal(result.provider, "proxycheck-v3");
});

test("only region/country location is exposed from proxycheck geography",()=>{
 const ip="203.0.113.40";
 const result=parseProxycheckV3({status:"ok",[ip]:{location:{city_name:"Example City",region_name:"Example Region",country_name:"Example Country",latitude:1,longitude:2,postal_code:"12345"},detections:{vpn:false}}},ip);
 assert.deepEqual(result.location,{region:"Example Region",country:"Example Country"});
 assert.equal(parseProxycheckV3({status:"denied"},ip).location,null);
});

test("Admin location: ipwho.is primary, region/country only",async()=>{
 const ip="45.33.32.200";
 const urls=[];
 const location=await lookupIpLocation(ip,{fetcher:async(url)=>{
  urls.push(String(url));
  return {ok:true,json:async()=>({success:true,city:"Perris Valley",region:"California",
   country:"United States",latitude:33.7,longitude:-117.2,postal:"92570",
   connection:{isp:"Example ISP"}})};
 }});
 assert.deepEqual(location,{region:"California",country:"United States"});
 assert.deepEqual(urls,["https://ipwho.is/"+ip]);
 assert.equal(parseIpwhoLocation({success:false,city:"X"}),null);
 assert.equal(parseIpwhoLocation({city:"X"}),null);
 assert.equal(parseIpwhoLocation({success:true,city:42}),null);
 assert.equal(parseIpwhoLocation({success:true,city:"Perris Valley"}),null,
  "city alone must never surface");
});

test("Admin location: ipwho failure falls back to ProxyCheck, both down is null",async()=>{
 const ip="45.33.32.201";
 const urls=[];
 const location=await lookupIpLocation(ip,{key:"test-key",fetcher:async(url)=>{
  urls.push(String(url));
  if(String(url).startsWith("https://ipwho.is/"))
   return {ok:true,json:async()=>({success:false,message:"reserved"})};
  return {ok:true,json:async()=>({status:"ok",[ip]:{location:{
   city_name:"Menifee",region_name:"California",country_name:"United States"},
   detections:{vpn:false}}})};
 }});
 assert.deepEqual(location,{region:"California",country:"United States"});
 assert.equal(urls.length,2);
 assert.match(urls[1],/^https:\/\/proxycheck\.io\/v3\/45\.33\.32\.201\?/);
 assert.equal(await lookupIpLocation("45.33.32.202",
  {fetcher:async()=>{throw Error("provider down")}}),null);
 assert.equal(await lookupIpLocation("192.168.1.5",
  {fetcher:async()=>{throw Error("must not be called")}}),null);
});

test("Admin UI shows region/country only, no city, no approx wording",async()=>{
 const {readFileSync}=await import("node:fs");
 const ui=readFileSync(new URL("../src/admin/AdminPortal.jsx",import.meta.url),"utf8");
 assert.ok(ui.includes("[location.region,location.country]"));
 assert.ok(!ui.includes("location.city"),"Admin UI must not display provider city");
 assert.doesNotMatch(ui,/approx/i,"Admin UI must not use approx wording for location");
});
