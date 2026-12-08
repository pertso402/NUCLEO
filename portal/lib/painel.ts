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
  /** Entrega cobrada do cliente nas vendas diretas (repassada ao entregador). */
  taxa_entrega_cents?: number;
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

/** Premissas de custo vigentes a partir de uma data (ERP `painel.premissas`). */
export interface Premissa {
  vigente_desde: string;
  cmv_pct: number;
  preco_p_cents: number;
  preco_m_cents: number;
  preco_g_cents: number;
  isopor_cents: number;
  sacola_cents: number;
  lacre_cents: number;
}
/** Fechamento de um app (iFood/Keeta) por período (ERP `painel.fechamentos`). */
export interface Fechamento {
  canal: "ifood" | "keeta";
  periodo_inicio: string;
  periodo_fim: string;
  pedidos: number;
  itens_cents: number;
  taxas_cents: number;
  liquido_cents: number;
  marmitas_p: number;
  marmitas_m: number;
  marmitas_g: number;
  bebidas_doces_cents: number;
}
export interface MarmitasDia {
  dia: string;
  /** canal do pedido direto (whatsapp, balcao…); ausente em dados antigos */
  canal?: string;
  p: number | null;
  m: number | null;
  g: number | null;
}
/** Pedidos de um app num dia (dos relatórios da plataforma): só serve para distribuir o fechamento pelos dias. */
export interface AppDia {
  canal: string;
  dia: string;
  pedidos: number;
  itens_cents: number;
  /** taxas do dia (informadas ou itens − líquido); null = estimar pelo último fechamento */
  taxas_cents?: number | null;
  marmitas_p?: number;
  marmitas_m?: number;
  marmitas_g?: number;
}
export interface CustoExtra {
  competencia: string;
  categoria: string;
  valor_cents: number;
  descricao?: string | null;
}

