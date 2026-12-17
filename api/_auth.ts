import type { VercelRequest, VercelResponse } from "@vercel/node";
import { createHmac } from "crypto";

const PASSWORD = process.env.AUTH_PASSWORD || "";
const COOKIE_NAME = "lumina_session";
const TOKEN_TTL_DAYS = 30;

function makeToken(password: string): string {
  const expires = Date.now() + TOKEN_TTL_DAYS * 86400_000;
  const payload = `lumina:${expires}`;
  const sig = createHmac("sha256", password).update(payload).digest("hex").slice(0, 32);
  return `${payload}:${sig}`;
}

function verifyToken(token: string, password: string): boolean {
  const parts = token.split(":");
  if (parts.length !== 3) return false;
  const [prefix, expiresStr, sig] = parts;
  const expires = Number(expiresStr);
  if (isNaN(expires) || Date.now() > expires) return false;
  const payload = `${prefix}:${expiresStr}`;
  const expected = createHmac("sha256", password).update(payload).digest("hex").slice(0, 32);
  return sig === expected;
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  for (const pair of cookieHeader.split(";")) {
    const [k, ...v] = pair.trim().split("=");
    if (k) cookies[k.trim()] = v.join("=").trim();
  }
  return cookies;
}

export function isAuthenticated(req: VercelRequest): boolean {
  if (!PASSWORD) return true;
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[COOKIE_NAME];
  if (!token) return false;
  return verifyToken(token, PASSWORD);
}

export function handleLogin(req: VercelRequest, res: VercelResponse): void {
  if (!PASSWORD) {
    res.json({ ok: true, message: "No password configured" });
    return;
  }

  const { password } = req.body || {};
  if (password !== PASSWORD) {
    res.status(401).json({ ok: false, message: "Wrong password" });
    return;
  }

  const token = makeToken(PASSWORD);
  res.setHeader("Set-Cookie", `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=${TOKEN_TTL_DAYS * 86400}`);
  res.json({ ok: true });
}

export function handleLogout(_req: VercelRequest, res: VercelResponse): void {
  res.setHeader("Set-Cookie", `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=0`);
  res.json({ ok: true });
}

export function requireAuth(req: VercelRequest, res: VercelResponse): boolean {
  if (isAuthenticated(req)) return true;
  res.status(401).json({ error: "Unauthorized" });
  return false;
}
