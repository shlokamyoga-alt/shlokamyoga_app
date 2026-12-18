import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync,existsSync,readdirSync} from 'node:fs';import {registerHooks} from 'node:module';import ts from 'typescript';
const db=new DatabaseSync(':memory:');for(const name of readdirSync(new URL('../drizzle/',import.meta.url)).filter(n=>n.endsWith('.sql')).sort())db.exec(readFileSync(new URL('../drizzle/'+name,import.meta.url),'utf8'));
function prepare(sql){let args=[];return {bind(...values){args=values;return this},async first(){return db.prepare(sql).get(...args)??null},async all(){return {results:db.prepare(sql).all(...args)}},async run(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}}}}}
globalThis.__STAFF_ENV={ATTENDANCE_KEY:'a'.repeat(64),DB:{prepare,async batch(items){db.exec('BEGIN');try{const result=[];for(const item of items)result.push(await item.run());db.exec('COMMIT');return result}catch(e){db.exec('ROLLBACK');throw e}}},PRIVATE_STUDIO_ORIGIN:'https://shlokam-attendance.virtuousmarketingg.chatgpt.site',PRIVATE_STUDIO_AUTH:'test-only-service-key'};
registerHooks({resolve(spec,ctx,next){if(spec==='cloudflare:workers')return {url:'data:text/javascript,export const env=globalThis.__STAFF_ENV;',shortCircuit:true};if(spec.startsWith('.')&&!/\.[a-z]+$/.test(spec)){const file=new URL(spec+'.ts',ctx.parentURL);if(existsSync(file))return next(file.href,ctx)}return next(spec,ctx)},load(url,ctx,next){if(url.endsWith('.ts'))return {format:'module',source:ts.transpileModule(readFileSync(new URL(url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText,shortCircuit:true};return next(url,ctx)}});


const RealDate=Date;let clock=RealDate.parse('2026-10-20T00:00:00Z');globalThis.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[clock]))}static now(){return clock}};
const {normalizeStudio,emptyState,today}=await import('../lib/model.ts');const {manageAccounts}=await import('../lib/staff-accounts.ts');const {attendancePeriods}=await import('../lib/attendance-shared.ts');
const staffService=await import('../app/api/staff-service/route.ts'),studentService=await import('../app/api/student-service/route.ts');
const staffProxy=await import('../../shlokam-yoga-join/app/api/staff/[...path]/route.ts'),studentProxy=await import('../../shlokam-yoga-join/app/api/student/[...path]/route.ts');
const owner='linked-owner',state=normalizeStudio(emptyState),batch=state.batches[0].id;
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
r=await call('student','login',{method:'POST',body:{phone:'9000000001',code:pin}});assert.equal(r.status,200);assert.equal(r.data.attendanceEnabled,true,'A paid 30-day code must show My attendance');assert(!r.data.token);assert(!JSON.stringify(r.data).includes('PRIVATE HEALTH'));const studentCookie=r.headers.get('set-cookie').split(';')[0];
r=await call('student','attendance',{cookie:studentCookie});assert.equal(r.status,200);assert.equal(r.data.periods[0].start,'2026-10-20');assert.equal(r.data.periods[0].end,'2026-11-08');assert.equal(r.data.periods[0].total,0);
// Store a verified class report exactly as the Zoom updater does, without external services.
const cls={rows:[{key:'monthly-row',name:'Linked Monthly',email:'monthly@example.invalid',student:'monthly',ignored:false,segments:[[RealDate.parse('2026-10-20T00:30:00Z'),RealDate.parse('2026-10-20T01:00:00Z')]]}],roster:['monthly']};db.prepare('INSERT INTO att_sessions(id,owner,batch,day,data,updated) VALUES(?,?,?,?,?,?)').run('linked-class',owner,batch,'2026-10-20',JSON.stringify(cls),new Date().toISOString());
clock=RealDate.parse('2026-10-20T06:00:00Z');
const staffRead=await call('staff','attendance',{cookie:staffCookie}),studentRead=await call('student','attendance',{cookie:studentCookie});assert.equal(staffRead.status,200);assert.equal(studentRead.status,200);const studioSummary=attendancePeriods(next.students[0],staffRead.data.sessions,staffRead.data.holidays,today(),staffRead.data.enrollments)[0];assert.deepEqual(studentRead.data.periods[0],studioSummary);assert.equal(studioSummary.percent,100);assert.equal(studioSummary.present,1);assert(!JSON.stringify(studentRead.data).includes('monthly@example.invalid'));assert(!JSON.stringify(studentRead.data).includes('linked-class'));
assert.equal((await call('student','attendance')).status,401);assert.equal((await call('staff','attendance')).status,401);assert.equal((await call('student','state',{cookie:studentCookie})).status,404);

