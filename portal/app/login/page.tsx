import { redirect } from "next/navigation";
import { LoginForm } from "@/components/Forms";
import { readSession } from "@/lib/session";

export const metadata = { title: "Entrar" };

/** Entrada neutra: não mostra nome nem marca de nenhum cliente. */
export default async function LoginPage() {
  if (await readSession()) redirect("/");
  return (
    <main className="flex min-h-dvh flex-col justify-end px-5 pt-16 pb-[calc(env(safe-area-inset-bottom)+2rem)] sm:justify-center">
      <div className="mx-auto w-full max-w-sm">
        <p className="flex items-center gap-2 label-instrument">
          <span aria-hidden className="size-1.5 rounded-full bg-volt shadow-glow-volt" /> Área do cliente
        </p>
        <h1 className="mt-4 font-display text-2xl leading-tight text-text-0">Seu negócio, em tempo real.</h1>
        <p className="mt-2 text-sm text-text-1">Vendas, clientes e o que está sendo feito — num lugar só.</p>
        <div className="card relative mt-8 overflow-hidden p-5">
          <span aria-hidden className="absolute inset-x-0 top-0 h-px bg-volt shadow-glow-volt" />
          <LoginForm />
        </div>
        <p className="mt-5 text-center text-xs text-text-2">Esqueceu a senha? Fale com o Peter que ele gera uma nova.</p>
      </div>
    </main>
  );
}
