// Protected by the owner-private Site boundary; the public proxy holds its service credential.
import {z} from 'zod';
import {studentOperation} from '../../../lib/student-access';
import {errorResponse,StaffError} from '../../../lib/staff-accounts';
import {requirePrivateStudioService} from '../../../lib/private-service';
export async function POST(req:Request){const denied=requirePrivateStudioService(req);if(denied)return denied;try{const raw=await req.text();if(raw.length>1600000)throw new StaffError('Request too large.',413);const p=z.object({op:z.enum(['login','logout','me','redeem','join','attendance','diets','diet-download','nutrition']),session:z.string().max(100).default(''),clientHash:z.string().regex(/^[a-f0-9]{64}$/),data:z.unknown().optional()}).parse(JSON.parse(raw));const result=await studentOperation(p.op,p.session,p.data,p.clientHash);return result instanceof Response?result:Response.json(result,{headers:{'Cache-Control':'private, no-store'}})}catch(e){return errorResponse(e)}}