// Temporary access keeps the regular paid pass and single-device login intact.
clock=RealDate.parse('2026-10-20T00:35:00Z');
const other=state.batches[1].id;
for(const [id,meeting] of [[batch,'11111111111'],[other,'22222222222']])db.prepare('INSERT INTO student_zoom(owner,batch,url,updated) VALUES(?,?,?,?)').run(owner,id,'https://zoom.us/j/'+meeting,new Date().toISOString());
const issue=async student=>call('staff','student-access',{method:'POST',cookie:staffCookie,body:{action:'temporary',student,batch:other}});
assert.equal((await issue('missing')).status,400);
const issued=await issue('monthly');assert.equal(issued.status,200);assert.equal(issued.data.expires,RealDate.parse('2026-10-21T00:00:00+05:30'));assert.equal(issued.data.batchName,state.batches[1].name);assert.notEqual(issued.data.code,pin);
const originalState=db.prepare('SELECT data FROM workspaces').get().data;
assert.deepEqual((await call('student','me',{cookie:studentCookie})).data.temporaryClasses,[]);
assert.equal((await call('student','join',{method:'POST',cookie:studentCookie,body:{temporaryPass:issued.data.id}})).status,403,'Unredeemed temporary code cannot open class');
const redeemed=await call('student','redeem',{method:'POST',cookie:studentCookie,body:{code:issued.data.code}});assert.equal(redeemed.status,200);assert.equal(redeemed.data.batch.name,state.batches[0].name);assert.equal(redeemed.data.attendanceEnabled,true);assert.equal(redeemed.data.temporaryClasses.length,1);assert.equal(redeemed.data.expires,RealDate.parse('2026-11-08T00:00:00+05:30'));
for(let i=0;i<2;i++){r=await call('student','join',{method:'POST',cookie:studentCookie,body:{temporaryPass:issued.data.id}});assert.equal(r.status,200);assert.equal(r.data.url,'https://zoom.us/j/22222222222');}
r=await call('student','join',{method:'POST',cookie:studentCookie,body:{}});assert.equal(r.data.url,'https://zoom.us/j/11111111111');
assert.equal((await call('student','join',{method:'POST',cookie:studentCookie,body:{temporaryPass:'forged'}})).status,403);
assert.equal(db.prepare('SELECT data FROM workspaces').get().data,originalState,'Temporary access must not alter batch/fee/membership');
// A missed regular class plus an approved make-up class count as one Present day.
clock=RealDate.parse('2026-10-20T06:00:00Z');
const serviceFetch=globalThis.fetch;globalThis.fetch=async(url,init)=>{const value=String(url);if(value.startsWith('https://zoom.us/oauth/token?'))return Response.json({access_token:'mock-zoom'});if(value.startsWith('https://api.zoom.us/v2/'))return value.includes('/instances')?Response.json({meetings:[{uuid:'make-up-1',start_time:'2026-10-20T01:30:00Z'}]}):Response.json({participants:[{id:'monthly-zoom',name:'Linked Monthly',join_time:'2026-10-20T01:30:00Z',leave_time:'2026-10-20T02:05:00Z'}]});return serviceFetch(url,init)};
r=await call('staff','attendance',{method:'POST',cookie:staffCookie,body:{action:'connect',account:'test',client:'test',secret:'test'}});assert.equal(r.status,200);
const missed={roster:['monthly'],rows:[]};db.prepare('UPDATE att_sessions SET data=? WHERE id=?').run(JSON.stringify(missed),'linked-class');
r=await call('staff','attendance',{method:'POST',cookie:staffCookie,body:{action:'sync',batch:other}});assert.equal(r.status,200);assert.equal(r.data.synced,1);
const makeUpAttendance=(await call('student','attendance',{cookie:studentCookie})).data.periods[0];assert.equal(makeUpAttendance.present,1);assert.equal(makeUpAttendance.absent,0);assert.equal(makeUpAttendance.total,1);
// Expiry removes only extra access. The original code remains valid.
clock=issued.data.expires+1;
assert.equal((await call('student','me',{cookie:studentCookie})).data.temporaryClasses.length,0);
assert.equal((await call('student','join',{method:'POST',cookie:studentCookie,body:{temporaryPass:issued.data.id}})).status,403);
assert.equal((await call('student','join',{method:'POST',cookie:studentCookie,body:{}})).status,200);
assert.equal((await call('student','login',{method:'POST',body:{phone:'9000000001',code:issued.data.code}})).status,401);
assert.equal((await call('student','login',{method:'POST',body:{phone:'9000000001',code:pin}})).status,200);
const refreshStaff=async()=>{const fresh=await call('staff','login',{method:'POST',body:{username:'linked-owner',password:'Linked test password 2026!'}});assert.equal(fresh.status,200);staffCookie=fresh.headers.get('set-cookie').split(';')[0];};await refreshStaff();
// Future class access can be activated early, but cannot be joined outside its selected date.
const futureGrant=await call('staff','student-access',{method:'POST',cookie:staffCookie,body:{action:'temporary',student:'monthly',batch:other,day:'2026-10-22'}});assert.equal(futureGrant.status,200);assert.equal(futureGrant.data.starts,RealDate.parse('2026-10-22T00:00:00+05:30'));
let regularLogin=await call('student','login',{method:'POST',body:{phone:'9000000001',code:pin}});const newCookie=regularLogin.headers.get('set-cookie').split(';')[0];
assert.equal((await call('student','redeem',{method:'POST',cookie:newCookie,body:{code:futureGrant.data.code}})).status,200);
assert.equal((await call('student','join',{method:'POST',cookie:newCookie,body:{temporaryPass:futureGrant.data.id}})).status,403);
clock=futureGrant.data.starts;assert.equal((await call('student','join',{method:'POST',cookie:newCookie,body:{temporaryPass:futureGrant.data.id}})).status,200);
clock=futureGrant.data.expires;assert.equal((await call('student','join',{method:'POST',cookie:newCookie,body:{temporaryPass:futureGrant.data.id}})).status,403);
await refreshStaff();
// Past dates, weekends, the assigned batch, and dates after membership expiry are rejected.
for(const day of ['2026-10-20','2026-10-24','2026-11-09'])assert.equal((await call('staff','student-access',{method:'POST',cookie:staffCookie,body:{action:'temporary',student:'monthly',batch:other,day}})).status,400);
// Recovery is authenticated, audited, encrypted, and does not generate another code.
const {listStudentAccess}=await import('../lib/student-access.ts');const {openCode}=await import('../lib/code-vault.ts');
const countBefore=db.prepare('SELECT COUNT(*) AS n FROM student_passes').get().n;
const meta=await listStudentAccess(owner);assert(!JSON.stringify(meta).includes(pin));assert(meta.passes.find(p=>p.id===issued.data.id).status==='Expired');
let recovered=await call('staff','student-access',{method:'POST',cookie:staffCookie,body:{action:'reveal',id:db.prepare('SELECT id FROM student_passes WHERE label=?').get('Paid membership').id}});assert.equal(recovered.status,200);assert.equal(recovered.data.code,pin);assert.equal(db.prepare('SELECT COUNT(*) AS n FROM student_passes').get().n,countBefore);
assert.equal((await call('staff','student-access',{method:'POST',body:{action:'reveal',id:recovered.data.id}})).status,401);
assert.equal((await call('student','reveal',{method:'POST',cookie:newCookie,body:{id:recovered.data.id}})).status,404);
const vault=db.prepare('SELECT * FROM student_code_vault WHERE pass=?').get(recovered.data.id);assert(vault);assert(!vault.ciphertext.includes(pin));await assert.rejects(()=>openCode(vault.ciphertext,'different-owner',vault.account,vault.pass));await assert.rejects(()=>openCode(vault.ciphertext,vault.owner,'different-account',vault.pass));
assert(db.prepare("SELECT COUNT(*) AS n FROM staff_audit WHERE action='student.code.revealed'").get().n>=1);
assert.equal((await call('staff','student-access',{method:'POST',cookie:staffCookie,body:{action:'reveal',id:issued.data.id}})).status,409);
// Staff membership corrections update the original code's dates without changing its number.
const oldWorkspace=await call('staff','state',{cookie:staffCookie});const corrected=oldWorkspace.data.state;corrected.students[0].plans[0].start='2026-10-15';corrected.students[0].plans[0].months=3;corrected.students[0].plans[0].endDate='2026-11-19';
r=await call('staff','state',{method:'PUT',cookie:staffCookie,body:{state:corrected,version:oldWorkspace.data.version}});assert.equal(r.status,200);
const reshared=await call('staff','student-access',{method:'POST',cookie:staffCookie,body:{action:'reveal',id:recovered.data.id}});assert.equal(reshared.status,200);assert.equal(reshared.data.code,pin);assert.equal(reshared.data.starts,RealDate.parse('2026-10-15T00:00:00+05:30'));assert.equal(reshared.data.expires,RealDate.parse('2026-11-20T00:00:00+05:30'));
const {planExpiry,planEnd,planSchema}=await import('../lib/model.ts');assert.equal(planExpiry({start:'2026-10-15',months:1}),'2026-11-15');assert.equal(planExpiry({start:'2026-10-15',months:3}),'2027-01-15');assert.equal(planExpiry({start:'2026-01-31',months:1}),'2026-02-28');assert.equal(planExpiry({start:'2026-10-15',months:3,endDate:'2026-11-19'}),'2026-11-20');assert.equal(planEnd({start:'2026-10-15',months:3,endDate:'2026-11-19'}),'2026-11-19');assert.equal(planSchema.safeParse({id:'bad',start:'2026-10-15',endDate:'2026-10-14',months:1,fee:100,paid:100}).success,false);
// Older hashes remain usable but are not falsely shown as recoverable.
db.prepare('DELETE FROM student_code_vault WHERE pass=?').run(recovered.data.id);assert.equal((await call('staff','student-access',{method:'POST',cookie:staffCookie,body:{action:'reveal',id:recovered.data.id}})).status,409);assert.equal((await call('student','login',{method:'POST',body:{phone:'9000000001',code:pin}})).status,200);
// Code generation uses the saved upcoming plan after an expired earlier plan.
const issueWorkspace=JSON.parse(db.prepare('SELECT data FROM workspaces WHERE owner=?').get(owner).data);
const fixtureBase={...issueWorkspace.students[0],joined:'2026-09-01',email:'',registrationStatus:'active'};
issueWorkspace.students.push({...fixtureBase,id:'upcoming-fixture',name:'Upcoming fixture',phone:'+919000000003',plans:[{id:'ended',start:'2026-09-01',months:1,fee:1000,paid:1000},{id:'next-paid',start:'2026-11-01',months:3,fee:3000,paid:3000}]});
issueWorkspace.students.push({...fixtureBase,id:'zero-fixture',name:'Zero fee fixture',phone:'+919000000004',plans:[{id:'zero',start:'2026-10-01',months:3,fee:0,paid:0}]});
db.prepare('UPDATE workspaces SET data=? WHERE owner=?').run(JSON.stringify(issueWorkspace),owner);
const upcoming=await call('staff','student-access',{method:'POST',cookie:staffCookie,body:{...paidIssue,student:'upcoming-fixture'}});assert.equal(upcoming.status,200,JSON.stringify(upcoming.data));assert.equal(upcoming.data.starts,RealDate.parse('2026-11-01T00:00:00+05:30'));assert.equal(upcoming.data.expires,RealDate.parse('2027-02-01T00:00:00+05:30'));
assert.equal((await call('student','login',{method:'POST',body:{phone:'9000000003',code:upcoming.data.code}})).status,401,'Scheduled code cannot log in before its paid start date');
assert.equal((await call('staff','student-access',{method:'POST',cookie:staffCookie,body:{...paidIssue,student:'zero-fixture'}})).status,400,'Zero fee must not bypass full-payment access');
globalThis.fetch=originalFetch;globalThis.Date=RealDate;
console.log('Temporary classes and code recovery passed: exact IST date, early activation, rejoin, expiry without extension, membership preservation, make-up attendance once per day, authenticated recovery, encryption/AAD, audit, legacy hashes and no student code exposure.');
