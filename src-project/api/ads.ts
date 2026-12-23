export default function handler(req,res){return res.status(200).json({tier:'unknown',popupsEnabled:false,policy:{popups:false,firstDelaySec:0,intervalSec:0,maxPerSession:0},popups:[],rail:[]})}
