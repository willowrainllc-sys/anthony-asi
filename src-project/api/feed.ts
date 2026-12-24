export const config={maxDuration:30};
const CHANNELS=[
 {name:"Sky News",kind:"World news",embed:"https://www.youtube-nocookie.com/embed/live_stream?channel=UCoMdktPbSTixAyNGwb-UYkQ&rel=0"},
 {name:"Al Jazeera English",kind:"World news",embed:"https://www.youtube-nocookie.com/embed/live_stream?channel=UCNye-wNBqNL5ZzHSJj3l8Bg&rel=0"},
 {name:"DW News",kind:"World news",embed:"https://www.youtube-nocookie.com/embed/live_stream?channel=UCknLrEdhRCp1aegoMintz8Q&rel=0"},
 {name:"Bloomberg Television",kind:"Stocks & markets",embed:"https://www.youtube-nocookie.com/embed/live_stream?channel=UCIALMKvObZNtJ6AmdCLP7Lg&rel=0"},
 {name:"France 24 English",kind:"Free TV · World",embed:"https://www.youtube-nocookie.com/embed/live_stream?channel=UCQfwfsi5VrQ8yKZ-UWmAEFg&rel=0"},
 {name:"ABC News Live",kind:"Free TV · US",embed:"https://www.youtube-nocookie.com/embed/live_stream?channel=UCBi2mrWuNuyYy4gbM6fU18Q&rel=0"},
];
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
 for(const p of pats){const m=x.match(p);if(m)return dec(m[1]).replace(/^http:/,"https:").replace("/standard/240/","/standard/976/").replace("width=140","width=900");}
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
 res.setHeader("cache-control","public, s-maxage=600, stale-while-revalidate=1800");
 const all=(await Promise.all(SOURCES.map(load))).flat();
 const seen=new Set<string>(); const cards:any[]=[];
 for(const c of all.sort((a:any,b:any)=>(Date.parse(b.publishedAt)||0)-(Date.parse(a.publishedAt)||0))){
  const k=c.title.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  if(seen.has(k))continue; seen.add(k); cards.push(c);
 }
 // image posts first so feed never opens blank
 cards.sort((a,b)=>(b.image?1:0)-(a.image?1:0));
 return res.status(200).json({ok:true,channels:CHANNELS,topics:["world","technology","business","news"],cards:cards.slice(0,40)});
}
