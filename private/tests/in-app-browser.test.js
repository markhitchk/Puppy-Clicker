import test from 'node:test';
import assert from 'node:assert/strict';
import {detectInAppBrowser} from '../src/game/web/inAppBrowser.js';

const UA={
 snapchat:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Snapchat/14.33.1.0 (like Safari/8621.3.11.10.3, panda)',
 instagram:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 352.0.0.0.0 (iPhone16,2; iOS 18_6; en_US; en-US; scale=3.00; 1290x2796; 665443109) NW/3',
 facebook:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/480.0.0.55.71;]',
 tiktok:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1 musical_ly_38.2.0 JsSdk/1.0 NetType/WIFI Channel/App Store ByteLocale/en Region/US ByteFullLocale/en',
 wechat:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.52(0x1800342c) NetType/WIFI Language/en',
 discord:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1 Discord/262.0',
 safari:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1',
 chromeAndroid:'Mozilla/5.0 (Linux; Android 15; SM-A176U1) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36',
 chromeDesktop:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
 edgeDesktop:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0',
};

test('social in-app browsers are detected by name',()=>{
 assert.equal(detectInAppBrowser(UA.snapchat),'Snapchat');
 assert.equal(detectInAppBrowser(UA.instagram),'Instagram');
 assert.equal(detectInAppBrowser(UA.facebook),'Facebook');
 assert.equal(detectInAppBrowser(UA.tiktok),'TikTok');
 assert.equal(detectInAppBrowser(UA.wechat),'WeChat');
 assert.equal(detectInAppBrowser(UA.discord),'Discord');
});

test('real browsers are not flagged',()=>{
 assert.equal(detectInAppBrowser(UA.safari),null);
 assert.equal(detectInAppBrowser(UA.chromeAndroid),null);
 assert.equal(detectInAppBrowser(UA.chromeDesktop),null);
 assert.equal(detectInAppBrowser(UA.edgeDesktop),null);
 assert.equal(detectInAppBrowser(''),null);
 assert.equal(detectInAppBrowser(undefined),null);
 assert.equal(detectInAppBrowser(null),null);
});

import {readFileSync} from 'node:fs';
test('unsupported-browser popup explains free demo, no email, and copy link',()=>{
 const wall=readFileSync(new URL('../src/components/InAppBrowserWall.jsx',import.meta.url),'utf8');
 assert.match(wall,/Unsupported browser/);
 assert.match(wall,/don&apos;t need an email/);
 assert.match(wall,/Copy link/);
 assert.match(wall,/navigator\.clipboard\.writeText/);
 assert.match(wall,/role="alertdialog"/);
});
