import { notFound } from "next/navigation";
import { AreaBoard } from "@/components/projects/AreaBoard";
import { PortalPanel } from "@/components/projects/PortalPanel";
import { ProjectHeader } from "@/components/projects/ProjectHeader";
import { ProjectTime } from "@/components/projects/ProjectTime";
import { loadAreaProgress, loadAreas, loadProjects, loadProjectStats, loadTimeEntries, loadWorkTasks } from "@/lib/data/productivity";
import { loadProjectPortal } from "@/lib/data/portal";
import { addDays, startOfWeek, todayISO } from "@/lib/dates";
import { clientSees } from "@/lib/metrics/portal";

/** Projeto (Fase P/P.8): departamentos com prioridade e sequência de tarefas, horas por semana e números. */
export default async function ProjectPage(props: PageProps<"/trabalho/projeto/[id]">) {
  const { id } = await props.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const now = new Date();
  const today = todayISO(now);
  const [all, stats, tasks, entries, areas, progress, portal] = await Promise.all([
    loadProjects(true),
    loadProjectStats(now),
    loadWorkTasks(now),
    loadTimeEntries(now),
    loadAreas(id),
    loadAreaProgress(id),
    loadProjectPortal(id),
  ]);
  const project = all.find((p) => p.id === id);
  if (!project) notFound();
  const mine = tasks.open.filter((t) => t.project_id === id);
  const areaVisible = new Map(areas.map((a) => [a.id, a.client_visible]));
  const week = { start: startOfWeek(today), end: addDays(startOfWeek(today), 6) };
  const visibleCount = mine.filter((t) => clientSees(t, t.area_id ? areaVisible.get(t.area_id) : null)).length;
  const plannedThisWeek = mine.filter((t) => t.planned_on && t.planned_on >= week.start && t.planned_on <= week.end).length;
  const s = stats.find((p) => p.id === id) ?? { minutesWeek: 0, minutesMonth: 0, minutesTotal: 0, openTasks: 0, doneTasks: 0 };

  return (
    <>
      <ProjectHeader project={project} />
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start">
        <section aria-label="Departamentos e tarefas" className="lg:order-2">
          <AreaBoard
            project={project}
            areas={areas}
            tasks={mine}
            portalOn={Boolean(portal.client)}
            progress={progress}
            allProjects={all.filter((p) => p.status !== "archived")}
          />
        </section>
        <div className="flex flex-col gap-6 lg:order-1">
          <PortalPanel
            projectId={id}
            projectName={project.name}
            portal={portal}
            visibleCount={visibleCount}
            plannedThisWeek={plannedThisWeek}
            serverNow={now.toISOString()}
          />
          <ProjectTime
            entries={entries.filter((e) => e.project_id === id)}
            today={today}
            serverNow={now.toISOString()}
            weeklyGoalHours={project.weekly_hours_goal}
            stats={s}
          />
        </div>
      </div>
    </>
  );
}
