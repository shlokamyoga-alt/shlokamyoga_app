'use client';
import {useState} from 'react';
import type {AttPeriod} from '../../lib/staff/attendance-shared';
import {addDays,dayDiff} from '../../lib/staff/model';
export type StudentPeriod=AttPeriod;
const dateLabel=(day:string)=>new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(day+'T00:00:00Z'));
const periodLabel=(p:AttPeriod)=>dateLabel(p.start)+' – '+dateLabel(addDays(p.end,-1));
const legend=[['present','P','Present'],['absent','A','Absent'],['weekly-off','Off','Weekly off'],['holiday','H','Holiday'],['needs-review','?','Needs review']] as const;
export default function AttendanceDetail({periods,emptyMessage='No attendance enrollment yet. Your teacher can check your monthly code and first login.'}:{periods:StudentPeriod[],emptyMessage?:string}){
 const [chosen,setChosen]=useState(periods[0]?.id??'');
 const m=periods.find(x=>x.id===chosen)??periods[0];
 if(!m)return <p className="attendance-note">{emptyMessage}</p>;
 const date=new Date(m.start+'T00:00:00Z'),days=dayDiff(m.end,m.start),offset=(date.getUTCDay()+6)%7;
 return <div className="attendance-detail">
  <label>Membership month<select value={m.id} onChange={e=>setChosen(e.target.value)}>{periods.map(x=><option key={x.id} value={x.id}>{periodLabel(x)}</option>)}</select></label>
  <div className="attendance-stats"><div><small>Attendance</small><strong>{m.percent===null?'—':m.percent+'%'}</strong></div><div><small>Present</small><strong>{m.present}</strong></div><div><small>Absent</small><strong>{m.absent}</strong></div><div><small>Needs review</small><strong>{m.pending}</strong></div></div>
  <p className="attendance-note">Your membership month: {periodLabel(m)}. Based on {m.total} verified class days. Holidays, weekends and unverified days are excluded.</p>
  <h3 className="attendance-month-title">{periodLabel(m)}</h3>
  <div className="attendance-calendar" role="group" aria-label={periodLabel(m)+' attendance calendar'}>
   {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(x=><strong key={x}>{x}</strong>)}
   {Array.from({length:offset},(_,i)=><span key={'space'+i} aria-hidden="true"/>)}
   {Array.from({length:days},(_,i)=>{
    const key=addDays(m.start,i),d=m.days.find(x=>x.day===key),weekend=(offset+i)%7>4;
    const status=d?.status??(weekend?'Weekly off':'No verified class report');
    const kind=d?.status.toLowerCase().replaceAll(' ','-')??(weekend?'weekly-off':'unverified');
    const label=d?.status==='Present'?'P':d?.status==='Absent'?'A':d?.status==='Holiday'?'H':d?.status==='Needs review'?'?':weekend?'Off':'—';
    return <div key={key} className={'attendance-date '+kind} title={key+' · '+status} aria-label={key+' · '+status}><b>{Number(key.slice(8))}{(i===0||key.endsWith('-01'))&&<em className="attendance-cell-month">{new Intl.DateTimeFormat('en-GB',{month:'short',timeZone:'UTC'}).format(new Date(key+'T00:00:00Z'))}</em>}</b><small>{label}</small></div>;
   })}
  </div>
  <div className="attendance-legend" aria-label="Calendar colour guide">{legend.filter(([kind])=>kind!=='needs-review'||m.pending>0).map(([kind,mark,label])=><span key={kind}><i className={'attendance-key '+kind} aria-hidden="true"/>{mark} · {label}</span>)}</div>
  <p className="attendance-calendar-help">Weekday dates stay unmarked until the class report is synced. A missing report is never counted as an absence.</p>
  <h3>Membership months</h3>
  <div className="attendance-trend">{periods.slice(0,12).reverse().map(x=><div key={x.id}><span>{dateLabel(x.start)}<small>to {dateLabel(addDays(x.end,-1))}</small></span><div><i style={{width:(x.percent??0)+'%'}}/></div><strong>{x.percent===null?'—':x.percent+'%'}</strong></div>)}</div>
  <details className="simple-details"><summary>Absent dates ({m.absent})</summary><p>{m.days.filter(x=>x.status==='Absent').map(x=>x.day.split('-').reverse().join('/')).join(', ')||'No absences in verified class reports.'}</p></details>
 </div>;
}
