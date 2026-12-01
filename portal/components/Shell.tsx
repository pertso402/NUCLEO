import Link from "next/link";
import { Brand, brandStyle } from "@/components/Brand";
import { LiveDot } from "@/components/AutoRefresh";

/** Abas do portal (só aparecem para quem tem Resultados). */
export function Tabs({ active }: { active: "cronograma" | "resultados" }) {
  const tab = (href: string, label: string, on: boolean) => (
    <Link
      href={href}
      scroll={false}
      aria-current={on ? "page" : undefined}
      className={`h-9 flex-1 rounded-full text-center text-sm leading-9 font-semibold transition-colors ${on ? "bg-white text-ink" : "text-white/70 hover:text-white"}`}
    >
      {label}
    </Link>
  );
  return (
    <nav aria-label="Seções" className="mb-5 flex gap-1 rounded-full bg-white/10 p-1">
      {tab("/", "Cronograma", active === "cronograma")}
      {tab("/?aba=resultados", "Resultados", active === "resultados")}
    </nav>
  );
}

/** Moldura de tela com o topo escuro e a marca do cliente (usada pela aba Resultados). */
export function Shell({
  clientName,
  brandColor,
  logoUrl,
  tabs,
  title,
  children,
}: {
  clientName: string;
  brandColor?: string | null;
  logoUrl?: string | null;
  tabs?: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-paper" style={brandStyle(brandColor)}>
      <header className="relative overflow-hidden bg-dark px-5 pt-[calc(env(safe-area-inset-top)+1.25rem)] pb-12 text-white">
        <span aria-hidden className="absolute -right-16 -bottom-9 h-14 w-[75%] -rotate-6 bg-gradient-to-r from-brand to-brand-dark" />
        <div className="relative mx-auto flex max-w-2xl items-center justify-between gap-3">
          <Brand name={clientName} logoUrl={logoUrl} tone="light" />
          <form action="/sair" method="post">
            <button type="submit" className="text-xs text-white/60 hover:text-white">
              Sair
            </button>
          </form>
        </div>
        <div className="relative mx-auto mt-6 max-w-2xl">
          {tabs}
          <div className="flex items-end justify-between gap-3">
            <h1 className="text-2xl font-bold">{title}</h1>
            <LiveDot />
          </div>
        </div>
      </header>
      <main className="relative mx-auto -mt-4 flex max-w-2xl flex-col gap-4 px-4 pb-[calc(env(safe-area-inset-bottom)+2.5rem)]">
        {children}
        <footer className="pt-2 text-center text-xs text-ink-3">Atualiza sozinho · acompanhamento feito pela ARTe</footer>
      </main>
    </div>
  );
}
