import { describe, expect, it } from "vitest";
import { cardapio, clientes, financeiro, heatmap, hoje, ifood, semanas, type Dados, type P } from "../../portal/lib/painel";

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

  it("iFood por período e financeiro de caixa do mês", () => {
    const d: Dados = {
      pedidos: [p("2026-11-10", 100000), p("2026-11-11", 50000, { status: "cancelado" })],
      itens: [],
      clientes: [],
      ifood: [{ periodo_inicio: "2026-11-01", periodo_fim: "2026-11-30", pedidos: 10, valor_cents: 40000, taxa_entrega_cents: 0, novos_clientes: 3 }],
      despesas: [
        { competencia: "2026-11-05", pago_dia: "2026-11-05", status: "pago", valor_cents: 30000, centro: "Insumos", recorrente: false },
        { competencia: "2026-11-20", pago_dia: "2026-11-21", status: "pago", valor_cents: 20000, centro: "Aluguel", recorrente: true },
        { competencia: "2026-11-28", pago_dia: null, status: "aberto", valor_cents: 5000, centro: "Insumos", recorrente: false },
      ],
      recebimentos: [{ competencia: "2026-11-15", pago_dia: "2026-11-16", valor_cents: 10000 }],
    };
    expect(ifood(d.ifood, { start: "2026-11-01", end: "2026-11-30" })).toMatchObject({ pedidos: 10, cents: 40000, novos: 3 });
    const f = financeiro(d, "2026-11-01", TODAY);
    expect(f.entradas).toBe(150000);
    expect(f.despesas).toBe(50000);
    expect(f.aPagar).toBe(5000);
    expect(f.resultado).toBe(100000);
    expect(f.margem).toBeCloseTo(2 / 3);
    expect(f.porCentro[0]).toEqual({ nome: "Insumos", cents: 30000 });
  });
});
