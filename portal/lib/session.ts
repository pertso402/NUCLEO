import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { jwtVerify, SignJWT } from "jose";

/**
 * Sessão do portal: cookie httpOnly com JWT assinado (HS256, PORTAL_SESSION_SECRET), 30 dias.
 * Guarda só ids. A cada página o login é conferido no banco (desativado = sai na hora).
 */
const COOKIE = "arte_sessao";
const MAX_AGE = 60 * 60 * 24 * 30;

export interface Session {
  loginId: string;
  clientId: string;
  /** Precisa trocar a senha provisória antes de ver o resto. */
  mustChange: boolean;
}

function secret(): Uint8Array {
  const s = process.env.PORTAL_SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("PORTAL_SESSION_SECRET ausente ou curto");
  return new TextEncoder().encode(s);
}

export async function createSession(s: Session): Promise<void> {
  const token = await new SignJWT({ c: s.clientId, m: s.mustChange })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(s.loginId)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function readSession(): Promise<Session | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (typeof payload.sub !== "string" || typeof payload.c !== "string") return null;
    return { loginId: payload.sub, clientId: payload.c, mustChange: payload.m === true };
  } catch {
    return null;
  }
}

export async function clearSession(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

/** Página protegida: sem sessão vai pro login; senha provisória vai pra troca. */
export async function requireSession(opts: { allowMustChange?: boolean } = {}): Promise<Session> {
  const s = await readSession();
  if (!s) redirect("/login");
  if (s.mustChange && !opts.allowMustChange) redirect("/trocar-senha");
  return s;
}
