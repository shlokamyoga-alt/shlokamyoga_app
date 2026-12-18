import {isPaidMembership} from './payment-status.ts';
import {isTemporaryPass} from './access-status';
import {env} from 'cloudflare:workers';
import type {AttEnrollment} from './attendance-shared';
import {normalizeStudio,planExpiry,type Student} from './model';
import {workspace} from './staff-accounts';
import {withRegistrations} from './registrations';
// Labels are generated exclusively by manageStudentAccess, never supplied by students.
export function isAttendancePass(pass:{label:string}){const days=pass.label.match(/^([1-9]\d*) days$/);return pass.label==='Paid membership'||/^[1-9]\d* (months|years)$/.test(pass.label)||!!days&&Number(days[1])>=28}
export async function attendanceEnrollments(owner:string):Promise<AttEnrollment[]>{
 const rows=await env.DB!.prepare(`SELECT a.student,p.batch,p.starts,p.expires,p.label,p.revoked,p.redeemed,
 (SELECT MIN(t.created) FROM staff_audit t WHERE t.owner=p.owner AND t.actor=p.account AND t.action IN ('student.pin.login','student.pass.redeemed') AND
 (t.target=p.id OR (t.target='' AND t.action='student.pin.login' AND t.created>=strftime('%Y-%m-%dT%H:%M:%fZ',p.redeemed/1000.0,'unixepoch') AND t.created<strftime('%Y-%m-%dT%H:%M:%fZ',p.expires/1000.0,'unixepoch')))) AS first_login,
 (SELECT MIN(t.created) FROM staff_audit t WHERE t.owner=p.owner AND t.action='student.code.revoked' AND t.target=p.id) AS revoked_at
 FROM student_passes p JOIN student_accounts a ON a.id=p.account AND a.owner=p.owner WHERE p.owner=? AND a.student IS NOT NULL AND p.redeemed IS NOT NULL`).bind(owner).all<{student:string,batch:string,starts:number,expires:number,label:string,revoked:number,redeemed:number,first_login:string|null,revoked_at:string|null}>();
 const events=await env.DB!.prepare("SELECT a.student,t.action,t.created FROM staff_audit t JOIN student_accounts a ON a.id=t.target AND a.owner=t.owner WHERE t.owner=? AND t.action IN ('student.account.disable','student.account.enable') ORDER BY t.created,t.rowid").bind(owner).all<{student:string,action:string,created:string}>();
 const accountGaps=new Map<string,{start:number,end?:number}[]>();for(const e of events.results){const gaps=accountGaps.get(e.student)??[];if(e.action==='student.account.disable'){if(!gaps.length||gaps[gaps.length-1].end!==undefined)gaps.push({start:Date.parse(e.created)});}else if(gaps.length&&gaps[gaps.length-1].end===undefined)gaps[gaps.length-1].end=Date.parse(e.created);accountGaps.set(e.student,gaps);}
 const w=await workspace();if(w.owner!==owner)return [];const state=await withRegistrations(normalizeStudio(JSON.parse(w.data)));
 const regular=rows.results.flatMap(p=>{
  if(!isAttendancePass(p)||!p.first_login)return [];const s=state.students.find(s=>s.id===p.student);if(!s)return [];
  const login=Date.parse(p.first_login);if(!Number.isFinite(login))return [];
  const start=Math.max(p.starts,login),end=p.revoked?(p.revoked_at?Math.min(p.expires,Date.parse(p.revoked_at)):start):p.expires;
  if(end<=start)return [];
  const history=s.batchHistory?.length?s.batchHistory:[{batchId:s.batchId,from:s.joined}];
  const out:AttEnrollment[]=[];
  for(const plan of s.plans){if(!isPaidMembership(plan))continue;for(const h of history){
   const from=Math.max(start,Date.parse(plan.start+'T00:00:00+05:30'),Date.parse(s.joined+'T00:00:00+05:30'),Date.parse(h.from+'T00:00:00+05:30'));
   const until=Math.min(end,Date.parse(planExpiry(plan)+'T00:00:00+05:30'),h.to?Date.parse(h.to+'T00:00:00+05:30'):Infinity);
   let ranges:[number,number][]=until>from?[[from,until]]:[];
   const inactive=[...(s.inactivePeriods??((s.paused||s.trashedAt)?[{start:Date.now(),end:undefined}]:[])),...(accountGaps.get(s.id)??[])];
   for(const gap of inactive)ranges=ranges.flatMap(([a,b])=>{const stop=gap.end??Infinity;if(gap.start>=b||stop<=a)return [[a,b]];return [...(gap.start>a?[[a,Math.min(b,gap.start)] as [number,number]]:[]),...(stop<b?[[Math.max(a,stop),b] as [number,number]]:[])];});
   out.push(...ranges.map(([a,b])=>({student:s.id,batch:h.batchId,start:a,end:b})));
  }}return out;
 });
 // A make-up class adds coverage for its batch without changing the paid enrollment.
 const temporary=rows.results.filter(p=>isTemporaryPass(p)).flatMap(p=>{
  const start=Math.max(p.starts,p.redeemed),end=p.revoked?(p.revoked_at?Math.min(p.expires,Date.parse(p.revoked_at)):start):p.expires;
  return regular.filter(e=>e.student===p.student).flatMap(e=>Math.min(end,e.end)>Math.max(start,e.start)?[{student:p.student,batch:p.batch,start:Math.max(start,e.start),end:Math.min(end,e.end)}]:[]);
 });
 return [...regular,...temporary];
}
