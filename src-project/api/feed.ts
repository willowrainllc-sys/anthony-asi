export const config={maxDuration:30};
// ASI-FEED-TV-5 fuller rail (Anthony: wait fuller TV rail, 2026-12-24).
// Always-on: only permanent embeds verified 2026-12-24 referer test.
// Resolver: official channel IDs verified from youtube.com/@handle canonical
// (Bloomberg/LiveNOW by channel page; @BloombergTelevision and
// @LiveNOWfromFOX handles resolve to OTHER channels -- never use them).
// No API key: fetch youtube.com/channel/<id>/live, require isLive + videoId,
// oEmbed author must match expected channel, embed must not be unavailable.
// Any gate fails -> tap-to-open official channel card, NO live badge.
const ALWAYS=[
 {name:"Bloomberg Television",kind:"Stocks & markets",live:true,embed:"https://www.youtube-nocookie.com/embed/live_stream?channel=UCIALMKvObZNtJ6AmdCLP7Lg&rel=0"},
 {name:"CNBC",kind:"Stocks & business",live:true,embed:"https://www.youtube-nocookie.com/embed/live_stream?channel=UCvJJ_dzjViJCoLf5uKUTwoA&rel=0"},
];
const RESOLVER=[
 {name:"Fox News",kind:"Political",id:"UCXIJgqnII2ZOINSWNOGFThA",author:"Fox News"},
 {name:"Fox Business",kind:"Stocks & political",id:"UCCXoCcu9Rp7NPbTzIvogpZg",author:"Fox Business"},
 {name:"Newsmax",kind:"Political",id:"UCx6h-dWzJ5NpAlja1YsApdg",author:"Newsmax"},
 {name:"Real America's Voice",kind:"Political",id:"UCMGZ8pfQHgZ6Yj0-92PMENg",author:"Real America's Voice"},
 {name:"LiveNOW from FOX",kind:"Political · breaking",id:"UCJg9wBPyKMNA5sRDnvzmkdg",author:"LiveNOW from FOX"},
 {name:"Schwab Network",kind:"Stocks · market hours",id:"UCqoSrYgusd8ZddtMoWhjHYA",author:"Schwab Network"},
 {name:"tastylive",kind:"Stocks · market hours",id:"UCLJiSMXJ9K-1AOTqIqdXJgQ",author:"tastylive"},
 {name:"Yahoo Finance",kind:"Stocks",id:"UCEAZeUIeJs0IjQiqTCdVSIg",author:"Yahoo Finance"},
 {name:"Bloomberg Tech",kind:"Tech",id:"UCrM7B7SL_g1edFOnmj-SDKg",author:"Bloomberg Tech"},
 {name:"NASA",kind:"Tech · space",id:"UCLA_DiR1FfKNvjuUpBHmylQ",author:"NASA"},
];
const UA={"user-agent":"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/143 Safari/537.36","accept-language":"en-US"};
async function resolveLive(c:any){
 const tap={name:c.name,kind:c.kind,live:false,url:`https://www.youtube.com/channel/${c.id}/live`};
 try{
  const r=await fetch(`https://www.youtube.com/channel/${c.id}/live`,{headers:UA,signal:AbortSignal.timeout(6000)});
  if(!r.ok)return tap;
  const html=await r.text();
  if(!html.includes('"isLive":true')&&!html.includes('"isLiveNow":true'))return tap;
  const m=html.match(/"videoId":"([\w-]{11})"/); if(!m)return tap;
  const vid=m[1];
  const o=await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent("https://www.youtube.com/watch?v="+vid)}&format=json`,{headers:UA,signal:AbortSignal.timeout(6000)});
  if(!o.ok)return tap;
  const oj:any=await o.json();
  if(oj.author_name!==c.author)return tap; // never unofficial rebroadcast
  const e=await fetch(`https://www.youtube-nocookie.com/embed/${vid}?rel=0`,{headers:{...UA,referer:"https://anthonyasi.com/"},signal:AbortSignal.timeout(6000)});
  if(!e.ok||(await e.text()).includes("This video is unavailable"))return tap;
  return {name:c.name,kind:c.kind,live:true,videoId:vid,title:oj.title||"",embed:`https://www.youtube-nocookie.com/embed/${vid}?rel=0`};
 }catch{return tap}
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
 res.setHeader("cache-control","public, s-maxage=120, stale-while-revalidate=300");
 const all=(await Promise.all(SOURCES.map(load))).flat();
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
 const resolved=await Promise.all(RESOLVER.map(resolveLive));
 const bucket=Math.floor(Date.now()/300000); // 5-minute rotation bucket
 return res.status(200).json({ok:true,generatedAt:new Date().toISOString(),rotateBucket:bucket,channels:rotate([...ALWAYS,...resolved],bucket),topics:["world","technology","business","news"],cards:rotate(mixed.slice(0,40),bucket%7)});
}
