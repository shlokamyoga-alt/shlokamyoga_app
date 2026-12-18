import {canonicalState} from '../../../lib/registrations';
export async function GET(){const state=await canonicalState();return Response.json({policies:state.settings.policies},{headers:{'Cache-Control':'no-store'}});}
