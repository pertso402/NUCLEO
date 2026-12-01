import "server-only";
import { getClient, type ClientRow } from "./db";
import { readSession } from "./session";

/**
 * Qual negócio mostrar como marca: só o da sessão. Sem sessão (login), nada de nome de cliente —
 * a tela de entrada é neutra e não revela quem são os clientes.
 */
export async function currentClient(): Promise<ClientRow | null> {
  try {
    const s = await readSession();
    return s ? await getClient(s.clientId) : null;
  } catch {
    return null;
  }
}
