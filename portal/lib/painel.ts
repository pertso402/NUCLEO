/**
 * Painel do negócio (puro, testável). Tudo é calculado no aparelho a partir de uma carga única
 * — trocar de aba ou de período não vai ao servidor. Dinheiro em centavos; dias ISO em São Paulo.
 */
import { addDays, weekStartOf } from "./cronograma";
import { ranges, resumir, type Periodo, type PedidoRow, type Range } from "./resultados";

export type { Periodo, Range };

/** Pedido compacto que vem do servidor. */
export interface P extends PedidoRow {
  hora: number;
  /** 1 seg … 7 dom */
  dia_semana: number;
  cliente_ref: string;
  cliente_indicado: boolean;
  cliente_veio_de_anuncio: boolean;
}
export interface Item {
  dia: string;
  produto: string;
  categoria: string;
  quantidade: number;
  total_cents: number;
}
export interface Cliente {
  cliente_ref: string;
  cadastro_dia: string;
  veio_de_anuncio: boolean;
  indicado: boolean;
}
export interface Ifood {
  periodo_inicio: string;
  periodo_fim: string;
  pedidos: number;
  valor_cents: number;
  taxa_entrega_cents: number;
  novos_clientes: number;
}
export interface Despesa {
  competencia: string | null;
  pago_dia: string | null;
  status: string | null;
  valor_cents: number;
  centro: string;
  recorrente: boolean;
}
export interface Recebimento {
  competencia: string | null;
  pago_dia: string | null;
  valor_cents: number;
}

export interface Dados {
  pedidos: P[];
  itens: Item[];
  clientes: Cliente[];
  ifood: Ifood[];
  despesas: Despesa[];
  recebimentos: Recebimento[];
}

const valid = (p: P) => p.status !== "cancelado";
const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

// ------------------------------------------------------------------ hoje

export interface Hoje {
  faturamento: number;
  pedidos: number;
  ticket: number;
  /** Mesmo dia da semana passada, até a mesma hora. */
  semanaPassadaAteAgora: number;
  porHora: { hora: number; hoje: number; semanaPassada: number }[];
  canais: { canal: string; cents: number; pedidos: number }[];
  emAberto: number;
}

/** Hoje hora a hora, contra o mesmo dia da semana passada (até a hora atual). */
export function hoje(pedidos: readonly P[], today: string, horaAgora: number): Hoje {
  const lastWeek = addDays(today, -7);
  const h = pedidos.filter((p) => valid(p) && p.dia === today);
  const lw = pedidos.filter((p) => valid(p) && p.dia === lastWeek);
  const horas = Array.from({ length: 24 }, (_, hora) => ({
    hora,
    hoje: sum(h.filter((p) => p.hora === hora).map((p) => Number(p.total_cents))),
    semanaPassada: sum(lw.filter((p) => p.hora === hora).map((p) => Number(p.total_cents))),
  }));
  const faturamento = sum(h.map((p) => Number(p.total_cents)));
  const canal = new Map<string, { cents: number; pedidos: number }>();
  for (const p of h) {
    const c = canal.get(p.canal) ?? { cents: 0, pedidos: 0 };
    c.cents += Number(p.total_cents);
    c.pedidos++;
    canal.set(p.canal, c);
  }
  return {
    faturamento,
    pedidos: h.length,
    ticket: h.length ? Math.round(faturamento / h.length) : 0,
    semanaPassadaAteAgora: sum(lw.filter((p) => p.hora <= horaAgora).map((p) => Number(p.total_cents))),
    porHora: horas,
    canais: [...canal.entries()].map(([k, v]) => ({ canal: k, ...v })).sort((a, b) => b.cents - a.cents),
    emAberto: h.filter((p) => ["pendente", "preparando", "pronto", "saiu_entrega"].includes(p.status)).length,
  };
}

// ------------------------------------------------------------------ vendas

/** Mapa de calor dia da semana (0 seg … 6 dom) × hora: faturamento no período. */
export function heatmap(pedidos: readonly P[], r: Range): number[][] {
  const g = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0));
  for (const p of pedidos) {
    if (!valid(p) || p.dia < r.start || p.dia > r.end) continue;
    g[(p.dia_semana + 6) % 7]![p.hora]! += Number(p.total_cents);
  }
  return g;
}

