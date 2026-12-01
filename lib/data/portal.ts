import "server-only";
import { createClient } from "@/lib/supabase/server";

/** Portal do Cliente (Fase C) visto pelo NÚCLEO: clientes, logins (sem o hash) e recados. Sessão do Peter (RLS). */

export type PortalModule = "tarefas" | "resultados";

export interface PortalClient {
  id: string;
  name: string;
  slug: string;
  modules: PortalModule[];
  erp_source: string | null;
  brand_color: string | null;
  logo_url: string | null;
  active: boolean;
}

export interface PortalLogin {
  id: string;
  client_id: string;
  username: string;
  display_name: string | null;
  must_change_password: boolean;
  locked_until: string | null;
  last_seen_at: string | null;
  active: boolean;
}

export interface PortalUpdate {
  id: string;
  client_id: string;
  project_id: string | null;
  body: string;
  link_url: string | null;
  created_at: string;
}

export interface ProjectPortal {
  /** Cliente que acompanha este projeto (o primeiro, se houver mais de um). */
  client: PortalClient | null;
  /** Todos os clientes (para ligar um que já existe). */
  clients: PortalClient[];
  logins: PortalLogin[];
  updates: PortalUpdate[];
}

const CLIENT_COLS = "id, name, slug, modules, erp_source, brand_color, logo_url, active";
// sem password_hash: o NÚCLEO não tem permissão de ler (SELECT por coluna)
const LOGIN_COLS = "id, client_id, username, display_name, must_change_password, locked_until, last_seen_at, active";

export async function loadProjectPortal(projectId: string): Promise<ProjectPortal> {
  const supabase = await createClient();
  const [clients, links] = await Promise.all([
    supabase.from("portal_clients").select(CLIENT_COLS).order("name"),
    supabase.from("portal_client_projects").select("client_id").eq("project_id", projectId),
  ]);
  if (clients.error) throw new Error(`Falha ao ler clientes do portal: ${clients.error.message}`);
  const all = (clients.data ?? []) as PortalClient[];
  const client = all.find((c) => (links.data ?? []).some((l) => l.client_id === c.id)) ?? null;
  if (!client) return { client: null, clients: all, logins: [], updates: [] };
  const [logins, updates] = await Promise.all([
    supabase.from("portal_logins").select(LOGIN_COLS).eq("client_id", client.id).order("created_at"),
    supabase.from("portal_updates").select("id, client_id, project_id, body, link_url, created_at").eq("client_id", client.id).order("created_at", { ascending: false }).limit(5),
  ]);
  return { client, clients: all, logins: (logins.data ?? []) as PortalLogin[], updates: (updates.data ?? []) as PortalUpdate[] };
}

/** Endereço público do portal (para a mensagem de acesso). */
export function portalUrl(): string {
  return process.env.PORTAL_URL ?? "https://arte-clientes.vercel.app";
}
