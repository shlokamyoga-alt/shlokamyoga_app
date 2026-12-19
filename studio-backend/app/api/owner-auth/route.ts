import {
  authenticateHostingerOwner,
  hostingerEnabled,
  hostingerLogoutCookie,
} from "../../../lib/hostinger-auth";
import { requestOriginIsTrusted } from "../../../lib/request-origin";

export async function POST(request: Request) {
  if (!hostingerEnabled()) return Response.json({ error: "Not found." }, { status: 404 });
  if (!requestOriginIsTrusted(request)) {
    return Response.json({ error: "Invalid origin." }, { status: 403 });
  }
  const text = await request.text();
  if (text.length > 2000) {
    return Response.json({ error: "Request too large." }, { status: 413 });
  }

  let body: { email?: unknown; password?: unknown };
  try {
    body = JSON.parse(text) as { email?: unknown; password?: unknown };
  } catch (error) {
    if (error instanceof SyntaxError) {
      return Response.json({ error: "Invalid request." }, { status: 400 });
    }
    throw error;
  }
  if (typeof body.email !== "string" || typeof body.password !== "string") {
    return Response.json(
      { error: "Enter your email and password." },
      { status: 400 },
    );
  }

  try {
    const result = await authenticateHostingerOwner(body.email, body.password);
    return Response.json(
      { user: result.user },
      {
        headers: {
          "Cache-Control": "no-store",
          "Set-Cookie": result.cookie,
        },
      },
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not sign in.";
    const status =
      typeof error === "object" &&
      error !== null &&
      "status" in error &&
      typeof error.status === "number"
        ? error.status
        : 503;
    return Response.json(
      {
        error:
          status === 401 || status === 429
            ? message
            : "Owner sign-in is not configured.",
      },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function DELETE(request: Request) {
  if (!hostingerEnabled()) return Response.json({ error: "Not found." }, { status: 404 });
  if (!requestOriginIsTrusted(request)) {
    return Response.json({ error: "Invalid origin." }, { status: 403 });
  }
  return Response.json(
    { ok: true },
    {
      headers: {
        "Cache-Control": "no-store",
        "Set-Cookie": hostingerLogoutCookie(),
      },
    },
  );
}
