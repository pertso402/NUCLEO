import { HojeView, type HojeItem } from "@/components/hoje/HojeView";
import { getHighlightMilestone } from "@/lib/data/comando";
import { loadFollowups } from "@/lib/data/followups";
import { loadAreas, loadProjects, loadWorkTasks } from "@/lib/data/productivity";
import { loadHabits } from "@/lib/data/routine";
import { formatLongDate, hourInSP, todayISO } from "@/lib/dates";
import { bucketTasks } from "@/lib/metrics/routine";
import { doNow } from "@/lib/metrics/sequence";
import { projectHex } from "@/lib/projects-palette";

function greeting(hour: number): string {
  if (hour < 12) return "Bom dia, Peter";
  if (hour < 18) return "Boa tarde, Peter";
  return "Boa noite, Peter";
}

/**
 * Hoje (repaginada 01/12): a próxima ação em destaque. A fila é o "Fazer agora"
 * (Agora · fazendo · próxima de cada sequência) e, depois, o que vence hoje ou está atrasado.
 */
export default async function HojePage() {
  const now = new Date();
  const today = todayISO(now);
  const [tasks, areas, projects, highlight, followups, habits] = await Promise.all([
    loadWorkTasks(now),
    loadAreas(),
    loadProjects(),
    getHighlightMilestone(now),
    loadFollowups(now),
    loadHabits(today),
  ]);

  const active = projects.filter((p) => p.status === "active");
  const projectById = new Map(projects.map((p) => [p.id, p]));
  const areaById = new Map(areas.map((a) => [a.id, a]));
  const first = doNow(tasks.open, areas, active, 8);
  const seen = new Set(first.map((x) => x.task.id));
  const dueToday = bucketTasks(tasks.open, today).hoje.filter((t) => !seen.has(t.id));

  const WHY = { agora: "urgente", fazendo: "em andamento", proxima: "próxima etapa" } as const;
  const item = (t: (typeof tasks.open)[number], why: string, urgent: boolean): HojeItem => {
    const p = t.project_id ? projectById.get(t.project_id) : null;
    return {
      id: t.id,
      title: t.title,
      project_id: t.project_id,
      projectName: p?.name ?? null,
      color: projectHex(p?.color),
      areaName: t.area_id ? (areaById.get(t.area_id)?.name ?? null) : null,
      why,
      urgent,
    };
  };
  const items = [
    ...first.map((x) => item(x.task, WHY[x.reason], x.reason === "agora")),
    ...dueToday.map((t) => item(t, t.due_on && t.due_on < today ? "atrasada" : "vence hoje", Boolean(t.due_on && t.due_on < today))),
  ].slice(0, 10);

  return (
    <HojeView
      data={{
        greeting: greeting(hourInSP(now)),
        dateLabel: formatLongDate(today),
        items,
        openCount: tasks.open.length,
        milestone: highlight
          ? { title: highlight.milestone.title, pct: highlight.pace.pct, remainingCents: Number(highlight.pace.remainingCents), achieved: highlight.pace.achieved }
          : null,
        followups: followups.filter((x) => x.kind !== "stale").length,
        habits: habits.habits.map((h) => ({ id: h.id, name: h.name, done: (habits.logs[h.id] ?? []).includes(today) })),
        today,
      }}
    />
  );
}
