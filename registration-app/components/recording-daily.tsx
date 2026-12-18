'use client';

import {useState} from 'react';
import {displayDate,istToday} from './recording-calendar';

export type DailySlot={id:string,time:string};
export type DailyEntry={key:string,slot:string,date:string,title:string,actor:string,kind:'live'|'play',recording?:string};
export type DailyPick={date:string,recording:string,color:number};
type RecordingOption={id:string,title:string,source?:string};
type DailyProps={date:string;onDate:(date:string)=>void;slots:DailySlot[];entries:DailyEntry[];picks:DailyPick[];videos:RecordingOption[];seen:ReadonlySet<string>;employee:boolean;busy:boolean;save:(payload:object,message:string,done?:()=>void)=>Promise<void>};

export function dayColors(date:string,entries:DailyEntry[],picks:DailyPick[]){
 const colors=new Map(picks.filter(p=>p.date===date).map(p=>[p.recording,p.color]));
 const used=new Set(colors.values());
 for(const entry of entries){
  if(entry.date!==date||!entry.recording||colors.has(entry.recording))continue;
  let color=0;while(used.has(color))color++;
  colors.set(entry.recording,color);used.add(color);
 }
 return colors;
}
export const recordingTone=(color:number|undefined)=>'rt-tone-'+((color??0)%16);
export function dailyTone(entry:DailyEntry,colors:ReadonlyMap<string,number>){
 return entry.kind==='live'?'rt-tone-live':recordingTone(colors.get(entry.recording??''));
}
function shiftDate(date:string,days:number){return new Date(Date.parse(date+'T00:00:00Z')+days*86400000).toISOString().slice(0,10);}

export function DailySummary({date,entries,picks,slots}:{date:string,entries:DailyEntry[],picks:DailyPick[],slots:DailySlot[]}){
 const colors=dayColors(date,entries,picks);
 const today=entries.filter(entry=>entry.date===date);
 const groups=new Map<string,DailyEntry[]>();
 for(const entry of today){
  const key=entry.kind==='live'?'live':entry.recording??entry.key;
  const group=groups.get(key);
  if(group)group.push(entry);else groups.set(key,[entry]);
 }
 const label=(id:string)=>slots.find(slot=>slot.id===id)?.time??id;
 if(!today.length)return <p>No sessions were logged on this date.</p>;
 return <div className="rt-summary-groups">
  {[...groups.entries()].sort(([a],[b])=>a==='live'?-1:b==='live'?1:(colors.get(a)??0)-(colors.get(b)??0)).map(([key,items])=>
   <div key={key} className={'rt-summary-group '+dailyTone(items[0],colors)}>
    <strong>{key==='live'?'Live classes':items[0].title}</strong>
    <ul>{[...items].sort((a,b)=>slots.findIndex(s=>s.id===a.slot)-slots.findIndex(s=>s.id===b.slot)).map(entry=><li key={entry.key}>{label(entry.slot)}{key==='live'&&entry.title!=='Live class'?' · '+entry.title:''}</li>)}</ul>
   </div>)}
 </div>;
}

