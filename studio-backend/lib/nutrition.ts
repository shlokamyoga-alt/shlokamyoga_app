import {env} from 'cloudflare:workers';import {z} from 'zod';
import {audit,StaffError} from './staff-accounts';import {today,dateSchema,addDays,planEnd,currentPlan,type Studio,type Student} from './model';
import {nutritionProfile,emptyNutritionRecord,defaultNutritionSettings,nutritionGroups,nutritionGroup,nutritionAllowed,generateNutrition,reviewReasons,mealById,safeMeal,mealSlots,type NutritionRecord,type NutritionSettings,type NutritionWeek} from './nutrition-shared';
const plannerProfile=z.object({
 name:z.string().trim().min(1,'Enter your name.').max(100,'Use a name of 100 characters or fewer.'),
 age:z.string().regex(/^\d{1,3}$/,'Enter a valid age.'),gender:z.enum(['female','male']),
 heightUnit:z.enum(['cm','ft']),heightCm:z.string().optional(),heightFt:z.string().optional(),heightIn:z.string().optional(),
 weightKg:z.string().regex(/^\d{1,3}(?:\.\d{1,3})?$/,'Enter your weight in kilograms.'),
 activityLevel:z.enum(['sedentary','moderate','active']),dietPref:z.enum(['veg','egg','nonveg']),
 conditionId:z.string().regex(/^[a-zA-Z0-9_-]{1,40}$/),dietStartDate:dateSchema
}).transform((profile,ctx)=>{
 const ft=Number(profile.heightFt),inch=Number(profile.heightIn||'0');
 const fromFeet=profile.heightUnit==='ft';
 const cm=fromFeet?(ft*12+inch)*2.54:Number(profile.heightCm);
 if(!Number.isFinite(cm)||cm<115||cm>230||(fromFeet&&(!Number.isInteger(ft)||!Number.isInteger(inch)||inch<0||inch>11))){
   ctx.addIssue({code:'custom',message:'Enter a height from 115 to 230 cm, or valid feet and inches.',path:['heightCm']});return z.NEVER;
 }
 const rounded=Math.round(cm/2.54);
 return {...profile,heightCm:String(Number(cm.toFixed(2))),heightFt:String(fromFeet?ft:Math.floor(rounded/12)),heightIn:String(fromFeet?inch:rounded%12)};
});
type PlannerRecord={profile?:z.infer<typeof plannerProfile>&{isSubmitted:true},completions:{week:number,day:number,completedAt:string}[]};
type StoredRecord=NutritionRecord&{planner?:PlannerRecord};
const db=()=>env.DB!;const now=()=>new Date().toISOString();
async function record(owner:string,student:string){const row=await db().prepare('SELECT data,version FROM nutrition_records WHERE owner=? AND student=?').bind(owner,student).first<{data:string,version:number}>();return {data:row?JSON.parse(row.data) as StoredRecord:structuredClone(emptyNutritionRecord) as StoredRecord,version:row?.version??0}}
async function save(owner:string,student:string,data:unknown,version:number){if(!Number.isInteger(version)||version<0)throw new StaffError('Reload nutrition details before saving.',409);await db().prepare('INSERT OR IGNORE INTO nutrition_records(owner,student,data,version,updated) VALUES(?,?,?,0,?)').bind(owner,student,JSON.stringify(student==='__settings__'?defaultNutritionSettings:emptyNutritionRecord),now()).run();const result=await db().prepare('UPDATE nutrition_records SET data=?,version=version+1,updated=? WHERE owner=? AND student=? AND version=?').bind(JSON.stringify(data),now(),owner,student,version).run();if(!result.meta.changes)throw new StaffError('Nutrition details changed in another tab. Reload before saving.',409)}
async function settings(owner:string){const row=await db().prepare("SELECT data,version FROM nutrition_records WHERE owner=? AND student='__settings__'").bind(owner).first<{data:string,version:number}>();const saved=row?JSON.parse(row.data) as NutritionSettings&{membershipPolicy?:number}:null;const data=saved?.membershipPolicy===1?saved:structuredClone(defaultNutritionSettings);return {data,version:row?.version??0}}
async function photos(owner:string,student:string){return (await db().prepare('SELECT id,day,meal,note,reviewed,feedback,created FROM nutrition_photos WHERE owner=? AND student=? ORDER BY day DESC,created DESC LIMIT 300').bind(owner,student).all()).results}
function findStudent(state:Studio,id:string){const s=state.students.find(s=>s.id===id&&!s.trashedAt);if(!s)throw new StaffError('Student not found.',404);return s}
const actionSchema=z.object({action:z.string().max(40).default('get'),student:z.string().max(80).optional(),version:z.number().int().min(0).optional(),id:z.string().max(80).optional()}).passthrough();
async function photoResponse(owner:string,student:string,id:string){const row=await db().prepare('SELECT key,mime FROM nutrition_photos WHERE id=? AND owner=? AND student=?').bind(id,owner,student).first<{key:string,mime:string}>();if(!row)throw new StaffError('Photo not found.',404);const object=await env.BUCKET!.get(row.key);if(!object)throw new StaffError('Photo not found.',404);return new Response(object.body,{headers:{'Content-Type':row.mime,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"}})}
async function rate(owner:string,student:string){const bucket=Math.floor(Date.now()/86400000),id='nutrition-photo:'+owner+':'+student;const r=await db().prepare('INSERT INTO staff_limits(id,hits,bucket) VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET hits=CASE WHEN bucket=excluded.bucket THEN hits+1 ELSE 1 END,bucket=excluded.bucket RETURNING hits').bind(id,bucket).first<{hits:number}>();if((r?.hits??99)>15)throw new StaffError('Daily photo upload limit reached. Try again tomorrow.',429)}
export async function nutritionStudent(owner:string,studentId:string,state:Studio,raw:unknown){const p=actionSchema.parse(raw??{}),s=findStudent(state,studentId),r=await record(owner,s.id),c=await settings(owner),enabled=nutritionAllowed(s,c.data,r.data);
 if(!enabled){if(p.action==='get'||p.action==='planner-get')return {enabled:false,membershipGroup:nutritionGroup(s),availableMemberships:c.data.enabled?nutritionGroups.filter(group=>group!=='week'&&c.data.groups[group]):[]};throw new StaffError('Diet access is not enabled for your current membership.',403)}
 if(p.action.startsWith('planner-')){
   const planner=r.data.planner??{completions:[]};
   if(p.action==='planner-get')return {enabled:true,planner};
   if(p.action==='planner-profile'){
     const checked=plannerProfile.safeParse(p.profile);
     if(!checked.success){
       const issue=checked.error.issues[0];
       const labels:Record<string,string>={name:'Name',age:'Age',gender:'Gender',heightUnit:'Height',heightCm:'Height',weightKg:'Weight',activityLevel:'Activity Level',dietPref:'Diet Preference',conditionId:'Health Focus',dietStartDate:'Diet Starting Date'};
       throw new StaffError((labels[String(issue?.path[0])]??'Diet profile')+': '+(issue?.message??'Check your details.'),400);
     }
     const profile={...checked.data,isSubmitted:true as const};
     await save(owner,s.id,{...r.data,planner:{...planner,profile}},r.version);
     return {ok:true};
   }
   if(p.action==='planner-complete'){
     const {week,day}=z.object({week:z.number().int().min(1).max(15),day:z.number().int().min(1).max(7)}).parse(p);
     if(!planner.profile)throw new StaffError('Save your diet profile before marking a day complete.');
     const duplicate=planner.completions.find(entry=>entry.week===week&&entry.day===day);
     if(duplicate)return {ok:true,completedAt:duplicate.completedAt};
     const completedAt=now();
     await save(owner,s.id,{...r.data,planner:{...planner,completions:[...planner.completions,{week,day,completedAt}]}},r.version);
     return {ok:true,completedAt};
   }
   throw new StaffError('Invalid diet planner action.');
 }
 if(p.action==='photo')return photoResponse(owner,s.id,p.id??'');
 if(p.action==='get')return {enabled:true,record:{profile:r.data.profile,published:r.data.published,history:r.data.history.filter(w=>w.approved).slice(-4),pending:!!r.data.draft},version:r.version,photos:await photos(owner,s.id),reviewReasons:r.data.profile?reviewReasons(r.data.profile):[]};
 if(p.action==='profile'){const profile=nutritionProfile.parse(p.profile);let draft:NutritionWeek|undefined;try{draft=generateNutrition(profile,s.id,today(),r.data.history)}catch{}await save(owner,s.id,{...r.data,profile,published:undefined,draft},p.version as number);await audit(owner,s.id,'nutrition.profile.saved',s.id);return {ok:true,message:draft?'Profile saved. Your draft is awaiting instructor review.':'Profile saved. Your instructor will arrange an individual assessment.'}}
 if(!r.data.profile?.consent)throw new StaffError('Save your diet profile and consent first.');
 if(p.action==='request-week'){if(r.data.draft)return {ok:true,message:'A draft is already awaiting instructor review.'};const start=r.data.published&&r.data.published.end>=today()?addDays(r.data.published.end,1):today();if(start>planEnd(currentPlan(s)))throw new StaffError('Renew your membership before requesting the next week.');let draft;try{draft=generateNutrition(r.data.profile,s.id,start,[...r.data.history,...(r.data.published?[r.data.published]:[])])}catch(e){throw new StaffError((e as Error).message)}await save(owner,s.id,{...r.data,draft},p.version as number);await audit(owner,s.id,'nutrition.week.requested',s.id);return {ok:true,message:'Next week requested. Your instructor will review the draft.'}}
 if(p.action==='swap'){const v=z.object({day:dateSchema,slot:z.enum(mealSlots),meal:z.string().max(80),version:z.number().int(),plan:z.string().max(80)}).parse(p),w=r.data.published;if(!w||w.id!==v.plan)throw new StaffError('This plan changed. Reload before changing a meal.',409);const entry=w.days.find(d=>d.day===v.day)?.meals.find(m=>m.slot===v.slot),option=mealById(v.meal);if(!entry||!entry.alternatives.includes(v.meal)||!option||!safeMeal(option,r.data.profile))throw new StaffError('Choose an instructor-approved alternative.',400);const old=entry.meal;entry.meal=option.id;entry.portion=option.portion;entry.alternatives=entry.alternatives.filter(x=>x!==option.id).concat(old);await save(owner,s.id,r.data,v.version);await audit(owner,s.id,'nutrition.meal.changed',s.id);return {ok:true}}
 if(p.action==='upload'){await rate(owner,s.id);const v=z.object({day:dateSchema,meal:z.enum(mealSlots),note:z.string().trim().max(500),image:z.string().max(1500000)}).parse(p);if(v.day>today()||v.day<addDays(today(),-30))throw new StaffError('Choose today or a date within the last 30 days.');const count=await db().prepare('SELECT COUNT(*) n FROM nutrition_photos WHERE owner=? AND student=?').bind(owner,s.id).first<{n:number}>();if((count?.n??0)>=300)throw new StaffError('Your gallery is full. Remove an old photo before uploading another.');const match=v.image.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);if(!match)throw new StaffError('Upload a JPG, PNG or WebP image.');const bin=Uint8Array.from(atob(match[2]),c=>c.charCodeAt(0));if(bin.length>1000000||bin.length<12)throw new StaffError('Image must be under 1 MB.');const jpeg=bin[0]===255&&bin[1]===216&&bin[2]===255,png=bin[0]===137&&bin[1]===80&&bin[2]===78&&bin[3]===71,webp=String.fromCharCode(...bin.slice(0,4))==='RIFF'&&String.fromCharCode(...bin.slice(8,12))==='WEBP';if(!(jpeg&&match[1]==='image/jpeg'||png&&match[1]==='image/png'||webp&&match[1]==='image/webp'))throw new StaffError('Invalid image file.');const id=crypto.randomUUID(),key='nutrition/'+owner+'/'+s.id+'/'+id;await env.BUCKET!.put(key,bin,{httpMetadata:{contentType:match[1]}});try{await db().prepare('INSERT INTO nutrition_photos(id,owner,student,day,meal,note,key,mime,size,created) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id,owner,s.id,v.day,v.meal,v.note,key,match[1],bin.length,now()).run()}catch(e){await env.BUCKET!.delete(key);throw e}await audit(owner,s.id,'nutrition.photo.added',id);return {ok:true}}
 if(p.action==='delete-photo'){const row=await db().prepare('SELECT key FROM nutrition_photos WHERE id=? AND owner=? AND student=?').bind(p.id??'',owner,s.id).first<{key:string}>();if(!row)throw new StaffError('Photo not found.',404);await db().prepare('DELETE FROM nutrition_photos WHERE id=? AND owner=? AND student=?').bind(p.id,owner,s.id).run();await env.BUCKET!.delete(row.key);await audit(owner,s.id,'nutrition.photo.deleted',p.id);return {ok:true}}
 throw new StaffError('Unknown diet action.',404);
}
export async function nutritionStaff(owner:string,actor:string,role:'owner'|'manager',state:Studio,raw:unknown){const p=actionSchema.parse(raw??{}),c=await settings(owner);
 if(p.action==='settings'){if(role!=='owner')throw new StaffError('Only the owner can change diet access.',403);const v=z.object({enabled:z.boolean(),groups:z.object({week:z.boolean(),month:z.boolean(),quarter:z.boolean(),year:z.boolean(),other:z.boolean()})}).parse(p.settings);await save(owner,'__settings__',{...v,membershipPolicy:1,groups:{...v.groups,week:false}},p.version as number);await audit(owner,actor,'nutrition.settings.updated');return {ok:true}}
 if(!p.student){const rows=await db().prepare("SELECT student,data FROM nutrition_records WHERE owner=? AND student<>'__settings__'").bind(owner).all<{student:string,data:string}>();const names=new Map(state.students.filter(s=>!s.trashedAt).map(s=>[s.id,s.name]));
const plannerCompletions=rows.results.flatMap(row=>{
 const name=names.get(row.student);
 return name?((JSON.parse(row.data) as StoredRecord).planner?.completions??[]).map(entry=>({...entry,student:row.student,name})):[];
}).sort((x,y)=>y.completedAt.localeCompare(x.completedAt)).slice(0,100);
return {settings:c.data,settingsVersion:c.version,plannerCompletions,students:state.students.filter(s=>!s.trashedAt).map(s=>{const data=rows.results.find(r=>r.student===s.id),r=data?JSON.parse(data.data) as NutritionRecord:emptyNutritionRecord;return {id:s.id,name:s.name,phone:s.phone,batch:state.batches.find(b=>b.id===s.batchId)?.time??'',status:r.draft?'Needs review':r.published?'Published':r.profile?'Assessment needed':'No profile',enabled:nutritionAllowed(s,c.data,r)}})}}
 const s=findStudent(state,p.student),r=await record(owner,s.id);
 if(p.action==='photo')return photoResponse(owner,s.id,p.id??'');
 if(p.action==='get'){
 const {planner,...record}=r.data;
 return {record,plannerCompletions:(planner?.completions??[]).map(entry=>({...entry,student:s.id,name:s.name})).reverse(),version:r.version,photos:await photos(owner,s.id),enabled:nutritionAllowed(s,c.data,r.data),reviewReasons:r.data.profile?reviewReasons(r.data.profile):[],student:{id:s.id,name:s.name,phone:s.phone}};
 }
 if(p.action==='override'){if(role!=='owner')throw new StaffError('Only the owner can change individual diet access.',403);const value=z.union([z.boolean(),z.null()]).parse(p.value);await save(owner,s.id,{...r.data,override:value},p.version as number)}
 else if(p.action==='generate'){if(!r.data.profile)throw new StaffError('Ask the student to complete their profile first.');const start=dateSchema.parse(p.start);if(start<today()||start>addDays(today(),60)||start>planEnd(currentPlan(s)))throw new StaffError('Choose a week starting during the student’s current membership.');let draft;try{draft=generateNutrition(r.data.profile,s.id,start,[...r.data.history,...(r.data.published?[r.data.published]:[])])}catch(e){throw new StaffError((e as Error).message)}await save(owner,s.id,{...r.data,draft},p.version as number)}
 else if(p.action==='edit'){if(!r.data.draft)throw new StaffError('Generate a draft first.');const v=z.object({day:dateSchema,slot:z.enum(mealSlots),meal:z.string().max(80).optional(),portion:z.string().trim().min(1).max(200),time:z.string().regex(/^\d{2}:\d{2}$/),version:z.number().int()}).parse(p),entry=r.data.draft.days.find(d=>d.day===v.day)?.meals.find(m=>m.slot===v.slot);if(!entry)throw new StaffError('Meal not found.');if(v.meal&&v.meal!==entry.meal){const m=mealById(v.meal);if(!m||!r.data.profile||!safeMeal(m,r.data.profile)||!entry.alternatives.includes(v.meal))throw new StaffError('Choose a safe listed alternative.');entry.alternatives=entry.alternatives.filter(x=>x!==v.meal).concat(entry.meal);entry.meal=v.meal}entry.portion=v.portion;entry.time=v.time;await save(owner,s.id,r.data,v.version)}
 else if(p.action==='publish'){if(!r.data.draft||!r.data.profile)throw new StaffError('Generate and review the draft first.');if(p.reviewConfirmed!==true)throw new StaffError('Confirm review of portions, allergens and all alternatives.');if(reviewReasons(r.data.profile).length&&p.clinicalConfirmed!==true)throw new StaffError('Confirm an appropriate professional reviewed the disclosed health conditions and medications.');const notes=z.string().trim().max(3000).parse(p.notes??''),published={...r.data.draft,notes,approved:now(),approvedBy:actor,clinicalReviewed:p.clinicalConfirmed===true};for(const d of published.days)for(const e of d.meals){const options=[e.meal,...e.alternatives];if(!options.every(id=>{const m=mealById(id);return m&&safeMeal(m,r.data.profile!)}))throw new StaffError('A meal no longer matches the profile. Regenerate the draft.');}const history=[...r.data.history,...(r.data.published?[r.data.published]:[])].slice(-12);await save(owner,s.id,{...r.data,published,draft:undefined,history},p.version as number)}
 else if(p.action==='unpublish'){await save(owner,s.id,{...r.data,draft:r.data.published??r.data.draft,published:undefined},p.version as number)}
 else if(p.action==='review-photo'){const v=z.object({id:z.string().max(80),feedback:z.string().trim().max(1000)}).parse(p);const result=await db().prepare('UPDATE nutrition_photos SET reviewed=1,feedback=? WHERE id=? AND owner=? AND student=?').bind(v.feedback,v.id,owner,s.id).run();if(!result.meta.changes)throw new StaffError('Photo not found.',404)}
 else throw new StaffError('Unknown diet action.',404);
 await audit(owner,actor,'nutrition.'+p.action,s.id);return {ok:true};
}
