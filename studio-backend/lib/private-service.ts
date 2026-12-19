import { privateServiceAuthorized } from "./hostinger-auth";

export function requirePrivateStudioService(request: Request): Response | null {
  if (privateServiceAuthorized(request)) return null;
  return Response.json({ error: "Access denied." }, { status: 403 });
}
