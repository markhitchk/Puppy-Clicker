// The public demo lives at /demo — just the path, no query needed.
// The older /play?demo=1 link and the legacy /play?=demo link (empty
// query key) are still accepted so old shared links keep working.
// This only selects the isolated sample component; it never relaxes the
// authentication gate for the real /play app.
export function isPlayDemoRoute(pathname, search = "") {
 if(pathname==="/demo"||pathname==="/demo/")return true;
 if(pathname!=="/play")return false;
 const params=new URLSearchParams(search);
 const demo=params.getAll("demo");
 const legacy=params.getAll("");
 if(demo.length===1&&demo[0]==="1"&&legacy.length===0)return true;
 if(legacy.length===1&&legacy[0]==="demo"&&demo.length===0)return true;
 return false;
}