/** Faturamento semanal (seg–dom) nas últimas `n` semanas. */
export function semanas(pedidos: readonly P[], today: string, n = 12) {
  const last = weekStartOf(today);
  const starts = Array.from({ length: n }, (_, i) => addDays(last, -7 * (n - 1 - i)));
  const map = new Map(starts.map((s) => [s, { cents: 0, pedidos: 0 }]));
  for (const p of pedidos) {
    if (!valid(p)) continue;
    const w = map.get(weekStartOf(p.dia));
    if (w) {
      w.cents += Number(p.total_cents);
      w.pedidos++;
    }
  }
  return starts.map((s) => ({ semana: s, ...map.get(s)! }));
}

export function vendas(pedidos: readonly P[], periodo: Periodo, today: string) {
  const { cur, prev } = ranges(periodo, today);
  return { range: cur, prevRange: prev, cur: resumir(pedidos, cur), prev: resumir(pedidos, prev), heat: heatmap(pedidos, cur) };
}

// ------------------------------------------------------------------ cardápio

export function cardapio(itens: readonly Item[], r: Range) {
  const inR = itens.filter((i) => i.dia >= r.start && i.dia <= r.end);
  const prod = new Map<string, { produto: string; categoria: string; qtd: number; cents: number }>();
  const cat = new Map<string, number>();
  for (const i of inR) {
    const x = prod.get(i.produto) ?? { produto: i.produto, categoria: i.categoria, qtd: 0, cents: 0 };
    x.qtd += Number(i.quantidade);
    x.cents += Number(i.total_cents);
    prod.set(i.produto, x);
    cat.set(i.categoria, (cat.get(i.categoria) ?? 0) + Number(i.total_cents));
  }
  const total = sum([...cat.values()]);
  const list = [...prod.values()];
  return {
    total,
    porQtd: [...list].sort((a, b) => b.qtd - a.qtd).slice(0, 8),
    porReceita: [...list].sort((a, b) => b.cents - a.cents).slice(0, 8),
    categorias: [...cat.entries()].map(([categoria, cents]) => ({ categoria, cents, pct: total ? cents / total : 0 })).sort((a, b) => b.cents - a.cents),
    produtos: list.length,
  };
}

// ------------------------------------------------------------------ clientes

