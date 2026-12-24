import { sendJson } from "./_ideavo.js";
const STOP=new Set("make feed about interests keep tone clear direct ensure quick skim avoid clickbait show give want like love interested following news updates please with from that this and the for".split(" "));
function decode(s:string){return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,"$1").replace(/<[^>]+>/g," ").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/\s+/g," ").trim();}
function cleanBody(s:string){return s.replace(/Article URL:\s*\S+/gi,"").replace(/Comments URL:\s*\S+/gi,"").replace(/Points:\s*\d+/gi,"").replace(/#\s*Comments:\s*\d+/gi,"").replace(/https?:\/\/\S+/g,"").replace(/\s+/g," ").trim().slice(0,280);}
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
    return{id:`${topic}-${i}-${link}`,title,body:cleanBody(tag(b,"description")),link,source,publishedAt,topic,media};
  }).filter(c=>c.title&&c.link.startsWith("http"));}catch{return[];}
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
  return sendJson(res,200,{ok:true,topics,cards,generatedAt:new Date().toISOString()});
}
