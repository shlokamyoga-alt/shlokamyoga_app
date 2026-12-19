import {canonicalState} from '../../../lib/registrations';
import {requirePrivateStudioService} from '../../../lib/private-service';
export async function GET(request:Request){const denied=requirePrivateStudioService(request);if(denied)return denied;const state=await canonicalState();return Response.json({policies:state.settings.policies},{headers:{'Cache-Control':'no-store'}});}
