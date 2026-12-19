import {studioRequest,clientHash} from '../../../../lib/bridge';
import {requestOriginIsTrusted} from '../../../../lib/request-origin';
const cookieName='sy_student';
const plannerCookie='sy_diet_view';
const plannerPath='/learn/diet';
async function handle(req:Request,{params}:{params:Promise<{path:string[]}>}){
 const {path}=await params,key=path.join('/'),get=req.method==='GET';
 const planner=get&&['diet-planner','diet-planner/access','diet-planner/document'].includes(key);
 const plannerSave=req.method==='POST'&&key==='diet-planner/save';
 const op=planner||plannerSave?'nutrition':key==='nutrition'&&(get||req.method==='POST')||get&&key==='nutrition/photo'?'nutrition':get&&key==='attendance'?'attendance':get&&key==='me'?'me':req.method==='POST'&&['login','logout','redeem','join'].includes(key)?key:undefined;
 const headers=new Headers({'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'});
 if(!op)return Response.json({error:'Not found.'},{status:404,headers});
 if(!get&&!requestOriginIsTrusted(req))return Response.json({error:'Please use the Shlokam Yoga student app.'},{status:403,headers});
 const sessionCookie=planner&&new URL(req.url).pathname===plannerPath?plannerCookie:cookieName;
 const session=(req.headers.get('cookie')??'').split(';').map(x=>x.trim()).find(x=>x.startsWith(sessionCookie+'='))?.slice(sessionCookie.length+1)??'';
 if(!session&&key==='diet-planner/document'){
   const {plannerMessage}=await import('../../../../lib/student-planner-document');return plannerMessage(headers,'Sign in to Student App to open your Diet Plan.',401);
 }
 if(!session&&op!=='login'&&op!=='logout')return Response.json({error:'Please sign in.'},{status:401,headers});
 try{let data:unknown;if(!get){const raw=await req.text();if(raw.length>(plannerSave?4096:op==='nutrition'?1550000:5000))return Response.json({error:'Form too large.'},{status:413,headers});try{data=raw?JSON.parse(raw):{}}catch{return Response.json({error:'Invalid form.'},{status:400,headers})}}
 if(plannerSave&&(!data||typeof data!=='object'||!['planner-profile','planner-complete'].includes(String((data as {action?:unknown}).action))))return Response.json({error:'Invalid diet planner action.'},{status:400,headers});
 const r=await studioRequest('/api/student-service',{op,session,clientHash:await clientHash(req.headers.get('cf-connecting-ip')??'shared-student-ip'),data:planner?{action:'planner-get'}:op==='nutrition'&&get?{action:key==='nutrition/photo'||new URL(req.url).searchParams.get('action')==='photo'?'photo':'get',id:new URL(req.url).searchParams.get('id')??undefined}:data});
 if(planner){
   const result=await r.json() as {enabled?:boolean,membershipGroup?:string,availableMemberships?:string[],error?:string,planner?:import('../../../../lib/student-planner-document').PlannerState};
   if(!r.ok&&key==='diet-planner/document'){
     const {plannerMessage}=await import('../../../../lib/student-planner-document');return plannerMessage(headers,r.status===401?'Your session ended. Go back and sign in again.':'Could not open your Diet Plan. Go back and try again.',r.status>=400?r.status:503);
   }
   if(!r.ok)return Response.json({error:result.error??'Unable to check Diet Plan access.'},{status:r.status>=400?r.status:503,headers});
   if(key==='diet-planner/access'){
     if(result.enabled===true&&/^[a-f0-9]{64}$/.test(session))headers.append('Set-Cookie',plannerCookie+'='+session+'; Path='+plannerPath+'; HttpOnly; Secure; SameSite=Strict');
     return Response.json({enabled:result.enabled===true,membershipGroup:result.membershipGroup,availableMemberships:result.availableMemberships},{headers});
   }
   if(result.enabled!==true){
     const {plannerMessage}=await import('../../../../lib/student-planner-document');
     const trial=result.membershipGroup==='week',offer=trial&&result.availableMemberships?.includes('quarter');
     return plannerMessage(headers,offer?'You’re on the 7-day trial. Choose the 3-month plan to get free Diet Plan access.':'The Diet Plan is locked for your current membership.',403);
   }
   const {studentPlannerDocument,studentPlannerShell}=await import('../../../../lib/student-planner-document');
   return key==='diet-planner/document'?studentPlannerDocument(headers,result.planner,new URL(req.url).origin):studentPlannerShell(headers);
 }
 if(r.ok&&r.headers.get('content-type')?.startsWith('image/')){headers.set('Content-Type',r.headers.get('content-type')!);headers.set('Content-Security-Policy',"default-src 'none'; sandbox");return new Response(r.body,{headers})}
 if(r.ok&&r.headers.get('content-type')?.includes('application/pdf')){headers.set('Content-Type','application/pdf');headers.set('Content-Disposition',r.headers.get('content-disposition')??'attachment; filename="Shlokam-Diet.pdf"');return new Response(r.body,{headers});}
 const j=await r.json() as Record<string,unknown>;
 if(op==='logout'){headers.set('Set-Cookie',cookieName+'=; Path=/api/student; HttpOnly; Secure; SameSite=Strict; Max-Age=0');headers.append('Set-Cookie',plannerCookie+'=; Path='+plannerPath+'; HttpOnly; Secure; SameSite=Strict; Max-Age=0');return Response.json({ok:true},{headers});}
 if(op==='login'&&r.ok){if(typeof j.token!=='string'||!/^[a-f0-9]{64}$/.test(j.token))throw Error();headers.set('Set-Cookie',cookieName+'='+j.token+'; Path=/api/student; HttpOnly; Secure; SameSite=Strict; Max-Age=31622400');delete j.token;}
 if(r.status===401)headers.set('Set-Cookie',cookieName+'=; Path=/api/student; HttpOnly; Secure; SameSite=Strict; Max-Age=0');
 return Response.json(j,{status:r.status>=300&&r.status<400?503:r.status,headers});
 }catch{return Response.json({error:'Could not connect to Shlokam Yoga. Check your connection and try again.'},{status:503,headers})}
}
export const GET=handle;export const POST=handle;
