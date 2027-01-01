import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createServer} from 'vite';
const server=await createServer({server:{middlewareMode:true,hmr:false},logLevel:'silent'});
test.after(()=>server.close());
const {default:Activity}=await server.ssrLoadModule('/private/src/admin/AdminActivity.jsx');
const {default:Dialog}=await server.ssrLoadModule('/private/src/admin/AdminRestrictionDialog.jsx');
test('activity display renders friendly accounts, devices, and error explanations without JSON',()=>{
 const html=renderToStaticMarkup(React.createElement(Activity,{filter:'all',onFilter(){},activity:{
  sessions:[{id:'s',account_uuid:'a',accountName:'Test Pup',user_agent:'Windows NT 10.0 Chrome/156.0',path:'/play',last_seen_at:new Date().toISOString()}],
  events:[{id:1,event_code:'login_failed',outcome:'failure',source:'server',login_hint:'NewPup',error_code:'PUP_SIGNIN_INVALID',provider:'password',path:'/account'}],
  androidDevices:[{id:'d',device_model:'Samsung A17',accountName:'Test Pup',platform:'Android',active:true}]
 }}));
 assert.match(html,/Website connections/);assert.match(html,/Test Pup/);assert.match(html,/Windows computer/);
 assert.match(html,/Sign-in failed/);assert.match(html,/Wrong username or password/);
 assert.match(html,/Verified by account server/);assert.match(html,/Samsung A17/);assert.doesNotMatch(html,/<code>|\{&quot;/);
});
test('suspension dialog has duration controls and no permanent suspension option',()=>{
 const html=renderToStaticMarkup(React.createElement(Dialog,{user:{username:'TestPup'},type:'suspension',busy:false,onClose(){},onSubmit(){}}));
 assert.match(html,/<dialog/);assert.match(html,/Public reason/);assert.match(html,/24 hours/);
 assert.match(html,/Custom end time/);assert.match(html,/Confirm suspension/);assert.doesNotMatch(html,/value="permanent"/);
});
test('ban dialog explicitly allows a permanent ban',()=>{
 const html=renderToStaticMarkup(React.createElement(Dialog,{user:{username:'TestPup'},type:'ban',busy:false,onClose(){},onSubmit(){}}));
 assert.match(html,/value="permanent"/);assert.match(html,/Confirm ban/);
});

test('error view shows failures only and clear counts with readable explanations',()=>{
 const html=renderToStaticMarkup(React.createElement(Activity,{filter:'errors',onFilter(){},activity:{summary:{errors24h:8},events:[{id:1,event_code:'service_error',outcome:'failure',source:'server',error_code:'PUP_AUTH_REQUIRED'},{id:2,event_code:'service_error',outcome:'failure',source:'server',error_code:'CLOUD_SAVE_CONFLICT'},{id:3,event_code:'login_success',outcome:'success',source:'server'}]}}));
 assert.match(html,/Errors in the last 24 hours/);assert.match(html,/2 matching records · 8 total failures/);assert.match(html,/Sign in to your Paw ID to continue/);assert.match(html,/cloud progress changed on another device/);assert.doesNotMatch(html,/Sign-in succeeded/);
});
