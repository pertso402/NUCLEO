"use client";

import { useEffect, useState } from "react";
import { BarChart3, ClipboardCheck, Sun, Users, Wallet } from "lucide-react";
import { AutoRefresh, LiveDot } from "@/components/AutoRefresh";
import { CronogramaBody, type Recado } from "@/components/CronogramaView";
import type { Cronograma } from "@/lib/cronograma";
import type { Dados, Periodo, Range, Sel } from "@/lib/painel";
import { addDays } from "@/lib/cronograma";
import { ClientesTab, FinanceiroTab, HojeTab, VendasTab } from "./Abas";
import { DatasPicker, Segmented } from "./ui";

export type Aba = "hoje" | "vendas" | "clientes" | "financeiro" | "arte";

const TABS: { value: Aba; label: string; icon: typeof Sun; title: string }[] = [
  { value: "hoje", label: "Hoje", icon: Sun, title: "Hoje" },
  { value: "vendas", label: "Vendas", icon: BarChart3, title: "Vendas" },
  { value: "clientes", label: "Clientes", icon: Users, title: "Clientes" },
  { value: "financeiro", label: "Resultado", icon: Wallet, title: "Resultado" },
  { value: "arte", label: "ARTe", icon: ClipboardCheck, title: "O que a ARTe está fazendo" },
];

/**
 * App do negócio (cliente com Resultados). Os dados chegam numa carga só; trocar de aba ou período
 * é instantâneo (estado local, URL atualizada sem ir ao servidor). Atualiza sozinho a cada 60 s.
 */
export function PainelApp({
  clientName,
  logoUrl,
  dados,
  cronograma,
  recados,
  today,
  horaAgora,
  initialAba,
}: {
  clientName: string;
  logoUrl: string | null;
  dados: Dados | null;
  cronograma: Cronograma;
  recados: Recado[];
  today: string;
  horaAgora: number;
  initialAba: Aba;
}) {
  const [aba, setAba] = useState<Aba>(initialAba);
  const [modo, setModo] = useState<Periodo | "datas">("30d");
  const [datas, setDatas] = useState<Range>(() => ({ start: addDays(today, -29), end: today }));
  const periodo: Sel = modo === "datas" ? datas : modo;
  const minData = addDays(today, -399);

  // URL acompanha a aba sem navegação (voltar/compartilhar funcionam; nada é buscado de novo)
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    if (aba === "hoje") q.delete("aba");
    else q.set("aba", aba);
    const url = `/${q.size ? `?${q}` : ""}`;
    if (location.pathname + location.search !== url) history.replaceState(null, "", url);
  }, [aba]);

  const go = (a: Aba) => {
    setAba(a);
    window.scrollTo({ top: 0 });
  };
  const tab = TABS.find((t) => t.value === aba)!;
  const semDados = !dados && aba !== "arte";

  return (
    <div className="min-h-dvh pb-[calc(env(safe-area-inset-bottom)+6rem)]">
      <AutoRefresh seconds={60} />
      <header className="glass sticky top-0 z-30 border-b border-line pt-safe">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <span className="flex min-w-0 items-center gap-2.5">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- logo externo definido pelo Peter
              <img src={logoUrl} alt="" className="size-8 shrink-0 rounded-sm bg-white object-contain p-0.5" />
            ) : (
              <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-volt font-display text-sm text-bg-0 shadow-glow-volt">
                {clientName.trim().charAt(0).toUpperCase()}
              </span>
            )}
            <span className="truncate font-display text-sm text-text-0">{clientName}</span>
          </span>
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
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="font-display text-xl text-text-0">{tab.title}</h1>
          {(aba === "vendas" || aba === "clientes") && (
            <div className="sm:w-80">
              <Segmented
                value={modo}
                onChange={setModo}
                options={[
                  { value: "30d", label: "30 dias" },
                  { value: "semana", label: "Semana" },
                  { value: "mes", label: "Mês" },
                  { value: "datas", label: "Datas" },
                ]}
              />
            </div>
          )}
          {aba === "financeiro" && (
            <div className="sm:w-72">
              <Segmented
                value={modo === "datas" ? "datas" : "mes"}
                onChange={(v) => setModo(v === "datas" ? "datas" : "mes")}
                options={[
                  { value: "mes", label: "Por mês" },
                  { value: "datas", label: "Escolher datas" },
                ]}
              />
            </div>
          )}
        </div>
        {modo === "datas" && (aba === "vendas" || aba === "clientes" || aba === "financeiro") && (
          <div className="mb-4">
            <DatasPicker value={datas} onChange={setDatas} max={today} min={minData} />
          </div>
        )}

        <div key={aba} className="fade-in">
          {semDados ? (
            <p className="rounded-md border border-dashed border-line px-4 py-8 text-center text-sm text-text-2">Os números estão sendo ligados. Em breve aparecem aqui.</p>
          ) : aba === "hoje" ? (
            <HojeTab d={dados!} today={today} horaAgora={horaAgora} />
          ) : aba === "vendas" ? (
            <VendasTab d={dados!} today={today} periodo={periodo} />
          ) : aba === "clientes" ? (
            <ClientesTab d={dados!} today={today} periodo={periodo} />
          ) : aba === "financeiro" ? (
            <FinanceiroTab d={dados!} today={today} datas={modo === "datas" ? datas : null} />
          ) : (
            <CronogramaBody c={cronograma} recados={recados} />
          )}
        </div>
        <p className="mt-8 text-center text-xs text-text-2">Atualiza sozinho · acompanhamento feito pela ARTe</p>
      </main>

      <nav aria-label="Seções" className="fixed inset-x-3 z-40" style={{ bottom: "calc(env(safe-area-inset-bottom) + 0.5rem)" }}>
        <ul className="glass mx-auto flex h-16 max-w-lg items-stretch rounded-lg border border-line-strong px-1 shadow-[0_8px_32px_rgba(0,0,0,0.5)]">
          {TABS.map(({ value, label, icon: Icon }) => {
            const on = value === aba;
            return (
              <li key={value} className="relative flex-1">
                <button
                  type="button"
                  onClick={() => go(value)}
                  aria-current={on ? "page" : undefined}
                  className={`flex h-full w-full flex-col items-center justify-center gap-1 text-[11px] transition-[color,transform] duration-150 active:scale-90 ${on ? "text-text-0" : "text-text-2"}`}
                >
                  <span aria-hidden className={`absolute top-0 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-volt shadow-glow-volt transition-opacity duration-150 ${on ? "opacity-100" : "opacity-0"}`} />
                  <Icon size={20} strokeWidth={on ? 1.75 : 1.5} className={on ? "text-volt drop-shadow-[0_0_6px_rgba(200,255,46,0.8)]" : ""} />
                  {label}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
