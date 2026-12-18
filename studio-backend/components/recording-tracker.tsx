'use client';

import {useCallback,useEffect,useState,type FormEvent} from 'react';
import './recording-tracker.css';
import {RecordingCalendar,displayDate,istToday} from './recording-calendar';
import RecordingDaily,{DailySummary,dailyTone,dayColors,type DailyEntry,type DailyPick} from './recording-daily';

const slots=[
 ['am05','5:00–6:00 AM'],['am06','6:00–7:00 AM'],['am07','7:00–8:00 AM'],['am0830','8:30–9:30 AM'],['am10','10:00–11:00 AM'],
 ['pm05','5:00–6:00 PM'],['pm06','6:00–7:00 PM'],['pm07','7:00–8:00 PM'],
] as const;
type Slot=typeof slots[number][0];
type Item={id:string,title:string,source:Slot};
type Play={recording:string,slot:Slot,date:string,actor:string};
type Activity={id:string,recording:string,kind:'add'|'play'|'name'|'live',title:string,slot:Slot|'',actor:string,date:string};
type ActivityCount={kind:Activity['kind'],actor:string,total:number};
type Data={records:Item[],plays:Play[],picks?:DailyPick[],dayNames?:{id:string,date:string,title:string}[],live?:{date:string,slot:Slot,title:string,actor:string}[],staff?:{name:string,phone:string,lastLogin:string|null}[],favorites?:Slot[],staffName?:string,activity?:Activity[],activityCounts?:ActivityCount[]};
const shareLink='https://register.shlokamyoga.com/recordings';
const label=(v:Slot|'')=>slots.find(b=>b[0]===v)?.[1];
const defaultData:Data={records:[],plays:[]};
class RequestError extends Error{constructor(message:string,public status:number){super(message)}}
async function call<T>(payload:object,employee=false){
 const res=await fetch('/api/recordings',{method:'POST',headers:{'Content-Type':'application/json',...(employee?{'X-Recording-Portal':'staff'}:{})},body:JSON.stringify(payload)});
 const json=await res.json().catch(()=>null);
 if(!res.ok||!json){
  const message=json&&typeof json==='object'&&'error' in json&&typeof json.error==='string'?json.error:'Could not reach the tracker. Please try again.';
  throw new RequestError(message,res.status);
 }
 return json as T;
}

