import {env} from 'cloudflare:workers';
import {z} from 'zod';
import {digest} from './staff-password';
import {accessCode,initRecordingStaff,lookupRecordingStaff,phoneNumber,revokeRecordingStaff,saveRecordingStaff,staffSession} from './recording-staff';
import {StaffError} from './staff-accounts';
const db=()=>env.DB!;
const now=()=>new Date().toISOString();
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const slot=z.enum(['am05','am06','am07','am0830','am10','pm05','pm06','pm07']);
const day=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>{const d=new Date(v+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===v&&v<=today()},'Choose a valid date on or before today (IST).');
const id=z.string().uuid();
const request=z.discriminatedUnion('action',[
 z.object({action:z.literal('list')}),
 z.object({action:z.literal('add'),title:z.string().trim().min(1).max(100),source:slot,date:day.optional()}),
 z.object({action:z.literal('mark'),id,slot,date:day.optional()}),
 z.object({action:z.literal('undo'),id,slot}),
 z.object({action:z.literal('log-live'),slot,date:day,title:z.string().trim().max(100).optional()}),
 z.object({action:z.literal('remove-live'),slot,date:day}),
 z.object({action:z.literal('day-pick'),id,date:day}),
 z.object({action:z.literal('day-name-add'),title:z.string().trim().min(1).max(100),date:day}),
 z.object({action:z.literal('day-unpick'),id,date:day}),
 z.object({action:z.literal('edit'),id,title:z.string().trim().min(1).max(100),source:slot}),
 z.object({action:z.literal('correct-play'),id,slot,to:slot}),
 z.object({action:z.literal('save-staff'),name:z.string().trim().min(1).max(80),phone:phoneNumber,code:accessCode}),
 z.object({action:z.literal('revoke-staff'),phone:phoneNumber}),
 z.object({action:z.literal('delete'),id}),
 z.object({action:z.literal('logout')}),
 z.object({action:z.literal('favorite'),slot,enabled:z.boolean()})
]);
const employeeActions=new Set(['list','mark','add','logout','undo','log-live','remove-live','day-pick','day-name-add','day-unpick','edit','correct-play','delete','favorite']);
const headers={'Cache-Control':'private, no-store'};
export async function readRecordingRequest(req:Request){const raw=await req.text();if(raw.length>3500)throw new StaffError('Request too large.',413);try{return JSON.parse(raw)}catch{throw new StaffError('Invalid request.')}}
export const recordingReply=(value:unknown)=>Response.json(value,{headers});
async function init(){
 await db().batch([
 db().prepare('CREATE TABLE IF NOT EXISTS recording_items (owner TEXT NOT NULL,id TEXT NOT NULL,title TEXT NOT NULL, source TEXT NOT NULL, date TEXT NOT NULL, created TEXT NOT NULL, PRIMARY KEY(owner,id), UNIQUE(owner,title,source,date))'),
 db().prepare('CREATE TABLE IF NOT EXISTS recording_plays (owner TEXT NOT NULL, recording TEXT NOT NULL, slot TEXT NOT NULL, date TEXT NOT NULL, actor TEXT NOT NULL, marked TEXT NOT NULL, PRIMARY KEY(owner,recording,slot))'),
 db().prepare('CREATE TABLE IF NOT EXISTS recording_favorites (owner TEXT NOT NULL, slot TEXT NOT NULL, PRIMARY KEY(owner,slot))'),
 db().prepare('CREATE TABLE IF NOT EXISTS recording_employee_activity (owner TEXT NOT NULL,id TEXT NOT NULL,recording TEXT NOT NULL,kind TEXT NOT NULL,title TEXT NOT NULL,slot TEXT NOT NULL,actor TEXT NOT NULL,date TEXT NOT NULL,created TEXT NOT NULL,PRIMARY KEY(owner,id))'),
 db().prepare('CREATE INDEX IF NOT EXISTS recording_activity_latest ON recording_employee_activity(owner,created DESC,id DESC)'),
 db().prepare('CREATE TABLE IF NOT EXISTS recording_live_sessions (owner TEXT NOT NULL, date TEXT NOT NULL, slot TEXT NOT NULL, title TEXT NOT NULL, actor TEXT NOT NULL, PRIMARY KEY(owner,date,slot))'),
 db().prepare('CREATE INDEX IF NOT EXISTS recording_daily_playbacks ON recording_plays(owner,date,slot)'),
 db().prepare('CREATE TABLE IF NOT EXISTS recording_day_picks (owner TEXT NOT NULL,date TEXT NOT NULL,recording TEXT NOT NULL,color INTEGER NOT NULL,PRIMARY KEY(owner,date,recording),UNIQUE(owner,date,color))'),
 db().prepare('CREATE TABLE IF NOT EXISTS recording_day_names (owner TEXT NOT NULL,date TEXT NOT NULL,id TEXT NOT NULL,title TEXT NOT NULL,title_key TEXT NOT NULL,PRIMARY KEY(owner,id),UNIQUE(owner,date,title_key))')
 ]);
}
export async function recordingAction(owner:string,input:unknown,access:{role:'owner'}|{role:'employee',token:string}){
 const p=request.parse(input), isOwner=access.role==='owner';
 let actor='Owner', hash='';
 if(isOwner){await init();await initRecordingStaff();}
 else {
  if(!employeeActions.has(p.action))throw new StaffError('This action is for the owner only.',403);
  if(!/^[a-f0-9]{64}$/.test(access.token))throw new StaffError('Sign in with your staff mobile number and access code.',401);
  hash=await digest(access.token);
  if(p.action==='logout'){await db().prepare('DELETE FROM recording_staff_tokens WHERE owner=? AND token_hash=?').bind(owner,hash).run();return {ok:true};}
  const found=await lookupRecordingStaff(owner,hash);
  if(!found)throw new StaffError('Your access expired or changed. Sign in again with the current code.',401);
  actor=found.name;
  await init();
 }
 const writeGate=isOwner?'':' AND EXISTS ('+staffSession+')';
 const writeParams=isOwner?[]:[owner,hash,Date.now()];
 if(p.action==='list'){
  const [records,plays,live,picks,dayNames]=await db().batch([
   db().prepare('SELECT id,title,source,date FROM recording_items WHERE owner=? ORDER BY date DESC,created DESC').bind(owner),
   db().prepare('SELECT recording,slot,date,actor,marked FROM recording_plays WHERE owner=?').bind(owner),
   db().prepare('SELECT slot,date,title,actor FROM recording_live_sessions WHERE owner=? ORDER BY date DESC,slot').bind(owner),
   db().prepare('SELECT date,recording,color FROM recording_day_picks WHERE owner=? ORDER BY date DESC,color').bind(owner),
   db().prepare('SELECT id,date,title FROM recording_day_names WHERE owner=? ORDER BY date DESC,title').bind(owner)
  ]);
  const [favorites,recent,counts]=await db().batch([
   db().prepare('SELECT slot FROM recording_favorites WHERE owner=?').bind(owner),
   db().prepare('SELECT id,recording,kind,title,slot,actor,date FROM recording_employee_activity WHERE owner=? ORDER BY created DESC,id DESC LIMIT 60').bind(owner),
   db().prepare('SELECT actor,kind,COUNT(*) AS total FROM recording_employee_activity WHERE owner=? GROUP BY actor,kind ORDER BY actor').bind(owner)
  ]);
  const tracker={records:records.results,plays:plays.results,live:live.results,picks:picks.results,dayNames:dayNames.results,favorites:favorites.results.map(row=>(row as {slot:string}).slot),activity:recent.results,activityCounts:counts.results};
  if(!isOwner){
   if(!await lookupRecordingStaff(owner,hash))throw new StaffError('Sign in again with your staff mobile number and access code.',401);
   return {...tracker,staffName:actor};
  }
  const staff=await db().prepare('SELECT name,phone,last_login AS lastLogin FROM recording_staff_accounts WHERE owner=? ORDER BY name,phone').bind(owner).all();
  return {...tracker,staff:staff.results};
 }
 if(p.action==='save-staff')return saveRecordingStaff(owner,p.name,p.phone,p.code);
 if(p.action==='revoke-staff')return revokeRecordingStaff(owner,p.phone);
 if(p.action==='log-live'){
  const title=p.title||'Live class';
  const insert=db().prepare('INSERT INTO recording_live_sessions(owner,date,slot,title,actor) SELECT ?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM recording_plays WHERE owner=? AND date=? AND slot=?)'+writeGate+' ON CONFLICT(owner,date,slot) DO NOTHING').bind(owner,p.date,p.slot,title,actor,owner,p.date,p.slot,...writeParams);
  const result=isOwner?await insert.run():(await db().batch([
   insert,
   db().prepare("INSERT INTO recording_employee_activity(owner,id,recording,kind,title,slot,actor,date,created) SELECT ?,?,?,'live',?,?,?,?,? WHERE changes()=1").bind(owner,crypto.randomUUID(),'live:'+p.date+':'+p.slot,title,p.slot,actor,p.date,now())
  ]))[0];
  if(!result.meta.changes)throw new StaffError('This batch already has a session on that date. Remove the existing entry first.',409);
  return {ok:true};
 }
 if(p.action==='remove-live'){
  await db().prepare('DELETE FROM recording_live_sessions WHERE owner=? AND date=? AND slot=?'+writeGate).bind(owner,p.date,p.slot,...writeParams).run();
  return {ok:true};
 }
 if(p.action==='day-pick'){
  const inserted=await db().prepare('INSERT OR IGNORE INTO recording_day_picks(owner,date,recording,color) SELECT ?,?,?,colors.n FROM (SELECT 0 AS n UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7) AS colors WHERE NOT EXISTS (SELECT 1 FROM recording_day_picks WHERE owner=? AND date=? AND color=colors.n) AND EXISTS (SELECT 1 FROM recording_items WHERE owner=? AND id=?)'+writeGate+' ORDER BY colors.n LIMIT 1').bind(owner,p.date,p.id,owner,p.date,owner,p.id,...writeParams).run();
  if(!inserted.meta.changes&&!await db().prepare('SELECT color FROM recording_day_picks WHERE owner=? AND date=? AND recording=?').bind(owner,p.date,p.id).first())throw new StaffError('Could not add this recording. Choose an existing recording and keep up to eight per date.',409);
  return {ok:true};
 }
 if(p.action==='day-name-add'){
  const namedId=crypto.randomUUID();
  const key=p.title.normalize('NFKC').replace(/\s+/g,' ').toLowerCase();
  const [inserted]=await db().batch([
   db().prepare('INSERT OR IGNORE INTO recording_day_picks(owner,date,recording,color) SELECT ?,?,?,colors.n FROM (SELECT 0 AS n UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7) AS colors WHERE NOT EXISTS (SELECT 1 FROM recording_day_picks WHERE owner=? AND date=? AND color=colors.n) AND NOT EXISTS (SELECT 1 FROM recording_day_names WHERE owner=? AND date=? AND title_key=?)'+writeGate+' ORDER BY colors.n LIMIT 1').bind(owner,p.date,namedId,owner,p.date,owner,p.date,key,...writeParams),
   db().prepare('INSERT INTO recording_day_names(owner,date,id,title,title_key) SELECT owner,date,recording,?,? FROM recording_day_picks WHERE owner=? AND date=? AND recording=?').bind(p.title,key,owner,p.date,namedId),
   ...(isOwner?[]:[db().prepare("INSERT INTO recording_employee_activity(owner,id,recording,kind,title,slot,actor,date,created) SELECT owner,?,id,'name',title,'',?,date,? FROM recording_day_names WHERE owner=? AND date=? AND id=?").bind(crypto.randomUUID(),actor,now(),owner,p.date,namedId)])
  ]);
  if(!inserted.meta.changes)throw new StaffError('This name is already on the list, or all eight recording spaces are used for this date.',409);
  return {ok:true,id:namedId};
 }
 if(p.action==='day-unpick'){
  const [removed]=await db().batch([
   db().prepare('DELETE FROM recording_day_picks WHERE owner=? AND date=? AND recording=? AND NOT EXISTS (SELECT 1 FROM recording_plays WHERE owner=? AND date=? AND recording=?)'+writeGate).bind(owner,p.date,p.id,owner,p.date,p.id,...writeParams),
   db().prepare('DELETE FROM recording_day_names WHERE owner=? AND date=? AND id=? AND NOT EXISTS (SELECT 1 FROM recording_day_picks WHERE owner=? AND date=? AND recording=?) AND NOT EXISTS (SELECT 1 FROM recording_plays WHERE owner=? AND recording=?)'+writeGate).bind(owner,p.date,p.id,owner,p.date,p.id,owner,p.id,...writeParams)
  ]);
  if(!removed.meta.changes)throw new StaffError('This recording was already played on that date, or it is no longer selected.',409);
  return {ok:true};
 }
 if(p.action==='delete'){
  const results=await db().batch([
   db().prepare('DELETE FROM recording_items WHERE owner=? AND id=?'+writeGate).bind(owner,p.id,...writeParams),
   db().prepare('DELETE FROM recording_plays WHERE owner=? AND recording=?'+writeGate).bind(owner,p.id,...writeParams),
   db().prepare('DELETE FROM recording_day_picks WHERE owner=? AND recording=?'+writeGate).bind(owner,p.id,...writeParams),
   db().prepare('DELETE FROM recording_employee_activity WHERE owner=? AND recording=?'+writeGate).bind(owner,p.id,...writeParams)
  ]);
  if(!results[0].meta.changes)throw new StaffError('Recording not found or already deleted.',404);
  return {ok:true};
 }
 if(p.action==='edit'){
  const result=await db().prepare('UPDATE OR IGNORE recording_items SET title=?,source=? WHERE owner=? AND id=? AND NOT EXISTS (SELECT 1 FROM recording_plays WHERE owner=? AND recording=? AND slot=?)'+writeGate).bind(p.title,p.source,owner,p.id,owner,p.id,p.source,...writeParams).run();
  if(!result.meta.changes)throw new StaffError('Could not save. The name may already be in use, or the new live batch is marked as played. Correct or undo that playback first.',409);
  return {ok:true};
 }
 if(p.action==='correct-play'){
  const result=await db().prepare('UPDATE OR IGNORE recording_plays AS current SET slot=? WHERE owner=? AND recording=? AND slot=? AND EXISTS (SELECT 1 FROM recording_items WHERE owner=? AND id=? AND source<>?) AND NOT EXISTS (SELECT 1 FROM recording_live_sessions AS l WHERE l.owner=current.owner AND l.date=current.date AND l.slot=?) AND NOT EXISTS (SELECT 1 FROM recording_plays AS p WHERE p.owner=current.owner AND p.date=current.date AND p.slot=?)'+writeGate).bind(p.to,owner,p.id,p.slot,owner,p.id,p.to,p.to,p.to,...writeParams).run();
  if(!result.meta.changes)throw new StaffError('That batch already saw the recording, already has a session that day, or this playback changed.',409);
  return {ok:true};
 }
 if(p.action==='favorite'){
  await db().prepare(p.enabled?'INSERT INTO recording_favorites(owner,slot) SELECT ?,? WHERE 1=1'+writeGate+' ON CONFLICT(owner,slot) DO NOTHING':'DELETE FROM recording_favorites WHERE owner=? AND slot=?'+writeGate).bind(owner,p.slot,...writeParams).run();
  return {ok:true};
 }
 if(p.action==='add'){
  const recordingId=crypto.randomUUID();
  const date=p.date??today(),timestamp=now();
  const insert=db().prepare('INSERT INTO recording_items(owner,id,title,source,date,created) SELECT ?,?,?,?,?,? WHERE 1=1'+(isOwner?'':' AND EXISTS ('+staffSession+')')+' ON CONFLICT(owner,title,source,date) DO NOTHING').bind(owner,recordingId,p.title,p.source,date,timestamp,...(isOwner?[]:[owner,hash,Date.now()]));
  const result=isOwner?await insert.run():(await db().batch([
   insert,
   db().prepare("INSERT INTO recording_employee_activity(owner,id,recording,kind,title,slot,actor,date,created) SELECT owner,?,id,'add',title,source,?,?,? FROM recording_items WHERE owner=? AND id=?").bind(crypto.randomUUID(),actor,today(),timestamp,owner,recordingId)
  ]))[0];
  if(!result.meta.changes&&!isOwner&&!(await lookupRecordingStaff(owner,hash)))throw new StaffError('Sign in again with your staff mobile number and access code.',401);
  if(!result.meta.changes)throw new StaffError('This recording is already in the tracker.',409);
  return {ok:true,id:recordingId};
 }
 if(p.action==='undo'){await db().prepare('DELETE FROM recording_plays WHERE owner=? AND recording=? AND slot=?'+writeGate).bind(owner,p.id,p.slot,...writeParams).run();return {ok:true}}
 if(p.action==='mark'){
  const date=p.date??today(),timestamp=now();
  const row=await db().prepare('SELECT source,title,NULL AS namedDate FROM recording_items WHERE owner=? AND id=? UNION ALL SELECT NULL AS source,title,date AS namedDate FROM recording_day_names WHERE owner=? AND id=?').bind(owner,p.id,owner,p.id).first<{source:string|null,title:string,namedDate:string|null}>();
  if(!row)throw new StaffError('Recording not found.',404);
  if(row.namedDate&&row.namedDate!==date)throw new StaffError('This recording name belongs to another date.',409);
  if(row.source===p.slot)throw new StaffError('This batch already had the live class.',409);
  const recordingExists=row.namedDate?'EXISTS (SELECT 1 FROM recording_day_names WHERE owner=? AND id=? AND date=?)':'EXISTS (SELECT 1 FROM recording_items WHERE owner=? AND id=? AND source<>?)';
  const gate=' AND '+recordingExists+' AND NOT EXISTS (SELECT 1 FROM recording_live_sessions WHERE owner=? AND date=? AND slot=?) AND NOT EXISTS (SELECT 1 FROM recording_plays WHERE owner=? AND date=? AND slot=?)'+(isOwner?'':' AND EXISTS ('+staffSession+')');
  const values=[owner,p.id,p.slot,date,actor,timestamp,owner,p.id,row.namedDate?date:p.slot,owner,date,p.slot,owner,date,p.slot,...(isOwner?[]:[owner,hash,Date.now()])];
  const insert=db().prepare('INSERT INTO recording_plays(owner,recording,slot,date,actor,marked) SELECT ?,?,?,?,?,? WHERE 1=1'+gate+' ON CONFLICT(owner,recording,slot) DO NOTHING').bind(...values);
  const result=isOwner?await insert.run():(await db().batch([
   insert,
   db().prepare("INSERT INTO recording_employee_activity(owner,id,recording,kind,title,slot,actor,date,created) SELECT ?,?,?,'play',?,?,?,?,? WHERE changes()=1").bind(owner,crypto.randomUUID(),p.id,row.title,p.slot,actor,date,timestamp)
  ]))[0];
  if(!result.meta.changes&&!isOwner&&!(await lookupRecordingStaff(owner,hash)))throw new StaffError('Sign in again with your staff mobile number and access code.',401);
  if(!result.meta.changes)throw new StaffError('That batch already saw this recording or has a session logged for the selected date.',409);
  return {ok:true};
 }
 throw new StaffError('Unknown recording action.',404);
}
