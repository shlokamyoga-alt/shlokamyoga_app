import {clientHash,studioRequest} from '../../../lib/bridge';
import {requestOriginIsTrusted} from '../../../lib/request-origin';

const cookie='sy_recordings_v2';
const headers={'Cache-Control':'private, no-store','Vary':'Cookie, X-Recording-Portal'};
const reply=(body:unknown,status=200,session?:string)=>Response.json(body,{status,headers:session===undefined?headers:{
 ...headers,'Set-Cookie':cookie+'='+session+'; Path=/api/recordings; HttpOnly; Secure; SameSite=Strict; Max-Age='+(session?2592000:0)
}});
export async function POST(req:Request){
 if(!requestOriginIsTrusted(req))return reply({error:'Open the tracker on the Shlokam Yoga website.'},403);
 const employee=req.headers.get('x-recording-portal')==='staff';
 const cookies=(req.headers.get('cookie')??'').split(';').map(v=>v.trim());
 const get=(name:string)=>cookies.find(v=>v.startsWith(name+'='))?.slice(name.length+1);
 const token=get(cookie),session=get('sy_staff');
 const raw=await req.text();
 if(raw.length>2500)return reply({error:'Request too large.'},413);
 let data:{action?:unknown}|null;
 try{data=JSON.parse(raw);}catch{return reply({error:'Invalid request.'},400);}
 const login=employee&&data?.action==='login';
 const logout=employee&&data?.action==='logout';
 if(logout&&!token)return reply({ok:true},200,'');
 if(!login&&!(employee?token:session))return reply({error:'Please sign in.'},401);
 try{
  const payload=login?{mode:'employee-login',client:await clientHash(req.headers.get('cf-connecting-ip')??'recording-login'),data}:employee?{mode:'employee',token,data}:{mode:'studio',session,data};
  const result=await studioRequest('/api/recordings',payload);
  if(result.status>=300&&result.status<400)return reply({error:'Could not connect to the Recording Tracker.'},503);
  const json=await result.json();
  if(login&&result.ok){
   const value=json&&typeof json==='object'&&'token' in json?json.token:null;
   if(typeof value!=='string'||!/^[a-f0-9]{64}$/.test(value))return reply({error:'Could not sign in. Please try again.'},503);
   return reply({ok:true},200,value);
  }
  if(logout)return reply({ok:true},200,'');
  return reply(json,result.status,employee&&!login&&result.status===401?'':undefined);
 }catch{return logout?reply({ok:true},200,''):reply({error:'Could not connect to the tracker. Please try again.'},503);}
}
