/**
 * Visibilidade no Portal do Cliente — mesma regra da view `portal.tasks` (migration 20261201120000_portal.sql).
 * Escolha da tarefa manda; sem escolha, herda do departamento, mas tarefa de faturamento (cobrança, proposta)
 * e tarefa sem departamento ficam escondidas. Descartada nunca aparece.
 */
export interface PortalTaskLike {
  status: "todo" | "doing" | "done" | "dropped";
  client_visible: boolean | null;
  moves_revenue: boolean;
  area_id: string | null;
}

export function clientSees(t: PortalTaskLike, areaVisible: boolean | null | undefined): boolean {
  if (t.status === "dropped") return false;
  if (t.client_visible !== null) return t.client_visible;
  if (t.moves_revenue) return false;
  return t.area_id ? Boolean(areaVisible) : false;
}

/** Por que está visível/escondida, em poucas palavras (para o Peter entender a regra). */
export function visibilityReason(t: PortalTaskLike, areaVisible: boolean | null | undefined): string {
  if (t.client_visible === true) return "você mostrou";
  if (t.client_visible === false) return "você escondeu";
  if (t.moves_revenue) return "faturamento fica interno";
  if (!t.area_id) return "sem departamento fica interna";
  return areaVisible ? "departamento visível" : "departamento interno";
}

/** "agora", "há 5 min", "há 3 h", "ontem", "há 4 dias", "nunca entrou". */
export function seenAgo(iso: string | null, now: Date): string {
  if (!iso) return "nunca entrou";
  const min = Math.round((now.getTime() - new Date(iso).getTime()) / 60_000);
  if (min < 2) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "ontem" : `há ${d} dias`;
}
