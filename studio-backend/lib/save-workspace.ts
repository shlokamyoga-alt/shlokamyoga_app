import {checkContact,claimContact,contactKeys,prepareStaffContact,duplicateStudent} from './contact-identity';
import {env} from 'cloudflare:workers';
import {z} from 'zod';
import {emptyState,normalizeStudio,stateSchema} from './model';
import {withRegistrations} from './registrations';
import {StaffError} from './staff-accounts';
import {canSaveState,type StaffRole} from './staff-policy';
import {digest} from './staff-password';
import {applyLifecycle,batchChangeSchema} from './student-lifecycle';
import {planExpiry} from './model';
import {syncReceipts} from './receipts';

// One atomic write path for native owner and staff logins. Cleanup only runs when
// THIS write won its version check, including when another tab submits stale data.
export async function saveWorkspace(owner:string,raw:unknown,auth?:{role:StaffRole,session:string}){
 const input=z.object({state:stateSchema,version:z.number().int().min(0),deletedStudents:z.array(z.string().max(80)).max(1500).default([]),studentChange:batchChangeSchema.optional()}).parse(raw);
 const row=await env.DB!.prepare('SELECT data,version FROM workspaces WHERE owner=?').bind(owner).first<{data:string,version:number}>();
 if((row?.version??0)!==input.version)throw new StaffError('Records changed in another tab. Reload before saving.',409);
 const base=normalizeStudio(row?JSON.parse(row.data):emptyState),current=await withRegistrations(base);let next=input.state;
 const removedBatches=base.batches.filter(b=>!next.batches.some(n=>n.id===b.id)).map(b=>b.id);const explicit=new Set(input.deletedStudents);for(const id of explicit)if(!current.students.some(s=>s.id===id)||next.students.some(s=>s.id===id&&!s.trashedAt))throw new StaffError('Invalid student removal. Reload and try again.',409);
 // Public registrations do not increment the workspace version. Preserve new
 // arrivals the editor has not seen, unless its batch is explicitly deleted.
 for(const pending of current.students)if(!base.students.some(s=>s.id===pending.id)&&!next.students.some(s=>s.id===pending.id)&&!explicit.has(pending.id)&&!removedBatches.includes(pending.batchId))next={...next,students:[...next.students,pending]};
 next=stateSchema.parse(next);
 if(auth&&!canSaveState(auth.role,current,next))throw new StaffError('Only the owner can delete records or change studio settings.',403);
 // Explicit owner configuration takes precedence over legacy display migrations.
 if(JSON.stringify(next.batches)!==JSON.stringify(current.batches)||JSON.stringify(next.settings.formContent)!==JSON.stringify(current.settings.formContent)||JSON.stringify(next.settings.registrationPlans)!==JSON.stringify(current.settings.registrationPlans))next.settings.registrationSetupVersion=Math.max(3,next.settings.registrationSetupVersion);
 const recoveredContacts:string[]=[];for(let i=0;i<next.students.length;i++){if(current.students.some(s=>s.id===next.students[i].id))continue;const resolved=await prepareStaffContact(owner,current,next.students[i]);next.students[i]=resolved.student;if(resolved.recovered)recoveredContacts.push(resolved.student.id);}
 next=stateSchema.parse(next);
 for(const s of next.students){const old=current.students.find(x=>x.id===s.id);if(!old||old.phone!==s.phone||old.email.toLowerCase()!==s.email.toLowerCase()){const keys=contactKeys(s.phone,s.email);const duplicate=next.students.find(x=>x.id!==s.id&&contactKeys(x.phone,x.email).some(k=>keys.includes(k)));if(duplicate)throw duplicateStudent(duplicate);await checkContact(current,s.id,s.phone,s.email);}}
 const lifecycle=applyLifecycle(current,next,auth?.role??'owner',input.studentChange);next=stateSchema.parse(next);
 const tombstones=await env.DB!.prepare('SELECT id FROM deleted_students UNION ALL SELECT id FROM deleted_batches').all<{id:string}>();const removed=new Set(tombstones.results.map(r=>r.id));if(next.students.some(s=>removed.has(s.id))||next.batches.some(b=>removed.has(b.id)))throw new StaffError('A deleted record cannot be restored by an old tab. Reload and create a new record.',409);
 const batches=JSON.stringify(current.batches.filter(b=>!next.batches.some(n=>n.id===b.id)).map(b=>b.id));
 const staffActor=auth?await env.DB!.prepare('SELECT account FROM staff_sessions WHERE token_hash=?').bind(await digest(auth.session)).first<{account:string}>():null;
 const token=crypto.randomUUID(),data=JSON.stringify(next),at=new Date().toISOString();
 const guard='EXISTS(SELECT 1 FROM workspaces WHERE owner=? AND save_token=?)';
 let update:D1PreparedStatement;
 if(auth)update=env.DB!.prepare('UPDATE workspaces SET data=?,version=version+1,save_token=? WHERE owner=? AND version=? AND EXISTS(SELECT 1 FROM staff_sessions s JOIN staff_accounts a ON a.id=s.account WHERE s.token_hash=? AND s.expires>? AND a.active=1 AND a.owner=workspaces.owner)').bind(data,token,owner,input.version,await digest(auth.session),Date.now());
 else if(row)update=env.DB!.prepare('UPDATE workspaces SET data=?,version=version+1,save_token=? WHERE owner=? AND version=?').bind(data,token,owner,input.version);
 else update=env.DB!.prepare('INSERT OR IGNORE INTO workspaces(owner,data,version,save_token) VALUES(?,?,1,?)').bind(owner,data,token);
 const statements=[update];
 for(const id of recoveredContacts){const s=next.students.find(s=>s.id===id)!;statements.push(env.DB!.prepare('UPDATE student_accounts SET student=?,name=? WHERE owner=? AND username=? AND (student IS NULL OR student=?) AND '+guard).bind(s.id,s.name,owner,s.phone,s.id,owner,token));}
 for(const s of next.students){if(!current.students.some(o=>o.id===s.id)){
 statements.push(env.DB!.prepare('UPDATE student_accounts SET student=?,name=?,username=? WHERE owner=? AND id IN(SELECT account FROM demo_bookings WHERE id=? AND owner=?) AND '+guard).bind(s.id,s.name,s.phone,owner,s.id,owner,owner,token),env.DB!.prepare("UPDATE student_passes SET revoked=1 WHERE owner=? AND label='Booked Demo' AND account IN(SELECT account FROM demo_bookings WHERE id=? AND owner=?) AND "+guard).bind(owner,s.id,owner,owner,token),env.DB!.prepare('DELETE FROM student_sessions WHERE account IN(SELECT account FROM demo_bookings WHERE id=? AND owner=?) AND '+guard).bind(s.id,owner,owner,token));}}

 for(const s of next.students){const old=current.students.find(x=>x.id===s.id);if(!old||old.phone!==s.phone||old.email.toLowerCase()!==s.email.toLowerCase()){statements.push(env.DB!.prepare('DELETE FROM contact_keys WHERE record=? AND NOT EXISTS(SELECT 1 FROM demo_bookings WHERE id=contact_keys.record) AND '+guard).bind(s.id,owner,token),...claimContact(owner,s.id,s.phone,s.email,{sql:guard,args:[owner,token]}));}}
 if(lifecycle.changed||recoveredContacts.length){statements.push(env.DB!.prepare('INSERT INTO studio_backups(reset_id,owner,kind,record_id,data,created) SELECT ?,?,?,?,?,? WHERE '+guard).bind('student-change-'+token,owner,'workspace','before',JSON.stringify(current),at,owner,token));}
 for(const id of recoveredContacts)lifecycle.actions.push({action:'student.legacy-contact.reused',target:id});
 for(const event of lifecycle.actions)statements.push(env.DB!.prepare('INSERT INTO staff_audit(id,owner,actor,action,target,created) SELECT ?,?,?,?,?,? WHERE '+guard).bind(crypto.randomUUID(),owner,staffActor?.account??owner,event.action,event.target,at,owner,token));
 // Only empty batches can be deleted. Student accounts, passes, receipts and
 // registrations are retained by Trash; restoring never reconstructs lost data.
 statements.push(env.DB!.prepare('INSERT OR IGNORE INTO deleted_batches(id,owner,created) SELECT value,?,? FROM json_each(?) WHERE '+guard).bind(owner,at,batches,owner,token),env.DB!.prepare('DELETE FROM student_zoom WHERE owner=? AND batch IN(SELECT value FROM json_each(?)) AND '+guard).bind(owner,batches,owner,token));
 for(const s of next.students){const old=current.students.find(o=>o.id===s.id);if(!old)continue;
  if(s.paused!==old.paused||!!s.trashedAt!==!!old.trashedAt)statements.push(env.DB!.prepare('DELETE FROM student_sessions WHERE account IN(SELECT id FROM student_accounts WHERE owner=? AND student=?) AND '+guard).bind(owner,s.id,owner,token));
  for(const p of s.plans){const prior=old.plans.find(x=>x.id===p.id);if(!prior||prior.start===p.start&&prior.months===p.months&&prior.days===p.days&&prior.endDate===p.endDate)continue;
   statements.push(env.DB!.prepare("UPDATE student_passes SET starts=?,expires=? WHERE owner=? AND account IN(SELECT id FROM student_accounts WHERE owner=? AND student=?) AND label='Paid membership' AND starts=? AND expires=? AND "+guard).bind(Date.parse(p.start+'T00:00:00+05:30'),Date.parse(planExpiry(p)+'T00:00:00+05:30'),owner,owner,s.id,Date.parse(prior.start+'T00:00:00+05:30'),Date.parse(planExpiry(prior)+'T00:00:00+05:30'),owner,token));
  }
 }
 // Keep the account phone in sync when a student edits their contact number.
 for(const s of next.students){const old=current.students.find(c=>c.id===s.id);if(old&&old.phone!==s.phone){const conflict=await env.DB!.prepare('SELECT id FROM student_accounts WHERE username=? AND owner=? AND student<>?').bind(s.phone,owner,s.id).first();if(conflict)throw new StaffError('Another student login already uses that number. Use a different contact number.',409);statements.push(env.DB!.prepare('DELETE FROM student_sessions WHERE account IN(SELECT id FROM student_accounts WHERE owner=? AND student=?) AND '+guard).bind(owner,s.id,owner,token),env.DB!.prepare('UPDATE student_accounts SET username=?,name=? WHERE owner=? AND student=? AND '+guard).bind(s.phone,s.name,owner,s.id,owner,token));}}
 for(const s of next.students){const old=current.students.find(x=>x.id===s.id);if(old&&(old.name!==s.name||old.phone!==s.phone||old.email!==s.email)){statements.push(env.DB!.prepare('UPDATE student_accounts SET name=? WHERE owner=? AND student=? AND '+guard).bind(s.name,owner,s.id,owner,token),env.DB!.prepare("UPDATE demo_bookings SET data=json_set(data,'$.name',?,'$.phone',?,'$.email',?) WHERE id=? AND owner=? AND "+guard).bind(s.name,s.phone,s.email,s.id,owner,owner,token),env.DB!.prepare("UPDATE diet_grants SET data=json_set(data,'$.name',?,'$.phone',?,'$.email',?) WHERE owner=? AND account IN(SELECT id FROM student_accounts WHERE owner=? AND student=?) AND "+guard).bind(s.name,s.phone,s.email,owner,owner,s.id,owner,token));}}
 let result;try{result=await env.DB!.batch(statements)}catch(e){if(String(e).includes('contact_keys')||String(e).includes('UNIQUE'))throw new StaffError('Phone number or email is already registered. Use the existing record.',409);throw e;}if(!result[0].meta.changes)throw new StaffError('Records or session changed. Reload before saving.',409);
 let receiptsReady=true;try{await syncReceipts(owner,next,input.version+1)}catch{receiptsReady=false}
 return {version:input.version+1,receiptsReady,state:next};
}
