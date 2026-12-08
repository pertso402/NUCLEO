import { addDays, weekStartOf, type CTask } from "./cronograma";
import type { Recado } from "@/components/CronogramaView";
import type { ItemRow, PedidoRow } from "./resultados";
import type { Dados, P } from "./painel";

/** Dados fictícios para conferir o visual em desenvolvimento (/?demo=1). Nunca usados em produção. */
export function demoData(today: string): { clientName: string; tasks: CTask[]; recados: Recado[]; top: ItemRow[] } {
  const w = weekStartOf(today);
  let n = 0;
  const t = (p: Partial<CTask>): CTask => ({
    id: `demo-${n++}`,
    title: "",
    status: "planejado",
    project_name: "Chapelão",
    area_name: "Marketing",
    area_position: 0,
    planned_on: null,
    due_on: null,
    done_on: null,
    deliverable_url: null,
    sequence: null,
    ...p,
  });
  return {
    clientName: "Chapelão",
    tasks: [
      t({ title: "Carrossel: cardápio de verão", status: "entregue", planned_on: w, done_on: w, deliverable_url: "https://instagram.com" }),
      t({ title: "Ajustar públicos da campanha de delivery", status: "entregue", area_name: "Tráfego", area_position: 1, planned_on: addDays(w, 1), done_on: addDays(w, 1) }),
      t({ title: "Gravar 3 reels do lanche da casa", status: "em_andamento", planned_on: today }),
      t({ title: "Relatório semanal de vendas", area_name: "Resultados", area_position: 2, planned_on: today }),
      t({ title: "Subir campanha de recompra no WhatsApp", area_name: "Retenção", area_position: 3, planned_on: addDays(w, 3) }),
      t({ title: "Fotos dos combos novos", planned_on: addDays(w, 4) }),
      t({ title: "Roteiro dos reels da semana que vem", sequence: 0 }),
      t({ title: "Teste A/B do criativo de delivery", area_name: "Tráfego", area_position: 1, sequence: 1 }),
      t({ title: "Campanha de Natal", planned_on: addDays(w, 9) }),
      t({ title: "Cupom de aniversário no cardápio", area_name: "Retenção", area_position: 3, planned_on: addDays(w, 16) }),
      t({ title: "Landing page do iFood", status: "entregue", done_on: addDays(w, -5), deliverable_url: "https://example.com" }),
    ],
    top: [
      { produto: "Marmitex Média", quantidade: 84, total_cents: 159600 },
      { produto: "X-Chapelão", quantidade: 61, total_cents: 170800 },
      { produto: "Combo Família", quantidade: 22, total_cents: 154000 },
      { produto: "Maionese M", quantidade: 19, total_cents: 76000 },
      { produto: "Refrigerante 2L", quantidade: 17, total_cents: 22100 },
    ],
    recados: [
      { id: "r1", body: "Campanha de delivery no ar desde terça. Primeiro relatório sai sexta.", link_url: null, when: "há 3 h" },
      { id: "r2", body: "Cardápio novo publicado com os combos de verão.", link_url: "https://example.com", when: "ontem" },
    ],
  };
}

/** ~70 dias de pedidos fictícios determinísticos para a aba Resultados. */
export function demoPedidos(today: string): PedidoRow[] {
  const canais = ["whatsapp_organico", "whatsapp_organico", "whatsapp_anuncio", "recompra", "balcao", "recompra"];
  const pags = ["pix", "pix", "cartao", "dinheiro"];
  const out: PedidoRow[] = [];
  for (let i = 0; i < 70; i++) {
    const dia = addDays(today, -i);
    const n = 3 + ((i * 7) % 5) + (i < 30 ? 1 : 0);
    for (let k = 0; k < n; k++) {
      out.push({
        dia,
        canal: canais[(i + k) % canais.length]!,
        tipo_entrega: (i + k) % 2 ? "delivery" : "retirada",
        forma_pagamento: pags[(i * 3 + k) % pags.length]!,
        status: (i + k) % 17 === 0 ? "cancelado" : "entregue",
        total_cents: 2500 + ((i * 131 + k * 977) % 4500),
        cliente_pedido_n: (i + k) % 3 === 0 ? 2 : 1,
      });
    }
  }
  return out;
}

