// Detection for social apps' built-in (in-app) browsers. These webviews
// inject their own scripts into pages (which fire window errors the site's
// reporter then logs as BROWSER_RUNTIME_ERROR) and restrict storage and
// APIs the game relies on, so the site shows a wall asking the player to
// open the link in a real browser instead. Detection is user-agent based:
// every major in-app browser stamps its app name into the UA string.
const IN_APP_BROWSERS=[
 ['Snapchat',/Snapchat/i],
 ['Instagram',/Instagram/i],
 ['Messenger',/MessengerForiOS|MessengerForAndroid|\[FBAN\/Messenger/i],
 ['Facebook',/FBAN|FBAV|FB_IAB/i],
 ['TikTok',/musical_ly|BytedanceWebview|TikTok/i],
 ['X',/Twitter for|Twitter\//i],
 ['LINE',/ Line\//i],
 ['WeChat',/MicroMessenger/i],
 ['Discord',/Discord\//i],
 ['Reddit',/Reddit\//i],
 ['Pinterest',/Pinterest/i],
 ['LinkedIn',/LinkedInApp/i],
 ['KakaoTalk',/KAKAOTALK/i],
];
export function detectInAppBrowser(userAgent=''){
 const ua=String(userAgent??'');
 for(const [app,pattern] of IN_APP_BROWSERS){
  if(pattern.test(ua))return app;
 }
 return null;
}
export function currentInAppBrowser(environment=globalThis){
 return detectInAppBrowser(environment?.navigator?.userAgent??'');
}
