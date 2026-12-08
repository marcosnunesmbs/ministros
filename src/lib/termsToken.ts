import "server-only";
import { SignJWT, jwtVerify } from "jose";

// Link do e-mail de atualização dos termos: identifica a conta e a versão sem exigir login.
// Assinado com AUTH_SECRET e com finalidade própria, para não servir como token de sessão.

const AUDIENCE = "terms-update";
const MAX_AGE_DAYS = 60;

function secret(): Uint8Array {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET precisa estar definida e ter pelo menos 32 caracteres.");
  return new TextEncoder().encode(s);
}

export async function signTermsToken(userId: string, version: string): Promise<string> {
  return new SignJWT({ ver: version })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_DAYS}d`)
    .sign(secret());
}

export async function verifyTermsToken(token: string | undefined): Promise<{ userId: string; version: string } | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"], audience: AUDIENCE });
    if (typeof payload.sub !== "string" || typeof payload.ver !== "string") return null;
    return { userId: payload.sub, version: payload.ver };
  } catch {
    return null;
  }
}
