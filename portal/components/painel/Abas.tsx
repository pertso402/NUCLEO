"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addDays } from "@/lib/cronograma";
import { APP_LABEL, appsNoPeriodo, cardapio, marmitas, clientes, hoje, mesesResultado, resultado, semanas, vendas, type Dados, type Range, type Sel, rangeAnterior } from "@/lib/painel";
import { CANAL_LABEL } from "@/lib/resultados";
import { Barras, Calor, corDe, HojeChart, MesesChart, Rosca } from "./charts";
import { Bar, brl, Card, Delta, dm, Empty, Kpi, mesCurto, pct } from "./ui";

const WD = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const wd = (iso: string) => WD[new Date(`${iso}T12:00:00Z`).getUTCDay()]!;
const canal = (k: string) => CANAL_LABEL[k] ?? k;

// ------------------------------------------------------------------ Hoje

export function HojeTab({ d, today, horaAgora }: { d: Dados; today: string; horaAgora: number }) {
  const h = useMemo(() => hoje(d.pedidos, today, horaAgora), [d.pedidos, today, horaAgora]);
  const sem = useMemo(() => vendas(d.pedidos, "semana", today), [d.pedidos, today]);
  const ontem = useMemo(() => hoje(d.pedidos, addDays(today, -1), 23), [d.pedidos, today]);
  // iFood/Keeta do dia (lançados diariamente); não têm hora, então ficam fora do gráfico hora a hora.
  const appsDe = (dia: string) => {
    const a = appsNoPeriodo(d.fechamentos ?? [], { start: dia, end: dia }, d.appsDia);
    return { cents: a.reduce((x, y) => x + y.itens, 0), pedidos: a.reduce((x, y) => x + y.pedidos, 0), lista: a };
  };
  const appsHoje = appsDe(today);
  const appsOntem = appsDe(addDays(today, -1));
  const subApps = (dir: number, ap: { cents: number; lista: { canal: string; itens: number }[] }) =>
    ap.cents ? ` · diretas ${brl(dir)} + ${ap.lista.map((a) => `${APP_LABEL[a.canal] ?? a.canal} ${brl(a.itens)}`).join(" + ")}` : "";
  return (
    <div className="flex flex-col gap-3">
      <Kpi
        hero
        accent="volt"
        label="Vendido hoje"
        value={brl(h.faturamento + appsHoje.cents)}
        sub={`${h.pedidos + appsHoje.pedidos} ${h.pedidos + appsHoje.pedidos === 1 ? "pedido" : "pedidos"}${h.emAberto ? ` · ${h.emAberto} em andamento` : ""}${subApps(h.faturamento, appsHoje)}`}
        delta={<Delta cur={h.faturamento} prev={h.semanaPassadaAteAgora} suffix={`nas diretas vs ${wd(today)} passada até ${horaAgora}h`} />}
      />
      <Kpi
        label="Ontem"
        value={brl(ontem.faturamento + appsOntem.cents)}
        sub={`${ontem.pedidos + appsOntem.pedidos} pedidos${subApps(ontem.faturamento, appsOntem)}`}
        delta={<Delta cur={ontem.faturamento} prev={ontem.semanaPassadaAteAgora} suffix={`nas diretas vs ${wd(addDays(today, -1))} anterior`} />}
      />
      <Card label="Ritmo do dia · vendas diretas (acumulado)" accent="none">
        <HojeChart data={h.porHora} horaAgora={horaAgora} />
        <p className="mt-2 flex gap-4 text-xs text-text-2">
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-volt" /> Hoje
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-0 w-4 border-t border-dashed border-text-2" /> {wd(today)} passada
          </span>
        </p>
      </Card>
      <MarmitasCard d={d} r={{ start: today, end: today }} titulo="Marmitas hoje" />
      <div className="grid grid-cols-2 gap-3">
        <Kpi label="Esta semana" value={brl(sem.cur.faturamento)} sub={`${sem.cur.pedidos} pedidos`} delta={<Delta cur={sem.cur.faturamento} prev={sem.prev.faturamento} suffix="vs mesmo ponto da passada" />} />
        <Card label="Canais hoje">
          {h.canais.length === 0 ? (
            <p className="text-sm text-text-2">Ainda sem vendas.</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {h.canais.slice(0, 4).map((c) => (
                <li key={c.canal} className="flex justify-between text-sm">
                  <span className="text-text-1">{canal(c.canal)}</span>
                  <span className="num text-text-0">{c.pedidos}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Marmitas por canal

function MarmitasCard({ d, r, titulo }: { d: Dados; r: Range; titulo: string }) {
  const mm = useMemo(() => marmitas(d, r), [d, r]);
  const max = Math.max(1, ...mm.canais.map((c) => c.total));
  const ultimoApp = (d.appsDia ?? []).reduce((x, a) => (a.dia > x ? a.dia : x), "");
  const semApps = r.end > ultimoApp;
  return (
    <Card label={titulo} accent="ember">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="num font-display text-3xl text-text-0">{mm.total}</p>
          <p className="text-xs text-text-2">
            {mm.diretas} diretas · {mm.apps} nos apps
          </p>
        </div>
        <div className="grid grid-cols-3 gap-1.5 text-center">
          {(
            [
              ["P", mm.p],
              ["M", mm.m],
              ["G", mm.g],
            ] as const
          ).map(([t, n]) => (
            <div key={t} className="min-w-12 rounded-sm border border-line bg-white/[0.03] px-2 py-1.5">
              <p className="text-[11px] text-text-2">{t}</p>
              <p className="num text-sm text-text-0">{n}</p>
            </div>
          ))}
        </div>
      </div>
      {mm.canais.length === 0 ? (
        <p className="mt-3 text-sm text-text-2">Nenhuma marmita no período.</p>
      ) : (
        <ul className="mt-4 flex flex-col gap-2.5">
          {mm.canais.map((c) => (
            <li key={c.canal}>
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="text-text-0">
                  {c.canal}
                  {c.estimado && <span className="text-xs text-text-2"> · estimado</span>}
                </span>
                <span className="num text-text-0">
                  {c.total} <span className="text-xs text-text-2">P {c.p} · M {c.m} · G {c.g}</span>
                </span>
              </div>
              <div className="mt-1">
                <Bar value={c.total} max={max} accent={c.app ? "plasma" : "volt"} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {semApps && <p className="mt-3 text-xs text-text-2">iFood e Keeta entram até {ultimoApp ? dm(ultimoApp) : "o último relatório"}; os dias seguintes aparecem quando o próximo relatório for lançado.</p>}
    </Card>
  );
}

// ------------------------------------------------------------------ Vendas (inclui cardápio)

export function VendasTab({ d, today, periodo }: { d: Dados; today: string; periodo: Sel }) {
  const v = useMemo(() => vendas(d.pedidos, periodo, today), [d.pedidos, periodo, today]);
  const sem = useMemo(() => semanas(d.pedidos, today, 12), [d.pedidos, today]);
  const card = useMemo(() => cardapio(d.itens, v.range), [d.itens, v.range]);
  const apps = useMemo(() => appsNoPeriodo(d.fechamentos ?? [], v.range, d.appsDia), [d.fechamentos, d.appsDia, v.range]);
  // Vendas diretas numa linha só (anúncio · recompra · WhatsApp · balcão); apps em linhas próprias.
  const linhas = [
    ...(v.cur.faturamento > 0 ? [{ nome: "Vendas diretas", cents: v.cur.faturamento, sub: `${v.cur.pedidos} pedidos · anúncio, recompra, WhatsApp e balcão` }] : []),
    ...apps.map((a) => ({
      nome: APP_LABEL[a.canal] ?? a.canal,
      cents: a.itens,
      sub: `${a.pedidos} pedidos${a.estimado ? " · estimado pelos dias do fechamento" : ""}`,
    })),
  ];
  const totalCanais = linhas.reduce((x, l) => x + l.cents, 0);
  const maxLinha = Math.max(1, ...linhas.map((l) => l.cents));
  const totE = v.cur.entrega.delivery + v.cur.entrega.retirada || 1;
  const many = v.cur.porDia.length > 10;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-text-2">
        {dm(v.range.start)} a {dm(v.range.end)} · comparado com o mesmo trecho do período anterior
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Kpi
          hero
          accent="volt"
          label="Faturamento total"
          value={brl(v.cur.faturamento + apps.reduce((x, a) => x + a.itens, 0))}
          sub={apps.length ? `diretas ${brl(v.cur.faturamento)} + apps ${brl(apps.reduce((x, a) => x + a.itens, 0))}` : "vendas diretas"}
          delta={<Delta cur={v.cur.faturamento} prev={v.prev.faturamento} suffix="nas diretas vs anterior" />}
        />
        <Kpi label="Pedidos" value={String(v.cur.pedidos)} delta={<Delta cur={v.cur.pedidos} prev={v.prev.pedidos} />} />
        <Kpi label="Ticket médio" value={brl(v.cur.ticket, true)} delta={<Delta cur={v.cur.ticket} prev={v.prev.ticket} />} />
        <Kpi accent="ion" label="Vendas de anúncio" value={brl(v.cur.anuncio)} delta={<Delta cur={v.cur.anuncio} prev={v.prev.anuncio} />} />
        <Kpi accent="plasma" label="Recompra" value={pct(v.cur.recompraPct)} sub="dos pedidos são de quem já comprou" delta={<Delta cur={v.cur.recompraPct} prev={v.prev.recompraPct} />} />
      </div>

      <Card label="Faturamento por dia">
        <Barras data={v.cur.porDia.map((x) => ({ k: x.dia, v: x.cents }))} label={(k) => (many ? String(Number(k.slice(8, 10))) : wd(k))} fmtLabel={(k) => `${wd(k)}, ${dm(k)}`} />
      </Card>

      <Card label="De onde vêm as vendas">
        {linhas.length === 0 ? (
          <Empty>Sem vendas no período.</Empty>
        ) : (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <Rosca data={linhas.map((l) => ({ nome: l.nome, v: l.cents }))} total={totalCanais} center="no período" />
            <ul className="flex flex-1 flex-col gap-3">
              {linhas.map((l, i) => (
                <li key={l.nome}>
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="flex min-w-0 items-center gap-2 text-text-0">
                      <span className="size-2 shrink-0 rounded-full" style={{ background: corDe(i) }} />
                      <span className="truncate">{l.nome}</span>
                    </span>
                    <span className="num shrink-0 text-text-0">
                      {brl(l.cents)} <span className="text-xs text-text-2">{pct(l.cents / Math.max(1, totalCanais))}</span>
                    </span>
                  </div>
                  <p className="mt-0.5 pl-4 text-xs text-text-2">{l.sub}</p>
                  <div className="mt-1 pl-4">
                    <Bar value={l.cents} max={maxLinha} color={corDe(i)} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      <MarmitasCard d={d} r={v.range} titulo="Marmitas vendidas no período" />

      <Card label="Quando mais vende">
        <Calor grid={v.heat} />
      </Card>

      <div className="grid gap-3 sm:grid-cols-2">
        <Card label="Delivery × retirada">
          <div className="flex h-2.5 overflow-hidden rounded-full bg-white/5">
            <div className="bg-volt" style={{ width: `${(v.cur.entrega.delivery / totE) * 100}%` }} />
            <div className="bg-ion" style={{ width: `${(v.cur.entrega.retirada / totE) * 100}%` }} />
          </div>
          <p className="mt-2 flex justify-between text-sm text-text-1">
            <span>Delivery {pct(v.cur.entrega.delivery / totE)}</span>
            <span>Retirada {pct(v.cur.entrega.retirada / totE)}</span>
          </p>
        </Card>
        <Card label="Pagamento">
          <ul className="flex flex-col gap-1.5 text-sm">
            {v.cur.pagamento.map((x) => (
              <li key={x.forma} className="flex justify-between">
                <span className="text-text-1">{x.label}</span>
                <span className="num text-text-0">{pct(x.pedidos / Math.max(1, v.cur.pedidos))}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card label="Cardápio · mais vendidos" accent="gold">
        {card.porQtd.length === 0 ? (
          <Empty>Sem itens no período.</Empty>
        ) : (
          <ol className="flex flex-col gap-2.5">
            {card.porQtd.map((p, i) => (
              <li key={p.produto} className="flex items-center gap-3">
                <span className={`num flex size-6 shrink-0 items-center justify-center rounded-full text-xs ${i < 3 ? "bg-gold/15 text-gold" : "bg-white/5 text-text-2"}`}>{i + 1}</span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm text-text-0">{p.produto}</span>
                  <span className="text-xs text-text-2">{p.categoria}</span>
                </span>
                <span className="num text-right text-sm text-text-0">
                  {p.qtd}
                  <span className="block text-xs text-text-2">{brl(p.cents)}</span>
                </span>
              </li>
            ))}
          </ol>
        )}
        {card.categorias.length > 1 && (
          <div className="mt-4 border-t border-line pt-3">
            <p className="label-instrument mb-2">Por categoria</p>
            <div className="flex h-2.5 overflow-hidden rounded-full">
              {card.categorias.map((c, i) => (
                <div key={c.categoria} style={{ width: `${c.pct * 100}%`, background: corDe(i) }} title={`${c.categoria}: ${pct(c.pct)}`} />
              ))}
            </div>
            <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-text-1">
              {card.categorias.slice(0, 5).map((c, i) => (
                <span key={c.categoria} className="flex items-center gap-1">
                  <span className="size-2 rounded-full" style={{ background: corDe(i) }} />
                  {c.categoria} {pct(c.pct)}
                </span>
              ))}
            </p>
          </div>
        )}
      </Card>

      <Card label="Últimas 12 semanas">
        <Barras data={sem.map((s) => ({ k: s.semana, v: s.cents }))} label={(k) => dm(k)} fmtLabel={(k) => `Semana de ${dm(k)}`} />
      </Card>
    </div>
  );
}

// ------------------------------------------------------------------ Clientes

export function ClientesTab({ d, today, periodo }: { d: Dados; today: string; periodo: Sel }) {
  const v = useMemo(() => vendas(d.pedidos, periodo, today), [d.pedidos, periodo, today]);
  const c = useMemo(() => clientes(d.pedidos, d.clientes, v.range, today), [d.pedidos, d.clientes, v.range, today]);
  const maxMes = Math.max(1, ...c.meses.map((m) => m.clientes));
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <Kpi hero accent="ion" label="Clientes que compraram" value={String(c.ativos)} sub={`no período · ${c.frequencia.toFixed(1).replace(".", ",")} pedidos por cliente`} />
        <Kpi accent="volt" label="Novos" value={String(c.novos)} sub="primeira compra no período" />
        <Kpi accent="plasma" label="Voltaram" value={String(c.recorrentes)} sub="já tinham comprado antes" />
        <Kpi label="Base cadastrada" value={String(c.base)} sub={`${c.cadastrosNoPeriodo} cadastros no período`} />
        <Kpi accent="ember" label="Sumidos" value={String(c.sumidos30 + c.sumidos60)} sub={`${c.sumidos30} há 30–60 dias · ${c.sumidos60} há +60`} />
      </div>
      <Card label="Clientes por mês (novos × que voltaram)">
        <ul className="flex flex-col gap-2.5">
          {c.meses.map((m) => (
            <li key={m.mes}>
              <div className="flex justify-between text-sm">
                <span className="text-text-1 capitalize">{mesCurto(m.mes)}</span>
                <span className="num text-text-0">
                  {m.clientes} <span className="text-xs text-text-2">· {m.clientes ? pct(m.recorrentes / m.clientes) : "0%"} voltaram</span>
                </span>
              </div>
              <div className="mt-1 flex h-2 overflow-hidden rounded-full bg-white/5" style={{ width: `${(m.clientes / maxMes) * 100}%` }}>
                <div className="bg-plasma" style={{ width: `${m.clientes ? (m.recorrentes / m.clientes) * 100 : 0}%` }} />
                <div className="flex-1 bg-volt" />
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-3 flex gap-4 text-xs text-text-2">
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-plasma" /> voltaram
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-volt" /> novos
          </span>
        </p>
      </Card>
      <div className="grid grid-cols-2 gap-3">
        <Kpi label="Vieram de anúncio" value={String(c.deAnuncio)} sub={`${pct(c.deAnuncio / Math.max(1, c.base))} da base`} />
        <Kpi label="Por indicação" value={String(c.indicados)} sub={`${pct(c.indicados / Math.max(1, c.base))} da base`} />
      </div>
      <p className="px-1 text-xs text-text-2">Números agregados: nenhum nome ou telefone sai do sistema.</p>
    </div>
  );
}

// ------------------------------------------------------------------ Financeiro

const shiftMes = (iso: string, n: number) => {
  const dt = new Date(`${iso.slice(0, 7)}-01T12:00:00Z`);
  dt.setUTCMonth(dt.getUTCMonth() + n);
  return dt.toISOString().slice(0, 10);
};
const MES_LONGO = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export function FinanceiroTab({ d, today, datas }: { d: Dados; today: string; datas: Range | null }) {
  // Nos 3 primeiros dias o mês ainda está vazio: abre no mês passado.
  const atual = `${today.slice(0, 7)}-01`;
  const [mes, setMes] = useState(Number(today.slice(8, 10)) <= 3 ? shiftMes(atual, -1) : atual);
  const rangeDe = (m: string) => {
    const fim = addDays(shiftMes(m, 1), -1);
    return { start: m, end: fim < today ? fim : today };
  };
  const r = useMemo(() => resultado(d, datas ?? rangeDe(mes)), [d, mes, today, datas]); // eslint-disable-line react-hooks/exhaustive-deps
  const ant = useMemo(() => resultado(d, datas ? rangeAnterior(datas) : rangeDe(shiftMes(mes, -1))), [d, mes, today, datas]); // eslint-disable-line react-hooks/exhaustive-deps
  const meses = useMemo(() => mesesResultado(d, today, 6), [d, today]);
  const emAndamento = mes === atual;
  const prem = r.premissa;
  const extrasMes = (d.custosExtras ?? []).filter((x) => x.competencia >= r.range.start && x.competencia <= r.range.end);
  const cmvUn = (preco: number) => (prem ? Math.round(preco * prem.cmv_pct) : 0);
  const pctCmv = r.premissa ? Math.round(r.premissa.cmv_pct * 100) : 35;
  const linhas: { nome: string; cents: number; sub?: string; tom?: "in" | "out"; detalhe?: { nome: string; cents: number }[] }[] = [
    { nome: "Vendas diretas", cents: r.vendasDiretas, sub: `${r.pedidosDiretos} pedidos · anúncio, recompra, WhatsApp e balcão (com a taxa de entrega cobrada)`, tom: "in" },
    ...r.apps.map((a) => ({ nome: APP_LABEL[a.canal] ?? a.canal, cents: a.itens, sub: `${a.pedidos} pedidos · valor dos itens${a.estimado ? " · estimado pelos dias do fechamento" : ""}`, tom: "in" as const })),
    ...(r.empresas ? [{ nome: "Empresas (faturas pagas)", cents: r.empresas, tom: "in" as const }] : []),
    ...(r.appsTaxas
      ? [{ nome: "Taxas e comissões do iFood e da Keeta", cents: r.appsTaxas, sub: "comissão, taxa de pagamento, entrega deles e promoções pagas pela loja", tom: "out" as const }]
      : []),
    {
      nome: `CMV das marmitas (${pctCmv}% do preço de balcão)`,
      cents: r.cmv,
      sub: r.premissa ? `${Math.round(r.marmitas.total)} marmitas · P ${Math.round(r.marmitas.p)} · M ${Math.round(r.marmitas.m)} · G ${Math.round(r.marmitas.g)}` : "premissas não cadastradas",
      tom: "out",
      detalhe: r.premissa
        ? [
            { nome: "Comida", cents: r.comida },
            { nome: `Isopor (${brl(r.premissa.isopor_cents, true)} × ${Math.round(r.marmitas.total)} marmitas)`, cents: r.isopor },
            ...(r.appsPedidos
              ? [
                  { nome: `Sacola de delivery (${brl(r.premissa.sacola_cents, true)} × ${r.appsPedidos} pedidos de app)`, cents: r.sacola },
                  { nome: `Lacre (${brl(r.premissa.lacre_cents, true)} × ${r.appsPedidos} pedidos de app)`, cents: r.lacre },
                ]
              : []),
          ]
        : undefined,
    },
    ...(r.entregaRepassada
      ? [{ nome: "Taxa de entrega paga ao motoboy", cents: r.entregaRepassada, sub: "cobrada do cliente nos pedidos diretos com entrega e repassada inteira ao entregador (entra nas vendas e sai aqui)", tom: "out" as const }]
      : []),
    ...(r.contasPagas ? [{ nome: "Contas pagas no ERP", cents: r.contasPagas, sub: "contas a pagar marcadas como pagas no período", tom: "out" as const }] : []),
    ...r.extrasLista.map((x) => ({ nome: x.categoria, cents: Number(x.valor_cents), sub: x.descricao ?? undefined, tom: "out" as const })),
  ];
  return (
    <div className="flex flex-col gap-3">
      {datas ? (
        <p className="text-center text-sm text-text-0">
          {dm(datas.start)} a {dm(datas.end)}
          <span className="text-text-2"> · {Math.round((Date.parse(datas.end) - Date.parse(datas.start)) / 86_400_000) + 1} dias</span>
        </p>
      ) : (
      <div className="flex items-center justify-between">
        <button type="button" aria-label="Mês anterior" onClick={() => setMes(shiftMes(mes, -1))} className="flex size-9 items-center justify-center rounded-full text-text-1 hover:text-text-0 active:scale-90">
          <ChevronLeft size={18} />
        </button>
        <span className="text-sm text-text-0 capitalize">
          {MES_LONGO[Number(mes.slice(5, 7)) - 1]} {mes.slice(0, 4)}
          {emAndamento && <span className="text-text-2"> · até hoje</span>}
        </span>
        <button
          type="button"
          aria-label="Próximo mês"
          disabled={emAndamento}
          onClick={() => setMes(shiftMes(mes, 1))}
          className="flex size-9 items-center justify-center rounded-full text-text-1 hover:text-text-0 active:scale-90 disabled:opacity-25"
        >
          <ChevronRight size={18} />
        </button>
      </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Kpi
          hero
          accent={r.resultado >= 0 ? "volt" : "flare"}
          label="Sobra depois dos custos"
          value={brl(r.resultado)}
          sub={`margem ${pct(r.margem)} · antes de despesas fixas não lançadas`}
          delta={<Delta cur={r.resultado} prev={ant.resultado} suffix={datas ? "vs período anterior" : "vs mês anterior"} />}
        />
        <Kpi accent="volt" label="Faturamento" value={brl(r.faturamento)} sub={r.temApps ? "diretas + apps" : "só vendas diretas"} />
        <Kpi accent="flare" label="Custos" value={brl(r.faturamento - r.resultado)} sub={`${pct((r.faturamento - r.resultado) / Math.max(1, r.faturamento))} do faturamento`} />
      </div>
      <Card label="Como chegamos nesse número" accent="none">
        <ul className="flex flex-col divide-y divide-line">
          {linhas.map((l) => (
            <li key={l.nome} className="flex items-start justify-between gap-3 py-2.5">
              <span className="min-w-0 flex-1">
                <span className="block text-sm text-text-0">{l.nome}</span>
                {l.sub && <span className="block text-xs text-text-2">{l.sub}</span>}
                {l.detalhe && (
                  <span className="mt-1.5 flex flex-col gap-1 border-l border-line pl-2.5">
                    {l.detalhe.map((x) => (
                      <span key={x.nome} className="flex justify-between gap-3 text-xs">
                        <span className="text-text-2">{x.nome}</span>
                        <span className="num shrink-0 text-text-1">{brl(x.cents)}</span>
                      </span>
                    ))}
                  </span>
                )}
              </span>
              <span className={`num shrink-0 text-sm ${l.tom === "out" ? "text-flare" : "text-volt"}`}>
                {l.tom === "out" ? "−" : "+"} {brl(l.cents)}
              </span>
            </li>
          ))}
          <li className="flex items-center justify-between gap-3 pt-3">
            <span className="text-sm font-semibold text-text-0">Sobra</span>
            <span className={`num text-base ${r.resultado >= 0 ? "neon-volt" : "text-flare"}`}>{brl(r.resultado)}</span>
          </li>
        </ul>
        {!r.temApps && <p className="mt-3 text-xs text-text-2">iFood e Keeta ainda não fechados neste mês: entram quando o fechamento for lançado.</p>}
        <p className="mt-2 text-xs text-text-2">Ainda fora da conta: custo de bebidas e doces, impostos e despesas fixas (aluguel, salários, energia).</p>
      </Card>
      <Card label="Custos usados na conta" accent="ember">
        {!prem ? (
          <Empty>As premissas de custo ainda não foram cadastradas.</Empty>
        ) : (
          <div className="flex flex-col gap-4">
            <div>
              <p className="mb-2 text-sm text-text-0">
                Marmitas · CMV de <span className="num text-ember">{Math.round(prem.cmv_pct * 100)}%</span> do preço de balcão · comida + embalagens
              </p>
              <div className="grid grid-cols-3 gap-2 text-center">
                {(
                  [
                    ["P", prem.preco_p_cents],
                    ["M", prem.preco_m_cents],
                    ["G", prem.preco_g_cents],
                  ] as const
                ).map(([t, preco]) => (
                  <div key={t} className="rounded-sm border border-line bg-white/[0.03] px-2 py-2.5">
                    <p className="text-xs text-text-2">Marmita {t}</p>
                    <p className="num text-base text-text-0">{brl(cmvUn(preco), true)}</p>
                    <p className="text-[11px] text-text-2">balcão {brl(preco)}</p>
                    <p className="mt-1 text-[11px] text-text-2">
                      comida {brl(cmvUn(preco) - prem.isopor_cents, true)}
                      <br />
                      isopor {brl(prem.isopor_cents, true)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
            <ul className="flex flex-col divide-y divide-line text-sm">
              <li className="flex justify-between py-2">
                <span className="text-text-1">Isopor (por marmita, todos os canais) · dentro do CMV</span>
                <span className="num text-text-0">{brl(prem.isopor_cents, true)}</span>
              </li>
              <li className="flex justify-between py-2">
                <span className="text-text-1">Sacola de delivery (por pedido de iFood/Keeta) · dentro do CMV</span>
                <span className="num text-text-0">{brl(prem.sacola_cents, true)}</span>
              </li>
              <li className="flex justify-between py-2">
                <span className="text-text-1">Lacre/adesivo (por pedido de iFood/Keeta) · dentro do CMV</span>
                <span className="num text-text-0">{brl(prem.lacre_cents, true)}</span>
              </li>
              <li className="flex justify-between py-2">
                <span className="text-text-1">Taxa de entrega dos pedidos diretos</span>
                <span className="text-text-2">vai 100% para o motoboy</span>
              </li>
              <li className="flex justify-between py-2">
                <span className="text-text-1">Taxas do iFood e da Keeta</span>
                <span className="text-text-2">pelo fechamento de cada app</span>
              </li>
              {extrasMes.map((x, i) => (
                <li key={i} className="flex justify-between gap-3 py-2">
                  <span className="text-text-1">{x.categoria}</span>
                  <span className="num shrink-0 text-text-0">{brl(Number(x.valor_cents), true)}</span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-text-2">Valendo desde {dm(prem.vigente_desde)}. Bebidas, doces, impostos e despesas fixas ainda não têm custo cadastrado.</p>
          </div>
        )}
      </Card>

      <Card label="Últimos 6 meses">
        <MesesChart data={meses} label={(k) => mesCurto(k)} />
        <p className="mt-2 flex gap-4 text-xs text-text-2">
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-volt" /> faturamento
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-flare" /> custos
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-3 bg-ion" /> sobra
          </span>
        </p>
      </Card>
    </div>
  );
}
