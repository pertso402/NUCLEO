"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { addDays, parseISODate, todayISO, weekday } from "@/lib/dates";
import { portalUrl } from "@/lib/data/portal";
import { planWeek, workdaysLeft } from "@/lib/metrics/plan-week";
import { hashPassword, provisionalPassword } from "@/lib/portal/password";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "./actions";

/**
 * Ações do Portal do Cliente no NÚCLEO (Fase C.2). Sessão do Peter (RLS); o banco confere o dono
 * de cada referência. A senha provisória volta UMA vez para o Peter copiar — nunca é guardada em texto.
 */

type Supa = Awaited<ReturnType<typeof createClient>>;
const uuid = z.uuid();
const NOT_AUTHED: ActionResult = { ok: false, error: "Sessão expirada. Entre de novo." };
const INVALID: ActionResult = { ok: false, error: "Dados inválidos." };

async function authed(): Promise<Supa | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user ? supabase : null;
}

function finish(error: { message: string; code?: string } | null, what: string): ActionResult {
  if (error) {
    console.error(`portal: ${what}`, error.message);
    return { ok: false, error: `Não deu para ${what}. Tenta de novo.` };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/** "Chapelão Lanches" → "chapelao-lanches" */
function slugify(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .padEnd(2, "x");
}

// ------------------------------------------------------------------ cliente

/** Cria o cliente e liga ao projeto (ou liga um cliente que já existe). */
export async function linkProjectClient(projectId: string, input: { clientId?: string; name?: string }): Promise<ActionResult> {
  if (!uuid.safeParse(projectId).success) return INVALID;
  const supabase = await authed();
  if (!supabase) return NOT_AUTHED;
  let clientId = input.clientId;
  if (!clientId) {
    const name = z.string().trim().min(1).max(80).safeParse(input.name);
    if (!name.success) return { ok: false, error: "Dê o nome do cliente." };
    const base = slugify(name.data);
    const { data, error } = await supabase.from("portal_clients").insert({ name: name.data, slug: base }).select("id").single();
    if (error?.code === "23505") {
      const retry = await supabase.from("portal_clients").insert({ name: name.data, slug: `${base.slice(0, 35)}-${Date.now() % 10000}` }).select("id").single();
      if (retry.error) return finish(retry.error, "criar o cliente");
      clientId = retry.data.id as string;
    } else if (error) return finish(error, "criar o cliente");
    else clientId = data.id as string;
  } else if (!uuid.safeParse(clientId).success) return INVALID;
  const { error } = await supabase.from("portal_client_projects").insert({ client_id: clientId, project_id: projectId });
  return finish(error?.code === "23505" ? null : error, "ligar o cliente ao projeto");
}

export async function unlinkProjectClient(projectId: string, clientId: string): Promise<ActionResult> {
  if (!uuid.safeParse(projectId).success || !uuid.safeParse(clientId).success) return INVALID;
  const supabase = await authed();
  if (!supabase) return NOT_AUTHED;
  const { error } = await supabase.from("portal_client_projects").delete().eq("project_id", projectId).eq("client_id", clientId);
  return finish(error, "tirar o projeto do portal");
}

export async function updatePortalClient(
  clientId: string,
  input: { name: string; modules: string[]; erp_source: string | null; active: boolean },
): Promise<ActionResult> {
  const parsed = z
    .object({
      name: z.string().trim().min(1).max(80),
      modules: z.array(z.enum(["tarefas", "resultados"])).min(1),
      erp_source: z.string().regex(/^[a-z0-9_]{2,40}$/).nullable(),
      active: z.boolean(),
    })
    .safeParse(input);
  if (!uuid.safeParse(clientId).success || !parsed.success) return INVALID;
  if (parsed.data.modules.includes("resultados") && !parsed.data.erp_source) {
    return { ok: false, error: "Resultados precisa de um ERP ligado." };
  }
  const supabase = await authed();
  if (!supabase) return NOT_AUTHED;
  const { error } = await supabase.from("portal_clients").update(parsed.data).eq("id", clientId);
  return finish(error, "salvar o cliente");
}

// ------------------------------------------------------------------ logins

export type LoginResult = ActionResult & { password?: string; message?: string };

function accessMessage(clientName: string, slug: string | null, username: string, password: string): string {
  return [
    `Oi! Aqui é o Peter, da ARTe 👋`,
    `Criei o acompanhamento do ${clientName}: você vê em tempo real o que estou fazendo e o que já foi entregue.`,
    ``,
    // link com o negócio: a tela de login já abre com o nome e a cor do cliente
    `🔗 ${portalUrl()}/login${slug ? `?c=${slug}` : ""}`,
    `👤 Usuário: ${username}`,
    `🔑 Senha: ${password}`,
    ``,
    `No primeiro acesso ele pede para você criar sua própria senha.`,
  ].join("\n");
}

/** Cria um login com senha provisória. Devolve a senha e a mensagem pronta para o WhatsApp. */
export async function createPortalLogin(clientId: string, input: { username: string; display_name?: string | null }): Promise<LoginResult> {
  const username = z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9._-]{2,31}$/, "Usuário: 3 a 32 letras minúsculas, números, ponto, traço.")
    .safeParse(input.username);
  if (!uuid.safeParse(clientId).success) return INVALID;
  if (!username.success) return { ok: false, error: username.error.issues[0]?.message ?? "Dados inválidos." };
  const supabase = await authed();
  if (!supabase) return NOT_AUTHED;
  const password = provisionalPassword();
  const { error } = await supabase.from("portal_logins").insert({
    client_id: clientId,
    username: username.data,
    password_hash: await hashPassword(password),
    display_name: input.display_name?.trim() || null,
  });
  if (error?.code === "23505") return { ok: false, error: "Esse usuário já existe. Escolha outro." };
  const r = finish(error, "criar o acesso");
  if (!r.ok) return r;
  const { data: c } = await supabase.from("portal_clients").select("name, slug").eq("id", clientId).maybeSingle();
  return { ok: true, password, message: accessMessage((c?.name as string) ?? "seu projeto", (c?.slug as string) ?? null, username.data, password) };
}

