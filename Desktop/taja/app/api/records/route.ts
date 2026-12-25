import { session } from '@/lib/session'
import { permitted } from '@/lib/check'
const root='https://firestore.googleapis.com/v1/projects/taja-world/databases/(default)/documents'
const games=['falling','timeattack'],modes=['vowel','consonant','word','sentence','story']
const cache=new Map<string,{until:number,rows:unknown[]}>()
let token='',expiry=0,auth:Promise<void>|undefined
async function connect(){
 const {email,password,apiKey,uid}=JSON.parse(process.env.TYPING_DB_LOGIN||'{}')
 const r=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(apiKey),{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(7000)})
 if(!r.ok)throw Error()
 const result=await r.json()
 if(result.localId!==uid||!result.idToken)throw Error()
 token=result.idToken;expiry=Date.now()+3000000
}
async function db(path:string,body:unknown){
 if(Date.now()>=expiry)await(auth??=connect().finally(()=>{auth=undefined}))
 const r=await fetch(root+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(10000),cache:'no-store',redirect:'error'})
 if(!r.ok){if(r.status===401)expiry=0;throw Error()}
 return r.json()
}
function text(stringValue:string){return {stringValue}}
function num(doubleValue:number,max:number,min=0){
 if(!Number.isFinite(doubleValue)||doubleValue<min||doubleValue>max)throw Error()
 return {doubleValue}
}
async function query(game:boolean,limit:number,filter:string,all:boolean){
 const col=game?'game_results':'practice_results',key=game?'gameType':'mode'
 const fieldPath=all?'createdAt':game?'score':'cpm'
 const data=await db(':runQuery',{structuredQuery:{from:[{collectionId:col}],limit,
  select:{fields:['username','avatar',key,'accuracy','createdAt',...(game?['score','level']:['time','cpm'])].map(fieldPath=>({fieldPath}))},
  orderBy:[{field:{fieldPath},direction:'DESCENDING'}],...(filter?{where:{fieldFilter:{field:{fieldPath:key},op:'EQUAL',value:text(filter)}}}:{})}})
 return data.flatMap(({document:d}:{document?:{fields:Record<string,Record<string,unknown>>,name:string}})=>{
  if(!d)return []
  const row:Record<string,unknown>={id:d.name.split('/').pop()}
  for(const [k,v] of Object.entries(d.fields))row[k]=v.stringValue??v.timestampValue??Number(v.integerValue??v.doubleValue??0)
  if(!/^a[0-9]{1,3}$/.test(String(row.username)))row.username='참가자'
  row.userId=row.username
  if(game&&all)Object.assign(row,{mode:row.gameType,time:0,cpm:row.score})
  return [row]
 })
}
function send(value:unknown,status=200){
 return Response.json(value,{status,headers:{'Cache-Control':'private, no-store'}})
}
export async function POST(req:Request){
 const user=await session()
 if(!user)return send({error:'다시 로그인해 주세요.'},401)
 if(!req.headers.get('content-type')?.startsWith('application/json')||Number(req.headers.get('content-length'))>8192)return send({},400)
 const exhausted=()=>send({error:'지금은 새 기록을 저장하거나 순위를 확인할 수 없어요.'},429)
 try{
  const {op,data}=await req.json()
  const game=op==='game'||op==='games',key=game?'gameType':'mode',allowed=game?games:modes
  if(op==='practice'||op==='game'){
   if(!allowed.includes(data[key]))return send({},400)
   const fields={userId:text(user),username:text(user),avatar:text(['🐻','🐱','🐶','🐰','🦊','🐼'].includes(data.avatar)?data.avatar:'🐻'),
    [key]:text(data[key]),accuracy:num(data.accuracy,100),createdAt:{timestampValue:new Date().toISOString()},
    ...(game?{score:num(data.score,100000000),level:num(data.level,10000,1)}:{cpm:num(data.cpm,50000),time:num(data.time,86400000)})}
   if(!await permitted())return exhausted()
   const result=await db(game?'/game_results':'/practice_results',{fields})
   cache.clear()
   return send({success:true,id:result.name.split('/').pop()})
  }
  const all=op==='all'
  if(all&&user!=='teacher')return send({},403)
  if(!all&&op!=='rank'&&op!=='games')return send({},400)
  const filter=data.filter??''
  if(typeof filter!=='string'||(filter&&!allowed.includes(filter)))return send({},400)
  const limit=all?50:20
  const id=op+':'+filter
  const cached=cache.get(id)
  let rows=cached?.rows
  if(!cached||cached.until<Date.now()){
   for(let i=0;i<(all?5:1);i++)if(!await permitted())return exhausted()
   rows=all?(await Promise.all([query(false,limit,'',true),query(true,limit,'',true)])).flat().sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))):await query(game,limit,filter,false)
   cache.set(id,{until:Date.now()+60000,rows:rows!})
  }
  return send(rows!.slice(0,Math.max(1,Number(data.limit)||100)))
 }catch{return send({error:'지금은 기록을 처리할 수 없어요.'},503)}
}
