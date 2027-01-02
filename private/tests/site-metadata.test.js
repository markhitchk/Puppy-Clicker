import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";

const html=readFileSync(new URL("../../index.html",import.meta.url),"utf8");
const meta=(attribute,key)=>{
 const opening=html.match(new RegExp('<meta\\s+'+attribute+'="'+key+'"[^>]*>'));
 return opening?.[0]?.match(/content="([^"]*)"/)?.[1]??null;
};

test("Puppy Clicker homepage has meaningful SEO title and description",()=>{
 const title=html.match(/<title>([^<]+)<\/title>/)?.[1];
 const description=meta("name","description");
 assert.match(title,/^Puppy Clicker/);
 assert.match(title,/Tap, Collect/);
 assert.match(description,/Tap for Treats/);
 assert.match(description,/V1 and V2 puppies/);
 assert.match(description,/try the free demo/);
 assert.ok(description.length<=160,"Search description should remain concise");
 assert.doesNotMatch(description,/React web edition/i);
});

test("Open Graph and Twitter social previews match the search metadata",()=>{
 const title=html.match(/<title>([^<]+)<\/title>/)?.[1];
 const description=meta("name","description");
 assert.equal(meta("property","og:site_name"),"Puppy Clicker");
 assert.equal(meta("property","og:type"),"website");
 assert.equal(meta("property","og:title"),title);
 assert.equal(meta("property","og:description"),description);
 assert.equal(meta("name","twitter:card"),"summary_large_image");
 assert.equal(meta("name","twitter:title"),title);
 assert.equal(meta("name","twitter:description"),description);
 // Site OG card: build-generated transparent 1200x630 logo card,
 // not the 1024x1024 / 920KB logo file itself.
 const image="https://puppy-clicker.vercel.app/assets/share/site-v1.png";
 assert.equal(meta("property","og:image"),image);
 assert.equal(meta("property","og:image:secure_url"),image);
 assert.equal(meta("property","og:image:type"),"image/png");
 assert.equal(meta("property","og:image:width"),"1200");
 assert.equal(meta("property","og:image:height"),"630");
 assert.equal(meta("property","og:image:alt"),"Puppy Clicker game logo");
 assert.equal(meta("property","og:url"),"https://puppy-clicker.vercel.app/");
 assert.equal(meta("name","robots"),"index, follow");
 assert.equal(meta("name","twitter:image"),image);
 assert.equal(meta("name","twitter:image:alt"),"Puppy Clicker game logo");
 assert.ok(existsSync(new URL("../../public/assets/logos/puppy_clicker.png",import.meta.url)));
 assert.match(html,/rel="icon"/);
 assert.match(html,/rel="apple-touch-icon"/);
 // Home canonical only: middleware replaces it per-route
 // (applyPuppySharePreview), so /play etc. never canonicalize home.
 assert.match(html,/rel="canonical" href="https:\/\/puppy-clicker\.vercel\.app\/" \/>/);
 assert.equal((html.match(/rel="canonical"/g)||[]).length,1);
});
