import crypto from "node:crypto";

const API = "https://api.line.me/v2/bot";

function envToken(): string {
  return process.env.LINE_CHANNEL_ACCESS_TOKEN ?? "";
}
function envSecret(): string {
  return process.env.LINE_CHANNEL_SECRET ?? "";
}

export function verifySignature(
  rawBody: string,
  signature: string | null,
): boolean {
  const secret = envSecret();
  if (!signature || !secret) return false;
  const hmac = crypto.createHmac("sha256", secret).update(rawBody).digest("base64");
  try {
    return crypto.timingSafeEqual(Buffer.from(hmac), Buffer.from(signature));
  } catch {
    return false;
  }
}

async function lineFetch(path: string, body: unknown): Promise<Response> {
  const token = envToken();
  if (!token) throw new Error("LINE_CHANNEL_ACCESS_TOKEN not configured");
  const res = await fetch(`${API}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`LINE ${path} ${res.status}: ${text}`);
  }
  return res;
}

// LINE messages can be any shape — typed loosely on purpose.
type LineMessage = Record<string, unknown>;

export function replyMessage(
  replyToken: string,
  messages: LineMessage[],
): Promise<Response> {
  return lineFetch("/message/reply", { replyToken, messages });
}

export function pushMessage(
  to: string,
  messages: LineMessage[],
): Promise<Response> {
  return lineFetch("/message/push", { to, messages });
}

export async function getProfile(
  userId: string,
): Promise<{
  userId: string;
  displayName: string;
  pictureUrl?: string;
  statusMessage?: string;
} | null> {
  const token = envToken();
  if (!token) return null;
  const res = await fetch(`${API}/profile/${userId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  return await res.json();
}
