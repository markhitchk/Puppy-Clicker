import React from 'react';

// Shown instead of the game when the site is opened inside a social app's
// built-in browser (Snapchat, Instagram, TikTok, ...). Those webviews
// inject scripts that error on every page and restrict storage the game
// needs, so players are asked to reopen the link in a real browser.
// Self-contained inline styles: this screen must render even if nothing
// else on the site can.
const styles={
 page:{position:'relative',height:'100vh',maxHeight:'100dvh',overflow:'hidden',display:'grid',placeItems:'center',background:'radial-gradient(640px 420px at 50% -8%,rgba(0,229,255,.18),transparent 62%),radial-gradient(720px 480px at 50% 112%,rgba(124,108,255,.14),transparent 64%),linear-gradient(170deg,#0b1226,#070b1d 58%,#0a0d24)',color:'#eaf6fb',fontFamily:'system-ui,-apple-system,"Segoe UI",sans-serif',padding:'12px',boxSizing:'border-box'},
 card:{position:'relative',width:'100%',maxWidth:430,maxHeight:'calc(100dvh - 24px)',overflowY:'auto',boxSizing:'border-box',background:'linear-gradient(160deg,rgba(0,229,255,.16),rgba(25,28,43,.42) 44%,rgba(16,19,31,.48))',border:'1px solid rgba(255,92,122,.85)',borderRadius:24,padding:'18px 20px',display:'grid',gap:10,justifyItems:'center',textAlign:'center',backdropFilter:'blur(22px) saturate(1.55)',WebkitBackdropFilter:'blur(22px) saturate(1.55)'},
 logo:{width:64,height:64,objectFit:'contain',filter:'grayscale(.35) drop-shadow(0 10px 16px rgba(0,0,0,.45))'},
 title:{fontSize:22,lineHeight:1.25,margin:0},
 body:{fontSize:14.5,lineHeight:1.55,color:'#c4dcea',margin:0},
 steps:{textAlign:'left',fontSize:14.5,lineHeight:1.6,color:'#eaf6fb',margin:0,paddingLeft:22,display:'grid',gap:5,justifySelf:'stretch'},
 button:{minHeight:46,width:'100%',boxSizing:'border-box',border:'1px solid #7de3ef',borderRadius:11,background:'#8debf2',color:'#122b3a',fontWeight:800,fontSize:14.5,padding:'10px 14px',textDecoration:'none',display:'flex',alignItems:'center',justifyContent:'center',gap:8},
};
export default function InAppBrowserWall({app}){
 return <main style={styles.page}>
  <style>{`
   @keyframes pup-error-card-flash{0%,100%{box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 24px 70px rgba(0,0,0,.55),0 0 18px rgba(255,60,90,.25)}50%{box-shadow:inset 0 1px 0 rgba(255,255,255,.25),0 24px 70px rgba(0,0,0,.55),0 0 46px rgba(255,40,70,.75),0 0 0 2px rgba(255,70,90,.8)}}
   @keyframes pup-error-page-flash{0%,100%{opacity:.25}50%{opacity:1}}
   .pup-inapp-page-flash{position:fixed;inset:0;z-index:99998;pointer-events:none;box-shadow:inset 0 0 0 3px rgba(255,70,90,.95),inset 0 0 80px rgba(255,40,70,.6);animation:pup-error-page-flash 1.5s ease-in-out .45s infinite!important}
   .pup-inapp-card{animation:pup-error-card-flash .9s ease-in-out infinite!important}
  `}</style>
  <div className="pup-inapp-page-flash" aria-hidden="true"/>
  <div className="pup-inapp-card" style={styles.card} role="alertdialog" aria-labelledby="inapp-wall-title" aria-describedby="inapp-wall-body">
   <img style={styles.logo} src="/assets/logos/puppy_clicker.png" alt="" width="64" height="64"/>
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
   <a href="/" style={styles.button}><i className="fas fa-house" aria-hidden="true"/> Back to Home</a>
  </div>
 </main>;
}
