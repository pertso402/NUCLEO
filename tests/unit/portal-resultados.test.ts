import { describe, expect, it } from "vitest";
import { delta, formatBRL, ranges, resumir, type PedidoRow } from "../../portal/lib/resultados";

const p = (dia: string, total: number, extra: Partial<PedidoRow> = {}): PedidoRow => ({
  dia,
  canal: "whatsapp_organico",
  tipo_entrega: "delivery",
  forma_pagamento: "pix",
  status: "entregue",
  total_cents: total,
  cliente_pedido_n: 1,
  ...extra,
});

describe("resultados do negócio", () => {
  it("períodos e o anterior comparável", () => {
    expect(ranges("semana", "2026-12-02")).toEqual({ cur: { start: "2026-11-30", end: "2026-12-02" }, prev: { start: "2026-11-23", end: "2026-11-25" } });
    expect(ranges("mes", "2026-12-02")).toEqual({ cur: { start: "2026-12-01", end: "2026-12-02" }, prev: { start: "2026-11-01", end: "2026-11-02" } });
    expect(ranges("mes", "2026-03-31").prev).toEqual({ start: "2026-02-01", end: "2026-02-28" });
    expect(ranges("30d", "2026-12-02").cur.start).toBe("2026-11-03");
  });

  it("faturamento, ticket, recompra e anúncio; cancelado não conta", () => {
    const r = resumir(
      [
        p("2026-12-01", 4000, { canal: "whatsapp_anuncio" }),
        p("2026-12-01", 3000, { canal: "recompra", cliente_pedido_n: 2, tipo_entrega: "retirada", forma_pagamento: "cartao" }),
        p("2026-12-02", 5000, { canal: "whatsapp" }),
        p("2026-12-02", 9900, { status: "cancelado" }),
        p("2026-11-20", 7000),
      ],
      { start: "2026-12-01", end: "2026-12-02" },
    );
    expect(r.faturamento).toBe(12000);
    expect(r.pedidos).toBe(3);
    expect(r.ticket).toBe(4000);
    expect(r.recompraPct).toBeCloseTo(1 / 3);
    expect(r.anuncio).toBe(4000);
    expect(r.porDia).toEqual([
      { dia: "2026-12-01", cents: 7000, pedidos: 2 },
      { dia: "2026-12-02", cents: 5000, pedidos: 1 },
    ]);
    expect(r.porCanal.map((c) => `${c.label}:${c.cents}`)).toEqual(["WhatsApp:5000", "Anúncio:4000", "Recompra:3000"]);
    expect(r.entrega).toEqual({ delivery: 2, retirada: 1 });
    expect(r.pagamento[0]).toEqual({ forma: "pix", label: "Pix", pedidos: 2 });
  });

  it("variação e moeda", () => {
    expect(delta(150, 100)).toBe(0.5);
    expect(delta(10, 0)).toBeNull();
    expect(formatBRL(1391143)).toMatch(/R\$\s?13\.911/);
  });
});
