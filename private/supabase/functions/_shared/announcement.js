// Shared announcement shape: admin-set banner shown on the Play screen.
// Links are site paths only, never external URLs.
export function normalizeAnnouncement(value){
 if(!value||typeof value!=='object')return null;
 const title=typeof value.title==='string'?value.title.trim().slice(0,120):'';
 if(!title)return null;
 const body=typeof value.body==='string'?value.body.trim().slice(0,300):'';
 const url=typeof value.url==='string'&&/^\/[A-Za-z0-9/_?=&%#.-]*$/.test(value.url)?value.url:null;
 const updatedAt=typeof value.updatedAt==='string'?value.updatedAt:'';
 return {title,body,url,updatedAt};
}
