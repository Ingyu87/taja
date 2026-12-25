import type { GameResult } from '@/types';
export interface PracticeResult {
    userId: string;
    username: string;
    avatar: string;
    mode: 'vowel' | 'consonant' | 'word' | 'sentence' | 'story';
    cpm: number;
    accuracy: number;
    time: number;
    keywords?: string; // AI 스토리의 경우 키워드 저장
    createdAt: Date;
}

type Row=PracticeResult & Partial<GameResult> & {id:string}
async function call(op:string, data:unknown){
 const r=await fetch('/api/records',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,data})})
 const value=await r.json()
 if(!r.ok)throw Error(value.error||'지금은 기록을 확인할 수 없어요.')
 return value
}
async function list(op:string,limit:number,filter?:string):Promise<Row[]>{
 const rows=await call(op,{limit,filter})
 return rows.map((x:Row)=>({...x,createdAt:new Date(x.createdAt)}))
}
async function write(op:string,data:unknown){
 try{return await call(op,data)}catch{return {success:false,error:'저장할 수 없습니다.'}}
}
export const saveResultToFirestore=(r:Omit<PracticeResult,'createdAt'>)=>write('practice',r)
export const saveGameResultToFirestore=(r:Omit<GameResult,'createdAt'>)=>write('game',r)
export const getRankingsFromFirestore=(n=100)=>list('rank',n)
export const getModeRankingsFromFirestore=(mode:string,n=50)=>list('rank',n,mode)
export const getAllResultsFromFirestore=(n=1000)=>list('all',n)
export const getGameRankingsFromFirestore=async(mode?:string,n=100):Promise<GameResult[]>=>await list('games',n,mode) as GameResult[]
export const deletePracticeData=async()=>({success:false,count:0,error:'기록 삭제 권한이 없습니다.'})
export const deleteGameData=deletePracticeData
export const deleteStoryData=deletePracticeData
