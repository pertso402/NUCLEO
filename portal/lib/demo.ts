import { addDays, weekStartOf, type CTask } from "./cronograma";
import type { Recado } from "@/components/CronogramaView";
import type { ItemRow, PedidoRow } from "./resultados";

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