export interface Dados {
  premissas?: Premissa[];
  fechamentos?: Fechamento[];
  marmitasDia?: MarmitasDia[];
  appsDia?: AppDia[];
  custosExtras?: CustoExtra[];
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

/** Período escolhido: um dos atalhos ou datas livres (início e fim). */
export type Sel = Periodo | Range;

/** Mesmo número de dias, logo antes do período. */
export function rangeAnterior(r: Range): Range {
  const dias = Math.round((Date.parse(r.end) - Date.parse(r.start)) / 86_400_000);
  return { start: addDays(r.start, -(dias + 1)), end: addDays(r.start, -1) };
}

export function rangesDe(sel: Sel, today: string): { cur: Range; prev: Range } {
  if (typeof sel === "string") return ranges(sel, today);
  return { cur: sel, prev: rangeAnterior(sel) };
}

export function vendas(pedidos: readonly P[], periodo: Sel, today: string) {
  const { cur, prev } = rangesDe(periodo, today);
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

// ------------------------------------------------------------------ apps (iFood/Keeta) e resultado

const dias = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000) + 1;

/** Parte de cada fechamento que cai no período, proporcional aos dias (fechamentos são mensais/por período). */
/**
 * Quanto de cada fechamento de app cai no período. Com o dia a dia do relatório da plataforma, a parte é
 * a fração dos pedidos do fechamento feitos nesses dias (dia sem venda = zero). Sem ele, proporcional aos dias
 * (marcado como estimado).
 */
export function appsNoPeriodo(fechamentos: readonly Fechamento[], r: Range, appsDia: readonly AppDia[] = []) {
  const out = new Map<string, { canal: string; fator: number; pedidos: number; itens: number; taxas: number; liquido: number; p: number; m: number; g: number; cobertura: number; estimado: boolean }>();
  for (const f of fechamentos) {
    const ini = f.periodo_inicio > r.start ? f.periodo_inicio : r.start;
    const fim = f.periodo_fim < r.end ? f.periodo_fim : r.end;
    if (ini > fim) continue;
    const doFech = appsDia.filter((a) => a.canal === f.canal && a.dia >= f.periodo_inicio && a.dia <= f.periodo_fim);
    const totalDia = sum(doFech.map((a) => Number(a.pedidos)));
    const estimado = totalDia === 0;
    const fator = estimado
      ? dias(ini, fim) / dias(f.periodo_inicio, f.periodo_fim)
      : sum(doFech.filter((a) => a.dia >= ini && a.dia <= fim).map((a) => Number(a.pedidos))) / totalDia;
    if (fator === 0) continue;
    const x = out.get(f.canal) ?? { canal: f.canal, fator: 0, pedidos: 0, itens: 0, taxas: 0, liquido: 0, p: 0, m: 0, g: 0, cobertura: 0, estimado: false };
    x.fator += fator;
    x.pedidos += Number(f.pedidos) * fator;
    x.itens += Number(f.itens_cents) * fator;
    x.taxas += Number(f.taxas_cents) * fator;
    x.liquido += Number(f.liquido_cents) * fator;
    x.p += Number(f.marmitas_p) * fator;
    x.m += Number(f.marmitas_m) * fator;
    x.g += Number(f.marmitas_g) * fator;
    x.cobertura += dias(ini, fim);
    x.estimado ||= estimado;
    out.set(f.canal, x);
  }
  // Dias lançados diariamente que ainda não têm fechamento: entram direto (números do próprio dia).
  for (const a of appsDia) {
    if (a.dia < r.start || a.dia > r.end) continue;
    if (fechamentos.some((f) => f.canal === a.canal && a.dia >= f.periodo_inicio && a.dia <= f.periodo_fim)) continue;
    const ult = fechamentos.filter((f) => f.canal === a.canal && Number(f.itens_cents) > 0).sort((x, y) => (x.periodo_fim < y.periodo_fim ? 1 : -1))[0];
    const taxas = a.taxas_cents ?? (ult ? (Number(a.itens_cents) * Number(ult.taxas_cents)) / Number(ult.itens_cents) : 0);
    const x = out.get(a.canal) ?? { canal: a.canal, fator: 0, pedidos: 0, itens: 0, taxas: 0, liquido: 0, p: 0, m: 0, g: 0, cobertura: 0, estimado: false };
    x.pedidos += Number(a.pedidos);
    x.itens += Number(a.itens_cents);
    x.taxas += taxas;
    x.liquido += Number(a.itens_cents) - taxas;
    x.p += Number(a.marmitas_p ?? 0);
    x.m += Number(a.marmitas_m ?? 0);
    x.g += Number(a.marmitas_g ?? 0);
    x.cobertura += 1;
    out.set(a.canal, x);
  }
  return [...out.values()].map((x) => ({ ...x, pedidos: Math.round(x.pedidos), itens: Math.round(x.itens), taxas: Math.round(x.taxas), liquido: Math.round(x.liquido) }));
}

const DIRETO_LABEL: Record<string, string> = {
  whatsapp_organico: "WhatsApp",
  whatsapp: "WhatsApp",
  whatsapp_anuncio: "Anúncio",
  recompra: "Recompra",
  balcao: "Balcão",
  instagram: "Instagram",
  painel: "Balcão",
};

/** Marmitas vendidas no período: por canal (diretas do ERP + apps pelo fechamento) e por tamanho. */
export function marmitas(d: Dados, r: Range) {
  const canais = new Map<string, { canal: string; p: number; m: number; g: number; app: boolean; estimado: boolean }>();
  const add = (canal: string, p: number, m: number, g: number, app = false, estimado = false) => {
    const x = canais.get(canal) ?? { canal, p: 0, m: 0, g: 0, app, estimado };
    x.p += p;
    x.m += m;
    x.g += g;
    canais.set(canal, x);
  };
  for (const x of d.marmitasDia ?? []) {
    if (x.dia < r.start || x.dia > r.end) continue;
    add(DIRETO_LABEL[x.canal ?? ""] ?? (x.canal ? x.canal : "Vendas diretas"), x.p ?? 0, x.m ?? 0, x.g ?? 0);
  }
  for (const a of appsNoPeriodo(d.fechamentos ?? [], r, d.appsDia)) add(APP_LABEL[a.canal] ?? a.canal, Math.round(a.p), Math.round(a.m), Math.round(a.g), true, a.estimado);
  const lista = [...canais.values()].map((c) => ({ ...c, total: c.p + c.m + c.g })).filter((c) => c.total > 0).sort((a, b) => b.total - a.total);
  const p = sum(lista.map((c) => c.p));
  const m = sum(lista.map((c) => c.m));
  const g = sum(lista.map((c) => c.g));
  const diretas = sum(lista.filter((c) => !c.app).map((c) => c.total));
  return { canais: lista, p, m, g, total: p + m + g, diretas, apps: p + m + g - diretas };
}

export function premissaEm(premissas: readonly Premissa[], dia: string): Premissa | null {
  return [...premissas].filter((p) => p.vigente_desde <= dia).sort((a, b) => b.vigente_desde.localeCompare(a.vigente_desde))[0] ?? null;
}

export const APP_LABEL: Record<string, string> = { ifood: "iFood", keeta: "Keeta" };

/**
 * Resultado (DRE gerencial) do período:
 * faturamento (diretas + apps) − taxas dos apps − CMV das marmitas (35% do preço de balcão) − embalagens
 * − entrega repassada − contas pagas − outros custos. As embalagens (isopor por marmita, sacola e lacre por
 * pedido de app) ficam DENTRO do CMV de 35%: são mostradas à parte, mas não somam de novo (comida = CMV − embalagens).
 * Apps entram proporcionais aos dias do fechamento que caem no período.
 */
export function resultado(d: Dados, r: Range) {
  const prem = premissaEm(d.premissas ?? [], r.end);
  const diretos = d.pedidos.filter((p) => valid(p) && p.dia >= r.start && p.dia <= r.end);
  const vendasDiretas = sum(diretos.map((p) => Number(p.total_cents)));
  const entregaRepassada = sum(diretos.map((p) => Number(p.taxa_entrega_cents ?? 0)));
  const md = (d.marmitasDia ?? []).filter((x) => x.dia >= r.start && x.dia <= r.end);
  const dir = { p: sum(md.map((x) => x.p ?? 0)), m: sum(md.map((x) => x.m ?? 0)), g: sum(md.map((x) => x.g ?? 0)) };
  const apps = appsNoPeriodo(d.fechamentos ?? [], r, d.appsDia);
  const appsItens = sum(apps.map((a) => a.itens));
  const appsTaxas = sum(apps.map((a) => a.taxas));
  const appsPedidos = sum(apps.map((a) => a.pedidos));
  const marm = { p: dir.p + sum(apps.map((a) => a.p)), m: dir.m + sum(apps.map((a) => a.m)), g: dir.g + sum(apps.map((a) => a.g)) };
  const totalMarmitas = marm.p + marm.m + marm.g;
  const cmv = prem ? Math.round(prem.cmv_pct * (marm.p * prem.preco_p_cents + marm.m * prem.preco_m_cents + marm.g * prem.preco_g_cents)) : 0;
  const isopor = prem ? Math.round(totalMarmitas * prem.isopor_cents) : 0;
  const sacola = prem ? Math.round(appsPedidos * prem.sacola_cents) : 0;
  const lacre = prem ? Math.round(appsPedidos * prem.lacre_cents) : 0;
  const sacolaLacre = sacola + lacre;
  const comida = cmv - isopor - sacolaLacre;
  const contasPagas = sum(d.despesas.filter((x) => x.pago_dia && x.pago_dia >= r.start && x.pago_dia <= r.end).map((x) => Number(x.valor_cents)));
  const extrasLista = (d.custosExtras ?? []).filter((x) => x.competencia >= r.start && x.competencia <= r.end);
  const extras = sum(extrasLista.map((x) => Number(x.valor_cents)));
  const empresas = sum(d.recebimentos.filter((x) => x.pago_dia && x.pago_dia >= r.start && x.pago_dia <= r.end).map((x) => Number(x.valor_cents)));
  const faturamento = vendasDiretas + appsItens + empresas;
  const custos = appsTaxas + cmv + entregaRepassada + contasPagas + extras;
  return {
    range: r,
    premissa: prem,
    faturamento,
    vendasDiretas,
    pedidosDiretos: diretos.length,
    empresas,
    apps,
    appsItens,
    appsTaxas,
    appsPedidos,
    marmitas: { ...marm, total: totalMarmitas },
    cmv,
    isopor,
    sacola,
    lacre,
    sacolaLacre,
    comida,
    entregaRepassada,
    contasPagas,
    extras,
    extrasLista,
    resultado: faturamento - custos,
    margem: faturamento ? (faturamento - custos) / faturamento : 0,
    temApps: apps.length > 0,
  };
}

/** Resultado mês a mês (últimos `n` meses, o atual até hoje). */
export function mesesResultado(d: Dados, today: string, n = 6) {
  const m0 = `${today.slice(0, 7)}-01`;
  return Array.from({ length: n }, (_, i) => {
    const dt = new Date(`${m0}T12:00:00Z`);
    dt.setUTCMonth(dt.getUTCMonth() - (n - 1 - i));
    const ini = dt.toISOString().slice(0, 10);
    const e = new Date(dt);
    e.setUTCMonth(e.getUTCMonth() + 1);
    const fimMes = addDays(e.toISOString().slice(0, 10), -1);
    const r = resultado(d, { start: ini, end: fimMes < today ? fimMes : today });
    return { mes: ini, entradas: r.faturamento, despesas: r.faturamento - r.resultado, resultado: r.resultado };
  });
}

export { ranges, resumir };
