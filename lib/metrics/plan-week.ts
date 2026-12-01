/**
 * Planejar a semana (Fase C.2), puro e testável.
 * Distribui as próximas tarefas abertas de um projeto pelos dias úteis que faltam, sem furar a sequência
 * de cada departamento: departamentos mais prioritários escolhem primeiro e se revezam (round-robin),
 * cada dia enche até a capacidade (pela estimativa; sem estimativa conta 60 min).
 * Tarefas já planejadas para um desses dias ficam onde estão e ocupam a capacidade do dia.
 */
import type { ISODate } from "@/lib/dates";
import { orderAreaTasks, type SeqArea, type SeqTask } from "./sequence";

export interface PlanTask extends SeqTask {
  estimate_minutes: number | null;
  planned_on: ISODate | null;
}

export const DEFAULT_TASK_MINUTES = 60;

export function planWeek<T extends PlanTask>(
  tasks: readonly T[],
  areas: readonly SeqArea[],
  days: readonly ISODate[],
  capacityMinutes = 240,
): Map<string, ISODate> {
  const out = new Map<string, ISODate>();
  if (!days.length) return out;
  const cost = (t: T) => Math.max(15, t.estimate_minutes ?? DEFAULT_TASK_MINUTES);
  const open = tasks.filter((t) => t.status === "todo" || t.status === "doing");

  // capacidade já ocupada pelo que está planejado nesses dias
  const load = new Map(days.map((d) => [d, 0]));
  for (const t of open) if (t.planned_on && load.has(t.planned_on)) load.set(t.planned_on, load.get(t.planned_on)! + cost(t));

  // filas: uma por departamento (ordem da sequência) + uma para tarefas sem departamento
  const sortedAreas = [...areas].sort((a, b) => a.priority - b.priority || a.position - b.position);
  const queues: T[][] = sortedAreas.map((a) =>
    orderAreaTasks(
      open.filter((t) => t.area_id === a.id),
      a.sequential,
    ),
  );
  const known = new Set(areas.map((a) => a.id));
  queues.push(orderAreaTasks(open.filter((t) => !t.area_id || !known.has(t.area_id)), false));

  // sequência: uma etapa planejada para depois do fim da semana segura as seguintes
  const pending = queues.map((q) => q.filter((t) => !t.planned_on || !load.has(t.planned_on)));
  // dia mínimo de cada fila = dia da última etapa já planejada nela (não pode vir antes)
  const minDay = queues.map((q) => {
    const planned = q.filter((t) => t.planned_on && load.has(t.planned_on)).map((t) => t.planned_on!);
    return planned.length ? planned.sort().at(-1)! : days[0]!;
  });

  let progressed = true;
  while (progressed) {
    progressed = false;
    for (let i = 0; i < pending.length; i++) {
      const t = pending[i]![0];
      if (!t) continue;
      const day = days.find((d) => d >= minDay[i]! && load.get(d)! + cost(t) <= capacityMinutes);
      if (!day) {
        pending[i] = []; // não cabe mais nesta semana: o resto da fila espera
        continue;
      }
      out.set(t.id, day);
      load.set(day, load.get(day)! + cost(t));
      minDay[i] = day; // a próxima etapa não pode vir antes desta
      pending[i]!.shift();
      progressed = true;
    }
  }
  return out;
}

/** Dias úteis (seg–sex) de `from` até o fim da semana (domingo). */
export function workdaysLeft(from: ISODate, weekday: (d: ISODate) => number, addDays: (d: ISODate, n: number) => ISODate): ISODate[] {
  const out: ISODate[] = [];
  for (let d = from; ; d = addDays(d, 1)) {
    const wd = weekday(d);
    if (wd >= 1 && wd <= 5) out.push(d);
    if (wd === 0) break;
  }
  return out;
}
