/**
 * Resultados do negócio (puro, testável): agrega os pedidos do ERP (view `relatorio.pedidos`) por período.
 * Cancelado não conta. Recompra = pedido de quem já tinha comprado antes (2º pedido em diante).
 */
import { addDays, weekStartOf } from "./cronograma";

export interface PedidoRow {
  dia: string;
  canal: string;
  tipo_entrega: string | null;
  forma_pagamento: string;
  status: string;
  total_cents: number;
  cliente_pedido_n: number | null;
}

export interface ItemRow {
  produto: string;
  quantidade: number;
  total_cents: number;
}

export type Periodo = "semana" | "mes" | "30d";

export interface Range {
  start: string;
  end: string;
}

export const PERIODO_LABEL: Record<Periodo, string> = { "30d": "30 dias", semana: "Semana", mes: "Mês" };

/** Período atual e o anterior comparável (mesmo número de dias, até o mesmo ponto). */
export function ranges(p: Periodo, today: string): { cur: Range; prev: Range } {
  if (p === "semana") {
    const start = weekStartOf(today);
    const days = (Date.parse(today) - Date.parse(start)) / 86_400_000;
    return { cur: { start, end: today }, prev: { start: addDays(start, -7), end: addDays(start, -7 + days) } };
  }
  if (p === "mes") {
    const start = `${today.slice(0, 7)}-01`;
    const d = new Date(`${start}T12:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - 1);
    const prevStart = d.toISOString().slice(0, 10);
    const elapsed = Number(today.slice(8, 10)) - 1;
    const prevEndMax = addDays(start, -1);
    const prevEnd = addDays(prevStart, elapsed);
    return { cur: { start, end: today }, prev: { start: prevStart, end: prevEnd < prevEndMax ? prevEnd : prevEndMax } };
  }
  return { cur: { start: addDays(today, -29), end: today }, prev: { start: addDays(today, -59), end: addDays(today, -30) } };
}

export const CANAL_LABEL: Record<string, string> = {
  whatsapp_organico: "WhatsApp",
  whatsapp: "WhatsApp",
  whatsapp_anuncio: "Anúncio",
  recompra: "Recompra",
  balcao: "Balcão",
  instagram: "Instagram",
  painel: "Painel",
  ifood: "iFood",
  outro: "Outros",
};
export const PAGAMENTO_LABEL: Record<string, string> = { pix: "Pix", cartao: "Cartão", dinheiro: "Dinheiro", nao_informado: "Não informado" };

export interface Resumo {
  faturamento: number;
  pedidos: number;
  ticket: number;
  /** % dos pedidos que são de quem já comprou antes. */
  recompraPct: number;
  /** Faturamento vindo de anúncio. */
  anuncio: number;
  porDia: { dia: string; cents: number; pedidos: number }[];
  porCanal: { canal: string; label: string; cents: number; pedidos: number }[];
  entrega: { delivery: number; retirada: number };
  pagamento: { forma: string; label: string; pedidos: number }[];
}

export function resumir(rows: readonly PedidoRow[], r: Range): Resumo {
  const ok = rows.filter((x) => x.status !== "cancelado" && x.dia >= r.start && x.dia <= r.end);
  const faturamento = ok.reduce((s, x) => s + Number(x.total_cents), 0);
  const recompra = ok.filter((x) => (x.cliente_pedido_n ?? 1) >= 2).length;

  const dias: Resumo["porDia"] = [];
  for (let d = r.start; d <= r.end; d = addDays(d, 1)) dias.push({ dia: d, cents: 0, pedidos: 0 });
  const idx = new Map(dias.map((d, i) => [d.dia, i]));
  for (const x of ok) {
    const i = idx.get(x.dia);
    if (i === undefined) continue;
    dias[i]!.cents += Number(x.total_cents);
    dias[i]!.pedidos++;
  }

  const canal = new Map<string, { cents: number; pedidos: number }>();
  for (const x of ok) {
    const k = x.canal === "whatsapp" ? "whatsapp_organico" : x.canal;
    const c = canal.get(k) ?? { cents: 0, pedidos: 0 };
    c.cents += Number(x.total_cents);
    c.pedidos++;
    canal.set(k, c);
  }
  const pag = new Map<string, number>();
  for (const x of ok) pag.set(x.forma_pagamento, (pag.get(x.forma_pagamento) ?? 0) + 1);

  return {
    faturamento,
    pedidos: ok.length,
    ticket: ok.length ? Math.round(faturamento / ok.length) : 0,
    recompraPct: ok.length ? recompra / ok.length : 0,
    anuncio: ok.filter((x) => x.canal === "whatsapp_anuncio").reduce((s, x) => s + Number(x.total_cents), 0),
    porDia: dias,
    porCanal: [...canal.entries()]
      .map(([k, v]) => ({ canal: k, label: CANAL_LABEL[k] ?? k, ...v }))
      .sort((a, b) => b.cents - a.cents),
    entrega: {
      delivery: ok.filter((x) => x.tipo_entrega === "delivery").length,
      retirada: ok.filter((x) => x.tipo_entrega === "retirada").length,
    },
    pagamento: [...pag.entries()].map(([k, v]) => ({ forma: k, label: PAGAMENTO_LABEL[k] ?? k, pedidos: v })).sort((a, b) => b.pedidos - a.pedidos),
  };
}

/** Variação % (null quando o anterior é zero). */
export const delta = (cur: number, prev: number): number | null => (prev > 0 ? (cur - prev) / prev : null);

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const brl2 = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const formatBRL = (cents: number, decimals = false) => (decimals ? brl2 : brl).format(cents / 100);
