import type {Policies} from './staff/policies';import type {defaultFormContent} from './staff/form-content';
export type Catalog={revision?:string,policies:Policies,formContent:typeof defaultFormContent,batches:{id:string,name:string,time:string,days:string}[],plans:{id:string,label:string,months:number,days?:number,freeDiet?:boolean,freeFaceYoga?:boolean,benefits?:string[],prices:Record<string,{enabled:boolean,fee?:number,mrp?:number}>}[],business:{contact:string,email:string,upi?:string,paymentPhone?:string,payee?:string,personalPayee?:string,qr?:string}};
export function indiaToday(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())}

// Keep a visitor's valid choices when the studio updates the public catalog.
export function registrationSelection(c:Catalog,batchId:string,planId:string){const batch=c.batches.find(b=>b.id===batchId)??c.batches[0];const plan=c.plans.find(p=>p.id===planId&&batch&&p.prices[batch.id])??c.plans.find(p=>batch&&p.prices[batch.id]);return {batch:batch?.id??'',plan:plan?.id??''};}

// Compare clock ranges, never batch names or catalog order. A trailing AM/PM
// applies to both clocks; explicit markers on both clocks also work.
export function normalizeTiming(value:string|null|undefined):string|null{
 if(!value||value.length>100)return null;
 const text=value.trim().toUpperCase().replace(/\s*IST\s*$/,'').replace(/[–—−]/g,'-').replace(/\s+TO\s+/g,'-').replace(/\s+/g,'');
 const match=/^(\d{1,2})(?::(\d{2}))?(AM|PM)?-(\d{1,2})(?::(\d{2}))?(AM|PM)?$/.exec(text);
 if(!match)return null;
 const [,h1,m1,a1,h2,m2,a2]=match;
 function clock(h:string,m:string|undefined,a:string|undefined){const hour=Number(h),minute=Number(m??0);if(minute>59||hour>(a?12:23)||hour<(a?1:0))return null;return (a?hour%12+(a==='PM'?12:0):hour)*60+minute;}
 const start=clock(h1,m1,a1||a2),end=clock(h2,m2,a2||a1);
 return start===null||end===null||end<=start?null:`${start}-${end}`;
}
export function timingBatch(c:Catalog,value:string|null|undefined):string{
 const timing=normalizeTiming(value);if(!timing)return '';
 return c.batches.find(b=>normalizeTiming(b.time)===timing&&c.plans.some(p=>p.prices[b.id]&&p.prices[b.id].enabled!==false))?.id??'';
}
