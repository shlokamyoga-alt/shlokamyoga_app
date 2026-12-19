import { env } from "cloudflare:workers";

type Settings = Record<string, string | undefined>;

class HostingerAuthError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export type HostingerUser = {
  userId: string;
  email: string;
  displayName: string;
  fullName: string | null;
};

function settings(): Settings {
  return env as unknown as Settings;
}

function enabled(): boolean {
  return settings().HOSTINGER_RUNTIME === "1";
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function signature(payload: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signed = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payload),
  );
  return bytesToHex(new Uint8Array(signed));
}

function constantTimeEqual(left: string, right: string): boolean {
  let difference = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    difference |= (left.charCodeAt(index) || 0) ^ (right.charCodeAt(index) || 0);
  }
  return difference === 0;
}

function cookieValue(cookieHeader: string | null): string | null {
  const cookie = cookieHeader
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("hostinger_owner="));
  return cookie ? cookie.slice("hostinger_owner=".length) : null;
}

export async function hostingerUser(
  cookieHeader: string | null,
): Promise<HostingerUser | null> {
  if (!enabled()) return null;
  const config = settings();
  const ownerId = config.HOSTINGER_OWNER_ID;
  const email = config.HOSTINGER_OWNER_EMAIL;
  const secret = config.HOSTINGER_SESSION_SECRET;
  if (!ownerId || !email || !secret || secret.length < 32) return null;

  const cookie = cookieValue(cookieHeader);
  const [expires, providedSignature, extra] = cookie?.split(".") ?? [];
  if (!expires || !providedSignature || extra || !/^\d+$/.test(expires)) {
    return null;
  }
  const expiry = Number(expires);
  if (!Number.isSafeInteger(expiry) || expiry <= Date.now()) return null;
  const expected = await signature(`${ownerId}|${email}|${expiry}`, secret);
  if (!constantTimeEqual(providedSignature, expected)) return null;

  return {
    userId: ownerId,
    email,
    displayName: config.HOSTINGER_OWNER_NAME || email,
    fullName: config.HOSTINGER_OWNER_NAME || null,
  };
}

export async function authenticateHostingerOwner(
  email: string,
  password: string,
): Promise<{ cookie: string; user: HostingerUser }> {
  if (!enabled()) throw new Error("Hostinger authentication is not enabled.");
  const config = settings();
  const ownerId = config.HOSTINGER_OWNER_ID;
  const expectedEmail = config.HOSTINGER_OWNER_EMAIL;
  const expectedPassword = config.HOSTINGER_OWNER_PASSWORD;
  const secret = config.HOSTINGER_SESSION_SECRET;
  if (
    !ownerId ||
    !expectedEmail ||
    !expectedPassword ||
    !secret ||
    secret.length < 32 ||
    expectedPassword.length < 12
  ) {
    throw new HostingerAuthError(
      "Hostinger owner authentication is not fully configured.",
      503,
    );
  }
  const emailKey = bytesToHex(
    new Uint8Array(
      await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(email.trim().toLowerCase()),
      ),
    ),
  );
  const bucket = Math.floor(Date.now() / 900000);
  const limit = await env.DB!.prepare(
    "INSERT INTO staff_limits(id,hits,bucket) VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET hits=CASE WHEN bucket=excluded.bucket THEN hits+1 ELSE 1 END,bucket=excluded.bucket RETURNING hits",
  ).bind(`hostinger-owner:${emailKey}`, bucket).first<{ hits: number }>();
  if (!limit || limit.hits > 8) {
    throw new HostingerAuthError(
      "Too many sign-in attempts. Try again in 15 minutes.",
      429,
    );
  }
  if (
    !constantTimeEqual(email.trim().toLowerCase(), expectedEmail.toLowerCase()) ||
    !constantTimeEqual(password, expectedPassword)
  ) {
    throw new HostingerAuthError("Email or password is incorrect.", 401);
  }

  const expiry = Date.now() + 12 * 60 * 60 * 1000;
  const signed = await signature(`${ownerId}|${expectedEmail}|${expiry}`, secret);
  const user: HostingerUser = {
    userId: ownerId,
    email: expectedEmail,
    displayName: config.HOSTINGER_OWNER_NAME || expectedEmail,
    fullName: config.HOSTINGER_OWNER_NAME || null,
  };
  return {
    cookie: `hostinger_owner=${expiry}.${signed}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=43200`,
    user,
  };
}

export function hostingerLogoutCookie(): string {
  return "hostinger_owner=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0";
}

export function hostingerEnabled(): boolean {
  return enabled();
}

export function privateServiceAuthorized(request: Request): boolean {
  if (!enabled()) return true;
  const expected = settings().PRIVATE_STUDIO_AUTH;
  if (!expected || expected.length < 32) return false;
  const authorization =
    request.headers.get("authorization") ??
    request.headers.get("oai-sites-authorization") ??
    "";
  const prefix = "Bearer ";
  if (!authorization.startsWith(prefix)) return false;
  return constantTimeEqual(authorization.slice(prefix.length), expected);
}
