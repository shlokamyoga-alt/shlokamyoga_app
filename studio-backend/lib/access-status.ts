import {isPaidMembership} from './payment-status.ts';
import {planExpiry,type Student} from './model.ts';
export const temporaryLabel='Temporary class · one day';
export const isTemporaryPass=(p:{label:string})=>p.label===temporaryLabel||p.label==='Temporary batch · 24 hours';
export type CodeMeta={id:string,account:string,batch:string,starts:number,expires:number,label:string,redeemed:number|null,revoked:number,created:string,canRecover?:boolean,status?:string};
export function codeStatus(p:CodeMeta,s:Student|undefined,active:boolean,now:number){
 const plan=s?.plans.find(x=>Date.parse(x.start+'T00:00:00+05:30')<p.expires&&Date.parse(planExpiry(x)+'T00:00:00+05:30')>p.starts&&isPaidMembership(x));
 const starts=plan?Math.max(p.starts,Date.parse(plan.start+'T00:00:00+05:30')):p.starts,expires=plan?Math.min(p.expires,Date.parse(planExpiry(plan)+'T00:00:00+05:30')):p.expires;
 const status=p.revoked?'Revoked':expires<=now?'Expired':!s||!active||s.paused||s.trashedAt||p.label.includes('Demo')||p.label==='Diet Only'||!plan?'Blocked':starts>now?'Scheduled':p.redeemed===null?'Awaiting first login':'Active';
 return {...p,starts,expires,status};
}
export const readableCode=(p:{status?:string})=>['Active','Awaiting first login','Scheduled'].includes(p.status??'');
