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
const originalFetch=globalThis.fetch;globalThis.fetch=async(url,init)=>{const path=new URL(url).pathname;if(path==='/api/staff-service')return staffService.POST(new Request(url,init));if(path==='/api/student-service')return studentService.POST(new Request(url,init));if(path==='/api/policies')return policyService.GET();if(path==='/api/enrollment/submit')return registrationService.POST(new Request(url,init));assert.fail('Unexpected network request')};
async function call(kind,path,{method='GET',body,cookie}={}){const headers={Origin:'https://register.shlokamyoga.com','Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},proxy=kind==='staff'?staffProxy:studentProxy;const r=await proxy[method](new Request('https://register.shlokamyoga.com/api/'+kind+'/'+path,{method,headers,...(body?{body:JSON.stringify(body)}:{})}),{params:Promise.resolve({path:path.split('/')})});return {status:r.status,headers:r.headers,data:await r.json()}}
let r=await call('staff','login',{method:'POST',body:{username:'linked-owner',password:'Linked test password 2026!'}});assert.equal(r.status,200);assert(!r.data.token);const staffCookie=r.headers.get('set-cookie').split(';')[0];

const policyService=await import('../app/api/policies/route.ts'),registrationService=await import('../app/api/enrollment/submit/route.ts');
const publicPolicies=await import('../../shlokam-yoga-join/app/api/policies/route.ts'),publicRegister=await import('../../shlokam-yoga-join/app/api/register/route.ts');
const {emailPattern,indianMobile,registrationErrors}=await import('../lib/public-validation.ts');
const {enrollmentInput}=await import('../lib/enrollment-validation.ts');
const {catalogOf}=await import('../lib/registrations.ts');
const {stateSchema}=await import('../lib/model.ts');
const {defaultPolicies,resolvedPolicies}=await import('../lib/policies.ts');
assert.deepEqual(resolvedPolicies({terms:'Owner terms',privacy:'Owner privacy',refund:'Owner refund'}),{terms:'Owner terms',privacy:'Owner privacy',refund:'Owner refund'});
assert(!/demo|diet|Registration consent is recorded/i.test(JSON.stringify(defaultPolicies)));
const initial=await call('staff','state',{cookie:staffCookie});assert.deepEqual(initial.data.state.settings.policies,defaultPolicies);
const old=structuredClone(initial.data.state);delete old.settings.policies;assert.deepEqual(stateSchema.parse(old).settings.policies,{terms:'',privacy:'',refund:''});assert.deepEqual(resolvedPolicies(stateSchema.parse(old).settings.policies),defaultPolicies);
const before=db.prepare('SELECT COUNT(*) AS n FROM student_passes').get().n;
const saved=initial.data.state;saved.settings.policies={terms:'Studio rules\nSecond line <script>never execute</script>',privacy:'Data use text',refund:'Owner refund text'};
r=await call('staff','state',{method:'PUT',cookie:staffCookie,body:{state:saved,version:initial.data.version}});assert.equal(r.status,200,JSON.stringify(r.data));
assert.deepEqual((await policyService.GET().then(r=>r.json())).policies,saved.settings.policies);
assert.deepEqual((await publicPolicies.GET().then(r=>r.json())).policies,saved.settings.policies);
assert.deepEqual(catalogOf(saved).policies,saved.settings.policies);assert.equal(db.prepare('SELECT COUNT(*) AS n FROM student_passes').get().n,before);
await manageAccounts(owner,owner,{action:'add-manager',name:'Manager',username:'qa-manager',password:'Manager test password!'});
r=await call('staff','login',{method:'POST',body:{username:'qa-manager',password:'Manager test password!'}});assert.equal(r.status,200);const managerCookie=r.headers.get('set-cookie').split(';')[0];
const forged=structuredClone(saved);forged.settings.policies.refund='Forged policy';r=await call('staff','state',{method:'PUT',cookie:managerCookie,body:{state:forged,version:initial.data.version+1}});assert.equal(r.status,403);assert.equal((await publicPolicies.GET().then(r=>r.json())).policies.refund,'Owner refund text');
for(const value of ['987654321','1234567890','98765432101','+12025550123','abc9876543210'])assert.equal(indianMobile(value),'',value);
for(const value of ['9876543210','+919876543210','+91 98765 43210'])assert.equal(indianMobile(value),'9876543210');
for(const value of ['name@domain','name@domain.c','name@.com','name@domain.12','@example.com'])assert(!emailPattern.test(value),value);
for(const value of ['name@example.com','name+tag@studio.co.in','name@domain.in'])assert(emailPattern.test(value),value);
const payload={name:'QA Student',phone:'+919876543210',phoneCountry:'IN',phoneDial:'91',email:'qa@example.com',batchId:batch,planId:'one-month',start:today(),clientHash:'a'.repeat(64)};
assert(enrollmentInput.safeParse(payload).success);assert(enrollmentInput.safeParse({...payload,phone:'+12025550123',phoneCountry:'US',phoneDial:'1'}).success);assert(!('email' in enrollmentInput.parse(payload)));
const invalid={...payload,phone:'987654321',email:'bad@local'};r=await publicRegister.POST(new Request('https://register.shlokamyoga.com/api/register',{method:'POST',headers:{Origin:'https://register.shlokamyoga.com','Content-Type':'application/json'},body:JSON.stringify(invalid)}));assert.equal(r.status,400);const errors=await r.json();assert(errors.fieldErrors.phone);assert(!errors.fieldErrors.email);assert.equal(db.prepare('SELECT COUNT(*) AS n FROM registrations').get().n,0);
r=await call('student','login',{method:'POST',body:{phone:'987654321',code:'123456'}});assert.equal(r.status,400);
assert(registrationErrors({name:'A',phone:'999',email:'bad'}).phone);
const branded=normalizeStudio({...saved,batches:[{id:'ce187cd0-9c78-48c0-a1d4-d0fccc564153',name:'Morning yoga',time:'6 am to 7 am',days:''},{id:'37e8cd78-3642-4695-aea2-5362f130ef93',name:'Weight Loss Yoga',time:'7 to 8',days:''},{id:'5655a795-a7bf-414a-a077-4e4513a20d7d',name:'Weight Loss Yoga',time:'10 AM to 11 AM',days:''},{id:'66a144ed-2ab0-4e22-b23b-95f1deb431c3',name:'Face Yoga',time:'7:30 PM TO 8:00PM',days:''}],students:[],settings:{...saved.settings,registrationSetupVersion:0,business:{...saved.settings.business,payee:'Shlokom yoga'},formContent:{...saved.settings.formContent,title:'\u{f000f}Fresh start'}}});
assert.equal(branded.settings.business.payee,'Shlokam Yoga');assert.equal(branded.settings.formContent.title,'Fresh start');assert.equal(branded.batches[1].name,'Weight Loss Yoga (Morning)');assert.equal(branded.batches[2].name,'Weight Loss Yoga (Mid-Morning)');assert(branded.batches.slice(0,4).every(b=>b.time.endsWith(' IST')));assert.equal(branded.settings.business.upi,saved.settings.business.upi);assert.equal(branded.settings.business.qr,saved.settings.business.qr);
globalThis.fetch=originalFetch;globalThis.Date=RealDate;
console.log('Public updates passed: owner-editable persistent policies, updated legacy policy defaults, shared public policy reads, manager denial, plain text storage, Indian/international phone and historical TLD email validation, inline field errors through public proxy, no invalid registrations, brand/timing normalization, unchanged QR/payment settings.');
