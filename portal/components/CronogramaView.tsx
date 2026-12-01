import { ArrowUpRight, Check, CircleDashed, LoaderCircle, Megaphone } from "lucide-react";
import { Brand, brandStyle } from "@/components/Brand";
import { LiveDot } from "@/components/AutoRefresh";
import { weekTitle, type Cronograma, type CTask } from "@/lib/cronograma";

export interface Recado {
  id: string;
  body: string;
  link_url: string | null;
  when: string;
}

/** Tela única do cliente: a semana em destaque, a fila, recados e entregas. Pouco texto, status em cor. */
export function CronogramaView({
  clientName,
  brandColor,
  logoUrl,
  c,
  recados,
  tabs,
}: {
  clientName: string;
  brandColor?: string | null;
  logoUrl?: string | null;
  c: Cronograma;
  recados: Recado[];
  /** Abas (Cronograma · Resultados) quando o cliente tem resultados. */
  tabs?: React.ReactNode;
}) {
  const pct = c.week.total ? c.week.done / c.week.total : 0;
  const empty = c.week.total === 0 && c.queue.length === 0 && c.recent.length === 0;

  return (
    <div className="min-h-dvh bg-paper" style={brandStyle(brandColor)}>
      {/* topo */}
      <header className="relative overflow-hidden bg-dark px-5 pt-[calc(env(safe-area-inset-top)+1.25rem)] pb-12 text-white">
        <span aria-hidden className="absolute -right-16 -bottom-9 h-14 w-[75%] -rotate-6 bg-gradient-to-r from-brand to-brand-dark" />
        <div className="relative mx-auto flex max-w-2xl items-center justify-between">
          <Brand name={clientName} logoUrl={logoUrl} tone="light" />
          <form action="/sair" method="post">
            <button type="submit" className="text-xs text-white/60 hover:text-white">
              Sair
            </button>
          </form>
        </div>
        <div className="relative mx-auto mt-6 max-w-2xl">
          {tabs}
          <h1 className="text-2xl font-bold">Esta semana · {weekTitle(c.week.start, c.week.end)}</h1>
          <div className="mt-4 flex items-end justify-between gap-4">
            <p>
              <span className="num text-4xl font-bold">{c.week.done}</span>
              <span className="text-lg text-white/60"> de {c.week.total} entregues</span>
            </p>
            <LiveDot />
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-brand transition-[width] duration-700" style={{ width: `${Math.round(pct * 100)}%` }} />
          </div>
          {c.doing > 0 && (
            <p className="mt-3 flex items-center gap-1.5 text-sm text-brand-light">
              <LoaderCircle size={15} className="animate-spin [animation-duration:2.5s]" aria-hidden />
              {c.doing} {c.doing === 1 ? "tarefa em andamento agora" : "tarefas em andamento agora"}
            </p>
          )}
        </div>
      </header>

      <main className="relative mx-auto -mt-4 flex max-w-2xl flex-col gap-6 px-4 pb-[calc(env(safe-area-inset-bottom)+2.5rem)]">
        {empty && (
          <section className="rounded-2xl bg-white p-6 text-center shadow-sm">
            <p className="font-semibold">O cronograma está sendo montado.</p>
            <p className="mt-1 text-sm text-ink-2">Assim que as tarefas da semana forem planejadas, elas aparecem aqui.</p>
          </section>
        )}

        {/* dias da semana */}
        {c.week.days.some((d) => d.tasks.length) && (
          <section aria-label="Semana" className="flex flex-col gap-3">
            {c.week.days.map((d) => (
              <div key={d.date} className={`rounded-2xl bg-white p-4 shadow-sm ${d.isToday ? "ring-2 ring-brand" : ""}`}>
                <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold">
                  <span className={d.isToday ? "text-brand" : "text-ink-2"}>{d.isToday ? "Hoje" : d.label.split(" ")[0]}</span>
                  <span className="text-ink-3">{d.label.split(" ").slice(1).join(" ")}</span>
                </h2>
                {d.tasks.length === 0 ? (
                  <p className="text-sm text-ink-3">—</p>
                ) : (
                  <ul className="flex flex-col gap-2.5">
                    {d.tasks.map((t) => (
                      <TaskLine key={t.id} t={t} />
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </section>
        )}

        {/* próximas etapas */}
        {c.queue.length > 0 && (
          <section aria-label="Próximas etapas" className="rounded-2xl bg-white p-4 shadow-sm">
            <h2 className="mb-1 text-sm font-semibold">Próximas etapas</h2>
            <p className="mb-3 text-xs text-ink-3">Na ordem em que vão ser feitas.</p>
            <ol className="flex flex-col gap-2.5">
              {c.queue.map((t, i) => (
                <li key={t.id} className="flex items-start gap-3">
                  <span className="num mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-paper text-xs font-semibold text-ink-2">{i + 1}</span>
                  <span className="min-w-0">
                    <span className="block text-[15px] leading-snug">{t.title}</span>
                    {t.area_name && <span className="text-xs text-ink-3">{t.area_name}</span>}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* recados */}
        {recados.length > 0 && (
          <section aria-label="Recados" className="rounded-2xl bg-dark p-4 text-white">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
              <Megaphone size={15} className="text-brand" aria-hidden /> Recados do Peter
            </h2>
            <ul className="flex flex-col gap-3">
              {recados.map((r) => (
                <li key={r.id} className="border-l-2 border-brand pl-3">
                  <p className="text-[15px] leading-snug">{r.body}</p>
                  <p className="mt-0.5 flex items-center gap-2 text-xs text-white/50">
                    {r.when}
                    {r.link_url && (
                      <a href={r.link_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-brand-light">
                        abrir <ArrowUpRight size={12} />
                      </a>
                    )}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* entregas recentes */}
        {c.recent.length > 0 && (
          <section aria-label="Entregas recentes" className="rounded-2xl bg-white p-4 shadow-sm">
            <h2 className="mb-3 text-sm font-semibold">Entregas dos últimos 30 dias</h2>
            <ul className="flex flex-col gap-2.5">
              {c.recent.map((t) => (
                <TaskLine key={t.id} t={t} showDate />
              ))}
            </ul>
          </section>
        )}

        {/* próximas semanas */}
        {c.upcoming.length > 0 && (
          <details className="group rounded-2xl bg-white p-4 shadow-sm">
            <summary className="cursor-pointer list-none text-sm font-semibold">
              Próximas semanas <span className="font-normal text-ink-3">· {c.upcoming.reduce((s, w) => s + w.tasks.length, 0)} planejadas</span>
            </summary>
            <div className="mt-3 flex flex-col gap-4">
              {c.upcoming.map((w) => (
                <div key={w.weekStart}>
                  <h3 className="mb-2 text-xs font-semibold tracking-wide text-ink-3 uppercase">{w.label}</h3>
                  <ul className="flex flex-col gap-2">
                    {w.tasks.map((t) => (
                      <TaskLine key={t.id} t={t} />
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </details>
        )}

        <footer className="pt-2 text-center text-xs text-ink-3">
          Atualiza sozinho · acompanhamento feito pela ARTe
        </footer>
      </main>
    </div>
  );
}

const STATUS = {
  planejado: { label: "Planejado", cls: "text-ink-3" },
  em_andamento: { label: "Em andamento", cls: "text-brand" },
  entregue: { label: "Entregue", cls: "text-done" },
} as const;

function TaskLine({ t, showDate }: { t: CTask; showDate?: boolean }) {
  const s = STATUS[t.status];
  return (
    <li className="flex items-start gap-3">
      <span aria-hidden className="mt-0.5 shrink-0">
        {t.status === "entregue" ? (
          <span className="flex size-6 items-center justify-center rounded-full bg-done text-white">
            <Check size={14} strokeWidth={3} />
          </span>
        ) : t.status === "em_andamento" ? (
          <span className="relative flex size-6 items-center justify-center">
            <span className="absolute inset-0 animate-ping rounded-full bg-brand/30 [animation-duration:2s]" />
            <span className="relative size-3 rounded-full bg-brand" />
          </span>
        ) : (
          <CircleDashed size={24} strokeWidth={1.5} className="text-ink-3" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block text-[15px] leading-snug ${t.status === "entregue" ? "text-ink-2" : "text-ink"}`}>{t.title}</span>
        <span className="flex flex-wrap items-center gap-x-2 text-xs">
          <span className={s.cls}>{s.label}</span>
          {t.area_name && <span className="text-ink-3">· {t.area_name}</span>}
          {showDate && t.done_on && <span className="text-ink-3">· {Number(t.done_on.slice(8, 10))}/{t.done_on.slice(5, 7)}</span>}
          {t.deliverable_url && (
            <a href={t.deliverable_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 font-semibold text-brand">
              Ver entrega <ArrowUpRight size={12} />
            </a>
          )}
        </span>
      </span>
    </li>
  );
}
