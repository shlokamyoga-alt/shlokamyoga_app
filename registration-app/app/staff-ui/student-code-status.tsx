'use client';
import {useEffect,useState} from 'react';
import {isTemporaryPass,codeStatus,readableCode,type CodeMeta} from '../../lib/staff/access-status';
import {type Studio,pretty} from '../../lib/staff/model';
export function useCodeOverview(apiBase:string,version:number,state:Studio){
 const [data,setData]=useState<{accounts:{id:string,student:string|null,active:number}[],passes:CodeMeta[]}|null>(null),[failed,setFailed]=useState(false),[now,setNow]=useState(Date.now());
 useEffect(()=>{let alive=true;async function load(){try{const r=await fetch(apiBase+'/student-access',{cache:'no-store'});if(!r.ok)throw Error();const j=await r.json() as NonNullable<typeof data>;if(alive){setData(j);setFailed(false);setNow(Date.now())}}catch{if(alive)setFailed(true)}}void load();const tick=setInterval(()=>void load(),45000);return()=>{alive=false;clearInterval(tick)}},[apiBase,version]);
 return (student:string)=>{if(!data)return {status:failed?'Could not load':'Checking…',count:0,expires:0};const account=data.accounts.find(a=>a.student===student),s=state.students.find(s=>s.id===student),passes=data.passes.filter(p=>p.account===account?.id&&!isTemporaryPass(p)).map(p=>codeStatus(p,s,!!account?.active,now));const selected=passes.find(readableCode)??passes[0];return {status:selected?.status??'Code not issued',count:passes.length,expires:selected?.expires??0};};
}
export default function StudentCodeStatus({value,onOpen}:{value:{status:string,count:number,expires:number},onOpen:()=>void}){return <button type="button" className={'student-code-status '+(value.status==='Active'?'ready':'')} onClick={onOpen}><strong>{value.status}</strong><small>{value.expires?'Access ends '+pretty(new Date(value.expires+19800000).toISOString().slice(0,10)):'Open class access'}{value.count?' · '+value.count+' code'+(value.count===1?'':'s')+' issued':''}</small></button>}
