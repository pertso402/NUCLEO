import { redirect } from "next/navigation";
import { AutoRefresh } from "@/components/AutoRefresh";
import { CronogramaView, type Recado } from "@/components/CronogramaView";
import { buildCronograma, isoInSP, type CTask } from "@/lib/cronograma";
import { getClient, getLogin, listTasks, listUpdates, touch } from "@/lib/db";
import { demoData } from "@/lib/demo";
import { requireSession } from "@/lib/session";

export const dynamic = "force-dynamic";

function when(d: Date, now: Date): string {
  const min = Math.round((now.getTime() - d.getTime()) / 60_000);
  if (min < 60) return min <= 1 ? "agora" : `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const days = Math.round(h / 24);
  return days === 1 ? "ontem" : `há ${days} dias`;
}

export default async function CronogramaPage(props: PageProps<"/">) {
  const now = new Date();
  const today = isoInSP(now);

  // Vitrine local com dados fictícios (só em desenvolvimento): /?demo=1
  if (process.env.NODE_ENV !== "production" && (await props.searchParams).demo === "1") {
    const d = demoData(today);
    return <CronogramaView clientName={d.clientName} c={buildCronograma(d.tasks, today)} recados={d.recados} />;
  }

  const session = await requireSession();
  const [login, client] = await Promise.all([getLogin(session.loginId), getClient(session.clientId)]);
  // login desativado, cliente desligado ou trocado: a sessão morre na hora
  if (!login || !client || login.client_id !== session.clientId) redirect("/sair");

  const [rows, updates] = await Promise.all([listTasks(client.id), listUpdates(client.id), touch(login.id, "/")]);
  const tasks: CTask[] = rows.map((r) => ({
    id: r.id,
    title: r.title,
    status: r.status,
    project_name: r.project_name,
    area_name: r.area_name,
    area_position: r.area_position,
    planned_on: r.planned_on,
    due_on: r.due_on,
    done_on: r.completed_at ? isoInSP(r.completed_at) : null,
    deliverable_url: r.deliverable_url,
    sequence: r.sequence,
  }));
  const recados: Recado[] = updates.map((u) => ({ id: u.id, body: u.body, link_url: u.link_url, when: when(u.created_at, now) }));

  return (
    <>
      <AutoRefresh />
      <CronogramaView clientName={client.name} c={buildCronograma(tasks, today)} recados={recados} />
    </>
  );
}
