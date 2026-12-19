import { env } from "cloudflare:workers";

type OriginSettings = {
  HOSTINGER_PUBLIC_ORIGINS?: string;
  HOSTINGER_RUNTIME?: string;
};

function canonicalOrigin(value: string): string | null {
  try {
    const url = new URL(value);
    if (
      url.origin !== value ||
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash ||
      (url.protocol === "http:" &&
        !["localhost", "127.0.0.1"].includes(url.hostname))
    ) {
      return null;
    }
    return url.origin;
  } catch {
    return null;
  }
}

export function requestOriginIsTrusted(
  request: Request,
  allowMissing = false,
): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return allowMissing;

  const requestOrigin = canonicalOrigin(origin);
  if (!requestOrigin) return false;

  const settings = env as unknown as OriginSettings;
  const configuredOrigins = settings.HOSTINGER_PUBLIC_ORIGINS
    ?.split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  if (configuredOrigins?.length) {
    return configuredOrigins.some(
      (value) => canonicalOrigin(value) === requestOrigin,
    );
  }

  if (settings.HOSTINGER_RUNTIME === "1") return false;
  return canonicalOrigin(new URL(request.url).origin) === requestOrigin;
}