export function clientes(pedidos: readonly P[], base: readonly Cliente[], r: Range, today: string) {
  const ok = pedidos.filter(valid);
  const first = new Map<string, string>();
  const last = new Map<string, string>();
  for (const p of ok) {
    if (!first.has(p.cliente_ref) || p.dia < first.get(p.cliente_ref)!) first.set(p.cliente_ref, p.dia);
    if (!last.has(p.cliente_ref) || p.dia > last.get(p.cliente_ref)!) last.set(p.cliente_ref, p.dia);
  }
  const noPeriodo = ok.filter((p) => p.dia >= r.start && p.dia <= r.end);
  const ativos = new Set(noPeriodo.map((p) => p.cliente_ref));
  const novos = [...ativos].filter((c) => (first.get(c) ?? "") >= r.start);
  const pedidosPorCliente = new Map<string, number>();
  for (const p of noPeriodo) pedidosPorCliente.set(p.cliente_ref, (pedidosPorCliente.get(p.cliente_ref) ?? 0) + 1);
  const voltaram = [...pedidosPorCliente.values()].filter((n) => n >= 2).length;

  const d30 = addDays(today, -30);
  const d60 = addDays(today, -60);
  let sumidos30 = 0;
  let sumidos60 = 0;
  for (const [, d] of last) {
    if (d < d60) sumidos60++;
    else if (d < d30) sumidos30++;
  }
  // recompra mês a mês: % de clientes do mês que já tinham comprado antes
  const meses: { mes: string; clientes: number; recorrentes: number }[] = [];
  const m0 = `${today.slice(0, 7)}-01`;
  for (let i = 5; i >= 0; i--) {
    const d = new Date(`${m0}T12:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - i);
    const ini = d.toISOString().slice(0, 10);
    const e = new Date(d);
    e.setUTCMonth(e.getUTCMonth() + 1);
    const fim = addDays(e.toISOString().slice(0, 10), -1);
    const cs = new Set(ok.filter((p) => p.dia >= ini && p.dia <= fim).map((p) => p.cliente_ref));
    meses.push({ mes: ini, clientes: cs.size, recorrentes: [...cs].filter((c) => (first.get(c) ?? "") < ini).length });
  }
  return {
    base: base.length,
    ativos: ativos.size,
    novos: novos.length,
    recorrentes: ativos.size - novos.length,
    /** clientes que compraram 2+ vezes dentro do período */
    voltaram,
    frequencia: ativos.size ? noPeriodo.length / ativos.size : 0,
    sumidos30,
    sumidos60,
    deAnuncio: base.filter((c) => c.veio_de_anuncio).length,
    indicados: base.filter((c) => c.indicado).length,
    cadastrosNoPeriodo: base.filter((c) => c.cadastro_dia >= r.start && c.cadastro_dia <= r.end).length,
    meses,
  };
}

// ------------------------------------------------------------------ iFood

/** Relatórios do iFood que caem no período (pelo início do relatório). */
export function ifood(rows: readonly Ifood[], r: Range) {
  const inR = rows.filter((x) => x.periodo_inicio <= r.end && x.periodo_fim >= r.start);
  return {
    pedidos: sum(inR.map((x) => Number(x.pedidos))),
    cents: sum(inR.map((x) => Number(x.valor_cents))),
    novos: sum(inR.map((x) => Number(x.novos_clientes))),
    relatorios: inR.length,
    ultimo: [...rows].sort((a, b) => b.periodo_fim.localeCompare(a.periodo_fim))[0]?.periodo_fim ?? null,
  };
}

// ------------------------------------------------------------------ financeiro (caixa do mês)


/**
 * Resultado de caixa do mês: entradas (pedidos + iFood + empresas recebidas) − despesas pagas.
 * Compras de insumo entram como despesa quando a conta é paga.
 */
export function financeiro(d: Dados, mes: string, today: string) {
  const ini = `${mes.slice(0, 7)}-01`;
  const e = new Date(`${ini}T12:00:00Z`);
  e.setUTCMonth(e.getUTCMonth() + 1);
  const fimMes = addDays(e.toISOString().slice(0, 10), -1);
  const fim = fimMes < today ? fimMes : today;
  const r = { start: ini, end: fim };

  const vendasLoja = sum(d.pedidos.filter((p) => valid(p) && p.dia >= ini && p.dia <= fim).map((p) => Number(p.total_cents)));
  const ifoodMes = ifood(d.ifood, r).cents;
  const empresas = sum(d.recebimentos.filter((x) => x.pago_dia && x.pago_dia >= ini && x.pago_dia <= fim).map((x) => Number(x.valor_cents)));
  const pagas = d.despesas.filter((x) => x.pago_dia && x.pago_dia >= ini && x.pago_dia <= fim);
  const despesas = sum(pagas.map((x) => Number(x.valor_cents)));
  const aPagar = sum(
    d.despesas.filter((x) => !x.pago_dia && x.competencia && x.competencia >= ini && x.competencia <= fimMes).map((x) => Number(x.valor_cents)),
  );
  const centro = new Map<string, number>();
  for (const x of pagas) centro.set(x.centro, (centro.get(x.centro) ?? 0) + Number(x.valor_cents));
  const entradas = vendasLoja + ifoodMes + empresas;
  return {
    range: r,
    entradas,
    vendasLoja,
    ifood: ifoodMes,
    empresas,
    despesas,
    aPagar,
    resultado: entradas - despesas,
    margem: entradas ? (entradas - despesas) / entradas : 0,
    porCentro: [...centro.entries()].map(([nome, cents]) => ({ nome, cents })).sort((a, b) => b.cents - a.cents),
    temDespesas: d.despesas.length > 0,
  };
}

/** Últimos `n` meses: entradas × despesas pagas × resultado. */
export function mesesFinanceiro(d: Dados, today: string, n = 6) {
  const m0 = `${today.slice(0, 7)}-01`;
  return Array.from({ length: n }, (_, i) => {
    const dt = new Date(`${m0}T12:00:00Z`);
    dt.setUTCMonth(dt.getUTCMonth() - (n - 1 - i));
    const f = financeiro(d, dt.toISOString().slice(0, 10), today);
    return { mes: f.range.start, entradas: f.entradas, despesas: f.despesas, resultado: f.resultado };
  });
}

export { ranges, resumir };
