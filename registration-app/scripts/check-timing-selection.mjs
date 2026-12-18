import assert from 'node:assert/strict';
import {normalizeTiming,timingBatch,registrationSelection} from '../lib/catalog.ts';
const times=['5:00 AM – 6:00 AM IST','6:00 AM – 7:00 AM IST','7:00 AM – 8:00 AM IST','8:30 AM – 9:30 AM IST','10:00 AM – 11:00 AM IST','5:00 PM – 6:00 PM IST','6:00 PM – 7:00 PM IST','7:00 PM – 8:00 PM IST','7:30 PM – 8:00 PM IST'];
const c={batches:times.map((time,i)=>({id:String(i),time})),plans:[{id:'month',prices:Object.fromEntries(times.map((_,i)=>[String(i),{enabled:true}]))}]};
for(const b of c.batches){assert.equal(timingBatch(c,b.time),b.id);assert.equal(timingBatch(c,b.time.replaceAll(' ','').replace('IST','')),b.id);}
for(const v of ['10:00-11:00AM','10–11 AM','10:00 AM to 11:00 AM IST','10:00-11:00'])assert.equal(timingBatch(c,v),'4');
assert.equal(timingBatch(c,new URL('https://register.shlokamyoga.com/?timing=10%3A00-11%3A00AM').searchParams.get('timing')),'4');
assert.equal(timingBatch(c,'05:00-06:00PM'),'5');assert.equal(timingBatch(c,'17:00-18:00'),'5');
for(const v of [null,'','garbage','25:00-26:00','10:99-11:00AM','00:00-01:00AM','13:00-14:00PM','11:00-10:00AM','10:00-11:00PM'])assert.equal(timingBatch(c,v),'');
assert.equal(normalizeTiming('11:00 AM – 12:00 PM'),'660-720');
const initial=registrationSelection(c,timingBatch(c,'10:00-11:00AM'),'');assert.equal(initial.batch,'4');assert.deepEqual(registrationSelection(c,initial.batch,initial.plan),initial);
assert.equal(registrationSelection(c,timingBatch(c,'invalid'),'').batch,'0');
assert.equal(timingBatch({...c,batches:c.batches.filter(b=>b.id!=='4')},'10:00-11:00AM'),'');
assert.equal(timingBatch({...c,plans:[{id:'month',prices:{'4':{enabled:false}}}]},'10:00-11:00AM'),'');
console.log('Timing selection passed: all AM/PM slots, exact URL, normalization, future slots, invalid/unavailable fallback, refresh retention.');
