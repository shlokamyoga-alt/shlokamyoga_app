import {studioRequest} from '../../../lib/bridge';
export async function GET(){try{const r=await studioRequest('/api/policies');if(!r.ok)throw Error();return Response.json(await r.json(),{headers:{'Cache-Control':'no-store'}})}catch{return Response.json({error:'Policies are temporarily unavailable. Please contact Shlokam Yoga.'},{status:503})}}
