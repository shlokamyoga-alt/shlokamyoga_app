// Unlock audio in the submit gesture; play only after the server confirms saving.
export function prepareSuccessSound(enabled:boolean){
 let context:AudioContext|undefined;
 if(enabled&&typeof window!=='undefined')try{context=new AudioContext();void context.resume().catch(()=>{})}catch{}
 const dispose=()=>{if(context&&context.state!=='closed')void context.close().catch(()=>{})};
 return {dispose,play(){if(!context)return;try{if(context.state!=='running'){dispose();return}const t=context.currentTime;[659.25,830.61,987.77].forEach((frequency,i)=>{const o=context!.createOscillator(),g=context!.createGain();o.type='sine';o.frequency.value=frequency;g.gain.setValueAtTime(0,t+i*.09);g.gain.linearRampToValueAtTime(.045,t+i*.09+.015);g.gain.exponentialRampToValueAtTime(.0001,t+i*.09+.22);o.connect(g);g.connect(context!.destination);o.start(t+i*.09);o.stop(t+i*.09+.24);if(i===2)o.onended=dispose})}catch{dispose()}}};
}
