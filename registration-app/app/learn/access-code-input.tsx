'use client';
import {useId,useState} from 'react';
import {Eye,EyeOff} from 'lucide-react';
export default function AccessCodeInput({label='6-digit access code',error,onEdit}:{label?:string,error?:string,onEdit?:()=>void}){
 const id=useId(),[visible,setVisible]=useState(true),[value,setValue]=useState('');
 return <label htmlFor={id}>{label}<span className="learn-code-input"><input id={id} name="code" className="learn-pin" type={visible?'text':'password'} value={value} onChange={e=>{setValue(e.target.value.replace(/\D/g,'').slice(0,6));onEdit?.()}} inputMode="numeric" pattern="[0-9]{6}" minLength={6} maxLength={6} required autoComplete="one-time-code" autoCapitalize="none" spellCheck={false} aria-invalid={!!error} aria-describedby={error?id+'-error':undefined} placeholder="6-digit code"/><button type="button" className="learn-code-eye" aria-label={visible?'Hide access code':'Show access code'} aria-controls={id} aria-pressed={visible} onClick={()=>setVisible(v=>!v)}>{visible?<EyeOff size={21}/>:<Eye size={21}/>}</button></span>{error&&<small id={id+'-error'} className="field-error" role="alert">{error}</small>}</label>;
}
