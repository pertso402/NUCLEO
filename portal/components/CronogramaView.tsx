import { ArrowUpRight, Check, CircleDashed, Megaphone } from "lucide-react";
import { weekTitle, type Cronograma, type CTask } from "@/lib/cronograma";

export interface Recado {
  id: string;
  body: string;
  link_url: string | null;
  when: string;
}

/**
 * O que a ARTe está fazendo: semana em destaque, próximas etapas, recados e entregas.
 * Visual do NÚCLEO: planejado = cinza · em andamento = Plasma · entregue = Volt.
 */
export function CronogramaBody({ c, recados }: { c: Cronograma; recados: Recado[] }) {
  const pct = c.week.total ? c.week.done / c.week.total : 0;
  const empty = c.week.total === 0 && c.queue.length === 0 && c.recent.length === 0;
  return (
    <div className="flex flex-col gap-3">
      <section className="card relative overflow-hidden p-4">
        <span aria-hidden className="absolute inset-x-0 top-0 h-px bg-volt shadow-glow-volt" />
        <p className="label-instrument">Esta semana · {weekTitle(c.week.start, c.week.end)}</p>
        <p className="mt-2">
          <span className="num neon-volt text-4xl">{c.week.done}</span>
          <span className="text-lg text-text-1"> de {c.week.total} entregues</span>
        </p>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/5">
          <div className="h-full origin-left rounded-full bg-volt shadow-glow-volt transition-transform duration-700" style={{ transform: `scaleX(${pct})` }} />
        </div>
        {c.doing > 0 && (
          <p className="mt-3 flex items-center gap-2 text-sm text-plasma">
            <span className="relative flex size-2">
              <span className="absolute inset-0 animate-ping rounded-full bg-plasma/60" />
              <span className="relative size-2 rounded-full bg-plasma" />
            </span>
            {c.doing} {c.doing === 1 ? "tarefa em andamento agora" : "tarefas em andamento agora"}
          </p>
        )}
      </section>

      {empty && <p className="rounded-md border border-dashed border-line px-4 py-6 text-center text-sm text-text-2">O cronograma está sendo montado. Assim que as tarefas forem planejadas, aparecem aqui.</p>}

      {c.week.days
        .filter((d) => d.tasks.length || d.isToday)
        .map((d) => (
          <section key={d.date} className={`card p-4 ${d.isToday ? "border-volt/40" : ""}`}>
            <h2 className="mb-2.5 flex items-baseline gap-2 text-sm">
              <span className={d.isToday ? "font-semibold text-volt" : "font-semibold text-text-0"}>{d.isToday ? "Hoje" : d.label.split(" ")[0]}</span>
              <span className="text-text-2">{d.label.split(" ").slice(1).join(" ")}</span>
            </h2>
            {d.tasks.length === 0 ? (
              <p className="text-sm text-text-2">Nada planejado.</p>
            ) : (
              <ul className="flex flex-col gap-2.5">
                {d.tasks.map((t) => (
                  <TaskLine key={t.id} t={t} />
                ))}
              </ul>
            )}
          </section>
        ))}

      {c.queue.length > 0 && (
        <section className="card p-4">
          <p className="label-instrument mb-3">Próximas etapas</p>
          <ol className="flex flex-col gap-2.5">
            {c.queue.map((t, i) => (
              <li key={t.id} className="flex items-start gap-3">
                <span className="num flex size-6 shrink-0 items-center justify-center rounded-full bg-white/5 text-xs text-text-1">{i + 1}</span>
                <span className="min-w-0">
                  <span className="block text-sm text-text-0">{t.title}</span>
                  {t.area_name && <span className="text-xs text-text-2">{t.area_name}</span>}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {recados.length > 0 && (
        <section className="card relative overflow-hidden p-4">
          <span aria-hidden className="absolute inset-x-0 top-0 h-px bg-ion shadow-glow-ion" />
          <p className="label-instrument mb-3 flex items-center gap-1.5">
            <Megaphone size={13} className="text-ion" /> Recados do Peter
          </p>
          <ul className="flex flex-col gap-3">
            {recados.map((r) => (
              <li key={r.id} className="border-l-2 border-ion/60 pl-3">
                <p className="text-sm text-text-0">{r.body}</p>
                <p className="mt-0.5 flex items-center gap-2 text-xs text-text-2">
                  {r.when}
                  {r.link_url && (
                    <a href={r.link_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-ion">
                      abrir <ArrowUpRight size={12} />
                    </a>
                  )}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {c.recent.length > 0 && (
        <section className="card p-4">
          <p className="label-instrument mb-3">Entregas dos últimos 30 dias</p>
          <ul className="flex flex-col gap-2.5">
            {c.recent.map((t) => (
              <TaskLine key={t.id} t={t} showDate />
            ))}
          </ul>
        </section>
      )}

      {c.upcoming.length > 0 && (
        <details className="card p-4">
          <summary className="cursor-pointer list-none text-sm text-text-0">
            Próximas semanas <span className="text-text-2">· {c.upcoming.reduce((s, w) => s + w.tasks.length, 0)} planejadas</span>
          </summary>
          <div className="mt-3 flex flex-col gap-4">
            {c.upcoming.map((w) => (
              <div key={w.weekStart}>
                <p className="label-instrument mb-2">{w.label}</p>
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
    </div>
  );
}

const STATUS = {
  planejado: { label: "Planejado", cls: "text-text-2" },
  em_andamento: { label: "Em andamento", cls: "text-plasma" },
  entregue: { label: "Entregue", cls: "text-volt" },
} as const;

function TaskLine({ t, showDate }: { t: CTask; showDate?: boolean }) {
  const s = STATUS[t.status];
  return (
    <li className="flex items-start gap-3">
      <span aria-hidden className="mt-0.5 shrink-0">
        {t.status === "entregue" ? (
          <span className="flex size-6 items-center justify-center rounded-full bg-volt text-bg-0 shadow-[0_0_10px_rgba(200,255,46,0.45)]">
            <Check size={14} strokeWidth={3} />
          </span>
        ) : t.status === "em_andamento" ? (
          <span className="relative flex size-6 items-center justify-center">
            <span className="absolute inset-0 animate-ping rounded-full bg-plasma/30 [animation-duration:2s]" />
            <span className="relative size-3 rounded-full bg-plasma shadow-glow-plasma" />
          </span>
        ) : (
          <CircleDashed size={24} strokeWidth={1.5} className="text-text-2" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block text-sm ${t.status === "entregue" ? "text-text-1" : "text-text-0"}`}>{t.title}</span>
        <span className="flex flex-wrap items-center gap-x-2 text-xs">
          <span className={s.cls}>{s.label}</span>
          {t.area_name && <span className="text-text-2">· {t.area_name}</span>}
          {showDate && t.done_on && <span className="num text-text-2">· {Number(t.done_on.slice(8, 10))}/{t.done_on.slice(5, 7)}</span>}
          {t.deliverable_url && (
            <a href={t.deliverable_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 font-medium text-volt">
              Ver entrega <ArrowUpRight size={12} />
            </a>
          )}
        </span>
      </span>
    </li>
  );
}
