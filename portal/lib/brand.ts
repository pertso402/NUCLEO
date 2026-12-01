import "server-only";
import { cookies } from "next/headers";
import { getClient, getClientBySlug, type ClientRow } from "./db";
import { readSession } from "./session";

/**
 * Qual negócio mostrar como "marca" do portal: o da sessão; sem sessão, o do link (`?c=slug`)
 * ou o último que entrou neste aparelho (cookie `arte_cliente`, só o slug — não é dado sensível).
 */
export const CLIENT_COOKIE = "arte_cliente";

export async function currentClient(slugFromUrl?: string | null): Promise<ClientRow | null> {
  try {
    const s = await readSession();
    if (s) return await getClient(s.clientId);
    const slug = slugFromUrl || (await cookies()).get(CLIENT_COOKIE)?.value;
    return slug ? await getClientBySlug(slug) : null;
  } catch {
    return null; // banco fora: login genérico continua funcionando
  }
}
