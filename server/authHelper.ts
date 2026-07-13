import crypto from "crypto";

const JWT_SECRET = process.env.GEMINI_API_KEY || "en2h-nestjs-assignment-secure-salt-key-2026";
const ACCESS_TOKEN_EXPIRY = 15 * 60 * 1000; // 15 minutes
const REFRESH_TOKEN_EXPIRY = 7 * 24 * 60 * 60 * 1000; // 7 days

// Simple robust SHA256 password hashing using native crypto
export function hashPassword(password: string): string {
  return crypto.createHmac("sha256", JWT_SECRET).update(password).digest("hex");
}

export interface TokenPayload {
  userId: string;
  email: string;
  type: "access" | "refresh";
  exp: number;
}

// Generate base64Url encoding
function base64UrlEncode(str: string): string {
  return Buffer.from(str)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

// Decode base64Url
function base64UrlDecode(str: string): string {
  let base64 = str.replace(/-/g, "+").replace(/_/g, "/");
  while (base64.length % 4) {
    base64 += "=";
  }
  return Buffer.from(base64, "base64").toString("utf8");
}

// Sign a JWT token using HMAC-SHA256
export function signToken(payload: Omit<TokenPayload, "exp" | "type">, type: "access" | "refresh"): string {
  const expiryDuration = type === "access" ? ACCESS_TOKEN_EXPIRY : REFRESH_TOKEN_EXPIRY;
  const exp = Date.now() + expiryDuration;

  const header = { alg: "HS256", typ: "JWT" };
  const fullPayload: TokenPayload = {
    ...payload,
    type,
    exp,
  };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(fullPayload));

  const signature = crypto
    .createHmac("sha256", JWT_SECRET)
    .update(`${encodedHeader}.${encodedPayload}`)
    .digest("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");

  return `${encodedHeader}.${encodedPayload}.${signature}`;
}

// Verify a JWT token
export function verifyToken(token: string): TokenPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    const [header, payload, signature] = parts;

    // Verify signature
    const expectedSignature = crypto
      .createHmac("sha256", JWT_SECRET)
      .update(`${header}.${payload}`)
      .digest("base64")
      .replace(/=/g, "")
      .replace(/\+/g, "-")
      .replace(/\//g, "_");

    if (signature !== expectedSignature) {
      return null;
    }

    const decodedPayload = JSON.parse(base64UrlDecode(payload)) as TokenPayload;

    // Check expiration
    if (Date.now() > decodedPayload.exp) {
      return null; // Expired
    }

    return decodedPayload;
  } catch (e) {
    return null;
  }
}