/** Nova senha provisória (o cliente esqueceu). Desbloqueia e pede troca no próximo acesso. */
export async function resetPortalPassword(loginId: string): Promise<LoginResult> {
  if (!uuid.safeParse(loginId).success) return INVALID;
  const supabase = await authed();
  if (!supabase) return NOT_AUTHED;
  const password = provisionalPassword();
  const { data, error } = await supabase
    .from("portal_logins")
    .update({ password_hash: await hashPassword(password), must_change_password: true, failed_attempts: 0, locked_until: null })
    .eq("id", loginId)
    .select("username, client_id")
    .single();
  const r = finish(error, "trocar a senha");
  if (!r.ok || !data) return r;
  const { data: c } = await supabase.from("portal_clients").select("name, slug").eq("id", data.client_id).maybeSingle();
  return { ok: true, password, message: accessMessage((c?.name as string) ?? "seu projeto", (c?.slug as string) ?? null, data.username as string, password) };
}

export async function setPortalLoginActive(loginId: string, active: boolean): Promise<ActionResult> {
  if (!uuid.safeParse(loginId).success) return INVALID;
  const supabase = await authed();
  if (!supabase) return NOT_AUTHED;
  const { error } = await supabase.from("portal_logins").update({ active }).eq("id", loginId);
  return finish(error, active ? "reativar o acesso" : "desativar o acesso");
}

// ------------------------------------------------------------------ recados

