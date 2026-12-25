import { cookies } from 'next/headers'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
const name='__Host-typing'
const opts={secure:true,httpOnly:true,sameSite:'strict' as const,path:'/'}
function sign(value:string){
 const key=process.env.TYPING_DB_LOGIN
 if(!key) throw Error('로그인 설정을 확인해 주세요.')
 return createHmac('sha256',key).update('v1:'+value).digest('base64url')
}
export function issue(body:{success:boolean,user:{username:string,role:string,[k:string]:unknown}}){
 const id=body.user.role==='teacher'?'teacher':body.user.username
 const value=id+'.'+(Date.now()+28800000)
 const res=NextResponse.json(body)
 res.cookies.set(name,value+'.'+sign(value),{...opts,maxAge:28800})
 return res
}
export function clear(){
 const res=NextResponse.json({success:true})
 res.cookies.set(name,'',{...opts,maxAge:0})
 return res
}
export async function session(){
 const c=(await cookies()).get(name)?.value
 if(!c||!process.env.TYPING_DB_LOGIN)return ''
 const [id,exp,tag,...extra]=c.split('.')
 if(!/^(teacher|a[0-9]{1,3})$/.test(id)||!/^\d{13}$/.test(exp)||Number(exp)<=Date.now()||!tag||extra.length)return ''
 const a=Buffer.from(sign(id+'.'+exp)),b=Buffer.from(tag)
 return a.length===b.length&&timingSafeEqual(a,b)?id:''
}
