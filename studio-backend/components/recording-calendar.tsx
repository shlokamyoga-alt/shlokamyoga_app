'use client';
import {useState,type ReactNode} from 'react';

export type PlaybackDateEntry={key:string,date:string,title:string,batch:string,actor:string};
export const displayDate=(value:string)=>value.split('-').reverse().join('/');
export const istToday=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());

export function RecordingCalendar({entries,renderDay,tones}:{entries:PlaybackDateEntry[],renderDay?:(date:string)=>ReactNode,tones?:(date:string)=>string[]}){
 const [selected,setSelected]=useState(istToday);
 const [month,setMonth]=useState(()=>selected.slice(0,7));
 const [year,mm]=month.split('-').map(Number);
 const first=new Date(Date.UTC(year,mm-1,1));
 const days=new Date(Date.UTC(year,mm,0)).getUTCDate();
 const offset=(first.getUTCDay()+6)%7;
 const byDate=new Map<string,PlaybackDateEntry[]>();
 for(const item of entries){
  const list=byDate.get(item.date);
  if(list)list.push(item);
  else byDate.set(item.date,[item]);
 }
 const found=byDate.get(selected)??[];
 function move(direction:number){
  const next=new Date(Date.UTC(year,mm-1+direction,1)).toISOString().slice(0,7);
  setMonth(next);setSelected(next===istToday().slice(0,7)?istToday():next+'-01');
 }
 return <section className="rt-card rt-calendar" aria-label="Daily session calendar">
  <div className="rt-month">
   <button type="button" className="rt-secondary" onClick={()=>move(-1)} aria-label="Previous month">‹</button>
   <strong>{first.toLocaleDateString('en-GB',{timeZone:'UTC',month:'long',year:'numeric'})}</strong>
   <button type="button" className="rt-secondary" disabled={month>=istToday().slice(0,7)} onClick={()=>move(1)} aria-label="Next month">›</button>
  </div>
  <div className="rt-calendar-grid">
   {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(day=><span key={day} className="rt-weekday">{day}</span>)}
   {Array.from({length:offset},(_,i)=><span key={'blank'+i} aria-hidden="true"/>)}
   {Array.from({length:days},(_,i)=>{
    const date=month+'-'+String(i+1).padStart(2,'0');
    const count=byDate.get(date)?.length??0;
    const dots=tones?.(date)??[];
    return <button type="button" key={date} disabled={date>istToday()} className={date===selected?'':count?'rt-secondary rt-play-day':'rt-secondary'} aria-pressed={date===selected} aria-label={`${displayDate(date)}, ${count} ${count===1?'session':'sessions'}`} onClick={()=>setSelected(date)}>{i+1}{count>0&&<span className="rt-calendar-dots" aria-hidden="true">{dots.length?dots.map(d=><i key={d} className={d}/>):'•'}</span>}</button>;
   })}
  </div>
  <div className="rt-day-log" aria-live="polite">
   <h3>{displayDate(selected)} <small>IST</small></h3>
   {renderDay?renderDay(selected):found.length===0?<p>No playbacks were logged for this date.</p>:<ul>{[...found].sort((a,b)=>a.batch.localeCompare(b.batch,undefined,{numeric:true})||a.title.localeCompare(b.title)).map(item=><li key={item.key}><strong>{item.title}</strong><span>{item.batch} · {item.actor}</span></li>)}</ul>}
  </div>
 </section>;
}
