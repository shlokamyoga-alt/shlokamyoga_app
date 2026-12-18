import {z} from 'zod';
import {dateSchema,today,studentBatchAt,type Studio,type Student} from './model';
import {StaffError} from './staff-accounts';
export const batchChangeSchema=z.object({student:z.string().max(80),kind:z.enum(['correction','transfer']),date:dateSchema,reason:z.string().trim().min(1).max(300)});
export type BatchChange=z.infer<typeof batchChangeSchema>;
const same=(a:unknown,b:unknown)=>JSON.stringify(a??[])===JSON.stringify(b??[]);
export function applyLifecycle(current:Studio,next:Studio,role:'owner'|'manager',change?:BatchChange,now=Date.now()){
 let changed=false;const actions:{action:string,target:string}[]=[];
 for(const old of current.students){
  const s=next.students.find(s=>s.id===old.id);if(!s)throw new StaffError(role==='owner'?'Permanent removal is disabled. Reload and use Move to Trash.':'Only the owner can move students to Trash.',role==='owner'?409:403);
  if(!same(s.batchHistory,old.batchHistory)||!same(s.inactivePeriods,old.inactivePeriods))throw new StaffError('Student history changed or is missing. Reload before saving.',409);
  if(s.name!==old.name||s.phone!==old.phone||s.email!==old.email){changed=true;actions.push({action:'student.contact.corrected',target:s.id});}
  const trash=!!s.trashedAt!==!!old.trashedAt;
  if(trash){if(role!=='owner')throw new StaffError('Only the owner can move or restore students from Trash.',403);s.trashedAt=s.trashedAt?new Date(now).toISOString():undefined;if(!s.trashedAt)s.paused=true;changed=true;actions.push({action:s.trashedAt?'student.trashed':'student.restored-paused',target:s.id});}
  else if(s.trashedAt!==old.trashedAt)throw new StaffError('Trash history cannot be edited.',409);
  if(s.batchId!==old.batchId){
   if(!change||change.student!==s.id)throw new StaffError('Use Change batch to choose a correction or a dated transfer.',409);
   if(s.trashedAt)throw new StaffError('Restore this student before changing the batch.',409);
   if(change.date<old.joined||change.date>today())throw new StaffError('Choose an effective date between joining and today.');
   const history=old.batchHistory?.length?structuredClone(old.batchHistory):[{batchId:old.batchId,from:old.joined}];
   if(change.kind==='transfer'){
    const last=history[history.length-1];if(last.to||change.date<=last.from)throw new StaffError('Transfer must follow the latest batch assignment. Use correction for a mistaken selection.');
    last.to=change.date;history.push({batchId:s.batchId,from:change.date});
    // Preserve the batch printed on existing membership receipts.
    for(const p of s.plans){const prior=old.plans.find(x=>x.id===p.id);if(prior&&prior.fee===p.fee)p.batchId=prior.batchId??studentBatchAt(old,prior.start);}
   }else{
    // Correct only the current assignment; earlier genuine transfers remain.
    history[history.length-1].batchId=s.batchId;
   }
   s.batchHistory=history;changed=true;actions.push({action:'student.batch.'+change.kind,target:JSON.stringify({student:s.id,from:old.batchId,to:s.batchId,date:change.date,reason:change.reason})});
  }
  s.inactivePeriods=old.inactivePeriods?structuredClone(old.inactivePeriods):undefined;
  for(const reason of ['pause','trash'] as const){
   const before=reason==='pause'?old.paused:!!old.trashedAt,after=reason==='pause'?s.paused:!!s.trashedAt;
   if(before===after)continue;
   const periods=s.inactivePeriods??=[];
   if(after)periods.push({start:now,reason});else{const open=periods.findLast(p=>p.reason===reason&&p.end===undefined);if(open)open.end=now;}
   changed=true;
  }
  if(s.paused!==old.paused)actions.push({action:s.paused?'student.paused':'student.resumed',target:s.id});
  if(s.joined!==old.joined||s.plans.some(p=>{const prior=old.plans.find(x=>x.id===p.id);return prior&&(prior.start!==p.start||prior.months!==p.months||prior.endDate!==p.endDate)})){changed=true;actions.push({action:'student.membership.dates.updated',target:s.id});}
 }
 for(const s of next.students)if(!current.students.some(o=>o.id===s.id)&&(s.trashedAt||s.batchHistory?.length||s.inactivePeriods?.length))throw new StaffError('New students cannot supply historical lifecycle events.');
 for(const b of current.batches)if(!next.batches.some(x=>x.id===b.id)&&current.students.some(s=>s.batchId===b.id||s.batchHistory?.some(h=>h.batchId===b.id)))throw new StaffError('This batch has student history, including Trash. Keep it and hide it from the registration form.',409);
 if(change&&!actions.some(a=>a.action==='student.batch.'+change.kind))throw new StaffError('Choose a different batch.');
 return {changed,actions};
}
