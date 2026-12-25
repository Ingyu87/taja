// Acquire five prepaid operations per instance. Outstanding credits expire in 5 min.
let left=0, until=0, waitUntil=0, pending:Promise<void>|null=null
async function refill(){
 const secret=process.env.PORTAL_USAGE_TOKEN?.trim()
 if(!secret)throw Error('not configured')
 const res=await fetch('https://learncompass2.vercel.app/api/portal-data',{
  method:'POST',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(6500),
  headers:{'x-class-app':'typing','x-class-token':secret}
 })
 if(!res.ok)throw Error('unavailable')
 const {units}=await res.json()
 if(!Number.isInteger(units)||units<1||units>5)throw Error('invalid')
 left=units
 until=Date.now()+300000
}
export async function permitted(){
 for(;;){
  if(Date.now()<waitUntil)return false
  if(Date.now()<until&&left>0){left--;return true}
  try{
   if(!pending)pending=refill().finally(()=>{pending=null})
   await pending
  }catch{waitUntil=Date.now()+30000;return false}
 }
}
