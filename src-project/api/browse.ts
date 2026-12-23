async function readPage(url){
  let u; try{u=new URL(url)}catch{return null}
  if(!/^https?:$/.test(u.protocol))return null;
  const h=u.hostname.toLowerCase();
  if(h==='localhost'||h.endsWith('.local')||/^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(h)||/^172\.(1[6-9]|2\d|3[01])\./.test(h)||h==='::1')return null;
  const r=await fetch(u,{redirect:'follow',signal:AbortSignal.timeout(15000),headers:{'user-agent':'AnthonyASI/1.0'}});
  const html=(await r.text()).slice(0,500000);
  const title=(html.match(/<title[^>]*>([^<]*)<\/title>/i)||[])[1]||'';
  const text=html.replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<style[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim().slice(0,12000);
  return {ok:r.ok,url:u.href,title:text?title.trim():'',text,status:r.status};
}
export default async function handler(req,res){
  if(req.method!=='POST')return res.status(405).json({ok:false,error:'POST only'});
  const page=await readPage(req.body?.url||'').catch(()=>null);
  if(!page||!page.text)return res.status(422).json({ok:false,error:'Could not read that page'});
  return res.status(200).json(page);
}
