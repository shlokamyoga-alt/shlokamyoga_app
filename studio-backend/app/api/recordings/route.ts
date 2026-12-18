import {initRecordingStaff,recordingStaffLogin} from '../../../lib/recording-staff';
import {getChatGPTUser} from '../../chatgpt-auth';
import {authenticated,errorResponse,StaffError,workspace} from '../../../lib/staff-accounts';
import {readRecordingRequest,recordingAction,recordingReply} from '../../../lib/recordings';
export async function POST(req:Request){
 try{
  const origin=req.headers.get('origin'), w=await workspace();
  if(origin===new URL(req.url).origin){
   const u=await getChatGPTUser();
   if(u?.userId!==w.owner)throw new StaffError('Only the studio owner can manage recordings.',403);
   return recordingReply(await recordingAction(w.owner,await readRecordingRequest(req),{role:'owner'}));
  }
  const body=await readRecordingRequest(req);
  if(body?.mode==='employee-login'){await initRecordingStaff();return recordingReply(await recordingStaffLogin(w.owner,body.data,body.client));}
  if(body?.mode==='employee')return recordingReply(await recordingAction(w.owner,body.data,{role:'employee',token:typeof body.token==='string'?body.token:''}));
  if(body?.mode!=='studio')throw new StaffError('Access denied.',403);
  const u=await authenticated(typeof body.session==='string'?body.session:'');
  if(u.owner!==w.owner||u.role!=='owner')throw new StaffError('Only the studio owner can manage recordings.',403);
  return recordingReply(await recordingAction(w.owner,body.data,{role:'owner'}));
 }catch(e){return errorResponse(e)}
}
