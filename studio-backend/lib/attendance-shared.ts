import {addDays,addMonths,planExpiry,studentBatchAt,type Student} from './model';
export type AttRow={key:string,name:string,email:string,segments:[number,number][],student:string|null,ignored:boolean};
export type AttSession={id:string,batch:string,day:string,rows:AttRow[],roster:string[],updated:string};
export type AttHoliday={day:string,batch:string,reason:string};
export type AttSummary={percent:number|null,present:number,absent:number,pending:number,total:number,days:{day:string,status:'Present'|'Absent'|'Needs review'|'Holiday',seconds:number}[]};
export function attendedSeconds(segments:[number,number][]){const sorted=segments.filter(([a,b])=>Number.isFinite(a)&&Number.isFinite(b)&&b>a).sort((a,b)=>a[0]-b[0]);let sum=0,start=0,end=0;for(const [a,b]of sorted){if(a>end){sum+=end-start;start=a;end=b}else end=Math.max(end,b)}return Math.floor((sum+end-start)/1000)}
export function attendanceRangeSummary(student:string,batch:string,sessions:AttSession[],holidays:AttHoliday[],start:string,end:string):AttSummary{
 const grouped=new Map<string,{segments:[number,number][],review:boolean}>();for(const s of sessions){if(batch!=='*'&&s.batch!==batch||(s.day<start||s.day>=end)||!s.roster.includes(student))continue;const day=new Date(s.day+'T00:00:00Z').getUTCDay();if(day===0||day===6)continue;const g=grouped.get(s.day)??{segments:[],review:false};g.segments.push(...s.rows.filter(r=>r.student===student&&!r.ignored).flatMap(r=>r.segments));g.review||=s.rows.some(r=>!r.ignored&&(!r.student||!r.segments.length));grouped.set(s.day,g)}
 const days:AttSummary['days']=[];for(const [day,g]of grouped){const holiday=holidays.some(h=>h.day===day&&(h.batch==='*'||batch==='*'||h.batch===batch)),seconds=attendedSeconds(g.segments);days.push({day,seconds,status:holiday?'Holiday':seconds>=1800?'Present':g.review?'Needs review':'Absent'})}for(const h of holidays)if(h.day>=start&&h.day<end&&(h.batch==='*'||batch==='*'||h.batch===batch)&&!days.some(d=>d.day===h.day))days.push({day:h.day,seconds:0,status:'Holiday'});days.sort((a,b)=>a.day.localeCompare(b.day));const present=days.filter(d=>d.status==='Present').length,absent=days.filter(d=>d.status==='Absent').length,pending=days.filter(d=>d.status==='Needs review').length,total=present+absent;return {percent:total?Math.round(present/total*100):null,present,absent,pending,total,days};
}

// Range ends are exclusive, matching membership renewal dates.
export function attendanceSummary(student:string,batch:string,sessions:AttSession[],holidays:AttHoliday[],month:string):AttSummary{const start=month+'-01';return attendanceRangeSummary(student,batch,sessions,holidays,start,addMonths(start,1))}
export type AttPeriod=AttSummary&{id:string,start:string,end:string};
export function attendancePeriods(student:Pick<Student,'id'|'batchId'|'joined'|'plans'|'batchHistory'>,sessions:AttSession[],holidays:AttHoliday[],asOf:string,enrollments?:AttEnrollment[]):AttPeriod[]{
 const coverage=enrollments?.filter(e=>e.student===student.id);if(coverage&&!coverage.length)return [];
 const source=enrollments?enrolledSessions(student.id,sessions,enrollments):sessions;
 const periods:{id:string,start:string,end:string}[]=[];
 for(const plan of student.plans){
  if(plan.start>asOf)continue;
  const expiry=planExpiry(plan),count=plan.months??1;
  for(let i=0;i<count;i++){
   const anchored=addMonths(plan.start,i),start=anchored<student.joined?student.joined:anchored;
   const next=plan.months?addMonths(plan.start,i+1):expiry,end=next<expiry?next:expiry;
   if(start>asOf)break;
   if(end>start){const matching=coverage?.filter(e=>localDay(e.start)<end&&localDay(e.end-1)>=start);if(matching&&!matching.length)continue;const first=matching?localDay(Math.min(...matching.map(e=>e.start))):start,last=matching?addDays(localDay(Math.max(...matching.map(e=>e.end))-1),1):end;const effectiveStart=first>start?first:start,effectiveEnd=last<end?last:end;if(effectiveStart<=asOf&&effectiveEnd>effectiveStart)periods.push({id:plan.id+':'+i,start:effectiveStart,end:effectiveEnd});}
  }
 }
 return periods.sort((a,b)=>b.start.localeCompare(a.start)).slice(0,12).map(p=>({...p,...attendanceRangeSummary(student.id,'*',source,holidays.filter(h=>h.batch==='*'||h.batch===studentBatchAt(student,h.day)),p.start,p.end)}));
}

export type AttEnrollment={student:string,batch:string,start:number,end:number};
const localDay=(time:number)=>new Date(time+19800000).toISOString().slice(0,10);
export function enrolledSessions(student:string,sessions:AttSession[],enrollments:AttEnrollment[]):AttSession[]{
 const ranges=enrollments.filter(e=>e.student===student);
 return sessions.flatMap(s=>{
  const batchRanges=ranges.filter(e=>e.batch===s.batch),segments=s.rows.flatMap(r=>r.segments),start=segments.length?Math.min(...segments.map(x=>x[0])):Date.parse(s.day+'T00:00:00+05:30'),end=segments.length?Math.max(...segments.map(x=>x[1])):start+86400000;
  if(!s.roster.includes(student)||!batchRanges.some(e=>e.start<end&&e.end>start))return [];
  return [{...s,rows:s.rows.flatMap(r=>{if(r.student!==student)return [r];const clipped=r.segments.flatMap(([a,b])=>batchRanges.flatMap(e=>Math.min(b,e.end)>Math.max(a,e.start)?[[Math.max(a,e.start),Math.min(b,e.end)] as [number,number]]:[]));return !clipped.length&&r.segments.length?[]:[{...r,segments:clipped}]})}];
 });
}
