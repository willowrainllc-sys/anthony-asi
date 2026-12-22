import { sendJson } from "./_ideavo.js";
const STOP=new Set("make feed about interests keep tone clear direct ensure quick skim avoid clickbait show give want like love interested following news updates please with from that this and the for".split(" "));
function decode(s:string){return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,"$1").replace(/<[^>]+>/g," ").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/\s+/g," ").trim();}
function tag(b:string,n:string){const m=b.match(new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`,"i"));return m?decode(m[1]):"";}
async function rss(url:string,topic:string){
  try{const r=await fetch(url,{headers:{"user-agent":"Mozilla/5.0 FeedReader"},signal:AbortSignal.timeout(8000)});if(!r.ok)return[];
  const xml=await r.text();const items=xml.match(/<item[\s>][\s\S]*?<\/item>/gi)||[];
  return items.slice(0,8).map((b,i)=>{const title=tag(b,"title");const link=tag(b,"link");
    const date=tag(b,"pubDate");const publishedAt=date&&!Number.isNaN(Date.parse(date))?new Date(date).toISOString():new Date().toISOString();
    let source=tag(b,"source");if(!source){try{source=new URL(link).hostname.replace(/^www\./,"")}catch{source="Source"}}
    const media:any={};
    const thumb=b.match(/<media:(?:thumbnail|content)[^>]+url="([^"]+\.(?:jpg|jpeg|png|webp)[^"]*)"/i)?.[1]
      ||b.match(/<enclosure[^>]+url="([^"]+)"[^>]+type="image\//i)?.[1]
      ||b.match(/<img[^>]+src="([^"]+)"/i)?.[1];
    if(thumb){media.image=thumb.replace(/&amp;/g,"&");media.imageLabel=`Source image · ${source}`;}
    const vid=b.match(/<media:content[^>]+url="([^"]+\.(?:mp4|webm)[^"]*)"/i)?.[1]
      ||b.match(/<enclosure[^>]+url="([^"]+)"[^>]+type="video\//i)?.[1];
    if(vid){media.video=vid.replace(/&amp;/g,"&");media.videoLabel=`Source video · ${source}`;media.poster=media.image;}
    return{id:`${topic}-${i}-${link}`,title,body:tag(b,"description").slice(0,280),link,source,publishedAt,topic,media};
  }).filter(c=>c.title&&c.link.startsWith("http"));}catch{return[];}
}

async function commons(topic:string,kind:string){
  try{const u=new URL("https://commons.wikimedia.org/w/api.php");
  u.search=new URLSearchParams({action:"query",generator:"search",gsrsearch:`${topic} filetype:${kind}`,
    gsrnamespace:"6",gsrlimit:"6",prop:"imageinfo",iiprop:"url|mime",iiurlwidth:"800",format:"json"}).toString();
  const r=await fetch(u,{headers:{"user-agent":"AnthonyFeed/1.0 (willow.rain.llc@gmail.com)"},signal:AbortSignal.timeout(8000)});
  if(!r.ok)return[];const d:any=await r.json();
  return (Object.values(d?.query?.pages||{}) as any[]).sort((a,b)=>(a.index||0)-(b.index||0)).flatMap((pg:any)=>{
    const ii=pg.imageinfo?.[0];if(!ii)return[];
    if(kind==="video")return /video\/(webm|mp4)/.test(ii.mime||"")?[{url:ii.url,poster:ii.thumburl}]:[];
    return /image\/(jpeg|png|webp)/.test(ii.mime||"")&&ii.thumburl?[{url:ii.thumburl}]:[];});
  }catch{return[];}
}

async function wikiImages(topic:string){
  try{const u=new URL("https://en.wikipedia.org/w/api.php");
  u.search=new URLSearchParams({action:"query",generator:"search",gsrsearch:topic,gsrlimit:"8",
    prop:"pageimages",piprop:"thumbnail",pithumbsize:"800",format:"json"}).toString();
  const r=await fetch(u,{headers:{"user-agent":"AnthonyFeed/1.0 (willow.rain.llc@gmail.com)"},signal:AbortSignal.timeout(8000)});
  if(!r.ok)return[];const d:any=await r.json();
  return (Object.values(d?.query?.pages||{}) as any[]).sort((a,b)=>(a.index||0)-(b.index||0))
    .flatMap((pg:any)=>pg.thumbnail?.source?[{url:pg.thumbnail.source}]:[]);
  }catch{return[];}
}
function hash(s:string){let h=0;for(const c of s)h=(h*31+c.charCodeAt(0))>>>0;return h;}
async function enrich(cards:any[]){
  const topics=[...new Set(cards.map(c=>c.topic))].slice(0,5);const pool=new Map();
  await Promise.all(topics.map(async t=>{const[ci,videos]=await Promise.all([commons(t,"bitmap"),commons(t,"video")]);const images=ci.length?ci:await wikiImages(t);pool.set(t,{images,videos});}));
  const used=new Map();
  return cards.map(c=>{const media={...(c.media||{})};const p=pool.get(c.topic);const n=used.get(c.topic)||0;used.set(c.topic,n+1);
    if(!media.image&&p?.images.length){media.image=p.images[n%p.images.length].url;media.imageLabel="Matching image · Wikimedia";}
    if(!media.image){media.image=`https://image.pollinations.ai/prompt/${encodeURIComponent(c.title+" editorial photo, no text")}?width=800&height=450&nologo=true&seed=${hash(c.id)%100000}`;media.imageLabel="Generated image · Sana";}
    if(!media.video&&p?.videos.length&&n%3===0){const v=p.videos[Math.floor(n/3)%p.videos.length];media.video=v.url;media.poster=v.poster||media.image;media.videoLabel="Matching video · Wikimedia Commons";}
    return{...c,media};});
}
export default async function handler(req:any,res:any){
  if(req.method==="OPTIONS")return sendJson(res,200,{ok:true});
  const prompt=String(req.query?.prompt||"technology ai business").slice(0,1000);
  const words=prompt.toLowerCase().replace(/[^a-z0-9\s-]/g," ").split(/\s+/).filter(w=>w.length>2&&!STOP.has(w));
  const topics=[...new Set(words)].slice(0,4); if(!topics.length)topics.push("technology","ai");
  const jobs=topics.map(q=>rss(`https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-US&gl=US&ceid=US:en`,q));
  jobs.push(rss("https://hnrss.org/frontpage","technology"));
  const all=(await Promise.all(jobs)).flat();const seen=new Set<string>();const cards:any[]=[];
  for(const c of all.sort((a:any,b:any)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt))){
    const k=c.title.toLowerCase().slice(0,80);if(seen.has(k))continue;seen.add(k);cards.push(c);if(cards.length>=20)break;}
  return sendJson(res,200,{ok:true,topics,cards:await enrich(cards),generatedAt:new Date().toISOString()});
}
