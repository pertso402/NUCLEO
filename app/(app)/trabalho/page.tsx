import { FocusPanel } from "@/components/focus/FocusPanel";
import { ProjectGrid } from "@/components/projects/ProjectGrid";
import { HabitBoard } from "@/components/routine/HabitBoard";
import { RotinaTabs } from "@/components/routine/RotinaTabs";
import { TaskBoard } from "@/components/routine/TaskBoard";
import { TimeAnalytics } from "@/components/time/TimeAnalytics";
import { PageHeader } from "@/components/ui/PageHeader";
import { loadAreas, loadFocus, loadProjects, loadProjectStats, loadTimeEntries, loadWorkTasks } from "@/lib/data/productivity";
import { loadHabits, type RotinaTab } from "@/lib/data/routine";
import { todayISO } from "@/lib/dates";

const TABS: RotinaTab[] = ["tarefas", "projetos", "foco", "tempo", "habitos"];
function tabOf(v: string | string[] | undefined): RotinaTab {
  const s = Array.isArray(v) ? v[0] : v;
  return TABS.includes(s as RotinaTab) ? (s as RotinaTab) : "projetos";
}

const TITLE: Record<RotinaTab, string> = {
  projetos: "Trabalho",
  tarefas: "Trabalho",
  tempo: "Trabalho",
  foco: "Foco",
  habitos: "Hábitos",
};

/**
 * Trabalho (repaginada 01/12): Projetos (padrão) · Tarefas · Tempo.
 * Foco e Hábitos abrem por URL (pílula do foco e menu "Mais"), sem aba própria. Só carrega a aba aberta.
 */
export default async function TrabalhoPage(props: PageProps<"/trabalho">) {
  const tab = tabOf((await props.searchParams).aba);
  const now = new Date();
  const today = todayISO(now);

  let body: React.ReactNode;
  if (tab === "habitos") {
    const d = await loadHabits(today);
    body = <HabitBoard habits={d.habits} logs={d.logs} today={today} />;
  } else if (tab === "tarefas") {
    const [tasks, projects, areas] = await Promise.all([loadWorkTasks(now), loadProjects(), loadAreas()]);
    body = <TaskBoard open={tasks.open} doneToday={tasks.doneToday} today={today} projects={projects} areas={areas} />;
    body = <ProjectGrid projects={await loadProjectStats(now)} today={today} />;
  } else if (tab === "foco") {
    const [tasks, focus, areas] = await Promise.all([loadWorkTasks(now), loadFocus(now), loadAreas()]);
    body = <FocusPanel tasks={tasks.open} areas={areas} focusGoalMinutes={focus.focusGoalMinutes} />;
  } else if (tab === "tempo") {
    const [entries, projects, focus] = await Promise.all([loadTimeEntries(now), loadProjects(true), loadFocus(now)]);
    body = (
      <TimeAnalytics entries={entries} projects={projects} today={today} serverNow={now.toISOString()} focusGoalMinutes={focus.focusGoalMinutes} />
    );
  } else {
    body = <ProjectGrid projects={await loadProjectStats(now)} today={today} />;
  }

  return (
    <>
      <PageHeader title={TITLE[tab]} />
      {tab !== "foco" && tab !== "habitos" && <RotinaTabs active={tab} />}
      {body}
    </>
  );
}
