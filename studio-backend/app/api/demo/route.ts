import { requirePrivateStudioService } from "../../../lib/private-service";
export async function POST(request:Request){const denied=requirePrivateStudioService(request);if(denied)return denied;return Response.json({error:'This feature has been removed. Use the registration and membership flow.'},{status:410,headers:{'Cache-Control':'no-store'}})}
