import { AutoRefresh, LiveDot } from "@/components/AutoRefresh";
import { Brand } from "@/components/Brand";
import { CronogramaBody, type Recado } from "@/components/CronogramaView";
import type { Cronograma } from "@/lib/cronograma";

/** Portal só com cronograma (clientes sem Resultados): topo de vidro + o que a ARTe está fazendo. */
export function CronogramaApp({ clientName, logoUrl, c, recados }: { clientName: string; logoUrl?: string | null; c: Cronograma; recados: Recado[] }) {
  return (
    <div className="min-h-dvh pb-[calc(env(safe-area-inset-bottom)+2rem)]">
      <AutoRefresh />
      <header className="glass sticky top-0 z-30 border-b border-line pt-safe">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <Brand name={clientName} logoUrl={logoUrl} />
          <span className="flex items-center gap-3">
            <LiveDot />
            <form action="/sair" method="post">
              <button type="submit" className="text-xs text-text-2 hover:text-text-0">
                Sair
              </button>
            </form>
          </span>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 pt-5">
        <h1 className="mb-4 font-display text-xl text-text-0">O que está sendo feito</h1>
        <CronogramaBody c={c} recados={recados} />
        <p className="mt-8 text-center text-xs text-text-2">Atualiza sozinho · acompanhamento feito pela ARTe</p>
      </main>
    </div>
  );
}
