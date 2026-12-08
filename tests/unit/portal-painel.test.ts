import { describe, expect, it } from "vitest";
import { marmitas, appsNoPeriodo, rangeAnterior, vendas, cardapio, clientes, heatmap, hoje, ifood, resultado, semanas, type Dados, type P } from "../../portal/lib/painel";

const p = (dia: string, total: number, x: Partial<P> = {}): P => ({
  dia,
  hora: 12,
  dia_semana: 2,
  canal: "whatsapp_organico",
  tipo_entrega: "delivery",
  forma_pagamento: "pix",
  status: "entregue",
  total_cents: total,
  cliente_pedido_n: 1,
  cliente_ref: "a",
  cliente_indicado: false,
  cliente_veio_de_anuncio: false,
  ...x,
});
const TODAY = "2026-12-01"; // terça

describe("painel do negócio", () => {
  it("hoje hora a hora contra a semana passada até a mesma hora", () => {
    const h = hoje(
      [
        p(TODAY, 3000, { hora: 11, status: "preparando" }),
        p(TODAY, 2000, { hora: 12, canal: "balcao" }),
        p(TODAY, 9999, { hora: 12, status: "cancelado" }),
        p("2026-11-24", 1000, { hora: 11 }),
        p("2026-11-24", 7000, { hora: 20 }),
      ],
      TODAY,
      12,
    );
    expect(h.faturamento).toBe(5000);
    expect(h.pedidos).toBe(2);
    expect(h.ticket).toBe(2500);
    expect(h.semanaPassadaAteAgora).toBe(1000);
    expect(h.porHora[11]).toEqual({ hora: 11, hoje: 3000, semanaPassada: 1000 });
    expect(h.emAberto).toBe(1);
    expect(h.canais[0]!.canal).toBe("whatsapp_organico");
  });

  it("mapa de calor seg=0 e semanas", () => {
    const g = heatmap([p("2026-11-30", 1000, { dia_semana: 1, hora: 19 }), p("2026-12-06", 500, { dia_semana: 7, hora: 11 })], { start: "2026-11-30", end: "2026-12-06" });
    expect(g[0]![19]).toBe(1000);
    expect(g[6]![11]).toBe(500);
    expect(semanas([p("2026-11-30", 1000), p("2026-11-23", 500)], TODAY, 2)).toEqual([
      { semana: "2026-11-23", cents: 500, pedidos: 1 },
      { semana: "2026-11-30", cents: 1000, pedidos: 1 },
    ]);
  });

  it("cardápio: mais vendidos, receita e categorias", () => {
    const c = cardapio(
      [
        { dia: TODAY, produto: "Marmitex P", categoria: "Marmitas", quantidade: 5, total_cents: 10000 },
        { dia: TODAY, produto: "X-Bacon", categoria: "Lanches", quantidade: 2, total_cents: 6000 },
        { dia: "2026-10-01", produto: "Velho", categoria: "Outros", quantidade: 99, total_cents: 1 },
      ],
      { start: "2026-11-01", end: TODAY },
    );
    expect(c.porQtd[0]!.produto).toBe("Marmitex P");
    expect(c.total).toBe(16000);
    expect(c.categorias.map((x) => x.categoria)).toEqual(["Marmitas", "Lanches"]);
  });

  it("clientes: novos, recorrentes, voltaram, sumidos e recompra mês a mês", () => {
    const pedidos = [
      p("2026-09-01", 1000, { cliente_ref: "velho" }),
      p("2026-11-20", 1000, { cliente_ref: "velho" }),
      p("2026-11-25", 1000, { cliente_ref: "novo" }),
      p("2026-11-28", 1000, { cliente_ref: "novo" }),
      p("2026-10-10", 1000, { cliente_ref: "sumido30" }),
      p("2026-08-10", 1000, { cliente_ref: "sumido60" }),
    ];
    const c = clientes(pedidos, [{ cliente_ref: "novo", cadastro_dia: "2026-11-25", veio_de_anuncio: true, indicado: false }], { start: "2026-11-01", end: TODAY }, TODAY);
    expect(c.ativos).toBe(2);
    expect(c.novos).toBe(1);
    expect(c.recorrentes).toBe(1);
    expect(c.voltaram).toBe(1);
    expect(c.frequencia).toBe(1.5);
    expect(c.sumidos30).toBe(1);
    expect(c.sumidos60).toBe(1); // só quem comprou pela última vez há mais de 60 dias
    expect(c.deAnuncio).toBe(1);
    expect(c.meses.at(-2)).toEqual({ mes: "2026-11-01", clientes: 2, recorrentes: 1 });
  });

  it("iFood (relatório antigo) por período", () => {
    expect(ifood([{ periodo_inicio: "2026-11-01", periodo_fim: "2026-11-30", pedidos: 10, valor_cents: 40000, taxa_entrega_cents: 0, novos_clientes: 3 }], { start: "2026-11-01", end: "2026-11-30" })).toMatchObject({ pedidos: 10, cents: 40000, novos: 3 });
  });

  const PREM = { vigente_desde: "2026-10-14", cmv_pct: 0.35, preco_p_cents: 1900, preco_m_cents: 2100, preco_g_cents: 2300, isopor_cents: 60, sacola_cents: 50, lacre_cents: 4.9 };
  const IFOOD = { canal: "ifood" as const, periodo_inicio: "2026-10-14", periodo_fim: "2026-11-14", pedidos: 400, itens_cents: 1500000, taxas_cents: 600000, liquido_cents: 900000, marmitas_p: 250, marmitas_m: 120, marmitas_g: 100, bebidas_doces_cents: 80000 };

  it("apps entram proporcionais aos dias do fechamento", () => {
    const a = appsNoPeriodo([IFOOD], { start: "2026-11-01", end: "2026-11-30" }); // 14 de 32 dias
    expect(a[0]!.fator).toBeCloseTo(14 / 32);
    expect(a[0]!.pedidos).toBe(Math.round(400 * (14 / 32)));
    expect(appsNoPeriodo([IFOOD], { start: "2026-11-20", end: "2026-11-30" })).toEqual([]);
  });

  it("resultado: diretas + apps − taxas − CMV 35% do balcão (com isopor, sacola e lacre dentro) − entrega repassada − contas", () => {
    const d: Dados = {
      premissas: [PREM],
      fechamentos: [IFOOD],
      marmitasDia: [{ dia: "2026-10-20", p: 10, m: 0, g: 2 }],
      custosExtras: [{ competencia: "2026-10-30", categoria: "Gás", valor_cents: 10000 }],
      pedidos: [p("2026-10-20", 30000, { taxa_entrega_cents: 2000 }), p("2026-10-21", 9999, { status: "cancelado" })],
      itens: [],
      clientes: [],
      ifood: [],
      despesas: [{ competencia: "2026-10-25", pago_dia: "2026-10-25", status: "pago", valor_cents: 5000, centro: "Aluguel", recorrente: true }],
      recebimentos: [],
    };
    const r = resultado(d, { start: "2026-10-14", end: "2026-11-14" });
    const marm = { p: 260, m: 120, g: 102 };
    const cmv = Math.round(0.35 * (marm.p * 1900 + marm.m * 2100 + marm.g * 2300));
    expect(r.faturamento).toBe(30000 + 1500000);
    expect(r.cmv).toBe(cmv);
    expect(r.isopor).toBe(Math.round((260 + 120 + 102) * 60));
    expect(r.sacolaLacre).toBe(Math.round(400 * 54.9));
    expect(r.entregaRepassada).toBe(2000);
    expect(r.comida + r.isopor + r.sacola + r.lacre).toBe(cmv); // embalagens dentro do CMV
    expect(r.resultado).toBe(r.faturamento - 600000 - cmv - 2000 - 5000 - 10000);
    expect(r.temApps).toBe(true);
  });

  it("período por datas livres compara com o mesmo número de dias antes", () => {
    expect(rangeAnterior({ start: "2026-11-15", end: "2026-11-21" })).toEqual({ start: "2026-11-08", end: "2026-11-14" });
    const v = vendas([p("2026-11-16", 1000), p("2026-11-10", 400), p("2026-11-30", 9)], { start: "2026-11-15", end: "2026-11-21" }, TODAY);
    expect(v.cur.faturamento).toBe(1000);
    expect(v.prev.faturamento).toBe(400);
  });

  it("apps pelo dia a dia do relatório: dia sem venda fica zero; marmitas por canal", () => {
    const appsDia = [
      { canal: "ifood", dia: "2026-10-20", pedidos: 300, itens_cents: 0 },
      { canal: "ifood", dia: "2026-11-10", pedidos: 100, itens_cents: 0 },
    ];
    expect(appsNoPeriodo([IFOOD], { start: "2026-11-14", end: "2026-11-14" }, appsDia)).toEqual([]);
    const a = appsNoPeriodo([IFOOD], { start: "2026-11-01", end: "2026-11-30" }, appsDia);
    expect(a[0]!.fator).toBe(0.25);
    expect(a[0]!.estimado).toBe(false);
    const d: Dados = {
      fechamentos: [IFOOD],
      appsDia,
      marmitasDia: [{ dia: "2026-11-10", canal: "balcao", p: 3, m: 1, g: 0 }],
      pedidos: [], itens: [], clientes: [], ifood: [], despesas: [], recebimentos: [],
    };
    const m = marmitas(d, { start: "2026-11-01", end: "2026-11-30" });
    expect(m.canais.map((c) => [c.canal, c.total])).toEqual([["iFood", Math.round(250 / 4) + Math.round(120 / 4) + Math.round(100 / 4)], ["Balcão", 4]]);
    expect(m.diretas).toBe(4);
  });

  it("dia lançado sem fechamento entra direto; taxa estimada pelo último fechamento", () => {
    const a = appsNoPeriodo([IFOOD], { start: "2026-11-20", end: "2026-11-20" }, [
      { canal: "ifood", dia: "2026-11-20", pedidos: 10, itens_cents: 30000, taxas_cents: null, marmitas_p: 5, marmitas_m: 3, marmitas_g: 2 },
    ]);
    expect(a[0]).toMatchObject({ pedidos: 10, itens: 30000, taxas: 12000, p: 5, m: 3, g: 2 });
  });
});
