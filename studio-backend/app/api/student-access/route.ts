import {getChatGPTUser} from '../../chatgpt-auth';
import {workspace,errorResponse,StaffError} from '../../../lib/staff-accounts';
import {listStudentAccess,manageStudentAccess} from '../../../lib/student-access';
import {requestOriginIsTrusted} from '../../../lib/request-origin';
async function owner(){const u=await getChatGPTUser();if(!u)throw new StaffError('Please sign in.',401);const w=await workspace();if(w.owner!==u.userId)throw new StaffError('Owner access required.',403);return u.userId;}
export async function GET(){try{return Response.json(await listStudentAccess(await owner()),{headers:{'Cache-Control':'private, no-store'}})}catch(e){return errorResponse(e)}}
export async function POST(req:Request){try{const id=await owner();if(!requestOriginIsTrusted(req))throw new StaffError('Invalid origin.',403);const raw=await req.text();if(raw.length>5000)throw new StaffError('Request too large.',413);return Response.json(await manageStudentAccess(id,id,'owner',JSON.parse(raw)),{headers:{'Cache-Control':'private, no-store'}})}catch(e){return errorResponse(e)}}
