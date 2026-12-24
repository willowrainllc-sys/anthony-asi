export const config={maxDuration:30};
// ASI-FEED-TV-6 embedded-live fix (Anthony 2026-12-24: channels not live
// in the app embedded). Diagnosis: TV-5 resolver did 3 sequential fetches
// per channel (live page + oEmbed + embed check = 30) AFTER awaiting RSS,
// so from Vercel most channels timed out/throttled to tap-only (live check
// 2026-12-24 16:26 CST: only 3/12 embedded while 9/12 were actually live).
// Client also shuffled tap-only cards first and embeds had no autoplay.
// TV-6: ONE fetch per channel, concurrent with RSS; live proof = canonical
// watch URL on /live + isLive flag + official channelId in page (no oEmbed,
// no embed-check fetch). Retry once with mobile UA only on fetch failure /
// consent wall. Embed = specific live video, autoplay muted playsinline so
// it is actually playing in-app (tap player to unmute). Permanent
// live_stream fallback only for 24/7 channels verified embeddable
// 2026-12-24 (Bloomberg/CNBC/Newsmax/Yahoo). Else honest tap card, no badge.
// Official IDs verified from youtube.com/@handle canonical (Bloomberg/
// LiveNOW by channel page; their handles resolve to other channels).
const CHANNELS=[
 {name:"Bloomberg Television",kind:"Stocks & markets",id:"UCIALMKvObZNtJ6AmdCLP7Lg",perm:true},
 {name:"CNBC",kind:"Stocks & business",id:"UCvJJ_dzjViJCoLf5uKUTwoA",perm:true},
 {name:"Fox News",kind:"Political",id:"UCXIJgqnII2ZOINSWNOGFThA"},
 {name:"Fox Business",kind:"Stocks & political",id:"UCCXoCcu9Rp7NPbTzIvogpZg"},
 {name:"Newsmax",kind:"Political",id:"UCx6h-dWzJ5NpAlja1YsApdg",perm:true},
 {name:"Real America's Voice",kind:"Political",id:"UCMGZ8pfQHgZ6Yj0-92PMENg"},
 {name:"RSBN",kind:"Political",id:"UCnpTPx4qyTsKX_pup3D6KBA"},
 {name:"The First TV",kind:"Political",id:"UCM_Wk2jiIwkoXu8Z5G5yjtg"},
 {name:"LiveNOW from FOX",kind:"Political \u00b7 breaking",id:"UCJg9wBPyKMNA5sRDnvzmkdg"},
 {name:"Fox Weather",kind:"Live weather",id:"UC1FbPiXx59_ltnFVx7IxWow"},
 {name:"Schwab Network",kind:"Stocks \u00b7 market hours",id:"UCqoSrYgusd8ZddtMoWhjHYA"},
 {name:"tastylive",kind:"Stocks \u00b7 market hours",id:"UCLJiSMXJ9K-1AOTqIqdXJgQ"},
 {name:"Yahoo Finance",kind:"Stocks",id:"UCEAZeUIeJs0IjQiqTCdVSIg",perm:true},
 {name:"Cheddar",kind:"Stocks & business",id:"UC04KsGq3npibMCE9Td3mVDg"},
 {name:"Bloomberg Tech",kind:"Tech",id:"UCrM7B7SL_g1edFOnmj-SDKg"},
 {name:"NASA",kind:"Tech \u00b7 space",id:"UCLA_DiR1FfKNvjuUpBHmylQ"},
];
const EMBED_Q="autoplay=1&mute=1&playsinline=1&rel=0";
const UAS=[
 {"user-agent":"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36","accept-language":"en-US,en;q=0.9",accept:"text/html"},
 {"user-agent":"Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1","accept-language":"en-US,en;q=0.9",accept:"text/html",cookie:"CONSENT=YES+cb"},
];
async function liveHtml(id:string){
 for(const ua of UAS){
  try{
   const r=await fetch(`https://www.youtube.com/channel/${id}/live?hl=en&gl=US&bpctr=9999999999&has_verified=1`,{headers:ua,signal:AbortSignal.timeout(8000)});
   if(!r.ok)continue;
   const html=await r.text();
   if(html.includes(id)||html.includes('"isLive"'))return html; // real page, not consent wall
  }catch{}
 }
 return "";
}
async function resolveAll(){
 const out:any[]=[];
 for(let i=0;i<CHANNELS.length;i+=4)out.push(...await Promise.all(CHANNELS.slice(i,i+4).map(resolveLive)));
 return out;
}
async function resolveLive(c:any){
 const html=await liveHtml(c.id);
 const tap={name:c.name,kind:c.kind,live:false,via:html?"no-live":"fetch-fail",url:`https://www.youtube.com/channel/${c.id}/live`};
 const canon=html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})"/);
 const isLive=html.includes('"isLive":true')||html.includes('"isLiveNow":true');
 if(canon&&isLive&&html.includes(c.id)){
  const t=html.match(/<title>([^<]+)<\/title>/);
  return {name:c.name,kind:c.kind,live:true,via:"resolver",videoId:canon[1],title:t?t[1].replace(/ - YouTube$/,"").replace(/&amp;/g,"&").replace(/&#39;/g,"'"):"",embed:`https://www.youtube-nocookie.com/embed/${canon[1]}?${EMBED_Q}`};
 }
 if(c.perm)return {name:c.name,kind:c.kind,live:true,via:"perm",embed:`https://www.youtube-nocookie.com/embed/live_stream?channel=${c.id}&${EMBED_Q}`};
 return tap;
}
// Rotate order every 5 minutes so the rail switches up on refresh.
const rotate=(arr:any[],bucket:number)=>arr.length<2?arr:arr.map((_,i)=>arr[(i+bucket)%arr.length]);
const SOURCES=[
 ["BBC World","world","https://feeds.bbci.co.uk/news/world/rss.xml"],
 ["BBC Technology","technology","https://feeds.bbci.co.uk/news/technology/rss.xml"],
 ["BBC Business","business","https://feeds.bbci.co.uk/news/business/rss.xml"],
 ["The Guardian World","world","https://www.theguardian.com/world/rss"],
 ["NPR News","news","https://feeds.npr.org/1001/rss.xml"],
 ["Al Jazeera","world","https://www.aljazeera.com/xml/rss/all.xml"],
 ["The Verge","technology","https://www.theverge.com/rss/index.xml"],
 ["Ars Technica","technology","https://feeds.arstechnica.com/arstechnica/index"],
];
const dec=(s="")=>s.replace(/<!\[CDATA\[|\]\]>/g,"").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&#0?39;|&apos;/g,"'").replace(/&nbsp;/g," ").trim();
const strip=(s="")=>dec(s).replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim();
const tag=(x,n)=>{const m=x.match(new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`,"i"));return m?dec(m[1]):""};
function image(x){
 const pats=[/<media:content[^>]+url="([^"]+)"/i,/<media:thumbnail[^>]+url="([^"]+)"/i,/<enclosure[^>]+url="([^"]+)"[^>]+type="image/i,/<enclosure[^>]+type="image[^"]*"[^>]+url="([^"]+)"/i,/<img[^>]+src="([^"]+)"/i,/<media:content[^>]+url='([^']+)'/i];
 for(const p of pats){const m=x.match(p);if(m)return dec(m[1]).replace(/^http:/,"https:").replace("/standard/240/","/standard/976/");}
 return "";
}
async function load([source,topic,url]:any){
 try{
  const r=await fetch(url,{headers:{"user-agent":"AnthonyASI Feed/1.0"},signal:AbortSignal.timeout(8000)});
  if(!r.ok)return[];
  const xml=await r.text();
  const items=xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi)||[];
  return items.slice(0,12).map((x,i)=>{
   const title=strip(tag(x,"title"));
   let link=tag(x,"link"); if(!link){const m=x.match(/<link[^>]+href="([^"]+)"/i);link=m?dec(m[1]):"";}
   const body=strip(tag(x,"description")||tag(x,"summary")||tag(x,"content"));
   const img=image(x);
   return {id:`${source}-${i}-${link}`,title,body:body&&body.toLowerCase()!==title.toLowerCase()?body.slice(0,220):"",link,source,topic,publishedAt:tag(x,"pubDate")||tag(x,"published")||tag(x,"updated"),image:img,media:img?{image:img}:{}};
  }).filter((c:any)=>c.title&&c.link);
 }catch{return[]}
}
export default async function handler(req:any,res:any){
 res.setHeader("access-control-allow-origin","*");
 res.setHeader("cache-control","public, s-maxage=60, stale-while-revalidate=120");
 const [all,resolved]=await Promise.all([Promise.all(SOURCES.map(load)).then(a=>a.flat()),resolveAll()]);
 const seen=new Set<string>(); const cards:any[]=[];
 for(const c of all.sort((a:any,b:any)=>(Date.parse(b.publishedAt)||0)-(Date.parse(a.publishedAt)||0))){
  const k=c.title.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  if(seen.has(k))continue; seen.add(k); cards.push(c);
 }
 // Interleave sources round-robin (newest first inside each source) so the
 // feed switches up instead of opening with one source's block. Image posts
 // keep a small edge inside their source queue only.
 const bySource=new Map<string,any[]>();
 for(const c of cards){const q=bySource.get(c.source)||[];q.push(c);bySource.set(c.source,q);}
 for(const q of bySource.values())q.sort((a,b)=>(b.image?1:0)-(a.image?1:0));
 const mixed:any[]=[];let more=true;
 while(more){more=false;for(const q of bySource.values()){const c=q.shift();if(c){mixed.push(c);more=true;}}}
 const bucket=Math.floor(Date.now()/300000); // 5-minute rotation bucket
 return res.status(200).json({ok:true,generatedAt:new Date().toISOString(),rotateBucket:bucket,tv:"ASI-FEED-TV-7",liveCount:resolved.filter((c:any)=>c.live).length,channels:[...rotate(resolved.filter((c:any)=>c.live),bucket),...rotate(resolved.filter((c:any)=>!c.live),bucket)],topics:["world","technology","business","news"],cards:rotate(mixed.slice(0,40),bucket%7)});
}
