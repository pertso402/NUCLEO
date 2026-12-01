import { redirect } from "next/navigation";
import { Brand } from "@/components/Brand";
import { LoginForm } from "@/components/Forms";
import { currentClient } from "@/lib/brand";
import { readSession } from "@/lib/session";

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

export async function generateMetadata(props: PageProps<"/login">) {
  const c = await currentClient(one((await props.searchParams).c));
  return { title: c ? `Entrar · ${c.name}` : "Entrar" };
}

export default async function LoginPage(props: PageProps<"/login">) {
  if (await readSession()) redirect("/");
  const client = await currentClient(one((await props.searchParams).c));
  return (
    <main className="flex min-h-dvh flex-col justify-end px-5 pt-16 pb-[calc(env(safe-area-inset-bottom)+2rem)] sm:justify-center">
      <div className="mx-auto w-full max-w-sm">
        <Brand name={client?.name ?? null} logoUrl={client?.logo_url} size="lg" />
        <h1 className="mt-6 font-display text-2xl leading-tight text-text-0">Seu negócio, em tempo real.</h1>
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
