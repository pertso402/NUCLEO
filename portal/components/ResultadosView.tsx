import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Megaphone, Repeat2, Receipt, ShoppingBag, Wallet } from "lucide-react";
import { delta, formatBRL, PERIODO_LABEL, type ItemRow, type Periodo, type Range, type Resumo } from "@/lib/resultados";

const WD = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const dm = (iso: string) => `${Number(iso.slice(8, 10))}/${iso.slice(5, 7)}`;

/**
 * Resultados do negócio (só para quem tem ERP ligado): faturamento, pedidos, ticket, recompra e anúncio
 * do período, comparados com o período anterior; vendas por dia, por canal, entrega × retirada, pagamento e
 * mais vendidos. Custos e líquido entram quando as tabelas de custo do ERP forem ligadas.
 */
export function ResultadosView({
  periodo,
  cur,
  prev,
  range,
  top,
  configured,
}: {
  periodo: Periodo;
  cur: Resumo;
  prev: Resumo;
  range: Range;
  top: ItemRow[];
  configured: boolean;
}) {
  if (!configured) {
    return (
      <section className="rounded-2xl bg-white p-6 text-center shadow-sm">
        <p className="font-semibold">Os números estão sendo ligados.</p>
        <p className="mt-1 text-sm text-ink-2">Assim que a conexão com o sistema de vendas terminar, eles aparecem aqui.</p>
      </section>
    );
  }
  const maxDia = Math.max(1, ...cur.porDia.map((d) => d.cents));
  const maxCanal = Math.max(1, ...cur.porCanal.map((c) => c.cents));
  const totEntrega = cur.entrega.delivery + cur.entrega.retirada || 1;
  const totPag = cur.pagamento.reduce((s, x) => s + x.pedidos, 0) || 1;
  const many = cur.porDia.length > 10;

  return (
    <div className="flex flex-col gap-4">
      {/* período */}
      <nav aria-label="Período" className="flex gap-2">
        {(Object.keys(PERIODO_LABEL) as Periodo[]).map((p) => (
          <Link
            key={p}
            href={`/?aba=resultados&p=${p}`}
            scroll={false}
            aria-current={p === periodo ? "page" : undefined}
            className={`h-9 rounded-full px-4 text-sm leading-9 font-semibold transition-colors ${p === periodo ? "bg-dark text-white" : "bg-white text-ink-2 shadow-sm"}`}
          >
            {PERIODO_LABEL[p]}
          </Link>
        ))}
      </nav>
      <p className="-mt-2 text-xs text-ink-3">
        {dm(range.start)} a {dm(range.end)} · comparado com o mesmo trecho do período anterior
      </p>

      {/* números */}
      <section className="grid grid-cols-2 gap-3">
        <Kpi icon={Wallet} label="Faturamento" value={formatBRL(cur.faturamento)} d={delta(cur.faturamento, prev.faturamento)} big />
        <Kpi icon={ShoppingBag} label="Pedidos" value={String(cur.pedidos)} d={delta(cur.pedidos, prev.pedidos)} big />
        <Kpi icon={Receipt} label="Ticket médio" value={formatBRL(cur.ticket, true)} d={delta(cur.ticket, prev.ticket)} />
        <Kpi icon={Repeat2} label="Recompra" value={`${Math.round(cur.recompraPct * 100)}%`} sub="dos pedidos" d={delta(cur.recompraPct, prev.recompraPct)} />
        <Kpi icon={Megaphone} label="Vendas de anúncio" value={formatBRL(cur.anuncio)} d={delta(cur.anuncio, prev.anuncio)} wide />
      </section>

      {/* por dia */}
      <section className="rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-semibold">Faturamento por dia</h2>
        <div className="flex h-36 items-end gap-1" role="img" aria-label="Faturamento por dia">
          {cur.porDia.map((d) => (
            <div key={d.dia} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${dm(d.dia)}: ${formatBRL(d.cents)} · ${d.pedidos} pedidos`}>
              <div className="w-full rounded-t-md bg-brand" style={{ height: `${Math.max(d.cents > 0 ? 3 : 0, (d.cents / maxDia) * 100)}%` }} />
              <span className="text-[10px] text-ink-3">{many ? Number(d.dia.slice(8, 10)) : WD[new Date(`${d.dia}T12:00:00Z`).getUTCDay()]}</span>
            </div>
          ))}
        </div>
      </section>

      {/* por canal */}
      <section className="rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-semibold">De onde vieram as vendas</h2>
        {cur.porCanal.length === 0 ? (
          <p className="text-sm text-ink-3">Sem vendas no período.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {cur.porCanal.map((c) => (
              <li key={c.canal}>
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-medium">{c.label}</span>
                  <span className="num">
                    {formatBRL(c.cents)} <span className="text-xs text-ink-3">· {c.pedidos} ped.</span>
                  </span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-paper">
                  <div className="h-full rounded-full bg-brand" style={{ width: `${(c.cents / maxCanal) * 100}%`, opacity: c.canal === "whatsapp_anuncio" ? 1 : 0.7 }} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        {/* entrega */}
        <section className="rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="mb-3 text-sm font-semibold">Delivery × retirada</h2>
          <div className="flex h-3 overflow-hidden rounded-full bg-paper">
            <div className="bg-brand" style={{ width: `${(cur.entrega.delivery / totEntrega) * 100}%` }} />
            <div className="bg-dark" style={{ width: `${(cur.entrega.retirada / totEntrega) * 100}%` }} />
          </div>
          <p className="mt-2 flex justify-between text-sm">
            <span>
              <span className="mr-1 inline-block size-2 rounded-full bg-brand" />
              Delivery {Math.round((cur.entrega.delivery / totEntrega) * 100)}%
            </span>
            <span>
              <span className="mr-1 inline-block size-2 rounded-full bg-dark" />
              Retirada {Math.round((cur.entrega.retirada / totEntrega) * 100)}%
            </span>
          </p>
        </section>

        {/* pagamento */}
        <section className="rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="mb-3 text-sm font-semibold">Forma de pagamento</h2>
          <ul className="flex flex-col gap-1.5 text-sm">
            {cur.pagamento.map((x) => (
              <li key={x.forma} className="flex justify-between">
                <span>{x.label}</span>
                <span className="num text-ink-2">{Math.round((x.pedidos / totPag) * 100)}%</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* mais vendidos */}
      {top.length > 0 && (
        <section className="rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="mb-3 text-sm font-semibold">Mais vendidos</h2>
          <ol className="flex flex-col gap-2">
            {top.map((t, i) => (
              <li key={t.produto} className="flex items-center gap-3 text-sm">
                <span className="num flex size-6 shrink-0 items-center justify-center rounded-full bg-paper text-xs font-semibold">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate">{t.produto}</span>
                <span className="num text-ink-2">{t.quantidade} un.</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* custos */}
      <section className="rounded-2xl border border-dashed border-line p-4">
        <h2 className="text-sm font-semibold">Custos e lucro líquido</h2>
        <p className="mt-1 text-sm text-ink-2">Em configuração: entram aqui assim que os custos do sistema forem ligados.</p>
      </section>
    </div>
  );
}

function Kpi({
  icon: Icon,
  label,
  value,
  sub,
  d,
  big,
  wide,
}: {
  icon: typeof Wallet;
  label: string;
  value: string;
  sub?: string;
  d: number | null;
  big?: boolean;
  wide?: boolean;
}) {
  return (
    <div className={`rounded-2xl bg-white p-4 shadow-sm ${wide ? "col-span-2" : ""}`}>
      <p className="flex items-center gap-1.5 text-xs font-medium text-ink-3">
        <Icon size={14} aria-hidden /> {label}
      </p>
      <p className={`num mt-1 font-bold ${big ? "text-2xl" : "text-xl"}`}>
        {value}
        {sub && <span className="ml-1 text-xs font-normal text-ink-3">{sub}</span>}
      </p>
      {d !== null && Math.abs(d) < 0.005 && <p className="mt-0.5 text-xs text-ink-3">igual ao anterior</p>}
      {d !== null && Math.abs(d) >= 0.005 && (
        <p className={`mt-0.5 flex items-center gap-0.5 text-xs font-semibold ${d >= 0 ? "text-done" : "text-brand-dark"}`}>
          {d >= 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
          {d >= 0 ? "+" : ""}
          {Math.round(d * 100)}% <span className="font-normal text-ink-3">vs anterior</span>
        </p>
      )}
    </div>
  );
}
