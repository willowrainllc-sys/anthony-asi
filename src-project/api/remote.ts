import crypto from "crypto";
export const config = { maxDuration: 30 };
const COMMANDS = ["ping","open_url","navigate","get_tabs","get_page_text","snapshot","extract","find","click","type","fill","scroll","copy","screenshot"];
const store:any = (globalThis as any).__asiRemote || ((globalThis as any).__asiRemote = {codes:new Map(),devices:new Map(),owners:new Map()});
const hash=(v:string)=>crypto.createHash("sha256").update(v).digest("hex");
const ALPHA="ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function json(res:any,status:number,body:any){res.setHeader("access-control-allow-origin","*");res.setHeader("access-control-allow-methods","GET,POST,OPTIONS");res.setHeader("access-control-allow-headers","content-type,authorization");return res.status(status).json(body);}
export default async function handler(req:any,res:any){
 if(req.method==="OPTIONS")return json(res,200,{ok:true});
 const body=typeof req.body==="string"?JSON.parse(req.body||"{}"):(req.body||{});
 const bearer=String(req.headers.authorization||"").replace(/^Bearer\s+/i,"");
 if(req.method==="GET"){
   const owner=store.owners.get(hash(bearer)); if(!owner)return json(res,401,{error:"Pair first at /remote."});
   return json(res,200,{ok:true,devices:[...store.devices.values()].filter((d:any)=>d.owner===owner).map((d:any)=>({id:d.id,name:d.name,lastSeen:d.lastSeen,pairedAt:d.pairedAt,commands:d.commands.map((c:any)=>({id:c.id,type:c.type,status:c.status,result:c.result}))})),relay:"in-memory warm instance; pair again after cold restart"});
 }
 if(body.action==="pair"){
   const ownerToken=crypto.randomBytes(32).toString("base64url"); const owner=crypto.randomUUID();
   store.owners.set(hash(ownerToken),owner);
   const code=Array.from(crypto.randomBytes(8)).map(b=>ALPHA[b%ALPHA.length]).join("");
   store.codes.set(hash(code),{owner,expiresAt:Date.now()+600000});
   return json(res,200,{ok:true,code,ownerToken,expiresAt:new Date(Date.now()+600000).toISOString(),note:"Enter code in Anthony ASI extension within 10 minutes. Owner token stays in this browser."});
 }
 if(body.action==="claim"){
   const key=hash(String(body.code||"").trim().toUpperCase()); const entry=store.codes.get(key);
   if(!entry||entry.expiresAt<Date.now()){store.codes.delete(key);return json(res,401,{error:"Pairing code invalid or expired. Get a fresh code at /remote."});}
   store.codes.delete(key); const token=crypto.randomBytes(32).toString("base64url");
   const device={id:crypto.randomUUID(),owner:entry.owner,name:String(body.name||"Anthony ASI extension").slice(0,60),tokenHash:hash(token),pairedAt:new Date().toISOString(),lastSeen:new Date().toISOString(),commands:[] as any[]};
   store.devices.set(device.id,device);
   return json(res,200,{ok:true,deviceId:device.id,token,name:device.name});
 }
 if(body.action==="poll"||body.action==="ack"){
   const th=hash(bearer); const device=[...store.devices.values()].find((d:any)=>d.tokenHash===th);
   if(!device)return json(res,401,{error:"Device token invalid or revoked. Pair again."});
   device.lastSeen=new Date().toISOString();
   if(body.action==="ack"){const c=device.commands.find((x:any)=>x.id===body.commandId);if(c){c.status=body.ok?"done":"error";c.result=String(body.result??"").slice(0,1000000);}return json(res,200,{ok:true});}
   const deadline=Date.now()+Math.min(Math.max(Number(body.wait)||0,0),20000);
   for(;;){const q=device.commands.filter((c:any)=>c.status==="queued");if(q.length){q.forEach((c:any)=>c.status="sent");return json(res,200,{ok:true,deviceId:device.id,commands:q.map((c:any)=>({id:c.id,type:c.type,args:c.args}))});}
   if(Date.now()>=deadline)return json(res,200,{ok:true,deviceId:device.id,commands:[]});
   await new Promise(r=>setTimeout(r,400));}
 }
 const owner=store.owners.get(hash(bearer));
 if(!owner)return json(res,401,{error:"Pair first at /remote."});
 if(body.action==="command"){
   if(!COMMANDS.includes(body.type))return json(res,400,{error:"Unknown command type."});
   if((body.type==="open_url"||body.type==="navigate")&&!/^https?:\/\//.test(String(body.args?.url||"")))return json(res,400,{error:"url needs http(s)."});
   const device=store.devices.get(String(body.deviceId||"")); if(!device||device.owner!==owner)return json(res,404,{error:"Device not found. Pair extension first."});
   const command={id:crypto.randomUUID(),type:body.type,args:body.args||{},status:"queued"};
   device.commands=[...device.commands.slice(-19),command];
   return json(res,200,{ok:true,command:{id:command.id,type:command.type,status:command.status}});
 }
 if(body.action==="revoke"){const d=store.devices.get(String(body.id||""));if(d&&d.owner===owner)store.devices.delete(d.id);return json(res,200,{ok:true});}
 return json(res,400,{error:"Unknown action."});
}
