export const config={maxDuration:30};
// ASI-FEED-TV-9 (Anthony 2026-12-25: "fix live tv on anthony asi
// channels not working"). TV-7 live read-back 2026-12-25: 5/16 embedded,
// 11 dead tap cards. TV-8's blind perm list rechecked 2026-12-25: only
// 7/13 permanent embeds actually playable that day (Christmas/offline/
// embed-blocked channels would have shown dead players marked LIVE).
// TV-9 root fix: the server VERIFIES each permanent live_stream embed
// before marking it live — fetch the embed page with an anthonyasi.com
// referer and require PlayabilityStatus OK. Not OK = honest tap card,
// never a dead embedded player. Cheddar specific-video resolver kept,
// its embed verified the same way. Rail = TV-8 13 + Fox News, Reuters,
// CBC News, FRANCE 24 English, NHK WORLD-JAPAN (perm embed OK verified
// 2026-12-25; ~90 candidates tested across TV-8/TV-9, most ERROR).
// Stock/Republican-leaning political/tech first per Anthony 2026-12-24.
// RSS swapped to stock/political/tech sources (CNBC/MarketWatch/
// Benzinga/Seeking Alpha/Investing, Fox News/NY Post/Daily Wire/
// Breitbart, TechCrunch/Verge/Ars — all 200 verified 2026-12-25),
// replacing BBC/Guardian/NPR/Al Jazeera off-direction feeds.
const CHANNELS=[
 {name:"Bloomberg Television",kind:"Stocks & markets",id:"UCIALMKvObZNtJ6AmdCLP7Lg",perm:true},
 {name:"CNBC",kind:"Stocks & business",id:"UCvJJ_dzjViJCoLf5uKUTwoA",perm:true},
 {name:"Yahoo Finance",kind:"Stocks",id:"UCEAZeUIeJs0IjQiqTCdVSIg",perm:true},
 {name:"Fox News",kind:"Political",id:"UCXIJgqnII2ZOINSWNOGFThA",perm:true},
 {name:"Newsmax",kind:"Political",id:"UCx6h-dWzJ5NpAlja1YsApdg",perm:true},
 {name:"PragerU",kind:"Political",id:"UCZWlSUNDvCCS1hBiXV0zKcA",perm:true},
 {name:"The White House",kind:"Political - live",id:"UCYxRlFDqcWM4y7FfpiAN3KQ",perm:true},
 {name:"Forbes Breaking News",kind:"Stocks & political",id:"UCg40OxZ1GYh3u3jBntB6DLg",perm:true},
 {name:"Cheddar",kind:"Stocks & business",id:"UC04KsGq3npibMCE9Td3mVDg"},
 {name:"Reuters",kind:"Live news & markets",id:"UChqUTb7kYRX8-EiaN3XFrSQ",perm:true},
 {name:"WeatherNation",kind:"Live weather",id:"UCiOmTCan1HRYtZ_wWu15KJQ",perm:true},
 {name:"Associated Press",kind:"Live news",id:"UC52X5wxOL_s5yw0dQk7NtgA",perm:true},
 {name:"USA TODAY",kind:"Live news",id:"UCP6HGa63sBC7-KHtkme-p-g",perm:true},
 {name:"NBC News",kind:"Live news",id:"UCeY0bbntWzzVIaj2z3QigXg",perm:true},
 {name:"euronews",kind:"World & tech",id:"UCSrZ3UV4jOidv8ppoVuvW9Q",perm:true},
 {name:"CBC News",kind:"Live news",id:"UCuFFtHWoLl5fauMMD5Ww2jA",perm:true},
 {name:"FRANCE 24 English",kind:"World live",id:"UCCCPCZNChQdGa9EkATeye4g",perm:true},
 {name:"NHK WORLD-JAPAN",kind:"World & tech",id:"UCSPEjw8F2nQDtmUKPFNF7_A",perm:true},
];
const EMBED_Q="autoplay=1&mute=1&playsinline=1&rel=0";
const UA={"user-agent":"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36","accept-language":"en-US,en;q=0.9",accept:"text/html"};
// PlayabilityStatus OK in the embed page = player actually plays embedded
// on anthonyasi.com right now. ERROR/LIVE_STREAM_OFFLINE = dead player.
async function embedOk(url:string){
 try{
  const r=await fetch(url,{headers:{...UA,referer:"https://anthonyasi.com/"},signal:AbortSignal.timeout(8000)});
  if(!r.ok)return "http-"+r.status;
  const html=await r.text();
  const m=html.match(/PlayabilityStatus\\":\{\\"status\\":\\"([A-Z_]+)\\"/);
  return m?m[1]:"no-status";
 }catch{return "fetch-fail";}
}
async function resolveLive(c:any){
 const tap=(via:string)=>({name:c.name,kind:c.kind,live:false,via,url:`https://www.youtube.com/channel/${c.id}/live`});
 if(c.perm){
  const embed=`https://www.youtube-nocookie.com/embed/live_stream?channel=${c.id}&${EMBED_Q}`;
  const st=await embedOk(embed);
  if(st==="OK")return {name:c.name,kind:c.kind,live:true,via:"perm-verified",embed};
  return tap("embed-"+st.toLowerCase());
 }
 // Resolver lane (Cheddar): specific live video, embed verified too.
 try{
  const r=await fetch(`https://www.youtube.com/channel/${c.id}/live?hl=en&gl=US&bpctr=9999999999&has_verified=1`,{headers:UA,signal:AbortSignal.timeout(8000)});
  if(r.ok){
   const html=await r.text();
   const canon=html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})"/);
   const isLive=html.includes('"isLive":true')||html.includes('"isLiveNow":true');
   if(canon&&isLive&&html.includes(c.id)){
    const embed=`https://www.youtube-nocookie.com/embed/${canon[1]}?${EMBED_Q}`;
    const st=await embedOk(embed);
    if(st==="OK"){
     const t=html.match(/<title>([^<]+)<\/title>/);
     return {name:c.name,kind:c.kind,live:true,via:"resolver-verified",videoId:canon[1],title:t?t[1].replace(/ - YouTube$/,"").replace(/&amp;/g,"&").replace(/&#39;/g,"'"):"",embed};
    }
    return tap("embed-"+st.toLowerCase());
   }
  }
 }catch{}
 return tap("no-live");
}
async function resolveAll(){
 const out:any[]=[];
 for(let i=0;i<CHANNELS.length;i+=6)out.push(...await Promise.all(CHANNELS.slice(i,i+6).map(resolveLive)));
 return out;
}
// Rotate order every 5 minutes so the rail switches up on refresh.
const rotate=(arr:any[],bucket:number)=>arr.length<2?arr:arr.map((_,i)=>arr[(i+bucket)%arr.length]);
const SOURCES=[
 ["CNBC","business","https://www.cnbc.com/id/100003114/device/rss/rss.html"],
 ["MarketWatch","business","https://feeds.content.dowjones.io/public/rss/mw_topstories"],
 ["Benzinga","business","https://www.benzinga.com/feed"],
 ["Seeking Alpha","business","https://seekingalpha.com/market_currents.xml"],
 ["Investing.com","business","https://www.investing.com/rss/news.rss"],
 ["Fox News","news","https://moxie.foxnews.com/google-publisher/latest.xml"],
 ["New York Post","news","https://nypost.com/feed/"],
 ["Daily Wire","news","https://www.dailywire.com/feeds/rss.xml"],
 ["Breitbart","news","https://feeds.feedburner.com/breitbart"],
 ["TechCrunch","technology","https://techcrunch.com/feed/"],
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
 const live=resolved.filter((c:any)=>c.live);
 return res.status(200).json({ok:true,generatedAt:new Date().toISOString(),rotateBucket:bucket,tv:"ASI-FEED-TV-9",liveCount:live.length,totalCount:resolved.length,channels:[...rotate(live,bucket),...rotate(resolved.filter((c:any)=>!c.live),bucket)],topics:["business","news","technology"],cards:rotate(mixed.slice(0,40),bucket%7)});
}
