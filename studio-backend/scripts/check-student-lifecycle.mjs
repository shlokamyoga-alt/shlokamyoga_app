import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync,existsSync,readdirSync} from 'node:fs';import {registerHooks} from 'node:module';import ts from 'typescript';
const db=new DatabaseSync(':memory:');for(const name of readdirSync(new URL('../drizzle/',import.meta.url)).filter(n=>n.endsWith('.sql')).sort())db.exec(readFileSync(new URL('../drizzle/'+name,import.meta.url),'utf8'));
function prepare(sql){let args=[];return {bind(...values){args=values;return this},async first(){return db.prepare(sql).get(...args)??null},async all(){return {results:db.prepare(sql).all(...args)}},async run(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}}}}}
globalThis.__STAFF_ENV={ATTENDANCE_KEY:'a'.repeat(64),DB:{prepare,async batch(items){db.exec('BEGIN');try{const result=[];for(const item of items)result.push(await item.run());db.exec('COMMIT');return result}catch(e){db.exec('ROLLBACK');throw e}}},PRIVATE_STUDIO_ORIGIN:'https://shlokam-attendance.virtuousmarketingg.chatgpt.site',PRIVATE_STUDIO_AUTH:'test-only-service-key'};
registerHooks({resolve(spec,ctx,next){if(spec==='cloudflare:workers')return {url:'data:text/javascript,export const env=globalThis.__STAFF_ENV;',shortCircuit:true};if(spec.startsWith('.')&&!/\.[a-z]+$/.test(spec)){const file=new URL(spec+'.ts',ctx.parentURL);if(existsSync(file))return next(file.href,ctx)}return next(spec,ctx)},load(url,ctx,next){if(url.endsWith('.ts'))return {format:'module',source:ts.transpileModule(readFileSync(new URL(url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText,shortCircuit:true};return next(url,ctx)}});


const RealDate=Date;let clock=RealDate.parse('2026-10-20T00:00:00Z');globalThis.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[clock]))}static now(){return clock}};
const {normalizeStudio,emptyState,today}=await import('../lib/model.ts');const {manageAccounts}=await import('../lib/staff-accounts.ts');const {attendancePeriods}=await import('../lib/attendance-shared.ts');
const staffService=await import('../app/api/staff-service/route.ts'),studentService=await import('../app/api/student-service/route.ts');
const staffProxy=await import('../../shlokam-yoga-join/app/api/staff/[...path]/route.ts'),studentProxy=await import('../../shlokam-yoga-join/app/api/student/[...path]/route.ts');
const owner='linked-owner',state=normalizeStudio(emptyState),batch=state.batches[0].id,batch2=state.batches[1].id;
state.students=[{id:'monthly',name:'Linked Monthly',phone:'+919000000001',email:'monthly@example.invalid',joined:'2026-10-08',batchId:batch,kind:'Online',notes:'PRIVATE HEALTH NOTE',paused:false,registrationStatus:'pending',whatsappConsent:false,emailConsent:false,plans:[{id:'monthly-plan',start:'2026-10-08',months:1,fee:2000,paid:0}]}];
db.prepare('INSERT INTO workspaces(owner,data,version) VALUES(?,?,1)').run(owner,JSON.stringify(state));
await manageAccounts(owner,owner,{action:'setup-owner',name:'Linked Owner',username:'linked-owner',password:'Linked test password 2026!'});
const originalFetch=globalThis.fetch;globalThis.fetch=async(url,init)=>{const path=new URL(url).pathname;if(path==='/api/staff-service')return staffService.POST(new Request(url,init));if(path==='/api/student-service')return studentService.POST(new Request(url,init));assert.fail('Unexpected network request')};
async function call(kind,path,{method='GET',body,cookie}={}){const headers={Origin:'https://register.shlokamyoga.com','Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},proxy=kind==='staff'?staffProxy:studentProxy;const r=await proxy[method](new Request('https://register.shlokamyoga.com/api/'+kind+'/'+path,{method,headers,...(body?{body:JSON.stringify(body)}:{})}),{params:Promise.resolve({path:path.split('/')})});return {status:r.status,headers:r.headers,data:await r.json()}}
let r=await call('staff','login',{method:'POST',body:{username:'linked-owner',password:'Linked test password 2026!'}});assert.equal(r.status,200);assert(!r.data.token);let staffCookie=r.headers.get('set-cookie').split(';')[0];
const paidIssue={action:'issue-student',student:'monthly',unit:'plan',count:1,kind:'paid'};
r=await call('staff','student-access',{method:'POST',cookie:staffCookie,body:paidIssue});assert.equal(r.status,400,'Unpaid membership must not get a paid code');
r=await call('staff','state',{cookie:staffCookie});assert.equal(r.status,200);const next=r.data.state,version=r.data.version;next.students[0].registrationStatus='active';next.students[0].plans[0].paid=2000;next.students[0].plans[0].paymentDate=today();
r=await call('staff','state',{method:'PUT',cookie:staffCookie,body:{state:next,version}});assert.equal(r.status,200);
r=await call('staff','student-access',{method:'POST',cookie:staffCookie,body:paidIssue});assert.equal(r.status,200);assert.match(r.data.code,/^\d{6}$/);assert.equal(r.data.phone,'+919000000001');assert.equal(r.data.appUrl,'https://register.shlokamyoga.com/learn');const pin=r.data.code;
r=await call('staff','attendance',{cookie:staffCookie});assert.equal(r.data.enrollments.length,0,'No attendance enrollment before first login');
r=await call('student','login',{method:'POST',body:{phone:'9000000001',code:pin}});assert.equal(r.status,200);assert.equal(r.data.attendanceEnabled,true);assert(!r.data.token);assert(!JSON.stringify(r.data).includes('PRIVATE HEALTH'));let studentCookie=r.headers.get('set-cookie').split(';')[0];
r=await call('student','attendance',{cookie:studentCookie});assert.equal(r.status,200);assert.equal(r.data.periods[0].start,'2026-10-20');assert.equal(r.data.periods[0].end,'2026-11-08');assert.equal(r.data.periods[0].total,0);
// Store a verified class report exactly as the Zoom updater does, without external services.
const cls={rows:[{key:'monthly-row',name:'Linked Monthly',email:'monthly@example.invalid',student:'monthly',ignored:false,segments:[[RealDate.parse('2026-10-20T00:30:00Z'),RealDate.parse('2026-10-20T01:00:00Z')]]}],roster:['monthly']};db.prepare('INSERT INTO att_sessions(id,owner,batch,day,data,updated) VALUES(?,?,?,?,?,?)').run('linked-class',owner,batch,'2026-10-20',JSON.stringify(cls),new Date().toISOString());
clock=RealDate.parse('2026-10-20T06:00:00Z');
const staffRead=await call('staff','attendance',{cookie:staffCookie}),studentRead=await call('student','attendance',{cookie:studentCookie});assert.equal(staffRead.status,200);assert.equal(studentRead.status,200);const studioSummary=attendancePeriods(next.students[0],staffRead.data.sessions,staffRead.data.holidays,today(),staffRead.data.enrollments)[0];assert.deepEqual(studentRead.data.periods[0],studioSummary);assert.equal(studioSummary.percent,100);assert.equal(studioSummary.present,1);assert(!JSON.stringify(studentRead.data).includes('monthly@example.invalid'));assert(!JSON.stringify(studentRead.data).includes('linked-class'));
assert.equal((await call('student','attendance')).status,401);assert.equal((await call('staff','attendance')).status,401);assert.equal((await call('student','state',{cookie:studentCookie})).status,404);

const {planExpiry}=await import('../lib/model.ts');
const expiry=RealDate.parse('2026-11-08T00:00:00+05:30');
assert.equal((await call('student','me',{cookie:studentCookie})).data.expires,expiry,'Late login must not extend membership');
async function edit(fn,studentChange){const auth=await call('staff','login',{method:'POST',body:{username:'linked-owner',password:'Linked test password 2026!'}});assert.equal(auth.status,200);staffCookie=auth.headers.get('set-cookie').split(';')[0];const latest=await call('staff','state',{cookie:staffCookie});assert.equal(latest.status,200);const candidate=structuredClone(latest.data.state);fn(candidate);const response=await call('staff','state',{method:'PUT',cookie:staffCookie,body:{state:candidate,version:latest.data.version,...(studentChange?{studentChange}:{})}});return {response,candidate,version:latest.data.version};}
// Genuine transfer preserves receipt snapshot and raw access code while live access follows the batch.
db.prepare('INSERT INTO student_zoom(owner,batch,url,updated) VALUES(?,?,?,?)').run(owner,batch,'https://zoom.us/j/123456789',new Date().toISOString());
db.prepare('INSERT INTO student_zoom(owner,batch,url,updated) VALUES(?,?,?,?)').run(owner,batch2,'https://zoom.us/j/987654321',new Date().toISOString());
const receiptBefore=db.prepare("SELECT id,data FROM receipts WHERE status='issued'").get();
clock=RealDate.parse('2026-10-21T00:00:00Z');
let edited=await edit(s=>s.students[0].batchId=batch2,{student:'monthly',kind:'transfer',date:'2026-10-21',reason:'Student requested later class'});assert.equal(edited.response.status,200,JSON.stringify(edited.response.data));
r=await call('student','login',{method:'POST',body:{phone:'9000000001',code:pin}});assert.equal(r.status,200);studentCookie=r.headers.get('set-cookie').split(';')[0];
let live=edited.response.data.state.students[0];assert.equal(live.batchHistory.length,2);assert.equal(live.batchHistory[0].to,'2026-10-21');assert.equal(live.plans[0].batchId,batch);assert.equal(db.prepare("SELECT id FROM receipts WHERE status='issued'").get().id,receiptBefore.id);
assert.equal((await call('student','join',{method:'POST',cookie:studentCookie,body:{}})).data.url,'https://zoom.us/j/987654321');
assert.equal((await call('student','me',{cookie:studentCookie})).data.expires,expiry);
let enroll=(await call('staff','attendance',{cookie:staffCookie})).data.enrollments;assert(enroll.some(e=>e.batch===batch&&e.end===RealDate.parse('2026-10-21T00:00:00+05:30')));assert(enroll.some(e=>e.batch===batch2));
// The same rolling period contains the original attendance and new batch attendance.
const cls2={...cls,rows:cls.rows.map(r=>({...r,segments:[[clock+1800000,clock+3600000]]}))};
db.prepare('INSERT INTO att_sessions(id,owner,batch,day,data,updated) VALUES(?,?,?,?,?,?)').run('linked-class-2',owner,batch2,'2026-10-21',JSON.stringify(cls2),new Date().toISOString());
clock+=7200000;r=await call('student','attendance',{cookie:studentCookie});assert.equal(r.data.periods[0].present,2);assert.equal(r.data.periods[0].percent,100);
// Backdating an existing membership adjusts its code dates, never its first successful login.
edited=await edit(s=>{s.students[0].joined='2026-10-05';s.students[0].plans[0].start='2026-10-05'});assert.equal(edited.response.status,200);assert.equal((await call('student','me',{cookie:studentCookie})).data.expires,RealDate.parse('2026-11-05T00:00:00+05:30'));assert.equal((await call('student','attendance',{cookie:studentCookie})).data.periods[0].start,'2026-10-20');
// Manager may not archive; forged lifecycle metadata and hard deletion are rejected.
const {applyLifecycle}=await import('../lib/student-lifecycle.ts');const current=edited.response.data.state;
const malicious=structuredClone(current);malicious.students[0].trashedAt=new Date().toISOString();assert.throws(()=>applyLifecycle(current,malicious,'manager'),e=>e.status===403);
edited=await edit(s=>s.students[0].batchHistory=[]);assert.equal(edited.response.status,409);
edited=await edit(s=>s.students=[]);assert.equal(edited.response.status,409);
edited=await edit(s=>s.students[0].batchId=batch);assert.equal(edited.response.status,409,'Batch changes require correction/transfer metadata');
// Pause revokes sessions immediately, preserves paid expiry and records inactive time.
const records={passes:db.prepare('SELECT COUNT(*) AS n FROM student_passes').get().n,receipts:db.prepare('SELECT COUNT(*) AS n FROM receipts').get().n};
clock=RealDate.parse('2026-10-22T00:00:00Z');edited=await edit(s=>s.students[0].paused=true);assert.equal(edited.response.status,200);assert.equal((await call('student','me',{cookie:studentCookie})).status,401);assert.equal((await call('student','login',{method:'POST',body:{phone:'9000000001',code:pin}})).status,401);
clock=RealDate.parse('2026-10-23T00:00:00Z');edited=await edit(s=>s.students[0].paused=false);assert.equal(edited.response.status,200);assert.equal(edited.response.data.state.students[0].inactivePeriods[0].end,clock);
r=await call('student','login',{method:'POST',body:{phone:'9000000001',code:pin}});assert.equal(r.status,200);let restoredCookie=r.headers.get('set-cookie').split(';')[0];
// Trash retains accounts, codes, receipts, contacts, reports and manual matches.
edited=await edit(s=>s.students[0].trashedAt=new Date().toISOString());assert.equal(edited.response.status,200);assert.equal((await call('student','me',{cookie:restoredCookie})).status,401);assert.equal(db.prepare('SELECT COUNT(*) AS n FROM student_passes').get().n,records.passes);assert.equal(db.prepare('SELECT COUNT(*) AS n FROM receipts').get().n,records.receipts);assert.equal(db.prepare('SELECT COUNT(*) AS n FROM student_accounts').get().n,1);assert.equal(db.prepare('SELECT COUNT(*) AS n FROM att_sessions').get().n,2);assert.equal(edited.response.data.state.students[0].phone,'+919000000001');
// A stale edit cannot restore Trash or affect related data.
const stale=await call('staff','state',{method:'PUT',cookie:staffCookie,body:{state:current,version:edited.version}});assert.equal(stale.status,409);
clock+=3600000;edited=await edit(s=>{delete s.students[0].trashedAt;s.students[0].paused=false});assert.equal(edited.response.status,200);assert.equal(edited.response.data.state.students[0].paused,true,'Server always restores paused');assert.equal((await call('student','login',{method:'POST',body:{phone:'9000000001',code:pin}})).status,401);
edited=await edit(s=>s.students[0].paused=false);assert.equal(edited.response.status,200);r=await call('student','login',{method:'POST',body:{phone:'9000000001',code:pin}});assert.equal(r.status,200);restoredCookie=r.headers.get('set-cookie').split(';')[0];assert.equal(r.data.expires,RealDate.parse('2026-11-05T00:00:00+05:30'));
// Reversible correction preserves earlier real transfers.
edited=await edit(s=>s.students[0].batchId=batch,{student:'monthly',kind:'correction',date:'2026-10-23',reason:'Incorrect current selection'});assert.equal(edited.response.status,200);assert.equal(edited.response.data.state.students[0].batchHistory.length,2);assert.equal(edited.response.data.state.students[0].batchHistory[0].to,'2026-10-21');
// Already disabled accounts stay disabled after Trash -> restore -> resume.
const account=db.prepare('SELECT id FROM student_accounts').get().id;
assert.equal((await call('staff','student-access',{method:'POST',cookie:staffCookie,body:{action:'disable',id:account}})).status,200);
await edit(s=>s.students[0].trashedAt=new Date().toISOString());await edit(s=>delete s.students[0].trashedAt);await edit(s=>s.students[0].paused=false);
assert.equal((await call('student','login',{method:'POST',body:{phone:'9000000001',code:pin}})).status,401);assert.equal(db.prepare('SELECT active FROM student_accounts').get().active,0);
assert(db.prepare("SELECT COUNT(*) AS n FROM studio_backups WHERE reset_id LIKE 'student-change-%'").get().n>=6);
assert(db.prepare("SELECT COUNT(*) AS n FROM staff_audit WHERE action='student.restored-paused'").get().n>=2);
globalThis.fetch=originalFetch;globalThis.Date=RealDate;
console.log('Lifecycle passed end to end: historical dates, late login expiry, dated transfer and correction, retained receipt/PIN, combined attendance, pause intervals, immediate sign-out, reversible Trash, paused restoration, independent disable, stale writes, audit backups and forged-history rejection.');
