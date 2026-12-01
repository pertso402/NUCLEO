import "server-only";
import postgres from "postgres";
import type { Dados } from "./painel";

/**
 * ERPs dos clientes (só leitura). Cada `erp_source` aponta para `ERP_<SOURCE>_DB_URL` com o papel
 * `relatorio_reader`, que só enxerga o schema `relatorio` (sem dados pessoais).
 * Carga única para o painel inteiro, com cache de 60 s por instância.
 */
const pools = new Map<string, ReturnType<typeof postgres>>();

function pool(source: string): ReturnType<typeof postgres> | null {
  if (!/^[a-z0-9_]{2,40}$/.test(source)) return null;
  const url = process.env[`ERP_${source.toUpperCase()}_DB_URL`];
  if (!url) return null;
  let p = pools.get(source);
  if (!p) {
    // Uma conexão só: várias em paralelo no pooler em modo transação ficavam presas na fila (testado em 01/12).
    p = postgres(url, { prepare: false, max: 1, idle_timeout: 30, connect_timeout: 10, ssl: "require" });
    pools.set(source, p);
  }
  return p;
}

export function erpConfigured(source: string | null): boolean {
  return Boolean(source && pool(source));
}

const cache = new Map<string, { at: number; data: Dados }>();

/** Tudo o que o painel precisa, numa ida só (6 consultas em sequência na mesma conexão). */
export async function loadPainel(source: string, today: string): Promise<Dados | null> {
  const sql = pool(source);
  if (!sql) return null;
  const hit = cache.get(source);
  if (hit && Date.now() - hit.at < 60_000) return hit.data;

  const d400 = new Date(Date.parse(`${today}T12:00:00Z`) - 400 * 86_400_000).toISOString().slice(0, 10);
  const d120 = new Date(Date.parse(`${today}T12:00:00Z`) - 120 * 86_400_000).toISOString().slice(0, 10);
  const pedidos = await sql`select dia::text as dia, hora, dia_semana, canal, tipo_entrega, forma_pagamento, status,
               total_cents::int as total_cents, cliente_pedido_n::int as cliente_pedido_n, cliente_ref,
               cliente_indicado, cliente_veio_de_anuncio
        from relatorio.pedidos where dia >= ${d400}`;
  const itens = await sql`select dia::text as dia, produto, categoria, sum(quantidade)::int as quantidade, sum(total_cents)::int as total_cents
        from relatorio.itens where dia >= ${d120} group by dia, produto, categoria`;
  const clientes = await sql`select cliente_ref, cadastro_dia::text as cadastro_dia, veio_de_anuncio, indicado from relatorio.clientes`;
  const ifood = await sql`select periodo_inicio::text as periodo_inicio, periodo_fim::text as periodo_fim, pedidos, valor_cents::int as valor_cents,
               taxa_entrega_cents::int as taxa_entrega_cents, novos_clientes from relatorio.ifood`;
  const despesas = await sql`select competencia::text as competencia, pago_dia::text as pago_dia, status, valor_cents::int as valor_cents, centro, recorrente
        from relatorio.despesas where coalesce(pago_dia, competencia) >= ${d400}`;
  const recebimentos = await sql`select competencia::text as competencia, pago_dia::text as pago_dia, valor_cents::int as valor_cents
        from relatorio.recebimentos where coalesce(pago_dia, competencia) >= ${d400}`;
  const data = {
    pedidos: [...pedidos],
    itens: [...itens],
    clientes: [...clientes],
    ifood: [...ifood],
    despesas: [...despesas],
    recebimentos: [...recebimentos],
  } as unknown as Dados;
  cache.set(source, { at: Date.now(), data });
  return data;
}
