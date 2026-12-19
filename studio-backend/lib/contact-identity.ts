import {env} from 'cloudflare:workers';
import {normalizePhone,type Studio,type Student} from './model';
import {StaffError} from './staff-accounts';
export const contactKeys=(phone:string,email:string)=>['phone:'+normalizePhone(phone),...(email.trim()?['email:'+email.trim().toLowerCase()]:[])];
export async function allContacts(state:Studio){const rows=await env.DB!.prepare('SELECT id,data FROM demo_bookings UNION ALL SELECT id,data FROM diet_grants').all<{id:string,data:string}>();return [...state.students,...rows.results.map(r=>({...JSON.parse(r.data),id:JSON.parse(r.data).recordId??r.id}))] as {id:string,phone:string,email:string}[];}
export async function checkContact(state:Studio,id:string,phone:string,email:string){const keys=contactKeys(phone,email);const contacts=await allContacts(state);if(contacts.some(c=>c.id!==id&&contactKeys(c.phone??'',c.email??'').some(k=>keys.includes(k))))throw new StaffError('This phone number or email is already registered. Search the existing contact or contact Shlokam Yoga.',409);for(const key of keys){const found=await env.DB!.prepare('SELECT record FROM contact_keys WHERE `key`=?').bind(key).first<{record:string}>();if(found&&found.record!==id)throw new StaffError('This phone number or email is already registered. Use the existing record.',409);}}
// Unique keys are claimed in the same D1 transaction as the record write.
export function claimContact(owner:string,id:string,phone:string,email:string,guard?:{sql:string,args:unknown[]}){return contactKeys(phone,email).map(key=>env.DB!.prepare('INSERT INTO contact_keys(`key`,owner,record) SELECT ?,?,?'+(guard?' WHERE '+guard.sql:'')+' ON CONFLICT(`key`) DO UPDATE SET record=CASE WHEN record=excluded.record THEN record ELSE NULL END').bind(key,owner,id,...(guard?.args??[])));}

// Staff additions reuse retired demo/diet identities rather than creating a second person.
// No legacy rows, payment receipts or attendance records are deleted here.
export type ContactConflict={studentId:string,name:string,phone:string,location:'students'|'trash'};
export function duplicateStudent(s:Student){return new StaffError(s.trashedAt?'This phone number belongs to a student in Trash. Restore the existing student.':'This phone number already belongs to '+s.name+'. Open the existing student to edit or renew.',409,{studentId:s.id,name:s.name,phone:s.phone,location:s.trashedAt?'trash':'students'});}
export async function prepareStaffContact(owner:string,state:Studio,incoming:Student){
 const phone=normalizePhone(incoming.phone),keys=contactKeys(phone,incoming.email);
 const existing=state.students.find(s=>s.id!==incoming.id&&contactKeys(s.phone,s.email).some(k=>keys.includes(k)));if(existing)throw duplicateStudent(existing);
 const claimed=await env.DB!.prepare('SELECT `key`,owner,record FROM contact_keys WHERE `key`=?').bind('phone:'+phone).first<{key:string,owner:string,record:string}>();
 if(claimed&&claimed.owner!==owner)throw new StaffError('This contact belongs to another workspace. Contact the studio owner.',409);
 const claimedStudent=claimed?state.students.find(s=>s.id===claimed.record):undefined;if(claimedStudent)throw duplicateStudent(claimedStudent);
 const contacts=await allContacts(state),legacy=contacts.filter(c=>!state.students.some(s=>s.id===c.id)&&normalizePhone(c.phone??'')===phone);
 const identities=[...new Set(legacy.map(c=>c.id))];
 if(identities.length>1||claimed&&identities.length&&claimed.record!==identities[0])throw new StaffError('Older contact records conflict for this number. Ask the owner to review them before adding a student.',409);
 const account=await env.DB!.prepare('SELECT student FROM student_accounts WHERE owner=? AND username=?').bind(owner,phone).first<{student:string|null}>();
 const accountStudent=account?.student?state.students.find(s=>s.id===account.student):undefined;if(accountStudent)throw duplicateStudent(accountStudent);
 const id=identities[0]??claimed?.record??account?.student??incoming.id;
 if(account?.student&&account.student!==id)throw new StaffError('Older login records conflict for this number. Ask the owner to review them.',409);
 if(id!==incoming.id){
  if(await env.DB!.prepare('SELECT id FROM deleted_students WHERE id=?').bind(id).first())throw new StaffError('This contact was archived by the older system. Its history has been retained; contact the owner before restoring it.',409);
  if(await env.DB!.prepare('SELECT id FROM registrations WHERE id=?').bind(id).first())throw new StaffError('An earlier registration exists for this contact. Reload Students and clear all batch filters before editing it.',409);
 }
 const oldEmail=legacy.find(c=>c.email)?.email??'';
 return {student:{...incoming,id,phone,email:incoming.email||oldEmail},recovered:id!==incoming.id};
}
