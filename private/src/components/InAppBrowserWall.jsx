import React,{useState} from 'react';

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
 const [copied,setCopied]=useState(false);
 const copyLink=async()=>{
  const url=window.location.href;
  try{await navigator.clipboard.writeText(url);setCopied(true);}
  catch{
   const input=document.createElement('textarea');
   input.value=url;input.style.position='fixed';input.style.opacity='0';
   document.body.appendChild(input);input.select();
   try{document.execCommand('copy');setCopied(true);}catch{setCopied(false);}
   input.remove();
  }
 };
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
   <h1 id="inapp-wall-title" style={styles.title}>Unsupported browser</h1>
   <p id="inapp-wall-body" style={styles.body}>
    You opened Puppy Clicker inside <strong>{app}</strong>, and its built-in browser isn&apos;t supported —
    it can cause errors and lose your sign-in and progress. The game is <strong>free</strong> and you
    <strong> don&apos;t need an email</strong> to play the demo. Open this link in Chrome or Safari instead:
   </p>
   <ol style={styles.steps}>
    <li>Tap <strong>Copy link</strong> below.</li>
    <li>Open <strong>Chrome</strong> or <strong>Safari</strong> and paste the link — or tap the <strong>⋯</strong> menu / <strong>share</strong> icon in {app} and choose <strong>“Open in Browser”</strong>.</li>
    <li>Tap <strong>Demo</strong> to play free, or sign in — your Pup Account and progress are the same.</li>
   </ol>
   <button type="button" onClick={copyLink} style={{...styles.button,cursor:'pointer',fontFamily:'inherit'}}>
    <i className={copied?'fas fa-check':'fas fa-copy'} aria-hidden="true"/> {copied?'Link copied — paste it in Chrome or Safari':'Copy link'}
   </button>
  </div>
 </main>;
}
