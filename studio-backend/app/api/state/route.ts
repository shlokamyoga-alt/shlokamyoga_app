import {saveWorkspace} from '../../../lib/save-workspace';
import {errorResponse,StaffError,workspace} from '../../../lib/staff-accounts';
import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '../../chatgpt-auth';
import {emptyState,stateSchema,normalizeStudio} from '../../../lib/model';
import {syncReceipts} from '../../../lib/receipts';
import {withRegistrations} from '../../../lib/registrations';
import {requestOriginIsTrusted} from '../../../lib/request-origin';
export async function GET(){const u=await getChatGPTUser();if(!u)return Response.json({error:'Sign in to continue'},{status:401});const hostinger=env as Cloudflare.Env&{HOSTINGER_RUNTIME?:string};const row=hostinger.HOSTINGER_RUNTIME==='1'?await workspace():await env.DB!.prepare('SELECT data,version FROM workspaces WHERE owner=?').bind(u.userId).first<{data:string,version:number}>();return Response.json({state:await withRegistrations(normalizeStudio(row?JSON.parse(row.data):emptyState)),version:row?.version??0},{headers:{'Cache-Control':'no-store'}});}
export async function PUT(req:Request){try{const u=await getChatGPTUser();if(!u)throw new StaffError('Sign in to continue.',401);if(!requestOriginIsTrusted(req))throw new StaffError('Invalid origin.',403);const raw=await req.text();if(raw.length>1800000)throw new StaffError('Data limit reached; export your records.',413);return Response.json(await saveWorkspace(u.userId,JSON.parse(raw)),{headers:{'Cache-Control':'no-store'}})}catch(e){return errorResponse(e)}}
