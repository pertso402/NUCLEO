import { addDays, weekStartOf, type CTask } from "./cronograma";
import type { Recado } from "@/components/CronogramaView";

/** Dados fictícios para conferir o visual em desenvolvimento (/?demo=1). Nunca usados em produção. */
export function demoData(today: string): { clientName: string; tasks: CTask[]; recados: Recado[] } {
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
    recados: [
      { id: "r1", body: "Campanha de delivery no ar desde terça. Primeiro relatório sai sexta.", link_url: null, when: "há 3 h" },
      { id: "r2", body: "Cardápio novo publicado com os combos de verão.", link_url: "https://example.com", when: "ontem" },
    ],
  };
}
