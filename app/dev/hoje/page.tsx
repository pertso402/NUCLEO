import { notFound } from "next/navigation";
import { FocusPill } from "@/components/focus/FocusPill";
import { FocusProvider } from "@/components/focus/FocusProvider";
import { HojeView } from "@/components/hoje/HojeView";
import { GridBackground } from "@/components/hud/GridBackground";
import { TabBar } from "@/components/ui/TabBar";
import { formatLongDate, todayISO } from "@/lib/dates";
import { DEFAULT_POMODORO } from "@/lib/metrics/pomodoro";

/** Vitrine da tela Hoje com dados fictícios (404 em produção). `?vazio=1` = sem tarefas. Não use os botões: falam com o banco. */
export default async function DevHojePage(props: PageProps<"/dev/hoje">) {
  if (process.env.NODE_ENV === "production") notFound();
  const sp = await props.searchParams;
  const empty = sp.vazio === "1";
  const now = new Date();
  const today = todayISO(now);
  const it = (n: number, title: string, projectName: string | null, color: string, areaName: string | null, why: string, urgent = false) => ({
    id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    title,
    project_id: null,
    projectName,
    color,
    areaName,
    why,
    urgent,
  });
  return (
    <FocusProvider state={{ open: null, config: DEFAULT_POMODORO, todayMinutes: 95, todayPomodoros: 2, focusGoalMinutes: 240, projects: [], serverNow: now.getTime() }}>
      <GridBackground />
      <main className="mx-auto w-full max-w-content px-4 pt-6 pb-32 lg:px-8">
        <HojeView
          data={{
            greeting: "Boa tarde, Peter",
            dateLabel: formatLongDate(today),
            items: empty
              ? []
              : [
                  it(1, "Responder orçamentos de eventos", "Choppatinhas", "#FBBF24", "Comercial", "urgente", true),
                  it(2, "Definir a oferta da semana", "Choppatinhas", "#FBBF24", "Marketing", "próxima etapa"),
                  it(3, "Proposta para Sorveteria Gelato", "ARTe", "#A78BFA", null, "vence hoje"),
                  it(4, "Fotos dos produtos novos", "Padaria Pão Quente", "#22D3EE", null, "atrasada", true),
                ],
            openCount: 23,
            milestone: { title: "R$ 10 mil em novembro", pct: 0.62, remainingCents: 380000, achieved: false },
            followups: 3,
            habits: [
              { id: "h1", name: "Academia", done: true },
              { id: "h2", name: "Leitura", done: false },
              { id: "h3", name: "Meditação", done: false },
            ],
            today,
          }}
        />
      </main>
      <FocusPill />
      <TabBar />
    </FocusProvider>
  );
}
