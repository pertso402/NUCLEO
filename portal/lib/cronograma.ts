/**
 * Cronograma do cliente (puro, testável). Datas de calendário em ISO no fuso de São Paulo.
 * - Semana: o que está planejado (planned_on) ou vence (due_on) de seg a dom; entregas da semana contam no dia em que saíram.
 * - Na fila: próximas etapas sem data nesta semana, na ordem da sequência de cada departamento.
 * - Próximas semanas: até o fim do mês que vem, agrupado por semana.
 * - Entregas recentes: últimos 30 dias, mais nova primeiro.
 */

export type Status = "planejado" | "em_andamento" | "entregue";

export interface CTask {
  id: string;
  title: string;
  status: Status;
  project_name: string;
  area_name: string | null;
  area_position: number | null;
  planned_on: string | null;
  due_on: string | null;
  /** Dia (ISO, SP) em que foi entregue. */
  done_on: string | null;
  deliverable_url: string | null;
  sequence: number | null;
}

export interface Day {
  date: string;
  label: string;
  isToday: boolean;
  tasks: CTask[];
}

export interface Cronograma {
  week: { start: string; end: string; days: Day[]; total: number; done: number };
  queue: CTask[];
  upcoming: { weekStart: string; label: string; tasks: CTask[] }[];
  recent: CTask[];
  /** Quantas em andamento agora (destaque no topo). */
  doing: number;
}

const WD = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

const toUTC = (iso: string) => new Date(`${iso}T12:00:00Z`);
export const addDays = (iso: string, n: number) => {
  const d = toUTC(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export const weekStartOf = (iso: string) => addDays(iso, -((toUTC(iso).getUTCDay() + 6) % 7));
export const dayLabel = (iso: string) => `${WD[toUTC(iso).getUTCDay()]} ${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;
const shortDate = (iso: string) => `${Number(iso.slice(8, 10))}/${iso.slice(5, 7)}`;

/** Dia em que a tarefa entra no calendário (entregue: quando saiu; aberta: planejado, senão prazo). */
export function dateOf(t: CTask): string | null {
  if (t.status === "entregue") return t.done_on ?? t.planned_on ?? t.due_on;
  return t.planned_on ?? t.due_on;
}

export function buildCronograma(tasks: readonly CTask[], today: string): Cronograma {
  const start = weekStartOf(today);
  const end = addDays(start, 6);

  // atrasadas (abertas com data antes da semana) aparecem hoje, para não sumirem
  const placed = tasks.map((t) => {
    const d = dateOf(t);
    const late = t.status !== "entregue" && d !== null && d < start;
    return { t, d: late ? today : d };
  });

  const order = (a: CTask, b: CTask) =>
    Number(b.status === "em_andamento") - Number(a.status === "em_andamento") ||
    Number(a.status === "entregue") - Number(b.status === "entregue") ||
    (a.area_position ?? 99) - (b.area_position ?? 99) ||
    (a.sequence ?? 9999) - (b.sequence ?? 9999) ||
    a.title.localeCompare(b.title, "pt-BR");

  const days: Day[] = [];
  for (let i = 0; i < 7; i++) {
    const date = addDays(start, i);
    const dayTasks = placed.filter((p) => p.d === date).map((p) => p.t).sort(order);
    const weekend = i >= 5;
    if (weekend && dayTasks.length === 0) continue; // fim de semana só aparece se tiver algo
    days.push({ date, label: dayLabel(date), isToday: date === today, tasks: dayTasks });
  }
  const weekTasks = days.flatMap((d) => d.tasks);

  const queue = tasks
    .filter((t) => t.status !== "entregue" && !dateOf(t))
    .sort((a, b) => (a.area_position ?? 99) - (b.area_position ?? 99) || (a.sequence ?? 9999) - (b.sequence ?? 9999))
    .slice(0, 8);

  // próximas semanas: até o fim do mês seguinte
  const horizon = (() => {
    const d = toUTC(today);
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 2, 0)).toISOString().slice(0, 10);
  })();
  const later = placed.filter((p) => p.t.status !== "entregue" && p.d && p.d > end && p.d <= horizon);
  const byWeek = new Map<string, CTask[]>();
  for (const p of later) {
    const w = weekStartOf(p.d!);
    byWeek.set(w, [...(byWeek.get(w) ?? []), p.t]);
  }
  const upcoming = [...byWeek.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([w, list]) => ({
      weekStart: w,
      label: w === addDays(start, 7) ? `Semana que vem · ${shortDate(w)}–${shortDate(addDays(w, 6))}` : `${shortDate(w)} – ${shortDate(addDays(w, 6))}`,
      tasks: [...list].sort(order),
    }));

  const recentFrom = addDays(today, -30);
  const recent = tasks
    .filter((t) => t.status === "entregue" && t.done_on && t.done_on >= recentFrom)
    .sort((a, b) => (b.done_on ?? "").localeCompare(a.done_on ?? ""))
    .slice(0, 12);

  return {
    week: { start, end, days, total: weekTasks.length, done: weekTasks.filter((t) => t.status === "entregue").length },
    queue,
    upcoming,
    recent,
    doing: tasks.filter((t) => t.status === "em_andamento").length,
  };
}

/** Data de hoje e de um instante no fuso de São Paulo. */
export function isoInSP(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);
}

export function weekTitle(start: string, end: string): string {
  return `${shortDate(start)} a ${shortDate(end)}`;
}
