'use client';
import {ArrowRight,Clock,Layers,Users} from 'lucide-react';
import type {Studio} from '../../lib/staff/model';
export default function BatchPicker({state,onSelect}:{state:Studio,onSelect:(id:string)=>void}){return <div className="batch-picker">{state.batches.map(b=><button key={b.id} className="batch-pick-card" onClick={()=>onSelect(b.id)}><span className="batch-pick-icon"><Layers size={23}/></span><h2>{b.name}</h2><p><Clock size={15}/>{b.time||'Timing not set'}</p><div><span><Users size={15}/>{state.students.filter(s=>s.batchId===b.id).length} students</span><ArrowRight size={18}/></div></button>)}{!state.batches.length&&<div className="simple-empty"><h3>No batches yet</h3><p>Create a batch to start adding students.</p></div>}</div>}