/** Painel completo fictício (determinístico) para conferir o visual: /?demo=1 */
export function demoDados(today: string): Dados {
  const canais = ["whatsapp_organico", "whatsapp_organico", "whatsapp_anuncio", "recompra", "balcao", "whatsapp_organico", "recompra"];
  const pags = ["pix", "pix", "cartao", "dinheiro"];
  const produtos = [
    ["Marmitex Pequena", "Marmitas", 1800],
    ["Marmitex Média", "Marmitas", 2200],
    ["Marmitex Grande", "Marmitas", 2600],
    ["X-Chapelão", "Lanches", 3200],
    ["Combo Família", "Combos", 7900],
    ["Maionese M", "Acompanhamentos", 4000],
    ["Refrigerante 2L", "Bebidas", 1300],
  ] as const;
  const pedidos: P[] = [];
  const itens: Dados["itens"] = [];
  for (let i = 0; i < 200; i++) {
    const dia = addDays(today, -i);
    const dow = new Date(`${dia}T12:00:00Z`).getUTCDay();
    const n = (dow === 0 ? 2 : dow === 5 || dow === 6 ? 7 : 4) + ((i * 7) % 3);
    for (let k = 0; k < n; k++) {
      const hora = [11, 11, 12, 12, 13, 18, 19, 19, 20, 21][(i + k * 3) % 10]!;
      if (i === 0 && hora > new Date().getUTCHours() - 3) continue;
      const total = 2500 + ((i * 131 + k * 977) % 4500);
      pedidos.push({
        dia,
        hora,
        dia_semana: dow === 0 ? 7 : dow,
        canal: canais[(i + k) % canais.length]!,
        tipo_entrega: (i + k) % 2 ? "delivery" : "retirada",
        forma_pagamento: pags[(i * 3 + k) % pags.length]!,
        status: (i + k) % 19 === 0 ? "cancelado" : i === 0 && k === 0 ? "preparando" : "entregue",
        total_cents: total,
        cliente_pedido_n: (i + k) % 3 === 0 ? 1 : 2,
        cliente_ref: `c${(i * 5 + k * 11) % 140}`,
        cliente_indicado: (i + k) % 9 === 0,
        cliente_veio_de_anuncio: (i + k) % 5 === 0,
      });
      if (i < 120) {
        const pr = produtos[(i + k * 2) % produtos.length]!;
        itens.push({ dia, produto: pr[0], categoria: pr[1], quantidade: 1 + ((i + k) % 2), total_cents: pr[2] * (1 + ((i + k) % 2)) });
      }
    }
  }
  const clientes = Array.from({ length: 180 }, (_, i) => ({
    cliente_ref: `c${i}`,
    cadastro_dia: addDays(today, -((i * 7) % 200)),
    veio_de_anuncio: i % 4 === 0,
    indicado: i % 9 === 0,
  }));
  const despesas: Dados["despesas"] = [];
  const centros = ["Insumos", "Insumos", "Embalagens", "Aluguel", "Energia", "Anúncios", "Salários"];
  for (let i = 0; i < 180; i += 3) {
    const d = addDays(today, -i);
    despesas.push({ competencia: d, pago_dia: i < 3 ? null : d, status: i < 3 ? "aberto" : "pago", valor_cents: 18000 + ((i * 337) % 52000), centro: centros[i % centros.length]!, recorrente: i % 7 === 3 });
  }
  return {
    premissas: [{ vigente_desde: "2026-10-14", cmv_pct: 0.35, preco_p_cents: 1900, preco_m_cents: 2100, preco_g_cents: 2300, isopor_cents: 60, sacola_cents: 50, lacre_cents: 4.9 }],
    fechamentos: [
      { canal: "ifood", periodo_inicio: addDays(today, -52), periodo_fim: addDays(today, -22), pedidos: 400, itens_cents: 1500000, taxas_cents: 600000, liquido_cents: 900000, marmitas_p: 250, marmitas_m: 120, marmitas_g: 100, bebidas_doces_cents: 80000 },
      { canal: "keeta", periodo_inicio: addDays(today, -52), periodo_fim: addDays(today, -22), pedidos: 200, itens_cents: 900000, taxas_cents: 340000, liquido_cents: 560000, marmitas_p: 100, marmitas_m: 50, marmitas_g: 110, bebidas_doces_cents: 30000 },
    ],
    marmitasDia: Array.from({ length: 120 }, (_, i) => ({ dia: addDays(today, -i), canal: ["whatsapp_organico", "balcao", "recompra"][i % 3]!, p: 2 + (i % 3), m: 1 + (i % 2), g: 1 + (i % 4 === 0 ? 1 : 0) })),
    appsDia: Array.from({ length: 31 }, (_, i) => ({ canal: i % 2 ? "keeta" : "ifood", dia: addDays(today, -22 - (i >> 1)), pedidos: 10 + (i % 5), itens_cents: 30000 })),
    custosExtras: [],
    pedidos,
    itens,
    clientes,
    ifood: [{ periodo_inicio: addDays(today, -30), periodo_fim: addDays(today, -1), pedidos: 64, valor_cents: 238000, taxa_entrega_cents: 0, novos_clientes: 21 }],
    despesas,
    recebimentos: [{ competencia: addDays(today, -10), pago_dia: addDays(today, -8), valor_cents: 145000 }],
  };
}
