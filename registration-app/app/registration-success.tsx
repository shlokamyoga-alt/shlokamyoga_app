 'use client';
import {useEffect,useState,type CSSProperties} from 'react';
import {CheckCircle2,X} from 'lucide-react';
export default function RegistrationSuccess(){
 const [visible,setVisible]=useState(true);
 useEffect(()=>{const t=setTimeout(()=>setVisible(false),3000);return()=>clearTimeout(t)},[]);
 if(!visible)return null;
 return <div className="registration-celebration"><div className="success-confetti" aria-hidden="true">{Array.from({length:24},(_,i)=><i key={i} style={{'--x':((i*43)%100)+'vw','--delay':(i%6)*0.06+'s','--turn':(i%2?-1:1)*280+'deg',background:['#225d43','#c5a254','#83b07d','#e5c97e'][i%4]} as CSSProperties}/>)}</div><div className="registration-success-toast" role="status" aria-live="polite"><CheckCircle2 size={30}/><div><strong>Registration successful!</strong><span>Your details are saved. Payment is the next step.</span></div><button type="button" aria-label="Dismiss registration confirmation" onClick={()=>setVisible(false)}><X size={18}/></button></div></div>
}
