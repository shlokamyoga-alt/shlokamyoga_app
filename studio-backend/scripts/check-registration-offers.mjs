import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync,existsSync,readdirSync} from 'node:fs';import {registerHooks} from 'node:module';import ts from 'typescript';
const db=new DatabaseSync(':memory:');for(const name of readdirSync(new URL('../drizzle/',import.meta.url)).filter(n=>n.endsWith('.sql')).sort())db.exec(readFileSync(new URL('../drizzle/'+name,import.meta.url),'utf8'));
function prepare(sql){let args=[];return {bind(...values){args=values;return this},async first(){return db.prepare(sql).get(...args)??null},async all(){return {results:db.prepare(sql).all(...args)}},async run(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}}}}}
globalThis.__STAFF_ENV={ATTENDANCE_KEY:'a'.repeat(64),DB:{prepare,async batch(items){db.exec('BEGIN');try{const result=[];for(const item of items)result.push(await item.run());db.exec('COMMIT');return result}catch(e){db.exec('ROLLBACK');throw e}}},PRIVATE_STUDIO_ORIGIN:'https://shlokam-attendance.virtuousmarketingg.chatgpt.site',PRIVATE_STUDIO_AUTH:'test-only-service-key'};
registerHooks({resolve(spec,ctx,next){if(spec==='cloudflare:workers')return {url:'data:text/javascript,export const env=globalThis.__STAFF_ENV;',shortCircuit:true};if(spec.startsWith('.')&&!/\.[a-z]+$/.test(spec)){const file=new URL(spec+'.ts',ctx.parentURL);if(existsSync(file))return next(file.href,ctx)}return next(spec,ctx)},load(url,ctx,next){if(url.endsWith('.ts'))return {format:'module',source:ts.transpileModule(readFileSync(new URL(url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText,shortCircuit:true};return next(url,ctx)}});



const {normalizeStudio,emptyState,planExpiry,planLabel}=await import('../lib/model.ts');
const {catalogOf,canonicalState,withRegistrations}=await import('../lib/registrations.ts');
const {confirmPayment}=await import('../lib/payment-confirmation.ts');
const {saveWorkspace}=await import('../lib/save-workspace.ts');
const {manageStudentAccess,studentOperation}=await import('../lib/student-access.ts');
const registration=await import('../app/api/enrollment/submit/route.ts');
const owner='offer-test-owner';const state=normalizeStudio(emptyState);const catalog=catalogOf(state);
assert.equal(catalog.batches.length,8);assert.deepEqual(catalog.plans.map(p=>p.label),['One Week Trial','One Month','Three Months','One Year']);
assert.deepEqual(catalog.plans.map(p=>p.prices[catalog.batches[0].id].fee),[299,999,2499,4999]);
assert.deepEqual(catalog.plans.map(p=>p.freeDiet),[false,false,true,true]);assert.deepEqual(catalog.plans.map(p=>p.freeFaceYoga),[false,false,true,true]);assert(catalog.batches.every(b=>b.days==='Monday – Friday'));
assert.equal(planExpiry({start:'2026-11-16',days:7}),'2026-11-23');assert.equal(planLabel({days:7}),'1 week trial');
assert.equal(planExpiry({start:'2026-11-16',months:1}),'2026-12-16');assert.equal(planExpiry({start:'2026-11-16',months:3}),'2027-02-16');assert.equal(planExpiry({start:'2026-11-16',months:12}),'2027-11-16');
const legacy=structuredClone(emptyState);legacy.settings.registrationSetupVersion=2;legacy.batches=[{id:'existing-real-batch',name:'Existing Yoga',time:'6:00 AM – 7:00 AM IST',days:'Monday to Friday',public:true}];
const upgraded=normalizeStudio(legacy);assert(catalogOf(upgraded).batches.some(b=>b.id==='existing-real-batch'));assert.equal(upgraded.batches.filter(b=>b.public).length,8);assert.deepEqual(upgraded.students,legacy.students);assert.deepEqual(upgraded.attendance,legacy.attendance);
// Once configured, owner changes are never replaced by the initial offer migration.
state.settings.registrationPlans[0].label='Custom week';state.settings.registrationPlans[0].prices[catalog.batches[0].id].fee=350;state.settings.registrationPlans[0].prices[catalog.batches[0].id].mrp=350;
assert.equal(normalizeStudio(state).settings.registrationPlans[0].label,'Custom week');
state.settings.registrationPlans[0].label='One Week Trial';state.settings.registrationPlans[0].prices[catalog.batches[0].id]={enabled:true,fee:299,mrp:299};
db.prepare('INSERT INTO workspaces(owner,data,version) VALUES(?,?,1)').run(owner,JSON.stringify(state));let i=0;
for(const plan of catalog.plans){
 const phone='+9198765432'+String(10+i);const input={name:'Offer Test '+i,phone,batchId:catalog.batches[0].id,planId:plan.id,start:new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()),clientHash:String(i++).padStart(64,'0')};
 const request=()=>new Request('https://private.test/api/enrollment/submit',{method:'POST',body:JSON.stringify(input)});
 const response=await registration.POST(request());assert.equal(response.status,200,JSON.stringify(await response.clone().json()));
 let current=await withRegistrations(await canonicalState());const student=current.students.find(s=>s.phone===phone);assert(student,'Details are saved before payment');assert.equal(student.registrationStatus,'pending');assert.equal(student.plans[0].paid,0);assert.equal(student.plans[0].fee,plan.prices[catalog.batches[0].id].fee);assert.equal(student.plans[0].days,plan.days);
 await assert.rejects(manageStudentAccess(owner,owner,'owner',{action:'issue-student',student:student.id,unit:'plan',count:1,kind:'paid'}),/payment/i);
 assert.equal((await registration.POST(request())).status,409);
 const row=db.prepare('SELECT version FROM workspaces WHERE owner=?').get(owner);current.students=current.students.map(s=>s.id===student.id?confirmPayment(s,s.plans[0].id,{paymentDate:input.start,paymentMethod:'UPI',paymentReference:''}):s);
 await saveWorkspace(owner,{state:current,version:row.version});
 const code=await manageStudentAccess(owner,owner,'owner',{action:'issue-student',student:student.id,unit:'plan',count:1,kind:'paid'});assert.equal(code.expires,Date.parse(planExpiry(student.plans[0])+'T00:00:00+05:30'));
 const signed=await studentOperation('login','',{phone,code:code.code},'test-offer-'+i);assert(signed.token);
}
// Catalog edits do not change previously submitted or verified prices.
let current=await withRegistrations(await canonicalState());const originalFees=current.students.map(s=>s.plans[0].fee);current.settings.registrationPlans[0].prices[catalog.batches[0].id]={fee:399,mrp:499,enabled:true};current.settings.registrationPlans[2].freeDiet=false;
await saveWorkspace(owner,{state:current,version:db.prepare('SELECT version FROM workspaces WHERE owner=?').get(owner).version});
assert.deepEqual((await canonicalState()).students.map(s=>s.plans[0].fee),originalFees);assert.equal(catalogOf(await canonicalState()).plans[0].prices[catalog.batches[0].id].fee,399);assert.equal(catalogOf(await canonicalState()).plans[2].freeDiet,false);
console.log('PASS: 8 timings, 4 prices, long-plan-only benefit badges, idempotent upgrade, existing batch identity, details stored before payment, duplicate blocking, payment-gated codes, 7-day and calendar-month access, login and preserved historical fees.');
if(process.env.OFFER_PREVIEW_FIXTURE){const {writeFileSync}=await import('node:fs');writeFileSync('/tmp/offer-preview-catalog.json',JSON.stringify(catalog));}
