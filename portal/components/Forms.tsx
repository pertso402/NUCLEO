"use client";

import { useActionState } from "react";
import { changePassword, login, type FormState } from "@/app/login/actions";

const input =
  "h-12 w-full rounded-sm border border-line bg-white/[0.04] px-4 text-base text-text-0 placeholder:text-text-2 focus:border-volt/50 focus:outline-none";
const label = "label-instrument";
const button =
  "h-12 w-full rounded-sm bg-volt text-base font-semibold text-bg-0 shadow-[0_0_10px_rgba(200,255,46,0.35)] transition-[box-shadow,transform] duration-150 hover:shadow-glow-volt active:scale-[0.98] disabled:opacity-60";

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
        <p role="alert" className="rounded-sm border border-flare/40 bg-flare/10 px-3 py-2 text-sm text-flare">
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
        <p role="alert" className="rounded-sm border border-flare/40 bg-flare/10 px-3 py-2 text-sm text-flare">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className={button}>
        {pending ? "Salvando…" : "Salvar e entrar"}
      </button>
    </form>
  );
}
