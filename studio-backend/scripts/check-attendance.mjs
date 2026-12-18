import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync,existsSync,readdirSync} from 'node:fs';import {registerHooks} from 'node:module';import ts from 'typescript';
const db=new DatabaseSync(':memory:');for(const name of readdirSync(new URL('../drizzle/',import.meta.url)).filter(n=>n.endsWith('.sql')).sort())db.exec(readFileSync(new URL('../drizzle/'+name,import.meta.url),'utf8'));
function prepare(sql){let args=[];return {bind(...values){args=values;return this},async first(){return db.prepare(sql).get(...args)??null},async all(){return {results:db.prepare(sql).all(...args)}},async run(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}}}}}
globalThis.__STAFF_ENV={ATTENDANCE_KEY:'a'.repeat(64),DB:{prepare,async batch(items){db.exec('BEGIN');try{const result=[];for(const item of items)result.push(await item.run());db.exec('COMMIT');return result}catch(e){db.exec('ROLLBACK');throw e}}},PRIVATE_STUDIO_ORIGIN:'https://shlokam-attendance.virtuousmarketingg.chatgpt.site',PRIVATE_STUDIO_AUTH:'test-only-service-key'};
registerHooks({resolve(spec,ctx,next){if(spec==='cloudflare:workers')return {url:'data:text/javascript,export const env=globalThis.__STAFF_ENV;',shortCircuit:true};if(spec.startsWith('.')&&!/\.[a-z]+$/.test(spec)){const file=new URL(spec+'.ts',ctx.parentURL);if(existsSync(file))return next(file.href,ctx)}return next(spec,ctx)},load(url,ctx,next){if(url.endsWith('.ts'))return {format:'module',source:ts.transpileModule(readFileSync(new URL(url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText,shortCircuit:true};return next(url,ctx)}});

const RealDate=Date;let fixed=RealDate.parse('2026-10-19T12:00:00Z');globalThis.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[fixed]))}static now(){return fixed}};
const {normalizeStudio,emptyState,today}=await import('../lib/model.ts');
const {attendedSeconds,attendanceSummary,attendancePeriods}=await import('../lib/attendance-shared.ts');
const {attendanceAction,readAttendance,syncBatch,studentAttendance}=await import('../lib/attendance.ts');
const {manageStudentAccess,studentOperation}=await import('../lib/student-access.ts');
const {isAttendancePass}=await import('../lib/attendance-access.ts');for(const label of ['Paid membership','30 days','90 days','1 months','1 years'])assert(isAttendancePass({label}),label);for(const label of ['1 days','2 days','7 days','30 days · Demo'])assert(!isAttendancePass({label}),label);
const owner='qa-owner',state=normalizeStudio(emptyState),batch=state.batches[0].id,batch2=state.batches[1].id;
state.students=['Alice','Bob','Cara','DemoOne','DemoTwo','MonthlyWaiting'].map((name,i)=>({id:name.toLowerCase(),name,phone:'+91900000000'+i,email:name.toLowerCase()+'@example.invalid',joined:'2026-10-01',batchId:batch,kind:'Online',notes:'PRIVATE HEALTH NOTE',paused:false,registrationStatus:'active',whatsappConsent:false,emailConsent:false,plans:[{id:'p'+i,start:'2026-10-01',months:1,fee:1000,paid:1000}]}));
db.prepare('INSERT INTO workspaces(owner,data,version) VALUES(?,?,1)').run(owner,JSON.stringify(state));
db.prepare('INSERT INTO student_zoom(owner,batch,url,updated) VALUES(?,?,?,?)').run(owner,batch,'https://zoom.us/j/123456789',new Date().toISOString());
// Monthly attendance starts only after a successful login; codes alone do not enroll.
fixed=RealDate.parse('2026-10-19T00:00:00Z');
let monthlyLogin,monthlyPin;
for(const s of state.students.slice(0,3)){const pin=await manageStudentAccess(owner,owner,'owner',{action:'issue-student',student:s.id,unit:s.id==='bob'?'days':'plan',count:s.id==='bob'?30:1,kind:'paid'});const login=await studentOperation('login','',{phone:s.phone,code:pin.code},'1'.repeat(64));assert.equal(login.attendanceEnabled,true);if(s.id==='alice'){monthlyLogin=login;monthlyPin=pin;}}
for(const [id,count] of [['demoone',1],['demotwo',2]]){const pin=await manageStudentAccess(owner,owner,'owner',{action:'issue-student',student:id,unit:'days',count,kind:'paid'});const s=state.students.find(s=>s.id===id),login=await studentOperation('login','',{phone:s.phone,code:pin.code},'2'.repeat(64));assert.equal(login.attendanceEnabled,false);assert.deepEqual((await studentOperation('attendance',login.token,{},'2'.repeat(64))).periods,[]);}
const waitingPin=await manageStudentAccess(owner,owner,'owner',{action:'issue-student',student:'monthlywaiting',unit:'plan',count:1,kind:'paid'});
assert(!(await readAttendance(owner)).enrollments.some(e=>e.student==='monthlywaiting'));
fixed=RealDate.parse('2026-10-19T12:00:00Z');
assert.equal(attendedSeconds([[1000,1801000],[601000,1201000],[1801000,2401000]]),2400);
assert.equal(attendedSeconds([[0,900000],[1200000,2100000]]),1800);
assert.equal(attendedSeconds([[0,1799999]]),1799);
let participants=[{id:'alice',name:'Alice',join_time:'2026-10-19T00:30:00Z',leave_time:'2026-10-19T00:50:00Z'},{id:'alice',name:'Alice',join_time:'2026-10-19T00:45:00Z',leave_time:'2026-10-19T01:00:00Z'},{id:'device',name:'iPhone',join_time:'2026-10-19T00:30:00Z',leave_time:'2026-10-19T01:05:00Z'},{id:'trainer',name:'Yoga teacher',join_time:'2026-10-19T00:30:00Z',leave_time:'2026-10-19T01:30:00Z'}];
const oldFetch=globalThis.fetch;globalThis.fetch=async(url,init)=>{url=String(url);if(url.startsWith('https://zoom.us/oauth/token?')){assert.equal(init.method,'POST');assert(init.headers.Authorization.startsWith('Basic '));return Response.json({access_token:'mock-token'})}assert(url.startsWith('https://api.zoom.us/v2/'));assert.equal(init.headers.Authorization,'Bearer mock-token');if(url.includes('/instances'))return Response.json({meetings:[{uuid:'/mock//uuid',start_time:'2026-10-19T00:30:00Z'},{uuid:'old',start_time:'2026-09-01T00:30:00Z'}]});assert(url.includes('%252Fmock%252F%252Fuuid/participants'));return Response.json({participants})};
const action=(p,role='owner')=>attendanceAction(owner,owner,role,p);
await assert.rejects(()=>action({action:'connect',account:'mock-account',client:'mock-client',secret:'mock-client-secret'},'manager'),e=>e.status===403);
await action({action:'connect',account:'mock-account',client:'mock-client',secret:'mock-client-secret'});
assert(!db.prepare('SELECT data FROM att_config').get().data.includes('mock-client-secret'));
assert.equal((await syncBatch(owner,batch)).synced,1);
let data=await readAttendance(owner),session=data.sessions[0];assert.equal(data.sessions.length,1);assert.equal(session.roster.length,3);
let summary=id=>attendanceSummary(id,batch,data.sessions,data.holidays,'2026-10');assert.equal(summary('alice').present,1);assert.equal(summary('alice').days[0].seconds,1800);assert.equal(summary('bob').pending,1);assert.equal(summary('bob').absent,0);
// Repair reports originally synced with no roster when 30-day codes were excluded.
const broken={roster:[],rows:session.rows.map(r=>({...r,student:null}))};db.prepare('UPDATE att_sessions SET data=? WHERE id=?').run(JSON.stringify(broken),session.id);
await syncBatch(owner,batch);data=await readAttendance(owner);session=data.sessions[0];assert.equal(session.roster.length,3);assert.equal(session.rows.find(r=>r.name==='Alice').student,'alice');
const row=name=>session.rows.find(r=>r.name===name);
await action({action:'match',session:session.id,key:row('iPhone').key,student:'bob'});
await action({action:'match',session:session.id,key:row('Yoga teacher').key,ignored:true});
await assert.rejects(()=>action({action:'match',session:session.id,key:row('iPhone').key,student:'outsider'}));
await syncBatch(owner,batch);data=await readAttendance(owner);assert.equal(data.sessions[0].rows.find(r=>r.name==='iPhone').student,'bob');assert.equal(summary('bob').present,1);assert.equal(summary('cara').absent,1);
const weekend={...data.sessions[0],id:'weekend',day:'2026-10-18'};assert.equal(attendanceSummary('cara',batch,[...data.sessions,weekend],[],'2026-10').absent,1);
await action({action:'holiday',day:'2026-10-19',batch:'*',reason:'Festival'});data=await readAttendance(owner);assert.equal(summary('cara').total,0);assert.equal(summary('alice').percent,null);assert.equal(summary('alice').days[0].status,'Holiday');
await action({action:'remove-holiday',day:'2026-10-19',batch:'*'});data=await readAttendance(owner);assert.equal(summary('alice').percent,100);
let own=await studentAttendance(owner,'alice');assert.equal(own.months[0].present,1);assert(!JSON.stringify(own).includes('bob'));assert(!JSON.stringify(own).includes('Yoga teacher'));assert(!JSON.stringify(own).includes('mock-client'));
await assert.rejects(()=>studentAttendance('different-owner','alice'),e=>e.status===404);
// Student operation authenticates before returning their own aggregates.
const pin=await manageStudentAccess(owner,owner,'owner',{action:'issue-student',student:'alice',unit:'days',count:1,kind:'paid'});
const login=await studentOperation('login','',{phone:'9000000000',code:pin.code},'a'.repeat(64));
assert.equal((await studentOperation('attendance',login.token,{student:'bob'},'a'.repeat(64))).months[0].present,1);
await assert.rejects(()=>studentOperation('attendance','',{},'a'.repeat(64)),e=>e.status===401);
// No report means no inferred absence. Empty Zoom reports do not overwrite verified data.
participants=[];await assert.rejects(()=>syncBatch(owner,batch),e=>e.status===409);assert.equal((await readAttendance(owner)).sessions[0].rows.length,4);
db.prepare('INSERT INTO student_zoom(owner,batch,url,updated) VALUES(?,?,?,?)').run(owner,batch2,'https://zoom.us/j/123456789',new Date().toISOString());await assert.rejects(()=>syncBatch(owner,batch),e=>e.status===409);
await action({action:'disconnect'});assert.equal((await readAttendance(owner)).connected,false);assert.equal((await readAttendance(owner)).sessions.length,1);
// Membership months cross calendar boundaries and follow renewal dates.
const member={...state.students[0],joined:'2026-10-08',plans:[{id:'three-month-plan',start:'2026-10-08',months:3,fee:1000,paid:1000}]};
const sample=(day,present)=>({id:day,batch,day,roster:[member.id],updated:'',rows:[{key:day,name:'Alice',email:'',student:member.id,ignored:false,segments:present?[[0,1800000]]:[[0,600000]]}]});
const history=[sample('2026-10-01',true),sample('2026-10-08',true),sample('2026-11-06',false),sample('2026-11-09',true)];
let periods=attendancePeriods(member,history,[],'2026-11-10');
assert.equal(periods.length,2);assert.equal(periods[0].start,'2026-11-08');assert.equal(periods[0].end,'2026-12-08');assert.equal(periods[0].percent,100);
assert.equal(periods[1].start,'2026-10-08');assert.equal(periods[1].end,'2026-11-08');assert.equal(periods[1].present,1);assert.equal(periods[1].absent,1);assert.equal(periods[1].percent,50);assert.equal(periods[1].total,2);
assert(!periods[1].days.some(d=>d.day==='2026-10-01'));
assert.equal(attendancePeriods(member,history,[],'2026-11-01')[0].start,'2026-10-08','The first of a calendar month must not reset the attendance cycle');
periods=attendancePeriods(member,history,[{day:'2026-11-06',batch:'*',reason:'Holiday'}],'2026-11-10');assert.equal(periods[1].percent,100);assert.equal(periods[1].total,1);
assert.equal(attendancePeriods(member,history,[],'2026-10-07').length,0,'No cycle before enrollment');
const late={...member,joined:'2027-01-31',plans:[{id:'month-end',start:'2027-01-31',months:3}]};periods=attendancePeriods(late,[],[],'2027-03-05');assert.deepEqual(periods.map(p=>[p.start,p.end]),[['2027-02-28','2027-03-31'],['2027-01-31','2027-02-28']]);
const rejoin={...member,plans:[{id:'first',start:'2026-10-08',months:1},{id:'renewal',start:'2026-11-20',months:1}]};periods=attendancePeriods(rejoin,history,[],'2026-11-25');assert.equal(periods[0].start,'2026-11-20');assert.equal(periods[0].end,'2026-12-20');assert(!periods.some(p=>p.days.some(d=>d.day==='2026-11-09')),'A membership gap must not count toward attendance');
const legacy={...member,plans:[{id:'legacy',start:'2026-10-08'}]};assert.equal(attendancePeriods(legacy,[],[],'2026-10-19')[0].end,'2026-11-07','Original 30-day memberships retain their real expiry');
assert.equal((await studentAttendance(owner,'alice')).periods[0].start,'2026-10-19');
// Reusing a monthly PIN must not reset the first-login attendance start.
const priorStart=(await readAttendance(owner)).enrollments.find(e=>e.student==='alice').start;
await studentOperation('login','',{phone:state.students[0].phone,code:monthlyPin.code},'3'.repeat(64));assert.equal((await readAttendance(owner)).enrollments.find(e=>e.student==='alice').start,priorStart);
// First login after today's class does not create a retroactive absence.
await studentOperation('login','',{phone:state.students[5].phone,code:waitingPin.code},'4'.repeat(64));const waiting=await studentAttendance(owner,'monthlywaiting');assert.equal(waiting.periods[0].total,0);assert.equal(waiting.periods[0].absent,0);
// Coverage clips any participation before the first successful login.
const filtered=attendancePeriods(member,history,[],'2026-11-10',[{student:member.id,batch,start:Date.parse('2026-10-10T00:00:00+05:30'),end:Date.parse('2026-12-01T00:00:00+05:30')}]);assert.equal(filtered[1].start,'2026-10-10');assert(!filtered[1].days.some(d=>d.day==='2026-10-08'));
// A short access login must not become the later monthly membership attendance start.
const monthlyAfterDemo=await manageStudentAccess(owner,owner,'owner',{action:'issue-student',student:'demoone',unit:'plan',count:1,kind:'paid'});const paidDemoLogin=await studentOperation('login','',{phone:state.students[3].phone,code:monthlyAfterDemo.code},'5'.repeat(64));assert.equal(paidDemoLogin.attendanceEnabled,true);assert.equal((await readAttendance(owner)).enrollments.find(e=>e.student==='demoone').start,fixed);
// Older successful logins without a pass target remain recognized.
const accountId=db.prepare('SELECT id FROM student_accounts WHERE student=?').get('alice').id;db.prepare("UPDATE staff_audit SET target='' WHERE actor=? AND action='student.pin.login' AND target=?").run(accountId,monthlyPin.id);assert.equal((await readAttendance(owner)).enrollments.find(e=>e.student==='alice').start,priorStart);
// Same-class participation is clipped to login time, never counted before login.
const start=Date.parse('2026-10-19T00:30:00Z'),end=start+3600000,inside={...session,rows:[{key:'early',name:'Alice',email:'',student:'alice',ignored:false,segments:[[start,end]]}]};const clipping=attendancePeriods(state.students[0],[inside],[],today(),[{student:'alice',batch,start:start+2400000,end:end+3600000}]);assert.equal(clipping[0].days[0].seconds,1200);assert.equal(clipping[0].absent,1);
globalThis.fetch=oldFetch;globalThis.Date=RealDate;
console.log('Attendance passed: paid-monthly first login, excluded 1/2-day passes, short-to-monthly transition, legacy login recognition, pre-login time clipping, rolling membership periods, month-end anchors, renewal gaps, holiday exclusion, backward compatibility, migrations, encryption, role checks, Zoom pagination URL, overlapping rejoins, exact 30-minute threshold, unknown names, manual matching, resync persistence, weekend/holiday exclusion, own-student privacy, authenticated attendance and unavailable-report preservation.');
