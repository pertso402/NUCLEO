"use server";

import { cookies, headers } from "next/headers";
import { CLIENT_COOKIE } from "@/lib/brand";
import { redirect } from "next/navigation";
import { z } from "zod";
import { findLogin, getClient, getLogin, loginResult, setPassword } from "@/lib/db";
import { DUMMY_HASH, hashPassword, verifyPassword } from "@/lib/password";
import { createSession, readSession } from "@/lib/session";

export type FormState = { error: string | null };

// Limite por IP (melhor esforço, por instância): 10 tentativas por 10 min. O bloqueio forte é por usuário, no banco.
const hits = new Map<string, number[]>();
function tooMany(ip: string): boolean {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  list.push(now);
  hits.set(ip, list);
  return list.length > 10;
}

const GENERIC = "Usuário ou senha incorretos.";

export async function login(_: FormState, form: FormData): Promise<FormState> {
  const username = String(form.get("usuario") ?? "").trim().toLowerCase();
  const password = String(form.get("senha") ?? "");
  if (!username || !password) return { error: "Preencha usuário e senha." };

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (tooMany(ip)) return { error: "Muitas tentativas. Espere alguns minutos." };

  const row = await findLogin(username);
  // Sempre roda o argon2 (mesmo sem usuário) para não revelar quais usuários existem.
  const ok = await verifyPassword(row?.password_hash ?? DUMMY_HASH, password);
  if (!row) return { error: GENERIC };
  if (row.locked_until && row.locked_until > new Date()) {
    return { error: "Acesso bloqueado por 15 minutos depois de várias tentativas. Tente mais tarde ou fale com o Peter." };
  }
  await loginResult(row.id, ok);
  if (!ok) return { error: GENERIC };

  await createSession({ loginId: row.id, clientId: row.client_id, mustChange: row.must_change_password });
  // lembra o negócio neste aparelho: a próxima tela de login já abre com o nome dele
  const client = await getClient(row.client_id);
  if (client) (await cookies()).set(CLIENT_COOKIE, client.slug, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 365, path: "/" });
  redirect(row.must_change_password ? "/trocar-senha" : "/");
}

const NewPassword = z
  .object({
    senha: z.string().min(6, "A senha precisa ter pelo menos 6 caracteres.").max(72, "Senha longa demais."),
    confirma: z.string(),
  })
  .refine((v) => v.senha === v.confirma, { message: "As duas senhas não são iguais.", path: ["confirma"] });

export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  const session = await readSession();
  if (!session) redirect("/login");
  const parsed = NewPassword.safeParse({ senha: form.get("senha"), confirma: form.get("confirma") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Senha inválida." };
  const row = await getLogin(session.loginId);
  if (!row) redirect("/sair");
  if (await verifyPassword(row.password_hash, parsed.data.senha)) return { error: "Escolha uma senha diferente da provisória." };
  await setPassword(row.id, await hashPassword(parsed.data.senha));
  await createSession({ loginId: row.id, clientId: row.client_id, mustChange: false });
  redirect("/");
}
