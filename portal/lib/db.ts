import "server-only";
import postgres from "postgres";

/**
 * Conexão com o banco do NÚCLEO pelo papel `portal_reader` (migration 20261201120000_portal.sql):
 * só enxerga as views do schema `portal` e executa 3 funções. Nunca a service_role.
 * Pooler do Supabase em modo transação → sem prepared statements.
 */
const url = process.env.PORTAL_DB_URL;

declare global {
  var __portalSql: ReturnType<typeof postgres> | undefined;
}

export const sql =
  globalThis.__portalSql ??
  postgres(url ?? "postgres://invalid", {
    prepare: false,
    max: 3,
    idle_timeout: 20,
    connect_timeout: 10,
    ssl: url?.includes("localhost") ? false : "require",
  });
if (process.env.NODE_ENV !== "production") globalThis.__portalSql = sql;

export function dbConfigured(): boolean {
  return Boolean(url);
}

// ------------------------------------------------------------------ tipos das views

export interface ClientRow {
  id: string;
  name: string;
  slug: string;
  modules: string[];
  erp_source: string | null;
  brand_color: string | null;
  logo_url: string | null;
}

export interface LoginRow {
  id: string;
  client_id: string;
  username: string;
  password_hash: string;
  display_name: string | null;
  must_change_password: boolean;
  failed_attempts: number;
  locked_until: Date | null;
}

export interface TaskRow {
  id: string;
  project_id: string;
  project_name: string;
  area_id: string | null;
  area_name: string | null;
  area_position: number | null;
  area_sequential: boolean | null;
  title: string;
  status: "planejado" | "em_andamento" | "entregue";
  planned_on: string | null;
  due_on: string | null;
  completed_at: Date | null;
  deliverable_url: string | null;
  sequence: number | null;
}

export interface UpdateRow {
  id: string;
  body: string;
  link_url: string | null;
  created_at: Date;
}

// ------------------------------------------------------------------ consultas (sempre filtradas pelo cliente da sessão)

export async function findLogin(username: string): Promise<LoginRow | null> {
  const rows = await sql<LoginRow[]>`
    select id, client_id, username, password_hash, display_name, must_change_password, failed_attempts, locked_until
    from portal.logins where username = ${username} limit 1`;
  return rows[0] ?? null;
}

export async function getLogin(loginId: string): Promise<LoginRow | null> {
  const rows = await sql<LoginRow[]>`
    select id, client_id, username, password_hash, display_name, must_change_password, failed_attempts, locked_until
    from portal.logins where id = ${loginId} limit 1`;
  return rows[0] ?? null;
}

export async function getClient(clientId: string): Promise<ClientRow | null> {
  const rows = await sql<ClientRow[]>`
    select id, name, slug, modules, erp_source, brand_color, logo_url from portal.clients where id = ${clientId} limit 1`;
  return rows[0] ?? null;
}

export async function getClientBySlug(slug: string): Promise<ClientRow | null> {
  if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(slug)) return null;
  const rows = await sql<ClientRow[]>`
    select id, name, slug, modules, erp_source, brand_color, logo_url from portal.clients where slug = ${slug} limit 1`;
  return rows[0] ?? null;
}

export async function listTasks(clientId: string): Promise<TaskRow[]> {
  // datas como texto ISO (calendário), para não virar fuso
  return sql<TaskRow[]>`
    select id, project_id, project_name, area_id, area_name, area_position, area_sequential, title, status,
           planned_on::text as planned_on, due_on::text as due_on, completed_at, deliverable_url, sequence
    from portal.tasks
    where client_id = ${clientId}
      and (status <> 'entregue' or completed_at > now() - interval '45 days')
    order by area_position nulls last, sequence nulls last, title
    limit 400`;
}

export async function listUpdates(clientId: string): Promise<UpdateRow[]> {
  return sql<UpdateRow[]>`
    select id, body, link_url, created_at from portal.updates
    where client_id = ${clientId} order by created_at desc limit 10`;
}

export async function loginResult(loginId: string, ok: boolean): Promise<void> {
  await sql`select portal.login_result(${loginId}, ${ok})`;
}

export async function setPassword(loginId: string, hash: string): Promise<void> {
  await sql`select portal.set_password(${loginId}, ${hash})`;
}

export async function touch(loginId: string, path: string): Promise<void> {
  await sql`select portal.touch(${loginId}, ${path})`;
}
