export type DietRule={batch:string,enabled:boolean,weeks:number,days:number,release:'all'|'weekly',continuation:boolean};
export function defaultDietRule(batch:string,time:string):DietRule{const first=/^6(?::00)?\s*AM/i.test(time);return {batch,enabled:true,weeks:first?1:4,days:first?7:30,release:'all',continuation:false}}
export type DietProduct={id:string,name:string,description:string,price:number|null,published:boolean,regular:boolean,rules?:DietRule[]};
export type DietFile={id:string,product:string,title:string,week:number,published:boolean,created:string};
export const regularDiet:DietProduct={id:'regular-diet',name:'Regular Yoga Diet',description:'Included with your paid membership according to your batch’s diet access settings.',price:null,published:false,regular:true};
export function dietUnlock(start:number,week:number){return start+(week-1)*7*86400000;}
