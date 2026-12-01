import { redirect } from "next/navigation";
import { Brand } from "@/components/Brand";
import { LoginForm } from "@/components/Forms";
import { readSession } from "@/lib/session";

export const metadata = { title: "Entrar" };

export default async function LoginPage() {
  if (await readSession()) redirect("/");
  return (
    <main className="flex min-h-dvh flex-col bg-dark">
      <div className="relative flex flex-1 flex-col justify-end overflow-hidden px-6 pt-16 pb-10">
        <span aria-hidden className="absolute -top-10 -right-24 h-56 w-[140%] -rotate-12 bg-gradient-to-r from-brand to-brand-dark opacity-90" />
        <span aria-hidden className="absolute top-40 -right-10 h-1 w-64 -rotate-12 bg-brand" />
        <Brand tone="light" />
        <h1 className="mt-6 text-3xl leading-tight font-bold text-white">
          Acompanhe o que está sendo feito por você.
        </h1>
        <p className="mt-2 text-sm text-white/60">Cronograma e entregas em tempo real.</p>
      </div>
      <div className="rounded-t-3xl bg-paper px-6 pt-8 pb-[calc(env(safe-area-inset-bottom)+2rem)]">
        <div className="mx-auto w-full max-w-sm">
          <LoginForm />
          <p className="mt-6 text-center text-xs text-ink-3">Esqueceu a senha? Fale com o Peter que ele gera uma nova.</p>
        </div>
      </div>
    </main>
  );
}
