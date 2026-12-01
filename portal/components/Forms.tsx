"use client";

import { useActionState } from "react";
import { changePassword, login, type FormState } from "@/app/login/actions";

const input =
  "h-12 w-full rounded-lg border border-line bg-white px-4 text-base text-ink placeholder:text-ink-3 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20";
const label = "text-sm font-medium text-ink-2";
const button =
  "h-12 w-full rounded-lg bg-brand text-base font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-brand-dark active:scale-[0.98] disabled:opacity-60";

export function LoginForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(login, { error: null });
  return (
    <form action={action} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5">
        <span className={label}>Usuário</span>
        <input name="usuario" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required className={input} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className={label}>Senha</span>
        <input name="senha" type="password" autoComplete="current-password" required className={input} />
      </label>
      {state.error && (
        <p role="alert" className="rounded-lg bg-brand/10 px-3 py-2 text-sm text-brand-dark">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className={button}>
        {pending ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(changePassword, { error: null });
  return (
    <form action={action} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5">
        <span className={label}>Nova senha</span>
        <input name="senha" type="password" autoComplete="new-password" minLength={6} required className={input} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className={label}>Repita a senha</span>
        <input name="confirma" type="password" autoComplete="new-password" minLength={6} required className={input} />
      </label>
      {state.error && (
        <p role="alert" className="rounded-lg bg-brand/10 px-3 py-2 text-sm text-brand-dark">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className={button}>
        {pending ? "Salvando…" : "Salvar e entrar"}
      </button>
    </form>
  );
}
