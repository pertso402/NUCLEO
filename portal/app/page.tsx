import { redirect } from "next/navigation";
import { CronogramaApp } from "@/components/CronogramaApp";
import type { Recado } from "@/components/CronogramaView";
import { PainelApp, type Aba } from "@/components/painel/PainelApp";
import { buildCronograma, isoInSP, type CTask } from "@/lib/cronograma";
import { getClient, getLogin, listTasks, listUpdates, touch, type TaskRow } from "@/lib/db";
import { demoDados, demoData } from "@/lib/demo";
import { loadPainel } from "@/lib/erp";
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

const toTask = (r: TaskRow): CTask => ({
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
});

const ABAS: Aba[] = ["hoje", "vendas", "clientes", "financeiro", "arte"];
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const hourSP = (d: Date) => Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", hour: "numeric", hour12: false }).format(d)) % 24;

/**
 * Uma ida ao servidor por visita: sessão, cronograma, recados e (se tiver Resultados) o painel inteiro do ERP,
 * tudo em paralelo. O resto da navegação acontece no aparelho.
 */
export default async function HomePage(props: PageProps<"/">) {
  const sp = await props.searchParams;
  const now = new Date();
  const today = isoInSP(now);
  const aba = (ABAS.includes(one(sp.aba) as Aba) ? one(sp.aba) : "hoje") as Aba;

  // Vitrine local com dados fictícios (só em desenvolvimento): /?demo=1 (&simples=1 = cliente só com cronograma)
  if (process.env.NODE_ENV !== "production" && one(sp.demo) === "1") {
    const d = demoData(today);
    const c = buildCronograma(d.tasks, today);
    if (one(sp.simples) === "1") return <CronogramaApp clientName="Padaria Pão Quente" c={c} recados={d.recados} />;
    return <PainelApp clientName={d.clientName} logoUrl={null} dados={demoDados(today)} cronograma={c} recados={d.recados} today={today} horaAgora={hourSP(now)} initialAba={aba} />;
  }

  const session = await requireSession();
  const [login, client] = await Promise.all([getLogin(session.loginId), getClient(session.clientId)]);
  // login desativado, cliente desligado ou trocado: a sessão morre na hora
  if (!login || !client || login.client_id !== session.clientId) redirect("/sair");

  const hasResults = client.modules.includes("resultados") && Boolean(client.erp_source);
  const [rows, updates, dados] = await Promise.all([
    listTasks(client.id),
    listUpdates(client.id),
    hasResults ? loadPainel(client.erp_source!, today).catch((e) => (console.error("painel ERP", e), null)) : Promise.resolve(null),
    touch(login.id, `/${aba}`),
  ]);
  const c = buildCronograma(rows.map(toTask), today);
  const recados: Recado[] = updates.map((u) => ({ id: u.id, body: u.body, link_url: u.link_url, when: when(u.created_at, now) }));

  if (!hasResults) return <CronogramaApp clientName={client.name} logoUrl={client.logo_url} c={c} recados={recados} />;
  return (
    <PainelApp
      clientName={client.name}
      logoUrl={client.logo_url}
      dados={dados}
      cronograma={c}
      recados={recados}
      today={today}
      horaAgora={hourSP(now)}
      initialAba={aba}
    />
  );
}
