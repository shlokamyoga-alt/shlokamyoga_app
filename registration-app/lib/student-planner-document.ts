import planner from './student-planner-source';
type Completion={week:number,day:number,completedAt:string};
export type PlannerState={profile?:object,completions?:Completion[]};
const json=(value:unknown)=>JSON.stringify(value).replace(/</g,'\\u003c');
export function plannerMessage(headers:Headers,message:string,status:number){
 headers.set('Content-Type','text/html; charset=utf-8');
 headers.set('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'self'");
 const safe=message.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]??c));
 return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Diet Plan</title><body style="padding:1rem;color:#164b38;font:16px system-ui"><p role="status">${safe}</p></body></html>`,{status,headers});
}
export function studentPlannerShell(headers:Headers) {
 headers.set('Content-Type','text/html; charset=utf-8');
 headers.set('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'");
 return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><meta name="theme-color" content="#164b38"><title>Shlokam Yoga · Diet Plan</title><link rel="preconnect" href="https://cdn.tailwindcss.com"><link rel="preconnect" href="https://unpkg.com"><style>*{box-sizing:border-box}html,body{margin:0;height:100%;overflow:hidden}body{height:100dvh;display:flex;flex-direction:column;background:#f7f5ef;font:600 15px system-ui,sans-serif}nav{background:#fff;border-bottom:1px solid #dfe6dc;padding:.3rem .8rem;padding-top:max(.3rem,env(safe-area-inset-top))}a{min-height:44px;display:inline-flex;align-items:center;color:#164b38;text-decoration:none}iframe{flex:1;min-height:0;border:0;width:100%}dialog{max-width:calc(100% - 2rem);border:1px solid #dfe6dc;border-radius:.8rem;color:#164b38}dialog button{min-height:44px;margin:.3rem;padding:.5rem;border:1px solid #dfe6dc;border-radius:.45rem;background:white;color:#164b38}dialog button:first-of-type{background:#164b38;color:white}</style></head><body><nav><a id="back" href="/learn">← Back to Student App</a></nav>
 <p id="loading" role="status" style="padding:0 1rem">Opening Diet Plan…</p><dialog id="unsaved"><p>You have unsaved diet details.</p><button id="save-back" type="button">Save &amp; Go Back</button><button id="discard" type="button">Discard changes</button><button id="stay" type="button">Keep editing</button></dialog><iframe id="planner" title="Shlokam Yoga Diet Planner" sandbox="allow-scripts allow-modals" referrerpolicy="no-referrer"></iframe><script>
 const frame=document.getElementById('planner'),dialog=document.getElementById('unsaved'),save=document.getElementById('save-back');
 let dirty=false,leaving=false;
 frame.addEventListener('load',()=>{document.getElementById('loading').hidden=true});
 document.getElementById('back').addEventListener('click',e=>{if(dirty){e.preventDefault();dialog.showModal()}});
 document.getElementById('discard').onclick=()=>{dirty=false;location.assign('/learn')};
 document.getElementById('stay').onclick=()=>dialog.close();
 save.onclick=()=>{leaving=true;save.disabled=true;frame.contentWindow.postMessage({type:'sy-save-and-back'},'*')};
 window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
 window.addEventListener('message',async e=>{
   const m=e.data;
   if(e.source!==frame.contentWindow||e.origin!=='null')return;
   if(m?.type==='sy-profile-dirty'){dirty=m.dirty===true;return}
   if(m?.type==='sy-save-back-done'&&leaving){
     leaving=false;save.disabled=false;dialog.close();
     if(m.ok===true){dirty=false;location.assign('/learn')}
     return;
   }
   if(m?.type!=='sy-planner-request'||!Number.isSafeInteger(m.id)||!['planner-profile','planner-complete'].includes(m.action))return;
   let reply;
   try{
     const input=m.action==='planner-profile'?{action:m.action,profile:m.payload}:{action:m.action,week:m.payload?.week,day:m.payload?.day};
     const body=JSON.stringify(input);if(body.length>4096)throw Error('Diet details are too long.');
     const r=await fetch('/api/student/diet-planner/save',{method:'POST',headers:{'Content-Type':'application/json'},body,cache:'no-store'});
     reply=await r.json();if(!r.ok||reply.ok!==true)throw Error(reply.error||'Could not save your diet details.');
   }catch(err){reply={ok:false,error:err.message||'Could not save your diet details.'};}
   if(e.source===frame.contentWindow)frame.contentWindow.postMessage({type:'sy-planner-reply',id:m.id,reply},'*');
 });
 frame.src='/api/student/diet-planner/document';
 </script></body></html>`,{headers});
}
export function studentPlannerDocument(headers:Headers,state:PlannerState={},origin:string) {
 const completed=state.completions??[],last=completed.at(-1);
 const stored:Record<string,string>={};
 if(state.profile)stored.shlokam_student_profile=JSON.stringify(state.profile);
 if(last){
   stored.shlokam_completed_days=JSON.stringify(Object.fromEntries(completed.map(c=>['W'+c.week+'-D'+c.day,{completedAt:c.completedAt}])));
   stored.shlokam_diet_progress=JSON.stringify({nextWeek:last.day===7&&last.week<15?last.week+1:last.week,nextDayIndex:last.day===7?(last.week===15?6:0):last.day});
 }
 const bootstrap=`<script>
 (() => {
   const values=new Map(Object.entries(${json(stored)}));
   Object.defineProperty(window,'localStorage',{value:{getItem:key=>values.get(String(key))??null,setItem:(key,value)=>values.set(String(key),String(value)),removeItem:key=>values.delete(String(key)),clear:()=>values.clear()}});
   const origin=${json(origin)},pending=new Map();let id=0;
   window.shlokamPlannerDirty=dirty=>parent.postMessage({type:'sy-profile-dirty',dirty},origin);
   addEventListener('message',async e=>{
     const m=e.data;if(e.source!==parent||e.origin!==origin)return;
     if(m?.type==='sy-save-and-back'){
       let ok=false;
       try{ok=await window.applyAndCollapseProfile()===true}catch{}
       parent.postMessage({type:'sy-save-back-done',ok},origin);
       return;
     }
     if(m?.type!=='sy-planner-reply'||!pending.has(m.id))return;
     const done=pending.get(m.id);pending.delete(m.id);done(m.reply);
   });
   window.shlokamPlannerSave=(action,payload)=>new Promise(resolve=>{
     const key=++id,timer=setTimeout(()=>{pending.delete(key);resolve({ok:false,error:'Saving timed out. Please try again.'})},25000);
     pending.set(key,result=>{clearTimeout(timer);resolve(result)});
     parent.postMessage({type:'sy-planner-request',id:key,action,payload},origin);
   });
   window.shlokamEscapeName=value=>String(value).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
 })();
 </script><style>a[href="admin.html"],button[onclick="shareWhatsApp()"]{display:none!important}</style>`;
 headers.set('Content-Type','text/html; charset=utf-8');
 headers.set('Referrer-Policy','no-referrer');
 headers.set('Content-Security-Policy',"sandbox allow-scripts allow-modals; default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' https://cdn.tailwindcss.com https://unpkg.com; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src data: blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'self'");
 return new Response(planner.replace('<head>','<head>'+bootstrap),{headers});
}
