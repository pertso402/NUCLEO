"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { Check, ChevronRight, Play, SkipForward, Square, Timer } from "lucide-react";
import { useFocus } from "@/components/focus/FocusProvider";
import { cn } from "@/lib/cn";
import { formatClock } from "@/lib/metrics/pomodoro";
import { fmtHours } from "@/lib/metrics/time";
import { formatCompactBRL } from "@/lib/money";
import { setHabitDay, setTaskDone } from "@/app/(app)/trabalho/actions";

export interface HojeItem {
  id: string;
  title: string;
  project_id: string | null;
  projectName: string | null;
  color: string;
  areaName: string | null;
  /** Por que está aqui, em 1–2 palavras. */
  why: string;
  urgent: boolean;
}

export interface HojeData {
  greeting: string;
  dateLabel: string;
  items: HojeItem[];
  openCount: number;
  milestone: { title: string; pct: number; remainingCents: number; achieved: boolean } | null;
  followups: number;
  habits: { id: string; name: string; done: boolean }[];
  today: string;
}

/**
 * Hoje (repaginada 01/12): uma coisa grande pra fazer agora, mais 3 na fila,
 * três números do dia e os hábitos. Nada além disso.
 */
export function HojeView({ data }: { data: HojeData }) {
  const f = useFocus();
  const [skip, setSkip] = useState(0);
  const [, start] = useTransition();
  const [items, removeItem] = useOptimistic(data.items, (s, id: string) => s.filter((x) => x.id !== id));
  const [habits, toggleHabit] = useOptimistic(data.habits, (s, id: string) => s.map((h) => (h.id === id ? { ...h, done: !h.done } : h)));

  const queue = [...items.slice(skip), ...items.slice(0, skip)];
  const main = queue[0];
  const rest = queue.slice(1, 4);
  const running = f.view.mode === "timer" || f.view.mode === "pomodoro";

  const done = (id: string) =>
    start(async () => {
      removeItem(id);
      await setTaskDone(id, true);
    });
  const focus = (it: HojeItem) => f.start({ kind: "pomodoro", task_id: it.id, project_id: it.project_id, label: it.title });

  const focusMin = f.todayMinutes + (f.view.mode === "timer" ? f.view.elapsedMs / 60_000 : f.view.mode === "pomodoro" ? (f.view.totalMs - f.view.remainingMs) / 60_000 : 0);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <header>
        <p className="text-sm text-text-2 first-letter:uppercase">{data.dateLabel}</p>
        <h1 className="font-display text-xl text-text-0">{data.greeting}</h1>
      </header>

      {/* 1 — agora */}
      {running ? (
        <section className="edge-light relative overflow-hidden rounded-lg border border-plasma/50 bg-bg-2/90 p-5 shadow-[0_0_32px_rgba(124,92,255,0.18)]">
          <p className="label-instrument flex items-center gap-1.5 text-plasma">
            <Timer size={13} strokeWidth={2} aria-hidden /> Focando agora
          </p>
          <p className="mt-2 text-lg text-text-0">{f.view.mode !== "idle" && f.view.mode !== "break" ? f.view.entry.label || "Foco livre" : ""}</p>
          <p className="num mt-1 font-display text-3xl text-text-0 tabular-nums">
            {f.view.mode === "pomodoro" ? formatClock(f.view.remainingMs) : f.view.mode === "timer" ? formatClock(f.view.elapsedMs) : ""}
          </p>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={f.stop}
              className="flex h-11 items-center gap-2 rounded-sm border border-line-strong px-4 text-sm text-text-0 transition-transform duration-150 active:scale-95"
            >
              <Square size={15} strokeWidth={2} /> Parar
            </button>
            <Link href="/trabalho?aba=foco" className="flex h-11 items-center px-3 text-sm text-text-1 hover:text-text-0">
              Abrir relógio
            </Link>
          </div>
        </section>
      ) : main ? (
        <section className="edge-light relative overflow-hidden rounded-lg border border-volt/40 bg-bg-2/90 p-5 shadow-[0_0_32px_rgba(200,255,46,0.08)]">
          <span aria-hidden className="absolute inset-x-0 top-0 h-0.5 bg-volt shadow-glow-volt" />
          <p className="label-instrument">Faça agora</p>
          <h2 className="mt-2 text-xl leading-snug font-semibold text-text-0">{main.title}</h2>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-text-2">
            <span aria-hidden className="size-2 rounded-full" style={{ background: main.color }} />
            {main.projectName ?? "Sem projeto"}
            {main.areaName && ` › ${main.areaName}`}
            <span className={main.urgent ? "text-ember" : ""}> · {main.why}</span>
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => focus(main)}
              disabled={f.pending}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-sm bg-plasma px-4 whitespace-nowrap text-sm font-semibold text-text-0 shadow-glow-plasma transition-transform duration-150 active:scale-95 sm:flex-none"
            >
              <Play size={16} strokeWidth={2.25} /> Focar <span className="hidden sm:inline">{f.config.focusMinutes} min</span>
            </button>
            <button
              type="button"
              onClick={() => done(main.id)}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-sm border border-volt/50 px-4 whitespace-nowrap text-sm font-semibold text-volt transition-transform duration-150 active:scale-95 sm:flex-none"
            >
              <Check size={16} strokeWidth={2.5} /> Feito
            </button>
            {items.length > 1 && (
              <button
                type="button"
                onClick={() => setSkip((skip + 1) % items.length)}
                aria-label="Pular para a próxima"
                className="flex h-12 items-center gap-1.5 px-3 text-sm text-text-2 hover:text-text-0"
              >
                <SkipForward size={15} strokeWidth={1.75} /> <span className="hidden sm:inline">Pular</span>
              </button>
            )}
          </div>
        </section>
      ) : (
        <section className="rounded-lg border border-dashed border-line p-6 text-center">
          <p className="text-lg text-text-0">Tudo em dia.</p>
          <p className="mt-1 text-sm text-text-2">Nada urgente nem próximo de nenhuma sequência.</p>
          <Link href="/trabalho" className="mt-4 inline-flex h-10 items-center gap-1 text-sm text-volt">
            Ver projetos <ChevronRight size={16} />
          </Link>
        </section>
      )}

      {/* 2 — depois */}
      {rest.length > 0 && (
        <section aria-label="Depois">
          <h3 className="label-instrument mb-2">Depois</h3>
          <ul className="flex flex-col divide-y divide-line rounded-md border border-line bg-bg-2/60">
            {rest.map((it) => (
              <li key={it.id} className="flex items-center gap-3 px-3 py-2.5">
                <button
                  type="button"
                  aria-label={`Concluir: ${it.title}`}
                  onClick={() => done(it.id)}
                  className="flex size-6 shrink-0 rounded-full border border-line-strong transition-[border-color,background-color,transform] duration-150 hover:border-volt hover:bg-volt/10 active:scale-90"
                />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm text-text-0">{it.title}</span>
                  <span className="flex items-center gap-1.5 truncate text-xs text-text-2">
                    <span aria-hidden className="size-1.5 shrink-0 rounded-full" style={{ background: it.color }} />
                    {it.projectName ?? "Sem projeto"}
                    {it.areaName && ` › ${it.areaName}`}
                  </span>
                </span>
                <button
                  type="button"
                  aria-label={`Focar em ${it.title}`}
                  onClick={() => focus(it)}
                  className="flex size-9 shrink-0 items-center justify-center rounded-full text-plasma transition-[background-color,transform] duration-150 hover:bg-plasma/15 active:scale-90"
                >
                  <Play size={15} strokeWidth={2} />
                </button>
              </li>
            ))}
          </ul>
          {data.openCount > items.length && (
            <Link href="/trabalho?aba=tarefas" className="mt-2 inline-flex items-center gap-1 text-xs text-text-2 hover:text-text-0">
              Ver todas as {data.openCount} tarefas <ChevronRight size={14} />
            </Link>
          )}
        </section>
      )}

      {/* 3 — números do dia */}
      <section aria-label="Números do dia" className="grid grid-cols-3 gap-2">
        <Stat href="/trabalho?aba=tempo" label="Foco" value={fmtHours(focusMin)} sub={`de ${fmtHours(f.focusGoalMinutes)}`} pct={focusMin / Math.max(1, f.focusGoalMinutes)} tone="plasma" />
        {data.milestone ? (
          <Stat
            href="/dinheiro"
            label="Meta do mês"
            value={`${Math.round(data.milestone.pct * 100)}%`}
            sub={data.milestone.achieved ? "batida" : `faltam ${formatCompactBRL(data.milestone.remainingCents)}`}
            pct={data.milestone.pct}
            tone="volt"
          />
        ) : (
          <Stat href="/marcos" label="Meta do mês" value="—" sub="criar meta" pct={0} tone="volt" />
        )}
        <Stat
          href="/pipeline"
          label="Clientes"
          value={String(data.followups)}
          sub={data.followups === 1 ? "pra chamar" : "pra chamar"}
          pct={null}
          tone={data.followups > 0 ? "ember" : "none"}
        />
      </section>

      {/* 4 — hábitos */}
      {habits.length > 0 && (
        <section aria-label="Hábitos de hoje">
          <h3 className="label-instrument mb-2">Hábitos</h3>
          <div className="flex flex-wrap gap-2">
            {habits.map((h) => (
              <button
                key={h.id}
                type="button"
                aria-pressed={h.done}
                onClick={() =>
                  start(async () => {
                    toggleHabit(h.id);
                    await setHabitDay(h.id, data.today, !h.done);
                  })
                }
                className={cn(
                  "flex h-10 items-center gap-1.5 rounded-full border px-4 text-sm transition-[background-color,border-color,color,transform] duration-150 active:scale-95",
                  h.done ? "border-volt/60 bg-volt/15 text-volt" : "border-line text-text-1 hover:text-text-0",
                )}
              >
                {h.done && <Check size={14} strokeWidth={2.5} />}
                {h.name}
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function Stat({
  href,
  label,
  value,
  sub,
  pct,
  tone,
}: {
  href: string;
  label: string;
  value: string;
  sub: string;
  pct: number | null;
  tone: "plasma" | "volt" | "ember" | "none";
}) {
  const bar = { plasma: "bg-plasma", volt: "bg-volt", ember: "bg-ember", none: "bg-text-2" }[tone];
  return (
    <Link href={href} className="edge-light flex flex-col gap-0.5 rounded-md border border-line bg-bg-2/80 p-3 transition-[border-color,transform] duration-150 hover:border-line-strong active:scale-[0.97]">
      <span className="text-xs text-text-2">{label}</span>
      <span className={cn("num font-display text-xl", tone === "ember" ? "text-ember" : "text-text-0")}>{value}</span>
      <span className="truncate text-xs text-text-2">{sub}</span>
      {pct !== null && (
        <span className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/5">
          <span className={cn("block h-full origin-left rounded-full", bar)} style={{ transform: `scaleX(${Math.min(1, Math.max(0, pct))})` }} />
        </span>
      )}
    </Link>
  );
}
