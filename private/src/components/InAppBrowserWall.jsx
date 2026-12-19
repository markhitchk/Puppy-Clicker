import React,{useRef,useState} from 'react';

// Shown instead of the game when the site is opened inside a social app's
// built-in browser (Snapchat, Instagram, TikTok, ...). Those webviews
// inject scripts that error on every page and restrict storage the game
// needs, so players are asked to reopen the link in a real browser.
// Self-contained inline styles: this screen must render even if nothing
// else on the site can.
const styles={
 page:{position:'relative',minHeight:'100dvh',display:'grid',placeItems:'center',background:'radial-gradient(640px 420px at 50% -8%,rgba(0,229,255,.18),transparent 62%),radial-gradient(720px 480px at 50% 112%,rgba(124,108,255,.14),transparent 64%),linear-gradient(170deg,#0b1226,#070b1d 58%,#0a0d24)',color:'#eaf6fb',fontFamily:'system-ui,-apple-system,"Segoe UI",sans-serif',padding:'24px 16px',boxSizing:'border-box'},
 card:{position:'relative',width:'100%',maxWidth:430,background:'linear-gradient(160deg,rgba(0,229,255,.16),rgba(25,28,43,.42) 44%,rgba(16,19,31,.48))',border:'1px solid rgba(255,92,122,.85)',borderRadius:24,padding:'26px 22px',display:'grid',gap:14,justifyItems:'center',textAlign:'center',backdropFilter:'blur(22px) saturate(1.55)',WebkitBackdropFilter:'blur(22px) saturate(1.55)',animation:'pup-error-card-flash .9s ease-in-out infinite'},
 logo:{width:84,height:84,objectFit:'contain',filter:'grayscale(.35) drop-shadow(0 10px 16px rgba(0,0,0,.45))'},
 title:{fontSize:22,lineHeight:1.25,margin:0},
 body:{fontSize:14.5,lineHeight:1.55,color:'#c4dcea',margin:0},
 steps:{textAlign:'left',fontSize:14.5,lineHeight:1.6,color:'#eaf6fb',margin:0,paddingLeft:22,display:'grid',gap:5,justifySelf:'stretch'},
 button:{minHeight:46,width:'100%',border:'1px solid #7de3ef',borderRadius:11,background:'#8debf2',color:'#122b3a',fontWeight:800,fontSize:14.5,cursor:'pointer',padding:'10px 14px'},
 url:{width:'100%',boxSizing:'border-box',background:'#0a141f',border:'1px solid #2b4a63',borderRadius:9,color:'#9fd8e8',fontSize:12.5,padding:'9px 10px',textAlign:'center'},
 note:{fontSize:12.5,lineHeight:1.5,color:'#8fb2c5',margin:0},
};
export default function InAppBrowserWall({app}){
 const [copied,setCopied]=useState(false);
 const urlRef=useRef(null);
 const url=typeof window!=='undefined'?window.location.href:'https://puppy-clicker.vercel.app/';
 async function copyLink(){
  try{await navigator.clipboard.writeText(url);setCopied(true);return;}catch{}
  const field=urlRef.current;
  if(field){field.focus();field.select();try{document.execCommand('copy');setCopied(true);}catch{}}
 }
 return <main style={styles.page}>
  <style>{`
   @keyframes pup-error-card-flash{0%,100%{box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 24px 70px rgba(0,0,0,.55),0 0 18px rgba(255,60,90,.25)}50%{box-shadow:inset 0 1px 0 rgba(255,255,255,.25),0 24px 70px rgba(0,0,0,.55),0 0 46px rgba(255,40,70,.75),0 0 0 2px rgba(255,70,90,.8)}}
   @keyframes pup-error-page-flash{0%,100%{opacity:.25}50%{opacity:1}}
   .pup-inapp-page-flash{position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 0 2px rgba(255,70,90,.9),inset 0 0 70px rgba(255,40,70,.55);animation:pup-error-page-flash 1.5s ease-in-out .45s infinite}
   @media (prefers-reduced-motion:reduce){.pup-inapp-page-flash{animation:none;opacity:.7}}
  `}</style>
  <div className="pup-inapp-page-flash" aria-hidden="true"/>
  <div style={styles.card} role="alertdialog" aria-labelledby="inapp-wall-title" aria-describedby="inapp-wall-body">
   <img style={styles.logo} src="/assets/logos/puppy_clicker.png" alt="" width="84" height="84"/>
   <h1 id="inapp-wall-title" style={styles.title}>Puppy Clicker needs a real browser</h1>
   <p id="inapp-wall-body" style={styles.body}>
    You opened the game inside <strong>{app}</strong>. Its built-in browser can&apos;t run the game
    properly — it causes errors and can lose your sign-in and progress. It only takes a few seconds to switch:
   </p>
   <ol style={styles.steps}>
    <li>Tap the <strong>⋯</strong> menu or the <strong>share</strong> icon in {app}.</li>
    <li>Choose <strong>“Open in Browser”</strong> (or “Open in Safari” / “Open in Chrome”).</li>
    <li>Sign in there — your Pup Account and progress are the same.</li>
   </ol>
   <button type="button" style={styles.button} onClick={copyLink}>{copied?<><i className="fas fa-check" aria-hidden="true"/> Link copied</>:'Copy the game link'}</button>
   <input ref={urlRef} style={styles.url} value={url} readOnly aria-label="Game link" onFocus={e=>e.target.select()}/>
   <p style={styles.note}>No “Open in Browser” option? Copy the link above and paste it into Safari or Chrome.</p>
  </div>
 </main>;
}
