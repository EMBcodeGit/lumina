import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handleLogin, handleLogout, isAuthenticated } from "./_auth";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === "POST") {
    const action = req.query.action as string;
    if (action === "logout") return handleLogout(req, res);
    return handleLogin(req, res);
  }

  if (req.method === "GET") {
    return res.json({ authenticated: isAuthenticated(req) });
  }

  res.status(405).json({ error: "Method not allowed" });
}
