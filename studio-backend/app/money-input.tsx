'use client';
import {useEffect,useState,type InputHTMLAttributes} from 'react';
export default function MoneyInput({value,onChange,...props}:Omit<InputHTMLAttributes<HTMLInputElement>,'value'|'onChange'|'type'>&{value:number,onChange:(n:number)=>void}){
 const [text,setText]=useState(value?String(value):''),[focused,setFocused]=useState(false);
 useEffect(()=>{if(!focused)setText(value?String(value):'')},[value,focused]);
 return <input {...props} type="number" inputMode="decimal" placeholder="0" value={text} onFocus={e=>{setFocused(true);if(Number(e.currentTarget.value)===0)e.currentTarget.select()}} onBlur={()=>setFocused(false)} onChange={e=>{setText(e.target.value);onChange(Number(e.target.value))}}/>;
}
