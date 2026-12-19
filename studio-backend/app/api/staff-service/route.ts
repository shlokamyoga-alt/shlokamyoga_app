import {resetWithRecovery} from '../../../lib/staff-recovery';
import {readAttendance,attendanceAction,attendanceHealth} from '../../../lib/attendance';
import {studioRevenue} from '../../../lib/revenue';
import {saveWorkspace} from '../../../lib/save-workspace';
// Owner-private service endpoint. The public login proxy keeps the service credential server-side.
import {listStudentAccess,manageStudentAccess} from '../../../lib/student-access';
import {env} from 'cloudflare:workers';import {z} from 'zod';
import {requirePrivateStudioService} from '../../../lib/private-service';
import {authenticated,audit,errorResponse,listAccounts,login,manageAccounts,StaffError,workspace,publicUser} from '../../../lib/staff-accounts';import {digest} from '../../../lib/staff-password';import {canSaveState} from '../../../lib/staff-policy';import {normalizeStudio,stateSchema} from '../../../lib/model';import {withRegistrations} from '../../../lib/registrations';import {syncReceipts} from '../../../lib/receipts';import {makeReceiptPdf} from '../../../lib/receipt-pdf';
const requestSchema=z.object({op:z.enum(['recovery-reset','login','logout','me','state-get','state-put','revenue','attendance-get','attendance-post','receipts','receipt-pdf','team-get','team-post','student-access-get','student-access-post','demos','diets','nutrition']),session:z.string().max(100).default(''),clientHash:z.string().regex(/^[a-f0-9]{64}$/),data:z.unknown().optional(),id:z.string().max(100).optional(),student:z.string().max(100).optional()});
export async function POST(req:Request){const denied=requirePrivateStudioService(req);if(denied)return denied;try{const raw=await req.text();if(raw.length>6500000)throw new StaffError('Data limit reached.',413);const input=requestSchema.parse(JSON.parse(raw));const json=(value:unknown)=>Response.json(value,{headers:{'Cache-Control':'no-store'}});if(input.op==='recovery-reset')return json(await resetWithRecovery(input.data,input.clientHash));if(input.op==='login')return json(await login(input.data,input.clientHash));const u=await authenticated(input.session);const w=await workspace();if(u.owner!==w.owner)throw new StaffError('Access denied.',403);
if(input.op==='logout'){await env.DB!.prepare('DELETE FROM staff_sessions WHERE token_hash=?').bind(await digest(input.session)).run();return json({ok:true})}
if(input.op==='demos'||input.op==='diets')throw new StaffError('This feature has been removed.',410);
if(input.op==='me')return json({user:publicUser(u)});
if(input.op==='student-access-get'||input.op==='student-access-post')return json(input.op==='student-access-get'?await listStudentAccess(w.owner):await manageStudentAccess(w.owner,u.id,u.role,input.data));
if(input.op==='team-get'||input.op==='team-post'){if(u.role!=='owner')throw new StaffError('Only the owner can manage access.',403);return json(input.op==='team-get'?await listAccounts(w.owner):await manageAccounts(w.owner,u.id,input.data))}
const current=normalizeStudio(JSON.parse(w.data));
if(input.op==='nutrition'){const {nutritionStaff}=await import('../../../lib/nutrition');const result=await nutritionStaff(w.owner,u.id,u.role,await withRegistrations(current),input.data);return result instanceof Response?result:json(result);}
if(input.op==='attendance-get'){const data=await readAttendance(w.owner);return json({...data,...await attendanceHealth(w.owner,data)});}
if(input.op==='attendance-post')return json(await attendanceAction(w.owner,u.id,u.role,input.data));
if(input.op==='revenue')return json(await studioRevenue(w.owner,current,w.version));
if(input.op==='state-get')return json({state:await withRegistrations(current),version:w.version});
if(input.op==='state-put'){const result=await saveWorkspace(w.owner,input.data,{role:u.role,session:input.session});await audit(w.owner,u.id,'workspace.updated');return json(result);}
if(input.op==='receipts'){await syncReceipts(w.owner,current,w.version);const rows=input.student?await env.DB!.prepare('SELECT id,number,data,created,status FROM receipts WHERE owner=? AND student=? ORDER BY created DESC LIMIT 300').bind(w.owner,input.student).all():await env.DB!.prepare('SELECT id,number,data,created,status FROM receipts WHERE owner=? ORDER BY created DESC LIMIT 300').bind(w.owner).all();return json({receipts:rows.results.map(r=>({id:r.id,number:r.number,created:r.created,status:r.status,snapshot:JSON.parse(String(r.data))}))});}
if(input.op==='receipt-pdf'){const row=await env.DB!.prepare('SELECT number,data,created,status FROM receipts WHERE id=? AND owner=?').bind(input.id??'',w.owner).first<{number:string,data:string,created:string,status:string}>();if(!row)throw new StaffError('Receipt not found.',404);const pdf=await makeReceiptPdf({...row,snapshot:JSON.parse(row.data)});return new Response(pdf as unknown as BodyInit,{headers:{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="'+row.number+'.pdf"','Cache-Control':'private, no-store'}})}throw new StaffError('Unknown request.',404);
}catch(e){return errorResponse(e)}}