export default function RecordingTracker({employee=false}:{employee?:boolean}){
 const [ready,setReady]=useState(!employee),[loading,setLoading]=useState(true),[staffSignedIn,setStaffSignedIn]=useState(false);
 const [data,setData]=useState<Data>(defaultData),[message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false);
 const [search,setSearch]=useState(''),[liveBatch,setLiveBatch]=useState<Slot|null>(null),[view,setView]=useState<'recordings'|'batches'|'activity'>('recordings'),[expanded,setExpanded]=useState('');
 const [workDate,setWorkDate]=useState(istToday);
 const [showLibrary,setShowLibrary]=useState(false);
 const [title,setTitle]=useState(''),[source,setSource]=useState<Slot>('am06');
 const [staffName,setStaffName]=useState(''),[phone,setPhone]=useState(''),[code,setCode]=useState(''),[copied,setCopied]=useState(false);
 const [staffEdit,setStaffEdit]=useState(''),[staffRevoke,setStaffRevoke]=useState(''),[pendingDelete,setPendingDelete]=useState('');
 const [editing,setEditing]=useState<{id:string,title:string,source:Slot}|null>(null);
 const [correcting,setCorrecting]=useState<{id:string,from:Slot,to:Slot|''}|null>(null);
 const clearToken=useCallback(()=>{setStaffSignedIn(false);setData(defaultData);setLoaded(false);setExpanded('');},[]);
 useEffect(()=>{
  if(!employee)return;
  if(window.location.hash)history.replaceState(null,'',location.pathname+location.search);
  let live=true;
  async function restore(){
   try{
    const d=await call<Data>({action:'list'},true);
    if(live){setData(d);setLoaded(true);setStaffSignedIn(true);}
   }catch(e){
    if(live&&!(e instanceof RequestError&&e.status===401))setError(e instanceof Error?e.message:'Could not open the tracker.');
   }finally{if(live){setLoading(false);setReady(true);}}
  }
  void restore();
  return()=>{live=false;};
 },[employee]);
 useEffect(()=>{
  if(employee&&!staffSignedIn)return;
  let active=true;let timer:ReturnType<typeof setInterval>;let pending=false;
  async function sync(){
   if(pending||document.hidden)return;
   pending=true;
   try{const d=await call<Data>({action:'list'},employee);if(active){setData(d);setLoadError('');setLoaded(true);}}
   catch(e){if(active){
    if(employee&&e instanceof RequestError&&e.status===401){clearToken();setError(e.message);}
    else setLoadError(e instanceof Error?e.message:'Could not load recordings.');
   }}
   finally{pending=false;if(active)setLoading(false);}
  }
  void sync();
  timer=setInterval(sync,15000);
  window.addEventListener('focus',sync);
  document.addEventListener('visibilitychange',sync);
  return()=>{active=false;clearInterval(timer);window.removeEventListener('focus',sync);document.removeEventListener('visibilitychange',sync);};
 },[employee,clearToken,staffSignedIn]);
 const [loadError,setLoadError]=useState('');
 async function change(payload:object,success:string,onSuccess?:(value:{id?:string,link?:string})=>void){
  setBusy(true);setError('');setMessage('');
  try{
   const value=await call<{id?:string,link?:string}>(payload,employee);
   onSuccess?.(value);setMessage(success);
   setData(await call<Data>({action:'list'},employee));setLoaded(true);setLoadError('');
  }catch(e){
   if(employee&&e instanceof RequestError&&e.status===401)clearToken();
   setError(e instanceof Error?e.message:'Try again.');
   if(e instanceof RequestError&&e.status===409)call<Data>({action:'list'},employee).then(setData).catch(()=>{});
  }finally{setBusy(false);}
 }
 async function signIn(e:FormEvent){
  e.preventDefault();setError('');setBusy(true);
  try{
   await call({action:'login',phone,code},true);
   const d=await call<Data>({action:'list'},true);
   setData(d);setLoaded(true);setStaffSignedIn(true);setCode('');setLoadError('');
  }catch(e){setError(e instanceof Error?e.message:'Could not sign in.');}
  finally{setBusy(false);}
 }
 if(!ready)return <p className="rt-shell">Opening the tracker…</p>;
 if(employee&&!staffSignedIn)return <main className="rt-shell rt-employee"><p className="rt-kicker">SHLOKAM YOGA · STAFF</p><h1>Recording Tracker</h1><p>Sign in with the mobile number and access code the studio owner set for you.</p><form className="rt-card rt-form rt-credential-card" onSubmit={signIn}>
  <label>Mobile number<input type="tel" autoComplete="username" value={phone} onChange={e=>setPhone(e.target.value)} required /></label>
  <label>Access code<input type="password" autoComplete="current-password" inputMode="numeric" pattern="[0-9]{6,12}" maxLength={12} value={code} onChange={e=>setCode(e.target.value)} required /></label>
  <button type="submit" disabled={busy}>{busy?'Signing in…':'Sign in'}</button>
 </form>{error&&<p role="alert" className="rt-error">{error}</p>}</main>;
 const plays=new Map(data.plays.map(play=>[`${play.recording}:${play.slot}`,play]));
 const countBySlot=new Map(slots.map(([slot])=>[slot,0]));
 for(const recording of data.records)countBySlot.set(recording.source,(countBySlot.get(recording.source)??0)+1);
 const favorites=data.favorites??[];
 const batchOrder=[...slots].sort(([a],[b])=>Number(favorites.includes(b))-Number(favorites.includes(a)));
 const titles=new Map([...data.records,...(data.dayNames??[])].map(r=>[r.id,r.title]));
 const dayVideos=[...data.records,...(data.dayNames??[]).filter(r=>r.date===workDate)];
 const daily:DailyEntry[]=[
  ...(data.live??[]).map(l=>({...l,key:`live:${l.date}:${l.slot}`,kind:'live' as const})),
  ...data.plays.flatMap(p=>{const title=titles.get(p.recording);return title?[{...p,key:`play:${p.recording}:${p.slot}`,title,kind:'play' as const}]:[];})
 ];
 const calendarEntries=daily.map(a=>({...a,batch:label(a.slot as Slot)??a.slot}));
 const seen=new Set(plays.keys());
 const picks=data.picks??[];
 const dailySlots=slots.map(([id,time])=>({id,time}));
 const entriesByDate=new Map<string,DailyEntry[]>();
 for(const entry of daily){const list=entriesByDate.get(entry.date);if(list)list.push(entry);else entriesByDate.set(entry.date,[entry]);}
 const records=data.records.filter(r=>r.title.toLowerCase().includes(search.trim().toLowerCase())&&(view==='recordings'||!liveBatch||r.source===liveBatch));
 return <div className={'rt-shell'+(employee?' rt-employee':'')}>
  {employee?<p className="rt-kicker">SHLOKAM YOGA · STAFF</p>:null}
  {employee?<h1>Recording Tracker</h1>:null}
  <div className="rt-intro"><p>{employee?`Signed in as ${data.staffName??'Recording assistant'}. Manage recording names, live batches, and playback.`:'Type the recording names for a date, mark the live batches, and log what the remaining batches watched.'}</p>
  {loaded&&<dl className="rt-overview"><div><dt>Recordings</dt><dd>{data.records.length}</dd></div><div><dt>Playbacks logged</dt><dd>{data.plays.length}</dd></div>{<div><dt>Employee updates</dt><dd>{(data.activityCounts??[]).reduce((total,item)=>total+item.total,0)}</dd></div>}</dl>}</div>
  {employee&&<div className="rt-buttons"><button disabled={busy} className="rt-secondary" onClick={async()=>{setBusy(true);try{await call({action:'logout'},true);clearToken();setMessage('');setError('');}catch(e){setError(e instanceof Error?e.message:'Could not sign out.');}finally{setBusy(false);}}}>Sign out</button><details><summary>Add to Home Screen</summary><p>On iPhone, open in Safari and choose Share → Add to Home Screen. On Android, look for Install app or Add to Home screen in Chrome. If the installed app asks you to sign in, use your mobile number and code.</p></details></div>}
  {error&&<p className="rt-error" role="alert">{error}</p>}{loadError&&<p className="rt-error" role="alert">{loadError}</p>}{message&&<p className="rt-message" role="status">{message}</p>}
  {loaded&&<RecordingDaily date={workDate} onDate={setWorkDate} slots={dailySlots} entries={daily} picks={picks} videos={dayVideos} seen={seen} busy={busy} save={change}/>}
  {loaded&&<button type="button" className="rt-secondary rt-library-extra" aria-expanded={showLibrary} onClick={()=>setShowLibrary(!showLibrary)}>{showLibrary?'Hide recording library':'Recording library and activity'}</button>}
  {loaded&&showLibrary&&<div className="rt-add">
   <details className="rt-card"><summary>Add a recording</summary><form className="rt-form" onSubmit={e=>{e.preventDefault();void change({action:'add',title,source},'Recording saved.',v=>{setTitle('');setView('recordings');setSearch('');setExpanded(v.id??'');});}}>
    <label>Recording name<input required maxLength={100} placeholder="e.g. 6 AM • Day 1" value={title} onChange={e=>setTitle(e.target.value)}/></label>
    <label>Original live batch<select value={source} onChange={e=>setSource(e.target.value as Slot)}>{slots.map(([s,l])=><option key={s} value={s}>{l}</option>)}</select></label>
    <button disabled={busy}>Add recording</button></form>
   </details>
  </div>}
  {loading&&!loaded&&<p role="status">Loading recordings…</p>}
  {loaded&&showLibrary&&<>
   <section className="rt-library" aria-label="Recording library">
    <div className="rt-buttons rt-views" aria-label="Recording views">
     <button type="button" aria-pressed={view==='recordings'} className={view==='recordings'?'':'rt-secondary'} onClick={()=>{setView('recordings');setSearch('');}}>All recordings</button>
     <button type="button" aria-pressed={view==='batches'} className={view==='batches'?'':'rt-secondary'} onClick={()=>{setView('batches');setSearch('');}}>By live batch</button>
     {<button type="button" aria-pressed={view==='activity'} className={view==='activity'?'':'rt-secondary'} onClick={()=>setView('activity')}>Employee activity</button>}
    </div>
    {view==='batches'&&<section className="rt-card rt-batch-picker" aria-label="Original live batches">
     <p>Choose the batch where the class was originally taught. Counts show how many live classes you saved from each batch.</p>
     <div className="rt-batches">{batchOrder.map(([slot,time])=><div className="rt-batch-option" key={slot}>
      <button className={liveBatch===slot?'':'rt-secondary'} type="button" aria-pressed={liveBatch===slot} onClick={()=>{setLiveBatch(slot);setExpanded('');setSearch('');}}><strong>{time}</strong><small>{countBySlot.get(slot)??0} live {(countBySlot.get(slot)??0)===1?'recording':'recordings'}</small></button>
      {<button className="rt-secondary rt-star" type="button" title={favorites.includes(slot)?'Unpin batch':'Pin batch'} aria-label={`${favorites.includes(slot)?'Unpin':'Pin'} ${time}`} aria-pressed={favorites.includes(slot)} disabled={busy} onClick={()=>void change({action:'favorite',slot,enabled:!favorites.includes(slot)},favorites.includes(slot)?'Batch unpinned.':'Batch pinned to the top.')}>{favorites.includes(slot)?'★':'☆'}</button>}
     </div>)}</div>
    </section>}
    {view==='activity'&&<section className="rt-card rt-activity" aria-label="Employee activity">
     <h2>Employee activity</h2>
     {(data.activityCounts??[]).length===0?<p>Recording names, live batches, and playbacks logged by employees will appear here.</p>:<>
      <dl className="rt-overview">{[...new Set((data.activityCounts??[]).map(a=>a.actor))].map(actor=><div key={actor}><dt>{actor}</dt><dd>{(data.activityCounts??[]).filter(a=>a.actor===actor&&(a.kind==='add'||a.kind==='name')).reduce((n,a)=>n+a.total,0)} added · {(data.activityCounts??[]).find(a=>a.actor===actor&&a.kind==='play')?.total??0} marked as played · {(data.activityCounts??[]).find(a=>a.actor===actor&&a.kind==='live')?.total??0} live</dd></div>)}</dl>
      <h3>Recent updates</h3>
      <ul>{(data.activity??[]).map(a=><li key={a.id}><button type="button" className="rt-record-toggle" onClick={()=>{const named=data.dayNames?.find(r=>r.id===a.recording);if(named||a.kind==='name'||a.kind==='live'){setWorkDate(named?.date??a.date);document.querySelector('.rt-plan')?.scrollIntoView({block:'start'});}else{setView('recordings');setSearch('');setExpanded(a.recording);}}}><span><strong>{a.title}</strong><small>{a.actor} · {{add:'Added recording',name:'Added recording name',live:'Marked Live',play:'Marked as played'}[a.kind]}{label(a.slot)?' · '+label(a.slot):''}</small></span><span className="rt-pill">{displayDate(a.date)}</span></button></li>)}</ul>
     </>}
    </section>}
    {(view==='recordings'||(view==='batches'&&liveBatch))&&<>
     <label className="rt-search">Find a recording<input value={search} placeholder="Search by recording name" onChange={e=>setSearch(e.target.value)}/></label>
     <p className="rt-count">{view==='batches'&&liveBatch?`${label(liveBatch)} · `:''}{records.length} {records.length===1?'recording':'recordings'} · All times IST</p>
     {!records.length&&<p className="rt-card">{search.trim()?'No recordings match that name.':view==='batches'?'No live recordings saved for this batch yet.':'No recordings yet.'}</p>}
     {records.map(r=>{
      const playedCount=slots.filter(([slot])=>slot!==r.source&&plays.has(`${r.id}:${slot}`)).length;
      return <article className="rt-card rt-record" key={r.id}>
       <button className="rt-record-toggle" type="button" aria-expanded={expanded===r.id} onClick={()=>setExpanded(expanded===r.id?'':r.id)}>
        <span><strong>{r.title}</strong><small>Original live batch: {label(r.source)}</small></span><span className="rt-pill">{playedCount===7?'Seen by all 8':`${playedCount+1} of 8 seen`} <span aria-hidden="true">{expanded===r.id?'▴':'▾'}</span></span>
       </button>
       {expanded===r.id&&<div className="rt-history">
        {<div className="rt-edit">
         {editing?.id===r.id?<form className="rt-form" onSubmit={e=>{e.preventDefault();void change({action:'edit',...editing},'Recording updated.',()=>setEditing(null));}}>
          <label>Recording name<input maxLength={100} required value={editing.title} onChange={e=>setEditing({...editing,title:e.target.value})}/></label>
          <label>Original live batch<select value={editing.source} onChange={e=>setEditing({...editing,source:e.target.value as Slot})}>{slots.map(([s,l])=><option value={s} key={s}>{l}</option>)}</select></label>
          <div className="rt-buttons"><button type="submit" disabled={busy}>Save changes</button><button type="button" className="rt-secondary" onClick={()=>setEditing(null)}>Cancel</button></div>
         </form>:<div className="rt-buttons"><button className="rt-secondary" type="button" onClick={()=>{setEditing({id:r.id,title:r.title,source:r.source});setPendingDelete('');}}>Edit recording</button><button className="rt-secondary rt-danger" type="button" onClick={()=>setPendingDelete(r.id)}>Delete recording</button></div>}
         {pendingDelete===r.id&&<div className="rt-confirm"><p>Delete <strong>{r.title}</strong> and its playback history? This cannot be undone.</p><div className="rt-buttons"><button type="button" className="rt-danger-fill" disabled={busy} onClick={()=>void change({action:'delete',id:r.id},'Recording deleted.',()=>{setPendingDelete('');setExpanded('');})}>Delete permanently</button><button type="button" className="rt-secondary" onClick={()=>setPendingDelete('')}>Cancel</button></div></div>}
        </div>}
        <p className="rt-breakdown">1 live · {playedCount} played · {7-playedCount} not played</p>
        <ul aria-label={`Playback history for ${r.title}`}>{slots.map(([slot,time])=>{
         const live=r.source===slot,play=plays.get(`${r.id}:${slot}`);
         return <li key={slot}><div><strong>{time}</strong><div className="rt-row-status"><span className={'rt-status '+(live?'rt-live':play?'rt-played':'rt-new')}>{live?'Live':play?'Played':'Not played'}</span>{!live&&play&&<small>{displayDate(play.date)} · {play.actor}</small>}</div></div>
          {!live&&(!play?<button type="button" disabled={busy} aria-label={`Mark as played for ${time}`} onClick={()=>void change({action:'mark',id:r.id,slot},`Marked as played for ${time}.`)}>Mark as played</button>:<div className="rt-buttons rt-play-actions"><button className="rt-secondary" type="button" disabled={busy} aria-label={`Change playback batch from ${time}`} onClick={()=>setCorrecting({id:r.id,from:slot,to:''})}>Change batch</button><button className="rt-secondary" type="button" disabled={busy} aria-label={`Undo playback for ${time}`} onClick={()=>{if(window.confirm('Undo playback for '+time+'?'))void change({action:'undo',id:r.id,slot},'Playback mark removed.');}}>Undo</button></div>)}</li>;
        })}</ul>
        {correcting?.id===r.id&&<form className="rt-form rt-card rt-correction" onSubmit={e=>{e.preventDefault();if(correcting.to)void change({action:'correct-play',id:r.id,slot:correcting.from,to:correcting.to},'Playback batch corrected. Its date stayed the same.',()=>setCorrecting(null));}}>
         <label>Change playback from {label(correcting.from)} to<select value={correcting.to} required onChange={e=>setCorrecting({...correcting,to:e.target.value as Slot|''})}><option value="">Select the correct batch</option>{slots.filter(([s])=>s!==r.source&&!plays.has(`${r.id}:${s}`)).map(([s,l])=><option key={s} value={s}>{l}</option>)}</select></label>
         <div className="rt-buttons"><button disabled={busy||!correcting.to} type="submit">Save playback batch</button><button type="button" className="rt-secondary" onClick={()=>setCorrecting(null)}>Cancel</button></div>
        </form>}
       </div>}
      </article>;
     })}
    </>}
   </section>
  </>}
  {loaded&&<div className="rt-history-calendar" id="recording-calendar">
   <h2>Session calendar</h2>
   <p>Choose a date to see the live batches and where each recording was played.</p>
   <RecordingCalendar entries={calendarEntries} tones={date=>{const entries=entriesByDate.get(date)??[];if(!entries.length)return [];const assigned=dayColors(date,entries,picks);return [...new Set(entries.map(e=>dailyTone(e,assigned)))];}} renderDay={date=><><DailySummary date={date} entries={entriesByDate.get(date)??[]} picks={picks} slots={dailySlots}/>{date!==workDate&&<button type="button" className="rt-secondary" onClick={()=>{setWorkDate(date);document.querySelector('.rt-plan')?.scrollIntoView({block:'start'});}}>Open this date above</button>}</>}/>
  </div>}
  {!employee&&loaded&&<section className="rt-card rt-staff" aria-label="Employee access">
   <h2>Employee access</h2>
   <p>Use the same link for every employee. Only accounts you add below can sign in to the recordings area.</p>
   <div className="rt-staff-share"><label>Employee app link<input value={shareLink} readOnly onFocus={e=>e.currentTarget.select()}/></label><button className="rt-secondary" type="button" onClick={async()=>{try{await navigator.clipboard.writeText(shareLink);setCopied(true);}catch{setError('Select the app link and copy it manually.');}}}>{copied?'Link copied':'Copy app link'}</button></div>
   <details className="rt-staff-manage" open={!!staffEdit||undefined}>
    <summary>{staffEdit?'Reset employee code':'Add employee'}</summary>
    <form className="rt-form rt-staff-form" onSubmit={e=>{e.preventDefault();void change({action:'save-staff',name:staffName,phone,code},staffEdit?'Access code updated.':'Employee can now sign in.',()=>{setStaffName('');setPhone('');setCode('');setStaffEdit('');});}}>
     <label>Employee name<input required maxLength={80} value={staffName} onChange={e=>setStaffName(e.target.value)} autoComplete="off"/></label>
     <label>Mobile number<input required type="tel" maxLength={25} value={phone} onChange={e=>setPhone(e.target.value)} readOnly={!!staffEdit}/></label>
     <label>{staffEdit?'New access code':'Access code'}<input autoComplete="new-password" required type="password" inputMode="numeric" pattern="[0-9]{6,12}" maxLength={12} value={code} onChange={e=>setCode(e.target.value)}/><small>Choose 6 to 12 digits. Share this code separately with the employee.</small></label>
     <div className="rt-buttons"><button type="submit" disabled={busy}>{staffEdit?'Save new code':'Save employee'}</button>{staffEdit&&<button type="button" className="rt-secondary" onClick={()=>{setStaffEdit('');setStaffName('');setPhone('');setCode('');}}>Cancel</button>}</div>
    </form>
   </details>
   <div className="rt-staff-list">{(data.staff??[]).map(account=><article key={account.phone}>
    <div><strong>{account.name}</strong><small>{account.phone}</small><small>{account.lastLogin?'Last sign-in: '+new Date(account.lastLogin).toLocaleString('en-GB',{timeZone:'Asia/Kolkata',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})+' IST':'Has not signed in yet'}</small></div>
    {staffRevoke===account.phone?<div className="rt-confirm"><p>Remove recording access for {account.name}?</p><div className="rt-buttons"><button type="button" className="rt-danger-fill" disabled={busy} onClick={()=>void change({action:'revoke-staff',phone:account.phone},'Employee access removed.',()=>setStaffRevoke(''))}>Remove access</button><button type="button" className="rt-secondary" onClick={()=>setStaffRevoke('')}>Cancel</button></div></div>:<div className="rt-buttons"><button className="rt-secondary" type="button" onClick={()=>{setStaffEdit(account.phone);setStaffName(account.name);setPhone(account.phone);setCode('');}}>Reset code</button><button className="rt-secondary rt-danger" type="button" onClick={()=>setStaffRevoke(account.phone)}>Remove access</button></div>}
   </article>)}</div>
  </section>}
 </div>;
}
