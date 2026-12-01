import { FunnelPanel } from "@/components/pipeline/FunnelPanel";
import { PipelineAnalytics } from "@/components/pipeline/PipelineAnalytics";
import { PipelineBoard } from "@/components/pipeline/PipelineBoard";
import { MobileFold } from "@/components/ui/MobileFold";
import { PageHeader } from "@/components/ui/PageHeader";
import { loadFunnel } from "@/lib/data/funnel";
import { loadBoard } from "@/lib/data/pipeline";
import { loadAnalytics } from "@/lib/data/pipeline-analytics";
import { todayISO } from "@/lib/dates";

/** Clientes (antigo Pipeline): quadro de leads primeiro; funil e análises recolhidos no celular. */
export default async function PipelinePage(props: PageProps<"/pipeline">) {
  const sp = await props.searchParams;
  const leadParam = Array.isArray(sp.lead) ? sp.lead[0] : sp.lead;
  const now = new Date();
  const [funnel, leads, analytics] = await Promise.all([loadFunnel(now), loadBoard(now), loadAnalytics(now)]);
  return (
    <>
      <PageHeader title="Clientes" />
      <div className="flex flex-col gap-5">
        <PipelineBoard leads={leads} today={todayISO(now)} nowIso={now.toISOString()} initialOpenId={leadParam ?? null} />
        <MobileFold label="Ver funil e números">
          <FunnelPanel data={funnel} />
          <PipelineAnalytics data={analytics} />
        </MobileFold>
      </div>
    </>
  );
}