export default function RecordingDaily({date,onDate,slots,entries,picks,videos,seen,employee,busy,save}:DailyProps){
 const [pick,setPick]=useState(''),[batch,setBatch]=useState(''),[remove,setRemove]=useState('');
 const colors=dayColors(date,entries,picks);
 const entriesToday=entries.filter(item=>item.date===date);
 const selectedToday=picks.filter(p=>p.date===date);
 const playedIds=new Set(entriesToday.flatMap(item=>item.recording?[item.recording]:[]));
 const dailyVideos=videos.filter(item=>colors.has(item.id)).sort((a,b)=>(colors.get(a.id)??0)-(colors.get(b.id)??0));
 const titles=new Map(videos.map(r=>[r.id,r.title]));
 const go=(date:string)=>{setPick('');setBatch('');setRemove('');onDate(date);};
 return <section className="rt-card rt-plan" aria-label="Daily sessions">
  <div className="rt-plan-heading">
   <div><p className="rt-kicker">DAILY SESSIONS · IST</p><h2>{displayDate(date)}</h2></div>
   <div className="rt-buttons rt-date-nav">
    <button className="rt-secondary" type="button" aria-label="Previous date" onClick={()=>go(shiftDate(date,-1))}>‹</button>
    <button className="rt-secondary" type="button" disabled={date===istToday()} onClick={()=>go(istToday())}>Today</button>
    <button className="rt-secondary" type="button" aria-label="Next date" disabled={date>=istToday()} onClick={()=>go(shiftDate(date,1))}>›</button>
   </div>
  </div>
  <section className="rt-stage">
   <h3><span>1</span> Recordings for this date</h3>
   {dailyVideos.length>0?<ul className="rt-pick-list">{dailyVideos.map(item=><li key={item.id} className={recordingTone(colors.get(item.id))}>
    <strong>{item.title}</strong><span>{playedIds.has(item.id)?'Played':'Selected'}</span>
    {!employee&&selectedToday.some(p=>p.recording===item.id)&&!playedIds.has(item.id)&&<button className="rt-secondary" type="button" disabled={busy} aria-label={`Remove ${item.title} from this date`} onClick={()=>void save({action:'day-unpick',id:item.id,date},'Recording removed from this date.')}>Remove</button>}
   </li>)}</ul>:<p>No recording names added for this date.</p>}
   {!employee&&<form className="rt-pick-form" onSubmit={e=>{e.preventDefault();if(pick.trim())void save({action:'day-name-add',title:pick,date},'Recording name added to this date.',()=>setPick(''));}}>
    <label>Type a recording name<input value={pick} placeholder="e.g. Full Body Yoga" required maxLength={100} disabled={busy||selectedToday.length>=8} onChange={e=>setPick(e.target.value)}/></label>
    <button type="submit" disabled={busy||!pick.trim()||selectedToday.length>=8}>Add recording name</button>
   </form>}
  </section>
  <section className="rt-stage">
   <h3><span>2</span> Live batches</h3>
   <p>{employee?'Live batches are marked by the studio owner.':'Tap the batches taught live. They are marked Live below immediately.'}</p>
   <div className="rt-live-picks">{slots.map(({id,time})=>{
    const hasLive=entriesToday.some(a=>a.slot===id&&a.kind==='live'),hasReplay=entriesToday.some(a=>a.slot===id&&a.kind==='play');
    return <button key={id} type="button" className={'rt-secondary'+(hasLive?' rt-tone-live':'')} aria-pressed={hasLive} disabled={busy||employee||hasReplay} onClick={()=>{if(!hasLive)void save({action:'log-live',slot:id,date},'Batch marked Live.');else {setRemove('live:'+date+':'+id);setBatch('');}}}>{hasLive?'✓ ':''}{time}</button>;
   })}</div>
  </section>
  <section className="rt-stage">
   <h3><span>3</span> Playback by batch</h3>
   <p>Tap an unfilled batch, then select the recording it watched.</p>
   {slots.map(({id,time})=>{
    const items=entriesToday.filter(entry=>entry.slot===id);
    const options=dailyVideos.filter(item=>item.source!==id&&!seen.has(item.id+':'+id));
    return <section className="rt-day-batch" key={id}>
     <div className="rt-day-head"><strong>{time}</strong>
      {!items.length&&<button type="button" aria-expanded={batch===id} className="rt-secondary" disabled={busy} onClick={()=>setBatch(batch===id?'':id)}>{batch===id?'Close':'Choose recording'}</button>}
     </div>
     {!items.length&&batch!==id&&<small>No session logged</small>}
     {items.map(item=><div className={'rt-day-entry rt-entry-color '+dailyTone(item,colors)} key={item.key}>
      <div><small>{item.kind==='live'?'Live':'Recording played'} · {item.actor}</small><strong>{item.recording?titles.get(item.recording)??item.title:item.title}</strong></div>
      {!employee&&(remove===item.key?<div className="rt-day-confirm"><small>Remove this entry?</small><div className="rt-buttons"><button type="button" className="rt-danger-fill" disabled={busy} onClick={()=>void save(item.kind==='live'?{action:'remove-live',date,slot:id}:{action:'undo',id:item.recording,slot:id},'Session entry removed.',()=>setRemove(''))}>Remove</button><button type="button" className="rt-secondary" onClick={()=>setRemove('')}>Cancel</button></div></div>:<button className="rt-secondary rt-danger" type="button" onClick={()=>setRemove(item.key)}>Remove entry</button>)}
     </div>)}
     {!items.length&&batch===id&&<div className="rt-batch-options">{options.length?options.map(item=><button key={item.id} type="button" disabled={busy} className={'rt-secondary '+recordingTone(colors.get(item.id))} onClick={()=>void save({action:'mark',id:item.id,slot:id,date},'Playback saved.',()=>setBatch(''))}>{item.title}</button>):<small>{dailyVideos.length?'No recording names are available for this batch.':'Add recording names for this date first.'}</small>}</div>}
    </section>;
   })}
  </section>
 </section>;
}
