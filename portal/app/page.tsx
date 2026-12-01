import { redirect } from "next/navigation";
import { AutoRefresh } from "@/components/AutoRefresh";
import { CronogramaView, type Recado } from "@/components/CronogramaView";
import { ResultadosView } from "@/components/ResultadosView";
import { Shell, Tabs } from "@/components/Shell";
import { buildCronograma, isoInSP, type CTask } from "@/lib/cronograma";
import { getClient, getLogin, listTasks, listUpdates, touch } from "@/lib/db";
import { demoData, demoPedidos } from "@/lib/demo";
import { erpConfigured, loadPedidos, loadTopItens } from "@/lib/erp";
import { ranges, resumir, type Periodo } from "@/lib/resultados";
import { requireSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const { currentClient } = await import("@/lib/brand");
  const c = await currentClient();
  return { title: c?.name ?? "Acompanhamento" };
}

function when(d: Date, now: Date): string {
  const min = Math.round((now.getTime() - d.getTime()) / 60_000);
  if (min < 60) return min <= 1 ? "agora" : `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const days = Math.round(h / 24);
  return days === 1 ? "ontem" : `há ${days} dias`;
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const PERIODOS: Periodo[] = ["semana", "mes", "30d"];

export default async function HomePage(props: PageProps<"/">) {
  const sp = await props.searchParams;
  const now = new Date();
  const today = isoInSP(now);
  const aba = one(sp.aba) === "resultados" ? "resultados" : "cronograma";
  const periodo = (PERIODOS.includes(one(sp.p) as Periodo) ? one(sp.p) : "30d") as Periodo;

  // Vitrine local com dados fictícios (só em desenvolvimento): /?demo=1 (&aba=resultados)
  if (process.env.NODE_ENV !== "production" && one(sp.demo) === "1") {
    const d = demoData(today);
    if (aba === "resultados") {
      const { cur, prev } = ranges(periodo, today);
      const rows = demoPedidos(today);
      return (
        <Shell clientName={d.clientName} tabs={<Tabs active="resultados" />} title="Resultados">
          <ResultadosView periodo={periodo} range={cur} cur={resumir(rows, cur)} prev={resumir(rows, prev)} top={d.top} configured />
        </Shell>
      );
    }
    return <CronogramaView clientName={d.clientName} tabs={<Tabs active="cronograma" />} c={buildCronograma(d.tasks, today)} recados={d.recados} />;
  }

  const session = await requireSession();
  const [login, client] = await Promise.all([getLogin(session.loginId), getClient(session.clientId)]);
  // login desativado, cliente desligado ou trocado: a sessão morre na hora
  if (!login || !client || login.client_id !== session.clientId) redirect("/sair");

  const hasResults = client.modules.includes("resultados");
  const tabs = hasResults ? <Tabs active={aba} /> : undefined;

  if (aba === "resultados" && hasResults) {
    const { cur, prev } = ranges(periodo, today);
    const source = client.erp_source ?? "";
    const [rows, top] = await Promise.all([
      loadPedidos(source, prev.start, cur.end).catch(() => []),
      loadTopItens(source, cur).catch(() => []),
      touch(login.id, `/resultados?p=${periodo}`),
    ]);
    return (
      <>
        <AutoRefresh seconds={60} />
        <Shell clientName={client.name} brandColor={client.brand_color} logoUrl={client.logo_url} tabs={tabs} title="Resultados">
          <ResultadosView periodo={periodo} range={cur} cur={resumir(rows, cur)} prev={resumir(rows, prev)} top={top} configured={erpConfigured(client.erp_source)} />
        </Shell>
      </>
    );
  }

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
      <CronogramaView
        clientName={client.name}
        brandColor={client.brand_color}
        logoUrl={client.logo_url}
        tabs={tabs}
        c={buildCronograma(tasks, today)}
        recados={recados}
      />
    </>
  );
}
