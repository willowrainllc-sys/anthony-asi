export default function handler(req,res){return res.status(200).json({id:String(req.query?.id||''),connected:false,error:'Connector not wired on this deployment yet'})}
