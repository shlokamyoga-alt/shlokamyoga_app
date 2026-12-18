// Public enrollment defaults only. Existing student plans and Zoom configuration are untouched.
export const offerTimings = [
 {id:'offer-5am',time:'5:00 AM – 6:00 AM IST',name:'Morning Yoga'},
 {id:'regular-6am',time:'6:00 AM – 7:00 AM IST',name:'Morning Yoga'},
 {id:'regular-7am',time:'7:00 AM – 8:00 AM IST',name:'Morning Yoga'},
 {id:'offer-830am',time:'8:30 AM – 9:30 AM IST',name:'Morning Yoga'},
 {id:'weight-loss-10am',time:'10:00 AM – 11:00 AM IST',name:'Morning Yoga'},
 {id:'offer-5pm',time:'5:00 PM – 6:00 PM IST',name:'Evening Yoga'},
 {id:'offer-6pm',time:'6:00 PM – 7:00 PM IST',name:'Evening Yoga'},
 {id:'offer-7pm',time:'7:00 PM – 8:00 PM IST',name:'Evening Yoga'}
];
export const offerPlans = [
 {id:'one-week-trial',label:'One Week Trial',months:1,days:7,fee:299,freeDiet:false,freeFaceYoga:false},
 {id:'one-month',label:'One Month',months:1,fee:999,freeDiet:false,freeFaceYoga:false},
 {id:'three-months',label:'Three Months',months:3,fee:2499,freeDiet:true,freeFaceYoga:true},
 {id:'one-year',label:'One Year',months:12,fee:4999,freeDiet:true,freeFaceYoga:true}
];
const timeKey=(v:string)=>v.toLowerCase().replace(/\bist\b/g,'').replace(/\s|:00/g,'').replace(/[–—]/g,'-');
export function setupOffers<T extends {batches:{id:string,name:string,time:string,days:string,public?:boolean}[],settings:{registrationSetupVersion:number,registrationPlans:any[],formContent:{showPrices:boolean,showMembership:boolean,showTimings:boolean}}}>(state:T):T {
 if(state.settings.registrationSetupVersion>=3)return state;
 const selected=offerTimings.map(t=>{
  // Prefer a real, already configured batch so existing class links keep their identity.
  const matches=state.batches.filter(b=>timeKey(b.time)===timeKey(t.time));
  let batch=matches.find(b=>!['regular-6am','regular-7am','weight-loss-10am'].includes(b.id))??matches[0];
  if(!batch){batch={...t,days:'Monday – Friday',public:true};state.batches.push(batch)}
  return batch;
 });
 for(const batch of state.batches)batch.public=selected.some(b=>b.id===batch.id);
 for(const batch of selected)batch.days='Monday – Friday';
 state.settings.registrationPlans=offerPlans.map(({fee,...p})=>({...p,enabled:true,benefits:['Live yoga classes · Monday to Friday'],prices:Object.fromEntries(selected.map(b=>[b.id,{enabled:true,fee,mrp:fee}]))}));
 Object.assign(state.settings.formContent,{showPrices:true,showMembership:true,showTimings:true});
 state.settings.registrationSetupVersion=3;
 return state;
}