export async function publishUpdate(clientId: string, input: { body: string; link_url?: string | null; project_id?: string | null }): Promise<ActionResult> {
  const parsed = z
    .object({
      body: z.string().trim().min(1, "Escreva o recado.").max(500, "Máximo de 500 caracteres."),
      link_url: z.url().startsWith("https://", "O link precisa começar com https://").nullable().optional(),
      project_id: uuid.nullable().optional(),
    })
    .safeParse({ ...input, link_url: input.link_url?.trim() || null });
  if (!uuid.safeParse(clientId).success) return INVALID;
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const supabase = await authed();
  if (!supabase) return NOT_AUTHED;
  const { error } = await supabase.from("portal_updates").insert({ client_id: clientId, ...parsed.data });
  return finish(error, "publicar o recado");
}

export async function deleteUpdate(updateId: string): Promise<ActionResult> {
  if (!uuid.safeParse(updateId).success) return INVALID;
  const supabase = await authed();
  if (!supabase) return NOT_AUTHED;
  const { error } = await supabase.from("portal_updates").delete().eq("id", updateId);
  return finish(error, "apagar o recado");
}

// ------------------------------------------------------------------ visibilidade e cronograma

const isoDate = z.string().refine((s) => {
  try {
    parseISODate(s);
    return true;
  } catch {
    return false;
  }
});

/** Campos "para o cliente" da tarefa. `client_visible` null = herda do departamento. */
export async function updateTaskPortal(
  taskId: string,
  input: { client_visible: boolean | null; client_title: string | null; deliverable_url: string | null; planned_on: string | null },
): Promise<ActionResult> {
  const parsed = z
    .object({
      client_visible: z.boolean().nullable(),
      client_title: z.string().trim().max(200).nullable(),
      deliverable_url: z.url().startsWith("https://", "O link da entrega precisa começar com https://").nullable(),
      planned_on: isoDate.nullable(),
    })
    .safeParse({ ...input, client_title: input.client_title?.trim() || null, deliverable_url: input.deliverable_url?.trim() || null });
  if (!uuid.safeParse(taskId).success) return INVALID;
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const supabase = await authed();
  if (!supabase) return NOT_AUTHED;
  const { error } = await supabase.from("tasks").update(parsed.data).eq("id", taskId);
  return finish(error, "salvar o que o cliente vê");
}

export async function setAreaClientVisible(areaId: string, visible: boolean): Promise<ActionResult> {
  if (!uuid.safeParse(areaId).success) return INVALID;
  const supabase = await authed();
  if (!supabase) return NOT_AUTHED;
  const { error } = await supabase.from("project_areas").update({ client_visible: visible }).eq("id", areaId);
  return finish(error, "mudar a visibilidade do departamento");
}

/**
 * Planeja o resto da semana do projeto: distribui as próximas etapas pelos dias úteis
 * (sequência e prioridade dos departamentos, capacidade diária). Devolve quantas foram planejadas.
 */
export async function planProjectWeek(projectId: string, capacityMinutes = 240): Promise<ActionResult & { planned?: number }> {
  if (!uuid.safeParse(projectId).success || !z.number().int().min(30).max(720).safeParse(capacityMinutes).success) return INVALID;
  const supabase = await authed();
  if (!supabase) return NOT_AUTHED;
  const [tasks, areas] = await Promise.all([
    supabase
      .from("tasks")
      .select("id, title, status, priority, project_id, area_id, sequence, due_on, estimate_minutes, planned_on")
      .eq("project_id", projectId)
      .in("status", ["todo", "doing"])
      .limit(500),
    supabase.from("project_areas").select("id, project_id, name, priority, sequential, position").eq("project_id", projectId),
  ]);
  if (tasks.error || areas.error) return finish(tasks.error ?? areas.error, "planejar a semana");
  const days = workdaysLeft(todayISO(), weekday, addDays);
  if (!days.length) return { ok: false, error: "A semana útil acabou. Planeje na segunda." };
  const plan = planWeek(tasks.data ?? [], areas.data ?? [], days, capacityMinutes);
  const results = await Promise.all([...plan].map(([id, day]) => supabase.from("tasks").update({ planned_on: day }).eq("id", id)));
  const r = finish(results.find((x) => x.error)?.error ?? null, "planejar a semana");
  return r.ok ? { ok: true, planned: plan.size } : r;
}
