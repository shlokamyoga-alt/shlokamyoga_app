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
let r=await call('staff','login',{method:'POST',body:{username:'linked-owner',password:'Linked test password 2026!'}});assert.equal(r.status,200);const staffCookie=r.headers.get('set-cookie').split(';')[0];
const {confirmPayment}=await import('../lib/payment-confirmation.ts');const {codeStatus}=await import('../lib/access-status.ts');
const initial=await call('staff','state',{cookie:staffCookie}),student=initial.data.state.students[0];
student.joined='2026-08-01';student.plans.push({id:'old-unpaid',start:'2026-08-01',months:1,fee:1000,paid:0},{id:'future-unpaid',start:'2026-11-08',months:1,fee:1000,paid:0});
const confirmed=confirmPayment(student,'monthly-plan',{paymentDate:today(),paymentMethod:'UPI'});assert.equal(confirmed.registrationStatus,'active');assert.equal(confirmed.plans[1].paid,0);assert.equal(confirmed.plans[2].paid,0);
// Historical pending flags are not rewritten just to make access work.
confirmed.registrationStatus='pending';initial.data.state.students[0]=confirmed;
r=await call('staff','state',{method:'PUT',cookie:staffCookie,body:{state:initial.data.state,version:initial.data.version}});assert.equal(r.status,200,JSON.stringify(r.data));
const issue={action:'issue-student',student:'monthly',unit:'plan',count:1,kind:'paid'};
r=await call('staff','student-access',{method:'POST',cookie:staffCookie,body:issue});assert.equal(r.status,200,JSON.stringify(r.data));const pin=r.data.code,id=r.data.id;
r=await call('student','login',{method:'POST',body:{phone:'9000000001',code:pin}});assert.equal(r.status,200,JSON.stringify(r.data));let cookie=r.headers.get('set-cookie').split(';')[0];
r=await call('staff','attendance',{cookie:staffCookie});assert.equal(r.status,200);assert(r.data.enrollments.length>0);assert(r.data.enrollments.every(e=>e.end<=RealDate.parse('2026-11-08T00:00:00+05:30')));
const rawPass=db.prepare('SELECT * FROM student_passes WHERE id=?').get(id);assert.equal(codeStatus(rawPass,confirmed,true,clock).status,'Active');
// Changing an already issued membership to zero blocks login, status and attendance together.
const latest=await call('staff','state',{cookie:staffCookie});latest.data.state.students[0].plans[0].fee=0;latest.data.state.students[0].plans[0].paid=0;
r=await call('staff','state',{method:'PUT',cookie:staffCookie,body:{state:latest.data.state,version:latest.data.version}});assert.equal(r.status,200,JSON.stringify(r.data));
assert.equal(codeStatus(rawPass,r.data.state.students[0],true,clock).status,'Blocked');
assert.equal((await call('student','me',{cookie})).status,401);assert.equal((await call('student','login',{method:'POST',body:{phone:'9000000001',code:pin}})).status,401);
assert.equal((await call('staff','student-access',{method:'POST',cookie:staffCookie,body:issue})).status,400);assert.equal((await call('staff','attendance',{cookie:staffCookie})).data.enrollments.length,0);
globalThis.fetch=originalFetch;globalThis.Date=RealDate;
console.log('Membership payment regression passed: unpaid historical/future balances do not block a paid current plan; zero-fee edits block existing/new codes, login and attendance consistently.');
